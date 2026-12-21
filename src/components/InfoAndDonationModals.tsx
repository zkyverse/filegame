import { useEffect, useState } from 'react';
import { X, Copy, Download, Coffee, AlertTriangle } from 'lucide-react';
import { copyTextToClipboard } from '../utils/storage';

interface InfoModalProps {
  open: boolean;
  onClose: () => void;
  onOpenDonation: () => void;
}

export function InfoModal({ open, onClose, onOpenDonation }: InfoModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[150] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 opacity-100 transition-opacity duration-200"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="info-modal-title"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl max-h-[88vh] flex flex-col overflow-hidden scale-100 opacity-100 transition-all duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4 shrink-0">
          <div>
            <h3 id="info-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Tentang TargetQur&apos;an
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tracker Hafalan &amp; Ibadah Muslim
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup tentang aplikasi"
            className="p-2 -m-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto smooth-scroll-area space-y-4 pr-1 text-sm text-slate-600 dark:text-slate-300">
          <p className="leading-relaxed">
            <strong className="text-slate-900 dark:text-slate-100">TargetQur&apos;an</strong> adalah pendamping ibadah harian yang membantu murojaah, mencatat hafalan Al-Qur&apos;an &amp; doa, serta memantau waktu sholat secara ringan di HP maupun desktop.
          </p>

          <section className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Fitur Utama
            </h4>
            <ul className="space-y-1.5 text-xs leading-relaxed">
              <li>
                <strong className="text-slate-900 dark:text-slate-100">Tracker Hafalan 30 Juz &amp; 78 Doa:</strong> pantau progres surah per juz, doa harian, bacaan sholat, dan sholat jenazah lengkap dengan streak harian.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-slate-100">Mode Terjemahan &amp; Mushaf Arab:</strong> jelajah berdasarkan Surah atau Juz 1–30, tandai batas terakhir baca (Juz &amp; Ayat), ukuran huruf fleksibel, loncat ayat akurat, serta pemisah pergantian juz otomatis.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-slate-100">15 Qari &amp; Tajwid Warna:</strong> murottal lengkap termasuk qari nada Jiharkah, Nahawand, dan Muhammad Thaha cilik, ditambah pewarnaan tajwid interaktif.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-slate-100">Pustaka Hadits &amp; Asmaul Husna:</strong> koleksi kitab 9 Imam hadits dengan pencarian nomor/topik, hadits harian, dan 99 Asmaul Husna lengkap arti Indonesia &amp; Inggris.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-slate-100">Jadwal Sholat &amp; Kalender Hijriyah:</strong> waktu sholat presisi (termasuk Ihtiyat +2 mnt &amp; Dhuha +20 mnt), jadwal bulanan, pengingat browser, serta konversi tanggal Masehi/Hijriyah.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-slate-100">Arah Kiblat &amp; Tasbih Digital:</strong> jarak ke Ka&apos;bah dihitung dinamis dengan rumus Haversine sesuai kota, 3 tema latar ringan (Ka&apos;bah, Padang Pasir, Luar Angkasa), dan tasbih getar.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-slate-100">Privasi &amp; Penyimpanan Lokal:</strong> seluruh hafalan, bookmark, dan foto profil terkompresi disimpan langsung di perangkat tanpa perlu akun.
              </li>
            </ul>
          </section>

          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-3.5 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              Fitur tajwid warna hanya alat bantu visual. Untuk belajar membaca Al-Qur&apos;an secara benar, tetap wajib belajar kepada guru bersanad (Talaqqi).
            </p>
          </div>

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
            onClick={() => {
              onClose();
              onOpenDonation();
            }}
            className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
          >
            <Coffee className="w-4 h-4" />
            Traktir Developer Kopi
          </button>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center space-y-0.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dikembangkan oleh <strong className="text-slate-800 dark:text-slate-200">Pandu Rizky Prasistyo</strong> · Partner: <strong className="text-slate-800 dark:text-slate-200">Fitranda Maulana</strong>
            </p>
            <p className="text-[11px] font-bold tracking-wider uppercase text-emerald-700 dark:text-emerald-400">
              Zkyverse Studio
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full py-2.5 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-semibold text-xs transition-colors shrink-0"
        >
          Tutup
        </button>
      </div>
    </div>
  );
}

interface DonationModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (text: string, tone: 'success' | 'error' | 'info') => void;
}

const QRIS_URL = 'https://i.ibb.co.com/7xLzfnHj/Whats-App-Image-2026-01-28-at-02-06-58.jpg';
const SEABANK_ACCOUNT = '901782090425';

