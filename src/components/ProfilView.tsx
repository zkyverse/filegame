import React, { useRef } from 'react';
import {
  User,
  Pencil,
  Camera,
  Moon,
  Sun,
  Bell,
  BellOff,
  MapPin,
  Info,
  Coffee,
  Trash2,
} from 'lucide-react';
import type { CityLocation } from '../types';
import { findProvinceForLocation, LOCATION_DATABASE } from '../data/locations';
import {
  calculateDistanceToKaabaKm,
  formatDistanceKm,
  getStreakMeta,
  getStreakStyle,
  isSafeUrl,
} from '../utils/islamicMath';
import type { StreakState } from '../utils/islamicMath';
import { DAILY_PRAYERS } from '../data/prayers';

interface ProfilViewProps {
  userName: string;
  profilePic: string | null;
  streak: StreakState;
  totalSurahHafal: number;
  totalDoaHafal: number;
  isDarkMode: boolean;
  isNotifEnabled: boolean;
  location: CityLocation;
  onEditName: () => void;
  onUploadPhoto: (file: File) => void;
  onRecoverStreak: () => void;
  onToggleDarkMode: () => void;
  onToggleNotif: () => void;
  onChangeLocation: (loc: CityLocation) => void;
  onOpenInfo: () => void;
  onOpenDonation: () => void;
  onRequestResetAll: () => void;
}

