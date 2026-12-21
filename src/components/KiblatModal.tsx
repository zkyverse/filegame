import { useEffect, useRef, useState } from 'react';
import { X, Compass } from 'lucide-react';
import type { CityLocation, KiblatTheme } from '../types';
import {
  calculateDistanceToKaabaKm,
  calculateQiblaBearing,
  formatDistanceKm,
  getCompassDirectionLabel,
} from '../utils/islamicMath';
import { safeGetStorage, safeSetStorage } from '../utils/storage';

const KIBLAT_THEMES: Array<{ id: KiblatTheme; label: string }> = [
  { id: 'kabah', label: "Ka'bah" },
  { id: 'desert', label: 'Padang Pasir' },
  { id: 'space', label: 'Luar Angkasa' },
];

function loadInitialTheme(): KiblatTheme {
  const saved = safeGetStorage('kiblat_theme');
  if (saved === 'desert' || saved === 'space' || saved === 'kabah') return saved;
  return 'kabah';
}

interface KiblatModalProps {
  open: boolean;
  location: CityLocation;
  onClose: () => void;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

interface IOSDeviceOrientationEvent extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
}

interface DeviceOrientationConstructorWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function KiblatModal({ open, location, onClose, onNotify }: KiblatModalProps) {
  const [step, setStep] = useState<'calibrate' | 'compass'>('calibrate');
  const [displayHeading, setDisplayHeading] = useState(0);
  const [sensorActive, setSensorActive] = useState(false);
  const [theme, setTheme] = useState<KiblatTheme>(loadInitialTheme);

  const dialRef = useRef<HTMLDivElement | null>(null);
  const targetHeadingRef = useRef(0);
  const currentHeadingRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef(false);

  const qiblaBearing = calculateQiblaBearing(location.lat, location.lng);
  const distanceKm = calculateDistanceToKaabaKm(location.lat, location.lng);
  const distanceLabel = formatDistanceKm(distanceKm);

