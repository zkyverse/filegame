import React, { useState } from 'react';
import {
  LeaderboardEntry,
  RushLeaderboardEntry,
  formatRaceTime,
} from '../game/types';

export type LeaderboardTab = 'rush' | 'classic';

function renderPlayerTitle(entry: { title?: string; isGameMaster?: boolean }) {
  const isGM = Boolean(entry.isGameMaster || entry.title === 'Game Master');
  const label = entry.title?.trim() || (isGM ? 'Game Master' : 'Pemula Bayangan');

  if (isGM) {
    return (
      <div className="text-[11px] font-bold tracking-wide text-[#ffd43b] drop-shadow-[0_0_6px_rgba(255,212,59,0.55)]">
        {label}
      </div>
    );
  }

  let colorClass = 'text-[#a795b8]';
  if (label === 'CEO') colorClass = 'text-[#ff6b6b] font-bold drop-shadow-[0_0_5px_rgba(240,62,62,0.5)]';
  else if (label === 'Chairman') colorClass = 'text-[#74c0fc] font-bold drop-shadow-[0_0_5px_rgba(51,154,240,0.45)]';
  else if (label === 'V.I.P') colorClass = 'text-[#63e6be] font-bold drop-shadow-[0_0_5px_rgba(32,201,151,0.45)]';
  else if (label === 'Shogun Puncak') colorClass = 'text-[#ffc078] font-semibold';
  else if (label === 'Legenda Rembulan') colorClass = 'text-[#c4b5fd] font-semibold';
  else if (label === 'Master Dahan') colorClass = 'text-[#ff8787] font-semibold';
  else if (label === 'Ninja Kilat') colorClass = 'text-[#74c0fc]';
  else if (label === 'Pendaki Bambu') colorClass = 'text-[#8ce99a]';

  return <div className={`text-[11px] ${colorClass}`}>{label}</div>;
}

interface LeaderboardModalProps {
  initialTab?: LeaderboardTab;
  classicEntries: LeaderboardEntry[];
  rushEntries: RushLeaderboardEntry[];
  highlightId?: string | null;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  initialTab = 'rush',
  classicEntries,
  rushEntries,
  highlightId = null,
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
                      <td className="py-2.5 pr-2">
                        <div className="font-semibold text-[#fff9e6]">{entry.name}</div>
                        {renderPlayerTitle(entry)}
                      </td>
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
              Mainkan mode endless — skor terbaik otomatis masuk 10 teratas online!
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
                      {renderPlayerTitle(entry)}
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
          <span className="text-xs text-[#9c8ab0]">
            Rekor terbaik unik tiap ninja
          </span>
          <span className="text-xs tabular-nums text-[#d4a359]">
            {tab === 'rush' ? `${rushEntries.slice(0, 10).length} / 10` : `${classicEntries.slice(0, 10).length} / 10`}
          </span>
        </div>
      </div>
    </div>
  );
};
