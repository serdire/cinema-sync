import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Socket } from 'socket.io-client';
import type { ChatMessage, EmojiBurst, MediaItem, PlaybackState, RoomUser } from '@cinema-sync/shared';
import { VoicePill } from './VoicePill';
import { FloatingChat } from './FloatingChat';

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        config: {
          videoId: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
            onError?: (e: { data: number; target: YTPlayerInstance }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState: { PLAYING: number; PAUSED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  mute: () => void;
  unMute: () => void;
  destroy: () => void;
}

interface CinemaPlayerProps {
  socket: Socket;
  roomId: string;
  media: MediaItem;
  playback: PlaybackState;
  users: RoomUser[];
  messages: ChatMessage[];
  emojis: EmojiBurst[];
  inVoice: boolean;
  muted: boolean;
  voiceError: string | null;
  onExit: () => void;
  onSendMessage: (text: string) => void;
  onSendEmoji: (emoji: string) => void;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMute: () => void;
}

function fmt(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function CinemaPlayer({
  socket,
  roomId,
  media,
  playback,
  users,
  messages,
  emojis,
  inVoice,
  muted,
  voiceError,
  onExit,
  onSendMessage,
  onSendEmoji,
  onJoinVoice,
  onLeaveVoice,
  onToggleMute,
}: CinemaPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const vidcoreIframeRef = useRef<HTMLIFrameElement | null>(null);
  const suppressSyncRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(playback.isPlaying);
  const [currentTime, setCurrentTime] = useState(playback.currentTime);
  const [duration, setDuration] = useState(media.durationSec || 0);
  const [videoMuted, setVideoMuted] = useState(false);
  const [showOverlays, setShowOverlays] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const flashNotice = (label: string) => {
    setSyncNotice(label);
    window.setTimeout(() => setSyncNotice((prev) => (prev === label ? null : prev)), 2000);
  };

  // Setup HTML5 Video / HLS.js
  useEffect(() => {
    if (media.sourceType === 'youtube' || media.sourceType === 'vidcore') return;
    const video = videoRef.current;
    if (!video) return;

    let hls: Hls | null = null;
    if (media.sourceType === 'hls' && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true });
      hls.loadSource(media.url);
      hls.attachMedia(video);
    } else {
      video.src = media.url;
    }

    const onLoaded = () => {
      if (video.duration && Number.isFinite(video.duration)) {
        setDuration(video.duration);
        socket.emit('media:duration', { durationSec: video.duration });
      }
      if (playback.currentTime > 0) {
        video.currentTime = playback.currentTime;
      }
      if (playback.isPlaying) {
        video.play().catch(() => {
          video.muted = true;
          setVideoMuted(true);
          video.play().catch(() => {});
        });
      }
    };

    const onTime = () => setCurrentTime(video.currentTime);
    video.addEventListener('loadedmetadata', onLoaded);
    video.addEventListener('timeupdate', onTime);

    return () => {
      video.removeEventListener('loadedmetadata', onLoaded);
      video.removeEventListener('timeupdate', onTime);
      hls?.destroy();
    };
  }, [media.url, media.sourceType]);

  // Setup YouTube IFrame API when media.sourceType === 'youtube'
  useEffect(() => {
    if (media.sourceType !== 'youtube' || !media.youtubeId) return;

    const mountPlayer = () => {
      if (!ytMountRef.current || !window.YT?.Player) return;
      ytPlayerRef.current?.destroy();
      ytPlayerRef.current = new window.YT.Player(ytMountRef.current, {
        videoId: media.youtubeId!,
        playerVars: {
          autoplay: playback.isPlaying ? 1 : 0,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          start: Math.floor(playback.currentTime || 0),
          origin: window.location.origin,
          enablejsapi: 1,
        },
        events: {
          onReady: (e) => {
            const dur = e.target.getDuration();
            if (dur > 0) {
              setDuration(dur);
              socket.emit('media:duration', { durationSec: dur });
            }
          },
          onStateChange: (e) => {
            if (suppressSyncRef.current) return;
            if (e.data === window.YT?.PlayerState.PLAYING) {
              setIsPlaying(true);
            } else if (e.data === window.YT?.PlayerState.PAUSED) {
              setIsPlaying(false);
            }
          },
          onError: (e) => {
            let msg = 'Unable to play this YouTube video.';
            if (e.data === 101 || e.data === 150) {
              msg = 'YouTube blocked embedding for this video (owner disabled playback on other sites).';
            } else if (e.data === 100) {
              msg = 'This YouTube video was not found or is private.';
            }
            flashNotice(msg);
          },
        },
      });
    };

    if (window.YT?.Player) {
      mountPlayer();
    } else {
      window.onYouTubeIframeAPIReady = mountPlayer;
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
    }

    const poll = window.setInterval(() => {
      if (ytPlayerRef.current) {
        const t = ytPlayerRef.current.getCurrentTime?.();
        if (typeof t === 'number' && Number.isFinite(t)) setCurrentTime(t);
      }
    }, 500);

    return () => {
      window.clearInterval(poll);
      ytPlayerRef.current?.destroy();
      ytPlayerRef.current = null;
    };
  }, [media.sourceType, media.youtubeId]);

  // VidCore Watch Party postMessage listener
  useEffect(() => {
    if (media.sourceType !== 'vidcore') return;

    const onVidCoreMessage = (event: MessageEvent) => {
      if (!event.origin.includes('vidcore') || !event.data) return;

      if (event.data.type === 'PLAYER_EVENT' && event.data.data) {
        const { event: playerEvent, currentTime: t, duration: d } = event.data.data;

        if (typeof d === 'number' && d > 0 && d !== duration) {
          setDuration(d);
          socket.emit('media:duration', { durationSec: d });
        }

        if (suppressSyncRef.current) return;

        if (typeof t === 'number' && Number.isFinite(t)) {
          setCurrentTime(t);
        }

        if (playerEvent === 'play') {
          setIsPlaying(true);
          socket.emit('sync:command', { roomId, action: 'play', currentTime: t || currentTime });
        } else if (playerEvent === 'pause') {
          setIsPlaying(false);
          socket.emit('sync:command', { roomId, action: 'pause', currentTime: t || currentTime });
        } else if (playerEvent === 'seeked') {
          socket.emit('sync:command', { roomId, action: 'seek', currentTime: t || currentTime });
        }
      }
    };

    window.addEventListener('message', onVidCoreMessage);
    return () => window.removeEventListener('message', onVidCoreMessage);
  }, [currentTime, duration, media.sourceType, roomId, socket]);

  // Incoming remote sync commands with < 300ms drift correction
  useEffect(() => {
    const onSyncUpdate = ({
      action,
      playback: remote,
    }: {
      action: string;
      playback: PlaybackState;
    }) => {
      suppressSyncRef.current = true;
      const getLocalTime = () =>
        media.sourceType === 'youtube'
          ? ytPlayerRef.current?.getCurrentTime?.() ?? 0
          : currentTime;

      const seekLocal = (t: number) => {
        if (media.sourceType === 'youtube') {
          ytPlayerRef.current?.seekTo(t, true);
        } else if (media.sourceType === 'vidcore') {
          vidcoreIframeRef.current?.contentWindow?.postMessage({ command: 'seek', time: t }, '*');
        } else if (videoRef.current) {
          videoRef.current.currentTime = t;
        }
        setCurrentTime(t);
      };

      const drift = Math.abs(getLocalTime() - remote.currentTime);
      if (action === 'seek' || drift > 0.35) {
        seekLocal(remote.currentTime);
      }

      if (action === 'play') {
        setIsPlaying(true);
        if (media.sourceType === 'youtube') ytPlayerRef.current?.playVideo();
        else if (media.sourceType === 'vidcore') {
          vidcoreIframeRef.current?.contentWindow?.postMessage({ command: 'play', time: remote.currentTime }, '*');
        } else videoRef.current?.play().catch(() => {});
        flashNotice(`${remote.updatedBy} pressed play`);
      } else if (action === 'pause') {
        setIsPlaying(false);
        if (media.sourceType === 'youtube') ytPlayerRef.current?.pauseVideo();
        else if (media.sourceType === 'vidcore') {
          vidcoreIframeRef.current?.contentWindow?.postMessage({ command: 'pause', time: remote.currentTime }, '*');
        } else videoRef.current?.pause();
        flashNotice(`${remote.updatedBy} paused`);
      } else if (action === 'seek') {
        flashNotice(`${remote.updatedBy} jumped to ${fmt(remote.currentTime)}`);
      }

      window.setTimeout(() => {
        suppressSyncRef.current = false;
      }, 250);
    };

    socket.on('sync:update', onSyncUpdate);
    return () => {
      socket.off('sync:update', onSyncUpdate);
    };
  }, [currentTime, media.sourceType, socket]);

  // Periodic heartbeat every 5s when playing
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      const t =
        media.sourceType === 'youtube'
          ? ytPlayerRef.current?.getCurrentTime?.() ?? currentTime
          : currentTime;
      socket.emit('sync:command', { roomId, action: 'heartbeat', currentTime: t });
    }, 5000);
    return () => window.clearInterval(id);
  }, [currentTime, isPlaying, media.sourceType, roomId, socket]);

  const togglePlay = () => {
    const t =
      media.sourceType === 'youtube'
        ? ytPlayerRef.current?.getCurrentTime?.() ?? currentTime
        : currentTime;

    if (isPlaying) {
      setIsPlaying(false);
      if (media.sourceType === 'youtube') ytPlayerRef.current?.pauseVideo();
      else if (media.sourceType === 'vidcore') {
        vidcoreIframeRef.current?.contentWindow?.postMessage({ command: 'pause', time: t }, '*');
      } else videoRef.current?.pause();
      socket.emit('sync:command', { roomId, action: 'pause', currentTime: t });
    } else {
      setIsPlaying(true);
      if (media.sourceType === 'youtube') ytPlayerRef.current?.playVideo();
      else if (media.sourceType === 'vidcore') {
        vidcoreIframeRef.current?.contentWindow?.postMessage({ command: 'play', time: t }, '*');
      } else videoRef.current?.play().catch(() => {});
      socket.emit('sync:command', { roomId, action: 'play', currentTime: t });
    }
  };

  const seekTo = (nextTime: number) => {
    const clamped = Math.max(0, duration > 0 ? Math.min(duration, nextTime) : nextTime);
    setCurrentTime(clamped);
    if (media.sourceType === 'youtube') ytPlayerRef.current?.seekTo(clamped, true);
    else if (media.sourceType === 'vidcore') {
      vidcoreIframeRef.current?.contentWindow?.postMessage({ command: 'seek', time: clamped }, '*');
    } else if (videoRef.current) videoRef.current.currentTime = clamped;
    socket.emit('sync:command', { roomId, action: 'seek', currentTime: clamped });
  };

  const toggleVideoMute = () => {
    const next = !videoMuted;
    setVideoMuted(next);
    if (media.sourceType === 'youtube') {
      if (next) ytPlayerRef.current?.mute();
      else ytPlayerRef.current?.unMute();
    } else if (videoRef.current) {
      videoRef.current.muted = next;
    }
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await containerRef.current?.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleMouseMove = () => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      if (isPlaying) setControlsVisible(false);
    }, 3200);
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className="h-screen w-screen bg-black text-white flex flex-col md:block relative overflow-hidden select-none"
    >
      {/* Video Stage: Full-bleed on desktop, top-center 16:9 on vertical mobile */}
      <div className="relative w-full aspect-video md:aspect-auto md:h-full bg-black shrink-0">
        {media.sourceType === 'youtube' ? (
          <div ref={ytMountRef} className="w-full h-full" />
        ) : media.sourceType === 'vidcore' ? (
          <iframe
            ref={vidcoreIframeRef}
            src={media.url}
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            referrerPolicy="origin"
            className="w-full h-full border-0 bg-black"
          />
        ) : (
          <video
            ref={videoRef}
            onClick={togglePlay}
            playsInline
            crossOrigin="anonymous"
            className="w-full h-full object-contain bg-black"
          />
        )}

        {/* Sync toast notification */}
        {syncNotice && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 bg-black/75 backdrop-blur-md text-xs text-white/90 px-3.5 py-1.5 rounded-full border border-white/10">
            {syncNotice}
          </div>
        )}

        {/* Top bar: Back + Title + Floating Voice Pill */}
        <div
          className={`absolute top-0 inset-x-0 z-20 flex items-center justify-between px-4 sm:px-6 py-4 bg-gradient-to-b from-black/85 to-transparent transition-opacity duration-300 ${
            controlsVisible ? 'opacity-100' : 'opacity-0 md:hover:opacity-100'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onExit}
              className="p-2 rounded-full bg-black/40 hover:bg-white/15 transition"
              title="Back to Lobby"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="font-semibold text-sm sm:text-base truncate">{media.title}</div>
              <div className="text-[11px] text-neutral-400">Private Cinema</div>
            </div>
          </div>

          <VoicePill
            users={users}
            inVoice={inVoice}
            muted={muted}
            voiceError={voiceError}
            onJoinVoice={onJoinVoice}
            onLeaveVoice={onLeaveVoice}
            onToggleMute={onToggleMute}
            compact
          />
        </div>

        {/* Desktop Floating Chat + Emoji Overlay (bottom-right vignette) */}
        {showOverlays && (
          <div className="hidden md:block absolute right-6 bottom-24 z-20">
            <FloatingChat
              messages={messages}
              emojis={emojis}
              onSendMessage={onSendMessage}
              onSendEmoji={onSendEmoji}
              mode="overlay"
            />
          </div>
        )}

        {/* Netflix-style Bottom Scrub Bar */}
        <div
          className={`absolute bottom-0 inset-x-0 z-20 px-4 sm:px-6 pb-4 pt-12 bg-gradient-to-t from-black/95 via-black/60 to-transparent transition-opacity duration-300 ${
            controlsVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {/* Crimson progress range */}
          <div className="flex items-center gap-3 mb-2.5">
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.5}
              value={currentTime}
              onChange={(e) => seekTo(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, #E50914 ${progressPct}%, rgba(255,255,255,0.28) ${progressPct}%)`,
              }}
              className="cinema-scrub w-full h-1.5 rounded-full"
            />
            <span className="text-xs font-mono text-neutral-300 shrink-0">
              {fmt(currentTime)} / {fmt(duration)}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 sm:gap-4">
              <button
                onClick={togglePlay}
                className="p-2 rounded-full bg-white text-black hover:scale-105 transition"
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 fill-black" />
                ) : (
                  <Play className="w-5 h-5 fill-black ml-0.5" />
                )}
              </button>
              <button
                onClick={() => seekTo(currentTime - 10)}
                className="p-1.5 text-white/85 hover:text-white transition"
                title="Back 10s"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
              <button
                onClick={() => seekTo(currentTime + 10)}
                className="p-1.5 text-white/85 hover:text-white transition"
                title="Forward 10s"
              >
                <RotateCw className="w-5 h-5" />
              </button>
              <button
                onClick={toggleVideoMute}
                className="p-1.5 text-white/85 hover:text-white transition"
                title={videoMuted ? 'Unmute video' : 'Mute video'}
              >
                {videoMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowOverlays((v) => !v)}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium transition"
                title="Toggle floating chat & emojis"
              >
                {showOverlays ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{showOverlays ? 'Chat On' : 'Clean View'}</span>
              </button>
              <button
                onClick={toggleFullscreen}
                className="p-1.5 text-white/85 hover:text-white transition"
                title="Toggle fullscreen"
              >
                {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Vertical Stacked Chat Panel (auto-hidden on desktop) */}
      <div className="flex md:hidden flex-1 min-h-0 flex-col">
        <FloatingChat
          messages={messages}
          emojis={emojis}
          onSendMessage={onSendMessage}
          onSendEmoji={onSendEmoji}
          mode="stacked"
        />
      </div>
    </div>
  );
}
