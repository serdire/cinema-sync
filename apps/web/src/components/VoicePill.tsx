import React, { useRef, useState } from 'react';
import { Mic, MicOff, PhoneCall, PhoneOff, Volume2, VolumeX } from 'lucide-react';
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
  const pointerDownTimeRef = useRef<number>(0);
  const isHoldingRef = useRef<boolean>(false);
  const holdTimerRef = useRef<number | null>(null);

  const partner = users.length > 0 ? users[0] : null;

  // Press down: start hold timer for Walkie-Talkie Hold-to-Talk
  const handlePointerDown = (e: React.PointerEvent) => {
    if (!inVoice) return;
    pointerDownTimeRef.current = Date.now();
    isHoldingRef.current = false;

    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
    }

    // If held for > 380ms, activate Walkie-Talkie Push-to-Talk mode
    holdTimerRef.current = window.setTimeout(() => {
      isHoldingRef.current = true;
      setIsPressingTalk(true);
      if (onSetMutedState) {
        onSetMutedState(false); // Unmute immediately while holding
      }
    }, 380);
  };

  // Pointer up / release: if user was holding, mute immediately
  const handlePointerUp = (e: React.PointerEvent) => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    if (isHoldingRef.current) {
      e.preventDefault();
      setIsPressingTalk(false);
      isHoldingRef.current = false;
      if (onSetMutedState) {
        onSetMutedState(true); // Return to muted on release
      }
    }
  };

  const handlePointerCancel = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (isHoldingRef.current) {
      setIsPressingTalk(false);
      isHoldingRef.current = false;
      if (onSetMutedState) {
        onSetMutedState(true);
      }
    }
  };

  // Click: only toggle if it was a tap (< 380ms), preventing double-toggle
  const handleClick = (e: React.MouseEvent) => {
    if (isHoldingRef.current) {
      e.preventDefault();
      return;
    }
    const pressDuration = Date.now() - pointerDownTimeRef.current;
    if (pressDuration >= 380) {
      e.preventDefault();
      return;
    }
    onToggleMute();
  };

  return (
    <>
      <div
        className={`flex items-center gap-1.5 rounded-full bg-[#131418] border border-white/[0.08] transition-colors select-none touch-manipulation ${
          compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
        }`}
      >
        {!inVoice ? (
          /* NOT IN CALL */
          <button
            type="button"
            onClick={onJoinVoice}
            className="flex items-center gap-1.5 text-xs font-medium text-[#f0f1f4] hover:text-white transition-colors py-1 px-2 sm:px-2.5 rounded-full hover:bg-white/[0.04] active:scale-[0.98] touch-manipulation h-7 sm:h-8"
            title="Start Walkie-Talkie / Voice Call"
          >
            <PhoneCall className="w-3.5 h-3.5 text-emerald-400 stroke-[1.5]" />
            <span className="font-mono text-[11px] tracking-wide hidden sm:inline">Voice</span>
          </button>
        ) : (
          /* IN CALL: WALKIE-TALKIE HUD */
          <div className="flex items-center gap-1.5">
            {/* Partner Speaking Indicator (hidden on compact mobile where partner avatar already appears in navbar) */}
            {partner && (
              <div
                className={`relative rounded-full transition-all p-0.5 border hidden sm:flex ${
                  isPeerSpeaking
                    ? 'border-emerald-400'
                    : 'border-white/[0.08]'
                }`}
                title={`${partner.name} ${isPeerSpeaking ? '(Transmitting)' : ''}`}
              >
                <NetflixAvatar
                  name={partner.name}
                  isOnline={true}
                  size="xs"
                  showSleepAnimation={false}
                />
                {isPeerSpeaking && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400" />
                )}
              </div>
            )}

            {/* Walkie-Talkie PTT / Mic Button */}
            <button
              type="button"
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerCancel}
              onPointerCancel={handlePointerCancel}
              onClick={handleClick}
              className={`flex items-center gap-1 px-2.5 h-7 sm:h-8 rounded-full text-xs font-medium transition-colors active:scale-[0.98] touch-manipulation cursor-pointer border ${
                isPressingTalk
                  ? 'bg-emerald-500 text-[#090a0d] border-emerald-400'
                  : muted
                  ? 'bg-[#1a1b21] text-[#9ba0ad] border-white/[0.08] hover:text-[#f0f1f4]'
                  : 'bg-[#1e2027] text-emerald-400 border-emerald-500/30'
              }`}
              title="Tap to toggle, or HOLD to talk (Walkie-Talkie)"
            >
              {muted && !isPressingTalk ? (
                <MicOff className="w-3.5 h-3.5 stroke-[1.5]" />
              ) : (
                <Mic className="w-3.5 h-3.5 stroke-[1.5]" />
              )}
              <span className="font-mono text-[9px] tracking-wider uppercase hidden sm:inline">
                {isPressingTalk ? 'TALK' : muted ? 'MUTED' : 'LIVE'}
              </span>
            </button>

            {/* Speaker Mute (Deafen) Toggle (hidden on compact mobile) */}
            {onToggleSpeakerMute && (
              <button
                type="button"
                onClick={onToggleSpeakerMute}
                className="w-7 h-7 sm:w-8 sm:h-8 hidden sm:flex items-center justify-center rounded-full hover:bg-white/[0.06] text-[#9ba0ad] hover:text-white transition-colors touch-manipulation"
                title={speakerMuted ? 'Unmute voice channel' : 'Mute voice channel'}
              >
                {speakerMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-amber-400 stroke-[1.5]" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#9ba0ad] stroke-[1.5]" />
                )}
              </button>
            )}

            {/* End Call Button */}
            <button
              type="button"
              onClick={onLeaveVoice}
              className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-full bg-[#e50914] text-white hover:bg-[#d80812] transition-colors active:scale-[0.98] touch-manipulation"
              title="End Voice Call"
            >
              <PhoneOff className="w-3 h-3 stroke-[1.5]" />
            </button>
          </div>
        )}
      </div>

      {voiceError && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] sm:max-w-md bg-[#16181d]/95 backdrop-blur-md text-amber-300 px-3.5 py-2.5 rounded-xl border border-amber-500/30 text-xs font-mono shadow-2xl flex items-center justify-between gap-3 animate-fadeIn pointer-events-auto">
          <span className="leading-snug">{voiceError}</span>
        </div>
      )}
    </>
  );
}
