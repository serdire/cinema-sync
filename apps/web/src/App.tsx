import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Delete, Film, Heart, Lock, ShieldCheck } from 'lucide-react';
import type { ChatMessage, EmojiBurst, RoomState } from '@cinema-sync/shared';
import { Lobby } from './components/Lobby';
import { CinemaPlayer } from './components/CinemaPlayer';
import { useVoiceRoom } from './hooks/useVoiceRoom';

const SERVER_URL =
  import.meta.env.VITE_SERVER_URL || 'https://cinema-sync-server.onrender.com';
const SINGLE_ROOM_ID = 'CINEMA-01';

const KEYPAD_BUTTONS = [
  { digit: '1', letters: '' },
  { digit: '2', letters: 'ABC' },
  { digit: '3', letters: 'DEF' },
  { digit: '4', letters: 'GHI' },
  { digit: '5', letters: 'JKL' },
  { digit: '6', letters: 'MNO' },
  { digit: '7', letters: 'PQRS' },
  { digit: '8', letters: 'TUV' },
  { digit: '9', letters: 'WXYZ' },
];

function PartyCelebration({
  userName,
  message,
  onFinish,
}: {
  userName: string;
  message?: string;
  onFinish: () => void;
  }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const colors = ['#e50914', '#ffffff', '#eef0f5', '#ffd166', '#a3a9b8'];

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      color: string;
      rotation: number;
      vRot: number;
      opacity: number;
    }

    const particles: Particle[] = [];
    for (let i = 0; i < 90; i++) {
      const fromLeft = i % 2 === 0;
      const angle = fromLeft
        ? -Math.PI / 4 + (Math.random() - 0.5) * 0.5
        : -Math.PI * 0.75 + (Math.random() - 0.5) * 0.5;
      const speed = 8 + Math.random() * 12;
      particles.push({
        x: fromLeft ? 0 : width,
        y: height * 0.92,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 4 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.15,
        opacity: 0.9,
      });
    }

    let animId: number;
    const gravity = 0.28;
    const drag = 0.985;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      particles.forEach((p) => {
        p.vx *= drag;
        p.vy = p.vy * drag + gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.opacity;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      });

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    const timer = setTimeout(() => {
      onFinish();
    }, 3800);

    return () => {
      cancelAnimationFrame(animId);
      clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
    };
  }, [onFinish]);

  return (
    <div className="fixed inset-0 z-50 bg-[#090a0d]/95 backdrop-blur-md flex flex-col items-center justify-center p-6 select-none animate-fadeIn">
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />
      <div className="relative z-10 flex flex-col items-center text-center max-w-sm mx-auto space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#14161d] border border-white/[0.08] flex items-center justify-center text-[#e50914]">
          <ShieldCheck className="w-6 h-6 stroke-[1.5]" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-mono tracking-widest text-[#6b7080] uppercase">Authorized</p>
          <h2 className="text-2xl font-medium text-[#f0f1f4] tracking-tight">
            Welcome, {userName}
          </h2>
        </div>
        <p className="text-sm text-[#9ba0ad] max-w-xs leading-relaxed">
          {message || 'Screening room synchronized and ready.'}
        </p>
        <button
          onClick={onFinish}
          className="mt-2 px-6 py-2.5 rounded-lg bg-[#f0f1f4] hover:bg-white text-[#090a0d] font-medium text-xs tracking-wide transition active:scale-[0.98]"
        >
          Enter Screening Room
        </button>
      </div>
    </div>
  );
}

const PIN_STORAGE_KEY = 'cinema_sync_pin';
const PIN_EXPIRY_KEY = 'cinema_sync_pin_expiry';
const LOCKOUT_STORAGE_KEY = 'cinema_sync_lockout_until';
const ONE_DAY_MS = 24 * 60 * 60 * 1000; // 1 day session expiry

function getValidStoredPin(): string {
  if (typeof window === 'undefined') return '';
  try {
    const rawPin = localStorage.getItem(PIN_STORAGE_KEY);
    const rawExpiry = localStorage.getItem(PIN_EXPIRY_KEY);
    if (!rawPin || !rawExpiry) {
      localStorage.removeItem(PIN_STORAGE_KEY);
      localStorage.removeItem(PIN_EXPIRY_KEY);
      return '';
    }
    const expiresAt = Number(rawExpiry);
    if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
      localStorage.removeItem(PIN_STORAGE_KEY);
      localStorage.removeItem(PIN_EXPIRY_KEY);
      return '';
    }
    return rawPin;
  } catch {
    return '';
  }
}

