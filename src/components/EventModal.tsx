import React, { useEffect, useState } from 'react';
import {
  DEFAULT_GLOBAL_EVENTS,
  GlobalEventsConfig,
  compressNewsPhotoFile,
  formatRemainingDuration,
  getEffectiveCoinRainState,
  getNextFridayCoinRainText,
  isSnowEventActive,
  isSoulEventActive,
} from '../game/events';
import { SPECIAL_TITLE_IDS, SPECIAL_TITLE_RANKS, SpecialTitleId } from '../game/ranks';
import { PlayerProfile } from '../services/authService';
import {
  NewsItem,
  SpecialTitleRecord,
  assignSpecialTitleByNinjaId,
  deleteNews,
  publishNews,
  revokeSpecialTitle,
  subscribeNews,
  subscribeSpecialTitles,
  updateGlobalEvents,
} from '../services/economyService';
import { TitleCrestBadge } from './TitleCrestBadge';

type EventTab = 'acara' | 'berita' | 'gm_titles';

interface EventModalProps {
  profile: PlayerProfile | null;
  eventsConfig: GlobalEventsConfig;
  onClose: () => void;
}

const DURATION_OPTIONS = [
  { label: 'Manual ON', ms: null as number | null },
  { label: '30m', ms: 30 * 60 * 1000 },
  { label: '1 Jam', ms: 60 * 60 * 1000 },
  { label: '3 Jam', ms: 3 * 60 * 60 * 1000 },
  { label: '1 Hari', ms: 24 * 60 * 60 * 1000 },
];

const NEWS_EXPIRY_OPTIONS = [
  { label: '6 Jam', ms: 6 * 60 * 60 * 1000 },
  { label: '12 Jam', ms: 12 * 60 * 60 * 1000 },
  { label: '1 Hari', ms: 24 * 60 * 60 * 1000 },
  { label: '3 Hari', ms: 3 * 24 * 60 * 60 * 1000 },
  { label: '7 Hari', ms: 7 * 24 * 60 * 60 * 1000 },
];

