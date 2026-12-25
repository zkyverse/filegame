import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Crown,
  Gift,
  Music,
  Palette,
  QrCode,
  Sparkles,
  Trash2,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { BGM_TRACKS } from '../game/audio';
import {
  GlobalEventsConfig,
  GuildMissionConfig,
  SEASONAL_THEME_META,
  SeasonalThemeId,
  formatRemainingDuration,
  isGuildMissionActive,
  isSoulEventActive,
} from '../game/events';
import { SpecialTitleId } from '../game/ranks';
import {
  SEASON_REWARD_SUMMARY_ROWS,
  getCurrentSeasonKey,
  getSeasonLabel,
  isSeasonResetDue,
} from '../game/seasons';
import {
  AURA_OPTIONS,
  CURRENCY_LABELS,
  FACE_OPTIONS,
  HEADGEAR_OPTIONS,
  NinjaSkinDef,
  RARITY_META,
  SCARF_OPTIONS,
  SKIN_PRESETS,
  SkinAuraId,
  SkinCurrency,
  SkinFaceId,
  SkinHeadgearId,
  SkinRarity,
  SkinScarfId,
  getCustomSkins,
  registerCustomSkins,
} from '../game/skins';
import { drawNinjaSprite } from '../game/sprites';
import { formatRupiah } from '../game/emotes';
import {
  BanRecord,
  QrisOrderDoc,
  RedeemCodeDoc,
  SpecialTitleRecord,
  approveQrisOrder,
  assignSpecialTitleByNinjaId,
  banPlayerByNinjaId,
  createRedeemCode,
  deleteCustomSkin,
  deleteRedeemCode,
  executeWeeklySeasonReset,
  gmResetPlayerScoresByNinjaId,
  rejectQrisOrder,
  revokeSpecialTitle,
  saveCustomSkin,
  subscribeAllQrisOrders,
  subscribeBans,
  subscribeRedeemCodes,
  subscribeSpecialTitles,
  toggleCustomSkinActive,
  unbanPlayer,
  updateGlobalEvents,
} from '../services/economyService';

type GmTab = 'events' | 'skins' | 'qris' | 'season' | 'ban' | 'titles';

interface GmPanelModalProps {
  open: boolean;
  eventsConfig: GlobalEventsConfig;
  customSkins: NinjaSkinDef[];
  onClose: () => void;
}

