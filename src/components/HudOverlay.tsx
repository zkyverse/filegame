import React from 'react';
import { BIOME_LABELS, HudSnapshot, Side } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  onClimb: (side: Side) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onOpenLeaderboard: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  onClimb,
  onTogglePause,
  onToggleMute,
  onRestart,
  onOpenLeaderboard,
}) => {
  const showPlayControls = hud.phase === 'playing';
  const comboPercent = Math.round(Math.max(0, Math.min(1, hud.comboTimer)) * 100);
  const isRush = hud.mode === 'rush' && hud.targetHeight !== null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-left: Mode-adaptive readouts */}
        <div className="flex min-w-0 flex-col gap-1">
          {isRush ? (
            <>
              <div className="flex flex-col gap-1">
                <div className="flex flex-col gap-0.5">
                  <span
                    className={`text-stroke-sm text-[10px] font-bold tracking-widest ${
                      hud.timeRemainingMs < 5000 ? 'text-[#ff8787]' : 'text-[#63e6be]'
                    }`}
                  >
                    SISA WAKTU
                  </span>
                  <span
                    data-testid="hud-timer"
                    className={`font-pixel text-stroke-dark tabular-nums text-xl sm:text-3xl leading-none ${
                      hud.timeRemainingMs < 5000 ? 'text-[#ff6b6b]' : 'text-[#fff9e6]'
                    }`}
                  >
                    {(Math.max(0, hud.timeRemainingMs) / 1000).toFixed(1)}d
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5 pt-0.5">
                  <span className="text-stroke-sm text-[10px] font-bold tracking-widest text-[#d4a359]">
                    PUNCAK
                  </span>
                  <span
                    data-testid="hud-score"
                    className="font-pixel text-stroke-dark tabular-nums text-xs sm:text-sm leading-none text-[#ffe066]"
                  >
                    {hud.height}/{hud.targetHeight}m
                  </span>
                </div>
              </div>
              <div className="h-2.5 w-32 sm:w-48 overflow-hidden border-2 border-[#0d0814] bg-[#1a1026]">
                <div
                  className="h-full w-full origin-left bg-[#51cf66]"
                  style={{
                    transform: `scaleX(${Math.min(1, hud.height / (hud.targetHeight || 80))})`,
                  }}
                />
              </div>
              <div className="text-stroke-sm truncate text-[11px] sm:text-xs font-semibold text-[#f8efd4]/90">
                Kilat Puncak · {BIOME_LABELS[hud.biome]}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-end gap-4 sm:gap-6">
                <div className="flex flex-col gap-1">
                  <span className="text-stroke-sm text-[10px] font-bold tracking-widest text-[#f3cfa0]">
                    SKOR
                  </span>
                  <span
                    data-testid="hud-score"
                    className="font-pixel text-stroke-dark tabular-nums text-xl sm:text-3xl leading-none text-[#fff9e6]"
                  >
                    {Math.round(hud.score)}
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-stroke-sm text-[10px] font-bold tracking-widest text-[#d4a359]">
                    TERTINGGI
                  </span>
                  <span
                    data-testid="hud-best"
                    className="font-pixel text-stroke-dark tabular-nums text-sm sm:text-lg leading-none text-[#ffe066]"
                  >
                    {Math.round(hud.bestScore)}
                  </span>
                </div>
              </div>

              <div className="text-stroke-sm flex items-center gap-2 text-xs font-semibold text-[#f8efd4]/90 tabular-nums">
                <span>{hud.height}m</span>
                <span aria-hidden="true">·</span>
                <span>{BIOME_LABELS[hud.biome]}</span>
                {hud.coins > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#ffd43b]">{hud.coins} koin</span>
                  </>
                )}
                {hud.souls > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#66d9e8]">{hud.souls} soul</span>
                  </>
                )}
              </div>
            </>
          )}

          {/* Combo gauge */}
          {hud.comboCount > 1 && (
            <div className="mt-0.5 flex flex-col gap-1">
              <div className="text-stroke-sm flex items-center gap-2 text-[11px] font-bold text-[#ff922b]">
                <span className="font-pixel tabular-nums">x{hud.comboMultiplier}</span>
                <span className="tabular-nums text-[#ffe8cc]">{hud.comboCount} kombo</span>
              </div>
              <div className="h-2.5 w-28 sm:w-36 overflow-hidden border-2 border-[#0d0814] bg-[#1a1026]">
                <div
                  className="h-full w-full origin-left bg-[#ff922b]"
                  style={{ transform: `scaleX(${comboPercent / 100})` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-right utility icons (shrink-0 & compact on narrow phones so Pause never clips!) */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Papan Skor"
            title="Papan Skor"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLeaderboard();
            }}
            className="pixel-btn flex h-9 w-9 sm:h-10 sm:w-10 cursor-pointer items-center justify-center bg-[#2a213d] text-[#ffd43b]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" aria-hidden="true">
              <path d="M5 4h14v3h-2v3a5 5 0 0 1-4 4.9V18h3v3H8v-3h3v-3.1A5 5 0 0 1 7 10V7H5V4Z" fill="#ffd43b" stroke="#0d0814" strokeWidth="1.8" />
              <rect x="9" y="6" width="6" height="2" fill="#fff9db" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? 'Nyalakan suara' : 'Bisukan suara'}
            title="Suara (M)"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="pixel-btn flex h-9 w-9 sm:h-10 sm:w-10 cursor-pointer items-center justify-center bg-[#2a213d] text-[#f8efd4]"
          >
            {hud.muted ? (
              <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" aria-hidden="true">
                <path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="#8b7d99" stroke="#0d0814" strokeWidth="1.8" />
                <path d="M16 9l5 6M21 9l-5 6" stroke="#ff6b6b" strokeWidth="2.4" strokeLinecap="square" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" aria-hidden="true">
                <path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="#f8efd4" stroke="#0d0814" strokeWidth="1.8" />
                <path d="M16 8c1.5 1.5 1.5 6.5 0 8M19 5.5c3 3 3 10 0 13" stroke="#ffd43b" strokeWidth="2" strokeLinecap="square" />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Ulang permainan"
            title="Ulang (R)"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="pixel-btn flex h-9 w-9 sm:h-10 sm:w-10 cursor-pointer items-center justify-center bg-[#2a213d] text-[#f8efd4]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" aria-hidden="true">
              <path d="M18 8a7 7 0 1 0 1 7" stroke="#f8efd4" strokeWidth="2.4" strokeLinecap="square" />
              <path d="M15 4h5v5" fill="#ffd43b" stroke="#0d0814" strokeWidth="1.6" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.phase === 'paused' ? 'Lanjutkan' : 'Jeda permainan'}
            title="Jeda (Esc)"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="pixel-btn flex h-9 w-9 sm:h-10 sm:w-10 cursor-pointer items-center justify-center bg-[#2a213d] text-[#f8efd4]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" fill="#f8efd4" stroke="#0d0814" strokeWidth="1.8" />
              <rect x="14" y="5" width="4" height="14" fill="#f8efd4" stroke="#0d0814" strokeWidth="1.8" />
            </svg>
          </button>
        </div>
      </div>

      {/* Bottom tactile Left / Right controls — grouped closer for easy thumb reach on phones */}
      {showPlayControls && (
        <div className="pointer-events-auto flex items-end justify-center gap-4 sm:gap-8 pb-2 sm:pb-4">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Lompat ke kiri"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.blur();
              onClimb('left');
            }}
            className="pixel-btn flex h-[58px] w-[132px] sm:h-[62px] sm:w-[152px] cursor-pointer items-center justify-center gap-2 bg-[#2d2240]/92 text-[#fff9e6] whitespace-nowrap shrink-0 touch-manipulation select-none"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
              <path d="M16 4l-9 8 9 8V4Z" fill="#ffd43b" stroke="#0d0814" strokeWidth="1.8" />
            </svg>
            <span className="font-pixel text-[11px] sm:text-xs">KIRI</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Lompat ke kanan"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.blur();
              onClimb('right');
            }}
            className="pixel-btn flex h-[58px] w-[132px] sm:h-[62px] sm:w-[152px] cursor-pointer items-center justify-center gap-2 bg-[#2d2240]/92 text-[#fff9e6] whitespace-nowrap shrink-0 touch-manipulation select-none"
          >
            <span className="font-pixel text-[11px] sm:text-xs">KANAN</span>
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
              <path d="M8 4l9 8-9 8V4Z" fill="#ffd43b" stroke="#0d0814" strokeWidth="1.8" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
};
