import { FormEvent, useState } from 'react';
import {
  Clock,
  Film,
  Link2,
  LogOut,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Play,
  Plus,
  Radio,
  Trash2,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { MediaItem, RoomState } from '@cinema-sync/shared';
import { NetflixAvatar } from './NetflixAvatar';
import { VoicePill } from './VoicePill';

interface LobbyProps {
  room: RoomState;
  currentUser: string;
  onLogout: () => void;
  inVoice: boolean;
  muted: boolean;
  speakerMuted?: boolean;
  isSpeaking?: boolean;
  isPeerSpeaking?: boolean;
  voiceError: string | null;
  onPlayMedia: (url: string, title?: string, posterUrl?: string) => void;
  onDeleteMedia?: (mediaId: string) => void;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMute: () => void;
  onSetMutedState?: (muted: boolean) => void;
  onToggleSpeakerMute?: () => void;
}

function formatTime(sec: number): string {
  if (!sec || sec <= 0) return '0:00';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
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
  inVoice,
  muted,
  speakerMuted = false,
  isSpeaking = false,
  isPeerSpeaking = false,
  voiceError,
  onPlayMedia,
  onDeleteMedia,
  onJoinVoice,
  onLeaveVoice,
  onToggleMute,
  onSetMutedState,
  onToggleSpeakerMute,
}: LobbyProps) {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [showProfileMenu, setShowProfileMenu] = useState(false);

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
  };

  return (
    <div className="min-h-screen bg-[#090a0d] text-[#f0f1f4] flex flex-col font-sans selection:bg-[#e50914] selection:text-white">
      {/* Top Architectural Navigation Bar */}
      <header className="fixed top-0 inset-x-0 z-30 h-14 bg-[#090a0d]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2">
          {/* Brand & Personalized Greeting */}
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#131418] border border-white/[0.08] flex items-center justify-center text-[#e50914] shrink-0">
              <Film className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[1.5]" />
            </div>
            <div className="flex items-center gap-1.5 truncate">
              <div className="flex items-baseline gap-1 sm:gap-1.5 truncate text-xs sm:text-base">
                <span className="text-[#e50914] font-bold tracking-tight shrink-0">
                  {greeting.salutation},
                </span>
                <span className="text-[#f0f1f4] font-medium tracking-tight truncate max-w-[70px] xs:max-w-[130px] sm:max-w-none">
                  {greeting.name}
                </span>
              </div>
              <span className="hidden sm:inline-block h-3 w-px bg-white/[0.08]" />
              <span className="hidden sm:inline-block font-mono text-[10px] text-[#6b7080] tracking-wider uppercase shrink-0">
                Our Place
              </span>
            </div>
          </div>

          {/* Right Presences & Actions */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 relative">
            {/* Partner Presence Badge */}
            <div className="flex items-center gap-1.5 sm:gap-2 bg-[#131418] border border-white/[0.08] px-1.5 sm:px-2.5 h-8 sm:h-9 rounded-full text-xs shrink-0">
              <NetflixAvatar
                name={partnerName}
                isOnline={isPartnerOnline}
                size="xs"
                showSleepAnimation={true}
              />
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#9ba0ad]">
                <span>{partnerName}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isPartnerOnline ? 'bg-emerald-400' : 'bg-neutral-600'
                  }`}
                />
                <span className="font-mono text-[11px] text-[#6b7080]">
                  {isPartnerOnline ? 'Active' : 'Away'}
                </span>
              </span>
            </div>

            {/* Voice Pill */}
            <VoicePill
              users={room.users.filter((u) => u.name !== currentUser)}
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

            {/* Profile Avatar Button */}
            <button
              type="button"
              onClick={() => setShowProfileMenu((v) => !v)}
              className="h-8 w-8 sm:h-9 sm:w-9 rounded-full overflow-hidden border border-white/[0.08] hover:border-white/20 transition-colors flex items-center justify-center p-0.5 shrink-0"
              title={`${currentUser} (Profile & Session)`}
              aria-label="Profile and session"
            >
              <NetflixAvatar
                name={currentUser}
                isOnline={true}
                size="xs"
                showStatusIndicator={false}
              />
            </button>

            {/* Profile Menu Dropdown */}
            {showProfileMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowProfileMenu(false)}
                />
                <div className="absolute right-0 top-12 bg-[#131418] border border-white/[0.08] rounded-xl p-3 shadow-xl w-52 z-50 flex flex-col gap-2 animate-fadeIn">
                  <div className="flex items-center gap-2.5 pb-2 border-b border-white/[0.08]">
                    <NetflixAvatar
                      name={currentUser}
                      isOnline={true}
                      size="sm"
                      showStatusIndicator={false}
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-medium text-[#f0f1f4] truncate">
                        {currentUser}
                      </span>
                      <span className="text-[10px] font-mono text-emerald-400">
                        Session Active
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      onLogout();
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-[#1a1b21] hover:bg-[#e50914] text-[#9ba0ad] hover:text-white text-xs font-medium transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>Lock Screening Room</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Architectural Grid */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 pt-20 sm:pt-24 pb-16 space-y-6 sm:space-y-8">
        {/* Section 1: Dual-Module Grid (Primary Stage + Telemetry Console) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Stage Cinema Viewport (Col 1 to 8) */}
          <div className="lg:col-span-8 bg-[#131418] border border-white/[0.08] rounded-2xl overflow-hidden relative group">
            <div className="relative min-h-[260px] xs:min-h-0 aspect-[4/3] xs:aspect-video w-full overflow-hidden bg-black">
              <img
                src={
                  heroItem?.posterUrl ||
                  'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1600&q=80'
                }
                alt={heroItem?.title || 'Screening Canvas'}
                className="w-full h-full object-cover opacity-85 transition-opacity duration-300 group-hover:opacity-95"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090a0d] via-[#090a0d]/40 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#090a0d]/80 via-transparent to-transparent" />

              {/* Top Meta Badges */}
              <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 flex items-center justify-between">
                <span className="font-mono text-[9px] sm:text-[10px] tracking-wider uppercase px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md bg-[#090a0d]/80 border border-white/[0.08] text-[#f0f1f4] flex items-center gap-1.5 backdrop-blur-sm">
                  <Tv className="w-3 h-3 text-[#e50914] stroke-[1.5]" />
                  {heroItem?.sourceType || 'Master Stream'}
                </span>

                <span className="font-mono text-[9px] sm:text-[10px] tracking-wider uppercase px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md bg-[#090a0d]/80 border border-white/[0.08] text-[#9ba0ad] flex items-center gap-1.5 backdrop-blur-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span className="hidden sm:inline">Synced Playback</span>
                  <span className="sm:hidden">Synced</span>
                </span>
              </div>

              {/* Bottom Canvas Content */}
              <div className="absolute bottom-3 left-3 right-3 sm:bottom-6 sm:left-6 sm:right-6 flex flex-col gap-1.5 sm:gap-2">
                <div className="space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-[#e50914]">
                    Featured Screening
                  </p>
                  <h1 className="text-xl sm:text-3xl font-medium tracking-tight text-[#f0f1f4] truncate">
                    {heroItem?.title || 'Screening Room Ready'}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-[#9ba0ad] pt-1">
                  {heroItem?.durationSec ? (
                    <span className="flex items-center gap-1 shrink-0">
                      <Clock className="w-3.5 h-3.5 stroke-[1.5]" />
                      {formatTime(heroItem.durationSec)}
                    </span>
                  ) : null}
                  <span className="shrink-0">4K HDR</span>
                  <span className="hidden sm:inline shrink-0">Studio Calibrated</span>
                  <span className="hidden xs:inline shrink-0">Latency &lt; 20ms</span>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  {heroItem ? (
                    <button
                      onClick={() =>
                        onPlayMedia(heroItem.url, heroItem.title, heroItem.posterUrl)
                      }
                      className="h-10 px-4 sm:px-5 rounded-lg bg-[#e50914] hover:bg-[#d80812] text-white font-medium text-xs flex items-center gap-2 transition-colors active:scale-[0.98]"
                    >
                      <Play className="w-4 h-4 fill-white stroke-[1.5]" />
                      <span className="hidden sm:inline">Start Synchronized Playback</span>
                      <span className="sm:hidden">Play Together</span>
                    </button>
                  ) : (
                    <span className="text-xs text-[#9ba0ad]">
                      Load a media URL to begin screening
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Side Console Grid (Col 9 to 12) */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {/* Audio Studio Card */}
            <div className="bg-[#131418] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#1a1b21] border border-white/[0.08] flex items-center justify-center text-[#e50914]">
                    <Radio className="w-3.5 h-3.5 stroke-[1.5]" />
                  </div>
                  <div>
                    <h2 className="text-xs font-medium text-[#f0f1f4] tracking-tight">
                      Walkie-Talkie Voice Studio
                    </h2>
                    <p className="text-[10px] font-mono text-[#6b7080]">
                      WebRTC Low-Latency Voice
                    </p>
                  </div>
                </div>

                <span className="font-mono text-[10px] text-[#6b7080] uppercase">
                  {inVoice ? 'Online' : 'Standby'}
                </span>
              </div>

              {inVoice ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-[#1a1b21] border border-white/[0.08] rounded-xl p-3">
                    <div className="flex items-center gap-2.5">
                      <NetflixAvatar
                        name={currentUser}
                        isOnline={true}
                        size="xs"
                        showStatusIndicator={false}
                      />
                      <div className="flex flex-col">
                        <span className="text-xs font-medium text-[#f0f1f4]">
                          {currentUser}
                        </span>
                        <span className="text-[10px] font-mono text-[#6b7080]">
                          {isSpeaking ? 'Transmitting' : muted ? 'Muted' : 'Listening'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={onToggleMute}
                        className={`p-2 rounded-lg border transition-colors ${
                          muted
                            ? 'bg-[#e50914]/10 border-[#e50914]/30 text-[#e50914]'
                            : 'bg-[#131418] border-white/[0.08] text-[#f0f1f4]'
                        }`}
                        title={muted ? 'Unmute Mic' : 'Mute Mic'}
                      >
                        {muted ? (
                          <MicOff className="w-4 h-4 stroke-[1.5]" />
                        ) : (
                          <Mic className="w-4 h-4 stroke-[1.5]" />
                        )}
                      </button>

                      {onToggleSpeakerMute && (
                        <button
                          type="button"
                          onClick={onToggleSpeakerMute}
                          className={`p-2 rounded-lg border transition-colors ${
                            speakerMuted
                              ? 'bg-[#e50914]/10 border-[#e50914]/30 text-[#e50914]'
                              : 'bg-[#131418] border-white/[0.08] text-[#f0f1f4]'
                          }`}
                          title={speakerMuted ? 'Unmute Audio' : 'Mute Audio'}
                        >
                          {speakerMuted ? (
                            <VolumeX className="w-4 h-4 stroke-[1.5]" />
                          ) : (
                            <Volume2 className="w-4 h-4 stroke-[1.5]" />
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={onLeaveVoice}
                        className="p-2 rounded-lg bg-[#e50914] text-white hover:bg-[#d80812] transition-colors"
                        title="Disconnect Voice"
                      >
                        <PhoneOff className="w-4 h-4 stroke-[1.5]" />
                      </button>
                    </div>
                  </div>

                  {/* Hold-to-Talk Walkie Talkie instruction */}
                  <div className="bg-[#1a1b21] border border-white/[0.08] rounded-xl p-3 flex items-center justify-between text-xs">
                    <span className="text-[#9ba0ad] text-[11px]">Push-to-Talk</span>
                    <span className="font-mono text-[10px] text-[#6b7080] px-2 py-0.5 rounded bg-[#131418] border border-white/[0.08]">
                      HOLD MIC BUTTON
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[#9ba0ad] leading-relaxed">
                    Connect voice channel for real-time walkie-talkie audio and synchronized listening.
                  </p>
                  <button
                    type="button"
                    onClick={onJoinVoice}
                    className="w-full h-10 rounded-lg bg-[#1a1b21] hover:bg-[#20222a] border border-white/[0.08] text-[#f0f1f4] font-medium text-xs flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                  >
                    <PhoneCall className="w-4 h-4 text-emerald-400 stroke-[1.5]" />
                    <span>Connect Voice Room</span>
                  </button>
                </div>
              )}
            </div>

            {/* Quick Media Loader Card */}
            <div className="bg-[#131418] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#1a1b21] border border-white/[0.08] flex items-center justify-center text-[#e50914]">
                    <Plus className="w-3.5 h-3.5 stroke-[1.5]" />
                  </div>
                  <div>
                    <h2 className="text-xs font-medium text-[#f0f1f4] tracking-tight">
                      Load Media Stream
                    </h2>
                    <p className="text-[10px] font-mono text-[#6b7080]">
                      IMDb · YouTube · Direct HLS / MP4
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleLoadUrl} className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2 bg-[#1a1b21] border border-white/[0.08] rounded-lg px-3 py-2 text-xs">
                  <Link2 className="w-4 h-4 text-[#6b7080] shrink-0 stroke-[1.5]" />
                  <input
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="Paste IMDb title, YouTube, or MP4 link..."
                    className="w-full bg-transparent text-xs text-[#f0f1f4] placeholder-[#6b7080] outline-none"
                    required
                  />
                </div>

                <div className="flex gap-2">
                  <input
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    placeholder="Custom title (optional)"
                    className="flex-1 bg-[#1a1b21] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-[#f0f1f4] placeholder-[#6b7080] outline-none"
                  />
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-lg bg-[#f0f1f4] hover:bg-white text-[#090a0d] font-medium text-xs transition-colors shrink-0"
                  >
                    Load
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="font-mono text-[9px] uppercase px-2 py-0.5 rounded bg-[#1a1b21] border border-white/[0.08] text-[#6b7080]">
                    IMDb
                  </span>
                  <span className="font-mono text-[9px] uppercase px-2 py-0.5 rounded bg-[#1a1b21] border border-white/[0.08] text-[#6b7080]">
                    YouTube
                  </span>
                  <span className="font-mono text-[9px] uppercase px-2 py-0.5 rounded bg-[#1a1b21] border border-white/[0.08] text-[#6b7080]">
                    VidCore
                  </span>
                  <span className="font-mono text-[9px] uppercase px-2 py-0.5 rounded bg-[#1a1b21] border border-white/[0.08] text-[#6b7080]">
                    HLS / MP4
                  </span>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Section 2: Continue Watching Grid */}
        <section className="space-y-4 pt-2">
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.08] gap-2">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <h2 className="text-sm font-medium text-[#f0f1f4] tracking-tight whitespace-nowrap">
                Continue Watching
              </h2>
              <span className="font-mono text-[10px] text-[#6b7080] whitespace-nowrap">
                · {room.continueWatching.length} Titles
              </span>
            </div>
            <span className="font-mono text-[10px] text-[#6b7080] shrink-0 hidden sm:inline">
              Synced Across Clients
            </span>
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
                  className="group bg-[#131418] hover:bg-[#181a20] border border-white/[0.08] hover:border-white/20 rounded-2xl overflow-hidden cursor-pointer transition-colors duration-150 flex flex-col"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-black">
                    <img
                      src={item.posterUrl}
                      alt={item.title}
                      className="w-full h-full object-cover transition-opacity duration-200 group-hover:opacity-90"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090a0d]/90 via-transparent to-transparent" />

                    <span className="absolute top-3 left-3 font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#090a0d]/80 border border-white/[0.08] text-[#f0f1f4]">
                      {item.sourceType}
                    </span>

                    {onDeleteMedia && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteMedia(item.id);
                        }}
                        title="Delete from queue"
                        className="absolute top-3 right-3 z-10 w-7 h-7 rounded-lg bg-[#090a0d]/80 border border-white/[0.08] hover:bg-[#e50914] flex items-center justify-center text-[#9ba0ad] hover:text-white transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5 stroke-[1.5]" />
                      </button>
                    )}

                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="w-10 h-10 rounded-full bg-[#f0f1f4] text-[#090a0d] flex items-center justify-center shadow-lg">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </div>
                    </div>
                  </div>

                  {/* Clean 3px progress bar */}
                  <div className="h-1 w-full bg-[#1a1b21]">
                    <div
                      className="h-full bg-[#e50914] rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* Metadata Row */}
                  <div className="p-3.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#f0f1f4] truncate">
                      {item.title}
                    </span>
                    <span className="font-mono text-[11px] text-[#6b7080] shrink-0 tabular-nums">
                      {formatTime(item.progressSec)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
