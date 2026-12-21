import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Share2,
  BookOpen,
  HelpCircle,
  Volume2,
} from 'lucide-react';
import type { LastReadState, PrayerItem, QuranReadMode, Surah, SurahDetailApi } from '../types';
import {
  ALL_SURAHS,
  DEFAULT_QARI,
  getJuzForSurahVerse,
  getQariAudioInfo,
  JUZ_START_MAP,
  QARI_OPTIONS,
  toArabicIndicDigits,
} from '../data/quran';
import { TAJWID_CLASS_MAP, tokenizeTajwid, type TajwidSegment } from '../utils/tajwid';

interface QuranReaderModalProps {
  surah: Surah | null;
  isTracker: boolean;
  targetVerse: number | null;
  readMode: QuranReadMode;
  onChangeReadMode: (mode: QuranReadMode) => void;
  onOpenSurahNav: (surah: Surah, targetVerse?: number | null) => void;
  isMemorized: boolean;
  isBookmarked: boolean;
  lastRead: LastReadState | null;
  arabFontSize: number;
  selectedQari: string;
  onChangeQari: (val: string) => void;
  onChangeFontSize: (delta: number) => void;
  onToggleBookmark: (surahId: number) => void;
  onToggleMemorized: (surahId: number) => void;
  onToggleLastRead: (
    surahId: number,
    surahName: string,
    verseNum: number,
    juzNum: number,
    mode: QuranReadMode
  ) => void;
  onOpenLegend: () => void;
  onClose: () => void;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

export function QuranReaderModal({
  surah,
  isTracker,
  targetVerse,
  readMode,
  onChangeReadMode,
  onOpenSurahNav,
  isMemorized,
  isBookmarked,
  lastRead,
  arabFontSize,
  selectedQari,
  onChangeQari,
  onChangeFontSize,
  onToggleBookmark,
  onToggleMemorized,
  onToggleLastRead,
  onOpenLegend,
  onClose,
  onNotify,
}: QuranReaderModalProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isTajwidMode, setIsTajwidMode] = useState(false);
  const [jumpInput, setJumpInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<SurahDetailApi | null>(null);
  const [highlightedVerse, setHighlightedVerse] = useState<number | null>(null);
  const [selectedMushafVerse, setSelectedMushafVerse] = useState<number | null>(null);
  const [disableContentVisibility, setDisableContentVisibility] = useState(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!surah) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [surah, onClose]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!surah) {
      setDetail(null);
      setError('');
      setDetailsOpen(false);
      setJumpInput('');
      setHighlightedVerse(null);
      setSelectedMushafVerse(null);
      setDisableContentVisibility(false);
      if (audioRef.current) {
        audioRef.current.pause();
      }
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    setDetail(null);
    setDetailsOpen(false);
    setJumpInput('');
    setSelectedMushafVerse(null);
    setDisableContentVisibility(false);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;

    fetch(`https://equran.id/api/v2/surat/${surah.id}`)
      .then((res) => {
        if (!res.ok) throw new Error('Gagal mengambil data (server sibuk)');
        return res.json() as Promise<{ code: number; data: SurahDetailApi }>;
      })
      .then((json) => {
        if (cancelled) return;
        if (json.code === 200 && json.data) {
          setDetail(json.data);
        } else {
          setError('Data surat tidak ditemukan.');
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Gagal memuat ayat.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [surah?.id]);

  // Precompute exact Juz boundary start map for fast O(1) lookup while rendering
  const juzBoundaryByVerse = useMemo(() => {
    const map = new Map<number, number>();
    if (!surah) return map;
    for (const b of JUZ_START_MAP) {
      if (b.surahId === surah.id) {
        map.set(b.verse, b.juz);
      }
    }
    return map;
  }, [surah?.id]);

  // Memoize Tajwid tokenization once per surah + toggle so tapping/scrolling is silky smooth
  const tajwidMap = useMemo(() => {
    if (!detail || isTracker || !isTajwidMode) return null;
    const map = new Map<number, TajwidSegment[]>();
    for (const a of detail.ayat) {
      map.set(a.nomorAyat, tokenizeTajwid(a.teksArab));
    }
    return map;
  }, [detail, isTracker, isTajwidMode]);

  const scrollToVerse = useCallback(
    (verseNum: number, modeOverride?: QuranReadMode) => {
      const container = scrollRef.current;
      if (!container) return;

      const activeMode = modeOverride ?? readMode;
      const targetId = activeMode === 'mushaf' ? `mushaf-verse-${verseNum}` : `verse-${verseNum}`;

      // Synchronously disable content-visibility so browser measures real heights of ALL verses above target
      container.classList.add('disable-cv');
      setDisableContentVisibility(true);
      void container.offsetHeight;

      const doScroll = () => {
        const el = document.getElementById(targetId);
        if (!el || !scrollRef.current) {
          onNotify('Ayat tidak ditemukan. Pastikan nomor ayat benar.', 'error');
          return false;
        }
        const cRect = scrollRef.current.getBoundingClientRect();
        const tRect = el.getBoundingClientRect();
        const top = Math.max(0, scrollRef.current.scrollTop + (tRect.top - cRect.top) - 20);
        scrollRef.current.scrollTo({ top, behavior: 'instant' });
        return true;
      };

      const found = doScroll();
      if (!found) return;

      // Second verification pass after layout/fonts settle so long surahs (Al-Baqarah) never drift
      window.requestAnimationFrame(() => {
        doScroll();
        window.setTimeout(doScroll, 80);
      });

      setHighlightedVerse(verseNum);
      if (activeMode === 'mushaf') {
        setSelectedMushafVerse(verseNum);
      }
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedVerse((curr) => (curr === verseNum ? null : curr));
      }, 2600);
    },
    [onNotify, readMode]
  );

  useEffect(() => {
    if (!detail || !targetVerse) return;
    const timer = window.setTimeout(() => {
      scrollToVerse(targetVerse);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [detail, targetVerse, scrollToVerse]);

  const audioInfo = useMemo(() => {
    if (!surah) return { url: null, note: '' };
    return getQariAudioInfo(selectedQari || DEFAULT_QARI, surah.id);
  }, [selectedQari, surah]);

  const handleJump = () => {
    const num = parseInt(jumpInput, 10);
    if (!num || !surah || num < 1 || num > surah.verses) {
      onNotify(`Masukkan nomor ayat 1 - ${surah?.verses ?? 1}.`, 'error');
      return;
    }
    scrollToVerse(num);
  };

  if (!surah) return null;

  const activeVerseForJuz =
    selectedMushafVerse ?? highlightedVerse ?? targetVerse ?? 1;
  const currentJuzBadge = getJuzForSurahVerse(surah.id, activeVerseForJuz);
  const prevSurah = surah.id > 1 ? ALL_SURAHS[surah.id - 2] : null;
  const nextSurah = surah.id < 114 ? ALL_SURAHS[surah.id] : null;
  const selectedAyatObj =
    readMode === 'mushaf' && selectedMushafVerse && detail
      ? detail.ayat.find((x) => x.nomorAyat === selectedMushafVerse) ?? null
      : null;
  const selectedIsLastRead =
    selectedAyatObj && lastRead?.id === surah.id && lastRead?.verse === selectedAyatObj.nomorAyat;
  const selectedJuzNum = selectedAyatObj
    ? getJuzForSurahVerse(surah.id, selectedAyatObj.nomorAyat)
    : currentJuzBadge;

  const handleSwitchMode = (mode: QuranReadMode) => {
    if (mode === readMode) return;
    const anchor = selectedMushafVerse ?? highlightedVerse;
    onChangeReadMode(mode);
    if (mode === 'terjemahan') {
      setSelectedMushafVerse(null);
    }
    if (anchor && detail) {
      window.setTimeout(() => scrollToVerse(anchor, mode), 90);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[140] bg-slate-950/75 flex justify-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quran-modal-title"
        className="bg-white dark:bg-slate-900 w-full max-w-3xl h-full flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2
                id="quran-modal-title"
                className="font-bold text-slate-900 dark:text-slate-100 text-base sm:text-lg truncate"
              >
                {surah.name}
              </h2>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 tabular-nums shrink-0">
                Juz {currentJuzBadge}
              </span>
              <button
                type="button"
                aria-expanded={detailsOpen}
                aria-label="Tampilkan atau sembunyikan pengaturan pembaca"
                onClick={() => setDetailsOpen((o) => !o)}
                className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 transition-colors"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${detailsOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isTracker && (
                <button
                  type="button"
                  onClick={() => onToggleBookmark(surah.id)}
                  aria-label={isBookmarked ? 'Hapus dari bookmark' : 'Simpan ke bookmark'}
                  className={`p-2 rounded-xl transition-colors ${
                    isBookmarked
                      ? 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-red-500'
                  }`}
                >
                  <Bookmark className="w-4 h-4 sm:w-5 sm:h-5" fill={isBookmarked ? 'currentColor' : 'none'} />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pembaca surah"
                className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Always-visible slim Mode & Quick-Jump strip */}
          {!isTracker && (
            <div className="px-4 sm:px-6 pb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0"
                role="tablist"
                aria-label="Mode baca Al-Qur'an"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={readMode === 'terjemahan'}
                  onClick={() => handleSwitchMode('terjemahan')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    readMode === 'terjemahan'
                      ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Terjemahan
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={readMode === 'mushaf'}
                  onClick={() => handleSwitchMode('mushaf')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    readMode === 'mushaf'
                      ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Mushaf Arab
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-1 justify-end min-w-[140px]">
                <label htmlFor="jump-verse-input" className="sr-only">
                  Loncat ke nomor ayat
                </label>
                <input
                  id="jump-verse-input"
                  type="number"
                  min={1}
                  max={surah.verses}
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleJump()}
                  placeholder={`Ayat 1-${surah.verses}`}
                  className="w-24 sm:w-28 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleJump}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors shrink-0"
                >
                  Cari
                </button>
              </div>
            </div>
          )}

          {/* Collapsible Reader Toolbar (Audio, Font, Tajwid) */}
          {detailsOpen && (
            <div className="px-4 sm:px-6 pb-3.5 pt-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span className="font-medium italic">{surah.meaning}</span>
                <span className="tabular-nums">
                  {surah.type} · {surah.verses} Ayat
                </span>
              </div>

              {!isTracker && (
                <>
                  <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <label htmlFor="qari-selector" className="sr-only">
                        Pilih Qari
                      </label>
                      <select
                        id="qari-selector"
                        value={selectedQari}
                        onChange={(e) => onChangeQari(e.target.value)}
                        className="flex-1 min-w-0 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-transparent focus:outline-none cursor-pointer"
                      >
                        {QARI_OPTIONS.map((grp) => (
                          <optgroup key={grp.group} label={grp.group} className="text-slate-900 bg-white">
                            {grp.items.map((item) => (
                              <option key={item.value} value={item.value}>
                                {item.label}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </div>
                    {audioInfo.url ? (
                      <audio
                        ref={audioRef}
                        controls
                        preload="metadata"
                        src={audioInfo.url}
                        className="w-full h-9 rounded-lg"
                      />
                    ) : null}
                    {audioInfo.note && (
                      <p
                        className={`text-xs font-medium ${
                          audioInfo.url
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {audioInfo.note}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1 gap-1">
                      <button
                        type="button"
                        onClick={() => onChangeFontSize(-2)}
                        aria-label="Perkecil huruf Arab"
                        className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-xs font-bold text-slate-700 dark:text-slate-200"
                      >
                        A-
                      </button>
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 w-6 text-center">
                        {arabFontSize}
                      </span>
                      <button
                        type="button"
                        onClick={() => onChangeFontSize(2)}
                        aria-label="Perbesar huruf Arab"
                        className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-xs font-bold text-slate-700 dark:text-slate-200"
                      >
                        A+
                      </button>
                    </div>

                    <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-1 gap-2">
                      <button
                        type="button"
                        onClick={onOpenLegend}
                        aria-label="Panduan warna tajwid"
                        className="p-1 rounded-lg text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400"
                      >
                        <HelpCircle className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isTajwidMode}
                        onClick={() => setIsTajwidMode((v) => !v)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          isTajwidMode
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Tajwid: {isTajwidMode ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Body */}
        <div
          ref={scrollRef}
          className={`flex-1 overflow-y-auto smooth-scroll-area p-4 sm:p-6 ${
            disableContentVisibility ? 'disable-cv' : ''
          }`}
        >
          {loading ? (
            <div className="py-16 text-center">
              <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs text-slate-500 dark:text-slate-400">Memuat ayat...</p>
            </div>
          ) : error ? (
            <div className="py-16 text-center max-w-sm mx-auto">
              <p className="text-sm font-bold text-red-600 dark:text-red-400 mb-1">Gagal Memuat Ayat</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">{error}</p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          ) : detail ? (
            !isTracker && readMode === 'mushaf' ? (
              <div className="space-y-4 pb-8">
                <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
                  Ketuk ayat mana saja untuk menandai batas terakhir baca (Juz &amp; Ayat).
                </p>

                <div className="mushaf-surface border rounded-3xl px-5 sm:px-8 py-6 sm:py-8">
                  {/* Surah ornamental header */}
                  <div className="text-center border-b border-amber-700/15 dark:border-emerald-700/30 pb-4 mb-5">
                    <p className="arabic text-3xl sm:text-4xl text-emerald-900 dark:text-emerald-200 font-bold">
                      {surah.arabic}
                    </p>
                    <p className="text-xs font-semibold text-amber-800/80 dark:text-emerald-300/80 mt-1 tabular-nums">
                      {surah.name} · {surah.type} · {surah.verses} Ayat · Juz {getJuzForSurahVerse(surah.id, 1)}
                    </p>
                  </div>

                  {surah.id !== 1 && surah.id !== 9 && (
                    <p className="arabic text-center text-2xl sm:text-3xl text-emerald-900 dark:text-emerald-200 mb-6 font-medium">
                      بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
                    </p>
                  )}

                  <div
                    dir="rtl"
                    className="arabic text-justify leading-[2.65] text-slate-900 dark:text-slate-100 font-medium"
                    style={{ fontSize: `${arabFontSize}px` }}
                  >
                    {detail.ayat.map((a) => {
                      const juzStartHere = juzBoundaryByVerse.get(a.nomorAyat);
                      const isMarked =
                        lastRead?.id === detail.nomor && lastRead?.verse === a.nomorAyat;
                      const isSelected = selectedMushafVerse === a.nomorAyat;
                      const isHighlighted = highlightedVerse === a.nomorAyat;
                      const segments = tajwidMap?.get(a.nomorAyat) ?? null;

                      return (
                        <span key={a.nomorAyat}>
                          {juzStartHere && juzStartHere > 1 && (
                            <span
                              dir="ltr"
                              className="block my-5 py-1.5 px-4 rounded-xl bg-emerald-100/80 dark:bg-emerald-950/70 border border-emerald-300/70 dark:border-emerald-800/60 text-center text-xs font-sans font-bold text-emerald-900 dark:text-emerald-200 tracking-wide"
                            >
                              Juz {juzStartHere} · {detail.namaLatin} Ayat {a.nomorAyat}
                            </span>
                          )}
                          <span
                            id={`mushaf-verse-${a.nomorAyat}`}
                            role="button"
                            tabIndex={0}
                            aria-label={`Ayat ${a.nomorAyat}, Juz ${getJuzForSurahVerse(detail.nomor, a.nomorAyat)}${isMarked ? ', terakhir dibaca' : ''}`}
                            onClick={() => setSelectedMushafVerse(a.nomorAyat)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedMushafVerse(a.nomorAyat);
                              }
                            }}
                            className={`rounded-lg px-0.5 transition-colors cursor-pointer ${
                              isHighlighted || isSelected
                                ? 'bg-amber-200/75 dark:bg-emerald-800/65'
                                : isMarked
                                ? 'bg-emerald-200/65 dark:bg-emerald-900/60'
                                : 'hover:bg-amber-100/60 dark:hover:bg-emerald-950/50'
                            }`}
                          >
                            {segments
                              ? segments.map((seg, idx) =>
                                  seg.rule ? (
                                    <span key={idx} className={TAJWID_CLASS_MAP[seg.rule]}>
                                      {seg.text}
                                    </span>
                                  ) : (
                                    seg.text
                                  )
                                )
                              : a.teksArab}
                            <span
                              className={`mushaf-ayah-num ${
                                isMarked ? 'bg-emerald-600/15 dark:bg-emerald-500/25 px-1 rounded-md' : ''
                              }`}
                            >
                              ﴿{toArabicIndicDigits(a.nomorAyat)}﴾
                            </span>{' '}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Prev / Next Surah footer */}
                <div className="flex items-center justify-between gap-2 pt-2">
                  {prevSurah ? (
                    <button
                      type="button"
                      onClick={() => onOpenSurahNav(prevSurah, null)}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      {prevSurah.name}
                    </button>
                  ) : (
                    <span />
                  )}
                  {nextSurah ? (
                    <button
                      type="button"
                      onClick={() => onOpenSurahNav(nextSurah, null)}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white transition-colors"
                    >
                      {nextSurah.name}
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6 pb-8">
                {surah.id !== 1 && surah.id !== 9 && (
                  <div className="text-center py-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/50">
                    <span className="arabic text-3xl text-emerald-800 dark:text-emerald-200 font-medium">
                      بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
                    </span>
                  </div>
                )}

                {detail.ayat.map((a) => {
                  const juzStartHere = juzBoundaryByVerse.get(a.nomorAyat);
                  const ayatJuz = getJuzForSurahVerse(detail.nomor, a.nomorAyat);
                  const isMarked =
                    lastRead?.id === detail.nomor && lastRead?.verse === a.nomorAyat;
                  const isHighlighted = highlightedVerse === a.nomorAyat;
                  const waText = `*${detail.namaLatin} Ayat ${a.nomorAyat}*\n\n${a.teksArab}\n\n"${a.teksIndonesia}"\n\n(Via TargetQur'an App)`;
                  const waLink = `https://wa.me/?text=${encodeURIComponent(waText)}`;
                  const tafsirQuery = `Tafsir surat ${detail.namaLatin} ayat ${a.nomorAyat} Ibnu Katsir Kemenag`;
                  const tafsirLink = `https://www.google.com/search?q=${encodeURIComponent(tafsirQuery)}`;

                  const segments = tajwidMap?.get(a.nomorAyat) ?? null;

                  return (
                    <div key={a.nomorAyat}>
                      {juzStartHere && juzStartHere > 1 && (
                        <div className="mb-4 py-2 px-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 text-center text-xs font-bold text-emerald-800 dark:text-emerald-200">
                          Mulai Juz {juzStartHere} · {detail.namaLatin} Ayat {a.nomorAyat}
                        </div>
                      )}
                      <article
                        id={`verse-${a.nomorAyat}`}
                        className={`ayat-card pb-6 border-b border-slate-100 dark:border-slate-800 rounded-2xl transition-colors duration-300 ${
                          isHighlighted ? 'bg-emerald-50 dark:bg-emerald-950/40 p-3 -mx-3' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                            Ayat {a.nomorAyat} · Juz {ayatJuz}
                          </span>

                          {!isTracker && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleLastRead(
                                    detail.nomor,
                                    detail.namaLatin,
                                    a.nomorAyat,
                                    ayatJuz,
                                    'terjemahan'
                                  )
                                }
                                aria-label={`Tandai terakhir baca ayat ${a.nomorAyat}`}
                                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
                                  isMarked
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-emerald-400 hover:text-emerald-600'
                                }`}
                              >
                                <Bookmark className="w-4 h-4" fill={isMarked ? 'currentColor' : 'none'} />
                              </button>
                              <a
                                href={waLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Bagikan ayat ${a.nomorAyat} ke WhatsApp`}
                                className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 flex items-center justify-center transition-colors"
                              >
                                <Share2 className="w-4 h-4" />
                              </a>
                              <a
                                href={tafsirLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                              >
                                <BookOpen className="w-3.5 h-3.5" />
                                Tafsir
                              </a>
                            </div>
                          )}
                        </div>

                        <p
                          dir="rtl"
                          className="arabic text-right leading-[2.25] text-slate-900 dark:text-slate-100 mb-4 font-medium"
                          style={{ fontSize: `${arabFontSize}px` }}
                        >
                          {segments
                            ? segments.map((seg, idx) =>
                                seg.rule ? (
                                  <span key={idx} className={TAJWID_CLASS_MAP[seg.rule]}>
                                    {seg.text}
                                  </span>
                                ) : (
                                  seg.text
                                )
                              )
                            : a.teksArab}
                        </p>

                        {a.teksLatin && (
                          <p className="text-xs text-amber-700 dark:text-amber-400 font-medium italic mb-2 leading-relaxed">
                            {a.teksLatin}
                          </p>
                        )}

                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {a.teksIndonesia}
                        </p>
                      </article>
                    </div>
                  );
                })}

                {!isTracker && (
                  <div className="flex items-center justify-between gap-2 pt-2">
                    {prevSurah ? (
                      <button
                        type="button"
                        onClick={() => onOpenSurahNav(prevSurah, null)}
                        className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        {prevSurah.name}
                      </button>
                    ) : (
                      <span />
                    )}
                    {nextSurah ? (
                      <button
                        type="button"
                        onClick={() => onOpenSurahNav(nextSurah, null)}
                        className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white transition-colors"
                      >
                        {nextSurah.name}
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                )}
              </div>
            )
          ) : null}
        </div>

        {/* Mushaf quick bookmark action bar when a verse is tapped */}
        {!isTracker && readMode === 'mushaf' && selectedAyatObj && (
          <div className="shrink-0 px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate tabular-nums">
                {surah.name} · Juz {selectedJuzNum} · Ayat {selectedAyatObj.nomorAyat}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {selectedIsLastRead ? 'Sedang ditandai sebagai batas baca' : 'Tandai batas baca di sini'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onToggleLastRead(
                    surah.id,
                    surah.name,
                    selectedAyatObj.nomorAyat,
                    selectedJuzNum,
                    'mushaf'
                  )
                }
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  selectedIsLastRead
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" fill={selectedIsLastRead ? 'currentColor' : 'none'} />
                {selectedIsLastRead ? 'Tertandai' : 'Tandai Baca'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedMushafVerse(null)}
                aria-label="Tutup panel ayat terpilih"
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {isTracker && (
          <div className="shrink-0 p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => {
                onToggleMemorized(surah.id);
                onClose();
              }}
              className={`w-full py-3.5 rounded-2xl font-bold text-sm transition-colors ${
                isMemorized
                  ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60 hover:bg-red-100'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              {isMemorized ? 'Batalkan Hafalan' : 'Tandai Sudah Hafal'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface DoaReaderModalProps {
  doa: PrayerItem | null;
  isMemorized: boolean;
  onToggleMemorized: (doaId: number) => void;
  onClose: () => void;
}

const DOA_CATEGORY_LABEL: Record<PrayerItem['category'], string> = {
  harian: 'Doa Harian',
  sholat: 'Bacaan Sholat',
  jenazah: 'Sholat Jenazah',
};

export function DoaReaderModal({ doa, isMemorized, onToggleMemorized, onClose }: DoaReaderModalProps) {
  useEffect(() => {
    if (!doa) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doa, onClose]);

  if (!doa) return null;

  return (
    <div
      className="fixed inset-0 z-[140] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="doa-modal-title"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div>
            <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
              {DOA_CATEGORY_LABEL[doa.category]} · No. {doa.id}
            </p>
            <h2 id="doa-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {doa.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup bacaan doa"
            className="p-2 -m-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto smooth-scroll-area flex-1 space-y-5">
          <p
            dir="rtl"
            className="arabic text-right text-2xl sm:text-[28px] leading-[2.4] text-slate-900 dark:text-slate-100 font-medium"
          >
            {doa.arab}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed italic border-t border-slate-100 dark:border-slate-800 pt-4">
            &ldquo;{doa.arti}&rdquo;
          </p>
        </div>

        <div className="p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0">
          <button
            type="button"
            onClick={() => {
              onToggleMemorized(doa.id);
              onClose();
            }}
            className={`w-full py-3.5 rounded-2xl font-bold text-sm transition-colors ${
              isMemorized
                ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60 hover:bg-red-100'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {isMemorized ? 'Batalkan Hafalan' : 'Tandai Sudah Hafal'}
          </button>
        </div>
      </div>
    </div>
  );
}
