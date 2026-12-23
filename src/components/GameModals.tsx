import React, { useEffect, useState } from 'react';
import { sanitizePlayerName } from '../game/logic';
import { BIOME_LABELS, LeaderboardEntry, RunSummary, formatRaceTime } from '../game/types';

interface PauseModalProps {
  score: number;
  height: number;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onOpenLeaderboard: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  score,
  height,
  onResume,
  onRestart,
  onTitle,
  onOpenLeaderboard,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0d0816]/72 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="pixel-panel flex w-full max-w-sm flex-col items-center gap-5 p-6">
        <h2 id="pause-title" className="font-pixel text-lg tracking-wider text-[#ffd43b]">
          JEDA
        </h2>

        <div className="grid w-full grid-cols-2 gap-3 border-y-2 border-[#3b242e] py-3 text-center">
          <div>
            <div className="text-[11px] font-bold tracking-wider text-[#d4a359]">SKOR</div>
            <div className="font-pixel tabular-nums mt-1 text-base text-[#fff9e6]">{score}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold tracking-wider text-[#d4a359]">TINGGI</div>
            <div className="font-pixel tabular-nums mt-1 text-base text-[#fff9e6]">{height}m</div>
          </div>
        </div>

        <div className="flex w-full flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="pixel-btn font-pixel w-full cursor-pointer bg-[#d93829] py-3 text-xs text-[#fff9e6]"
          >
            LANJUT
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="pixel-btn font-pixel w-full cursor-pointer bg-[#2a213d] py-3 text-xs text-[#f8efd4]"
          >
            ULANG
          </button>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="pixel-btn font-pixel w-full cursor-pointer bg-[#2a213d] py-3 text-xs text-[#ffd43b]"
          >
            PAPAN SKOR
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="pixel-btn font-pixel w-full cursor-pointer bg-[#1f182e] py-3 text-xs text-[#d8cbe3]"
          >
            LAYAR UTAMA
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  summary: RunSummary;
  bestScore: number;
  defaultName: string;
  entries: LeaderboardEntry[];
  savedEntryId: string | null;
  onSaveScore: (name: string) => void;
  onRestart: () => void;
  onOpenLeaderboard: () => void;
  onTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  bestScore,
  defaultName,
  entries,
  savedEntryId,
  onSaveScore,
  onRestart,
  onOpenLeaderboard,
  onTitle,
}) => {
  const [nameInput, setNameInput] = useState(defaultName || 'NINJA');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setNameInput(defaultName || 'NINJA');
    setErrorMsg('');
  }, [defaultName, summary.score, summary.timeMs]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizePlayerName(nameInput);
    if (!cleaned) {
      setErrorMsg('Masukkan nama ninja (huruf/angka).');
      return;
    }
    setErrorMsg('');
    onSaveScore(cleaned);
  };

  const isVictory = summary.outcome === 'victory';
  const isRush = summary.mode === 'rush';
  const canSave = (isRush ? isVictory : summary.qualifiesForBoard) && !savedEntryId;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0d0816]/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="pixel-panel flex max-h-[92vh] w-full max-w-md flex-col gap-4 overflow-y-auto p-5 sm:p-6">
        <div className="flex flex-col items-center gap-1 text-center">
          <h2
            id="gameover-title"
            className={`font-pixel text-lg sm:text-xl tracking-wider ${
              isVictory ? 'text-[#ffd43b]' : 'text-[#ff6b6b]'
            }`}
          >
            {isVictory ? 'PUNCAK TERCAPAI!' : summary.timedOut ? 'WAKTU HABIS!' : 'GAME OVER'}
          </h2>
          <p className="text-xs font-semibold text-[#d8cbe3]">
            {isVictory
              ? `Kilat Puncak ${summary.height}m selesai dalam ${formatRaceTime(summary.timeMs)}!`
              : summary.timedOut
                ? `Waktu habis di ${summary.height}m · Ambil jam +2.5d untuk waktu ekstra`
                : `Terkena dahan di ${summary.height}m · ${BIOME_LABELS[summary.biome]}`}
          </p>
          {summary.isNewBest && !isRush && (
            <p className="font-pixel mt-1 text-[10px] text-[#ffd43b]">REKOR BARU!</p>
          )}
        </div>

        {/* Immutable end-of-run stats */}
        <div className="grid grid-cols-3 gap-2 border-y-2 border-[#3b242e] py-3 text-center">
          {isRush ? (
            <>
              <div>
                <div className="text-[10px] font-bold tracking-wider text-[#d4a359]">
                  {isVictory ? 'WAKTU' : 'SISA'}
                </div>
                <div className="font-pixel tabular-nums mt-1 text-sm sm:text-base text-[#8ce99a]">
                  {isVictory
                    ? formatRaceTime(summary.timeMs)
                    : `${(Math.max(0, summary.timeRemainingMs) / 1000).toFixed(1)}d`}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold tracking-wider text-[#d4a359]">TINGGI</div>
                <div className="font-pixel tabular-nums mt-1 text-base sm:text-lg text-[#ffe066]">
                  {summary.height}m
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold tracking-wider text-[#d4a359]">KOMBO</div>
                <div className="font-pixel tabular-nums mt-1 text-base sm:text-lg text-[#ff922b]">
                  {summary.bestCombo}
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="text-[10px] font-bold tracking-wider text-[#d4a359]">SKOR</div>
                <div className="font-pixel tabular-nums mt-1 text-base sm:text-lg text-[#fff9e6]">
                  {summary.score}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold tracking-wider text-[#d4a359]">TERTINGGI</div>
                <div className="font-pixel tabular-nums mt-1 text-base sm:text-lg text-[#ffe066]">
                  {Math.max(bestScore, summary.score)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold tracking-wider text-[#d4a359]">KOMBO</div>
                <div className="font-pixel tabular-nums mt-1 text-base sm:text-lg text-[#ff922b]">
                  {summary.bestCombo}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Save score / time form */}
        {canSave ? (
          <form onSubmit={handleSubmit} className="flex flex-col gap-2">
            <label
              htmlFor="ninja-name-input"
              className="text-xs font-bold tracking-wide text-[#ffe066]"
            >
              {isRush
                ? 'Simpan waktu ke leaderboard Kilat Puncak'
                : 'Simpan ke papan skor (10 teratas)'}
            </label>
            <div className="flex gap-2">
              <input
                id="ninja-name-input"
                type="text"
                maxLength={12}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="NAMA NINJA"
                className="font-pixel flex-1 border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-xs uppercase text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
              />
              <button
                type="submit"
                className="pixel-btn font-pixel cursor-pointer bg-[#2b8a3e] px-4 py-2 text-[10px] text-[#fff9e6] whitespace-nowrap shrink-0"
              >
                SIMPAN
              </button>
            </div>
            {errorMsg && <p className="text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}
          </form>
        ) : savedEntryId ? (
          <div className="border-2 border-[#2b8a3e] bg-[#143322]/70 px-3 py-2 text-center text-xs font-semibold text-[#b2f2bb]">
            {isRush
              ? 'Waktu Kilat Puncak berhasil disimpan!'
              : 'Skor berhasil disimpan ke papan skor!'}
          </div>
        ) : null}

        {!isRush && entries.length > 0 && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#d4a359]">
              <span>Peringkat Teratas</span>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="cursor-pointer text-[#ffe066] underline underline-offset-2 hover:text-white"
              >
                Lihat semua
              </button>
            </div>
            <div className="flex flex-col divide-y divide-[#2e2038] bg-[#181124] px-3 py-1">
              {entries.slice(0, 3).map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between py-1.5 text-xs ${
                    savedEntryId === entry.id ? 'text-[#ffd43b] font-bold' : 'text-[#e8ddf2]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-pixel w-4 text-[10px] tabular-nums text-[#d4a359]">
                      {idx + 1}
                    </span>
                    <span>{entry.name}</span>
                  </div>
                  <span className="font-pixel tabular-nums text-[10px] text-[#ffe066]">
                    {entry.score}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="pixel-btn font-pixel w-full cursor-pointer bg-[#d93829] py-3.5 text-xs sm:text-sm text-[#fff9e6]"
          >
            MAIN LAGI
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="pixel-btn font-pixel flex-1 cursor-pointer bg-[#2a213d] py-2.5 text-[10px] text-[#ffd43b]"
            >
              PAPAN SKOR
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="pixel-btn font-pixel flex-1 cursor-pointer bg-[#1f182e] py-2.5 text-[10px] text-[#d8cbe3]"
            >
              UTAMA
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