const SkinStudioPreview: React.FC<{ skin: NinjaSkinDef }> = ({ skin }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Temporarily render using direct palette/parts by drawing via custom skin override in preview
    let rafId = 0;
    const start = performance.now();
    const render = (now: number) => {
      const t = (now - start) / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(28, 76, 36, 6);
      ctx.save();
      ctx.scale(1.85, 1.85);
      // Draw sprite directly from global registry using skin.id if saved, else fallback preview
      drawNinjaSprite(ctx, 25, 28, 'left', 1, 1, 0, 'idle', false, t, skin.id);
      ctx.restore();
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [skin]);

  return (
    <canvas
      ref={canvasRef}
      width={92}
      height={92}
      className="mx-auto block rounded-xl border-2 border-[#ffd43b]/45 bg-[#140b24]"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

// Lightweight live canvas preview that renders unsaved studio skin edits instantly
const LiveDraftSkinPreview: React.FC<{ draft: NinjaSkinDef }> = ({ draft }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;
    const start = performance.now();

    const prev = getCustomSkins();
    registerCustomSkins([
      ...prev.filter((s) => s.id !== '__gm_draft__'),
      { ...draft, id: '__gm_draft__', active: true },
    ]);

    const drawDraft = (now: number) => {
      const t = (now - start) / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(28, 78, 36, 6);
      ctx.save();
      ctx.scale(1.9, 1.9);
      drawNinjaSprite(ctx, 24.5, 28, 'left', 1, 1, 0, 'idle', false, t, '__gm_draft__');
      ctx.restore();
      rafId = requestAnimationFrame(drawDraft);
    };

    rafId = requestAnimationFrame(drawDraft);
    return () => {
      cancelAnimationFrame(rafId);
      registerCustomSkins(prev);
    };
  }, [draft]);

  return (
    <canvas
      ref={canvasRef}
      width={96}
      height={96}
      className="mx-auto block rounded-xl border-2 border-[#ffd43b]/55 bg-[#140b24]"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

export const GmPanelModal: React.FC<GmPanelModalProps> = ({
  open,
  eventsConfig,
  customSkins,
  onClose,
}) => {
  const [tab, setTab] = useState<GmTab>('events');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Events state
  const [raidMult, setRaidMult] = useState<3 | 4 | 5>(eventsConfig.coinRaidMultiplier ?? 4);
  const [eventHours, setEventHours] = useState<number>(1);
  const [seasonalTheme, setSeasonalTheme] = useState<SeasonalThemeId>(
    eventsConfig.seasonalEvent?.theme ?? 'ketupat'
  );
  const [seasonalTitle, setSeasonalTitle] = useState(
    eventsConfig.seasonalEvent?.title ?? 'Event Lebaran'
  );
  const [seasonalToken, setSeasonalToken] = useState(
    eventsConfig.seasonalEvent?.tokenName ?? 'Ketupat'
  );
  const [bannerText, setBannerText] = useState(eventsConfig.broadcastBanner?.text ?? '');

  // Guild mission form state
  const [missionTitle, setMissionTitle] = useState(
    eventsConfig.guildMission?.title ?? 'Misi Panjat 5.000m'
  );
  const [missionTarget, setMissionTarget] = useState<number>(
    eventsConfig.guildMission?.targetMeters ?? 5000
  );
  const [missionCoins, setMissionCoins] = useState<number>(
    eventsConfig.guildMission?.rewardCoins ?? 300
  );
  const [missionCrystals, setMissionCrystals] = useState<number>(
    eventsConfig.guildMission?.rewardCrystals ?? 10
  );
  const [missionGuildExp, setMissionGuildExp] = useState<number>(
    eventsConfig.guildMission?.rewardGuildExp ?? 200
  );

  // Studio skin draft
  const [draft, setDraft] = useState<NinjaSkinDef>(() => {
    const p = SKIN_PRESETS[0];
    return {
      id: `evt_${p.key}_${new Date().getFullYear()}`,
      name: p.name,
      rarity: p.rarity,
      rarityLabel: RARITY_META[p.rarity].label,
      rarityColor: RARITY_META[p.rarity].color,
      currency: p.currency,
      price: p.price,
      description: p.description,
      yearBadge: p.yearBadge,
      parts: { ...p.parts },
      palette: { ...p.palette },
      isCustom: true,
      active: true,
    };
  });

  // Live GM subscriptions
  const [qrisOrders, setQrisOrders] = useState<QrisOrderDoc[]>([]);
  const [redeemCodes, setRedeemCodes] = useState<RedeemCodeDoc[]>([]);
  const [bans, setBans] = useState<BanRecord[]>([]);
  const [titles, setTitles] = useState<SpecialTitleRecord[]>([]);

  // Form states
  const [newCode, setNewCode] = useState('KAGE2026');
  const [codeCoins, setCodeCoins] = useState(50);
  const [codeCrystals, setCodeCrystals] = useState(5);
  const [codeSnow, setCodeSnow] = useState(0);
  const [codeSouls, setCodeSouls] = useState(0);
  const [codeTokens, setCodeTokens] = useState(0);
  const [codeSkinId, setCodeSkinId] = useState('');

  const [banId, setBanId] = useState('');
  const [banReason, setBanReason] = useState('Melanggar aturan / cheat');
  const [banHours, setBanHours] = useState<number>(0); // 0 = permanent
  const [resetScoreId, setResetScoreId] = useState('');

  const [titleTargetId, setTitleTargetId] = useState('');
  const [titleType, setTitleType] = useState<SpecialTitleId>('vip');

  useEffect(() => {
    if (!open) return;
    const unsubs = [
      subscribeAllQrisOrders(setQrisOrders),
      subscribeRedeemCodes(setRedeemCodes),
      subscribeBans(setBans),
      subscribeSpecialTitles(setTitles),
    ];
    return () => unsubs.forEach((u) => u());
  }, [open]);

  if (!open) return null;

  const pendingQrisCount = qrisOrders.filter((o) => o.status === 'pending').length;
  const resetDue = isSeasonResetDue(Date.now(), eventsConfig.lastResetSeasonKey);
  const seasonLabel = getSeasonLabel(Date.now());
  const seasonKey = getCurrentSeasonKey(Date.now());

  const flash = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
    window.setTimeout(() => setStatusMsg(null), 4000);
  };

  const applyPreset = (key: string) => {
    const p = SKIN_PRESETS.find((x) => x.key === key) || SKIN_PRESETS[0];
    setDraft({
      id: `evt_${p.key}_${Math.floor(Date.now() / 1000) % 10000}`,
      name: p.name,
      rarity: p.rarity,
      rarityLabel: RARITY_META[p.rarity].label,
      rarityColor: RARITY_META[p.rarity].color,
      currency: p.currency,
      price: p.price,
      description: p.description,
      yearBadge: p.yearBadge,
      parts: { ...p.parts },
      palette: { ...p.palette },
      isCustom: true,
      active: true,
    });
  };

  const handleToggleRaid = async (enable: boolean, manual = false) => {
    setBusy(true);
    try {
      await updateGlobalEvents({
        ...eventsConfig,
        coinRainEnabled: enable,
        coinRaidMultiplier: raidMult,
        coinRainUntilMs: enable && !manual ? Date.now() + eventHours * 3600 * 1000 : null,
      });
      flash('ok', enable ? `Coin Raid ${raidMult}× diaktifkan!` : 'Coin Raid dimatikan.');
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal memperbarui event.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSnow = async (enable: boolean) => {
    setBusy(true);
    try {
      await updateGlobalEvents({
        ...eventsConfig,
        snowEnabled: enable,
        snowUntilMs: null,
      });
      flash('ok', enable ? 'Salju Natal diaktifkan.' : 'Salju Natal dimatikan.');
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal memperbarui salju.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSoul = async (enable: boolean, manual = false) => {
    setBusy(true);
    try {
      await updateGlobalEvents({
        ...eventsConfig,
        soulEnabled: enable,
        soulUntilMs: enable && !manual ? Date.now() + eventHours * 3600 * 1000 : null,
      });
      flash('ok', enable ? 'Event Soul diaktifkan!' : 'Event Soul dimatikan.');
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal memperbarui Event Soul.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSeasonalEvent = async (enable: boolean) => {
    setBusy(true);
    try {
      await updateGlobalEvents({
        ...eventsConfig,
        seasonalEvent: enable
          ? {
              active: true,
              theme: seasonalTheme,
              title: seasonalTitle.trim() || SEASONAL_THEME_META[seasonalTheme].label,
              tokenName: seasonalToken.trim() || SEASONAL_THEME_META[seasonalTheme].tokenDefault,
              untilMs: null,
            }
          : null,
      });
      flash('ok', enable ? `Event ${seasonalTitle} aktif!` : 'Event musiman dimatikan.');
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal menyimpan event musiman.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBanner = async (clear = false) => {
    setBusy(true);
    try {
      await updateGlobalEvents({
        ...eventsConfig,
        broadcastBanner: clear || !bannerText.trim()
          ? null
          : { text: bannerText.trim().slice(0, 140), untilMs: Date.now() + 24 * 3600 * 1000 },
      });
      flash('ok', clear ? 'Banner siaran dihapus.' : 'Banner siaran aktif di lobi!');
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal menyimpan banner.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGuildMission = async (enable: boolean) => {
    setBusy(true);
    try {
      const nextMission: GuildMissionConfig | null = enable
        ? {
            id: `gm_${Date.now()}`,
            active: true,
            title: missionTitle.trim().slice(0, 60) || 'Misi Panjat Bersama',
            targetMeters: Math.max(100, Math.min(1_000_000, Math.floor(missionTarget) || 5000)),
            rewardCoins: Math.max(0, Math.min(10_000, Math.floor(missionCoins) || 0)),
            rewardCrystals: Math.max(0, Math.min(500, Math.floor(missionCrystals) || 0)),
            rewardGuildExp: Math.max(0, Math.min(500, Math.floor(missionGuildExp) || 0)),
            untilMs: null,
          }
        : null;
      await updateGlobalEvents({
        ...eventsConfig,
        guildMission: nextMission,
      });
      flash(
        'ok',
        enable
          ? `Misi Guild "${nextMission!.title}" dimulai!`
          : 'Misi Guild Bareng dimatikan.'
      );
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal mengatur misi guild.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishSkin = async () => {
    setBusy(true);
    try {
      await saveCustomSkin(draft);
      flash('ok', `Skin "${draft.name}" berhasil diterbitkan ke Toko!`);
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal menyimpan skin.');
    } finally {
      setBusy(false);
    }
  };

  const handleSeasonReset = async () => {
    setBusy(true);
    try {
      const res = await executeWeeklySeasonReset(eventsConfig);
      flash(
        'ok',
        `Reset ${res.seasonLabel} selesai! (${res.classicCount} Klasik & ${res.rushCount} Kilat dikirim hadiah)`
      );
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Gagal reset musim.');
    } finally {
      setBusy(false);
    }
  };

  const tabs: Array<{ id: GmTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'events', label: 'Event', icon: <Zap className="h-3.5 w-3.5" /> },
    { id: 'skins', label: 'Studio', icon: <Palette className="h-3.5 w-3.5" /> },
    {
      id: 'qris',
      label: 'QRIS',
      icon: <QrCode className="h-3.5 w-3.5" />,
      badge: pendingQrisCount > 0 ? pendingQrisCount : undefined,
    },
    { id: 'season', label: 'Musim', icon: <Trophy className="h-3.5 w-3.5" /> },
    { id: 'ban', label: 'Ban', icon: <Ban className="h-3.5 w-3.5" /> },
    { id: 'titles', label: 'Gelar', icon: <Crown className="h-3.5 w-3.5" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-2.5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border-2 border-[#ffd43b]/75 bg-[#160b24] shadow-[0_0_45px_rgba(255,212,59,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#ffd43b]/30 bg-gradient-to-r from-[#2e1435] to-[#1d0f31] px-4 py-3">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-[#ffd43b]" />
            <span className="font-pixel text-[10px] tracking-wider text-[#fff3bf]">
              PANEL GAME MASTER
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20"
            aria-label="Tutup Panel GM"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid shrink-0 grid-cols-6 gap-1 border-b border-white/10 bg-[#120820] p-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[9px] font-bold transition ${
                tab === t.id
                  ? 'bg-[#ffd43b]/20 text-[#ffd43b] ring-1 ring-[#ffd43b]/60'
                  : 'text-[#b8a5cc] hover:bg-white/5 hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.badge && (
                <span className="absolute right-1 top-0.5 rounded-full bg-red-500 px-1 text-[8px] text-white">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {statusMsg && (
          <div
            className={`shrink-0 border-b px-3 py-2 text-center text-xs font-semibold ${
              statusMsg.type === 'ok'
                ? 'border-emerald-400/30 bg-emerald-950/70 text-emerald-200'
                : 'border-red-400/30 bg-red-950/70 text-red-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs text-[#f3ecff]">
          {/* TAB 1: EVENTS & RAID */}
          {tab === 'events' && (
            <>
              <div className="rounded-xl border border-[#ffd43b]/30 bg-[#221138] p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-[9px] text-[#ffd43b]">COIN RAID</span>
                  <span className="text-[10px] text-[#cbb6e2]">
                    {eventsConfig.coinRainEnabled ? 'AKTIF' : 'MATI'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {([3, 4, 5] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setRaidMult(m)}
                      className={`flex-1 rounded-lg border py-1.5 font-bold ${
                        raidMult === m
                          ? 'border-[#ffd43b] bg-[#ffd43b]/25 text-[#fff3bf]'
                          : 'border-white/15 bg-black/20 text-[#cbb6e2]'
                      }`}
                    >
                      {m}× Koin
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={48}
                    value={eventHours}
                    onChange={(e) => setEventHours(Math.max(1, Number(e.target.value) || 1))}
                    className="w-20 rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-xs"
                  />
                  <span className="text-[11px] text-[#cbb6e2]">jam</span>
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleRaid(true, false)}
                    className="flex-1 rounded-lg bg-amber-500 py-1.5 font-bold text-[#1a0b24] hover:bg-amber-400"
                  >
                    Aktifkan Timer
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleRaid(true, true)}
                    className="flex-1 rounded-lg border border-amber-400/50 bg-amber-950/60 py-1.5 text-[11px] font-bold text-amber-200"
                  >
                    Hidup Manual
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleRaid(false)}
                    className="flex-1 rounded-lg border border-red-400/40 bg-red-950/60 py-1.5 text-[11px] font-bold text-red-200"
                  >
                    Matikan
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-sky-400/30 bg-[#1a1838] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-[9px] text-sky-300">TEMA SALJU NATAL</span>
                  <span className="text-[10px] text-sky-200">
                    {eventsConfig.snowEnabled ? 'AKTIF' : 'MATI'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleSnow(true)}
                    className="flex-1 rounded-lg bg-sky-500 py-1.5 font-bold text-[#0c1a2e]"
                  >
                    Hidupkan Salju
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleSnow(false)}
                    className="flex-1 rounded-lg border border-white/20 bg-white/10 py-1.5 font-bold"
                  >
                    Matikan
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-cyan-400/35 bg-[#151e36] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-[9px] text-cyan-300">👻 EVENT SOUL</span>
                  <span className="text-[10px] text-cyan-200">
                    {isSoulEventActive(eventsConfig, Date.now()) ? 'AKTIF' : 'MATI'}
                  </span>
                </div>
                <p className="text-[10px] text-cyan-100/80">
                  Memunculkan orb Soul untuk membuka skin Epic &amp; Legend eksklusif (Sutra Noir,
                  Malaikat Cahaya, Roh Biru, Pemburu Jiwa).
                </p>
                <div className="flex items-center gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleSoul(true, false)}
                    className="flex-1 rounded-lg bg-cyan-400 py-1.5 font-bold text-[#0c1f2e]"
                  >
                    Aktifkan {eventHours} Jam
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleSoul(true, true)}
                    className="flex-1 rounded-lg border border-cyan-400/50 bg-cyan-950/60 py-1.5 font-bold text-cyan-200"
                  >
                    Hidup Manual
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleToggleSoul(false)}
                    className="rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-1.5 font-bold text-red-200"
                  >
                    Matikan
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-400/30 bg-[#16232e] p-3 space-y-2">
                <span className="font-pixel text-[9px] text-emerald-300">
                  EVENT MUSIMAN (NO-CODE)
                </span>
                <select
                  value={seasonalTheme}
                  onChange={(e) => {
                    const th = e.target.value as SeasonalThemeId;
                    setSeasonalTheme(th);
                    setSeasonalTitle(SEASONAL_THEME_META[th].label);
                    setSeasonalToken(SEASONAL_THEME_META[th].tokenDefault);
                  }}
                  className="w-full rounded-lg border border-white/15 bg-[#0f1722] px-2.5 py-2 text-xs"
                >
                  {(Object.keys(SEASONAL_THEME_META) as SeasonalThemeId[]).map((k) => (
                    <option key={k} value={k}>
                      {SEASONAL_THEME_META[k].icon} {SEASONAL_THEME_META[k].label}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={seasonalTitle}
                    onChange={(e) => setSeasonalTitle(e.target.value)}
                    placeholder="Judul Event"
                    className="rounded-lg border border-white/15 bg-[#0f1722] px-2 py-1.5 text-xs"
                  />
                  <input
                    value={seasonalToken}
                    onChange={(e) => setSeasonalToken(e.target.value)}
                    placeholder="Nama Token"
                    className="rounded-lg border border-white/15 bg-[#0f1722] px-2 py-1.5 text-xs"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void handleSaveSeasonalEvent(true)}
                    className="flex-1 rounded-lg bg-emerald-500 py-1.5 font-bold text-[#092017]"
                  >
                    Aktifkan Event
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleSaveSeasonalEvent(false)}
                    className="rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-1.5 font-bold text-red-200"
                  >
                    Tutup
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-amber-400/35 bg-[#23192e] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-[9px] text-amber-300">MISI GUILD BARENG</span>
                  <span className="text-[10px] text-amber-200">
                    {isGuildMissionActive(eventsConfig, Date.now()) ? 'AKTIF' : 'MATI'}
                  </span>
                </div>
                <p className="text-[10px] text-[#d6c2ea]">
                  Target panjat kolektif per guild. Hanya anggota yang berkontribusi yang bisa klaim
                  hadiah Koin &amp; Crystal; Guild otomatis mendapat EXP saat target tercapai.
                </p>
                <input
                  value={missionTitle}
                  onChange={(e) => setMissionTitle(e.target.value)}
                  maxLength={60}
                  placeholder="Judul Misi (cth: Misi Panjat 5.000m)"
                  className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs"
                />
                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <label className="space-y-0.5">
                    <span className="text-[#cbb6e2]">Target (meter)</span>
                    <input
                      type="number"
                      min={100}
                      max={1000000}
                      step={500}
                      value={missionTarget}
                      onChange={(e) => setMissionTarget(Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-xs"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[#cbb6e2]">EXP Guild (maks 500)</span>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      step={25}
                      value={missionGuildExp}
                      onChange={(e) => setMissionGuildExp(Math.min(500, Number(e.target.value) || 0))}
                      className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-xs"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[#cbb6e2]">Hadiah Koin</span>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      step={50}
                      value={missionCoins}
                      onChange={(e) => setMissionCoins(Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-xs"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[#cbb6e2]">Hadiah Crystal</span>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      step={1}
                      value={missionCrystals}
                      onChange={(e) => setMissionCrystals(Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-xs"
                    />
                  </label>
                </div>
                {eventsConfig.guildMission && isGuildMissionActive(eventsConfig, Date.now()) && (
                  <div className="rounded-lg border border-amber-300/20 bg-black/25 px-2.5 py-1.5 text-[10px] text-amber-100">
                    Sedang jalan: <strong>{eventsConfig.guildMission.title}</strong> (
                    {eventsConfig.guildMission.targetMeters.toLocaleString('id-ID')}m ·{' '}
                    +{eventsConfig.guildMission.rewardCoins} Koin, +
                    {eventsConfig.guildMission.rewardCrystals} Crystal, +
                    {eventsConfig.guildMission.rewardGuildExp} EXP)
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void handleSaveGuildMission(true)}
                    className="flex-1 rounded-lg bg-amber-500 py-1.5 font-bold text-[#1a0b24] hover:bg-amber-400"
                  >
                    Mulai Misi Baru
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleSaveGuildMission(false)}
                    className="rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-1.5 font-bold text-red-200"
                  >
                    Matikan Misi
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-purple-400/30 bg-[#221138] p-3 space-y-2">
                <span className="font-pixel text-[9px] text-purple-300">BANNER SIARAN LOBI</span>
                <input
                  value={bannerText}
                  onChange={(e) => setBannerText(e.target.value)}
                  maxLength={140}
                  placeholder="Contoh: Coin Raid 5× Malam Ini Jam 20:00 WIB!"
                  className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-2 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void handleSaveBanner(false)}
                    className="flex-1 rounded-lg bg-purple-500 py-1.5 font-bold text-white"
                  >
                    Pasang 24 Jam
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void handleSaveBanner(true)}
                    className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-bold"
                  >
                    Hapus
                  </button>
                </div>
              </div>

              {/* GM Global BGM Track Selector */}
              <div className="rounded-xl border border-indigo-400/35 bg-[#1b1436] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Music className="h-3.5 w-3.5 text-indigo-300" />
                    <span className="font-pixel text-[9px] text-indigo-200">
                      MUSIK LATAR GLOBAL (BGM)
                    </span>
                  </div>
                </div>
                <p className="text-[10px] text-[#cbb6e2]">
                  Pilih lagu yang diputar untuk semua pemain di lobi &amp; permainan.
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {BGM_TRACKS.map((track) => {
                    const active = (eventsConfig.activeBgmId || 'default') === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await updateGlobalEvents({
                              ...eventsConfig,
                              activeBgmId: track.id,
                            });
                            flash('ok', `Musik aktif diganti ke: ${track.label}`);
                          } catch (e) {
                            flash(
                              'err',
                              e instanceof Error ? e.message : 'Gagal mengganti musik.'
                            );
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                          active
                            ? 'border-[#ffd43b] bg-[#ffd43b]/15 text-[#fff3bf]'
                            : 'border-white/15 bg-[#120820] text-[#d6c2ea] hover:border-indigo-300/60'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="truncate text-xs font-bold">{track.label}</div>
                          <div className="truncate text-[10px] text-[#b8a5cc]">
                            {track.subtitle}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                            active
                              ? 'bg-[#ffd43b] text-[#1a0b24]'
                              : 'bg-white/10 text-[#cbb6e2]'
                          }`}
                        >
                          {active ? 'DIPUTAR' : 'PILIH'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: NO-CODE SKIN STUDIO */}
          {tab === 'skins' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {SKIN_PRESETS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => applyPreset(p.key)}
                    className="rounded-md border border-[#ffd43b]/35 bg-[#2a1746] px-2 py-1 text-[10px] font-bold text-[#ffe066] hover:bg-[#3a2161]"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-[#ffd43b]/30 bg-[#221138] p-3">
                <LiveDraftSkinPreview draft={draft} />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <input
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="Nama Skin"
                    className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-xs font-bold"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={draft.rarity}
                      onChange={(e) => {
                        const r = e.target.value as SkinRarity;
                        setDraft({
                          ...draft,
                          rarity: r,
                          rarityLabel: RARITY_META[r].label,
                          rarityColor: RARITY_META[r].color,
                        });
                      }}
                      className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-[11px]"
                    >
                      <option value="rare">Langka</option>
                      <option value="epic">Epic · Event</option>
                      <option value="legend">Legend</option>
                    </select>
                    <input
                      value={draft.yearBadge || ''}
                      onChange={(e) => setDraft({ ...draft, yearBadge: e.target.value })}
                      placeholder="Tahun (2026)"
                      maxLength={6}
                      className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-[11px]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={draft.currency}
                      onChange={(e) =>
                        setDraft({ ...draft, currency: e.target.value as SkinCurrency })
                      }
                      className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-[11px]"
                    >
                      {(
                        ['coins', 'crystals', 'snowflakes', 'souls', 'event_tokens'] as SkinCurrency[]
                      ).map((c) => (
                        <option key={c} value={c}>
                          {CURRENCY_LABELS[c]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      value={draft.price}
                      onChange={(e) =>
                        setDraft({ ...draft, price: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="rounded-lg border border-white/15 bg-[#120820] px-2 py-1 text-[11px]"
                    />
                  </div>
                </div>
              </div>

              {/* Multi-part selectors */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#1f1035] p-3">
                <label className="space-y-1">
                  <span className="text-[10px] text-[#cbb6e2]">Topi / Kepala</span>
                  <select
                    value={draft.parts?.headgear || 'none'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        parts: { ...draft.parts!, headgear: e.target.value as SkinHeadgearId },
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-[11px]"
                  >
                    {HEADGEAR_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] text-[#cbb6e2]">Wajah / Topeng</span>
                  <select
                    value={draft.parts?.face || 'classic'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        parts: { ...draft.parts!, face: e.target.value as SkinFaceId },
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-[11px]"
                  >
                    {FACE_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] text-[#cbb6e2]">Punggung / Syal</span>
                  <select
                    value={draft.parts?.scarf || 'long'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        parts: { ...draft.parts!, scarf: e.target.value as SkinScarfId },
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-[11px]"
                  >
                    {SCARF_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] text-[#cbb6e2]">Aura / Partikel</span>
                  <select
                    value={draft.parts?.aura || 'none'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        parts: { ...draft.parts!, aura: e.target.value as SkinAuraId },
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#120820] px-2 py-1.5 text-[11px]"
                  >
                    {AURA_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Quick color pickers */}
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#1f1035] p-3">
                {(
                  [
                    ['suitMid', 'Baju'],
                    ['suitDark', 'Bayangan'],
                    ['suitRim', 'Sorotan'],
                    ['band', 'Ikat'],
                    ['scarfA', 'Syal 1'],
                    ['scarfB', 'Syal 2'],
                  ] as Array<[keyof NinjaSkinDef['palette'], string]>
                ).map(([k, label]) => (
                  <label key={k} className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="text-[#cbb6e2]">{label}</span>
                    <input
                      type="color"
                      value={draft.palette[k]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          palette: { ...draft.palette, [k]: e.target.value },
                        })
                      }
                      className="h-6 w-8 cursor-pointer rounded border border-white/20 bg-transparent"
                    />
                  </label>
                ))}
              </div>

              <button
                disabled={busy}
                onClick={() => void handlePublishSkin()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 py-2.5 font-pixel text-[10px] text-[#1a0b24] shadow-lg"
              >
                <Sparkles className="h-4 w-4" />
                <span>TERBITKAN SKIN KE TOKO</span>
              </button>

              {customSkins.length > 0 && (
                <div className="space-y-2 border-t border-white/10 pt-2">
                  <div className="font-pixel text-[9px] text-[#cbb6e2]">SKIN KUSTOM AKTIF</div>
                  {customSkins.map((cs) => (
                    <div
                      key={cs.id}
                      className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-[#221138] p-2"
                    >
                      <div className="w-12 shrink-0">
                        <SkinStudioPreview skin={cs} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold text-[#fff9db]">{cs.name}</div>
                        <div className="text-[10px] text-[#cbb6e2]">
                          {cs.price} {CURRENCY_LABELS[cs.currency]} ·{' '}
                          {cs.active !== false ? 'Tampil' : 'Disembunyikan'}
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          void toggleCustomSkinActive(cs.id, cs.active === false)
                        }
                        className="rounded-md border border-white/20 px-2 py-1 text-[10px] font-bold"
                      >
                        {cs.active !== false ? 'Sembunyi' : 'Tampilkan'}
                      </button>
                      <button
                        onClick={() => void deleteCustomSkin(cs.id)}
                        className="rounded-md bg-red-950/70 p-1.5 text-red-300"
                        aria-label="Hapus skin"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: QRIS ORDERS APPROVAL */}
          {tab === 'qris' && (
            <div className="space-y-2">
              {qrisOrders.length === 0 ? (
                <p className="py-8 text-center text-[#b8a5cc]">
                  Belum ada permintaan pembayaran QRIS.
                </p>
              ) : (
                qrisOrders.map((o) => {
                  const typeLabel =
                    o.itemType === 'skin'
                      ? 'SKIN'
                      : o.itemType === 'nick_style'
                        ? 'GAYA NICK'
                        : 'EMOTE';
                  const typeBadgeCls =
                    o.itemType === 'skin'
                      ? 'bg-[#ffd43b]/20 text-[#ffd43b]'
                      : o.itemType === 'nick_style'
                        ? 'bg-pink-400/20 text-pink-200'
                        : 'bg-purple-400/20 text-purple-200';
                  const displayItemName = o.itemName || o.emoteName || o.itemId;
                  return (
                    <div
                      key={o.id}
                      className={`rounded-xl border p-3 ${
                        o.status === 'pending'
                          ? 'border-amber-400/50 bg-amber-950/25'
                          : 'border-white/10 bg-[#221138]/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[8px] font-bold uppercase ${typeBadgeCls}`}
                            >
                              {typeLabel}
                            </span>
                            <span className="font-bold text-[#fff9db]">
                              {o.username} — {displayItemName}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#63e6be]">
                            {formatRupiah(o.amountIdr)} · Catatan: {o.senderNote}
                          </div>
                        </div>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                            o.status === 'pending'
                              ? 'bg-amber-400/20 text-amber-300'
                              : o.status === 'approved'
                                ? 'bg-emerald-400/20 text-emerald-300'
                                : 'bg-red-400/20 text-red-300'
                          }`}
                        >
                          {o.status}
                        </span>
                      </div>
                      {o.status === 'pending' && (
                        <div className="mt-2 flex gap-2">
                          <button
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await approveQrisOrder(o);
                                flash(
                                  'ok',
                                  `${typeLabel} ${displayItemName} dibuka untuk ${o.username}!`
                                );
                              } catch (e) {
                                flash(
                                  'err',
                                  e instanceof Error ? e.message : 'Gagal menyetujui.'
                                );
                              } finally {
                                setBusy(false);
                              }
                            }}
                            className="flex-1 rounded-lg bg-emerald-500 py-1.5 font-bold text-[#092017]"
                          >
                            Setujui &amp; Buka
                          </button>
                          <button
                            onClick={() => void rejectQrisOrder(o.id)}
                            className="rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-1.5 font-bold text-red-200"
                          >
                            Tolak
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 4: SEASON RESET & REDEEM CODES */}
          {tab === 'season' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#ffd43b]/35 bg-[#221138] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-pixel text-[9px] text-[#ffd43b]">
                    RESET MINGGUAN (JUMAT 15:00 WIB)
                  </span>
                  {resetDue && (
                    <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                      SIAP RESET
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#d6c2ea]">
                  Musim aktif: <strong>{seasonLabel}</strong> ({seasonKey}). Tombol di bawah akan
                  membagikan hadiah Top 10 Klasik &amp; Kilat Puncak, mencatat riwayat juara, lalu
                  mereset papan skor.
                </p>
                <div className="grid grid-cols-1 gap-1 rounded-lg bg-[#120820] p-2 text-[10px]">
                  {SEASON_REWARD_SUMMARY_ROWS.map((r) => (
                    <div key={r.label} className="flex justify-between text-[#e5dbff]">
                      <span>{r.label}</span>
                      <span className="text-[#ffd43b]">
                        +{r.trophies} Trofi · +{r.coins} Koin · +{r.crystals} Crystal
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  disabled={busy}
                  onClick={() => void handleSeasonReset()}
                  className="w-full rounded-lg bg-gradient-to-r from-[#9775fa] to-[#ffd43b] py-2 font-pixel text-[9px] text-[#1a0b24]"
                >
                  {busy ? 'MEMPROSES...' : 'RESET MUSIM & BAGIKAN HADIAH'}
                </button>
              </div>

              <div className="rounded-xl border border-emerald-400/30 bg-[#17222d] p-3 space-y-2">
                <div className="flex items-center gap-1.5 font-pixel text-[9px] text-emerald-300">
                  <Gift className="h-3.5 w-3.5" />
                  <span>BUAT KODE REDEEM</span>
                </div>
                <input
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="KODE (cth: LEBARAN26)"
                  className="w-full rounded-lg border border-white/15 bg-[#0f1722] px-2.5 py-1.5 text-xs font-bold uppercase"
                />
                <div className="grid grid-cols-3 gap-1.5 text-[10px] sm:grid-cols-5">
                  <label>
                    Koin
                    <input
                      type="number"
                      value={codeCoins}
                      onChange={(e) => setCodeCoins(Number(e.target.value) || 0)}
                      className="mt-0.5 w-full rounded border border-white/15 bg-[#0f1722] px-1.5 py-1"
                    />
                  </label>
                  <label>
                    Crystal
                    <input
                      type="number"
                      value={codeCrystals}
                      onChange={(e) => setCodeCrystals(Number(e.target.value) || 0)}
                      className="mt-0.5 w-full rounded border border-white/15 bg-[#0f1722] px-1.5 py-1"
                    />
                  </label>
                  <label>
                    Salju
                    <input
                      type="number"
                      value={codeSnow}
                      onChange={(e) => setCodeSnow(Number(e.target.value) || 0)}
                      className="mt-0.5 w-full rounded border border-white/15 bg-[#0f1722] px-1.5 py-1"
                    />
                  </label>
                  <label>
                    Soul
                    <input
                      type="number"
                      value={codeSouls}
                      onChange={(e) => setCodeSouls(Number(e.target.value) || 0)}
                      className="mt-0.5 w-full rounded border border-white/15 bg-[#0f1722] px-1.5 py-1"
                    />
                  </label>
                  <label>
                    Token
                    <input
                      type="number"
                      value={codeTokens}
                      onChange={(e) => setCodeTokens(Number(e.target.value) || 0)}
                      className="mt-0.5 w-full rounded border border-white/15 bg-[#0f1722] px-1.5 py-1"
                    />
                  </label>
                </div>
                <input
                  value={codeSkinId}
                  onChange={(e) => setCodeSkinId(e.target.value)}
                  placeholder="ID Skin hadiah (opsional)"
                  className="w-full rounded-lg border border-white/15 bg-[#0f1722] px-2.5 py-1.5 text-[11px]"
                />
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await createRedeemCode({
                        code: newCode,
                        coins: codeCoins,
                        crystals: codeCrystals,
                        snowflakes: codeSnow,
                        souls: codeSouls,
                        eventTokens: codeTokens,
                        skinId: codeSkinId || null,
                      });
                      flash('ok', `Kode ${newCode.toUpperCase()} siap dipakai!`);
                    } catch (e) {
                      flash('err', e instanceof Error ? e.message : 'Gagal membuat kode.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full rounded-lg bg-emerald-500 py-1.5 font-bold text-[#092017]"
                >
                  Terbitkan Kode
                </button>

                {redeemCodes.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {redeemCodes.map((c) => (
                      <div
                        key={c.code}
                        className="flex items-center justify-between rounded-lg bg-[#0f1722] px-2.5 py-1.5 text-[11px]"
                      >
                        <div>
                          <span className="font-bold text-[#ffd43b]">{c.code}</span>
                          <span className="ml-2 text-[10px] text-[#b8a5cc]">
                            {c.coins}K · {c.crystals}C · {c.snowflakes}S · {c.souls || 0}So · {c.eventTokens}T
                          </span>
                        </div>
                        <button
                          onClick={() => void deleteRedeemCode(c.code)}
                          className="text-red-300 hover:text-red-200"
                          aria-label="Hapus kode"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: BAN & SCORE MODERATION */}
          {tab === 'ban' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-red-400/35 bg-red-950/25 p-3 space-y-2">
                <span className="font-pixel text-[9px] text-red-300">BLOKIR / BAN PEMAIN</span>
                <input
                  value={banId}
                  onChange={(e) => setBanId(e.target.value)}
                  placeholder="ID Ninja target"
                  className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs"
                />
                <input
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Alasan ban"
                  className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs"
                />
                <select
                  value={banHours}
                  onChange={(e) => setBanHours(Number(e.target.value))}
                  className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs"
                >
                  <option value={0}>Permanen</option>
                  <option value={24}>24 Jam</option>
                  <option value={72}>3 Hari</option>
                  <option value={168}>7 Hari</option>
                </select>
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const rec = await banPlayerByNinjaId(
                        banId,
                        banReason,
                        banHours > 0 ? banHours * 3600 * 1000 : null
                      );
                      flash('ok', `${rec.username} diblokir.`);
                      setBanId('');
                    } catch (e) {
                      flash('err', e instanceof Error ? e.message : 'Gagal memblokir.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full rounded-lg bg-red-600 py-1.5 font-bold text-white"
                >
                  Ban Pemain
                </button>
              </div>

              <div className="rounded-xl border border-amber-400/30 bg-[#221138] p-3 space-y-2">
                <span className="font-pixel text-[9px] text-amber-300">
                  RESET SKOR PEMAIN (CHEATER)
                </span>
                <div className="flex gap-2">
                  <input
                    value={resetScoreId}
                    onChange={(e) => setResetScoreId(e.target.value)}
                    placeholder="ID Ninja"
                    className="flex-1 rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const u = await gmResetPlayerScoresByNinjaId(resetScoreId);
                        flash('ok', `Skor Klasik & Kilat ${u} telah dihapus.`);
                        setResetScoreId('');
                      } catch (e) {
                        flash('err', e instanceof Error ? e.message : 'Gagal reset skor.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 font-bold text-[#1a0b24]"
                  >
                    Hapus Skor
                  </button>
                </div>
              </div>

              {bans.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-pixel text-[9px] text-[#cbb6e2]">DAFTAR BAN</div>
                  {bans.map((b) => (
                    <div
                      key={b.uid}
                      className="flex items-center justify-between rounded-lg border border-red-400/25 bg-[#221138] px-3 py-2"
                    >
                      <div>
                        <div className="font-bold text-red-200">{b.username}</div>
                        <div className="text-[10px] text-[#b8a5cc]">
                          {b.reason} ·{' '}
                          {b.untilMs ? formatRemainingDuration(b.untilMs - Date.now()) : 'Permanen'}
                        </div>
                      </div>
                      <button
                        onClick={() => void unbanPlayer(b.uid)}
                        className="rounded-md bg-emerald-600/80 px-2.5 py-1 text-[10px] font-bold text-white"
                      >
                        Buka Ban
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: SPECIAL COSMETIC TITLES */}
          {tab === 'titles' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#ffd43b]/30 bg-[#221138] p-3 space-y-2">
                <span className="font-pixel text-[9px] text-[#ffd43b]">
                  ANGKAT GELAR KOSMETIK
                </span>
                <input
                  value={titleTargetId}
                  onChange={(e) => setTitleTargetId(e.target.value)}
                  placeholder="ID Ninja tujuan"
                  className="w-full rounded-lg border border-white/15 bg-[#120820] px-2.5 py-1.5 text-xs"
                />
                <div className="flex gap-2">
                  {(['vip', 'chairman', 'ceo'] as SpecialTitleId[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setTitleType(st)}
                      className={`flex-1 rounded-lg border py-1.5 text-[11px] font-bold uppercase ${
                        titleType === st
                          ? 'border-[#ffd43b] bg-[#ffd43b]/20 text-[#fff3bf]'
                          : 'border-white/15 bg-black/20 text-[#cbb6e2]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const rec = await assignSpecialTitleByNinjaId(titleTargetId, titleType);
                      flash('ok', `${rec.username} kini bergelar ${titleType.toUpperCase()}!`);
                      setTitleTargetId('');
                    } catch (e) {
                      flash('err', e instanceof Error ? e.message : 'Gagal memberi gelar.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full rounded-lg bg-[#ffd43b] py-1.5 font-bold text-[#1a0b24]"
                >
                  Berikan Gelar
                </button>
              </div>

              <div className="space-y-1.5">
                {titles.map((t) => (
                  <div
                    key={t.uid}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-[#221138] px-3 py-2"
                  >
                    <div>
                      <span className="font-bold text-[#fff9db]">{t.username}</span>
                      <span className="ml-2 rounded bg-[#ffd43b]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#ffd43b]">
                        {t.title}
                      </span>
                    </div>
                    <button
                      onClick={() => void revokeSpecialTitle(t.uid)}
                      className="rounded-md bg-red-950/70 px-2.5 py-1 text-[10px] font-bold text-red-200"
                    >
                      Cabut
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
