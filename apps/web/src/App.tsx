import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Delete, Lock } from 'lucide-react';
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

export function App() {
  const [userName, setUserName] = useState(() => localStorage.getItem('cs_name') || '');
  const [pin, setPin] = useState('');
  const [submittedPin, setSubmittedPin] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [joined, setJoined] = useState(false);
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
      const finalName = (userName.trim() || 'Alex').slice(0, 24);
      if (!userName.trim()) {
        setUserName(finalName);
      }
      localStorage.setItem('cs_name', finalName);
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
      if (document.activeElement?.tagName === 'INPUT') {
        if (e.key === 'Enter') {
          (document.activeElement as HTMLElement)?.blur();
        }
        return;
      }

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
  }, [joined, pin, userName]);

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
        userName: userName.trim() || 'Alex',
        pin: submittedPin,
      });
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('room:auth_error', (err: { message?: string }) => {
      setAuthError(err?.message || 'Incorrect PIN');
      setJoined(false);
      setIsShaking(true);
      setTimeout(() => {
        setIsShaking(false);
        setPin('');
        setSubmittedPin('');
      }, 450);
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
  }, [joined, submittedPin, userName]);

  if (!joined) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#161616] via-[#0d0d0d] to-black flex flex-col items-center justify-center px-4 py-8 select-none text-white">
        <div className="w-full max-w-sm flex flex-col items-center">
          {/* Header */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-3 shadow-inner">
              <Lock className="w-5 h-5 text-[#E50914]" />
            </div>
            <div className="text-[#E50914] font-black text-2xl tracking-wider">CINEMA</div>
            <p className="text-sm font-medium text-neutral-300 mt-1">Enter 6-Digit Passcode</p>
          </div>

          {/* Name Pill */}
          <div className="mb-6 flex items-center gap-2 bg-white/5 border border-white/10 hover:border-white/20 rounded-full px-4 py-1.5 transition">
            <span className="text-xs text-neutral-400">Name:</span>
            <input
              type="text"
              value={userName}
              onChange={(e) => {
                setUserName(e.target.value);
                localStorage.setItem('cs_name', e.target.value);
              }}
              placeholder="e.g. Brad"
              maxLength={20}
              className="bg-transparent text-xs text-white placeholder-neutral-500 font-semibold outline-none w-24 text-center"
            />
          </div>

          {/* 6 Passcode Dots */}
          <div className={`flex items-center justify-center gap-4.5 mb-4 ${isShaking ? 'animate-shake' : ''}`}>
            {[0, 1, 2, 3, 4, 5].map((idx) => {
              const filled = idx < pin.length;
              return (
                <div
                  key={idx}
                  className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                    isShaking
                      ? 'bg-red-500 border-2 border-red-400 shadow-[0_0_12px_rgba(239,68,68,0.7)]'
                      : filled
                      ? 'bg-white border-2 border-white scale-110 shadow-[0_0_8px_rgba(255,255,255,0.7)]'
                      : 'border-2 border-white/35 bg-transparent'
                  }`}
                />
              );
            })}
          </div>

          {/* Error / Status Text */}
          <div className="h-6 flex items-center justify-center mb-5">
            {authError ? (
              <span className="text-red-400 text-xs font-semibold tracking-wide bg-red-500/15 border border-red-500/30 px-3.5 py-1 rounded-full animate-pulse">
                {authError}
              </span>
            ) : (
              <span className="text-neutral-500 text-xs tracking-wider">
                Single private screening room
              </span>
            )}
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

            {/* Row 4: Cancel / Clear */}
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

  if (!room || !socketInstance) {
    return (
      <div className="min-h-screen bg-[#141414] flex flex-col items-center justify-center gap-3 text-neutral-300">
        <div className="w-8 h-8 rounded-full border-2 border-[#E50914] border-t-transparent animate-spin" />
        <p className="text-sm">
          {connected ? 'Entering cinema...' : 'Connecting to cinema...'}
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
        inVoice={voice.inVoice}
        muted={voice.muted}
        voiceError={voice.voiceError}
        onExit={() => socketInstance.emit('media:close')}
        onSendMessage={(text) => socketInstance.emit('chat:send', { roomId: room.roomId, text })}
        onSendEmoji={(emoji) => socketInstance.emit('emoji:send', { roomId: room.roomId, emoji })}
        onJoinVoice={voice.joinVoice}
        onLeaveVoice={voice.leaveVoice}
        onToggleMute={voice.toggleMute}
      />
    );
  }

  return (
    <Lobby
      room={room}
      inVoice={voice.inVoice}
      muted={voice.muted}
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
    />
  );
}

export default App;
