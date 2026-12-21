import { useCallback, useEffect, useState } from 'react';
import { BarChart3, BookOpen, Clock, Bookmark, User } from 'lucide-react';
import type {
  BacaTab,
  CityLocation,
  ConfirmDialogState,
  LastReadState,
  MainTab,
  PrayerItem,
  QuranReadMode,
  Surah,
  TasbihState,
  ToastMessage,
  TrackerTab,
} from './types';
import { ALL_SURAHS, DEFAULT_QARI, getJuzForSurahVerse } from './data/quran';
import { DEFAULT_LOCATION } from './data/locations';
import { computeNextStreakState, isSafeUrl, type StreakState } from './utils/islamicMath';
import {
  compressImageToDataUrl,
  safeGetStorage,
  safeParseJson,
  safeRemoveStorage,
  safeSetStorage,
} from './utils/storage';
import { ToastContainer } from './components/ToastContainer';
import { ConfirmDialog, NameEditDialog } from './components/Dialogs';
import { DonationModal, InfoModal, TajwidLegendModal } from './components/InfoAndDonationModals';
import { TasbihModal } from './components/TasbihModal';
import { KiblatModal } from './components/KiblatModal';
import { CalendarModal } from './components/CalendarModal';
import { MonthlyScheduleModal } from './components/MonthlyScheduleModal';
import { DoaReaderModal, QuranReaderModal } from './components/ReaderModals';
import { TrackerView } from './components/TrackerView';
import { BacaView } from './components/BacaView';
import { SholatView } from './components/SholatView';
import { FavoritView } from './components/FavoritView';
import { ProfilView } from './components/ProfilView';

const NAV_ITEMS: Array<{ id: MainTab; label: string; Icon: typeof BarChart3 }> = [
  { id: 'tracker', label: 'Tracker', Icon: BarChart3 },
  { id: 'baca', label: 'Baca', Icon: BookOpen },
  { id: 'sholat', label: 'Sholat', Icon: Clock },
  { id: 'favorit', label: 'Bookmark', Icon: Bookmark },
  { id: 'profil', label: 'Profil', Icon: User },
];

function loadInitialLocation(): CityLocation {
  const parsed = safeParseJson<Partial<CityLocation> | null>(safeGetStorage('user_location'), null);
  if (parsed && typeof parsed.name === 'string' && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
    return {
      name: parsed.name,
      lat: parsed.lat,
      lng: parsed.lng,
      zone: typeof parsed.zone === 'string' ? parsed.zone : 'Asia/Jakarta',
    };
  }
  return DEFAULT_LOCATION;
}

