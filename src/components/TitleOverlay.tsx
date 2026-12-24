import React from 'react';
import { GameMode, MODE_LABELS } from '../game/types';
import { PlayerProfile } from '../services/authService';
import { PWAInstallButton } from './PWAInstallButton';
import { TitleCrestBadge } from './TitleCrestBadge';

interface TitleOverlayProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  bestScore: number;
  profile: PlayerProfile | null;
  muted: boolean;
  hasActiveEvent: boolean;
  onToggleMute: () => void;
  onStart: () => void;
  onOpenLeaderboard: () => void;
  onOpenAuth: () => void;
  onOpenSocial: () => void;
  onOpenShop: () => void;
  onOpenEvent: () => void;
}

const MODES: GameMode[] = ['classic', 'rush', 'duel'];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  selectedMode,
  onSelectMode,
  bestScore,
  profile,
  muted,
  hasActiveEvent,
  onToggleMute,
  onStart,
  onOpenLeaderboard,
  onOpenAuth,
  onOpenSocial,
  onOpenShop,
  onOpenEvent,
}) => {
  const modeMeta = MODE_LABELS[selectedMode];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-4 py-3 sm:py-5">
      {/* Top-left sound toggle, install app & social navigation (Social snaps up when Install hides after installing!) */}
      <div className="pointer-events-auto fixed left-3 top-3 sm:left-5 sm:top-4 z-30 flex flex-col items-start gap-1.5">
        <button
          type="button"
          aria-label={muted ? 'Hidupkan sound' : 'Matikan sound'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="pixel-btn font-pixel flex cursor-pointer items-center gap-1.5 bg-[#2a213d]/95 px-2.5 py-1.5 sm:py-2 text-[9px] sm:text-[10px] text-[#f8efd4] whitespace-nowrap shrink-0"
        >
          {muted ? (
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" fill="none" aria-hidden="true">
              <path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="#8b7d99" stroke="#0d0814" strokeWidth="1.8" />
              <path d="M16 9l5 6M21 9l-5 6" stroke="#ff6b6b" strokeWidth="2.4" strokeLinecap="square" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" fill="none" aria-hidden="true">
              <path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="#f8efd4" stroke="#0d0814" strokeWidth="1.8" />
              <path d="M16 8c1.5 1.5 1.5 6.5 0 8M19 5.5c3 3 3 10 0 13" stroke="#ffd43b" strokeWidth="2" strokeLinecap="square" />
            </svg>
          )}
          <span className={muted ? 'text-[#ff8787]' : 'text-[#8ce99a]'}>
            {muted ? 'SOUND OFF' : 'SOUND ON'}
          </span>
        </button>
        <PWAInstallButton />
        <button
          type="button"
          aria-label="Buka menu sosial"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenSocial();
          }}
          className="pixel-btn font-pixel flex cursor-pointer items-center gap-1.5 bg-[#2e1e47]/95 px-2.5 py-1.5 sm:py-2 text-[9px] sm:text-[10px] text-[#e5dbff] whitespace-nowrap shrink-0"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="#ffd43b" strokeWidth="2.2" aria-hidden="true">
            <circle cx="9" cy="8" r="3" />
            <path d="M3 19c0-3 2.7-5 6-5s6 2 6 5" strokeLinecap="square" />
            <circle cx="17" cy="9" r="2.2" />
            <path d="M16.5 14.5c2.5.4 4.5 2 4.5 4.5" strokeLinecap="square" />
          </svg>
          <span>SOSIAL</span>
        </button>
      </div>

      {/* Standalone distinct EVENT button offset lower on the left-mid margin (zero overlap with title or standing ninja!) */}
      <div className="pointer-events-auto fixed left-3 top-[300px] sm:left-5 sm:top-[224px] z-30">
        <button
          type="button"
          aria-label="Buka menu event dan berita"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenEvent();
          }}
          className="pixel-btn font-pixel flex cursor-pointer items-center gap-1.5 bg-[#3b1c2e]/95 px-2.5 py-1.5 sm:py-2 text-[9px] sm:text-[10px] text-[#ffe066] whitespace-nowrap shrink-0"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="#ffd43b" strokeWidth="2.1" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" />
            <path d="M3 10h18M8 3v4M16 3v4" strokeLinecap="square" />
          </svg>
          <span>EVENT</span>
          {hasActiveEvent && (
            <span
              className="inline-block h-2 w-2 rounded-full bg-[#63e6be]"
              aria-hidden="true"
            />
          )}
        </button>
      </div>

      {/* Top-right account trigger & carved Title/Trophy crest */}
      <div className="pointer-events-auto fixed right-3 top-3 sm:right-5 sm:top-4 z-30 flex flex-col items-end gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenAuth();
          }}
          className="pixel-btn font-pixel flex cursor-pointer items-center gap-2 bg-[#2a213d]/95 px-3 py-1.5 sm:py-2 text-[10px] text-[#ffe066] whitespace-nowrap shrink-0"
        >
          <span>{profile ? profile.username : 'MASUK'}</span>
        </button>
        {profile && (
          <TitleCrestBadge
            trophies={profile.trophies}
            isGameMaster={profile.isGameMaster}
            specialTitle={profile.specialTitle}
            compact
          />
        )}
      </div>

      {/* Upper calm sky negative space: bespoke retro SVG title lockup */}
      <div className="flex flex-col items-center gap-1.5 pt-32 sm:pt-2">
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

        {/* Small SHOP button right below the Title / High Score */}
        <button
          type="button"
          aria-label="Buka toko skin"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenShop();
          }}
          className="pointer-events-auto pixel-btn font-pixel mt-1 flex cursor-pointer items-center gap-1.5 bg-[#2a1d42]/95 px-3 py-1.5 text-[9px] text-[#ffe066] whitespace-nowrap shrink-0"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="#ffd43b" strokeWidth="2.1" aria-hidden="true">
            <path d="M5 8h14l-1.2 12H6.2L5 8Z" />
            <path d="M9 8V6a3 3 0 0 1 6 0v2" />
          </svg>
          <span>SHOP</span>
        </button>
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
            ©2026 Pandu Rizky Prasistyo
          </p>
          <p className="text-[11px] font-bold tracking-wider text-[#f8efd4]/90">
            Zkyverse Studio
          </p>
        </div>
      </div>
    </div>
  );
};
