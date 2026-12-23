import React, { useState } from 'react';
import {
  BIOME_LABELS,
  LeaderboardEntry,
  RushLeaderboardEntry,
  formatRaceTime,
} from '../game/types';

export type LeaderboardTab = 'rush' | 'classic';

interface LeaderboardModalProps {
  initialTab?: LeaderboardTab;
  classicEntries: LeaderboardEntry[];
  rushEntries: RushLeaderboardEntry[];
  highlightId?: string | null;
  onClose: () => void;
  onClearLocal: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  initialTab = 'rush',
  classicEntries,
  rushEntries,
  highlightId = null,
  onClose,
  onClearLocal,
}) => {
  const [tab, setTab] = useState<LeaderboardTab>(initialTab);
  const [confirmClear, setConfirmClear] = useState(false);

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
                  {rushEntries.map((entry, idx) => (
                    <tr
                      key={entry.id}
                      className={`border-b border-[#2e2038] ${
                        highlightId === entry.id ? 'bg-[#5c222e]/65' : idx % 2 === 0 ? 'bg-[#1e152c]/50' : ''
                      }`}
                    >
                      <td
                        className={`font-pixel tabular-nums py-2.5 pr-2 text-[11px] ${
                          idx === 0 ? 'text-[#ffd43b]' : idx === 1 ? 'text-[#e2e8f0]' : idx === 2 ? 'text-[#f09d51]' : 'text-[#cbb9d9]'
                        }`}
                      >
                        {idx + 1}
                      </td>
                      <td className="py-2.5 pr-2 font-semibold text-[#fff9e6]">{entry.name}</td>
                      <td className="font-pixel tabular-nums py-2.5 pr-2 text-right text-[11px] text-[#8ce99a]">
                        {formatRaceTime(entry.timeMs)}
                      </td>
                      <td className="tabular-nums py-2.5 pl-2 text-right text-[#ff922b]">
                        {entry.bestCombo}
                      </td>
                    </tr>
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
              Mainkan mode endless dan simpan skor tertinggi untuk masuk 10 teratas!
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
                {classicEntries.map((entry, idx) => (
                  <tr
                    key={entry.id}
                    className={`border-b border-[#2e2038] ${
                      highlightId === entry.id ? 'bg-[#5c222e]/65' : idx % 2 === 0 ? 'bg-[#1e152c]/50' : ''
                    }`}
                  >
                    <td
                      className={`font-pixel tabular-nums py-2.5 pr-2 text-[11px] ${
                        idx === 0 ? 'text-[#ffd43b]' : idx === 1 ? 'text-[#e2e8f0]' : idx === 2 ? 'text-[#f09d51]' : 'text-[#cbb9d9]'
                      }`}
                    >
                      {idx + 1}
                    </td>
                    <td className="py-2.5 pr-2">
                      <div className="font-semibold text-[#fff9e6]">{entry.name}</div>
                      <div className="text-[11px] text-[#a795b8]">{BIOME_LABELS[entry.biome]}</div>
                    </td>
                    <td className="font-pixel tabular-nums py-2.5 pr-2 text-right text-[11px] text-[#ffe066]">
                      {entry.score}
                    </td>
                    <td className="tabular-nums py-2.5 pl-2 text-right text-[#ff922b]">
                      {entry.bestCombo}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t-2 border-[#3b242e] pt-3">
          {tab === 'classic' && classicEntries.length > 0 ? (
            confirmClear ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#ff8787]">Reset lokal?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearLocal();
                    setConfirmClear(false);
                  }}
                  className="pixel-btn cursor-pointer bg-[#b91c1c] px-3 py-1 text-xs font-bold text-white"
                >
                  Ya
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="pixel-btn cursor-pointer bg-[#2a213d] px-3 py-1 text-xs font-bold text-[#f8efd4]"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="cursor-pointer text-xs font-semibold text-[#cbb9d9] underline underline-offset-4 hover:text-[#ff8787]"
              >
                Reset skor lokal
              </button>
            )
          ) : (
            <span className="text-xs text-[#9c8ab0]">
              {tab === 'rush' ? 'Peringkat online global' : 'Online + lokal'}
            </span>
          )}

          <span className="text-xs tabular-nums text-[#d4a359]">
            {tab === 'rush' ? `${rushEntries.length} / 15` : `${classicEntries.length} / 15`}
          </span>
        </div>
      </div>
    </div>
  );
};
