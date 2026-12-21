import { useEffect, useState } from 'react';
import { Search, ArrowLeft, BookOpen, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import type { BacaTab, HadithBook, HadithRecord, LastReadState, QuranReadMode, Surah } from '../types';
import { ALL_SURAHS, getJuzForSurahVerse, JUZ_MAP, JUZ_START_MAP } from '../data/quran';
import { ASMAUL_HUSNA, DAILY_HADITH_FALLBACK, HADITH_BOOKS } from '../data/knowledge';
import { fetchHadithRecord, splitHadithSanadMatan } from '../utils/hadithApi';
import { safeGetStorage, safeParseJson, safeSetStorage } from '../utils/storage';

interface BacaViewProps {
  bacaTab: BacaTab;
  onChangeTab: (tab: BacaTab) => void;
  lastRead: LastReadState | null;
  onContinueReading: () => void;
  onOpenSurah: (surah: Surah, targetVerse?: number | null, initialMode?: QuranReadMode) => void;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

interface DailyHadithState {
  bookName: string;
  number: number;
  text: string;
}

export function BacaView({
  bacaTab,
  onChangeTab,
  lastRead,
  onContinueReading,
  onOpenSurah,
  onNotify,
}: BacaViewProps) {
  const [surahQuery, setSurahQuery] = useState('');
  const [quranBrowseMode, setQuranBrowseMode] = useState<'surah' | 'juz'>('surah');
  const [asmaulQuery, setAsmaulQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState<HadithBook | null>(null);
  const [hadithNumInput, setHadithNumInput] = useState('');
  const [hadithLoading, setHadithLoading] = useState(false);
  const [hadithError, setHadithError] = useState('');
  const [hadithResult, setHadithResult] = useState<HadithRecord | null>(null);
  const [topicKeyword, setTopicKeyword] = useState('');
  const [topicBook, setTopicBook] = useState('');
  const [dailyHadith, setDailyHadith] = useState<DailyHadithState | null>(null);

  useEffect(() => {
    if (bacaTab !== 'hadits' || selectedBook) return;
    const now = Date.now();
    const twelveHours = 12 * 60 * 60 * 1000;
    const saved = safeParseJson<DailyHadithState | null>(safeGetStorage('daily_hadith_data'), null);
    const savedTs = Number(safeGetStorage('daily_hadith_timestamp') || '0');
    if (saved?.text && savedTs && now - savedTs < twelveHours) {
      setDailyHadith(saved);
      return;
    }

    let cancelled = false;
    const reliable = HADITH_BOOKS.filter((b) => b.fawazId);
    const book = reliable[Math.floor(Math.random() * reliable.length)];
    const num = Math.floor(Math.random() * 250) + 1;
    fetchHadithRecord(book, num)
      .then((h) => {
        if (cancelled) return;
        const data: DailyHadithState = { bookName: book.name, number: h.number, text: h.id };
        safeSetStorage('daily_hadith_data', JSON.stringify(data));
        safeSetStorage('daily_hadith_timestamp', String(now));
        setDailyHadith(data);
      })
      .catch(() => {
        if (!cancelled) {
          setDailyHadith(
            DAILY_HADITH_FALLBACK[Math.floor(Math.random() * DAILY_HADITH_FALLBACK.length)]
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bacaTab, selectedBook]);

  const handleLoadHadith = async (numOverride?: number) => {
    if (!selectedBook) return;
    const num = numOverride ?? parseInt(hadithNumInput, 10);
    if (!num || num < 1 || num > selectedBook.count) {
      onNotify(`Masukkan nomor hadits valid (1 - ${selectedBook.count}).`, 'error');
      return;
    }
    setHadithNumInput(String(num));
    setHadithLoading(true);
    setHadithError('');
    setHadithResult(null);
    try {
      const h = await fetchHadithRecord(selectedBook, num, true);
      setHadithResult(h);
    } catch {
      setHadithError(`Hadits #${num} tidak ditemukan di ${selectedBook.name}.`);
    } finally {
      setHadithLoading(false);
    }
  };

  const handleTopicSearch = () => {
    const kw = topicKeyword.trim();
    if (!kw) {
      onNotify('Masukkan kata kunci terlebih dahulu (misal: Puasa).', 'error');
      return;
    }
    let query = `site:hadits.id "${kw}"`;
    if (topicBook) query += ` "${topicBook}"`;
    const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.click();
  };

  const filteredSurahs = ALL_SURAHS.filter((s) =>
    `${s.name} ${s.meaning}`.toLowerCase().includes(surahQuery.trim().toLowerCase())
  );

  const filteredAsmaul = ASMAUL_HUSNA.filter((item) =>
    `${item.l} ${item.id} ${item.en}`.toLowerCase().includes(asmaulQuery.trim().toLowerCase())
  );

  const getHadithStatus = (book: HadithBook, h: HadithRecord) => {
    if (book.id === 'bukhari' || book.id === 'muslim') {
      return {
        label: "Shahih (Kitab Shahih)",
        classes: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800',
        note: 'Hadits dari kitab Shahih Bukhari / Muslim diakui kesahihannya oleh para ulama.',
      };
    }
    if (h.grades.length > 0) {
      const gradeText = h.grades.map((g) => `${g.grade}${g.name ? ` (${g.name})` : ''}`).join(' · ');
      const lower = gradeText.toLowerCase();
      if (lower.includes('sahih') && !lower.includes('daif')) {
        return {
          label: `Shahih — ${gradeText}`,
          classes: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800',
          note: 'Derajat otomatis dicocokkan dengan matan Arab dari tahqiq ulama hadits.',
        };
      }
      if (lower.includes('hasan') && !lower.includes('daif')) {
        return {
          label: `Hasan — ${gradeText}`,
          classes: 'bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200 border-sky-200 dark:border-sky-800',
          note: 'Derajat otomatis dicocokkan dengan matan Arab dari tahqiq ulama hadits.',
        };
      }
      if (lower.includes('daif') || lower.includes('dhaif') || lower.includes('mawdu')) {
        return {
          label: `Dhaif — ${gradeText}`,
          classes: 'bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800',
          note: 'Derajat otomatis dicocokkan dengan matan Arab dari tahqiq ulama hadits.',
        };
      }
      return {
        label: gradeText,
        classes: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800',
        note: 'Periksa kembali derajat hadits dari referensi terpercaya.',
      };
    }
    if (book.id === 'malik') {
      return {
        label: "Muwatha' (Mayoritas Shahih)",
        classes: 'bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200 border-sky-200 dark:border-sky-800',
        note: 'Kitab pilihan Imam Malik, mayoritas shahih namun sebagian mursal.',
      };
    }
    return {
      label: 'Cek Derajat Manual (Shahih / Hasan / Dhaif)',
      classes: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800',
      note: 'Data tahqiq otomatis tidak tersedia untuk nomor ini.',
    };
  };

  return (
    <div className="space-y-6">
      <section className="bg-emerald-600 dark:bg-emerald-800 bg-pattern-islamic rounded-3xl p-5 sm:p-7 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-emerald-100 font-medium">Pustaka Digital</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">Khazanah Islam</h1>
          </div>

          <div className="flex p-1 bg-black/20 rounded-xl w-fit">
            {[
              { id: 'quran' as const, label: "Al-Qur'an" },
              { id: 'hadits' as const, label: 'Hadits' },
              { id: 'asmaul' as const, label: 'Asmaul Husna' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onChangeTab(tab.id);
                  if (tab.id !== 'hadits') setSelectedBook(null);
                }}
                className={`px-3.5 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  bacaTab === tab.id
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-emerald-100 hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {bacaTab === 'quran' && (
        <div className="space-y-4">
          {lastRead && (
            <button
              type="button"
              onClick={onContinueReading}
              className="w-full text-left bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 rounded-2xl p-4 flex items-center justify-between gap-4 hover:border-emerald-400 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    Lanjutkan Membaca · {lastRead.mode === 'mushaf' ? 'Mushaf Arab' : 'Terjemahan'}
                  </p>
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate tabular-nums">
                    {lastRead.name} · Juz {lastRead.juz ?? getJuzForSurahVerse(lastRead.id, lastRead.verse)} · Ayat {lastRead.verse}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
            </button>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              className="flex p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl w-fit"
              role="tablist"
              aria-label="Cara jelajah Al-Qur'an"
            >
              <button
                type="button"
                role="tab"
                aria-selected={quranBrowseMode === 'surah'}
                onClick={() => setQuranBrowseMode('surah')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  quranBrowseMode === 'surah'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Berdasarkan Surah
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={quranBrowseMode === 'juz'}
                onClick={() => setQuranBrowseMode('juz')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  quranBrowseMode === 'juz'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Berdasarkan Juz (1–30)
              </button>
            </div>

            {quranBrowseMode === 'surah' && (
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <label htmlFor="search-surah" className="sr-only">
                  Cari surah
                </label>
                <input
                  id="search-surah"
                  type="text"
                  value={surahQuery}
                  onChange={(e) => setSurahQuery(e.target.value)}
                  placeholder="Cari surat atau arti..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            )}
          </div>

          {quranBrowseMode === 'surah' ? (
            filteredSurahs.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
                Surah tidak ditemukan.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredSurahs.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onOpenSurah(s, null)}
                    className="text-left flex items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-700 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold font-mono tabular-nums flex items-center justify-center shrink-0">
                        {s.id}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                          {s.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                          {s.meaning} · {s.type} · {s.verses} Ayat
                        </p>
                      </div>
                    </div>
                    <span className="arabic text-xl text-slate-700 dark:text-slate-200 shrink-0">
                      {s.arabic}
                    </span>
                  </button>
                ))}
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {JUZ_START_MAP.map((entry) => {
                const startSurah = ALL_SURAHS.find((s) => s.id === entry.surahId);
                if (!startSurah) return null;
                const surahCount = (JUZ_MAP[entry.juz] || []).length;
                return (
                  <div
                    key={entry.juz}
                    className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-sm font-bold font-mono tabular-nums flex items-center justify-center shrink-0">
                          {entry.juz}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-slate-900 dark:text-slate-100">
                            Juz {entry.juz}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                            Mulai: {startSurah.name} Ayat {entry.verse}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                        {surahCount} surah
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenSurah(startSurah, entry.verse, 'mushaf')}
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                      >
                        Baca Mushaf
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSurah(startSurah, entry.verse, 'terjemahan')}
                        className="flex-1 py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors"
                      >
                        Terjemahan
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {bacaTab === 'hadits' && !selectedBook && (
        <div className="space-y-6">
          <div className="bg-slate-900 dark:bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 text-white">
            <h2 className="font-bold text-lg mb-1">Cari Topik Hadits</h2>
            <p className="text-xs text-slate-400 mb-4">
              Cari dalil tentang puasa, sholat, sabar, dan lainnya via Hadits.id.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <label htmlFor="topic-search-input" className="sr-only">
                Kata kunci topik hadits
              </label>
              <input
                id="topic-search-input"
                type="text"
                value={topicKeyword}
                onChange={(e) => setTopicKeyword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleTopicSearch()}
                placeholder="Kata kunci (misal: Puasa)..."
                className="sm:col-span-6 bg-white/10 border border-white/20 text-white placeholder:text-slate-400 text-sm px-4 py-2.5 rounded-xl focus:outline-none focus:border-emerald-400"
              />
              <label htmlFor="topic-book-select" className="sr-only">
                Pilih kitab
              </label>
              <select
                id="topic-book-select"
                value={topicBook}
                onChange={(e) => setTopicBook(e.target.value)}
                className="sm:col-span-4 bg-white/10 border border-white/20 text-white text-xs px-3 py-2.5 rounded-xl focus:outline-none cursor-pointer"
              >
                <option value="" className="text-slate-900 bg-white">
                  Semua Kitab
                </option>
                {HADITH_BOOKS.map((b) => (
                  <option key={b.id} value={b.name} className="text-slate-900 bg-white">
                    {b.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleTopicSearch}
                className="sm:col-span-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs px-4 py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
              >
                <Search className="w-4 h-4" />
                Cari
              </button>
            </div>
          </div>

          <div>
            <h2 className="font-bold text-slate-900 dark:text-slate-100 mb-3">Koleksi 9 Imam</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {HADITH_BOOKS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSelectedBook(b);
                    setHadithNumInput('');
                    setHadithResult(null);
                    setHadithError('');
                  }}
                  className="text-left bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-700 transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mb-3">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <p className="font-bold text-sm text-slate-900 dark:text-slate-100">{b.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {b.count.toLocaleString('id-ID')} Hadits
                  </p>
                </button>
              ))}
            </div>
          </div>

          {dailyHadith && (
            <div className="bg-emerald-700 dark:bg-emerald-900 rounded-3xl p-6 text-white">
              <p className="text-xs text-emerald-200 font-medium mb-2">
                Hadits Harian · Update tiap 12 jam
              </p>
              <p className="text-sm sm:text-base font-medium italic leading-relaxed mb-3">
                {dailyHadith.text}
              </p>
              <p className="text-xs font-bold text-emerald-200 tabular-nums">
                HR. {dailyHadith.bookName.replace('Sahih ', '').replace('Sunan ', '')} No. {dailyHadith.number}
              </p>
            </div>
          )}
        </div>
      )}

      {bacaTab === 'hadits' && selectedBook && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedBook(null)}
              aria-label="Kembali ke daftar kitab hadits"
              className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-400"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="font-bold text-slate-900 dark:text-slate-100 text-lg">
                {selectedBook.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Total: {selectedBook.count.toLocaleString('id-ID')} Hadits
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <label
              htmlFor="hadith-number-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
            >
              Cari Nomor Hadits (1 - {selectedBook.count})
            </label>
            <div className="flex gap-2">
              <input
                id="hadith-number-input"
                type="number"
                min={1}
                max={selectedBook.count}
                value={hadithNumInput}
                onChange={(e) => setHadithNumInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLoadHadith()}
                placeholder="Contoh: 256"
                className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => handleLoadHadith()}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors"
              >
                Buka
              </button>
            </div>
          </div>

          {hadithLoading && (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              Memuat hadits...
            </div>
          )}

          {hadithError && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center">
              <p className="text-sm font-semibold text-red-600 dark:text-red-400 mb-3">
                {hadithError}
              </p>
              <button
                type="button"
                onClick={() => handleLoadHadith()}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {hadithResult && (() => {
            const status = getHadithStatus(selectedBook, hadithResult);
            const { sanad, matan } = splitHadithSanadMatan(hadithResult.id);
            const qDerajat = `Derajat status hadits ${selectedBook.name} nomor ${hadithResult.number} shahih atau dhaif`;
            const qBab = `Bab judul hadits ${selectedBook.name} nomor ${hadithResult.number}`;
            const qWeb = `site:hadits.id hadits ${selectedBook.name} nomor ${hadithResult.number}`;

            return (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5">
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-slate-100 text-lg">
                      {selectedBook.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {hadithResult.sourceLabel}
                    </p>
                    {hadithResult.section && (
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-1">
                        Bab: {hadithResult.section}
                      </p>
                    )}
                  </div>
                  <span className="font-mono tabular-nums font-bold text-sm text-emerald-700 dark:text-emerald-400 shrink-0">
                    #{hadithResult.number}
                  </span>
                </div>

                <div className={`p-3 rounded-2xl border text-center ${status.classes}`}>
                  <p className="text-xs font-bold">{status.label}</p>
                  <p className="text-[11px] opacity-85 mt-0.5">{status.note}</p>
                </div>

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    disabled={hadithResult.number <= 1}
                    onClick={() => handleLoadHadith(hadithResult.number - 1)}
                    className="flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 disabled:opacity-35"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={hadithResult.number >= selectedBook.count}
                    onClick={() => handleLoadHadith(hadithResult.number + 1)}
                    className="flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 disabled:opacity-35"
                  >
                    Selanjutnya
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {hadithResult.arab ? (
                  <p
                    dir="rtl"
                    className="arabic text-2xl leading-[2.2] text-slate-900 dark:text-slate-100 text-right font-medium"
                  >
                    {hadithResult.arab}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 italic text-right">
                    (Teks Arab tidak tersedia untuk nomor ini)
                  </p>
                )}

                <p className="text-sm leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-4">
                  {sanad && (
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold italic">
                      {sanad}{' '}
                    </span>
                  )}
                  <span className="text-slate-700 dark:text-slate-300">{matan}</span>
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(qBab)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold text-center"
                  >
                    Cek Bab
                  </a>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(qDerajat)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-center"
                  >
                    Cek Derajat
                  </a>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(qWeb)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    Hadits.id
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {bacaTab === 'asmaul' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="search-asmaul" className="sr-only">
              Cari Asmaul Husna
            </label>
            <input
              id="search-asmaul"
              type="text"
              value={asmaulQuery}
              onChange={(e) => setAsmaulQuery(e.target.value)}
              placeholder="Cari nama atau arti (contoh: Rahman)..."
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredAsmaul.map((item) => (
              <div
                key={item.i}
                className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center flex flex-col justify-between"
              >
                <p className="text-[11px] font-mono tabular-nums text-slate-400 text-left">#{item.i}</p>
                <p className="arabic text-3xl text-slate-900 dark:text-slate-100 my-2 font-medium">
                  {item.a}
                </p>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.l}</p>
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {item.id}
                  </p>
                  <p className="text-[11px] text-slate-400 italic mt-0.5">{item.en}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
