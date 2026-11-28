import React from 'react';

export interface NetflixAvatarProps {
  name: string;
  isOnline: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showStatusIndicator?: boolean;
  showSleepAnimation?: boolean;
}

const SIZE_MAP = {
  xs: { box: 'w-6 h-6', px: 24, text: 'text-[9px]' },
  sm: { box: 'w-8 h-8', px: 32, text: 'text-[11px]' },
  md: { box: 'w-11 h-11', px: 44, text: 'text-xs' },
  lg: { box: 'w-16 h-16', px: 64, text: 'text-sm' },
  xl: { box: 'w-20 h-20', px: 80, text: 'text-base' },
};

export const NetflixAvatar: React.FC<NetflixAvatarProps> = ({
  name,
  isOnline,
  size = 'sm',
  className = '',
  showStatusIndicator = false,
  showSleepAnimation = true,
}) => {
  const isChai = name.toLowerCase().includes('chai');
  const dim = SIZE_MAP[size] || SIZE_MAP.sm;

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${dim.box} ${className}`}>
      {/* Avatar Container */}
      <div
        className={`w-full h-full rounded-[24%] overflow-hidden relative shadow-md select-none transition-transform duration-300 ${
          isOnline ? 'animate-avatar-alive ring-1 ring-white/20' : 'animate-sleep-breathe ring-1 ring-white/10 opacity-85'
        }`}
      >
        {isChai ? (
          /* CHAI'S CUSTOM NETFLIX AVATAR (Crimson Pink / Ruby / Rosy Blush) */
          <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="chaiBg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FF2D78" />
                <stop offset="50%" stopColor="#E50974" />
                <stop offset="80%" stopColor="#D81B60" />
                <stop offset="100%" stopColor="#7F0B43" />
              </linearGradient>
              <linearGradient id="chaiSleepBg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#8B1245" />
                <stop offset="60%" stopColor="#5E0B2E" />
                <stop offset="100%" stopColor="#2D0416" />
              </linearGradient>
            </defs>

            {/* Background Tile */}
            <rect width="100" height="100" fill={isOnline ? 'url(#chaiBg)' : 'url(#chaiSleepBg)'} />

            {/* Rosy Blush Cheeks */}
            <circle cx="24" cy="54" r="8" fill="#FFAEC9" opacity={isOnline ? '0.8' : '0.45'} />
            <circle cx="76" cy="54" r="8" fill="#FFAEC9" opacity={isOnline ? '0.8' : '0.45'} />

            {isOnline ? (
              /* ONLINE / AWAKE MOOD */
              <>
                {/* Cheerful arched eyes */}
                <path
                  d="M 24 38 Q 36 24 48 38"
                  stroke="#FFFFFF"
                  strokeWidth="6"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M 52 38 Q 64 24 76 38"
                  stroke="#FFFFFF"
                  strokeWidth="6"
                  strokeLinecap="round"
                  fill="none"
                />
                {/* Eyelash highlights */}
                <path d="M 48 32 L 52 28" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                <path d="M 76 32 L 80 28" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                {/* Sweet happy open smile */}
                <path
                  d="M 32 52 Q 50 74 68 52"
                  stroke="#FFFFFF"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </>
            ) : (
              /* OFFLINE / SLEEPING MOOD */
              <>
                {/* Closed sleepy curved eyes (⌒ ⌒) */}
                <path
                  d="M 26 40 Q 36 49 46 40"
                  stroke="#FFFFFF"
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.9"
                />
                <path
                  d="M 54 40 Q 64 49 74 40"
                  stroke="#FFFFFF"
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.9"
                />
                {/* Gentle sweet sleeping mouth */}
                <path
                  d="M 40 58 Q 50 65 60 58"
                  stroke="#FFFFFF"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.85"
                />
              </>
            )}
          </svg>
        ) : (
          /* BRAD'S CUSTOM NETFLIX AVATAR (Netflix Electric Blue / Cobalt) */
          <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="bradBg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0071eb" />
                <stop offset="60%" stopColor="#0052b3" />
                <stop offset="100%" stopColor="#022757" />
              </linearGradient>
              <linearGradient id="bradSleepBg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0c3c78" />
                <stop offset="60%" stopColor="#07264f" />
                <stop offset="100%" stopColor="#031229" />
              </linearGradient>
            </defs>

            {/* Background Tile */}
            <rect width="100" height="100" fill={isOnline ? 'url(#bradBg)' : 'url(#bradSleepBg)'} />

            {isOnline ? (
              /* ONLINE / AWAKE MOOD */
              <>
                {/* Eyebrows */}
                <path d="M 24 25 Q 36 21 46 26" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.9" />
                <path d="M 54 26 Q 64 21 76 25" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.9" />
                {/* Classic rectangular Netflix rounded eye blocks */}
                <rect x="26" y="32" width="16" height="18" rx="5" fill="#FFFFFF" />
                <rect x="58" y="32" width="16" height="18" rx="5" fill="#FFFFFF" />
                {/* Classic broad Netflix white smile curve */}
                <path
                  d="M 26 58 Q 50 82 74 58"
                  stroke="#FFFFFF"
                  strokeWidth="7"
                  strokeLinecap="round"
                  fill="none"
                />
              </>
            ) : (
              /* OFFLINE / SLEEPING MOOD */
              <>
                {/* Relaxed closed sleeping eye curves */}
                <path
                  d="M 26 42 Q 36 50 46 42"
                  stroke="#FFFFFF"
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.9"
                />
                <path
                  d="M 54 42 Q 64 50 74 42"
                  stroke="#FFFFFF"
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.9"
                />
                {/* Peaceful sleeping mouth */}
                <path
                  d="M 38 60 Q 50 67 62 60"
                  stroke="#FFFFFF"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.85"
                />
              </>
            )}
          </svg>
        )}
      </div>

      {/* Floating Animated Snooze Zzz Letters when Offline */}
      {!isOnline && showSleepAnimation && (
        <div className="absolute -top-3.5 -right-2 pointer-events-none select-none z-10">
          <span className="absolute -top-1 -right-0.5 text-[10px] font-black text-amber-200 animate-snooze-1 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
            z
          </span>
          <span className="absolute -top-2 right-1 text-[12px] font-black text-amber-300 animate-snooze-2 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
            z
          </span>
          <span className="absolute -top-3.5 right-2 text-[14px] font-black text-amber-400 animate-snooze-3 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
            Z
          </span>
        </div>
      )}

      {/* Status Dot Indicator (optional) */}
      {showStatusIndicator && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#141414] ${
            isOnline ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]' : 'bg-neutral-600'
          }`}
          title={isOnline ? 'Online' : 'Sleeping / Offline'}
        />
      )}
    </div>
  );
};
