import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  ArrowLeft,
  Maximize,
  MessageSquare,
  Minimize,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Socket } from 'socket.io-client';
import type { ChatMessage, EmojiBurst, MediaItem, PlaybackState, RoomUser } from '@cinema-sync/shared';
import { FloatingChat, QUICK_EMOJIS } from './FloatingChat';
import { VoicePill } from './VoicePill';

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
  setVolume?: (volume: number) => void;
  getIframe?: () => HTMLIFrameElement;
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
  currentUser?: string;
  inVoice: boolean;
  muted: boolean;
  speakerMuted?: boolean;
  isSpeaking?: boolean;
  isPeerSpeaking?: boolean;
  voiceError: string | null;
  onExit: () => void;
  onSendMessage: (text: string) => void;
  onSendEmoji: (emoji: string) => void;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMute: () => void;
  onSetMutedState?: (muted: boolean) => void;
  onToggleSpeakerMute?: () => void;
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
  currentUser,
  inVoice,
  muted,
  speakerMuted = false,
  isSpeaking = false,
  isPeerSpeaking = false,
  voiceError,
  onExit,
  onSendMessage,
  onSendEmoji,
  onJoinVoice,
  onLeaveVoice,
  onToggleMute,
  onSetMutedState,
  onToggleSpeakerMute,
}: CinemaPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const vidcoreIframeRef = useRef<HTMLIFrameElement | null>(null);
  const suppressSyncRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(playback.isPlaying);
  const currentTimeRef = useRef(playback.currentTime || 0);
  const [_duration, setDuration] = useState(media.durationSec || 0);
  const [videoMuted, setVideoMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        if (containerRef.current?.requestFullscreen) {
          await containerRef.current.requestFullscreen();
        } else if ((containerRef.current as unknown as { webkitRequestFullscreen: () => Promise<void> })?.webkitRequestFullscreen) {
          await (containerRef.current as unknown as { webkitRequestFullscreen: () => Promise<void> }).webkitRequestFullscreen();
        }
        try {
          const screenOrient = (window.screen as unknown as { orientation?: { lock: (mode: string) => Promise<void> } })?.orientation;
          if (screenOrient && typeof screenOrient.lock === 'function') {
            await screenOrient.lock('landscape');
          }
        } catch {
          // mobile landscape lock fallback
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as unknown as { webkitExitFullscreen: () => Promise<void> })?.webkitExitFullscreen) {
          await (document as unknown as { webkitExitFullscreen: () => Promise<void> }).webkitExitFullscreen();
        }
        try {
          const screenOrient = (window.screen as unknown as { orientation?: { unlock: () => void } })?.orientation;
          if (screenOrient && typeof screenOrient.unlock === 'function') {
            screenOrient.unlock();
          }
        } catch {}
      }
    } catch {}
  };

  // JioHotstar sidebar chat state
  const [isChatOpen, setIsChatOpen] = useState(
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('chat') === '1'
      : false
  );
  const [unreadCount, setUnreadCount] = useState(0);
  const prevMsgLengthRef = useRef(messages.length);

  useEffect(() => {
    if (!isChatOpen && messages.length > prevMsgLengthRef.current) {
      setUnreadCount((c) => c + (messages.length - prevMsgLengthRef.current));
    }
    prevMsgLengthRef.current = messages.length;
  }, [messages, isChatOpen]);

  const handleOpenChat = () => {
    setIsChatOpen(true);
    setUnreadCount(0);
  };

  const handleToggleChat = () => {
    if (isChatOpen) {
      setIsChatOpen(false);
    } else {
      setIsChatOpen(true);
      setUnreadCount(0);
    }
  };

  const flashNotice = (label: string) => {
    setSyncNotice(label);
    window.setTimeout(() => setSyncNotice((prev) => (prev === label ? null : prev)), 2200);
  };

  // Helper: send postMessage to YouTube iframe
  const postToYouTube = (func: string, args: unknown[] = []) => {
    try {
      const iframe =
        ytMountRef.current?.querySelector('iframe') ||
        document.querySelector<HTMLIFrameElement>('iframe[src*="youtube"]');
      iframe?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        '*'
      );
    } catch {
      // ignore cross-origin error
    }
  };

  // Helper: send postMessage to VidCore iframe across all common player protocols
  const postToVidCore = (data: Record<string, unknown>) => {
    try {
      const cw = vidcoreIframeRef.current?.contentWindow;
      if (!cw) return;
      cw.postMessage(data, '*');
      cw.postMessage(JSON.stringify(data), '*');
    } catch {
      // ignore cross-origin error
    }
  };

  // Clean up any lingering audio/media when unmounting or switching media
  useEffect(() => {
    return () => {
      if (videoRef.current) {
        try {
          videoRef.current.pause();
          videoRef.current.removeAttribute('src');
          videoRef.current.load();
        } catch {}
      }
      try {
        ytPlayerRef.current?.pauseVideo();
        ytPlayerRef.current?.destroy();
      } catch {}
      if (vidcoreIframeRef.current) {
        try {
          vidcoreIframeRef.current.contentWindow?.postMessage({ command: 'pause' }, '*');
          vidcoreIframeRef.current.src = 'about:blank';
        } catch {}
      }
    };
  }, [media.id, media.url]);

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

    const onTime = () => {
      currentTimeRef.current = video.currentTime;
    };
    video.addEventListener('loadedmetadata', onLoaded);
    video.addEventListener('timeupdate', onTime);

    return () => {
      video.removeEventListener('loadedmetadata', onLoaded);
      video.removeEventListener('timeupdate', onTime);
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {}
      hls?.destroy();
    };
  }, [media.id, media.url, media.sourceType, socket]);

  // Setup YouTube IFrame API when media.sourceType === 'youtube'
  useEffect(() => {
    if (media.sourceType !== 'youtube' || !media.youtubeId) return;

    const initialTime = playback.currentTime || 0;
    const initialPlay = playback.isPlaying;

    const mountPlayer = () => {
      if (!ytMountRef.current || !window.YT?.Player) return;
      ytPlayerRef.current?.destroy();
      ytMountRef.current.innerHTML = '';

      const mountPoint = document.createElement('div');
      mountPoint.id = `yt-embed-${Date.now()}`;
      mountPoint.style.width = '100%';
      mountPoint.style.height = '100%';
      ytMountRef.current.appendChild(mountPoint);

      ytPlayerRef.current = new window.YT.Player(mountPoint.id, {
        videoId: media.youtubeId!,
        playerVars: {
          autoplay: initialPlay ? 1 : 0,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          start: Math.floor(initialTime),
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
            if (videoMuted) {
              try {
                e.target.mute?.();
                e.target.setVolume?.(0);
              } catch {}
            }
            if (initialPlay) {
              try { e.target.playVideo(); } catch {}
            }
          },
          onStateChange: (e) => {
            if (suppressSyncRef.current) return;
            const curTime =
              typeof e.target?.getCurrentTime === 'function'
                ? e.target.getCurrentTime()
                : currentTimeRef.current;
            if (e.data === window.YT?.PlayerState.PLAYING) {
              setIsPlaying(true);
              socket.emit('sync:command', { roomId, action: 'play', currentTime: curTime });
            } else if (e.data === window.YT?.PlayerState.PAUSED) {
              setIsPlaying(false);
              socket.emit('sync:command', { roomId, action: 'pause', currentTime: curTime });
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
        if (typeof t === 'number' && Number.isFinite(t)) {
          currentTimeRef.current = t;
        }
      }
    }, 500);

    return () => {
      window.clearInterval(poll);
      try {
        ytPlayerRef.current?.pauseVideo();
        ytPlayerRef.current?.destroy();
      } catch {}
      ytPlayerRef.current = null;
      if (ytMountRef.current) {
        ytMountRef.current.innerHTML = '';
      }
    };
  }, [media.id, media.youtubeId, media.sourceType, roomId, socket]);

  // VidCore Watch Party postMessage listener
  useEffect(() => {
    if (media.sourceType !== 'vidcore') return;

    const TRUSTED_VIDCORE_ORIGINS = new Set([
      'https://vidcore.io',
      'https://vidcore.net',
      'https://vidcore.org',
    ]);

    const onVidCoreMessage = (event: MessageEvent) => {
      if (!TRUSTED_VIDCORE_ORIGINS.has(event.origin) || !event.data) return;

      if (event.data.type === 'PLAYER_EVENT' && event.data.data) {
        const { event: playerEvent, currentTime: t, duration: d } = event.data.data;

        if (typeof d === 'number' && d > 0) {
          setDuration(d);
          socket.emit('media:duration', { durationSec: d });
        }

        if (suppressSyncRef.current) return;

        if (typeof t === 'number' && Number.isFinite(t)) {
          currentTimeRef.current = t;
        }

        if (playerEvent === 'play') {
          setIsPlaying(true);
          socket.emit('sync:command', { roomId, action: 'play', currentTime: t || currentTimeRef.current });
        } else if (playerEvent === 'pause') {
          setIsPlaying(false);
          socket.emit('sync:command', { roomId, action: 'pause', currentTime: t || currentTimeRef.current });
        } else if (playerEvent === 'seeked') {
          socket.emit('sync:command', { roomId, action: 'seek', currentTime: t || currentTimeRef.current });
        }
      }
    };

    window.addEventListener('message', onVidCoreMessage);
    return () => {
      window.removeEventListener('message', onVidCoreMessage);
      if (vidcoreIframeRef.current) {
        try {
          vidcoreIframeRef.current.contentWindow?.postMessage({ command: 'pause' }, '*');
          vidcoreIframeRef.current.src = 'about:blank';
        } catch {}
      }
    };
  }, [media.id, media.sourceType, roomId, socket]);

  // Incoming remote sync commands with drift correction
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
          ? ytPlayerRef.current?.getCurrentTime?.() ?? currentTimeRef.current
          : currentTimeRef.current;

      const seekLocal = (t: number) => {
        if (media.sourceType === 'youtube') {
          try { ytPlayerRef.current?.seekTo(t, true); } catch {}
          postToYouTube('seekTo', [t, true]);
        } else if (media.sourceType === 'vidcore') {
          postToVidCore({ command: 'seek', time: t });
          postToVidCore({ action: 'seek', time: t });
        } else if (videoRef.current) {
          videoRef.current.currentTime = t;
        }
        currentTimeRef.current = t;
      };

      const drift = Math.abs(getLocalTime() - remote.currentTime);
      if (action === 'seek' || drift > 0.35) {
        seekLocal(remote.currentTime);
      }

      if (action === 'play') {
        setIsPlaying(true);
        if (media.sourceType === 'youtube') {
          try { ytPlayerRef.current?.playVideo(); } catch {}
          postToYouTube('playVideo');
        } else if (media.sourceType === 'vidcore') {
          postToVidCore({ command: 'play', time: remote.currentTime });
          postToVidCore({ action: 'play', time: remote.currentTime });
          postToVidCore({ type: 'play', time: remote.currentTime });
        } else {
          videoRef.current?.play().catch(() => {});
        }
        flashNotice(`${remote.updatedBy} played`);
      } else if (action === 'pause') {
        setIsPlaying(false);
        if (media.sourceType === 'youtube') {
          try { ytPlayerRef.current?.pauseVideo(); } catch {}
          postToYouTube('pauseVideo');
        } else if (media.sourceType === 'vidcore') {
          postToVidCore({ command: 'pause', time: remote.currentTime });
          postToVidCore({ action: 'pause', time: remote.currentTime });
          postToVidCore({ type: 'pause', time: remote.currentTime });
        } else {
          videoRef.current?.pause();
        }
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
  }, [media.sourceType, socket]);

  // Periodic heartbeat every 5s when playing
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      const t =
        media.sourceType === 'youtube'
          ? ytPlayerRef.current?.getCurrentTime?.() ?? currentTimeRef.current
          : (videoRef.current?.currentTime ?? currentTimeRef.current);
      socket.emit('sync:command', { roomId, action: 'heartbeat', currentTime: t });
    }, 5000);
    return () => window.clearInterval(id);
  }, [isPlaying, media.sourceType, roomId, socket]);

  const togglePlay = () => {
    const willPlay = !isPlaying;
    setIsPlaying(willPlay);

    const t =
      media.sourceType === 'youtube'
        ? (ytPlayerRef.current?.getCurrentTime?.() ?? currentTimeRef.current)
        : (videoRef.current?.currentTime ?? currentTimeRef.current);

    if (media.sourceType === 'youtube') {
      try {
        if (willPlay) {
          ytPlayerRef.current?.playVideo();
        } else {
          ytPlayerRef.current?.pauseVideo();
        }
      } catch {
        // fallback to postMessage
      }
      postToYouTube(willPlay ? 'playVideo' : 'pauseVideo');
    } else if (media.sourceType === 'vidcore') {
      const act = willPlay ? 'play' : 'pause';
      postToVidCore({ command: act, time: t });
      postToVidCore({ action: act, time: t });
      postToVidCore({ type: act, time: t });
      postToVidCore({ event: act, time: t });
      postToVidCore({ method: act });
      postToVidCore({ event: 'command', func: willPlay ? 'playVideo' : 'pauseVideo', args: [] });
    } else if (videoRef.current) {
      if (willPlay) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
    }

    socket.emit('sync:command', { roomId, action: willPlay ? 'play' : 'pause', currentTime: t });
    flashNotice(willPlay ? 'Resumed' : 'Paused');
  };

  // Continual sync effect: ensure player is always aligned with videoMuted state
  useEffect(() => {
    if (videoRef.current) {
      try {
        videoRef.current.muted = videoMuted;
        videoRef.current.defaultMuted = videoMuted;
      } catch {}
    }
    if (ytPlayerRef.current) {
      try {
        if (videoMuted) {
          ytPlayerRef.current.mute?.();
          ytPlayerRef.current.setVolume?.(0);
        } else {
          ytPlayerRef.current.unMute?.();
          ytPlayerRef.current.setVolume?.(100);
        }
      } catch {}
    }
  }, [videoMuted]);

  const toggleVideoMute = () => {
    const nextMute = !videoMuted;
    setVideoMuted(nextMute);

    // 1. Native HTML5 Video
    if (videoRef.current) {
      try {
        videoRef.current.muted = nextMute;
        videoRef.current.defaultMuted = nextMute;
      } catch {}
      try {
        // Safe check: on iOS Safari video.volume is strictly read-only and throws if assigned
        videoRef.current.volume = nextMute ? 0 : 1;
      } catch {}
    }

    // 2. YouTube API
    try {
      if (ytPlayerRef.current) {
        if (nextMute) {
          ytPlayerRef.current.mute?.();
          ytPlayerRef.current.setVolume?.(0);
        } else {
          ytPlayerRef.current.unMute?.();
          ytPlayerRef.current.setVolume?.(100);
        }
      }
    } catch {}

    // 3. Post to YouTube iframe directly
    try {
      const ytIframe =
        ytPlayerRef.current?.getIframe?.() ||
        document.querySelector<HTMLIFrameElement>('iframe[src*="youtube"]');
      if (ytIframe?.contentWindow) {
        ytIframe.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func: nextMute ? 'mute' : 'unMute', args: [] }),
          '*'
        );
        ytIframe.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func: 'setVolume', args: [nextMute ? 0 : 100] }),
          '*'
        );
      }
    } catch {}

    // 4. PostMessage broadcast to all embedded iframes (YouTube, VidCore, custom embeds)
    const iframes = Array.from(document.querySelectorAll('iframe'));
    iframes.forEach((ifr) => {
      try {
        // YouTube API protocol
        ifr.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func: nextMute ? 'mute' : 'unMute', args: [] }),
          '*'
        );
        ifr.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func: 'setVolume', args: [nextMute ? 0 : 100] }),
          '*'
        );
        // VidCore and standard player protocols
        const act = nextMute ? 'mute' : 'unmute';
        ifr.contentWindow?.postMessage({ command: act }, '*');
        ifr.contentWindow?.postMessage({ action: act }, '*');
        ifr.contentWindow?.postMessage({ type: act }, '*');
        ifr.contentWindow?.postMessage({ event: act }, '*');
        ifr.contentWindow?.postMessage({ command: 'setVolume', volume: nextMute ? 0 : 100 }, '*');
        ifr.contentWindow?.postMessage({ action: 'setVolume', volume: nextMute ? 0 : 100 }, '*');
        ifr.contentWindow?.postMessage({ type: 'setVolume', value: nextMute ? 0 : 1 }, '*');
        ifr.contentWindow?.postMessage({ method: 'setVolume', value: nextMute ? 0 : 1 }, '*');
      } catch {}
    });

    flashNotice(nextMute ? 'Audio muted' : 'Audio unmuted');
  };

  return (
    <div
      ref={containerRef}
      className="h-screen w-screen bg-[#090a0d] text-[#f0f1f4] relative flex overflow-hidden select-none font-sans"
    >
      {/* Video Stage: flex-1 ensures it shares screen gracefully with right chat sidebar */}
      <div className="flex-1 h-full bg-black relative flex items-center justify-center min-w-0 transition-all duration-300">
        <div className="w-full h-full bg-black">
          {media.sourceType === 'youtube' ? (
            <div ref={ytMountRef} className="w-full h-full" />
          ) : media.sourceType === 'vidcore' ? (
            <iframe
              ref={vidcoreIframeRef}
              src={media.url}
              sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
              referrerPolicy="origin"
              className="w-full h-full border-0 bg-black"
            />
          ) : (
            <video
              ref={videoRef}
              muted={videoMuted}
              controls
              playsInline
              crossOrigin="anonymous"
              className="w-full h-full object-contain bg-black"
            />
          )}
        </div>

        {/* Sync toast notification */}
        {syncNotice && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 bg-[#131418] border border-white/[0.08] text-xs font-mono text-[#f0f1f4] px-3.5 py-1.5 rounded-lg pointer-events-none animate-fadeIn">
            {syncNotice}
          </div>
        )}

        {/* Floating Top Bar: Back, Title, Play/Pause, Mute, Fullscreen, Walkie-Talkie, Chat Toggle */}
        <div className="absolute top-3 sm:top-4 inset-x-3 sm:inset-x-6 z-30 flex items-center justify-between gap-2 pointer-events-none">
          {/* Back button & Title */}
          <div className="flex items-center gap-2 bg-[#131418] border border-white/[0.08] px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl pointer-events-auto transition-colors shrink-0 max-w-[42%] xs:max-w-none">
            <button
              onClick={onExit}
              className="p-1 rounded-lg hover:bg-white/[0.06] transition-colors text-[#9ba0ad] hover:text-[#f0f1f4] touch-manipulation shrink-0"
              title="Return to Our Place"
            >
              <ArrowLeft className="w-4 h-4 stroke-[1.5]" />
            </button>
            <span className="text-xs font-medium truncate text-[#f0f1f4]">
              {media.title}
            </span>
          </div>

          {/* Action Controls: Play/Pause, Mute, Fullscreen, Walkie-Talkie, Chat Button */}
          <div className="flex items-center gap-1 sm:gap-1.5 bg-[#131418] border border-white/[0.08] px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl pointer-events-auto shrink-0">
            {/* Play / Pause button */}
            <button
              onClick={togglePlay}
              className="w-7 h-7 sm:w-8 sm:h-8 hidden xs:flex items-center justify-center rounded-lg bg-[#f0f1f4] text-[#090a0d] hover:bg-white active:scale-[0.98] transition-colors touch-manipulation cursor-pointer"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 fill-[#090a0d] stroke-[1.5]" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-[#090a0d] stroke-[1.5] ml-0.5" />
              )}
            </button>

            {/* Mute / Unmute video sound button */}
            <button
              onClick={toggleVideoMute}
              className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg bg-[#1a1b21] hover:bg-[#20222a] border border-white/[0.08] active:scale-[0.98] text-[#f0f1f4] transition-colors touch-manipulation cursor-pointer"
              title={videoMuted ? 'Unmute video audio' : 'Mute video audio'}
            >
              {videoMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-[#e50914] stroke-[1.5]" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#9ba0ad] stroke-[1.5]" />
              )}
            </button>

            {/* Fullscreen / Phone Landscape Mode */}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg bg-[#1a1b21] hover:bg-[#20222a] border border-white/[0.08] active:scale-[0.98] text-[#9ba0ad] hover:text-[#f0f1f4] transition-colors touch-manipulation cursor-pointer"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen / Phone Horizontal Mode'}
            >
              {isFullscreen ? (
                <Minimize className="w-3.5 h-3.5 stroke-[1.5]" />
              ) : (
                <Maximize className="w-3.5 h-3.5 stroke-[1.5]" />
              )}
            </button>

            <div className="w-px h-3.5 bg-white/[0.08] mx-0.5" />

            {/* Walkie-Talkie Call Pill */}
            <VoicePill
              users={users}
              inVoice={inVoice}
              muted={muted}
              speakerMuted={speakerMuted}
              isSpeaking={isSpeaking}
              isPeerSpeaking={isPeerSpeaking}
              voiceError={voiceError}
              onJoinVoice={onJoinVoice}
              onLeaveVoice={onLeaveVoice}
              onToggleMute={onToggleMute}
              onSetMutedState={onSetMutedState}
              onToggleSpeakerMute={onToggleSpeakerMute}
              compact={true}
            />

            <div className="w-px h-3.5 bg-white/[0.08] mx-0.5" />

            {/* Chat Toggle Button */}
            <button
              onClick={handleToggleChat}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 h-7 sm:h-8 rounded-lg text-xs font-medium transition-colors active:scale-[0.98] touch-manipulation cursor-pointer relative ${
                isChatOpen
                  ? 'bg-[#e50914] text-white'
                  : 'bg-[#1a1b21] hover:bg-[#20222a] border border-white/[0.08] text-[#9ba0ad] hover:text-[#f0f1f4]'
              }`}
              title={isChatOpen ? 'Close Chat' : 'Open Chat'}
            >
              <MessageSquare className="w-3.5 h-3.5 stroke-[1.5]" />
              <span className="hidden sm:inline font-mono text-[11px]">Chat</span>
              {unreadCount > 0 && !isChatOpen && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#e50914]" />
              )}
            </button>
          </div>
        </div>

        {/* Minimal Floating Reaction Bar in bottom-right */}
        {!isChatOpen && (
          <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 pointer-events-auto flex items-center gap-1 bg-[#131418] border border-white/[0.08] px-2 py-1 rounded-xl animate-fadeIn">
            {QUICK_EMOJIS.map((emo) => (
              <button
                key={emo}
                type="button"
                onClick={() => onSendEmoji(emo)}
                className="w-7 h-7 rounded-lg hover:bg-white/[0.08] active:scale-95 flex items-center justify-center text-sm transition-colors"
                title={`React ${emo}`}
              >
                {emo}
              </button>
            ))}
            <div className="w-px h-3.5 bg-white/[0.08] mx-0.5" />
            <button
              type="button"
              onClick={handleOpenChat}
              className="relative p-1.5 rounded-lg bg-[#1a1b21] hover:bg-[#20222a] border border-white/[0.08] text-[#9ba0ad] hover:text-[#f0f1f4] transition-colors active:scale-95"
              title="Open Chat"
            >
              <MessageSquare className="w-3.5 h-3.5 stroke-[1.5]" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#e50914]" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Dedicated Right-Hand Chat Sidebar & Mobile Drawer */}
      {isChatOpen && (
        <div className="fixed inset-0 z-50 flex justify-end md:static md:inset-auto md:w-80 md:flex-shrink-0 animate-fadeIn">
          {/* Mobile backdrop overlay - tap outside to dismiss chat */}
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm md:hidden"
            onClick={() => setIsChatOpen(false)}
          />
          {/* Chat Drawer content */}
          <div className="relative w-full sm:max-w-sm md:w-80 h-full z-10 shadow-2xl">
            <FloatingChat
              currentUser={currentUser}
              messages={messages}
              emojis={emojis}
              users={users}
              onSendMessage={onSendMessage}
              onSendEmoji={onSendEmoji}
              onClose={() => setIsChatOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
