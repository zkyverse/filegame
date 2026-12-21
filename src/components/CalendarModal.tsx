import { useEffect, useMemo, useState } from 'react';
import { X, ChevronLeft, ChevronRight, Bell } from 'lucide-react';

interface CalendarModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

const H_MONTHS = [
  "Muharram", "Safar", "Rabiul Awal", "Rabiul Akhir", "Jumadil Awal", "Jumadil Akhir",
  "Rajab", "Sya'ban", "Ramadhan", "Syawal", "Zulqaidah", "Zulhijjah",
];

type DayCategory = 'holiday' | 'special' | 'ramadhan' | 'forbidden' | 'ayam' | 'sunnah' | 'normal';

interface DayIslamicInfo {
  hDay: number | null;
  hMonthIdx: number;
  hYearVal: string;
  eventNote: string;
  amalanNote: string;
  category: DayCategory;
  dow: number;
}

function getHijriFormatter() {
  try {
    return new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
  } catch {
    return null;
  }
}

function getIslamicInfo(gDate: Date, hijriFmt: Intl.DateTimeFormat | null): DayIslamicInfo {
  let hDay: number | null = null;
  let hMonthIdx = -1;
  let hYearVal = '';
  if (hijriFmt) {
    try {
      const parts = hijriFmt.formatToParts(gDate);
      hDay = parseInt(parts.find((p) => p.type === 'day')?.value || '', 10) || null;
      hMonthIdx = parseInt(parts.find((p) => p.type === 'month')?.value || '0', 10) - 1;
      hYearVal = parts.find((p) => p.type === 'year')?.value || '';
    } catch {
      // ignore formatter error
    }
  }

  let category: DayCategory = 'normal';
  let eventNote = '';
  let amalanNote = '';
  const dow = gDate.getDay();

  if (hMonthIdx !== -1 && hDay !== null) {
    if (hMonthIdx === 0) {
      if (hDay === 1) { category = 'holiday'; eventNote = "Tahun Baru Islam (1 Muharram)"; amalanNote = "Momentum hijrah, muhasabah diri, dan memperbanyak doa awal tahun."; }
      else if (hDay === 9) { category = 'special'; eventNote = "Puasa Sunnah Tasu'a"; amalanNote = "Disunnahkan berpuasa pada 9 Muharram sebelum Puasa Asyura."; }
      else if (hDay === 10) { category = 'special'; eventNote = "Puasa Asyura (10 Muharram)"; amalanNote = "Puasa Asyura menghapus dosa setahun yang lalu."; }
    } else if (hMonthIdx === 2 && hDay === 12) {
      category = 'holiday'; eventNote = "Maulid Nabi Muhammad ﷺ"; amalanNote = "Perbanyak shalawat serta meneladani akhlak dan sunnah Rasulullah ﷺ.";
    } else if (hMonthIdx === 6) {
      if (hDay === 1) { category = 'special'; eventNote = "Awal Bulan Rajab"; amalanNote = "Termasuk bulan haram; perbanyak istighfar dan amal kebaikan."; }
      else if (hDay === 27) { category = 'holiday'; eventNote = "Isra Mikraj Nabi Muhammad ﷺ"; amalanNote = "Mengingat peristiwa agung turunnya perintah sholat lima waktu."; }
    } else if (hMonthIdx === 7 && hDay === 15) {
      category = 'special'; eventNote = "Nisfu Sya'ban"; amalanNote = "Perbanyak istighfar, doa, dan dzikir menjelang Ramadhan.";
    } else if (hMonthIdx === 8) {
      category = 'ramadhan'; eventNote = "Puasa Wajib Ramadhan"; amalanNote = "Jaga puasa, sholat Tarawih, sedekah, dan tilawah Al-Qur'an.";
      if (hDay === 1) { category = 'special'; eventNote = "1 Ramadhan (Awal Puasa)"; amalanNote = "Marhaban ya Ramadhan! Mulailah dengan niat ikhlas dan target khatam."; }
      else if (hDay === 17) { category = 'special'; eventNote = "Nuzulul Qur'an (17 Ramadhan)"; amalanNote = "Malam peringatan turunnya Al-Qur'an; perbanyak tadarus dan tadabbur."; }
      else if (hDay >= 21 && hDay % 2 !== 0) { category = 'special'; eventNote = "Malam Ganjil (Potensi Lailatul Qadar)"; amalanNote = "Hidupkan malam dengan sholat, dzikir, dan doa Lailatul Qadar."; }
    } else if (hMonthIdx === 9) {
      if (hDay === 1) { category = 'holiday'; eventNote = "Hari Raya Idul Fitri (1 Syawal)"; amalanNote = "Haram berpuasa; hidupkan takbir, sholat Id, dan silaturahmi."; }
      else if (hDay >= 2 && hDay <= 7) { category = 'special'; eventNote = "Puasa Sunnah 6 Hari Syawal"; amalanNote = "Pahala seperti berpuasa setahun penuh."; }
    } else if (hMonthIdx === 11) {
      if (hDay >= 1 && hDay <= 7) { category = 'special'; eventNote = "Awal Zulhijjah (10 Hari Mulia)"; amalanNote = "Perbanyak takbir, tahmid, tahlil, sedekah, dan puasa sunnah."; }
      else if (hDay === 8) { category = 'special'; eventNote = "Puasa Tarwiyah (8 Zulhijjah)"; amalanNote = "Puasa sunnah menjelang wukuf di Arafah."; }
      else if (hDay === 9) { category = 'special'; eventNote = "Puasa Arafah (9 Zulhijjah)"; amalanNote = "Puasa Arafah menghapus dosa setahun lalu dan setahun mendatang."; }
      else if (hDay === 10) { category = 'holiday'; eventNote = "Hari Raya Idul Adha (10 Zulhijjah)"; amalanNote = "Haram berpuasa; laksanakan sholat Id dan ibadah kurban."; }
      else if ([11, 12, 13].includes(hDay)) { category = 'forbidden'; eventNote = "Hari Tasyrik (Haram Puasa)"; amalanNote = "Dilarang berpuasa; hari makan, minum, dan bertakbir."; }
    }
  }

  if (category === 'normal') {
    if (hMonthIdx !== -1 && hDay !== null && [13, 14, 15].includes(hDay)) {
      category = 'ayam'; eventNote = "Puasa Ayyamul Bidh"; amalanNote = "Puasa sunnah pertengahan bulan Hijriyah (tgl 13, 14, 15).";
    } else if (dow === 1 || dow === 4) {
      category = 'sunnah'; eventNote = dow === 1 ? "Puasa Sunnah Senin" : "Puasa Sunnah Kamis";
      amalanNote = "Hari dibukanya catatan amal; sangat dianjurkan berpuasa sunnah.";
    }
  }

  if (!eventNote && dow === 5) {
    amalanNote = "Hari Jum'at penuh berkah: dianjurkan baca Surah Al-Kahfi dan perbanyak shalawat.";
  }

  return { hDay, hMonthIdx, hYearVal, eventNote, amalanNote, category, dow };
}

