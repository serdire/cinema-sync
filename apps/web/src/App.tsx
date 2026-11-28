import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Delete, Heart } from 'lucide-react';
import type { ChatMessage, EmojiBurst, RoomState } from '@cinema-sync/shared';
import { Lobby } from './components/Lobby';
import { CinemaPlayer } from './components/CinemaPlayer';
import { useVoiceRoom } from './hooks/useVoiceRoom';

const SERVER_URL =
  import.meta.env.VITE_SERVER_URL || 'https://cinema-sync-server.onrender.com';
const SINGLE_ROOM_ID = 'CINEMA-01';

const KEYPAD_BUTTONS = [
  { digit: '1', letters: '' },
  { digit: '2', letters: 'A B C' },
  { digit: '3', letters: 'D E F' },
  { digit: '4', letters: 'G H I' },
  { digit: '5', letters: 'J K L' },
  { digit: '6', letters: 'M N O' },
  { digit: '7', letters: 'P Q R S' },
  { digit: '8', letters: 'T U V' },
  { digit: '9', letters: 'W X Y Z' },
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

    const colors = [
      '#ff2a6d',
      '#ff69b4',
      '#ffd700',
      '#ff007f',
      '#00f5d4',
      '#a06cd5',
      '#ffffff',
      '#ff9e00',
    ];

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      color: string;
      rotation: number;
      vRot: number;
      shape: 'rect' | 'circle' | 'heart';
      opacity: number;
    }

    const particles: Particle[] = [];

    // Launch confetti cannons from both bottom corners
    for (let i = 0; i < 180; i++) {
      const fromLeft = i % 2 === 0;
      const angle = fromLeft
        ? -Math.PI / 4 + (Math.random() - 0.5) * 0.7
        : -Math.PI * 0.75 + (Math.random() - 0.5) * 0.7;
      const speed = 12 + Math.random() * 18;
      particles.push({
        x: fromLeft ? 0 : width,
        y: height * 0.9,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 7 + Math.random() * 9,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        shape: i % 4 === 0 ? 'heart' : i % 3 === 0 ? 'circle' : 'rect',
        opacity: 1,
      });
    }

    let animId: number;
    const gravity = 0.35;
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

        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'heart') {
          const s = p.size * 0.55;
          ctx.beginPath();
          ctx.moveTo(0, s * 0.3);
          ctx.bezierCurveTo(-s, -s * 0.6, -s * 1.2, s * 0.4, 0, s * 1.2);
          ctx.bezierCurveTo(s * 1.2, s * 0.4, s, -s * 0.6, 0, s * 0.3);
          ctx.fill();
        }
        ctx.restore();
      });

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    const timer = setTimeout(() => {
      onFinish();
    }, 4200);

    return () => {
      cancelAnimationFrame(animId);
      clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
    };
  }, [onFinish]);

  return (
    <div className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-6 select-none animate-fadeIn">
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />
      <div className="relative z-10 flex flex-col items-center text-center max-w-md mx-auto space-y-4">
        <div className="text-6xl sm:text-7xl animate-bounce">🎉</div>
        <div className="flex items-center gap-2 text-2xl sm:text-4xl font-bold text-white tracking-tight">
          <span>Welcome, {userName}!</span>
          <span className="text-rose-500">❤️</span>
        </div>
        <p className="text-base sm:text-lg text-rose-200/90 font-medium max-w-sm">
          {message || 'Our cinema is ready for you ✨🍿'}
        </p>
        <p className="text-xs text-neutral-400">
          Entering our private screening room...
        </p>
        <button
          onClick={onFinish}
          className="mt-4 px-7 py-3 rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-[#E50914] text-white font-semibold text-sm hover:opacity-95 active:scale-95 shadow-xl shadow-rose-500/30 transition flex items-center gap-2"
        >
          <span>Enter Cinema</span>
          <span>🍿</span>
        </button>
      </div>
    </div>
  );
}

const PIN_STORAGE_KEY = 'cinema_sync_pin';

