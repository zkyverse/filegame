import React, { useState } from 'react';
import { SpecialTitleId, TITLE_TIERS } from '../game/ranks';
import {
  LeaderboardEntry,
  RushLeaderboardEntry,
  formatRaceTime,
} from '../game/types';
import { StyledNickname } from './StyledNickname';
import { TitleCrestBadge } from './TitleCrestBadge';

export type LeaderboardTab = 'rush' | 'classic';

function resolveTitleProps(entry: {
  title?: string;
  trophies?: number;
  specialTitle?: SpecialTitleId | null;
  isGameMaster?: boolean;
}): { trophies: number; isGameMaster: boolean; specialTitle: SpecialTitleId | null } {
  const isGM = Boolean(entry.isGameMaster || entry.title === 'Game Master');
  if (isGM) {
    return { trophies: entry.trophies ?? 0, isGameMaster: true, specialTitle: null };
  }
  if (entry.specialTitle) {
    return { trophies: entry.trophies ?? 0, isGameMaster: false, specialTitle: entry.specialTitle };
  }
  const label = entry.title?.trim();
  if (label === 'CEO') return { trophies: entry.trophies ?? 0, isGameMaster: false, specialTitle: 'ceo' };
  if (label === 'Chairman') return { trophies: entry.trophies ?? 0, isGameMaster: false, specialTitle: 'chairman' };
  if (label === 'V.I.P') return { trophies: entry.trophies ?? 0, isGameMaster: false, specialTitle: 'vip' };
  if (typeof entry.trophies === 'number') {
    return { trophies: entry.trophies, isGameMaster: false, specialTitle: null };
  }
  const matchedTier = TITLE_TIERS.find((t) => t.label === label);
  return { trophies: matchedTier ? matchedTier.minTrophies : 0, isGameMaster: false, specialTitle: null };
}

function renderPlayerTitle(entry: {
  title?: string;
  trophies?: number;
  specialTitle?: SpecialTitleId | null;
  isGameMaster?: boolean;
}) {
  const resolved = resolveTitleProps(entry);
  return (
    <div className="mt-1 origin-left scale-[0.86]">
      <TitleCrestBadge
        trophies={resolved.trophies}
        isGameMaster={resolved.isGameMaster}
        specialTitle={resolved.specialTitle}
        compact
        showTrophies={false}
      />
    </div>
  );
}