function savePinWithOneDayExpiry(pin: string): void {
  try {
    localStorage.setItem(PIN_STORAGE_KEY, pin);
    localStorage.setItem(PIN_EXPIRY_KEY, String(Date.now() + ONE_DAY_MS));
  } catch {}
}

function clearStoredPin(): void {
  try {
    localStorage.removeItem(PIN_STORAGE_KEY);
    localStorage.removeItem(PIN_EXPIRY_KEY);
  } catch {}
}

const MOCK_PREVIEW_ROOM: RoomState = {
  roomId: 'CINEMA-01',
  users: [
    { id: '1', name: 'Brad', avatarInitials: 'B', online: true, inVoice: true, muted: false },
    { id: '2', name: 'Chai', avatarInitials: 'C', online: true, inVoice: true, muted: true },
  ],
  playback: {
    currentTime: 1420,
    isPlaying: true,
    playbackRate: 1,
    updatedAt: Date.now(),
    updatedBy: 'Brad',
  },
  activeMedia: {
    id: 'm1',
    title: 'Interstellar (4K IMAX Master)',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    sourceType: 'mp4',
    posterUrl: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1600&q=80',
    durationSec: 10140,
    progressSec: 1420,
    updatedAt: Date.now(),
  },
  continueWatching: [
    {
      id: 'm1',
      title: 'Interstellar (4K IMAX Master)',
      url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
      sourceType: 'mp4',
      posterUrl: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1600&q=80',
      durationSec: 10140,
      progressSec: 1420,
      updatedAt: Date.now(),
    },
    {
      id: 'm2',
      title: 'Blade Runner 2049',
      url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
      sourceType: 'mp4',
      posterUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1600&q=80',
      durationSec: 9840,
      progressSec: 4200,
      updatedAt: Date.now(),
    },
    {
      id: 'm3',
      title: 'Dune: Part Two',
      url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
      sourceType: 'mp4',
      posterUrl: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1600&q=80',
      durationSec: 9960,
      progressSec: 7800,
      updatedAt: Date.now(),
    },
  ],
  recentMessages: [
    { id: '1', userId: '2', userName: 'Chai', text: 'Hey, are you ready for movie night?', timestamp: Date.now() - 60000 },
    { id: '2', userId: '1', userName: 'Brad', text: 'Audio and sync locked in 4K', timestamp: Date.now() - 30000 },
    { id: '3', userId: '2', userName: 'Chai', text: 'Starting from where we left off!', timestamp: Date.now() - 10000 },
  ],
};

const MOCK_SOCKET = {
  on: () => MOCK_SOCKET,
  off: () => MOCK_SOCKET,
  emit: () => MOCK_SOCKET,
} as unknown as Socket;

