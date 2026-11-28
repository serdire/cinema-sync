import http from 'http';
import os from 'os';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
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
const REQUIRED_PASSWORD = (process.env.ROOM_PIN || process.env.ROOM_PASSWORD || process.env.APP_PASSWORD || '').trim();
const app = express();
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
    const userName = (payload.userName || 'Guest').trim().slice(0, 24) || 'Guest';
    const providedPassword = (payload.pin || payload.password || '').trim();

    if (REQUIRED_PASSWORD && providedPassword !== REQUIRED_PASSWORD) {
      socket.emit('room:auth_error', { message: 'Incorrect PIN. Please try again.' });
      return;
    }

    if (currentRoomId) {
      socket.leave(currentRoomId);
    }

    const room = store.getOrCreateRoom(roomId);
    currentRoomId = room.roomId;

    currentUser = {
      id: socket.id,
      name: userName,
      avatarInitials: makeInitials(userName),
      online: true,
      inVoice: false,
      muted: false,
    };

    room.users = room.users.filter((u) => u.id !== socket.id);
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
