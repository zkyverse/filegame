import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { CityLocation } from '../types';
import { addMinutesToTimeString } from '../utils/islamicMath';

interface MonthlyScheduleModalProps {
  open: boolean;
  location: CityLocation;
  onClose: () => void;
}

interface MonthlyRow {
  day: number;
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
}

interface AladhanMonthResponse {
  code?: number;
  data?: Array<{
    date: { gregorian: { day: string } };
    timings: { Fajr: string; Dhuhr: string; Asr: string; Maghrib: string; Isha: string };
  }>;
}

export function MonthlyScheduleModal({ open, location, onClose }: MonthlyScheduleModalProps) {
  const [rows, setRows] = useState<MonthlyRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const today = new Date();
  const todayDay = today.getDate();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError('');

    const year = today.getFullYear();
    const month = today.getMonth() + 1;

    fetch(`https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${location.lat}&longitude=${location.lng}&method=20`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<AladhanMonthResponse>;
      })
      .then((json) => {
        if (cancelled) return;
        if (json.code === 200 && Array.isArray(json.data)) {
          setRows(
            json.data.map((item) => ({
              day: parseInt(item.date.gregorian.day, 10),
              fajr: addMinutesToTimeString(item.timings.Fajr, 2),
              dhuhr: addMinutesToTimeString(item.timings.Dhuhr, 2),
              asr: addMinutesToTimeString(item.timings.Asr, 2),
              maghrib: addMinutesToTimeString(item.timings.Maghrib, 2),
              isha: addMinutesToTimeString(item.timings.Isha, 2),
            }))
          );
        } else {
          setError('Gagal memuat jadwal bulan ini.');
        }
      })
      .catch(() => {
        if (!cancelled) setError('Koneksi gagal. Periksa jaringan internet Anda.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, location.lat, location.lng]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[150] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="monthly-schedule-title"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-lg rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[86vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 mb-4 shrink-0">
          <div>
            <h3 id="monthly-schedule-title" className="font-bold text-slate-900 dark:text-slate-100 text-lg">
              Jadwal Bulan Ini
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {location.name} · Sudah ditambah ihtiyat +2 menit
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jadwal bulanan"
            className="p-2 -m-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto smooth-scroll-area flex-1">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              Memuat jadwal sebulan...
            </div>
          ) : error ? (
            <div className="py-12 text-center text-xs text-red-600 dark:text-red-400 font-medium">
              {error}
            </div>
          ) : (
            <table className="w-full text-center text-xs font-mono tabular-nums border-collapse">
              <thead className="sticky top-0 bg-emerald-50 dark:bg-emerald-950/90 text-emerald-900 dark:text-emerald-200">
                <tr>
                  <th className="py-2.5 px-1 font-sans font-semibold rounded-tl-xl">Tgl</th>
                  <th className="py-2.5 px-1 font-sans font-semibold">Subuh</th>
                  <th className="py-2.5 px-1 font-sans font-semibold">Dzuhur</th>
                  <th className="py-2.5 px-1 font-sans font-semibold">Ashar</th>
                  <th className="py-2.5 px-1 font-sans font-semibold">Maghrib</th>
                  <th className="py-2.5 px-1 font-sans font-semibold rounded-tr-xl">Isya</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((r) => {
                  const isToday = r.day === todayDay;
                  return (
                    <tr
                      key={r.day}
                      className={
                        isToday
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 font-bold'
                          : 'text-slate-700 dark:text-slate-300'
                      }
                    >
                      <td className="py-2.5 px-1">{r.day}</td>
                      <td className="py-2.5 px-1">{r.fajr}</td>
                      <td className="py-2.5 px-1">{r.dhuhr}</td>
                      <td className="py-2.5 px-1">{r.asr}</td>
                      <td className="py-2.5 px-1">{r.maghrib}</td>
                      <td className="py-2.5 px-1">{r.isha}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