export function App() {
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  // Disable previewMode bypass in production environments (VULN-11)
  const previewMode = !import.meta.env.PROD && searchParams ? searchParams.get('preview') : null;

  const storedPin = getValidStoredPin();
  const [pin, setPin] = useState('');
  const [submittedPin, setSubmittedPin] = useState(storedPin);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [joined, setJoined] = useState(previewMode ? previewMode !== 'auth' : !!storedPin);

  const [lockoutUntil, setLockoutUntil] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = sessionStorage.getItem(LOCKOUT_STORAGE_KEY);
      if (saved) {
        const ts = Number(saved);
        if (ts > Date.now()) return ts;
      }
    } catch {}
    return null;
  });

  const [now, setNow] = useState(Date.now());
  const isLocked = !!(lockoutUntil && lockoutUntil > now);

  useEffect(() => {
    if (!lockoutUntil) return;
    const interval = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= lockoutUntil) {
        setLockoutUntil(null);
        setAuthError(null);
        try {
          sessionStorage.removeItem(LOCKOUT_STORAGE_KEY);
        } catch {}
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutUntil]);

  const [authInfo, setAuthInfo] = useState<{
    userName: string;
    isGirlfriend: boolean;
    welcomeMessage?: string;
  } | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrated, setCelebrated] = useState(!!storedPin);

  const handleLogout = () => {
    clearStoredPin();
    setPin('');
    setSubmittedPin('');
    setJoined(false);
    setAuthInfo(null);
    setCelebrated(false);
    setShowCelebration(false);
    socketRef.current?.disconnect();
    setSocketInstance(null);
    setRoom(null);
  };

  const [room, setRoom] = useState<RoomState | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [emojis, setEmojis] = useState<EmojiBurst[]>([]);
  const [connected, setConnected] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const [socketInstance, setSocketInstance] = useState<Socket | null>(null);

  const voice = useVoiceRoom({
    socket: socketInstance,
    roomId: SINGLE_ROOM_ID,
  });

  const handleAddDigit = (digit: string) => {
    if (isLocked || pin.length >= 6) return;
    const nextPin = pin + digit;
    setPin(nextPin);
    setAuthError(null);

    if (nextPin.length === 6) {
      setSubmittedPin(nextPin);
      setJoined(true);
    }
  };

  const handleDeleteDigit = () => {
    if (isLocked || pin.length === 0) return;
    setPin((prev) => prev.slice(0, -1));
    setAuthError(null);
  };

  useEffect(() => {
    if (joined || isLocked) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleAddDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteDigit();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [joined, isLocked, pin]);

  // Auto-expire session after 1 day (24 hours)
  useEffect(() => {
    if (!joined || previewMode) return;

    const checkSessionExpiry = () => {
      const validPin = getValidStoredPin();
      if (!validPin) {
        handleLogout();
      }
    };

    const interval = setInterval(checkSessionExpiry, 60 * 1000);
    window.addEventListener('focus', checkSessionExpiry);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkSessionExpiry);
    };
  }, [joined, previewMode]);

  useEffect(() => {
    if (!joined) return;

    const socket = io(SERVER_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    setSocketInstance(socket);

    socket.on('connect', () => {
      setConnected(true);
      setAuthError(null);
      socket.emit('room:join', {
        roomId: SINGLE_ROOM_ID,
        pin: submittedPin,
      });
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on(
      'room:auth_success',
      (info: { userName: string; isGirlfriend: boolean; welcomeMessage?: string }) => {
        setAuthInfo(info);
        savePinWithOneDayExpiry(submittedPin);
        if (info.isGirlfriend && !storedPin) {
          setShowCelebration(true);
        } else {
          setCelebrated(true);
        }
      }
    );

    socket.on('room:auth_error', (err: { message?: string; isLocked?: boolean; lockedUntil?: number }) => {
      clearStoredPin();
      setAuthError(err?.message || 'Incorrect passcode');
      if (err?.isLocked && err.lockedUntil) {
        setLockoutUntil(err.lockedUntil);
        try {
          sessionStorage.setItem(LOCKOUT_STORAGE_KEY, String(err.lockedUntil));
        } catch {}
      }
      setJoined(false);
      setIsShaking(true);
      setTimeout(() => {
        setIsShaking(false);
        setPin('');
        setSubmittedPin('');
      }, 450);
      socket.disconnect();
    });

    socket.on('room:session_replaced', () => {
      // Disconnect duplicate session to kill ghost audio
      setRoom((prev) => (prev ? { ...prev, activeMedia: null } : null));
      socket.disconnect();
    });

    socket.on('room:state', (nextRoom: RoomState) => {
      setRoom(nextRoom);
      setMessages(nextRoom.recentMessages || []);
      setAuthError(null);
    });

    socket.on('chat:message', (msg: ChatMessage) => {
      setMessages((prev) => [...prev.slice(-49), msg]);
    });

    socket.on('emoji:burst', (burst: EmojiBurst) => {
      setEmojis((prev) => [...prev, burst]);
      window.setTimeout(() => {
        setEmojis((prev) => prev.filter((item) => item.id !== burst.id));
      }, 2400);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketInstance(null);
    };
  }, [joined, submittedPin]);

  if (previewMode === 'player') {
    return (
      <CinemaPlayer
        socket={socketInstance || MOCK_SOCKET}
        roomId={MOCK_PREVIEW_ROOM.roomId}
        media={MOCK_PREVIEW_ROOM.activeMedia!}
        playback={MOCK_PREVIEW_ROOM.playback}
        users={MOCK_PREVIEW_ROOM.users}
        messages={MOCK_PREVIEW_ROOM.recentMessages || []}
        emojis={emojis}
        currentUser="Brad"
        inVoice={true}
        muted={false}
        speakerMuted={false}
        isSpeaking={false}
        isPeerSpeaking={true}
        voiceError={null}
        onExit={() => {
          window.location.search = '?preview=lobby';
        }}
        onSendMessage={(text) => {
          setMessages((prev) => [
            ...prev,
            { id: String(Date.now()), userId: '1', userName: 'Brad', text, timestamp: Date.now() },
          ]);
        }}
        onSendEmoji={(emoji) => {
          setEmojis((prev) => [
            ...prev,
            { id: String(Date.now()), userId: '1', userName: 'Brad', emoji, timestamp: Date.now() },
          ]);
        }}
        onJoinVoice={() => {}}
        onLeaveVoice={() => {}}
        onToggleMute={() => {}}
        onSetMutedState={() => {}}
        onToggleSpeakerMute={() => {}}
      />
    );
  }

  if (previewMode === 'lobby') {
    return (
      <Lobby
        room={{ ...MOCK_PREVIEW_ROOM, activeMedia: null }}
        currentUser="Brad"
        onLogout={() => {
          window.location.search = '?preview=auth';
        }}
        inVoice={true}
        muted={false}
        speakerMuted={false}
        isSpeaking={false}
        isPeerSpeaking={false}
        voiceError={null}
        onPlayMedia={() => {
          window.location.search = '?preview=player';
        }}
        onDeleteMedia={() => {}}
        onJoinVoice={() => {}}
        onLeaveVoice={() => {}}
        onToggleMute={() => {}}
        onSetMutedState={() => {}}
        onToggleSpeakerMute={() => {}}
      />
    );
  }

  if (!joined) {
    return (
      <div className="min-h-screen bg-[#090a0d] flex flex-col items-center justify-center px-4 py-8 select-none text-[#f0f1f4]">
        <div className="w-full max-w-xs flex flex-col items-center">
          {/* Header */}
          <div className="flex flex-col items-center mb-7">
            <div className="w-11 h-11 rounded-xl bg-[#131418] border border-white/[0.08] flex items-center justify-center mb-3.5 text-[#e50914]">
              {isLocked ? (
                <Lock className="w-5 h-5 stroke-[1.5] text-[#e50914] animate-pulse" />
              ) : (
                <Heart className="w-5 h-5 stroke-[1.5] fill-[#e50914]/20 animate-pulse" />
              )}
            </div>
            <h1 className="text-xl font-medium tracking-tight text-[#f0f1f4]">
              Our Place
            </h1>
            <p className={`text-[11px] font-mono mt-1 tracking-wider uppercase ${isLocked ? 'text-[#e50914] font-semibold' : 'text-[#6b7080]'}`}>
              {isLocked ? 'Access Temporarily Locked' : 'Enter Passcode'}
            </p>
          </div>

          {/* 6 Passcode Pips */}
          <div className={`flex items-center justify-center gap-4 my-4 ${isShaking ? 'animate-shake' : ''}`}>
            {[0, 1, 2, 3, 4, 5].map((idx) => {
              const filled = idx < pin.length;
              return (
                <div
                  key={idx}
                  className={`w-3 h-3 rounded-full transition-colors duration-150 ${
                    isLocked
                      ? 'border border-[#e50914]/40 bg-[#e50914]/10'
                      : isShaking
                      ? 'bg-[#e50914] border border-[#e50914]'
                      : filled
                      ? 'bg-[#f0f1f4] border border-white'
                      : 'border border-white/20 bg-transparent'
                  }`}
                />
              );
            })}
          </div>

          {/* Error / Status Text */}
          <div className="min-h-6 flex items-center justify-center mb-4 text-center px-4">
            {authError ? (
              <span className="text-[#e50914] text-xs font-medium px-3 py-1 rounded-lg bg-[#e50914]/10 border border-[#e50914]/20 animate-shake inline-block max-w-[280px]">
                {authError}
              </span>
            ) : null}
          </div>

          {/* Tactile Keypad */}
          <div className={`grid grid-cols-3 gap-3 w-full max-w-[264px] mx-auto transition-opacity duration-200 ${isLocked ? 'opacity-40 pointer-events-none' : ''}`}>
            {KEYPAD_BUTTONS.map((btn) => (
              <button
                key={btn.digit}
                type="button"
                disabled={isLocked}
                onClick={() => handleAddDigit(btn.digit)}
                className={`h-16 rounded-xl bg-[#131418] border border-white/[0.08] flex flex-col items-center justify-center transition-all ${
                  isLocked
                    ? 'cursor-not-allowed'
                    : 'hover:bg-[#1a1b21] active:bg-[#20222a] active:scale-[0.98]'
                }`}
              >
                <span className="text-xl font-mono text-[#f0f1f4] leading-none">
                  {btn.digit}
                </span>
                {btn.letters && (
                  <span className="text-[8px] font-mono tracking-widest text-[#6b7080] mt-1 uppercase">
                    {btn.letters}
                  </span>
                )}
              </button>
            ))}

            {/* Clear */}
            <div className="h-16 w-full flex items-center justify-center">
              {!isLocked && pin.length > 0 ? (
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => setPin('')}
                  className="text-xs text-[#6b7080] hover:text-[#f0f1f4] transition font-mono tracking-wider uppercase active:scale-95 py-2 px-3"
                >
                  Clear
                </button>
              ) : null}
            </div>

            {/* 0 */}
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleAddDigit('0')}
              className={`h-16 rounded-xl bg-[#131418] border border-white/[0.08] flex flex-col items-center justify-center transition-all ${
                isLocked
                  ? 'cursor-not-allowed'
                  : 'hover:bg-[#1a1b21] active:bg-[#20222a] active:scale-[0.98]'
              }`}
            >
              <span className="text-xl font-mono text-[#f0f1f4] leading-none">0</span>
            </button>

            {/* Delete */}
            <div className="h-16 w-full flex items-center justify-center">
              {!isLocked && pin.length > 0 ? (
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={handleDeleteDigit}
                  aria-label="Delete digit"
                  className="h-16 w-full rounded-xl flex items-center justify-center text-[#9ba0ad] hover:text-white active:scale-95 transition"
                >
                  <Delete className="w-5 h-5 stroke-[1.5]" />
                </button>
              ) : null}
            </div>
          </div>

          <p className="text-[11px] text-[#6b7080] font-mono mt-6 tracking-wide text-center">
            {isLocked ? 'Keypad disabled until lockout expires' : 'Tap key or press numbers 0–9'}
          </p>
        </div>
      </div>
    );
  }

  // If girlfriend entered her passcode, show welcome celebration
  if (showCelebration) {
    return (
      <PartyCelebration
        userName={authInfo?.userName || 'Priya'}
        message={authInfo?.welcomeMessage}
        onFinish={() => {
          setShowCelebration(false);
          setCelebrated(true);
        }}
      />
    );
  }

  if (!room || !socketInstance || (!celebrated && authInfo?.isGirlfriend)) {
    return (
      <div className="min-h-screen bg-[#090a0d] flex flex-col items-center justify-center gap-3 text-[#9ba0ad]">
        <div className="w-6 h-6 rounded-full border-2 border-[#e50914] border-t-transparent animate-spin" />
        <p className="text-xs font-mono tracking-wide">
          {connected ? 'Entering our place...' : 'Connecting...'}
        </p>
      </div>
    );
  }

  if (room.activeMedia) {
    return (
      <CinemaPlayer
        socket={socketInstance}
        roomId={room.roomId}
        media={room.activeMedia}
        playback={room.playback}
        users={room.users}
        messages={messages}
        emojis={emojis}
        currentUser={authInfo?.userName || 'Brad'}
        inVoice={voice.inVoice}
        muted={voice.muted}
        speakerMuted={voice.speakerMuted}
        isSpeaking={voice.isSpeaking}
        isPeerSpeaking={voice.isPeerSpeaking}
        voiceError={voice.voiceError}
        onExit={() => socketInstance.emit('media:close')}
        onSendMessage={(text) => socketInstance.emit('chat:send', { roomId: room.roomId, text })}
        onSendEmoji={(emoji) => socketInstance.emit('emoji:send', { roomId: room.roomId, emoji })}
        onJoinVoice={voice.joinVoice}
        onLeaveVoice={voice.leaveVoice}
        onToggleMute={voice.toggleMute}
        onSetMutedState={voice.setMutedState}
        onToggleSpeakerMute={voice.toggleSpeakerMute}
      />
    );
  }

  return (
    <Lobby
      room={room}
      currentUser={authInfo?.userName || 'Brad'}
      onLogout={handleLogout}
      inVoice={voice.inVoice}
      muted={voice.muted}
      speakerMuted={voice.speakerMuted}
      isSpeaking={voice.isSpeaking}
      isPeerSpeaking={voice.isPeerSpeaking}
      voiceError={voice.voiceError}
      onPlayMedia={(url, title, posterUrl) =>
        socketInstance.emit('media:load', { roomId: room.roomId, url, title, posterUrl })
      }
      onDeleteMedia={(mediaId) => {
        setRoom((prev) =>
          prev
            ? {
                ...prev,
                continueWatching: prev.continueWatching.filter((m) => m.id !== mediaId),
                activeMedia: prev.activeMedia?.id === mediaId ? null : prev.activeMedia,
              }
            : prev
        );
        socketInstance.emit('media:delete', { roomId: room.roomId, mediaId });
      }}
      onJoinVoice={voice.joinVoice}
      onLeaveVoice={voice.leaveVoice}
      onToggleMute={voice.toggleMute}
      onSetMutedState={voice.setMutedState}
      onToggleSpeakerMute={voice.toggleSpeakerMute}
    />
  );
}

export default App;
