import { useEffect, useRef, useState } from 'react';
import { Check, BookOpen, ChevronRight, RotateCcw } from 'lucide-react';
import type { LastReadState, PrayerItem, Surah, TrackerTab } from '../types';
import { ALL_SURAHS, getJuzForSurahVerse, JUZ_MAP } from '../data/quran';
import { DAILY_PRAYERS } from '../data/prayers';

interface TrackerViewProps {
  trackerTab: TrackerTab;
  onChangeTab: (tab: TrackerTab) => void;
  currentJuz: number;
  onChangeJuz: (juz: number) => void;
  completed: Record<number, number[]>;
  completedDoa: number[];
  lastRead: LastReadState | null;
  onContinueReading: () => void;
  onOpenSurah: (surah: Surah) => void;
  onOpenDoa: (doa: PrayerItem) => void;
  onToggleDoa: (doaId: number) => void;
  onRequestResetJuz: (juz: number) => void;
  onRequestResetDoa: () => void;
}

export function TrackerView({
  trackerTab,
  onChangeTab,
  currentJuz,
  onChangeJuz,
  completed,
  completedDoa,
  lastRead,
  onContinueReading,
  onOpenSurah,
  onOpenDoa,
  onToggleDoa,
  onRequestResetJuz,
  onRequestResetDoa,
}: TrackerViewProps) {
  const [doaFilter, setDoaFilter] = useState<'all' | PrayerItem['category']>('all');
  const juzRowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (trackerTab !== 'quran' || !juzRowRef.current) return;
    const activeBtn = juzRowRef.current.children[currentJuz - 1] as HTMLElement | undefined;
    activeBtn?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [currentJuz, trackerTab]);

  const surahIds = JUZ_MAP[currentJuz] || [];
  const doneList = completed[currentJuz] || [];
  const doneCount = trackerTab === 'quran' ? doneList.length : completedDoa.length;
  const totalCount = trackerTab === 'quran' ? surahIds.length : DAILY_PRAYERS.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const filteredPrayers =
    doaFilter === 'all' ? DAILY_PRAYERS : DAILY_PRAYERS.filter((p) => p.category === doaFilter);

  return (
    <div className="space-y-6">
      {/* Hero Progress Banner */}
      <section className="bg-emerald-600 dark:bg-emerald-800 bg-pattern-islamic rounded-3xl p-5 sm:p-7 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <p className="text-xs text-emerald-100 font-medium">Target Hafalan</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              {trackerTab === 'quran' ? `Juz ${currentJuz}` : 'Hafalan Doa & Bacaan'}
            </h1>
          </div>

          <div className="flex p-1 bg-black/20 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => onChangeTab('quran')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                trackerTab === 'quran' ? 'bg-white text-emerald-800 shadow-xs' : 'text-emerald-100 hover:bg-white/10'
              }`}
            >
              Al-Qur&apos;an
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('doa')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                trackerTab === 'doa' ? 'bg-white text-emerald-800 shadow-xs' : 'text-emerald-100 hover:bg-white/10'
              }`}
            >
              Doa Harian
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs font-semibold text-emerald-50 mb-2 tabular-nums">
          <span>
            {doneCount} / {totalCount} selesai
          </span>
          <span className="font-mono">{pct}%</span>
        </div>
        <div className="h-2 bg-black/20 rounded-full overflow-hidden">
          <div
            className="h-full bg-white rounded-full transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      {/* Last Read Resume */}
      {trackerTab === 'quran' && lastRead && (
        <button
          type="button"
          onClick={onContinueReading}
          className="w-full text-left bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 hover:border-emerald-400 transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Lanjutkan Membaca · {lastRead.mode === 'mushaf' ? 'Mushaf Arab' : 'Terjemahan'}
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 truncate tabular-nums">
                {lastRead.name} · Juz {lastRead.juz ?? getJuzForSurahVerse(lastRead.id, lastRead.verse)} · Ayat {lastRead.verse}
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>
      )}

      {trackerTab === 'quran' ? (
        <div className="space-y-4">
          {/* Juz selector */}
          <div className="relative">
            <div
              className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-slate-50 dark:from-slate-950 to-transparent z-10"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-slate-50 dark:from-slate-950 to-transparent z-10"
              aria-hidden="true"
            />
            <div
              ref={juzRowRef}
              className="flex overflow-x-auto no-scrollbar gap-1.5 pb-1 px-2"
              role="tablist"
              aria-label="Pilih Juz"
            >
              {Array.from({ length: 30 }, (_, idx) => {
                const j = idx + 1;
                const isActive = currentJuz === j;
                return (
                  <button
                    key={j}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onChangeJuz(j)}
                    className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold border tabular-nums transition-colors ${
                      isActive
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-300'
                    }`}
                  >
                    Juz {j}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {surahIds.map((sId) => {
              const s = ALL_SURAHS.find((x) => x.id === sId);
              if (!s) return null;
              const done = doneList.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onOpenSurah(s)}
                  className={`text-left flex items-center justify-between gap-3 p-4 rounded-2xl border transition-colors ${
                    done
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
                      : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold font-mono tabular-nums shrink-0 ${
                        done
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {done ? <Check className="w-4 h-4" /> : s.id}
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`font-bold text-sm truncate ${
                          done ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {s.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {s.meaning} · {s.verses} Ayat
                      </p>
                    </div>
                  </div>
                  <span
                    className={`arabic text-2xl shrink-0 ${
                      done ? 'text-emerald-700/50 dark:text-emerald-400/40' : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {s.arabic}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={() => onRequestResetJuz(currentJuz)}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 hover:bg-red-100 dark:hover:bg-red-900/50 flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Juz {currentJuz}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl w-fit">
            {[
              { id: 'all' as const, label: 'Semua' },
              { id: 'harian' as const, label: 'Harian' },
              { id: 'sholat' as const, label: 'Sholat' },
              { id: 'jenazah' as const, label: 'Jenazah' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDoaFilter(opt.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  doaFilter === opt.id
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredPrayers.map((d) => {
              const done = completedDoa.includes(d.id);
              const catLabel =
                d.category === 'harian' ? 'Harian' : d.category === 'sholat' ? 'Sholat' : 'Jenazah';
              return (
                <div
                  key={d.id}
                  className={`flex items-center justify-between gap-2 p-3.5 rounded-2xl border transition-colors ${
                    done
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
                      : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenDoa(d)}
                    className="flex-1 min-w-0 flex items-center gap-3 text-left"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold font-mono tabular-nums shrink-0 ${
                        done
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {done ? <Check className="w-4 h-4" /> : d.id}
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`font-bold text-sm truncate ${
                          done ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {d.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{catLabel}</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleDoa(d.id)}
                    aria-label={done ? `Batalkan hafalan ${d.name}` : `Tandai hafal ${d.name}`}
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                      done
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:border-emerald-400 hover:text-emerald-600'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={onRequestResetDoa}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 hover:bg-red-100 dark:hover:bg-red-900/50 flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Hafalan Doa
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
