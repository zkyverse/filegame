import React from 'react';
import {
  SPECIAL_TITLE_IDS,
  SPECIAL_TITLE_RANKS,
  TITLE_TIERS,
  getTitleRank,
} from '../game/ranks';
import { PlayerProfile } from '../services/authService';
import { TitleCrestBadge } from './TitleCrestBadge';

interface TitleTiersModalProps {
  profile: PlayerProfile | null;
  onClose: () => void;
}

export const TitleTiersModal: React.FC<TitleTiersModalProps> = ({ profile, onClose }) => {
  const myTrophies = Math.max(0, Math.floor(profile?.trophies ?? 0));
  const myRank = profile
    ? getTitleRank(myTrophies, profile.isGameMaster, profile.specialTitle)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0614]/86 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tingkatan Gelar Kage Climb"
    >
      <div className="pixel-panel flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden bg-[#1a112b]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-[#d4a359] bg-[#24173b] px-4 py-3">
          <div>
            <h2 className="font-pixel text-xs sm:text-sm text-[#ffd43b]">
              TINGKATAN GELAR
            </h2>
            {profile && (
              <p className="mt-0.5 text-[11px] font-bold text-[#f8efd4] tabular-nums">
                Trofi Duel Kamu: <span className="text-[#ffd43b]">{myTrophies}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn font-pixel cursor-pointer bg-[#362452] px-3 py-1.5 text-[10px] text-[#fff9e6]"
          >
            TUTUP
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4">
          {/* Trophy Rank Tiers */}
          <div className="flex flex-col gap-1.5">
            <h3 className="font-pixel text-[9px] text-[#d4a359]">
              GELAR TROFI DUEL KEMBAR
            </h3>
            <div className="flex flex-col gap-2">
              {TITLE_TIERS.map((tier) => {
                const isCurrent = myRank?.id === tier.id;
                const rangeText =
                  tier.maxTrophies === null
                    ? `${tier.minTrophies}+ Trofi`
                    : `${tier.minTrophies} – ${tier.maxTrophies} Trofi`;
                return (
                  <div
                    key={tier.id}
                    className={`flex items-center justify-between gap-2 border-2 px-3 py-2 ${
                      isCurrent
                        ? 'border-[#ffd43b] bg-[#2f2245]'
                        : 'border-[#3b242e] bg-[#160f24]'
                    }`}
                  >
                    <TitleCrestBadge trophies={tier.minTrophies} compact showTrophies={false} />
                    <div className="flex flex-col items-end gap-0.5 text-right">
                      <span className="text-[11px] font-extrabold tabular-nums text-[#fff9e6]">
                        {rangeText}
                      </span>
                      {isCurrent && (
                        <span className="font-pixel text-[7px] text-[#8ce99a]">
                          GELAR KAMU
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Special Luxury Cosmetic Titles */}
          <div className="flex flex-col gap-1.5 border-t-2 border-[#34224f] pt-3">
            <h3 className="font-pixel text-[9px] text-[#ffe066]">
              GELAR KHUSUS (KOSMETIK)
            </h3>
            <p className="text-[11px] text-[#cbb9d9]">
              Diberikan langsung oleh Game Master sebagai penghargaan spesial.
            </p>
            <div className="flex flex-col gap-2">
              {SPECIAL_TITLE_IDS.map((tid) => {
                const isCurrent = myRank?.id === tid;
                return (
                  <div
                    key={tid}
                    className={`flex items-center justify-between gap-2 border-2 px-3 py-2 ${
                      isCurrent
                        ? 'border-[#ffd43b] bg-[#2f2245]'
                        : 'border-[#3b242e] bg-[#160f24]'
                    }`}
                  >
                    <TitleCrestBadge trophies={0} specialTitle={tid} compact showTrophies={false} />
                    <span className="text-[10px] font-bold text-[#e5dbff]">
                      {isCurrent ? 'GELAR KAMU' : SPECIAL_TITLE_RANKS[tid].label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Supreme Game Master Crest */}
          <div className="flex flex-col gap-1.5 border-t-2 border-[#34224f] pt-3">
            <h3 className="font-pixel text-[9px] text-[#ffd43b]">
              GELAR TERTINGGI
            </h3>
            <div
              className={`flex items-center justify-between gap-2 border-2 px-3 py-2.5 ${
                myRank?.isGameMaster
                  ? 'border-[#ffd43b] bg-[#361630]'
                  : 'border-[#61401c] bg-[#221024]'
              }`}
            >
              <TitleCrestBadge trophies={0} isGameMaster compact showTrophies={false} />
              <span className="text-[10px] font-bold text-[#ffd43b]">
                {myRank?.isGameMaster ? 'GELAR KAMU' : 'Pemilik Game'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
