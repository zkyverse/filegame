import { useEffect, useState } from 'react';
import { Calendar, ClipboardList, Compass, CircleDot } from 'lucide-react';
import type { CityLocation } from '../types';
import {
  addMinutesToTimeString,
  calculateDistanceToKaabaKm,
  calculateQiblaBearing,
  formatDistanceKm,
  getDateStringInZone,
} from '../utils/islamicMath';

interface SholatViewProps {
  location: CityLocation;
  isNotifEnabled: boolean;
  onOpenCalendar: () => void;
  onOpenMonthly: () => void;
  onOpenTasbih: () => void;
  onOpenKiblat: () => void;
}

interface PrayerEntry {
  key: string;
  label: string;
  time: string;
  note?: string;
}

const H_MONTHS = [
  "Muharram", "Safar", "Rabiul Awal", "Rabiul Akhir", "Jumadil Awal", "Jumadil Akhir",
  "Rajab", "Sya'ban", "Ramadhan", "Syawal", "Zulqaidah", "Zulhijjah",
];

const PRAYER_NAMES: Record<string, string> = {
  Imsak: 'Imsyak',
  Fajr: 'Subuh',
  Sunrise: 'Duha',
  Dhuhr: 'Dzuhur',
  Asr: 'Ashar',
  Maghrib: 'Maghrib',
  Isha: 'Isya',
};

