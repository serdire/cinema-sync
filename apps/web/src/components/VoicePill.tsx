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

    // If held for > 250ms, activate Walkie-Talkie Push-to-Talk mode
    holdTimerRef.current = window.setTimeout(() => {
      isHoldingRef.current = true;
      setIsPressingTalk(true);
      if (onSetMutedState) {
        onSetMutedState(false); // Unmute immediately while holding
      }
    }, 250);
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

  // Click: only toggle if it was a quick tap (< 250ms), preventing double-toggle
  const handleClick = (e: React.MouseEvent) => {
    const pressDuration = Date.now() - pointerDownTimeRef.current;
    if (pressDuration >= 250) {
      e.preventDefault();
      return;
    }
    onToggleMute();
  };

  return (
    <div className="flex flex-col items-end gap-1.5 select-none touch-manipulation">
      <div
        className={`flex items-center gap-1.5 sm:gap-2 rounded-full bg-black/85 backdrop-blur-xl border border-white/20 shadow-2xl transition-all ${
          compact ? 'px-2 py-1' : 'px-3 py-1.5'
        }`}
      >
        {!inVoice ? (
          /* NOT IN CALL */
          <button
            type="button"
            onClick={onJoinVoice}
            className="flex items-center gap-1.5 text-xs font-semibold text-white hover:text-emerald-300 transition-colors py-1 px-2 active:scale-95 touch-manipulation h-8 sm:h-9"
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
                onPointerCancel={handlePointerUp}
                onClick={handleClick}
                className={`flex items-center gap-1 px-2.5 sm:px-3 h-8 sm:h-9 rounded-full text-xs font-bold transition active:scale-95 shadow-md touch-manipulation cursor-pointer ${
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
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full hover:bg-white/15 text-neutral-300 hover:text-white transition active:scale-90 touch-manipulation"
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
              className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full bg-[#E50914] text-white hover:bg-[#f40612] transition active:scale-90 shadow-sm touch-manipulation"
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
