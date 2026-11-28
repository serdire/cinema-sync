export type MediaSourceType = 'mp4' | 'hls' | 'youtube' | 'vidcore';

export interface MediaItem {
  id: string;
  title: string;
  sourceType: MediaSourceType;
  url: string;
  youtubeId?: string;
  imdbId?: string;
  posterUrl: string;
  durationSec: number;
  progressSec: number;
  updatedAt: number;
}

export interface RoomUser {
  id: string;
  name: string;
  avatarInitials: string;
  online: boolean;
  inVoice: boolean;
  muted: boolean;
}

export interface PlaybackState {
  isPlaying: boolean;
  currentTime: number;
  playbackRate: number;
  updatedAt: number;
  updatedBy: string;
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  text: string;
  timestamp: number;
}

export interface EmojiBurst {
  id: string;
  userId: string;
  userName: string;
  emoji: string;
  timestamp: number;
}

export interface RoomState {
  roomId: string;
  users: RoomUser[];
  activeMedia: MediaItem | null;
  playback: PlaybackState;
  continueWatching: MediaItem[];
  recentMessages: ChatMessage[];
}

export interface JoinRoomPayload {
  roomId: string;
  userName: string;
  password?: string;
  pin?: string;
}

export interface SyncCommandPayload {
  roomId: string;
  action: 'play' | 'pause' | 'seek' | 'rate' | 'heartbeat';
  currentTime: number;
  playbackRate?: number;
}

export interface LoadMediaPayload {
  roomId: string;
  title?: string;
  url: string;
  posterUrl?: string;
}

export interface ChatSendPayload {
  roomId: string;
  text: string;
}

export interface EmojiSendPayload {
  roomId: string;
  emoji: string;
}

export interface WebRTCSignalPayload {
  roomId: string;
  targetUserId: string;
  type: 'offer' | 'answer' | 'ice-candidate';
  data: unknown;
}