export const EventModal: React.FC<EventModalProps> = ({
  profile,
  eventsConfig,
  onClose,
}) => {
  const isGM = Boolean(profile?.isGameMaster);
  const [tab, setTab] = useState<EventTab>('acara');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [news, setNews] = useState<NewsItem[]>([]);
  const [titles, setTitles] = useState<SpecialTitleRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // GM news composer state
  const [newsTitle, setNewsTitle] = useState('');
  const [newsBody, setNewsBody] = useState('');
  const [newsDurationMs, setNewsDurationMs] = useState(24 * 60 * 60 * 1000);
  const [newsPhoto, setNewsPhoto] = useState<string | null>(null);

  // GM special title form state
  const [targetNinjaId, setTargetNinjaId] = useState('');
  const [selectedTitle, setSelectedTitle] = useState<SpecialTitleId>('vip');

  // Tick countdown timers smoothly every second
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return subscribeNews(isGM, setNews);
  }, [isGM]);

  useEffect(() => {
    if (!isGM) return;
    return subscribeSpecialTitles(setTitles);
  }, [isGM]);

  const effectiveConfig = eventsConfig || DEFAULT_GLOBAL_EVENTS;
  const coinRain = getEffectiveCoinRainState(effectiveConfig, nowMs);
  const snowActive = isSnowEventActive(effectiveConfig, nowMs);
  const soulActive = isSoulEventActive(effectiveConfig, nowMs);
  const gmCoinActive =
    effectiveConfig.coinRainEnabled &&
    (effectiveConfig.coinRainUntilMs === null || effectiveConfig.coinRainUntilMs > nowMs);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
  };

  const handleSetCoinRain = async (enabled: boolean, durationMs: number | null) => {
    if (!isGM) return;
    setBusy(true);
    setNotice(null);
    try {
      await updateGlobalEvents({
        ...effectiveConfig,
        coinRainEnabled: enabled,
        coinRainUntilMs: enabled && durationMs !== null ? Date.now() + durationMs : null,
      });
      showNotice(
        'ok',
        enabled
          ? `Hujan Koin 3× diaktifkan${durationMs ? ` (${formatRemainingDuration(durationMs)})` : ' (Manual)'}!`
          : 'Hujan Koin GM dimatikan.'
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal mengubah event.');
    } finally {
      setBusy(false);
    }
  };

  const handleSetSnowEvent = async (enabled: boolean, durationMs: number | null) => {
    if (!isGM) return;
    setBusy(true);
    setNotice(null);
    try {
      await updateGlobalEvents({
        ...effectiveConfig,
        snowEnabled: enabled,
        snowUntilMs: enabled && durationMs !== null ? Date.now() + durationMs : null,
      });
      showNotice(
        'ok',
        enabled
          ? `Event & Tema Salju diaktifkan${durationMs ? ` (${formatRemainingDuration(durationMs)})` : ' (Manual)'}!`
          : 'Event & Tema Salju dimatikan.'
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal mengubah tema salju.');
    } finally {
      setBusy(false);
    }
  };

  const handleSetSoulEvent = async (enabled: boolean, durationMs: number | null) => {
    if (!isGM) return;
    setBusy(true);
    setNotice(null);
    try {
      await updateGlobalEvents({
        ...effectiveConfig,
        soulEnabled: enabled,
        soulUntilMs: enabled && durationMs !== null ? Date.now() + durationMs : null,
      });
      showNotice(
        'ok',
        enabled
          ? `Event Soul diaktifkan${durationMs ? ` (${formatRemainingDuration(durationMs)})` : ' (Manual)'}!`
          : 'Event Soul dimatikan.'
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal mengubah Event Soul.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNotice(null);
    try {
      const compressed = await compressNewsPhotoFile(file);
      setNewsPhoto(compressed);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal memproses foto.');
    }
  };

  const handlePublishNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isGM) return;
    setBusy(true);
    setNotice(null);
    try {
      await publishNews({
        title: newsTitle,
        body: newsBody,
        imageDataUrl: newsPhoto,
        durationMs: newsDurationMs,
      });
      setNewsTitle('');
      setNewsBody('');
      setNewsPhoto(null);
      showNotice('ok', 'Berita resmi Game Master berhasil dikirim ke semua pemain!');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal mengirim berita.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteNews = async (id: string) => {
    if (!isGM) return;
    try {
      await deleteNews(id);
      showNotice('ok', 'Berita dihapus.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menghapus berita.');
    }
  };

  const handleAssignTitle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isGM) return;
    setBusy(true);
    setNotice(null);
    try {
      const rec = await assignSpecialTitleByNinjaId(targetNinjaId, selectedTitle);
      setTargetNinjaId('');
      showNotice(
        'ok',
        `${rec.username} diangkat menjadi ${SPECIAL_TITLE_RANKS[rec.title].label}!`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal mengangkat gelar.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeTitle = async (rec: SpecialTitleRecord) => {
    if (!isGM) return;
    setBusy(true);
    setNotice(null);
    try {
      await revokeSpecialTitle(rec.uid);
      showNotice('ok', `Gelar ${SPECIAL_TITLE_RANKS[rec.title].label} dicabut dari ${rec.username}.`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal mencabut gelar.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0614]/86 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Event dan Berita"
    >
      <div className="pixel-panel flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden bg-[#1a112b]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#d4a359] bg-[#24173b] px-4 py-3">
          <div>
            <h2 className="font-pixel text-sm sm:text-base text-[#ffd43b]">
              EVENT & BERITA
            </h2>
            <p className="mt-0.5 text-[11px] font-semibold text-[#cbb9d9]">
              Jadwal acara global & pengumuman resmi Game Master
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn font-pixel cursor-pointer bg-[#362452] px-3 py-1.5 text-[10px] text-[#fff9e6]"
          >
            TUTUP
          </button>
        </div>

        {/* Tabs */}
        <div
          className={`grid border-b-2 border-[#34224f] bg-[#140d21] p-1 ${
            isGM ? 'grid-cols-3 gap-1' : 'grid-cols-2 gap-1'
          }`}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'acara'}
            onClick={() => {
              setTab('acara');
              setNotice(null);
            }}
            className={`font-pixel cursor-pointer py-2 text-[9px] sm:text-[10px] ${
              tab === 'acara'
                ? 'bg-[#d93829] text-[#fff9e6]'
                : 'text-[#cbb9d9] hover:bg-[#2a213d]'
            }`}
          >
            ACARA
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'berita'}
            onClick={() => {
              setTab('berita');
              setNotice(null);
            }}
            className={`font-pixel cursor-pointer py-2 text-[9px] sm:text-[10px] ${
              tab === 'berita'
                ? 'bg-[#d93829] text-[#fff9e6]'
                : 'text-[#cbb9d9] hover:bg-[#2a213d]'
            }`}
          >
            BERITA
          </button>
          {isGM && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'gm_titles'}
              onClick={() => {
                setTab('gm_titles');
                setNotice(null);
              }}
              className={`font-pixel cursor-pointer py-2 text-[9px] sm:text-[10px] ${
                tab === 'gm_titles'
                  ? 'bg-[#f59f00] text-[#140d21]'
                  : 'text-[#ffe066] hover:bg-[#2a213d]'
              }`}
            >
              GELAR GM
            </button>
          )}
        </div>

        {notice && (
          <div
            className={`border-b-2 border-[#34224f] px-4 py-2 text-center text-xs font-bold ${
              notice.type === 'ok'
                ? 'bg-[#123326] text-[#8ce99a]'
                : 'bg-[#3b151e] text-[#ff8787]'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4">
          {/* ==================== ACARA TAB ==================== */}
          {tab === 'acara' && (
            <>
              {/* Coin Rain Event Card */}
              <div
                className={`border-2 p-3 ${
                  coinRain.active
                    ? 'border-[#ffd43b] bg-[#2f230e]'
                    : 'border-[#402d5c] bg-[#1e1430]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-pixel text-[10px] sm:text-[11px] text-[#ffd43b]">
                      HUJAN KOIN ({coinRain.active ? `${coinRain.multiplier}×` : 'NORMAL'})
                    </h3>
                    <p className="mt-1 text-xs font-semibold text-[#f8efd4]">
                      {coinRain.source === 'gm'
                        ? 'Hujan Koin 3× sedang berlangsung! Kumpulkan koin sebanyak mungkin!'
                        : coinRain.source === 'friday_auto'
                          ? 'Hujan Koin Jumat 2× sedang berlangsung! Saatnya berburu koin!'
                          : 'Setiap Jumat pukul 15:00–16:00 WIB, koin muncul 2× lebih banyak!'}
                    </p>
                    <p className="mt-1 text-[11px] font-bold text-[#ffe066]">
                      {coinRain.active
                        ? coinRain.endsAtMs
                          ? `Sisa waktu: ${formatRemainingDuration(coinRain.endsAtMs - nowMs)}`
                          : 'Aktif manual oleh Game Master'
                        : getNextFridayCoinRainText(nowMs)}
                    </p>
                  </div>
                  <span
                    className={`font-pixel shrink-0 px-2 py-1 text-[8px] border border-[#0d0814] ${
                      coinRain.active
                        ? 'bg-[#ffd43b] text-[#140d21]'
                        : 'bg-[#2a213d] text-[#b8a5cc]'
                    }`}
                  >
                    {coinRain.active ? 'AKTIF' : 'OFF'}
                  </span>
                </div>

                {isGM && (
                  <div className="mt-3 border-t border-[#544026] pt-2.5">
                    <p className="font-pixel mb-1.5 text-[8px] text-[#ffe066]">
                      KONTROL GM (3× KOIN):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {DURATION_OPTIONS.map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSetCoinRain(true, opt.ms)}
                          className="pixel-btn font-pixel cursor-pointer bg-[#b37400] px-2 py-1.5 text-[8px] text-[#fff9db]"
                        >
                          {opt.label}
                        </button>
                      ))}
                      {gmCoinActive && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSetCoinRain(false, null)}
                          className="pixel-btn font-pixel cursor-pointer bg-[#c92a2a] px-2 py-1.5 text-[8px] text-[#fff9e6]"
                        >
                          MATIKAN
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Snow Event & Theme Card */}
              <div
                className={`border-2 p-3 ${
                  snowActive
                    ? 'border-[#74c0fc] bg-[#10263b]'
                    : 'border-[#402d5c] bg-[#1e1430]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-pixel text-[10px] sm:text-[11px] text-[#74c0fc]">
                      ❄ EVENT & TEMA SALJU
                    </h3>
                    <p className="mt-1 text-xs font-semibold text-[#f8efd4]">
                      {snowActive
                        ? 'Salju sudah turun! Saatnya kumpulkan keping es ❄ untuk skin Santa Rusa 2026!'
                        : 'Event musiman spesial! Saat salju turun, kumpulkan keping es ❄ untuk membuka skin Santa Rusa 2026.'}
                    </p>
                    <p className="mt-1 text-[11px] font-bold text-[#a5d8ff]">
                      {snowActive
                        ? effectiveConfig.snowUntilMs
                          ? `Sisa waktu: ${formatRemainingDuration(effectiveConfig.snowUntilMs - nowMs)}`
                          : 'Aktif manual oleh Game Master'
                        : 'Menunggu diaktifkan oleh Game Master'}
                    </p>
                  </div>
                  <span
                    className={`font-pixel shrink-0 px-2 py-1 text-[8px] border border-[#0d0814] ${
                      snowActive
                        ? 'bg-[#74c0fc] text-[#0c2238]'
                        : 'bg-[#2a213d] text-[#b8a5cc]'
                    }`}
                  >
                    {snowActive ? 'AKTIF' : 'OFF'}
                  </span>
                </div>

                {isGM && (
                  <div className="mt-3 border-t border-[#2d4e6e] pt-2.5">
                    <p className="font-pixel mb-1.5 text-[8px] text-[#a5d8ff]">
                      KONTROL GM (TEMA SALJU):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {DURATION_OPTIONS.map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSetSnowEvent(true, opt.ms)}
                          className="pixel-btn font-pixel cursor-pointer bg-[#1971c2] px-2 py-1.5 text-[8px] text-[#fff9e6]"
                        >
                          {opt.label}
                        </button>
                      ))}
                      {snowActive && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSetSnowEvent(false, null)}
                          className="pixel-btn font-pixel cursor-pointer bg-[#c92a2a] px-2 py-1.5 text-[8px] text-[#fff9e6]"
                        >
                          MATIKAN
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Soul Event Card */}
              <div
                className={`border-2 p-3 ${
                  soulActive
                    ? 'border-[#66d9e8] bg-[#0f2633]'
                    : 'border-[#402d5c] bg-[#1e1430]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-pixel text-[10px] sm:text-[11px] text-[#66d9e8]">
                      👻 EVENT SOUL
                    </h3>
                    <p className="mt-1 text-xs font-semibold text-[#f8efd4]">
                      {soulActive
                        ? 'Event Soul aktif! Kumpulkan orb Soul 👻 untuk membuka skin Iblis, Malaikat, & Roh Biru!'
                        : 'Event spesial untuk mengumpulkan Soul 👻 dan membuka skin Epic & Legend eksklusif.'}
                    </p>
                    <p className="mt-1 text-[11px] font-bold text-[#99e9f2]">
                      {soulActive
                        ? effectiveConfig.soulUntilMs
                          ? `Sisa waktu: ${formatRemainingDuration(effectiveConfig.soulUntilMs - nowMs)}`
                          : 'Aktif manual oleh Game Master'
                        : 'Menunggu diaktifkan oleh Game Master'}
                    </p>
                  </div>
                  <span
                    className={`font-pixel shrink-0 px-2 py-1 text-[8px] border border-[#0d0814] ${
                      soulActive
                        ? 'bg-[#66d9e8] text-[#0c2238]'
                        : 'bg-[#2a213d] text-[#b8a5cc]'
                    }`}
                  >
                    {soulActive ? 'AKTIF' : 'OFF'}
                  </span>
                </div>

                {isGM && (
                  <div className="mt-3 border-t border-[#265066] pt-2.5">
                    <p className="font-pixel mb-1.5 text-[8px] text-[#99e9f2]">
                      KONTROL GM (EVENT SOUL):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {DURATION_OPTIONS.map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSetSoulEvent(true, opt.ms)}
                          className="pixel-btn font-pixel cursor-pointer bg-[#0b7285] px-2 py-1.5 text-[8px] text-[#e3fafc]"
                        >
                          {opt.label}
                        </button>
                      ))}
                      {soulActive && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSetSoulEvent(false, null)}
                          className="pixel-btn font-pixel cursor-pointer bg-[#c92a2a] px-2 py-1.5 text-[8px] text-[#fff9e6]"
                        >
                          MATIKAN
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ==================== BERITA TAB ==================== */}
          {tab === 'berita' && (
            <>
              {/* GM Composer */}
              {isGM && (
                <form
                  onSubmit={(e) => {
                    void handlePublishNews(e);
                  }}
                  className="flex flex-col gap-2 border-2 border-[#f59f00] bg-[#241633] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-[9px] text-[#ffd43b]">
                      TULIS BERITA RESMI
                    </span>
                    <TitleCrestBadge trophies={0} isGameMaster compact showTrophies={false} />
                  </div>
                  <input
                    type="text"
                    value={newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    maxLength={80}
                    placeholder="Judul berita..."
                    className="border-2 border-[#4d356b] bg-[#140d21] px-2.5 py-1.5 text-xs text-[#fff9e6] placeholder:text-[#8b7d99]"
                  />
                  <textarea
                    value={newsBody}
                    onChange={(e) => setNewsBody(e.target.value)}
                    maxLength={600}
                    rows={3}
                    placeholder="Isi pengumuman untuk semua pemain..."
                    className="resize-none border-2 border-[#4d356b] bg-[#140d21] px-2.5 py-1.5 text-xs text-[#fff9e6] placeholder:text-[#8b7d99]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="pixel-btn font-pixel cursor-pointer bg-[#362452] px-2.5 py-1.5 text-[8px] text-[#ffe066]">
                      {newsPhoto ? 'GANTI FOTO' : '+ FOTO GALERI'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          void handlePickPhoto(e);
                        }}
                      />
                    </label>
                    <select
                      value={newsDurationMs}
                      onChange={(e) => setNewsDurationMs(Number(e.target.value))}
                      className="border-2 border-[#4d356b] bg-[#140d21] px-2 py-1 text-[11px] font-bold text-[#ffd43b]"
                    >
                      {NEWS_EXPIRY_OPTIONS.map((opt) => (
                        <option key={opt.ms} value={opt.ms}>
                          Hapus otomatis: {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {newsPhoto && (
                    <div className="relative flex items-center gap-2 border border-[#4d356b] bg-[#140d21] p-1.5">
                      <img
                        src={newsPhoto}
                        alt="Pratinjau foto berita"
                        className="max-h-24 w-auto max-w-[140px] object-contain bg-[#120b1f] border border-[#d4a359]"
                      />
                      <button
                        type="button"
                        onClick={() => setNewsPhoto(null)}
                        className="font-pixel text-[8px] text-[#ff8787] underline cursor-pointer"
                      >
                        Hapus Foto
                      </button>
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="pixel-btn font-pixel w-full cursor-pointer bg-[#d93829] py-2 text-[9px] text-[#fff9e6]"
                  >
                    {busy ? 'MENGIRIM...' : 'KIRIM BERITA'}
                  </button>
                </form>
              )}

              {/* Automatic Friday Coin Rain Schedule Announcement */}
              <div className="border-2 border-[#d4a359] bg-[#2a1f10] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-pixel text-[9px] text-[#ffd43b]">
                    JADWAL OTOMATIS · JUMAT
                  </span>
                  <span
                    className={`font-pixel px-1.5 py-0.5 text-[7px] border border-[#0d0814] ${
                      coinRain.source === 'friday_auto'
                        ? 'bg-[#ffd43b] text-[#140d21]'
                        : 'bg-[#3d2f18] text-[#ffe066]'
                    }`}
                  >
                    {coinRain.source === 'friday_auto' ? 'BERLANGSUNG' : 'TIAP JUMAT'}
                  </span>
                </div>
                <h4 className="mt-1.5 text-sm font-extrabold text-[#fff9e6]">
                  Hujan Koin Rutin (2× Lebih Banyak)
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#f8efd4]">
                  Setiap hari Jumat pukul <strong className="text-[#ffd43b]">15:00 – 16:00 WIB</strong>, koin otomatis muncul 2× lebih banyak di seluruh mode permainan!
                </p>
                <p className="mt-1 text-[10px] font-bold text-[#ffe066]">
                  {getNextFridayCoinRainText(nowMs)}
                </p>
              </div>

              {/* GM News Posts */}
              {news.length === 0 ? (
                <p className="py-4 text-center text-xs font-semibold text-[#b8a5cc]">
                  Belum ada berita tambahan dari Game Master.
                </p>
              ) : (
                news.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col gap-2 border-2 border-[#4d356b] bg-[#1e1430] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <TitleCrestBadge trophies={0} isGameMaster compact showTrophies={false} />
                      <div className="flex items-center gap-2">
                        {item.expiresAtMs > 0 && (
                          <span className="text-[10px] font-bold text-[#b8a5cc]">
                            Sisa {formatRemainingDuration(item.expiresAtMs - nowMs)}
                          </span>
                        )}
                        {isGM && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteNews(item.id)}
                            className="font-pixel cursor-pointer bg-[#3b151e] px-1.5 py-1 text-[7px] text-[#ff8787]"
                          >
                            HAPUS
                          </button>
                        )}
                      </div>
                    </div>
                    <h4 className="text-sm font-extrabold text-[#fff9e6]">{item.title}</h4>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-[#e5dbff]">
                      {item.body}
                    </p>
                    {item.imageDataUrl && (
                      <img
                        src={item.imageDataUrl}
                        alt={item.title}
                        className="mt-1 max-h-96 h-auto w-full object-contain bg-[#120b1f] border-2 border-[#d4a359]"
                      />
                    )}
                  </article>
                ))
              )}
            </>
          )}

          {/* ==================== GM-ONLY SPECIAL TITLES TAB ==================== */}
          {tab === 'gm_titles' && isGM && (
            <>
              <form
                onSubmit={(e) => {
                  void handleAssignTitle(e);
                }}
                className="flex flex-col gap-2.5 border-2 border-[#f59f00] bg-[#241633] p-3"
              >
                <p className="font-pixel text-[9px] text-[#ffd43b]">
                  ANGKAT GELAR KOSMETIK
                </p>
                <p className="text-[11px] leading-snug text-[#cbb9d9]">
                  Gelar ini <strong className="text-[#fff9e6]">hanya tampilan ukiran mewah</strong> tanpa hak akses Game Master.
                </p>
                <input
                  type="text"
                  value={targetNinjaId}
                  onChange={(e) => setTargetNinjaId(e.target.value)}
                  maxLength={20}
                  placeholder="Masukkan ID Ninja (tanpa @)..."
                  className="border-2 border-[#4d356b] bg-[#140d21] px-2.5 py-2 text-xs text-[#fff9e6] placeholder:text-[#8b7d99]"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  {SPECIAL_TITLE_IDS.map((tid) => {
                    const active = selectedTitle === tid;
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => setSelectedTitle(tid)}
                        className={`font-pixel cursor-pointer border-2 py-2 text-[9px] ${
                          active
                            ? 'border-[#ffd43b] bg-[#362452] text-[#fff9e6]'
                            : 'border-[#402d5c] bg-[#140d21] text-[#b8a5cc]'
                        }`}
                      >
                        {SPECIAL_TITLE_RANKS[tid].label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-center py-1">
                  <TitleCrestBadge
                    trophies={0}
                    specialTitle={selectedTitle}
                    showTrophies={false}
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="pixel-btn font-pixel w-full cursor-pointer bg-[#f59f00] py-2.5 text-[9px] text-[#140d21]"
                >
                  {busy ? 'MEMPROSES...' : 'ANGKAT GELAR'}
                </button>
              </form>

              <div className="flex flex-col gap-2">
                <p className="font-pixel text-[9px] text-[#ffe066]">
                  PEMEGANG GELAR AKTIF ({titles.length})
                </p>
                {titles.length === 0 ? (
                  <p className="border-2 border-[#34224f] bg-[#1e1430] p-3 text-center text-xs text-[#b8a5cc]">
                    Belum ada pemain yang diberi gelar khusus.
                  </p>
                ) : (
                  titles.map((rec) => (
                    <div
                      key={rec.uid}
                      className="flex flex-wrap items-center justify-between gap-2 border-2 border-[#402d5c] bg-[#1e1430] p-2.5"
                    >
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-extrabold text-[#fff9e6]">
                          {rec.username}
                        </span>
                        <TitleCrestBadge
                          trophies={0}
                          specialTitle={rec.title}
                          compact
                          showTrophies={false}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRevokeTitle(rec)}
                        className="pixel-btn font-pixel cursor-pointer bg-[#c92a2a] px-2.5 py-1.5 text-[8px] text-[#fff9e6]"
                      >
                        BERHENTIKAN
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
