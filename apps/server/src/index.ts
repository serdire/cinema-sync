import http from 'http';
import os from 'os';
import express from 'express';
import cors from 'cors';
import { Server, Socket } from 'socket.io';
import {
  ChatMessage,
  ChatSendPayload,
  EmojiBurst,
  EmojiSendPayload,
  JoinRoomPayload,
  LoadMediaPayload,
  MediaItem,
  RoomUser,
  SyncCommandPayload,
  WebRTCSignalPayload,
  parseMediaUrl,
} from '@cinema-sync/shared';
import { RoomStore } from './store';

const PORT = Number(process.env.PORT || 4000);
interface AuthResult {
  valid: boolean;
  userName: string;
  isGirlfriend: boolean;
  welcomeMessage?: string;
}

function verifyPin(providedPin: string, fallbackName?: string): AuthResult {
  const clean = providedPin.trim();
  if (!clean) return { valid: false, userName: '', isGirlfriend: false };

  const gfPin = (process.env.GF_PIN || process.env.HER_PIN || process.env.PRIYA_PIN || '').trim();
  const myPin = (process.env.MY_PIN || process.env.HIS_PIN || process.env.BRAD_PIN || process.env.YASH_PIN || '').trim();
  const gfName = (process.env.GF_NAME || process.env.HER_NAME || 'Priya').trim();
  const myName = (process.env.MY_NAME || process.env.HIS_NAME || 'Brad').trim();

  const combined = (process.env.ROOM_PIN || process.env.ROOM_PASSWORD || process.env.APP_PASSWORD || '').trim();

  let c1 = '';
  let c2 = '';
  if (combined.includes(',')) {
    const parts = combined.split(',').map((s) => s.trim());
    c1 = parts[0] || '';
    c2 = parts[1] || '';
  } else if (combined.includes('/')) {
    const parts = combined.split('/').map((s) => s.trim());
    c1 = parts[0] || '';
    c2 = parts[1] || '';
  }

  const effectiveGfPin = gfPin || c2;
  const effectiveMyPin = myPin || c1 || (!effectiveGfPin ? combined : '');

  // 1. Check Girlfriend PIN
  if (effectiveGfPin && clean === effectiveGfPin) {
    return {
      valid: true,
      userName: gfName,
      isGirlfriend: true,
      welcomeMessage: `Welcome to our place, ${gfName}! ❤️✨🎉`,
    };
  }

  // 2. Check My PIN
  if (effectiveMyPin && clean === effectiveMyPin) {
    return {
      valid: true,
      userName: myName,
      isGirlfriend: false,
      welcomeMessage: `Welcome back, ${myName}! 🍿🎬`,
    };
  }

  // 3. Fallback: single combined pin without separate GF_PIN
  if (combined && clean === combined) {
    return {
      valid: true,
      userName: fallbackName || myName,
      isGirlfriend: false,
      welcomeMessage: `Welcome to our place! 🍿`,
    };
  }

  // 4. Open development fallback
  if (!effectiveGfPin && !effectiveMyPin && !combined) {
    return {
      valid: true,
      userName: fallbackName || 'Guest',
      isGirlfriend: false,
    };
  }

  return { valid: false, userName: '', isGirlfriend: false };
}
const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const store = new RoomStore();

// IP-based Rate Limiter for Room Passcode Verification (VULN-01)
const MAX_FAILED_ATTEMPTS = 6;
const LOCKOUT_DURATION_MS = 10 * 60 * 1000; // 10 minutes

interface IpRateLimitRecord {
  failedAttempts: number;
  lockedUntil: number;
  lastAttemptAt: number;
}

const ipRateLimits = new Map<string, IpRateLimitRecord>();

// Prune expired records every 15 minutes to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of ipRateLimits.entries()) {
    if (now > record.lockedUntil && now - record.lastAttemptAt > LOCKOUT_DURATION_MS) {
      ipRateLimits.delete(ip);
    }
  }
}, 15 * 60 * 1000).unref();

function getClientIp(socket: Socket): string {
  const headers = socket.handshake.headers;
  const cf = headers['cf-connecting-ip'];
  if (typeof cf === 'string' && cf.trim()) return cf.trim();

  const real = headers['x-real-ip'];
  if (typeof real === 'string' && real.trim()) return real.trim();

  const forwarded = headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].split(',')[0].trim();
  }
  return socket.handshake.address || 'unknown';
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function getLanAddresses(): string[] {
  const nets = os.networkInterfaces();
  const results: string[] = [];
  for (const iface of Object.values(nets)) {
    if (!iface) continue;
    for (const net of iface) {
      if (net.family === 'IPv4' && !net.internal) {
        results.push(net.address);
      }
    }
  }
  return results;
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'cinema-sync-server', timestamp: Date.now() });
});

