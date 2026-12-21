import { Bookmark } from 'lucide-react';
import type { Surah } from '../types';
import { ALL_SURAHS } from '../data/quran';

interface FavoritViewProps {
  bookmarks: number[];
  onOpenSurah: (surah: Surah) => void;
  onToggleBookmark: (surahId: number) => void;
}

export function FavoritView({ bookmarks, onOpenSurah, onToggleBookmark }: FavoritViewProps) {
  const favSurahs = ALL_SURAHS.filter((s) => bookmarks.includes(s.id));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Bookmark Saya</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
          {favSurahs.length} surah tersimpan
        </p>
      </div>

      {favSurahs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl py-20 px-6 text-center">
          <Bookmark className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Belum ada surah ditandai
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Buka menu Baca Al-Qur&apos;an lalu tekan ikon bookmark untuk menyimpan surah favorit.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {favSurahs.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-2 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
            >
              <button
                type="button"
                onClick={() => onOpenSurah(s)}
                className="flex-1 min-w-0 flex items-center gap-3 text-left"
              >
                <span className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 text-xs font-bold font-mono tabular-nums flex items-center justify-center shrink-0">
                  {s.id}
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                    {s.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                    {s.meaning} · {s.verses} Ayat
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onToggleBookmark(s.id)}
                aria-label={`Hapus bookmark ${s.name}`}
                className="p-2.5 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 shrink-0 transition-colors"
              >
                <Bookmark className="w-5 h-5" fill="currentColor" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