function getCategoryClasses(cat: DayCategory): string {
  switch (cat) {
    case 'holiday':
      return 'bg-purple-50 dark:bg-purple-950/50 text-purple-800 dark:text-purple-200 border-purple-200 dark:border-purple-800';
    case 'special':
      return 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800';
    case 'ramadhan':
      return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800';
    case 'forbidden':
      return 'bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800';
    case 'ayam':
      return 'bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200 border-sky-200 dark:border-sky-800';
    case 'sunnah':
      return 'bg-orange-50 dark:bg-orange-950/50 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800';
    default:
      return 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 border-slate-200/70 dark:border-slate-700/60';
  }
}

export function CalendarModal({ open, onClose, onNotify }: CalendarModalProps) {
  const [calDate, setCalDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDate());
  const [yearInput, setYearInput] = useState('');

  const hijriFmt = useMemo(() => getHijriFormatter(), []);
  const today = useMemo(() => new Date(), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const year = calDate.getFullYear();
  const month = calDate.getMonth();

  const { daysInMonth, firstDay, monthLabel, hijriLabel, entries, agenda, puasaSunnah, ayyamulBidh, hariTasyrik } =
    useMemo(() => {
      const fDay = new Date(year, month, 1).getDay();
      const dim = new Date(year, month + 1, 0).getDate();
      const mLabel = new Date(year, month).toLocaleString('id-ID', { month: 'long', year: 'numeric' });
      let hLabel = '';
      if (hijriFmt) {
        try {
          const sp = hijriFmt.formatToParts(new Date(year, month, 1));
          const ep = hijriFmt.formatToParts(new Date(year, month + 1, 0));
          const m1 = H_MONTHS[parseInt(sp.find((p) => p.type === 'month')?.value || '1', 10) - 1] || H_MONTHS[0];
          const y1 = sp.find((p) => p.type === 'year')?.value || '';
          const m2 = H_MONTHS[parseInt(ep.find((p) => p.type === 'month')?.value || '1', 10) - 1] || m1;
          const y2 = ep.find((p) => p.type === 'year')?.value || y1;
          hLabel = m1 === m2 ? `${m1} ${y1} H` : y1 === y2 ? `${m1} - ${m2} ${y1} H` : `${m1} ${y1} H - ${m2} ${y2} H`;
        } catch {
          hLabel = '';
        }
      }

      const list: Array<{ day: number; date: Date; info: DayIslamicInfo }> = [];
      const ag: Array<{ day: number; hText: string; title: string; amalan: string; category: DayCategory }> = [];
      const sunnah: number[] = [];
      const ayam: number[] = [];
      const tasyrik: number[] = [];

      for (let d = 1; d <= dim; d++) {
        const dt = new Date(year, month, d);
        const info = getIslamicInfo(dt, hijriFmt);
        list.push({ day: d, date: dt, info });
        if (info.category === 'sunnah') sunnah.push(d);
        if (info.category === 'ayam') ayam.push(d);
        if (info.category === 'forbidden') tasyrik.push(d);
        if (info.category === 'holiday' || info.category === 'special' || info.category === 'forbidden') {
          ag.push({
            day: d,
            hText: info.hDay && info.hMonthIdx >= 0 ? `${info.hDay} ${H_MONTHS[info.hMonthIdx]}` : '',
            title: info.eventNote,
            amalan: info.amalanNote,
            category: info.category,
          });
        }
      }

      return {
        daysInMonth: dim,
        firstDay: fDay,
        monthLabel: mLabel,
        hijriLabel: hLabel,
        entries: list,
        agenda: ag,
        puasaSunnah: sunnah,
        ayyamulBidh: ayam,
        hariTasyrik: tasyrik,
      };
    }, [year, month, hijriFmt]);

  if (!open) return null;

  const activeEntry = entries.find((e) => e.day === Math.min(selectedDay, daysInMonth)) ?? entries[0];
  const todayInfo = getIslamicInfo(today, hijriFmt);
  const todayHijri =
    todayInfo.hDay && todayInfo.hMonthIdx >= 0
      ? `${todayInfo.hDay} ${H_MONTHS[todayInfo.hMonthIdx]} ${todayInfo.hYearVal} H`
      : '';

  const handleJumpYear = () => {
    const parsed = parseInt(yearInput, 10);
    if (parsed >= 1900 && parsed <= 2100) {
      setCalDate(new Date(parsed, month, 1));
      setSelectedDay(1);
    } else {
      onNotify('Masukkan tahun yang valid (1900–2100).', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[150] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="calendar-modal-title"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-lg rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-emerald-600 dark:bg-emerald-800 bg-pattern-islamic text-white p-5 shrink-0">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <p className="text-xs text-emerald-100">Penanggalan Masehi &amp; Hijriyah</p>
              <h3 id="calendar-modal-title" className="font-bold text-xl">
                Kalender &amp; Hari Islam
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCalDate(now);
                  setSelectedDay(now.getDate());
                }}
                className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-semibold transition-colors"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup kalender"
                className="p-2 rounded-xl hover:bg-white/20 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between bg-black/15 p-2 rounded-2xl">
            <button
              type="button"
              onClick={() => setCalDate(new Date(year, month - 1, 1))}
              aria-label="Bulan sebelumnya"
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="text-center">
              <p className="font-bold text-base">{monthLabel}</p>
              {hijriLabel && <p className="text-xs text-amber-200 font-medium">{hijriLabel}</p>}
            </div>
            <button
              type="button"
              onClick={() => setCalDate(new Date(year, month + 1, 1))}
              aria-label="Bulan berikutnya"
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center justify-center gap-2 mt-3">
            <label htmlFor="quick-year-input" className="sr-only">
              Lompat ke tahun
            </label>
            <input
              id="quick-year-input"
              type="number"
              value={yearInput}
              onChange={(e) => setYearInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleJumpYear()}
              placeholder="Tahun (misal 2027)"
              className="w-40 text-center text-xs bg-white/15 text-white placeholder:text-emerald-100/75 border border-white/25 rounded-lg px-3 py-1.5 focus:outline-none focus:bg-white/25"
            />
            <button
              type="button"
              onClick={handleJumpYear}
              className="bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-bold px-3.5 py-1.5 rounded-lg transition-colors"
            >
              Buka
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto smooth-scroll-area flex-1">
          {todayInfo.eventNote && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-3.5 flex items-start gap-2.5">
              <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold text-amber-800 dark:text-amber-300">
                  Hari Ini · {todayHijri}
                </p>
                <p className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">{todayInfo.eventNote}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d, idx) => (
              <div
                key={d}
                className={`text-[11px] font-bold py-1 ${
                  idx === 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : idx === 5
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {d}
              </div>
            ))}
            {Array.from({ length: firstDay }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}
            {entries.map(({ day, info }) => {
              const isToday =
                day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
              const isSelected = activeEntry?.day === day;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`aspect-square rounded-xl border flex flex-col items-center justify-center tabular-nums transition-transform active:scale-95 ${getCategoryClasses(
                    info.category
                  )} ${isToday ? 'ring-2 ring-emerald-500 font-extrabold' : 'font-semibold'} ${
                    isSelected ? 'ring-2 ring-amber-500 scale-105 z-10' : ''
                  }`}
                >
                  <span className="text-xs leading-none">{day}</span>
                  {info.hDay !== null && (
                    <span className="text-[10px] opacity-75 leading-none mt-0.5">{info.hDay}</span>
                  )}
                </button>
              );
            })}
          </div>

          {activeEntry && (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl p-4">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {activeEntry.date.toLocaleDateString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
              {activeEntry.info.hDay !== null && (
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">
                  {activeEntry.info.hDay} {H_MONTHS[activeEntry.info.hMonthIdx]} {activeEntry.info.hYearVal} H
                </p>
              )}
              {activeEntry.info.eventNote && (
                <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200 mt-2">
                  {activeEntry.info.eventNote}
                </p>
              )}
              {activeEntry.info.amalanNote && (
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {activeEntry.info.amalanNote}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400 justify-center">
            <span className="text-purple-700 dark:text-purple-300 font-medium">● Hari Besar</span>
            <span className="text-emerald-700 dark:text-emerald-300 font-medium">● Ramadhan</span>
            <span className="text-orange-700 dark:text-orange-300 font-medium">● Puasa Sunnah</span>
            <span className="text-sky-700 dark:text-sky-300 font-medium">● Ayyamul Bidh</span>
            <span className="text-amber-700 dark:text-amber-300 font-medium">● Malam Mulia</span>
            <span className="text-red-700 dark:text-red-300 font-medium">● Hari Tasyrik</span>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-2 text-xs">
            <p className="font-bold text-slate-700 dark:text-slate-200">Agenda Bulan Ini</p>
            {agenda.length > 0 ? (
              <div className="space-y-1.5">
                {agenda.map((ev) => (
                  <button
                    key={`${ev.day}-${ev.title}`}
                    type="button"
                    onClick={() => setSelectedDay(ev.day)}
                    className="w-full text-left flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 hover:border-emerald-400 transition-colors"
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{ev.title}</p>
                      {ev.hText && <p className="text-[11px] text-slate-500 dark:text-slate-400">{ev.hText}</p>}
                    </div>
                    <span className="text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                      Tgl {ev.day}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-slate-500 dark:text-slate-400 italic">Tidak ada hari besar Islam khusus di bulan ini.</p>
            )}
            {(ayyamulBidh.length > 0 || puasaSunnah.length > 0 || hariTasyrik.length > 0) && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1 text-slate-600 dark:text-slate-300 tabular-nums">
                {ayyamulBidh.length > 0 && <p><strong className="text-sky-700 dark:text-sky-300">Ayyamul Bidh:</strong> Tgl {ayyamulBidh.join(', ')}</p>}
                {puasaSunnah.length > 0 && <p><strong className="text-orange-700 dark:text-orange-300">Senin Kamis:</strong> Tgl {puasaSunnah.join(', ')}</p>}
                {hariTasyrik.length > 0 && <p><strong className="text-red-700 dark:text-red-300">Hari Tasyrik:</strong> Tgl {hariTasyrik.join(', ')}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
