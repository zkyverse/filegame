import React, { useState } from 'react';
import { EmoteDef, EmoteId } from '../game/emotes';
import { GameMode, MODE_LABELS } from '../game/types';
import { PlayerProfile } from '../services/authService';
import { EmotePickerPopup } from './EmoteBar';
import { PWAInstallButton } from './PWAInstallButton';
import { StyledNickname } from './StyledNickname';
import { TitleCrestBadge } from './TitleCrestBadge';

interface TitleOverlayProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  bestScore: number;
  profile: PlayerProfile | null;
  muted: boolean;
  hasActiveEvent: boolean;
  socialUnreadCount?: number;
  broadcastBannerText?: string | null;
  pendingClaimsCount?: number;
  onClaimTopSeason?: () => void;
  onOpenGmPanel?: () => void;
  onTriggerEmote?: (id: EmoteId) => void;
  onBuyEmote?: (emote: EmoteDef) => void;
  onToggleMute: () => void;
  onStart: () => void;
  onOpenLeaderboard: () => void;
  onOpenAuth: () => void;
  onOpenOwnProfile?: () => void;
  onOpenSocial: () => void;
  onOpenShop: () => void;
  onOpenEvent: () => void;
  onOpenTitleTiers: () => void;
}

const MODES: GameMode[] = ['classic', 'rush', 'duel'];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  selectedMode,
  onSelectMode,
  bestScore,
  profile,
  muted,
  hasActiveEvent,
  socialUnreadCount = 0,
  broadcastBannerText,
  pendingClaimsCount = 0,
  onClaimTopSeason,
  onOpenGmPanel,
  onTriggerEmote,
  onBuyEmote,
  onToggleMute,
  onStart,
  onOpenLeaderboard,
  onOpenAuth,
  onOpenOwnProfile,
  onOpenSocial,
  onOpenShop,
  onOpenEvent,
  onOpenTitleTiers,
}) => {
  const [emoteOpen, setEmoteOpen] = useState(false);
  const modeMeta = MODE_LABELS[selectedMode];
  const hasBanner = Boolean(broadcastBannerText && broadcastBannerText.trim().length > 0);
  const topOffsetClass = hasBanner ? 'top-8 sm:top-9' : 'top-3 sm:top-4';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-4 py-3 sm:py-5">
      {/* Slim GM Broadcast Banner strip */}
      {hasBanner && (
        <div
          className="pointer-events-auto fixed inset-x-0 top-0 z-40 flex items-center justify-center border-b-2 border-[#ffd43b] bg-[#3b1420]/95 px-3 py-1 text-center shadow-md"
          role="status"
        >
          <span className="truncate font-pixel text-[8px] sm:text-[9px] tracking-wide text-[#ffe066]">
            📢 {broadcastBannerText}
          </span>
        </div>
      )}

      {/* Top-left sound toggle, install app & social navigation (Social snaps up when Install hides after installing!) */}
      <div className={`pointer-events-auto fixed left-3 sm:left-5 ${topOffsetClass} z-30 flex flex-col items-start gap-1.5`}>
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
          className="pixel-btn font-pixel relative flex cursor-pointer items-center gap-1.5 bg-[#2e1e47]/95 px-2.5 py-1.5 sm:py-2 text-[9px] sm:text-[10px] text-[#e5dbff] whitespace-nowrap shrink-0"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="#ffd43b" strokeWidth="2.2" aria-hidden="true">
            <circle cx="9" cy="8" r="3" />
            <path d="M3 19c0-3 2.7-5 6-5s6 2 6 5" strokeLinecap="square" />
            <circle cx="17" cy="9" r="2.2" />
            <path d="M16.5 14.5c2.5.4 4.5 2 4.5 4.5" strokeLinecap="square" />
          </svg>
          <span>SOSIAL</span>
          {socialUnreadCount > 0 && (
            <span
              className="absolute -right-1.5 -top-1.5 flex min-w-[18px] items-center justify-center rounded-full border border-[#1a0b24] bg-[#e03131] px-1 py-0.5 text-[8px] font-bold leading-none text-white shadow"
              aria-label={`${socialUnreadCount} pesan baru`}
            >
              {socialUnreadCount > 9 ? '9+' : socialUnreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Standalone distinct EVENT + GM Panel + Season Reward Claim buttons on left-mid margin */}
      <div className={`pointer-events-auto fixed left-3 ${hasBanner ? 'top-[320px] sm:top-[244px]' : 'top-[300px] sm:top-[224px]'} sm:left-5 z-30 flex flex-col items-start gap-1.5`}>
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

        {profile?.isGameMaster && onOpenGmPanel && (
          <button
            type="button"
            aria-label="Buka Panel GM"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenGmPanel();
            }}
            className="pixel-btn font-pixel flex cursor-pointer items-center gap-1.5 border-[#ffd43b] bg-[#5c1616]/95 px-2.5 py-1.5 text-[8px] sm:text-[9px] text-[#fff3bf] whitespace-nowrap shrink-0"
          >
            <span aria-hidden="true">👑</span>
            <span>PANEL GM</span>
          </button>
        )}

        {pendingClaimsCount > 0 && onClaimTopSeason && (
          <button
            type="button"
            aria-label="Klaim hadiah musim"
            onClick={(e) => {
              e.currentTarget.blur();
              onClaimTopSeason();
            }}
            className="pixel-btn font-pixel flex cursor-pointer items-center gap-1.5 bg-[#0f5132]/95 px-2.5 py-1.5 text-[8px] sm:text-[9px] text-[#63e6be] whitespace-nowrap shrink-0"
          >
            <span aria-hidden="true">🎁</span>
            <span>KLAIM ({pendingClaimsCount})</span>
          </button>
        )}
      </div>

      {/* Right-mid Emote trigger button & popup (clear of center standing ninja!) */}
      {onTriggerEmote && (
        <div className={`pointer-events-auto fixed right-3 ${hasBanner ? 'top-[320px] sm:top-[244px]' : 'top-[300px] sm:top-[224px]'} sm:right-5 z-30 flex flex-col items-end`}>
          <button
            type="button"
            aria-label="Buka pilihan emote"
            onClick={(e) => {
              e.currentTarget.blur();
              setEmoteOpen((prev) => !prev);
            }}
            className="pixel-btn font-pixel flex cursor-pointer items-center gap-1.5 bg-[#2a1d42]/95 px-2.5 py-1.5 sm:py-2 text-[9px] sm:text-[10px] text-[#ffe066] whitespace-nowrap shrink-0"
          >
            <span aria-hidden="true">💃</span>
            <span>EMOTE</span>
          </button>
          {emoteOpen && (
            <div className="mt-1.5">
              <EmotePickerPopup
                open={emoteOpen}
                ownedEmotes={profile?.ownedEmotes ?? ['wave']}
                isGameMaster={Boolean(profile?.isGameMaster)}
                compact
                onSelect={(id) => onTriggerEmote(id)}
                onRequestBuy={onBuyEmote}
                onClose={() => setEmoteOpen(false)}
              />
            </div>
          )}
        </div>
      )}

      {/* Top-right account trigger & carved Title/Trophy crest */}
      <div className={`pointer-events-auto fixed right-3 sm:right-5 ${topOffsetClass} z-30 flex flex-col items-end gap-1.5`}>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            if (profile && onOpenOwnProfile) {
              onOpenOwnProfile();
            } else {
              onOpenAuth();
            }
          }}
          className="pixel-btn font-pixel flex cursor-pointer items-center gap-1.5 bg-[#2a213d]/95 px-2.5 py-1.5 sm:py-2 text-[10px] text-[#ffe066] whitespace-nowrap shrink-0"
          aria-label={profile ? 'Lihat profil saya' : 'Masuk akun'}
        >
          {profile ? (
            <StyledNickname
              name={profile.username}
              nickStyleId={profile.equippedNickStyle}
              isGameMaster={profile.isGameMaster}
              className="font-pixel text-[10px]"
              wingClassName="h-3.5 w-3.5"
            />
          ) : (
            <span>MASUK</span>
          )}
        </button>
        {profile && (
          <button
            type="button"
            aria-label="Lihat tingkatan gelar"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenTitleTiers();
            }}
            className="cursor-pointer transition-transform active:scale-95"
          >
            <TitleCrestBadge
              trophies={profile.trophies}
              isGameMaster={profile.isGameMaster}
              specialTitle={profile.specialTitle}
              compact
            />
          </button>
        )}
      </div>

      {/* Upper calm sky negative space: bespoke retro SVG title lockup */}
      <div className={`flex flex-col items-center gap-1.5 ${hasBanner ? 'pt-36 sm:pt-9' : 'pt-32 sm:pt-2'}`}>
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

      {/* Bottom mode selector, primary CTA & credit */}
      <div className="pointer-events-auto flex w-full max-w-xl flex-col items-center gap-2">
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

        {/* Required footer credit */}
        <div className="text-stroke-sm flex flex-col items-center gap-0.5 pt-0.5 text-center leading-tight">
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