interface LeaderboardModalProps {
  initialTab?: LeaderboardTab;
  classicEntries: LeaderboardEntry[];
  rushEntries: RushLeaderboardEntry[];
  highlightId?: string | null;
  onInspectPlayer?: (target: { uid?: string; ninjaId?: string }) => void;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  initialTab = 'rush',
  classicEntries,
  rushEntries,
  highlightId = null,
  onInspectPlayer,
  onClose,
}) => {
  const [tab, setTab] = useState<LeaderboardTab>(initialTab);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0816]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-title"
    >
      <div className="pixel-panel flex max-h-[88vh] w-full max-w-lg flex-col gap-4 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 border-b-2 border-[#3b242e] pb-3">
          <h2
            id="leaderboard-title"
            className="font-pixel text-sm sm:text-base tracking-wide text-[#ffd43b]"
          >
            PAPAN SKOR
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup papan skor"
            className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-3 py-2 text-[10px] text-[#f8efd4]"
          >
            TUTUP
          </button>
        </div>

        {/* Dedicated Leaderboard Tabs */}
        <div className="grid grid-cols-2 gap-1.5 bg-[#160f24] p-1 border-2 border-[#3b242e]">
          <button
            type="button"
            onClick={() => setTab('rush')}
            className={`cursor-pointer py-2 text-xs font-bold transition-colors ${
              tab === 'rush' ? 'bg-[#d93829] text-[#fff9e6]' : 'text-[#cbb9d9] hover:text-white'
            }`}
          >
            Kilat Puncak (Waktu)
          </button>
          <button
            type="button"
            onClick={() => setTab('classic')}
            className={`cursor-pointer py-2 text-xs font-bold transition-colors ${
              tab === 'classic' ? 'bg-[#d93829] text-[#fff9e6]' : 'text-[#cbb9d9] hover:text-white'
            }`}
          >
            Bayangan Tanpa Batas
          </button>
        </div>

        {tab === 'rush' ? (
          rushEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <p className="text-sm font-semibold text-[#f8efd4]">
                Belum ada rekor Kilat Puncak.
              </p>
              <p className="max-w-xs text-xs text-[#cbb9d9]">
                Taklukkan puncak 80m secepat mungkin untuk mengukir namamu di papan skor waktu!
              </p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto pr-1">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b-2 border-[#3b242e] text-[10px] uppercase tracking-wider text-[#d4a359]">
                    <th className="py-2 pr-2 font-bold">#</th>
                    <th className="py-2 pr-2 font-bold">Ninja</th>
                    <th className="py-2 pr-2 font-bold text-right">Waktu</th>
                    <th className="py-2 pl-2 font-bold text-right">Kombo</th>
                  </tr>
                </thead>
                <tbody>
                  {rushEntries.slice(0, 20).map((entry, idx) => (
                    <React.Fragment key={entry.id}>
                      {idx === 10 && (
                        <tr className="border-y border-[#ffd43b]/40 bg-[#2c1c12]/70">
                          <td
                            colSpan={4}
                            className="py-1.5 text-center text-[9px] font-bold uppercase tracking-wider text-[#ffe066]"
                          >
                            ▲ Top 10 dapat hadiah musim · #11–20 non-hadiah ▼
                          </td>
                        </tr>
                      )}
                      <tr
                        className={`border-b border-[#2e2038] ${
                          highlightId === entry.id
                            ? 'bg-[#5c222e]/65'
                            : idx % 2 === 0
                              ? 'bg-[#1e152c]/50'
                              : ''
                        }`}
                      >
                        <td
                          className={`font-pixel tabular-nums py-2.5 pr-2 text-[11px] ${
                            idx === 0
                              ? 'text-[#ffd43b]'
                              : idx === 1
                                ? 'text-[#e2e8f0]'
                                : idx === 2
                                  ? 'text-[#f09d51]'
                                  : idx < 10
                                    ? 'text-[#cbb9d9]'
                                    : 'text-[#7c6a92]'
                          }`}
                        >
                          {idx + 1}
                        </td>
                        <td className="py-2.5 pr-2">
                          <button
                            type="button"
                            onClick={() =>
                              onInspectPlayer?.({ uid: entry.uid, ninjaId: entry.name })
                            }
                            className="cursor-pointer text-left font-semibold text-[#fff9e6] underline decoration-[#ffd43b]/40 underline-offset-2 hover:text-[#ffd43b]"
                          >
                            <StyledNickname
                              name={entry.name}
                              nickStyleId={entry.nickStyle}
                              isGameMaster={Boolean(
                                entry.isGameMaster || entry.title === 'Game Master'
                              )}
                              className="font-semibold"
                              wingClassName="h-3 w-3.5"
                            />
                          </button>
                          {renderPlayerTitle(entry)}
                        </td>
                        <td className="font-pixel tabular-nums py-2.5 pr-2 text-right text-[11px] text-[#8ce99a]">
                          {formatRaceTime(entry.timeMs)}
                        </td>
                        <td className="tabular-nums py-2.5 pl-2 text-right text-[#ff922b]">
                          {entry.bestCombo}
                        </td>
                      </tr>
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : classicEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <p className="text-sm font-semibold text-[#f8efd4]">
              Belum ada rekor Bayangan Tanpa Batas.
            </p>
            <p className="max-w-xs text-xs text-[#cbb9d9]">
              Mainkan mode endless — skor terbaik otomatis masuk 20 teratas online (Top 10 dapat hadiah musim)!
            </p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto pr-1">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b-2 border-[#3b242e] text-[10px] uppercase tracking-wider text-[#d4a359]">
                  <th className="py-2 pr-2 font-bold">#</th>
                  <th className="py-2 pr-2 font-bold">Ninja</th>
                  <th className="py-2 pr-2 font-bold text-right">Skor</th>
                  <th className="py-2 pl-2 font-bold text-right">Kombo</th>
                </tr>
              </thead>
              <tbody>
                {classicEntries.slice(0, 20).map((entry, idx) => (
                  <React.Fragment key={entry.id}>
                    {idx === 10 && (
                      <tr className="border-y border-[#ffd43b]/40 bg-[#2c1c12]/70">
                        <td
                          colSpan={4}
                          className="py-1.5 text-center text-[9px] font-bold uppercase tracking-wider text-[#ffe066]"
                        >
                          ▲ Top 10 dapat hadiah musim · #11–20 non-hadiah ▼
                        </td>
                      </tr>
                    )}
                    <tr
                      className={`border-b border-[#2e2038] ${
                        highlightId === entry.id
                          ? 'bg-[#5c222e]/65'
                          : idx % 2 === 0
                            ? 'bg-[#1e152c]/50'
                            : ''
                      }`}
                    >
                      <td
                        className={`font-pixel tabular-nums py-2.5 pr-2 text-[11px] ${
                          idx === 0
                            ? 'text-[#ffd43b]'
                            : idx === 1
                              ? 'text-[#e2e8f0]'
                              : idx === 2
                                ? 'text-[#f09d51]'
                                : idx < 10
                                  ? 'text-[#cbb9d9]'
                                  : 'text-[#7c6a92]'
                        }`}
                      >
                        {idx + 1}
                      </td>
                      <td className="py-2.5 pr-2">
                        <button
                          type="button"
                          onClick={() =>
                            onInspectPlayer?.({ uid: entry.uid, ninjaId: entry.name })
                          }
                          className="cursor-pointer text-left font-semibold text-[#fff9e6] underline decoration-[#ffd43b]/40 underline-offset-2 hover:text-[#ffd43b]"
                        >
                          <StyledNickname
                            name={entry.name}
                            nickStyleId={entry.nickStyle}
                            isGameMaster={Boolean(
                              entry.isGameMaster || entry.title === 'Game Master'
                            )}
                            className="font-semibold"
                            wingClassName="h-3 w-3.5"
                          />
                        </button>
                        {renderPlayerTitle(entry)}
                      </td>
                      <td className="font-pixel tabular-nums py-2.5 pr-2 text-right text-[11px] text-[#ffe066]">
                        {entry.score}
                      </td>
                      <td className="tabular-nums py-2.5 pl-2 text-right text-[#ff922b]">
                        {entry.bestCombo}
                      </td>
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t-2 border-[#3b242e] pt-3">
          <span className="text-[11px] text-[#9c8ab0]">
            Top 10 dapat hadiah mingguan
          </span>
          <span className="text-xs tabular-nums text-[#d4a359]">
            {tab === 'rush'
              ? `${rushEntries.slice(0, 20).length} / 20`
              : `${classicEntries.slice(0, 20).length} / 20`}
          </span>
        </div>
      </div>
    </div>
  );
};