export function App() {
  const storedPin = typeof window !== 'undefined' ? localStorage.getItem(PIN_STORAGE_KEY) || '' : '';
  const [pin, setPin] = useState('');
  const [submittedPin, setSubmittedPin] = useState(storedPin);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [joined, setJoined] = useState(!!storedPin);

  const [authInfo, setAuthInfo] = useState<{
    userName: string;
    isGirlfriend: boolean;
    welcomeMessage?: string;
  } | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrated, setCelebrated] = useState(!!storedPin);

  const handleLogout = () => {
    try {
      localStorage.removeItem(PIN_STORAGE_KEY);
    } catch {}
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
    if (pin.length >= 6) return;
    const nextPin = pin + digit;
    setPin(nextPin);
    setAuthError(null);

    if (nextPin.length === 6) {
      setSubmittedPin(nextPin);
      setJoined(true);
    }
  };

  const handleDeleteDigit = () => {
    if (pin.length > 0) {
      setPin((prev) => prev.slice(0, -1));
      setAuthError(null);
    }
  };

  useEffect(() => {
    if (joined) return;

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
  }, [joined, pin]);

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
        try {
          localStorage.setItem(PIN_STORAGE_KEY, submittedPin);
        } catch {}
        if (info.isGirlfriend && !storedPin) {
          setShowCelebration(true);
        } else {
          setCelebrated(true);
        }
      }
    );

    socket.on('room:auth_error', (err: { message?: string }) => {
      try {
        localStorage.removeItem(PIN_STORAGE_KEY);
      } catch {}
      setAuthError(err?.message || 'Incorrect passcode');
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

  if (!joined) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#141414] via-[#0c0c0c] to-black flex flex-col items-center justify-center px-4 py-8 select-none text-white">
        <div className="w-full max-w-sm flex flex-col items-center">
          {/* Couple Romantic Header */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-12 h-12 rounded-full bg-[#E50914]/15 border border-[#E50914]/30 flex items-center justify-center mb-3 shadow-[0_0_24px_rgba(229,9,20,0.35)]">
              <Heart className="w-5 h-5 text-[#E50914] fill-[#E50914]/30 animate-pulse" />
            </div>
            <h1 className="text-2xl font-light tracking-wide text-neutral-100">
              Our Place
            </h1>
            <p className="text-xs text-neutral-400 mt-1 font-medium tracking-widest uppercase">
              Enter Passcode
            </p>
          </div>

          {/* 6 Passcode Dots */}
          <div className={`flex items-center justify-center gap-5 my-5 ${isShaking ? 'animate-shake' : ''}`}>
            {[0, 1, 2, 3, 4, 5].map((idx) => {
              const filled = idx < pin.length;
              return (
                <div
                  key={idx}
                  className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                    isShaking
                      ? 'bg-[#E50914] border-2 border-[#f40612] shadow-[0_0_12px_rgba(229,9,20,0.8)]'
                      : filled
                      ? 'bg-white border-2 border-white scale-110 shadow-[0_0_8px_rgba(255,255,255,0.7)]'
                      : 'border-2 border-white/30 bg-transparent'
                  }`}
                />
              );
            })}
          </div>

          {/* Error / Status Text */}
          <div className="h-6 flex items-center justify-center mb-5">
            {authError ? (
              <span className="text-[#E50914] text-xs font-semibold tracking-wide bg-[#E50914]/15 border border-[#E50914]/30 px-3.5 py-1 rounded-full animate-shake">
                {authError}
              </span>
            ) : null}
          </div>

          {/* iPhone Keypad */}
          <div className="grid grid-cols-3 gap-x-6 sm:gap-x-7 gap-y-4 max-w-[270px] sm:max-w-[300px] mx-auto">
            {KEYPAD_BUTTONS.map((btn) => (
              <button
                key={btn.digit}
                type="button"
                onClick={() => handleAddDigit(btn.digit)}
                className="w-[72px] h-[72px] sm:w-[78px] sm:h-[78px] rounded-full bg-white/[0.08] hover:bg-white/[0.18] active:bg-white/30 active:scale-95 transition-all flex flex-col items-center justify-center border border-white/5 backdrop-blur-md shadow-sm"
              >
                <span className="text-2xl sm:text-3xl font-light text-white leading-none">
                  {btn.digit}
                </span>
                {btn.letters && (
                  <span className="text-[8px] font-semibold tracking-[0.2em] text-neutral-400 mt-1 uppercase">
                    {btn.letters}
                  </span>
                )}
              </button>
            ))}

            {/* Row 4: Clear */}
            <div className="flex items-center justify-center">
              {pin.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setPin('')}
                  className="text-xs text-neutral-400 hover:text-white transition font-medium tracking-wider uppercase active:scale-95 py-2 px-3"
                >
                  Clear
                </button>
              ) : null}
            </div>

            {/* 0 */}
            <button
              type="button"
              onClick={() => handleAddDigit('0')}
              className="w-[72px] h-[72px] sm:w-[78px] sm:h-[78px] rounded-full bg-white/[0.08] hover:bg-white/[0.18] active:bg-white/30 active:scale-95 transition-all flex flex-col items-center justify-center border border-white/5 backdrop-blur-md shadow-sm"
            >
              <span className="text-2xl sm:text-3xl font-light text-white leading-none">0</span>
            </button>

            {/* Delete */}
            <div className="flex items-center justify-center">
              {pin.length > 0 ? (
                <button
                  type="button"
                  onClick={handleDeleteDigit}
                  aria-label="Delete digit"
                  className="w-[72px] h-[72px] sm:w-[78px] sm:h-[78px] flex items-center justify-center text-neutral-300 hover:text-white active:scale-90 transition"
                >
                  <Delete className="w-6 h-6 stroke-[1.75]" />
                </button>
              ) : null}
            </div>
          </div>

          <p className="text-[11px] text-neutral-500 mt-6 tracking-wide text-center">
            Tap circles or use number keys (0-9)
          </p>
        </div>
      </div>
    );
  }

  // If girlfriend entered her passcode, show party popper celebration!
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
      <div className="min-h-screen bg-[#141414] flex flex-col items-center justify-center gap-3 text-neutral-300">
        <div className="w-8 h-8 rounded-full border-2 border-[#E50914] border-t-transparent animate-spin" />
        <p className="text-sm">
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
