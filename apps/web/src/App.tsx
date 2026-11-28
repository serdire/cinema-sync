import { FormEvent, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { ChatMessage, EmojiBurst, RoomState } from '@cinema-sync/shared';
import { Lobby } from './components/Lobby';
import { CinemaPlayer } from './components/CinemaPlayer';
import { useVoiceRoom } from './hooks/useVoiceRoom';

const SERVER_URL =
  import.meta.env.VITE_SERVER_URL || 'https://cinema-sync-server.onrender.com';
const SINGLE_ROOM_ID = 'CINEMA-01';

export function App() {
  const [userName, setUserName] = useState(() => localStorage.getItem('cs_name') || '');
  const [password, setPassword] = useState(() => localStorage.getItem('cs_pass') || '');
  const [authError, setAuthError] = useState<string | null>(null);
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

  useEffect(() => {
    if (!joined) return;

    const socket = io(SERVER_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    setSocketInstance(socket);

    socket.on('connect', () => {
      setConnected(true);
      setAuthError(null);
      socket.emit('room:join', { roomId: SINGLE_ROOM_ID, userName, password });
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('room:auth_error', (err: { message?: string }) => {
      setAuthError(err?.message || 'Incorrect room password');
      setJoined(false);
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
  }, [joined, password, userName]);

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    if (!userName.trim() || !password.trim()) return;
    setAuthError(null);
    localStorage.setItem('cs_name', userName.trim());
    localStorage.setItem('cs_pass', password.trim());
    setJoined(true);
  };

  if (!joined) {
    return (
      <div className="min-h-screen bg-[#141414] flex items-center justify-center px-5">
        <form
          onSubmit={handleJoin}
          className="w-full max-w-md bg-black/75 border border-white/10 rounded-2xl p-8 shadow-2xl space-y-6"
        >
          <div>
            <div className="text-[#E50914] font-black text-3xl tracking-tight mb-1">CINEMA</div>
            <p className="text-sm text-neutral-400">
              Private screening room. Enter your name and password.
            </p>
          </div>

          {authError && (
            <div className="bg-red-500/20 border border-red-500/50 text-red-200 text-xs px-3.5 py-2.5 rounded-lg">
              {authError}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
                Your Name
              </label>
              <input
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="e.g. Alex"
                className="w-full bg-[#1f1f1f] border border-white/10 rounded-lg px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-[#E50914] transition"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setAuthError(null);
                }}
                placeholder="Enter password..."
                className="w-full bg-[#1f1f1f] border border-white/10 rounded-lg px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-[#E50914] transition"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-lg bg-[#E50914] hover:bg-[#f40612] font-bold text-sm text-white transition active:scale-[0.99] shadow-lg shadow-[#E50914]/25"
          >
            Enter Cinema
          </button>
        </form>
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
