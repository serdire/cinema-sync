import fs from 'fs';
import path from 'path';
import { MediaItem, RoomState } from '@cinema-sync/shared';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'rooms.json');

const SEED_CONTINUE_WATCHING: MediaItem[] = [
  {
    id: 'seed-youtube-sample',
    title: 'Big Buck Bunny (YouTube 4K)',
    sourceType: 'youtube',
    url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    youtubeId: 'aqz-KE-bpKQ',
    posterUrl: 'https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg',
    durationSec: 596,
    progressSec: 0,
    updatedAt: Date.now() - 1800_000,
  },
  {
    id: 'seed-tears-of-steel',
    title: 'Tears of Steel (4K Sci-Fi Short)',
    sourceType: 'mp4',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
    posterUrl:
      'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1280&q=80',
    durationSec: 734,
    progressSec: 215,
    updatedAt: Date.now() - 3600_000,
  },
  {
    id: 'seed-hls-stream',
    title: 'Big Buck Bunny (Adaptive HLS)',
    sourceType: 'hls',
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    posterUrl:
      'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1280&q=80',
    durationSec: 634,
    progressSec: 140,
    updatedAt: Date.now() - 7200_000,
  },
  {
    id: 'seed-sintel',
    title: 'Sintel (Open Movie)',
    sourceType: 'mp4',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
    posterUrl:
      'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=1280&q=80',
    durationSec: 888,
    progressSec: 480,
    updatedAt: Date.now() - 86400_000,
  },
];

interface PersistedRoomData {
  continueWatching: MediaItem[];
  activeMedia: MediaItem | null;
}

type PersistedMap = Record<string, PersistedRoomData>;

const MAX_ROOMS = 50;
const ROOM_ID_REGEX = /^[A-Z0-9_-]{1,32}$/;

export function sanitizeRoomId(raw: string): string {
  const trimmed = (raw || '').trim().toUpperCase();
  if (ROOM_ID_REGEX.test(trimmed)) {
    return trimmed;
  }
  return 'CINEMA-01';
}

function loadPersisted(): PersistedMap {
  try {
    if (!fs.existsSync(DATA_FILE)) return {};
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw) as PersistedMap;
  } catch {
    return {};
  }
}

let isPersisting = false;
let pendingPersist = false;

async function savePersistedAsync(rooms: Map<string, RoomState>): Promise<void> {
  if (isPersisting) {
    pendingPersist = true;
    return;
  }
  isPersisting = true;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      await fs.promises.mkdir(DATA_DIR, { recursive: true });
    }
    const payload: PersistedMap = {};
    rooms.forEach((room, roomId) => {
      payload[roomId] = {
        continueWatching: room.continueWatching,
        activeMedia: room.activeMedia,
      };
    });
    await fs.promises.writeFile(DATA_FILE, JSON.stringify(payload, null, 2), 'utf-8');
  } catch (err) {
    console.error('[store] failed to save rooms.json:', err);
  } finally {
    isPersisting = false;
    if (pendingPersist) {
      pendingPersist = false;
      savePersistedAsync(rooms).catch(() => {});
    }
  }
}

export class RoomStore {
  private rooms = new Map<string, RoomState>();
  private persisted: PersistedMap;

  constructor() {
    this.persisted = loadPersisted();
  }

  getOrCreateRoom(rawRoomId: string): RoomState {
    const roomId = sanitizeRoomId(rawRoomId);
    const existing = this.rooms.get(roomId);
    if (existing) return existing;

    // Prevent memory flooding by evicting empty rooms if exceeding limit (VULN-04)
    if (this.rooms.size >= MAX_ROOMS) {
      for (const [id, r] of this.rooms.entries()) {
        if (id !== 'CINEMA-01' && r.users.length === 0) {
          this.rooms.delete(id);
          break;
        }
      }
    }

    const saved = this.persisted[roomId];
    const continueWatching =
      saved?.continueWatching?.length
        ? saved.continueWatching
        : SEED_CONTINUE_WATCHING.map((item) => ({ ...item }));

    const room: RoomState = {
      roomId,
      users: [],
      activeMedia: saved?.activeMedia ?? null,
      playback: {
        isPlaying: false,
        currentTime: saved?.activeMedia?.progressSec ?? 0,
        playbackRate: 1,
        updatedAt: Date.now(),
        updatedBy: 'system',
      },
      continueWatching,
      recentMessages: [],
    };

    this.rooms.set(roomId, room);
    return room;
  }

  upsertContinueWatching(roomId: string, item: MediaItem): void {
    const room = this.getOrCreateRoom(roomId);
    const filtered = room.continueWatching.filter((m) => m.url !== item.url && m.id !== item.id);
    room.continueWatching = [item, ...filtered].slice(0, 12);
    this.persist();
  }

  deleteContinueWatching(roomId: string, mediaId: string): void {
    const room = this.getOrCreateRoom(roomId);
    room.continueWatching = room.continueWatching.filter((m) => m.id !== mediaId);
    if (room.activeMedia?.id === mediaId) {
      room.activeMedia = null;
      room.playback.isPlaying = false;
    }
    this.persist();
  }

  updateProgress(roomId: string, currentTime: number, durationSec?: number): void {
    const room = this.getOrCreateRoom(roomId);
    if (!room.activeMedia) return;
    room.activeMedia.progressSec = Math.max(0, Math.floor(currentTime));
    if (durationSec && durationSec > 0) {
      room.activeMedia.durationSec = Math.floor(durationSec);
    }
    room.activeMedia.updatedAt = Date.now();

    const idx = room.continueWatching.findIndex(
      (m) => m.id === room.activeMedia?.id || m.url === room.activeMedia?.url
    );
    if (idx >= 0) {
      room.continueWatching[idx] = { ...room.activeMedia };
    } else {
      room.continueWatching.unshift({ ...room.activeMedia });
    }
    this.persist();
  }

  persist(): void {
    savePersistedAsync(this.rooms).catch(() => {});
  }
}
