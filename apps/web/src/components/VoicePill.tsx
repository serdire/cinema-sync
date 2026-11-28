import React, { useRef, useState } from 'react';
import { Mic, MicOff, PhoneCall, PhoneOff, Radio, Volume2, VolumeX } from 'lucide-react';
import type { RoomUser } from '@cinema-sync/shared';
import { NetflixAvatar } from './NetflixAvatar';

interface VoicePillProps {
  users: RoomUser[];
  inVoice: boolean;
  muted: boolean;
  speakerMuted?: boolean;
  isSpeaking?: boolean;
  isPeerSpeaking?: boolean;
  voiceError: string | null;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMute: () => void;
  onSetMutedState?: (muted: boolean) => void;
  onToggleSpeakerMute?: () => void;
  compact?: boolean;
}

export function VoicePill({
  users,
  inVoice,
  muted,
  speakerMuted = false,
  isSpeaking = false,
  isPeerSpeaking = false,
  voiceError,
  onJoinVoice,
  onLeaveVoice,
  onToggleMute,
  onSetMutedState,
  onToggleSpeakerMute,
  compact = false,
}: VoicePillProps) {
  const [isPressingTalk, setIsPressingTalk] = useState(false);
  const wasMutedBeforePressRef = useRef(muted);

  const partner = users.length > 0 ? users[0] : null;

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    if (!inVoice || !onSetMutedState) return;
    wasMutedBeforePressRef.current = muted;
    setIsPressingTalk(true);
    // Unmute immediately on press
    onSetMutedState(false);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    e.preventDefault();
    if (!inVoice || !onSetMutedState) return;
    setIsPressingTalk(false);
    // Return to mute on release if hold-to-talk was used
    onSetMutedState(true);
  };

  return (
    <div className="flex flex-col items-end gap-1.5 select-none">
      <div
        className={`flex items-center gap-2 rounded-full bg-black/85 backdrop-blur-xl border border-white/20 shadow-2xl transition-all ${
          compact ? 'px-2.5 py-1' : 'px-3 py-1.5'
        }`}
      >
        {!inVoice ? (
          /* NOT IN CALL */
          <button
            type="button"
            onClick={onJoinVoice}
            className="flex items-center gap-1.5 text-xs font-semibold text-white hover:text-emerald-300 transition-colors py-0.5 px-1 active:scale-95"
            title="Start Walkie-Talkie / Voice Call"
          >
            <PhoneCall className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span>Call</span>
          </button>
        ) : (
          /* IN CALL: BGMI WALKIE-TALKIE HUD */
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Partner Speaking Indicator & Mini Avatar */}
            {partner && (
              <div
                className={`relative rounded-[22%] transition-all p-0.5 ${
                  isPeerSpeaking
                    ? 'ring-2 ring-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)] scale-105'
                    : 'opacity-90'
                }`}
                title={`${partner.name} ${isPeerSpeaking ? '(Speaking...)' : ''}`}
              >
                <NetflixAvatar
                  name={partner.name}
                  isOnline={true}
                  size="xs"
                  showSleepAnimation={false}
                />
                {isPeerSpeaking && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                )}
              </div>
            )}

            {/* BGMI Walkie-Talkie PTT / Mic Button */}
            <div className="flex items-center">
              <button
                type="button"
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                onClick={onToggleMute}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition active:scale-95 shadow-md ${
                  isPressingTalk
                    ? 'bg-emerald-500 text-black ring-2 ring-emerald-300 animate-pulse'
                    : muted
                    ? 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                    : 'bg-emerald-600 text-white hover:bg-emerald-500 ring-1 ring-emerald-400/50'
                } ${isSpeaking ? 'ring-2 ring-emerald-400' : ''}`}
                title="Tap to mute/unmute, or HOLD to talk (Walkie-Talkie)"
              >
                {muted && !isPressingTalk ? (
                  <MicOff className="w-3.5 h-3.5 text-neutral-400" />
                ) : (
                  <Mic className="w-3.5 h-3.5 text-emerald-100" />
                )}
                <span className="text-[10px] hidden xs:inline tracking-tight">
                  {isPressingTalk ? 'PUSH' : muted ? 'MIC' : 'LIVE'}
                </span>
              </button>
            </div>

            {/* Speaker Mute (Deafen) Toggle */}
            {onToggleSpeakerMute && (
              <button
                type="button"
                onClick={onToggleSpeakerMute}
                className="p-1 rounded-full hover:bg-white/15 text-neutral-300 hover:text-white transition active:scale-90"
                title={speakerMuted ? 'Unmute partner voice' : 'Mute partner voice'}
              >
                {speakerMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-neutral-200" />
                )}
              </button>
            )}

            {/* End Call Button */}
            <button
              type="button"
              onClick={onLeaveVoice}
              className="p-1 rounded-full bg-[#E50914] text-white hover:bg-[#f40612] transition active:scale-90 shadow-sm"
              title="End Voice Call"
            >
              <PhoneOff className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {voiceError && (
        <div className="max-w-xs text-[10px] bg-black/90 text-amber-300 px-2 py-1 rounded-md border border-amber-500/30">
          {voiceError}
        </div>
      )}
    </div>
  );
}
