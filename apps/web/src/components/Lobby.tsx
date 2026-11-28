import { FormEvent, useState } from 'react';
import { Film, Link2, LogOut, Play, Plus, Trash2 } from 'lucide-react';
import type { MediaItem, RoomState } from '@cinema-sync/shared';

interface LobbyProps {
  room: RoomState;
  currentUser: string;
  onLogout: () => void;
  inVoice: boolean;
  muted: boolean;
  voiceError: string | null;
  onPlayMedia: (url: string, title?: string, posterUrl?: string) => void;
  onDeleteMedia?: (mediaId: string) => void;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMute: () => void;
}

function formatTime(sec: number): string {
  if (!sec || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function getGreeting(name: string): { salutation: string; name: string } {
  const hour = new Date().getHours();
  let salutation = 'Good evening';
  if (hour >= 5 && hour < 12) salutation = 'Good morning';
  else if (hour >= 12 && hour < 17) salutation = 'Good afternoon';
  return { salutation, name };
}

export function Lobby({
  room,
  currentUser,
  onLogout,
  inVoice: _inVoice,
  muted: _muted,
  voiceError: _voiceError,
  onPlayMedia,
  onDeleteMedia,
  onJoinVoice: _onJoinVoice,
  onLeaveVoice: _onLeaveVoice,
  onToggleMute: _onToggleMute,
}: LobbyProps) {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [showUrlBar, setShowUrlBar] = useState(false);

  const heroItem: MediaItem | undefined = room.continueWatching[0];

  const partnerName = currentUser.toLowerCase().includes('chai') ? 'Brad' : 'Chai';
  const isPartnerOnline = room.users.some(
    (u) => u.name.toLowerCase() === partnerName.toLowerCase()
  );
  const greeting = getGreeting(currentUser);

  const handleLoadUrl = (e: FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    onPlayMedia(urlInput.trim(), titleInput.trim() || undefined);
    setUrlInput('');
    setTitleInput('');
    setShowUrlBar(false);
  };

  return (
    <div className="min-h-screen bg-[#141414] text-white flex flex-col">
      {/* Top translucent navbar */}
      <header className="fixed top-0 inset-x-0 z-30 flex items-center justify-between px-5 sm:px-10 py-4 bg-gradient-to-b from-black/90 via-black/50 to-transparent">
        {/* Left: Personalized Time Greeting */}
        <div className="flex items-center gap-2">
          <span className="text-[#E50914] font-black tracking-tight text-xl sm:text-2xl">
            {greeting.salutation},
          </span>
          <span className="text-white font-bold text-xl sm:text-2xl tracking-tight">
            {greeting.name}
          </span>
        </div>

        {/* Right: Partner Online Status + Profile & Exit */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Partner online status indicator */}
          <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 text-xs shadow-lg">
            <span
              className={`w-2 h-2 rounded-full ${
                isPartnerOnline ? 'bg-emerald-400 animate-pulse' : 'bg-neutral-600'
              }`}
            />
            <span className={isPartnerOnline ? 'text-neutral-200 font-medium' : 'text-neutral-400'}>
              {partnerName} is {isPartnerOnline ? 'online' : 'offline'}
            </span>
          </div>

          {/* Profile Pill & Exit Button */}
          <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md pl-2 pr-1.5 py-1 rounded-full border border-white/15 shadow-xl">
            <div className="w-6 h-6 rounded-full bg-[#E50914] text-white flex items-center justify-center text-xs font-bold">
              {currentUser.slice(0, 1).toUpperCase()}
            </div>
            <span className="text-xs font-medium text-neutral-200 hidden sm:inline">
              {currentUser}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1 text-[11px] font-medium text-neutral-300 hover:text-white bg-white/10 hover:bg-white/20 active:scale-95 px-2.5 py-1 rounded-full transition ml-0.5"
              title="Log out & Exit"
            >
              <LogOut className="w-3 h-3 text-neutral-400" />
              <span>Exit</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-bleed Hero Banner */}
      <section className="relative w-full h-[68vh] min-h-[440px] flex items-end">
        <img
          src={
            heroItem?.posterUrl ||
            'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1600&q=80'
          }
          alt={heroItem?.title || 'Featured Screening'}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/45 to-black/30" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/35 to-transparent" />

        <div className="relative z-10 px-5 sm:px-10 pb-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#E50914] mb-2">
            <Film className="w-3.5 h-3.5" />
            Private Watch Room
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-3">
            {heroItem?.title || 'Ready for Movie Night'}
          </h1>
          <p className="text-sm sm:text-base text-neutral-300 mb-6 max-w-xl">
            Synchronized playback across all our devices with real-time reactions and private chat.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {heroItem && (
              <button
                onClick={() => onPlayMedia(heroItem.url, heroItem.title, heroItem.posterUrl)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#E50914] hover:bg-[#f40612] text-white font-semibold text-sm sm:text-base shadow-lg shadow-[#E50914]/30 transition active:scale-95"
              >
                <Play className="w-5 h-5 fill-white" />
                Play Together
              </button>
            )}

            <button
              onClick={() => setShowUrlBar((v) => !v)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-black/60 hover:bg-black/80 border border-white/20 text-white font-medium text-sm sm:text-base transition"
            >
              <Plus className="w-4 h-4" />
              Load Movie / Link
            </button>
          </div>
        </div>
      </section>

      {/* Paste Personal MP4 / HLS / YouTube Link Panel */}
      {showUrlBar && (
        <section className="px-5 sm:px-10 -mt-2 mb-6 relative z-20">
          <form
            onSubmit={handleLoadUrl}
            className="max-w-3xl bg-[#1f1f1f] border border-white/10 rounded-xl p-4 flex flex-col gap-3 shadow-2xl"
          >
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 flex items-center gap-2 bg-black/50 rounded-lg px-3 py-2.5">
                <Link2 className="w-4 h-4 text-neutral-400 shrink-0" />
                <input
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Paste IMDb link (e.g. imdb.com/title/tt12042730), YouTube, or MP4..."
                  className="w-full bg-transparent text-sm text-white placeholder-neutral-500 outline-none"
                  required
                />
              </div>
              <input
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Title (optional)"
                className="sm:w-48 bg-black/50 rounded-lg px-3 py-2.5 text-sm text-white placeholder-neutral-500 outline-none"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#E50914] hover:bg-[#f40612] font-semibold text-sm text-white transition shrink-0"
              >
                Watch Now
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-neutral-400">
              <span className="text-neutral-500">Supports:</span>
              <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-neutral-300">IMDb Movie (e.g. tt12042730)</span>
              <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-neutral-300">YouTube</span>
              <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-neutral-300">VidCore</span>
              <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-neutral-300">MP4 / HLS</span>
            </div>
          </form>
        </section>
      )}

      {/* Continue Watching Row */}
      <section className="px-5 sm:px-10 pb-14 pt-2">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">Continue Watching</h2>
          <span className="text-xs text-neutral-400">Live synced for everyone</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {room.continueWatching.map((item) => {
            const pct =
              item.durationSec > 0
                ? Math.min(100, Math.round((item.progressSec / item.durationSec) * 100))
                : 0;

            return (
              <div
                key={item.id}
                onClick={() => onPlayMedia(item.url, item.title, item.posterUrl)}
                className="group text-left relative rounded-lg overflow-hidden bg-[#1f1f1f] transition-transform duration-200 hover:scale-[1.02] cursor-pointer"
              >
                <div className="relative aspect-video w-full overflow-hidden">
                  <img
                    src={item.posterUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:brightness-110 transition"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <span className="absolute top-2.5 left-2.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-black/70 text-neutral-200">
                    {item.sourceType}
                  </span>
                  {onDeleteMedia && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteMedia(item.id);
                      }}
                      title="Remove from list"
                      className="absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full bg-black/70 hover:bg-[#E50914] flex items-center justify-center text-white/75 hover:text-white transition shadow opacity-80 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                    <div className="w-12 h-12 rounded-full bg-[#E50914]/90 flex items-center justify-center shadow-lg">
                      <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                    </div>
                  </div>
                </div>

                {/* Crimson progress bar */}
                <div className="h-1 w-full bg-neutral-700">
                  <div
                    className="h-full bg-[#E50914] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="p-3.5 flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm truncate">{item.title}</span>
                  <span className="text-xs text-neutral-400 shrink-0">
                    {formatTime(item.progressSec)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