  useEffect(() => {
    if (!open) {
      stopCompass();
      setStep('calibrate');
      setSensorActive(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopCompass();
    };
  }, [open, onClose]);

  const stopCompass = () => {
    activeRef.current = false;
    window.removeEventListener('deviceorientation', handleOrientation, true);
    window.removeEventListener('deviceorientationabsolute' as keyof WindowEventMap, handleOrientation as EventListener, true);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const handleOrientation = (ev: Event) => {
    const event = ev as IOSDeviceOrientationEvent;
    let heading: number | null = null;
    if (typeof event.webkitCompassHeading === 'number') {
      heading = event.webkitCompassHeading;
    } else if (typeof event.alpha === 'number') {
      heading = 360 - event.alpha;
    }
    if (heading !== null && Number.isFinite(heading)) {
      targetHeadingRef.current = heading;
      setSensorActive(true);
    }
  };

  const startCompass = () => {
    stopCompass();
    activeRef.current = true;
    currentHeadingRef.current = 0;
    targetHeadingRef.current = 0;

    const hasAbsoluteOrientation = 'ondeviceorientationabsolute' in (window as unknown as Record<string, unknown>);
    if (hasAbsoluteOrientation) {
      window.addEventListener('deviceorientationabsolute' as keyof WindowEventMap, handleOrientation as EventListener, true);
    } else {
      window.addEventListener('deviceorientation', handleOrientation, true);
    }

    let lastRounded = -1;
    const loop = () => {
      if (!activeRef.current) return;
      let diff = targetHeadingRef.current - currentHeadingRef.current;
      while (diff < -180) diff += 360;
      while (diff > 180) diff -= 360;
      currentHeadingRef.current += diff * 0.1;

      if (dialRef.current) {
        dialRef.current.style.transform = `rotate(${-currentHeadingRef.current}deg)`;
      }

      const norm = ((currentHeadingRef.current % 360) + 360) % 360;
      const rounded = Math.round(norm);
      if (rounded !== lastRounded) {
        lastRounded = rounded;
        setDisplayHeading(rounded);
      }

      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  };

  const handleFinishCalibration = async () => {
    setStep('compass');
    const DOE = window.DeviceOrientationEvent as unknown as DeviceOrientationConstructorWithPermission | undefined;
    if (DOE && typeof DOE.requestPermission === 'function') {
      try {
        const res = await DOE.requestPermission();
        if (res === 'granted') {
          startCompass();
        } else {
          onNotify('Akses kompas tidak aktif. Menampilkan arah kiblat dari Utara sejati.', 'info');
        }
      } catch {
        startCompass();
      }
    } else {
      startCompass();
    }
  };

  if (!open) return null;

  let deviation = displayHeading - qiblaBearing;
  while (deviation < -180) deviation += 360;
  while (deviation > 180) deviation -= 360;
  const isAligned = sensorActive && Math.abs(deviation) < 4;

  const handleSelectTheme = (next: KiblatTheme) => {
    setTheme(next);
    safeSetStorage('kiblat_theme', next);
  };

  const themeBgClass =
    theme === 'desert'
      ? 'kiblat-theme-desert'
      : theme === 'space'
      ? 'kiblat-theme-space'
      : 'kiblat-theme-kabah';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kiblat-modal-title"
      className={`fixed inset-0 z-[160] ${themeBgClass} text-white flex flex-col items-center justify-center p-6 overflow-hidden`}
    >
      {/* Lightweight pure-CSS / minimal-SVG animated background layers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {theme === 'kabah' && (
          <>
            <div className="kiblat-kabah-rays absolute -inset-[40%]" />
            <div className="kiblat-kabah-halo absolute inset-0" />
            <svg
              className="absolute bottom-0 inset-x-0 w-full h-44 opacity-[0.14]"
              viewBox="0 0 800 180"
              preserveAspectRatio="xMidYMax slice"
              fill="none"
            >
              <path
                d="M0 180V126h90v-18h40v18h70V92h28l12-30 12 30h28v34h76v-44h88v44h76V92h28l12-30 12 30h28v34h70v-18h40v18h90v54H0z"
                fill="#f5d073"
              />
              <path
                d="M358 180v-78h84v78h-84z"
                fill="#0b1512"
                stroke="#f5d073"
                strokeWidth="2"
              />
              <line x1="358" y1="120" x2="442" y2="120" stroke="#f5d073" strokeWidth="3" />
            </svg>
          </>
        )}
        {theme === 'desert' && (
          <>
            <div className="kiblat-desert-moon absolute top-12 right-10 w-24 h-24 rounded-full flex items-center justify-center">
              <svg className="w-10 h-10 text-amber-100/90" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            </div>
            <div className="kiblat-desert-dust absolute inset-0" />
            <svg
              className="absolute bottom-0 inset-x-0 w-full h-48"
              viewBox="0 0 800 200"
              preserveAspectRatio="xMidYMax slice"
              fill="none"
            >
              <path d="M0 135 Q 200 72 420 128 T 800 112 L 800 200 L 0 200 Z" fill="#4a2022" fillOpacity="0.7" />
              <path d="M0 158 Q 260 110 520 152 T 800 142 L 800 200 L 0 200 Z" fill="#230f12" fillOpacity="0.9" />
            </svg>
          </>
        )}
        {theme === 'space' && (
          <>
            <div className="kiblat-space-stars-a absolute inset-0" />
            <div className="kiblat-space-stars-b absolute inset-0" />
          </>
        )}
      </div>

      {/* Top controls: Theme selector & Close */}
      <div className="absolute top-4 inset-x-4 z-50 flex items-center justify-between gap-2">
        <div
          className="flex p-0.5 bg-black/35 border border-white/15 rounded-xl"
          role="radiogroup"
          aria-label="Tema latar arah kiblat"
        >
          {KIBLAT_THEMES.map((item) => {
            const active = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleSelectTheme(item.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup kompas kiblat"
          className="p-2.5 bg-white/10 hover:bg-white/20 border border-white/20 rounded-full transition-colors shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="relative z-10 w-full flex flex-col items-center justify-center overflow-y-auto pt-14">
      {step === 'calibrate' ? (
        <div className="flex flex-col items-center text-center w-full max-w-sm">
          <div className="mb-5 p-4 bg-amber-500/15 rounded-full border border-amber-400/30">
            <Compass className="w-10 h-10 text-amber-300" />
          </div>
          <h2 id="kiblat-modal-title" className="text-2xl font-bold text-amber-200 mb-2">
            Kalibrasi Sensor
          </h2>
          <p className="text-sm text-slate-300 mb-8 leading-relaxed">
            Gerakkan perangkat membentuk angka 8 agar akurasi kompas maksimal.
            Jarak dari <strong className="text-white">{location.name}</strong> ke Ka&apos;bah:{' '}
            <strong className="text-emerald-300 tabular-nums">{distanceLabel}</strong>.
          </p>

          <div className="relative w-44 h-44 flex items-center justify-center mb-10">
            <div className="absolute inset-0 border-2 border-dashed border-amber-400/35 rounded-full -rotate-45 scale-x-125" />
            <div className="absolute inset-0 border-2 border-dashed border-amber-400/35 rounded-full rotate-45 scale-x-125" />
            <div className="w-12 h-20 border-2 border-white/80 rounded-2xl bg-slate-800 flex items-start justify-center pt-2 animate-figure8 shadow-lg">
              <div className="w-5 h-1 bg-amber-300 rounded-full" />
            </div>
          </div>

          <button
            type="button"
            onClick={handleFinishCalibration}
            className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm transition-colors"
          >
            Selesai &amp; Mulai
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center w-full max-w-md">
          <h2 id="kiblat-modal-title" className="text-2xl font-bold text-amber-200 mb-1">
            Arah Kiblat
          </h2>
          <p className="text-xs text-slate-300 mb-7">
            {location.name} · Sudut Kiblat <span className="font-mono tabular-nums text-amber-300 font-semibold">{qiblaBearing.toFixed(1)}°</span>
          </p>

          <div className="relative w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center mb-7">
            <div className="absolute -top-5 z-30 flex flex-col items-center">
              <div className="w-0 h-0 border-l-[9px] border-r-[9px] border-b-[16px] border-l-transparent border-r-transparent border-b-amber-400" />
            </div>

            <div
              ref={dialRef}
              className="w-full h-full rounded-full border-2 border-amber-500/40 relative flex items-center justify-center bg-black/50 backdrop-blur-xs"
            >
              <div className="compass-ticks absolute inset-0 rounded-full opacity-75" />

              <span className="absolute top-2.5 text-[10px] font-bold text-slate-400 tabular-nums">0</span>
              <span className="absolute right-2.5 text-[10px] font-bold text-slate-400 tabular-nums">90</span>
              <span className="absolute bottom-2.5 text-[10px] font-bold text-slate-400 tabular-nums">180</span>
              <span className="absolute left-2.5 text-[10px] font-bold text-slate-400 tabular-nums">270</span>

              <span className="absolute top-10 text-base font-extrabold text-rose-400">N</span>
              <span className="absolute bottom-10 text-base font-bold text-slate-200">S</span>
              <span className="absolute left-11 text-base font-bold text-slate-200">W</span>
              <span className="absolute right-11 text-base font-bold text-slate-200">E</span>

              <div
                className="absolute inset-0 w-full h-full"
                style={{ transform: `rotate(${qiblaBearing}deg)` }}
              >
                <div className="absolute top-1 left-1/2 -translate-x-1/2 flex flex-col items-center">
                  <div className="w-9 h-9 rounded-lg bg-slate-950 border-2 border-amber-400 flex items-center justify-center shadow-lg" aria-label="Posisi Ka'bah">
                    <div className="w-full h-1.5 bg-amber-400 mt-1" />
                  </div>
                  <div className="w-0.5 h-16 bg-gradient-to-b from-emerald-400 to-transparent" />
                </div>
              </div>

              <div className="relative z-20 w-28 h-28 rounded-full bg-slate-950 border border-amber-500/35 flex flex-col items-center justify-center text-center px-2">
                <span className="text-[10px] text-amber-300/80 tracking-wider">JARAK</span>
                <span data-testid="kaaba-distance" className="text-sm font-bold font-mono tabular-nums text-white mt-0.5">
                  {distanceLabel}
                </span>
                <div className="w-12 h-px bg-amber-500/30 my-1.5" />
                <span className="text-[10px] text-emerald-300 tracking-wider">MAKKAH</span>
              </div>
            </div>
          </div>

          <div className="w-full bg-white/5 border border-white/15 rounded-3xl p-5 text-center">
            <p className="text-xs text-slate-300 mb-1">Arah Hadap Perangkat</p>
            <div className="flex items-baseline justify-center gap-2">
              <span className={`text-4xl font-mono font-bold tabular-nums ${isAligned ? 'text-emerald-400' : 'text-white'}`}>
                {displayHeading}°
              </span>
              <span className="text-sm text-slate-400">{getCompassDirectionLabel(displayHeading)}</span>
            </div>
            <p className="mt-3 text-xs font-semibold">
              {!sensorActive ? (
                <span className="text-amber-300">
                  Sensor kompas tidak terdeteksi di perangkat ini. Arahkan bagian atas perangkat ke {Math.round(qiblaBearing)}° dari Utara sejati.
                </span>
              ) : isAligned ? (
                <span className="text-emerald-400">Lurus ke Kiblat</span>
              ) : (
                <span className="text-amber-300">
                  {deviation > 0 ? 'Putar ke Kiri' : 'Putar ke Kanan'} ({Math.abs(Math.round(deviation))}°)
                </span>
              )}
            </p>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
