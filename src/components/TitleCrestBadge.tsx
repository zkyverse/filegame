import React from 'react';
import { SpecialTitleId, getTitleRank } from '../game/ranks';

interface TitleCrestBadgeProps {
  trophies: number;
  isGameMaster?: boolean;
  specialTitle?: SpecialTitleId | null;
  compact?: boolean;
  showTrophies?: boolean;
}

/**
 * Bespoke carved SVG rank emblem rendered cleanly in the corner.
 * Escalates from engraved bronze up to imperial Shogun gold, GM-awarded luxury
 * V.I.P / Chairman / CEO crests, and the ultimate obsidian + sovereign gold crown
 * crest reserved exclusively for Game Master.
 */
export const TitleCrestBadge: React.FC<TitleCrestBadgeProps> = ({
  trophies,
  isGameMaster = false,
  specialTitle = null,
  compact = false,
  showTrophies = true,
}) => {
  const rank = getTitleRank(trophies, isGameMaster, specialTitle);
  const gm = rank.isGameMaster;
  const isSpecial = Boolean(rank.isSpecialTitle);
  const isHigh = gm || isSpecial || rank.id === 'shogun' || rank.id === 'amethyst' || rank.id === 'crimson';

  return (
    <div
      className={`relative inline-flex items-center ${compact ? 'gap-1.5' : 'gap-2'} select-none`}
      style={{
        filter: `drop-shadow(0 3px 0 rgba(13, 8, 22, 0.92)) drop-shadow(0 0 ${gm ? '12px' : isSpecial ? '9px' : isHigh ? '7px' : '4px'} ${rank.glow})`,
      }}
    >
      {/* Engraved crest frame background SVG */}
      <div
        className={`relative flex items-center ${compact ? 'px-2.5 py-1.5 gap-1.5' : 'px-3 py-1.5 gap-2'}`}
      >
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 220 44"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`crest-bg-${rank.id}`} x1="0" y1="0" x2="1" y2="1">
              {gm ? (
                <>
                  <stop offset="0%" stopColor="#1b091c" />
                  <stop offset="48%" stopColor="#3b1533" />
                  <stop offset="100%" stopColor="#140a18" />
                </>
              ) : isSpecial ? (
                <>
                  <stop offset="0%" stopColor={rank.secondary} />
                  <stop offset="50%" stopColor="#181229" />
                  <stop offset="100%" stopColor="#0f0a1c" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor={rank.secondary} />
                  <stop offset="100%" stopColor="#140e21" />
                </>
              )}
            </linearGradient>
            <linearGradient id={`crest-rim-${rank.id}`} x1="0" y1="0" x2="1" y2="0">
              {gm ? (
                <>
                  <stop offset="0%" stopColor="#ffd43b" />
                  <stop offset="28%" stopColor="#fff9db" />
                  <stop offset="50%" stopColor="#f59f00" />
                  <stop offset="76%" stopColor="#fff3bf" />
                  <stop offset="100%" stopColor="#d9480f" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor={rank.primary} />
                  <stop offset="50%" stopColor={rank.accent} />
                  <stop offset="100%" stopColor={rank.primary} />
                </>
              )}
            </linearGradient>
          </defs>

          {/* Outer carved beveled plaque */}
          <polygon
            points="10,2 210,2 218,12 218,32 210,42 10,42 2,32 2,12"
            fill={`url(#crest-bg-${rank.id})`}
            stroke={`url(#crest-rim-${rank.id})`}
            strokeWidth={gm ? '3' : isSpecial ? '2.5' : '2.2'}
          />

          {/* Inner engraved filigree line */}
          <polygon
            points="13,6 207,6 213,13 213,31 207,38 13,38 7,31 7,13"
            fill="none"
            stroke={rank.accent}
            strokeOpacity={gm ? '0.92' : isSpecial ? '0.72' : isHigh ? '0.58' : '0.35'}
            strokeWidth={gm ? '1.3' : '1'}
          />

          {/* Corner carved scroll rivets / diamonds */}
          <rect x="6" y="19" width="4" height="6" transform="rotate(45 8 22)" fill={rank.accent} />
          <rect x="210" y="19" width="4" height="6" transform="rotate(45 212 22)" fill={rank.accent} />

          {/* Luxury double side flourish notches for high tiers, special titles & Game Master */}
          {(gm || isSpecial || rank.id === 'shogun' || rank.id === 'amethyst') && (
            <>
              <path d="M18 2 L28 2 L23 7 Z" fill={rank.accent} />
              <path d="M192 2 L202 2 L197 7 Z" fill={rank.accent} />
              <path d="M18 42 L28 42 L23 37 Z" fill={rank.accent} />
              <path d="M192 42 L202 42 L197 37 Z" fill={rank.accent} />
            </>
          )}

          {/* Extra sovereign top & bottom jewel ornaments for Game Master & Legenda Rembulan (600+) */}
          {gm && (
            <>
              <path d="M98 2 L110 7 L122 2 Z" fill="#fff9db" />
              <path d="M98 42 L110 37 L122 42 Z" fill="#ffd43b" />
              <rect x="108" y="0" width="4" height="4" transform="rotate(45 110 2)" fill="#ff6b6b" />
            </>
          )}
          {!gm && rank.id === 'amethyst' && (
            <>
              <path d="M100 2 L110 6 L120 2 Z" fill="#ffd43b" />
              <path d="M100 42 L110 38 L120 42 Z" fill="#c084fc" />
            </>
          )}
        </svg>

        {/* Left bespoke icon emblem */}
        <svg
          viewBox="0 0 28 28"
          className={`relative z-10 shrink-0 ${compact ? 'h-4 w-4' : 'h-5 w-5'}`}
          aria-hidden="true"
        >
          {gm ? (
            <>
              <path
                d="M3 20 L5 9 L10 14 L14 5 L18 14 L23 9 L25 20 Z"
                fill="#ffd43b"
                stroke="#180a16"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <rect x="4" y="20" width="20" height="4" rx="1" fill="#f59f00" stroke="#180a16" strokeWidth="1.5" />
              <polygon points="14,10 16,14 14,17 12,14" fill="#ff3b5c" />
              <circle cx="5" cy="8.5" r="1.5" fill="#fff9db" />
              <circle cx="14" cy="4.2" r="1.8" fill="#fff9db" />
              <circle cx="23" cy="8.5" r="1.5" fill="#fff9db" />
            </>
          ) : rank.id === 'vip' ? (
            <>
              <polygon
                points="14,3 24,11 19,24 9,24 4,11"
                fill="#20c997"
                stroke="#0d1b18"
                strokeWidth="1.8"
              />
              <polygon points="14,7 19,12 14,20 9,12" fill="#ffe066" />
              <circle cx="14" cy="12.5" r="2" fill="#fff9db" />
            </>
          ) : rank.id === 'chairman' ? (
            <>
              <polygon
                points="14,3 23,8 23,19 14,25 5,19 5,8"
                fill="#339af0"
                stroke="#0b1829"
                strokeWidth="1.8"
              />
              <path d="M9 17 L11 11 L14 14 L17 11 L19 17 Z" fill="#e7f5ff" />
              <circle cx="14" cy="8" r="1.6" fill="#ffd43b" />
            </>
          ) : rank.id === 'ceo' ? (
            <>
              <polygon
                points="14,2 25,14 14,26 3,14"
                fill="#f03e3e"
                stroke="#180a12"
                strokeWidth="1.8"
              />
              <polygon points="14,7 20,14 14,21 8,14" fill="#ffd43b" />
              <circle cx="14" cy="14" r="2.2" fill="#fff9db" />
            </>
          ) : rank.id === 'amethyst' ? (
            <>
              <circle cx="14" cy="14" r="10.5" fill="#2b164d" stroke="#ffd43b" strokeWidth="1.8" />
              <path
                d="M17 6.5 A7.5 7.5 0 1 0 17 21.5 A6 6 0 1 1 17 6.5 Z"
                fill="#e5dbff"
                stroke="#9775fa"
                strokeWidth="0.9"
              />
              <polygon points="18,9 19,11.5 21.5,12 19.5,13.8 20,16.5 18,15 16,16.5 16.5,13.8 14.5,12 17,11.5" fill="#ffd43b" />
            </>
          ) : (
            <>
              <path
                d="M7 5 h14 v4 c0 4-3 7-7 7 s-7-3-7-7 V5 z"
                fill={rank.primary}
                stroke="#120b1c"
                strokeWidth="1.8"
              />
              <path d="M7 7 H4 v2 c0 2 1.5 3 3 3" fill="none" stroke={rank.accent} strokeWidth="1.8" />
              <path d="M21 7 h3 v2 c0 2-1.5 3-3 3" fill="none" stroke={rank.accent} strokeWidth="1.8" />
              <rect x="12.5" y="16" width="3" height="4" fill={rank.accent} />
              <rect x="9" y="20" width="10" height="3.5" fill={rank.primary} stroke="#120b1c" strokeWidth="1.5" />
              <rect x="10.5" y="7" width="7" height="2" fill={rank.accent} />
            </>
          )}
        </svg>

        {/* Title & Trophy Counter */}
        <div className="relative z-10 flex flex-col leading-none">
          <span
            className={`font-pixel whitespace-nowrap tracking-wide ${
              compact ? 'text-[8px]' : 'text-[9px] sm:text-[10px]'
            }`}
            style={{
              color: gm ? '#fff9db' : rank.accent,
              textShadow: gm
                ? '0 1px 0 #4a122e, 0 0 8px rgba(255,212,59,0.9)'
                : isSpecial
                  ? `0 1px 0 #0d0814, 0 0 6px ${rank.glow}`
                  : '0 1px 0 #0d0814',
            }}
          >
            {rank.label.toUpperCase()}
          </span>
          {showTrophies && (
            <span
              className="mt-1 font-bold tabular-nums text-[10px] tracking-wider"
              style={{ color: gm ? '#ffd43b' : '#f8efd4' }}
            >
              {Math.max(0, Math.floor(trophies))} Trofi
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