export function DonationModal({ open, onClose, onNotify }: DonationModalProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    setImgFailed(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(SEABANK_ACCOUNT);
    if (ok) {
      onNotify(`Nomor rekening berhasil disalin: ${SEABANK_ACCOUNT}`, 'success');
    } else {
      onNotify('Gagal menyalin nomor rekening. Silakan salin manual.', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[155] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="donation-modal-title"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto smooth-scroll-area"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Coffee className="w-5 h-5" />
            </div>
            <div>
              <h3 id="donation-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Terima Kasih
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Dukung pengembangan aplikasi ini</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dukungan"
            className="p-2 -m-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 mb-3">
          {!imgFailed ? (
            <img
              src={QRIS_URL}
              alt="Scan QRIS Donasi TargetQur'an"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-auto rounded-xl bg-white"
            />
          ) : (
            <div className="py-10 text-center text-slate-500 dark:text-slate-400">
              <p className="text-xs font-semibold">Gambar QRIS sedang tidak dapat dimuat.</p>
              <p className="text-xs mt-1">Silakan gunakan tautan di bawah atau transfer SeaBank.</p>
            </div>
          )}
        </div>

        <a
          href={QRIS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2.5 mb-4 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl font-semibold text-xs hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
        >
          <Download className="w-4 h-4" />
          Buka Gambar QRIS
        </a>

        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 mb-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5 text-center">
            Atau transfer melalui SeaBank
          </p>
          <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
            <div>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {SEABANK_ACCOUNT}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">SeaBank</p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white border border-amber-200 dark:border-amber-800 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              Salin
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl font-semibold text-xs hover:bg-slate-800 dark:hover:bg-white transition-colors"
        >
          Tutup
        </button>
      </div>
    </div>
  );
}

interface TajwidLegendModalProps {
  open: boolean;
  onClose: () => void;
}

export function TajwidLegendModal({ open, onClose }: TajwidLegendModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[165] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tajwid-legend-title"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-lg rounded-3xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <h3 id="tajwid-legend-title" className="font-bold text-slate-900 dark:text-slate-100 text-lg">
            Panduan Tajwid Warna
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan tajwid"
            className="p-2 -m-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto smooth-scroll-area space-y-5 text-sm text-slate-700 dark:text-slate-300">
          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-3.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            Pewarnaan otomatis hanya alat bantu visual. Untuk memastikan bacaan yang tepat, selalu rujuk mushaf standar dan belajar kepada guru bersanad (Talaqqi).
          </div>

          <section className="space-y-1.5">
            <h4 className="font-bold text-emerald-700 dark:text-emerald-400">1. Ghunnah &amp; Idgham Mimi</h4>
            <p className="text-xs leading-relaxed">
              <span className="tajwid-ghunnah">Warna Hijau</span> — Nun/Mim bertasydid (نّ / مّ) atau Mim sukun bertemu Mim (مْ + م). Ditahan berdengung 2 harakat.
            </p>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-bold text-emerald-700 dark:text-emerald-400">2. Hukum Nun Mati &amp; Tanwin</h4>
            <ul className="space-y-1.5 text-xs leading-relaxed list-disc ml-5">
              <li><span className="tajwid-idgham-big">Idgham Bighunnah (Pink):</span> bertemu huruf ي ن م و.</li>
              <li><span className="tajwid-idgham-bil">Idgham Bilaghunnah (Abu-abu):</span> bertemu huruf ل ر.</li>
              <li><span className="tajwid-iqlab">Iqlab (Biru):</span> bertemu huruf ب (bunyi nun menjadi mim).</li>
              <li><span className="tajwid-ikhfa">Ikhfa Haqiqi (Merah):</span> bertemu 15 huruf (ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك).</li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-bold text-emerald-700 dark:text-emerald-400">3. Ikhfa Syafawi</h4>
            <p className="text-xs leading-relaxed">
              <span className="tajwid-ikhfa-syafawi">Merah Tua</span> — Mim sukun (مْ) bertemu Ba (ب), dibaca samar di bibir dengan dengung.
            </p>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-bold text-emerald-700 dark:text-emerald-400">4. Qalqalah (Pantulan)</h4>
            <p className="text-xs leading-relaxed">
              <span className="tajwid-qalqalah">Biru Muda</span> — Huruf ق ط ب ج د saat bersukun.
            </p>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-bold text-emerald-700 dark:text-emerald-400">5. Mad &amp; Lafadz Allah</h4>
            <ul className="space-y-1.5 text-xs leading-relaxed list-disc ml-5">
              <li><span className="tajwid-mad">Mad Wajib / Jaiz (Ungu):</span> huruf yang memiliki tanda bendera/maddah panjang.</li>
              <li><span className="tajwid-allah">Lafadz Allah (Emas):</span> tafkhim (tebal) atau tarqiq (tipis) sesuai harakat sebelumnya.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
