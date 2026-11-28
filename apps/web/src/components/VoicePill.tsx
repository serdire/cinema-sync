import { Mic, MicOff, PhoneCall, PhoneOff } from 'lucide-react';
import type { RoomUser } from '@cinema-sync/shared';

interface VoicePillProps {
  users: RoomUser[];
  inVoice: boolean;
  muted: boolean;
  voiceError: string | null;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMute: () => void;
  compact?: boolean;
}

export function VoicePill({
  users,
  inVoice,
  muted,
  voiceError,
  onJoinVoice,
  onLeaveVoice,
  onToggleMute,
  compact = false,
}: VoicePillProps) {
  const voiceUsers = users.filter((u) => u.inVoice);

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div
        className={`flex items-center gap-2 rounded-full bg-black/70 backdrop-blur-md border border-white/15 shadow-lg ${
          compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2'
        }`}
      >
        {voiceUsers.length > 0 && (
          <div className="flex items-center -space-x-1.5 mr-1">
            {voiceUsers.map((u) => (
              <div
                key={u.id}
                title={`${u.name}${u.muted ? ' (Muted)' : ' (Live)'}`}
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold border ${
                  u.muted
                    ? 'bg-neutral-700 border-neutral-500 text-neutral-300'
                    : 'bg-[#E50914] border-white text-white ring-2 ring-[#E50914]/50'
                }`}
              >
                {u.avatarInitials}
              </div>
            ))}
          </div>
        )}

        {!inVoice ? (
          <button
            onClick={onJoinVoice}
            className="flex items-center gap-1.5 text-xs font-medium text-white hover:text-[#E50914] transition-colors"
          >
            <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
            <span>{voiceUsers.length > 0 ? 'Join Voice' : 'Start Voice'}</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
            <button
              onClick={onToggleMute}
              title={muted ? 'Unmute mic' : 'Mute mic'}
              className={`p-1.5 rounded-full transition-colors ${
                muted
                  ? 'bg-neutral-700 text-neutral-200 hover:bg-neutral-600'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={onLeaveVoice}
              title="Leave voice"
              className="p-1.5 rounded-full bg-[#E50914] text-white hover:bg-[#f40612] transition-colors"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {voiceError && (
        <div className="max-w-xs text-[11px] bg-black/85 text-amber-300 px-2.5 py-1 rounded-md border border-amber-500/30">
          {voiceError}
        </div>
      )}
    </div>
  );
}
