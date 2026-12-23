import React from 'react';
import { GameMode, MODE_LABELS } from '../game/types';
import { PlayerProfile } from '../services/authService';

interface TitleOverlayProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  bestScore: number;
  profile: PlayerProfile | null;
  onStart: () => void;
  onOpenLeaderboard: () => void;
  onOpenAuth: () => void;
}

const MODES: GameMode[] = ['classic', 'rush', 'duel'];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  selectedMode,
  onSelectMode,
  bestScore,
  profile,
  onStart,
  onOpenLeaderboard,
  onOpenAuth,
}) => {
  const modeMeta = MODE_LABELS[selectedMode];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-4 py-3 sm:py-5">
      {/* Top-right account trigger */}
      <div className="pointer-events-auto fixed right-3 top-3 sm:right-5 sm:top-4 z-30">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenAuth();
          }}
          className="pixel-btn font-pixel flex cursor-pointer items-center gap-2 bg-[#2a213d]/95 px-3 py-2 text-[10px] text-[#ffe066] whitespace-nowrap shrink-0"
        >
          <span>{profile ? `@${profile.username}` : 'MASUK'}</span>
        </button>
      </div>

      {/* Upper calm sky negative space: bespoke retro SVG title lockup */}
      <div className="flex flex-col items-center gap-1.5 pt-11 sm:pt-2">
        <svg
          viewBox="0 0 420 116"
          className="w-[260px] sm:w-[370px] md:w-[410px] h-auto drop-shadow-[0_6px_0_rgba(12,7,20,0.9)]"
          role="img"
          aria-label="Kage Climb"
        >
          <g transform="translate(210, 20)">
            <rect x="-12" y="-3" width="24" height="6" fill="#0d0814" />
            <rect x="-3" y="-12" width="6" height="24" fill="#0d0814" />
            <rect x="-10" y="-2" width="20" height="4" fill="#ffd43b" />
            <rect x="-2" y="-10" width="4" height="20" fill="#ffd43b" />
            <rect x="-5" y="-5" width="10" height="10" fill="#e03131" />
            <rect x="-2" y="-2" width="4" height="4" fill="#fff3bf" />
          </g>

          <rect x="28" y="42" width="364" height="46" fill="#181024" />
          <rect x="24" y="46" width="372" height="38" fill="#181024" />
          <rect x="30" y="44" width="360" height="4" fill="#e03131" />
          <rect x="30" y="82" width="360" height="4" fill="#d4a359" />

          <rect x="34" y="50" width="4" height="4" fill="#ffd43b" />
          <rect x="382" y="50" width="4" height="4" fill="#ffd43b" />
          <rect x="34" y="74" width="4" height="4" fill="#ffd43b" />
          <rect x="382" y="74" width="4" height="4" fill="#ffd43b" />

          <text
            x="210"
            y="74"
            textAnchor="middle"
            fill="#f8efd4"
            stroke="#0d0814"
            strokeWidth="5"
            paintOrder="stroke fill"
            style={{ fontFamily: '"Press Start 2P", monospace', fontSize: '26px', letterSpacing: '2px' }}
          >
            KAGE CLIMB
          </text>

          <rect x="112" y="96" width="196" height="3" fill="#d4a359" />
          <rect x="148" y="102" width="124" height="2" fill="#e03131" />
        </svg>

        {bestScore > 0 && selectedMode === 'classic' && (
          <div className="text-stroke-sm flex items-center gap-2 text-xs font-semibold tracking-wider text-[#ffe066]">
            <span>REKOR TERTINGGI</span>
            <span aria-hidden="true">·</span>
            <span className="font-pixel tabular-nums text-[11px]">{bestScore}</span>
          </div>
        )}
      </div>

      {/* Bottom mode selector, primary CTA, control hint & credit */}
      <div className="pointer-events-auto flex w-full max-w-xl flex-col items-center gap-2.5">
        {/* 3 Cool Mode Switcher */}
        <div
          className="grid w-full max-w-lg grid-cols-3 gap-1.5 border-2 border-[#d4a359] bg-[#160f24]/92 p-1"
          role="tablist"
          aria-label="Pilih mode permainan"
        >
          {MODES.map((m) => {
            const active = selectedMode === m;
            const shortLabel =
              m === 'classic' ? 'Bayangan' : m === 'rush' ? 'Kilat Puncak' : 'Duel Kembar';
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectMode(m);
                }}
                className={`cursor-pointer px-2 py-2 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#d93829] text-[#fff9e6]'
                    : 'text-[#cbb9d9] hover:bg-[#2a213d] hover:text-white'
                }`}
              >
                {shortLabel}
              </button>
            );
          })}
        </div>

        <p className="text-stroke-sm text-center text-xs font-semibold text-[#ffe8cc]">
          {modeMeta.title} · {modeMeta.subtitle}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-0.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="pixel-btn font-pixel cursor-pointer bg-[#d93829] px-7 py-3.5 text-xs sm:text-sm tracking-wider text-[#fff9e6] whitespace-nowrap shrink-0"
          >
            {selectedMode === 'duel' ? 'MAIN DUEL' : 'MULAI'}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLeaderboard();
            }}
            className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-5 py-3.5 text-[10px] sm:text-xs tracking-wider text-[#f8efd4] whitespace-nowrap shrink-0"
          >
            PAPAN SKOR
          </button>
        </div>

        {/* Single flat control-hint line */}
        <p className="text-stroke-sm text-center text-[11px] sm:text-xs font-semibold tracking-wide text-[#f8efd4]/90">
          ← / A Kiri · → / D Kanan · Esc Jeda
        </p>

        {/* Required footer credit */}
        <div className="text-stroke-sm flex flex-col items-center gap-0.5 text-center leading-tight">
          <p className="text-[11px] font-medium tracking-wide text-[#d4a359]/95">
            ©2026 Pandu Rizky Prasistyo | Partner Nana
          </p>
          <p className="text-[11px] font-bold tracking-wider text-[#f8efd4]/90">
            Zkyverse Studio
          </p>
        </div>
      </div>
    </div>
  );
};