const PRAYER_KEYS = ['Imsak', 'Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;

export function SholatView({
  location,
  isNotifEnabled,
  onOpenCalendar,
  onOpenMonthly,
  onOpenTasbih,
  onOpenKiblat,
}: SholatViewProps) {
  const [now, setNow] = useState(() => new Date());
  const [entries, setEntries] = useState<PrayerEntry[]>([]);
  const [rawSunrise, setRawSunrise] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryToken, setRetryToken] = useState(0);
  const [lastNotified, setLastNotified] = useState('');

  const distanceKm = calculateDistanceToKaabaKm(location.lat, location.lng);
  const qiblaBearing = calculateQiblaBearing(location.lat, location.lng);

  // Live clock tick
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Fetch daily timings in selected city's local date
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const dateStr = getDateStringInZone(new Date(), location.zone);

    fetch(
      `https://api.aladhan.com/v1/timings/${dateStr}?latitude=${location.lat}&longitude=${location.lng}&method=20`
    )
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<{ code?: number; data?: { timings?: Record<string, string> } }>;
      })
      .then((json) => {
        if (cancelled) return;
        const timings = json.data?.timings;
        if (json.code === 200 && timings) {
          setRawSunrise(timings.Sunrise ? timings.Sunrise.split(' ')[0] : '');
          const list: PrayerEntry[] = PRAYER_KEYS.map((k) => {
            const raw = timings[k] || '--:--';
            // FIXED: Duha is Sunrise + 20 minutes
            const computed =
              k === 'Sunrise'
                ? addMinutesToTimeString(raw, 20)
                : raw.split(/\s+/)[0];
            return {
              key: k,
              label: PRAYER_NAMES[k],
              time: computed,
              note: k === 'Sunrise' ? 'Syuruq + 20 mnt' : undefined,
            };
          });
          setEntries(list);
        } else {
          setError('Gagal memuat jadwal sholat.');
        }
      })
      .catch(() => {
        if (!cancelled) setError('Tidak dapat terhubung ke layanan jadwal sholat.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [location.lat, location.lng, location.zone, retryToken]);

  // Formatted clock & dates in city's timezone
  let timeString = '--:--:--';
  let dateString = '';
  let hijriString = '';
  try {
    timeString = now.toLocaleTimeString('id-ID', { timeZone: location.zone, hour12: false });
    dateString = now.toLocaleDateString('id-ID', {
      timeZone: location.zone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const hijriFmt = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      timeZone: location.zone,
    });
    const parts = hijriFmt.formatToParts(now);
    const hDay = parts.find((p) => p.type === 'day')?.value || '';
    const hMonthIdx = parseInt(parts.find((p) => p.type === 'month')?.value || '1', 10) - 1;
    const hYear = parts.find((p) => p.type === 'year')?.value || '';
    hijriString = `${hDay} ${H_MONTHS[hMonthIdx] || ''} ${hYear} H`;
  } catch {
    timeString = now.toLocaleTimeString();
  }

  // Next prayer & countdown calculation
  let nextName = '...';
  let countdownStr = '--:--:--';
  let activePrayerAlert: { label: string; timeText: string } | null = null;
  if (entries.length > 0) {
    const nowInZoneStr = now.toLocaleString('en-US', { timeZone: location.zone, hour12: false });
    const nowInZone = new Date(nowInZoneStr);
    let target: { label: string; time: Date; timeText: string } | null = null;
    let fajrTime: Date | null = null;

    for (const item of entries) {
      const [h, m] = item.time.split(':').map(Number);
      if (!Number.isFinite(h) || !Number.isFinite(m)) continue;
      const pDate = new Date(nowInZone);
      pDate.setHours(h, m, 0, 0);
      if (item.key === 'Fajr') fajrTime = new Date(pDate);
      if (!target && pDate > nowInZone) {
        target = { label: item.label, time: pDate, timeText: item.time };
      }
    }

    if (!target && fajrTime) {
      const tomorrow = new Date(fajrTime);
      tomorrow.setDate(tomorrow.getDate() + 1);
      target = {
        label: 'Subuh',
        time: tomorrow,
        timeText: entries.find((e) => e.key === 'Fajr')?.time || '--:--',
      };
    }

    if (target) {
      nextName = target.label;
      const diff = target.time.getTime() - nowInZone.getTime();
      if (diff <= 0) {
        activePrayerAlert = { label: target.label, timeText: target.timeText };
        countdownStr = '00:00:00';
      } else {
        const hh = Math.floor(diff / (1000 * 60 * 60));
        const mm = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const ss = Math.floor((diff % (1000 * 60)) / 1000);
        countdownStr = `-${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
      }
    }
  }

  const alertLabel = activePrayerAlert?.label ?? '';
  const alertTimeText = activePrayerAlert?.timeText ?? '';

  useEffect(() => {
    if (!alertLabel || !isNotifEnabled || lastNotified === alertLabel) return;
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(`Waktunya Sholat ${alertLabel}!`, {
        body: `Telah masuk waktu ${alertLabel} (${alertTimeText}) untuk wilayah ${location.name}.`,
      });
      setLastNotified(alertLabel);
    }
  }, [alertLabel, alertTimeText, isNotifEnabled, lastNotified, location.name]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Schedule Card */}
      <section className="lg:col-span-7 bg-emerald-600 dark:bg-emerald-800 bg-pattern-islamic rounded-3xl p-6 sm:p-8 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/15 pb-6 mb-6">
          <div>
            <p className="text-xs text-emerald-100 font-medium">Jadwal Sholat</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">{location.name}</h1>
            {rawSunrise && (
              <p className="text-xs text-emerald-100/90 mt-1 tabular-nums">
                Syuruq {rawSunrise} · Duha {addMinutesToTimeString(rawSunrise, 20)} (+20 mnt)
              </p>
            )}
          </div>
          <div className="bg-black/20 px-4 py-3 rounded-2xl text-left sm:text-right shrink-0">
            <p className="text-xs text-emerald-100">Menuju {nextName}</p>
            <p
              data-testid="sholat-countdown"
              className="text-2xl font-mono font-bold tabular-nums mt-0.5"
            >
              {countdownStr}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-emerald-100">Memuat jadwal sholat...</div>
        ) : error ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-emerald-50 font-medium">{error}</p>
            <button
              type="button"
              onClick={() => setRetryToken((t) => t + 1)}
              className="px-4 py-2 rounded-xl bg-white text-emerald-800 text-xs font-bold hover:bg-emerald-50 transition-colors"
            >
              Muat Ulang
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {entries.map((item, idx) => {
              const isNext = item.label === nextName;
              const spanFull = entries.length % 2 === 1 && idx === entries.length - 1;
              return (
                <div
                  key={item.key}
                  data-prayer-key={item.key}
                  className={`flex items-center justify-between px-4 py-3 rounded-2xl border ${
                    spanFull ? 'sm:col-span-2' : ''
                  } ${
                    isNext
                      ? 'bg-white text-emerald-900 border-white font-bold'
                      : 'bg-white/10 text-white border-white/10'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold">{item.label}</p>
                    {item.note && (
                      <p className={`text-[11px] ${isNext ? 'text-emerald-700' : 'text-emerald-100/80'}`}>
                        {item.note}
                      </p>
                    )}
                  </div>
                  <span className="font-mono font-bold text-lg tabular-nums">{item.time}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Right Column: Clock, Tools & Qibla summary */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 text-center">
          <p className="text-4xl font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {timeString}
          </p>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1.5">
            {dateString}
          </p>
          {hijriString && (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 mt-0.5">
              {hijriString}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onOpenCalendar}
            className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400 rounded-2xl p-4 text-left transition-colors"
          >
            <Calendar className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mb-2" />
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Kalender</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Masehi &amp; Hijriyah</p>
          </button>

          <button
            type="button"
            onClick={onOpenMonthly}
            className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400 rounded-2xl p-4 text-left transition-colors"
          >
            <ClipboardList className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mb-2" />
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Bulanan</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Ihtiyat +2 menit</p>
          </button>

          <button
            type="button"
            onClick={onOpenTasbih}
            className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400 rounded-2xl p-4 text-left transition-colors"
          >
            <CircleDot className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mb-2" />
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Tasbih</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Penghitung dzikir</p>
          </button>

          <button
            type="button"
            onClick={onOpenKiblat}
            className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 hover:border-emerald-500 rounded-2xl p-4 text-left transition-colors"
          >
            <Compass className="w-5 h-5 text-emerald-700 dark:text-emerald-300 mb-2" />
            <p className="text-sm font-bold text-emerald-900 dark:text-emerald-100">Arah Kiblat</p>
            <p className="text-xs text-emerald-700 dark:text-emerald-300 tabular-nums">
              {formatDistanceKm(distanceKm)} · {Math.round(qiblaBearing)}°
            </p>
          </button>
        </div>

        <div className="bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-100 dark:border-emerald-900/50 rounded-2xl p-5 text-center">
          <p className="arabic text-2xl text-emerald-800 dark:text-emerald-200 leading-loose mb-2">
            وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ
          </p>
          <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200">
            &ldquo;Jadikanlah sabar dan shalat sebagai penolongmu.&rdquo;
          </p>
          <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-1">
            QS. Al-Baqarah: 45
          </p>
        </div>
      </div>
    </div>
  );
}