export function ProfilView({
  userName,
  profilePic,
  streak,
  totalSurahHafal,
  totalDoaHafal,
  isDarkMode,
  isNotifEnabled,
  location,
  onEditName,
  onUploadPhoto,
  onRecoverStreak,
  onToggleDarkMode,
  onToggleNotif,
  onChangeLocation,
  onOpenInfo,
  onOpenDonation,
  onRequestResetAll,
}: ProfilViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentProvince = findProvinceForLocation(location);
  const cities = LOCATION_DATABASE[currentProvince] || [];
  const meta = getStreakMeta(streak.currentStreak);
  const streakPct = Math.min(100, Math.round((streak.currentStreak / meta.next) * 100));
  const safeAvatar = profilePic && isSafeUrl(profilePic, true) ? profilePic : null;
  const distanceLabel = formatDistanceKm(calculateDistanceToKaabaKm(location.lat, location.lng));

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadPhoto(file);
    }
    e.target.value = '';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left column: Identity + Streak */}
      <div className="lg:col-span-5 space-y-4">
        <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 text-center relative">
          <button
            type="button"
            onClick={onEditName}
            aria-label="Ubah nama profil"
            className="absolute top-4 right-4 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Ubah foto profil"
            className="relative w-24 h-24 rounded-full bg-slate-100 dark:bg-slate-800 mx-auto mb-4 overflow-hidden border-4 border-white dark:border-slate-800 shadow-md group focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400/50"
          >
            {safeAvatar ? (
              <img
                src={safeAvatar}
                alt={`Foto profil ${userName}`}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-400 dark:text-slate-500">
                <User className="w-10 h-10" />
              </div>
            )}
            <span className="absolute inset-x-0 bottom-0 py-1 bg-black/60 text-white text-[10px] font-semibold flex items-center justify-center gap-1">
              <Camera className="w-3 h-3" />
              Ubah
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />

          <h1 data-testid="profile-username" className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {userName}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Hafiz Qur&apos;an</p>

          <div className="grid grid-cols-2 gap-3 mt-6 text-left">
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900/60 rounded-2xl p-4">
              <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">Hafalan Surah</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-900 dark:text-emerald-100 mt-1">
                {totalSurahHafal}
              </p>
            </div>
            <div className="bg-sky-50 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-900/60 rounded-2xl p-4">
              <p className="text-xs text-sky-700 dark:text-sky-300 font-medium">Hafalan Doa</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-sky-900 dark:text-sky-100 mt-1">
                {totalDoaHafal}
                <span className="text-xs font-sans font-medium text-sky-700/80 dark:text-sky-300/80 ml-1">
                  / {DAILY_PRAYERS.length}
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* Streak Hero Card */}
        <section className={`bg-gradient-to-br ${getStreakStyle(streak.currentStreak)} rounded-3xl p-5 shadow-sm`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-black/15 flex items-center justify-center shrink-0">
                <svg className="w-9 h-9 streak-flame-wrap" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                  <path
                    d="M18.6 3.2C18.6 3.2 26.5 9.6 26.5 18.2C26.5 24.4 22.7 30 18 31.8C13.3 30 9.5 24.4 9.5 18.2C9.5 14.3 11.4 11.1 13.4 8.9C13.6 11.2 14.8 12.6 15.8 12.6C14.7 8.4 18.6 3.2 18.6 3.2Z"
                    fill={meta.flameOuter}
                  />
                  <path
                    className="streak-flame-core"
                    d="M18.2 11.4C18.2 11.4 22.8 15.6 22.8 20.6C22.8 24.7 20.7 28.4 18 29.8C15.3 28.4 13.2 24.7 13.2 20.6C13.2 17.8 14.8 15.4 16.2 14.1C16.3 15.6 17.1 16.4 17.7 16.4C17.1 14 18.2 11.4 18.2 11.4Z"
                    fill={meta.flameMid}
                  />
                  <path
                    d="M18 19.2C18 19.2 20.2 21.4 20.2 24.1C20.2 26.3 19.2 28.1 18 28.9C16.8 28.1 15.8 26.3 15.8 24.1C15.8 22.2 16.9 20.4 18 19.2Z"
                    fill={meta.flameInner}
                  />
                </svg>
              </div>
              <div>
                <p className="text-xs font-semibold opacity-95">{meta.label}</p>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold font-mono tabular-nums leading-none">
                    {streak.currentStreak}
                  </span>
                  <span className="text-xs font-medium opacity-95">hari berturut-turut</span>
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] opacity-85">Target</p>
              <p className="text-sm font-bold font-mono tabular-nums">{meta.next} Hr</p>
            </div>
          </div>

          <div className="mt-4">
            <div className="h-2 bg-black/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-white rounded-full transition-all duration-500"
                style={{ width: `${streakPct}%` }}
              />
            </div>
            <p className="text-[11px] opacity-90 mt-1.5 tabular-nums">
              {streakPct}% menuju level berikutnya
            </p>
          </div>
        </section>

        {streak.recoverableStreak > 0 && (
          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-amber-900 dark:text-amber-200">Streak Terputus</p>
              <p className="text-xs text-amber-800/85 dark:text-amber-300/85 tabular-nums">
                Pulihkan {streak.recoverableStreak} hari yang tertunda?
              </p>
            </div>
            <button
              type="button"
              onClick={onRecoverStreak}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 tabular-nums transition-colors"
            >
              Pulihkan ({streak.recoveryQuota}/3)
            </button>
          </div>
        )}
      </div>

      {/* Right column: Settings, Location, About & Reset */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 space-y-3">
          <h2 className="font-bold text-slate-900 dark:text-slate-100 text-sm mb-1">Pengaturan</h2>

          <button
            type="button"
            role="switch"
            aria-checked={isDarkMode}
            onClick={onToggleDarkMode}
            className="w-full p-3.5 rounded-2xl flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 transition-colors"
          >
            <div className="flex items-center gap-3">
              {isDarkMode ? (
                <Moon className="w-5 h-5 text-emerald-400" />
              ) : (
                <Sun className="w-5 h-5 text-amber-600" />
              )}
              <span className="font-semibold text-sm text-slate-800 dark:text-slate-100">
                Mode Gelap
              </span>
            </div>
            <span
              className={`w-11 h-6 rounded-full relative transition-colors ${
                isDarkMode ? 'bg-emerald-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all ${
                  isDarkMode ? 'left-6' : 'left-1'
                }`}
              />
            </span>
          </button>

          <div>
            <button
              type="button"
              role="switch"
              aria-checked={isNotifEnabled}
              onClick={onToggleNotif}
              className="w-full p-3.5 rounded-2xl flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 transition-colors"
            >
              <div className="flex items-center gap-3">
                {isNotifEnabled ? (
                  <Bell className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <BellOff className="w-5 h-5 text-slate-500" />
                )}
                <span className="font-semibold text-sm text-slate-800 dark:text-slate-100">
                  Notifikasi Sholat
                </span>
              </div>
              <span
                className={`w-11 h-6 rounded-full relative transition-colors ${
                  isNotifEnabled ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all ${
                    isNotifEnabled ? 'left-6' : 'left-1'
                  }`}
                />
              </span>
            </button>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 px-1">
              Notifikasi hanya muncul saat aplikasi terbuka di browser.
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                Lokasi Jadwal Sholat &amp; Kiblat
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {distanceLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="province-selector" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Provinsi
              </label>
              <select
                id="province-selector"
                value={currentProvince}
                onChange={(e) => {
                  const first = LOCATION_DATABASE[e.target.value]?.[0];
                  if (first) onChangeLocation(first);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                {Object.keys(LOCATION_DATABASE).map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="city-selector" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Kota / Kabupaten
              </label>
              <select
                id="city-selector"
                value={location.name}
                onChange={(e) => {
                  const city = cities.find((c) => c.name === e.target.value);
                  if (city) onChangeLocation(city);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-sm font-semibold text-emerald-800 dark:text-emerald-200 focus:outline-none focus:border-emerald-500"
              >
                {cities.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 dark:text-slate-100 text-sm">Tentang Aplikasi</h2>
            <button
              type="button"
              onClick={onOpenInfo}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
            >
              <Info className="w-3.5 h-3.5" />
              Detail &amp; Disclaimer
            </button>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <strong>TargetQur&apos;an</strong> dikembangkan oleh <strong>Pandu Rizky Prasistyo</strong> (Partner: Fitranda Maulana) dengan fitur lengkap tracker hafalan 30 Juz &amp; 78 doa, pembaca Al-Qur&apos;an Mode Terjemahan &amp; Mushaf Arab per Juz, 15 qari, tajwid warna, hadits 9 Imam, 99 Asmaul Husna, jadwal sholat &amp; bulanan, kalender Hijriyah, tasbih digital, dan kompas kiblat Haversine dinamis.
          </p>
          <div className="flex gap-2">
            <a
              href="https://instagram.com/pandurizkyprasistyo"
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-xl font-semibold text-xs text-center transition-colors"
            >
              Instagram
            </a>
            <a
              href="mailto:pcraft467@gmail.com"
              className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-xl font-semibold text-xs text-center transition-colors"
            >
              Email
            </a>
          </div>
          <button
            type="button"
            onClick={onOpenDonation}
            className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
          >
            <Coffee className="w-4 h-4" />
            Traktir Developer Kopi
          </button>
        </div>

        <button
          type="button"
          onClick={onRequestResetAll}
          className="w-full p-4 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/35 hover:bg-red-100 dark:hover:bg-red-950/55 text-red-700 dark:text-red-300 font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          Hapus Semua Data Hafalan (Streak Aman)
        </button>

        <div className="text-center pt-2 space-y-0.5">
          <p className="text-xs text-slate-400 dark:text-slate-500">
            © 2026 Pandu Rizky Prasistyo · Partner: Fitranda Maulana
          </p>
          <p className="text-[11px] font-bold tracking-widest uppercase text-emerald-700/85 dark:text-emerald-400/85">
            Zkyverse Studio
          </p>
        </div>
      </div>
    </div>
  );
}
