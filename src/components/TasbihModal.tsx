import { useEffect } from 'react';
import { X, RotateCcw } from 'lucide-react';
import type { TasbihPresetKey, TasbihState } from '../types';

const TASBIH_PRESETS: Record<TasbihPresetKey, { title: string; arab: string; arti: string }> = {
  subhanallah: { title: 'Subhanallah (Tasbih)', arab: 'سُبْحَانَ اللّٰهِ', arti: 'Maha Suci Allah' },
  alhamdulillah: { title: 'Alhamdulillah (Tahmid)', arab: 'اَلْحَمْدُ لِلّٰهِ', arti: 'Segala Puji Bagi Allah' },
  allahuakbar: { title: 'Allahu Akbar (Takbir)', arab: 'اَللّٰهُ اَكْبَرُ', arti: 'Allah Maha Besar' },
  istighfar: { title: 'Astaghfirullah (Istighfar)', arab: 'اَسْتَغْفِرُ اللّٰهَ', arti: 'Aku Memohon Ampun Kepada Allah' },
  tahlil: { title: 'Laa ilaaha illallah (Tahlil)', arab: 'لَا إِلٰهَ إِلَّا اللّٰهُ', arti: 'Tiada Tuhan Selain Allah' },
  shalawat: { title: 'Shalawat Nabi', arab: 'اَللّٰهُمَّ صَلِّ عَلٰى مُحَمَّدٍ', arti: 'Ya Allah, Limpahkan Rahmat kepada Nabi Muhammad' },
};

interface TasbihModalProps {
  open: boolean;
  state: TasbihState;
  onUpdate: (next: TasbihState) => void;
  onClose: () => void;
}

export function TasbihModal({ open, state, onUpdate, onClose }: TasbihModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const preset = TASBIH_PRESETS[state.preset] ?? TASBIH_PRESETS.subhanallah;
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  let ratio = 0.25;
  if (state.target > 0) {
    if (state.count === 0) ratio = 0;
    else if (state.count >= state.target && state.count % state.target === 0) ratio = 1;
    else ratio = (state.count % state.target) / state.target;
  }
  const dashOffset = circumference * (1 - ratio);

  const handleTap = () => {
    const nextCount = state.target > 0 && state.count + 1 > state.target ? 1 : state.count + 1;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      if (state.target > 0 && nextCount === state.target) navigator.vibrate([45, 45, 65]);
      else navigator.vibrate(14);
    }
    onUpdate({
      ...state,
      count: nextCount,
      total: state.total + 1,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[150] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tasbih-modal-title"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 id="tasbih-modal-title" className="font-bold text-slate-900 dark:text-slate-100 text-lg">
              Tasbih Digital
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Dzikir harian tersimpan otomatis</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup tasbih"
            className="p-2 -m-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <label htmlFor="tasbih-preset" className="sr-only">
          Pilih bacaan dzikir
        </label>
        <select
          id="tasbih-preset"
          value={state.preset}
          onChange={(e) =>
            onUpdate({ ...state, preset: e.target.value as TasbihPresetKey, count: 0 })
          }
          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 mb-3 focus:outline-none focus:border-emerald-500"
        >
          {(Object.keys(TASBIH_PRESETS) as TasbihPresetKey[]).map((key) => (
            <option key={key} value={key}>
              {TASBIH_PRESETS[key].title}
            </option>
          ))}
        </select>

        <div className="flex gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-5">
          {[
            { val: 33, label: '33x' },
            { val: 99, label: '99x' },
            { val: 0, label: 'Bebas' },
          ].map((opt) => (
            <button
              key={opt.val}
              type="button"
              onClick={() =>
                onUpdate({
                  ...state,
                  target: opt.val,
                  count: opt.val > 0 && state.count > opt.val ? 0 : state.count,
                })
              }
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${
                state.target === opt.val
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="text-center mb-4">
          <p className="arabic text-3xl text-emerald-700 dark:text-emerald-400 font-bold leading-relaxed mb-1">
            {preset.arab}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 italic">{preset.arti}</p>
        </div>

        <div className="flex justify-center my-5">
          <button
            type="button"
            onClick={handleTap}
            aria-label={`Ketuk dzikir ${state.count}`}
            className="relative w-48 h-48 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white shadow-lg shadow-emerald-600/20 transition-all flex flex-col items-center justify-center select-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400/50"
          >
            <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 192 192">
              <circle cx="96" cy="96" r={radius} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="6" />
              <circle
                cx="96"
                cy="96"
                r={radius}
                fill="none"
                stroke="#fde047"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 0.18s ease' }}
              />
            </svg>
            <span className="text-xs font-medium text-emerald-100">Ketuk Dzikir</span>
            <span className="text-5xl font-bold font-mono tabular-nums leading-none my-1.5">
              {state.count}
            </span>
            <span className="text-xs font-semibold tabular-nums text-emerald-100">
              {state.target > 0 ? `/ ${state.target}` : 'Tanpa batas'}
            </span>
          </button>
        </div>

        <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Tersimpan</p>
            <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {state.total.toLocaleString('id-ID')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onUpdate({ ...state, count: 0 })}
            className="px-3.5 py-2 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60 hover:bg-red-100 dark:hover:bg-red-900/50 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