function loadInitialStreak(): StreakState {
  const rawQuota = parseInt(safeGetStorage('quran_recovery_quota') || '', 10);
  const base: StreakState = {
    currentStreak: parseInt(safeGetStorage('quran_streak_count') || '0', 10) || 0,
    lastActiveDate: safeGetStorage('quran_last_active_date') || '',
    recoverableStreak: parseInt(safeGetStorage('quran_recoverable_streak') || '0', 10) || 0,
    recoveryMonth: safeGetStorage('quran_recovery_month') || '',
    recoveryQuota: Number.isNaN(rawQuota) ? 3 : rawQuota,
  };
  return computeNextStreakState(base, new Date());
}

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('tracker');
  const [trackerTab, setTrackerTab] = useState<TrackerTab>('quran');
  const [bacaTab, setBacaTab] = useState<BacaTab>('quran');
  const [currentJuz, setCurrentJuz] = useState<number>(30);

  const [completed, setCompleted] = useState<Record<number, number[]>>(() =>
    safeParseJson(safeGetStorage('quran_tracker_full_1_30'), {})
  );
  const [completedDoa, setCompletedDoa] = useState<number[]>(() =>
    safeParseJson(safeGetStorage('doa_tracker'), [])
  );
  const [bookmarks, setBookmarks] = useState<number[]>(() =>
    safeParseJson(safeGetStorage('quran_bookmarks_surah'), [])
  );
  const [lastRead, setLastRead] = useState<LastReadState | null>(() =>
    safeParseJson(safeGetStorage('quran_last_read'), null)
  );
  const [userName, setUserName] = useState<string>(
    () => safeGetStorage('juz_username') || 'Hamba Allah'
  );
  const [profilePic, setProfilePic] = useState<string | null>(() => {
    const raw = safeGetStorage('profile_pic');
    return raw && isSafeUrl(raw, true) ? raw : null;
  });
  const [location, setLocation] = useState<CityLocation>(loadInitialLocation);
  const [streak, setStreak] = useState<StreakState>(loadInitialStreak);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(
    () => safeGetStorage('isDarkMode') === 'true'
  );
  const [isNotifEnabled, setIsNotifEnabled] = useState<boolean>(
    () => safeGetStorage('sholat_notif') === 'true'
  );
  const [selectedQari, setSelectedQari] = useState<string>(
    () => safeGetStorage('selectedQari') || DEFAULT_QARI
  );
  const [arabFontSize, setArabFontSize] = useState<number>(() =>
    Math.min(44, Math.max(22, parseInt(safeGetStorage('quran_arab_font_size') || '30', 10) || 30))
  );
  const [readMode, setReadMode] = useState<QuranReadMode>(() =>
    safeGetStorage('quran_read_mode') === 'mushaf' ? 'mushaf' : 'terjemahan'
  );
  const [tasbihState, setTasbihState] = useState<TasbihState>(() => {
    const s = safeParseJson<Partial<TasbihState>>(safeGetStorage('tasbih_state'), {});
    return {
      preset: s.preset || 'subhanallah',
      target: s.target === 99 || s.target === 0 ? s.target : 33,
      count: Number(s.count) || 0,
      total: Number(s.total) || 0,
    };
  });

  // Modals (single clean source of truth — zero duplicates!)
  const [openSurah, setOpenSurah] = useState<{ surah: Surah; isTracker: boolean; targetVerse: number | null } | null>(null);
  const [openDoa, setOpenDoa] = useState<PrayerItem | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [showDonation, setShowDonation] = useState(false);
  const [showTajwidLegend, setShowTajwidLegend] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showMonthly, setShowMonthly] = useState(false);
  const [showTasbih, setShowTasbih] = useState(false);
  const [showKiblat, setShowKiblat] = useState(false);
  const [showNameDialog, setShowNameDialog] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    safeSetStorage('isDarkMode', String(isDarkMode));
  }, [isDarkMode]);

  // Persist streak updates
  useEffect(() => {
    safeSetStorage('quran_streak_count', String(streak.currentStreak));
    safeSetStorage('quran_last_active_date', streak.lastActiveDate);
    safeSetStorage('quran_recovery_month', streak.recoveryMonth);
    safeSetStorage('quran_recovery_quota', String(streak.recoveryQuota));
    if (streak.recoverableStreak > 0) {
      safeSetStorage('quran_recoverable_streak', String(streak.recoverableStreak));
    } else {
      safeRemoveStorage('quran_recoverable_streak');
    }
  }, [streak]);

  const handleTabChange = (tab: MainTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleToggleMemorizedSurah = (surahId: number) => {
    setCompleted((prev) => {
      const curr = prev[currentJuz] || [];
      const nextList = curr.includes(surahId) ? curr.filter((id) => id !== surahId) : [...curr, surahId];
      const next = { ...prev, [currentJuz]: nextList };
      safeSetStorage('quran_tracker_full_1_30', JSON.stringify(next));
      return next;
    });
  };

  const handleToggleDoa = (doaId: number) => {
    setCompletedDoa((prev) => {
      const next = prev.includes(doaId) ? prev.filter((id) => id !== doaId) : [...prev, doaId];
      safeSetStorage('doa_tracker', JSON.stringify(next));
      return next;
    });
  };

  const handleToggleBookmark = (surahId: number) => {
    setBookmarks((prev) => {
      const next = prev.includes(surahId) ? prev.filter((id) => id !== surahId) : [...prev, surahId];
      safeSetStorage('quran_bookmarks_surah', JSON.stringify(next));
      return next;
    });
  };

  const handleChangeReadMode = (mode: QuranReadMode) => {
    setReadMode(mode);
    safeSetStorage('quran_read_mode', mode);
  };

  const handleToggleLastRead = (
    surahId: number,
    surahName: string,
    verseNum: number,
    juzNum?: number,
    mode?: QuranReadMode
  ) => {
    if (lastRead && lastRead.id === surahId && lastRead.verse === verseNum) {
      setLastRead(null);
      safeRemoveStorage('quran_last_read');
      notify('Tanda terakhir baca dihapus.', 'info');
    } else {
      const resolvedJuz = juzNum ?? getJuzForSurahVerse(surahId, verseNum);
      const resolvedMode = mode ?? readMode;
      const next: LastReadState = {
        id: surahId,
        name: surahName,
        verse: verseNum,
        juz: resolvedJuz,
        mode: resolvedMode,
      };
      setLastRead(next);
      safeSetStorage('quran_last_read', JSON.stringify(next));
      notify(
        `Ditandai: ${surahName} · Juz ${resolvedJuz} · Ayat ${verseNum}`,
        'success'
      );
    }
  };

  const handleContinueReading = () => {
    if (!lastRead) return;
    const surah = ALL_SURAHS.find((s) => s.id === lastRead.id);
    if (surah) {
      if (lastRead.mode === 'mushaf' || lastRead.mode === 'terjemahan') {
        handleChangeReadMode(lastRead.mode);
      }
      setOpenSurah({ surah, isTracker: false, targetVerse: lastRead.verse });
    }
  };

  const handleChangeLocation = (loc: CityLocation) => {
    setLocation(loc);
    safeSetStorage('user_location', JSON.stringify(loc));
    notify(`Lokasi diubah ke ${loc.name}`, 'success');
  };

  const handleUploadPhoto = async (file: File) => {
    try {
      const compressed = await compressImageToDataUrl(file, 256, 0.78);
      const res = safeSetStorage('profile_pic', compressed);
      if (!res.ok) {
        notify(
          res.quotaExceeded
            ? 'Penyimpanan browser penuh. Coba hapus data tidak perlu terlebih dahulu.'
            : 'Gagal menyimpan foto profil.',
          'error'
        );
        return;
      }
      setProfilePic(compressed);
      notify('Foto profil berhasil diperbarui.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memproses foto.', 'error');
    }
  };

  const handleSaveName = (name: string) => {
    setUserName(name);
    safeSetStorage('juz_username', name);
    notify(`Nama profil diperbarui menjadi ${name}.`, 'success');
  };

  const handleRecoverStreak = () => {
    if (streak.recoveryQuota <= 0) {
      notify('Jatah pemulihan api bulan ini sudah habis (maksimal 3x sebulan).', 'error');
      return;
    }
    setConfirmDialog({
      title: 'Pulihkan Streak?',
      message: `Pulihkan ${streak.recoverableStreak} hari Streak yang terputus?\nSisa kuota bulan ini: ${streak.recoveryQuota}x.`,
      confirmLabel: 'Pulihkan',
      onConfirm: () => {
        setStreak((prev) => ({
          ...prev,
          currentStreak: prev.currentStreak + prev.recoverableStreak,
          recoverableStreak: 0,
          recoveryQuota: Math.max(0, prev.recoveryQuota - 1),
        }));
        notify('Alhamdulillah! Streak berhasil dipulihkan.', 'success');
      },
    });
  };

  const handleToggleNotif = () => {
    if (isNotifEnabled) {
      setIsNotifEnabled(false);
      safeSetStorage('sholat_notif', 'false');
      notify('Notifikasi sholat dimatikan.', 'info');
      return;
    }
    if (typeof Notification === 'undefined') {
      notify('Browser ini tidak mendukung notifikasi.', 'error');
      return;
    }
    Notification.requestPermission().then((perm) => {
      if (perm === 'granted') {
        setIsNotifEnabled(true);
        safeSetStorage('sholat_notif', 'true');
        new Notification("TargetQur'an", { body: 'Notifikasi sholat berhasil diaktifkan!' });
        notify('Notifikasi sholat diaktifkan.', 'success');
      } else {
        setIsNotifEnabled(false);
        safeSetStorage('sholat_notif', 'false');
        notify('Izin notifikasi ditolak di pengaturan browser.', 'error');
      }
    });
  };

  const handleRequestResetJuz = (juz: number) => {
    setConfirmDialog({
      title: `Reset Hafalan Juz ${juz}?`,
      message: `Semua tanda hafalan surah di Juz ${juz} akan dihapus.`,
      confirmLabel: 'Hapus',
      destructive: true,
      onConfirm: () => {
        setCompleted((prev) => {
          const next = { ...prev, [juz]: [] };
          safeSetStorage('quran_tracker_full_1_30', JSON.stringify(next));
          return next;
        });
        notify(`Hafalan Juz ${juz} direset.`, 'info');
      },
    });
  };

  const handleRequestResetDoa = () => {
    setConfirmDialog({
      title: 'Reset Hafalan Doa?',
      message: 'Semua progres hafalan doa harian & bacaan sholat akan dihapus.',
      confirmLabel: 'Hapus',
      destructive: true,
      onConfirm: () => {
        setCompletedDoa([]);
        safeSetStorage('doa_tracker', JSON.stringify([]));
        notify('Progres hafalan doa direset.', 'info');
      },
    });
  };

  const handleRequestResetAll = () => {
    setConfirmDialog({
      title: 'Hapus Semua Data Hafalan?',
      message:
        'Aksi ini menghapus data hafalan, doa, bookmark, nama, dan foto profil.\n\nStreak Api Anda akan tetap aman.',
      confirmLabel: 'Hapus Semua',
      destructive: true,
      onConfirm: () => {
        const preservedStreak = { ...streak };
        try {
          localStorage.clear();
        } catch {
          // ignore
        }
        safeSetStorage('quran_streak_count', String(preservedStreak.currentStreak));
        safeSetStorage('quran_last_active_date', preservedStreak.lastActiveDate);
        safeSetStorage('quran_recovery_month', preservedStreak.recoveryMonth);
        safeSetStorage('quran_recovery_quota', String(preservedStreak.recoveryQuota));
        if (preservedStreak.recoverableStreak > 0) {
          safeSetStorage('quran_recoverable_streak', String(preservedStreak.recoverableStreak));
        }

        setCompleted({});
        setCompletedDoa([]);
        setBookmarks([]);
        setLastRead(null);
        setUserName('Hamba Allah');
        setProfilePic(null);
        setLocation(DEFAULT_LOCATION);
        setStreak(preservedStreak);
        notify('Data hafalan dibersihkan. Streak Anda tetap aman.', 'success');
      },
    });
  };

  const totalSurahHafal = Object.values(completed).reduce((sum, arr) => sum + arr.length, 0);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar (3-zone contract on desktop, compact <=56px on mobile) */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 lg:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleTabChange('tracker')}
            className="text-lg sm:text-xl font-extrabold tracking-tight text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0"
          >
            TargetQur&apos;an
          </button>

          <nav aria-label="Navigasi utama" className="hidden lg:flex items-center gap-6">
            {NAV_ITEMS.map(({ id, label }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleTabChange(id)}
                  className={`text-sm font-semibold py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 dark:border-emerald-400'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => handleTabChange('profil')}
            className="flex items-center gap-2.5 shrink-0 rounded-full hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <span className="hidden sm:inline text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-[120px] truncate whitespace-nowrap">
              {userName}
            </span>
            <span className="w-9 h-9 rounded-full overflow-hidden bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
              {profilePic ? (
                <img src={profilePic} alt="" className="w-full h-full object-cover" />
              ) : (
                <User className="w-4 h-4" />
              )}
            </span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pb-12">
        {activeTab === 'tracker' && (
          <TrackerView
            trackerTab={trackerTab}
            onChangeTab={(t) => {
              setTrackerTab(t);
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            currentJuz={currentJuz}
            onChangeJuz={setCurrentJuz}
            completed={completed}
            completedDoa={completedDoa}
            lastRead={lastRead}
            onContinueReading={handleContinueReading}
            onOpenSurah={(surah) => setOpenSurah({ surah, isTracker: true, targetVerse: null })}
            onOpenDoa={(doa) => setOpenDoa(doa)}
            onToggleDoa={handleToggleDoa}
            onRequestResetJuz={handleRequestResetJuz}
            onRequestResetDoa={handleRequestResetDoa}
          />
        )}

        {activeTab === 'baca' && (
          <BacaView
            bacaTab={bacaTab}
            onChangeTab={setBacaTab}
            lastRead={lastRead}
            onContinueReading={handleContinueReading}
            onOpenSurah={(surah, targetVerse = null, initialMode) => {
              if (initialMode) {
                handleChangeReadMode(initialMode);
              }
              setOpenSurah({ surah, isTracker: false, targetVerse });
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'sholat' && (
          <SholatView
            location={location}
            isNotifEnabled={isNotifEnabled}
            onOpenCalendar={() => setShowCalendar(true)}
            onOpenMonthly={() => setShowMonthly(true)}
            onOpenTasbih={() => setShowTasbih(true)}
            onOpenKiblat={() => setShowKiblat(true)}
          />
        )}

        {activeTab === 'favorit' && (
          <FavoritView
            bookmarks={bookmarks}
            onOpenSurah={(surah) => setOpenSurah({ surah, isTracker: false, targetVerse: null })}
            onToggleBookmark={handleToggleBookmark}
          />
        )}

        {activeTab === 'profil' && (
          <ProfilView
            userName={userName}
            profilePic={profilePic}
            streak={streak}
            totalSurahHafal={totalSurahHafal}
            totalDoaHafal={completedDoa.length}
            isDarkMode={isDarkMode}
            isNotifEnabled={isNotifEnabled}
            location={location}
            onEditName={() => setShowNameDialog(true)}
            onUploadPhoto={handleUploadPhoto}
            onRecoverStreak={handleRecoverStreak}
            onToggleDarkMode={() => setIsDarkMode((v) => !v)}
            onToggleNotif={handleToggleNotif}
            onChangeLocation={handleChangeLocation}
            onOpenInfo={() => setShowInfo(true)}
            onOpenDonation={() => setShowDonation(true)}
            onRequestResetAll={handleRequestResetAll}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation (h-16 = 64px, combined with h-14 = 56px header => 120px <= 15% of 844px) */}
      <nav
        aria-label="Navigasi bawah"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
      >
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleTabChange(id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
              <span className="text-[10px] font-semibold whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Dialogs */}
      <QuranReaderModal
        surah={openSurah?.surah ?? null}
        isTracker={openSurah?.isTracker ?? false}
        targetVerse={openSurah?.targetVerse ?? null}
        readMode={readMode}
        onChangeReadMode={handleChangeReadMode}
        onOpenSurahNav={(surah, targetVerse = null) =>
          setOpenSurah({ surah, isTracker: false, targetVerse })
        }
        isMemorized={openSurah ? (completed[currentJuz] || []).includes(openSurah.surah.id) : false}
        isBookmarked={openSurah ? bookmarks.includes(openSurah.surah.id) : false}
        lastRead={lastRead}
        arabFontSize={arabFontSize}
        selectedQari={selectedQari}
        onChangeQari={(q) => {
          setSelectedQari(q);
          safeSetStorage('selectedQari', q);
        }}
        onChangeFontSize={(delta) => {
          setArabFontSize((prev) => {
            const next = Math.min(44, Math.max(22, prev + delta));
            safeSetStorage('quran_arab_font_size', String(next));
            return next;
          });
        }}
        onToggleBookmark={handleToggleBookmark}
        onToggleMemorized={handleToggleMemorizedSurah}
        onToggleLastRead={handleToggleLastRead}
        onOpenLegend={() => setShowTajwidLegend(true)}
        onClose={() => setOpenSurah(null)}
        onNotify={notify}
      />

      <DoaReaderModal
        doa={openDoa}
        isMemorized={openDoa ? completedDoa.includes(openDoa.id) : false}
        onToggleMemorized={handleToggleDoa}
        onClose={() => setOpenDoa(null)}
      />

      <InfoModal
        open={showInfo}
        onClose={() => setShowInfo(false)}
        onOpenDonation={() => setShowDonation(true)}
      />

      <DonationModal
        open={showDonation}
        onClose={() => setShowDonation(false)}
        onNotify={notify}
      />

      <TajwidLegendModal
        open={showTajwidLegend}
        onClose={() => setShowTajwidLegend(false)}
      />

      <CalendarModal
        open={showCalendar}
        onClose={() => setShowCalendar(false)}
        onNotify={notify}
      />

      <MonthlyScheduleModal
        open={showMonthly}
        location={location}
        onClose={() => setShowMonthly(false)}
      />

      <TasbihModal
        open={showTasbih}
        state={tasbihState}
        onUpdate={(next) => {
          setTasbihState(next);
          safeSetStorage('tasbih_state', JSON.stringify(next));
        }}
        onClose={() => setShowTasbih(false)}
      />

      <KiblatModal
        open={showKiblat}
        location={location}
        onClose={() => setShowKiblat(false)}
        onNotify={notify}
      />

      <NameEditDialog
        open={showNameDialog}
        currentName={userName}
        onSave={handleSaveName}
        onClose={() => setShowNameDialog(false)}
      />

      <ConfirmDialog
        dialog={confirmDialog}
        onClose={() => setConfirmDialog(null)}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