io.on('connection', (socket) => {
  let currentRoomId: string | null = null;
  let currentUser: RoomUser | null = null;

  socket.on('room:join', (payload: JoinRoomPayload) => {
    const roomId = (payload.roomId || 'CINEMA-01').trim().toUpperCase();
    const providedPin = (payload.pin || payload.password || '').trim();
    const clientIp = getClientIp(socket);
    const now = Date.now();

    // 1. Check IP Lockout status
    const limitRecord = ipRateLimits.get(clientIp);
    if (limitRecord && limitRecord.lockedUntil > now) {
      const remainingMinutes = Math.ceil((limitRecord.lockedUntil - now) / 60000);
      socket.emit('room:auth_error', {
        message: `Too many failed attempts. Locked out for ${remainingMinutes} minute${remainingMinutes > 1 ? 's' : ''}.`,
        isLocked: true,
        lockedUntil: limitRecord.lockedUntil,
      });
      return;
    }

    // 2. Validate PIN
    const auth = verifyPin(providedPin, payload.userName);
    if (!auth.valid) {
      const currentRecord = ipRateLimits.get(clientIp) || {
        failedAttempts: 0,
        lockedUntil: 0,
        lastAttemptAt: now,
      };

      currentRecord.failedAttempts += 1;
      currentRecord.lastAttemptAt = now;

      if (currentRecord.failedAttempts >= MAX_FAILED_ATTEMPTS) {
        currentRecord.lockedUntil = now + LOCKOUT_DURATION_MS;
        currentRecord.failedAttempts = 0;
        ipRateLimits.set(clientIp, currentRecord);

        socket.emit('room:auth_error', {
          message: 'Too many failed attempts. Locked out for 10 minutes.',
          isLocked: true,
          lockedUntil: currentRecord.lockedUntil,
        });
        return;
      }

      ipRateLimits.set(clientIp, currentRecord);
      const remaining = MAX_FAILED_ATTEMPTS - currentRecord.failedAttempts;
      socket.emit('room:auth_error', {
        message: `Incorrect passcode. ${remaining} attempt${remaining > 1 ? 's' : ''} remaining.`,
      });
      return;
    }

    // 3. Clear failed attempts on successful authentication
    ipRateLimits.delete(clientIp);

    const userName = auth.userName;

    socket.emit('room:auth_success', {
      userName: auth.userName,
      isGirlfriend: auth.isGirlfriend,
      welcomeMessage: auth.welcomeMessage,
    });

    if (currentRoomId) {
      socket.leave(currentRoomId);
    }

    const room = store.getOrCreateRoom(roomId);
    currentRoomId = room.roomId;

    // Disconnect old socket(s) for the same user name to prevent zombie background audio tabs
    const existingSameUser = room.users.filter((u) => u.name === userName);
    for (const oldUser of existingSameUser) {
      if (oldUser.id !== socket.id) {
        const oldSocket = io.sockets.sockets.get(oldUser.id);
        if (oldSocket) {
          oldSocket.emit('room:session_replaced', { message: 'Session moved to a new tab.' });
          oldSocket.leave(room.roomId);
          oldSocket.disconnect(true);
        }
      }
    }

    currentUser = {
      id: socket.id,
      name: userName,
      avatarInitials: makeInitials(userName),
      online: true,
      inVoice: false,
      muted: false,
    };

    // Ensure unique users by name and socket ID
    room.users = room.users.filter((u) => u.name !== userName && u.id !== socket.id);
    room.users.push(currentUser);

    socket.join(room.roomId);
    io.to(room.roomId).emit('room:state', room);
  });

  socket.on('media:load', (payload: LoadMediaPayload) => {
    if (!currentRoomId || !currentUser) return;
    const room = store.getOrCreateRoom(currentRoomId);
    const parsed = parseMediaUrl(payload.url, payload.title);

    const existing = room.continueWatching.find((m) => m.url === parsed.normalizedUrl);
    const item: MediaItem = existing
      ? {
          ...existing,
          title: payload.title?.trim() || existing.title,
          updatedAt: Date.now(),
        }
      : {
          id: `media-${Date.now()}`,
          title: parsed.suggestedTitle,
          sourceType: parsed.sourceType,
          url: parsed.normalizedUrl,
          youtubeId: parsed.youtubeId,
          imdbId: parsed.imdbId,
          posterUrl: payload.posterUrl || parsed.defaultPoster,
          durationSec: 0,
          progressSec: 0,
          updatedAt: Date.now(),
        };

    room.activeMedia = item;
    room.playback = {
      isPlaying: true,
      currentTime: item.progressSec,
      playbackRate: 1,
      updatedAt: Date.now(),
      updatedBy: currentUser.name,
    };

    store.upsertContinueWatching(room.roomId, item);
    io.to(room.roomId).emit('room:state', room);
  });

  socket.on('media:close', () => {
    if (!currentRoomId) return;
    const room = store.getOrCreateRoom(currentRoomId);
    room.activeMedia = null;
    room.playback.isPlaying = false;
    store.persist();
    io.to(room.roomId).emit('room:state', room);
  });

  socket.on('media:delete', (payload: { roomId?: string; mediaId: string }) => {
    const targetRoomId = payload.roomId || currentRoomId;
    if (!targetRoomId || !payload.mediaId) return;
    const room = store.getOrCreateRoom(targetRoomId);
    store.deleteContinueWatching(targetRoomId, payload.mediaId);
    io.to(room.roomId).emit('room:state', room);
  });

  socket.on('sync:command', (payload: SyncCommandPayload) => {
    if (!currentRoomId || !currentUser) return;
    const room = store.getOrCreateRoom(currentRoomId);

    if (payload.action === 'play') {
      room.playback.isPlaying = true;
      room.playback.currentTime = payload.currentTime;
    } else if (payload.action === 'pause') {
      room.playback.isPlaying = false;
      room.playback.currentTime = payload.currentTime;
    } else if (payload.action === 'seek') {
      room.playback.currentTime = payload.currentTime;
    } else if (payload.action === 'rate' && payload.playbackRate) {
      room.playback.playbackRate = payload.playbackRate;
    } else if (payload.action === 'heartbeat') {
      room.playback.currentTime = payload.currentTime;
      store.updateProgress(room.roomId, payload.currentTime);
    }

    room.playback.updatedAt = Date.now();
    room.playback.updatedBy = currentUser.name;

    socket.to(room.roomId).emit('sync:update', {
      action: payload.action,
      playback: room.playback,
    });
  });

  socket.on('media:duration', ({ durationSec }: { durationSec: number }) => {
    if (!currentRoomId) return;
    const room = store.getOrCreateRoom(currentRoomId);
    if (room.activeMedia && durationSec > 0) {
      store.updateProgress(room.roomId, room.playback.currentTime, durationSec);
    }
  });

  socket.on('chat:send', (payload: ChatSendPayload) => {
    if (!currentRoomId || !currentUser) return;
    const text = payload.text.trim().slice(0, 400);
    if (!text) return;

    const room = store.getOrCreateRoom(currentRoomId);
    const message: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId: currentUser.id,
      userName: currentUser.name,
      text,
      timestamp: Date.now(),
    };

    room.recentMessages = [...room.recentMessages.slice(-49), message];
    io.to(room.roomId).emit('chat:message', message);
  });

  socket.on('emoji:send', (payload: EmojiSendPayload) => {
    if (!currentRoomId || !currentUser) return;
    const emoji = payload.emoji.trim().slice(0, 8);
    if (!emoji) return;

    const burst: EmojiBurst = {
      id: `emo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId: currentUser.id,
      userName: currentUser.name,
      emoji,
      timestamp: Date.now(),
    };

    io.to(currentRoomId).emit('emoji:burst', burst);
  });

  socket.on('voice:state', ({ inVoice, muted }: { inVoice: boolean; muted: boolean }) => {
    if (!currentRoomId || !currentUser) return;
    const room = store.getOrCreateRoom(currentRoomId);
    const wasInVoice = currentUser.inVoice;
    currentUser.inVoice = inVoice;
    currentUser.muted = muted;

    room.users = room.users.map((u) => (u.id === socket.id ? { ...currentUser! } : u));
    io.to(room.roomId).emit('room:state', room);

    if (!wasInVoice && inVoice) {
      socket.to(room.roomId).emit('voice:peer-joined', {
        peerId: socket.id,
        userName: currentUser.name,
      });
    } else if (wasInVoice && !inVoice) {
      socket.to(room.roomId).emit('voice:peer-left', { peerId: socket.id });
    }
  });

  socket.on('webrtc:signal', (payload: WebRTCSignalPayload) => {
    io.to(payload.targetUserId).emit('webrtc:signal', {
      ...payload,
      fromUserId: socket.id,
    });
  });

  socket.on('disconnect', () => {
    if (!currentRoomId) return;
    const room = store.getOrCreateRoom(currentRoomId);
    const wasInVoice = currentUser?.inVoice ?? false;
    room.users = room.users.filter((u) => u.id !== socket.id);

    if (wasInVoice) {
      socket.to(room.roomId).emit('voice:peer-left', { peerId: socket.id });
    }
    io.to(room.roomId).emit('room:state', room);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\nCinema Sync Server running on:`);
  console.log(`  Local:   http://localhost:${PORT}`);
  for (const ip of getLanAddresses()) {
    console.log(`  Wi-Fi:   http://${ip}:${PORT}`);
  }
  console.log('');
});
