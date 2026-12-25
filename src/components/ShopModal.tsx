import React, { useEffect, useRef, useState } from 'react';
import { EMOTES, EmoteDef, formatRupiah, isEmoteUnlocked } from '../game/emotes';
import {
  NICK_STYLES,
  NickStyleDef,
  canAffordNickStyle,
  isNickStyleUnlocked,
} from '../game/nickStyles';
import {
  CURRENCY_LABELS,
  NinjaSkinDef,
  NinjaSkinId,
  canAffordSkin,
  getAllSkins,
  isSkinUnlocked,
} from '../game/skins';
import { drawNinjaSprite } from '../game/sprites';
import { PlayerProfile } from '../services/authService';
import {
  QrisOrderDoc,
  buyNickStyle,
  buyNinjaSkin,
  equipNickStyle,
  equipNinjaSkin,
  redeemCodeForPlayer,
} from '../services/economyService';
import { QrisTargetItem } from './EmoteBar';
import { StyledNickname } from './StyledNickname';

interface ShopModalProps {
  profile: PlayerProfile | null;
  customSkins?: NinjaSkinDef[];
  myQrisOrders?: QrisOrderDoc[];
  tokenLabel?: string;
  snowActive?: boolean;
  seasonalActive?: boolean;
  onProfilePatched: (patch: Partial<PlayerProfile>) => void;
  onBuyQrisItem?: (item: QrisTargetItem) => void;
  onBuyEmote?: (emote: EmoteDef) => void;
  onPreviewEmote?: (emoteId: EmoteDef['id']) => void;
  onRequireLogin: () => void;
  onClose: () => void;
}

const SkinPreviewCanvas: React.FC<{ skinId: NinjaSkinId; active: boolean }> = ({
  skinId,
  active,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = (ts: number) => {
      const t = ts / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(14, 54, 36, 5);

      drawNinjaSprite(
        ctx,
        32,
        38,
        'left',
        active ? 1.18 : 1.12,
        active ? 1.18 : 1.12,
        0,
        'idle',
        false,
        t,
        skinId
      );

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [skinId, active]);

  return (
    <canvas
      ref={canvasRef}
      width={64}
      height={64}
      className="pixel-canvas mx-auto h-[72px] w-[72px]"
      aria-hidden="true"
    />
  );
};

function currencyColor(currency: NinjaSkinDef['currency']): string {
  if (currency === 'coins') return '#ffd43b';
  if (currency === 'crystals') return '#d0bfff';
  if (currency === 'snowflakes') return '#74c0fc';
  if (currency === 'souls') return '#66d9e8';
  if (currency === 'event_tokens') return '#63e6be';
  if (currency === 'idr') return '#63e6be';
  return '#b8a5cc';
}

export const ShopModal: React.FC<ShopModalProps> = ({
  profile,
  myQrisOrders = [],
  tokenLabel = 'Token',
  snowActive = false,
  seasonalActive = false,
  onProfilePatched,
  onBuyQrisItem,
  onBuyEmote,
  onPreviewEmote,
  onRequireLogin,
  onClose,
}) => {
  const [tab, setTab] = useState<'skins' | 'nickstyles' | 'emotes'>('skins');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [redeemInput, setRedeemInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const coins = profile?.coins ?? 0;
  const crystals = profile?.crystals ?? 0;
  const snowflakes = profile?.snowflakes ?? 0;
  const souls = profile?.souls ?? 0;
  const eventTokens = profile?.eventTokens ?? 0;
  const ownedSkins = profile?.ownedSkins ?? ['default'];
  const ownedEmotes = profile?.ownedEmotes ?? ['wave'];
  const ownedNickStyles = profile?.ownedNickStyles ?? ['default'];
  const equippedSkin: NinjaSkinId = profile?.equippedSkin ?? 'default';
  const equippedNickStyle = profile?.equippedNickStyle ?? 'default';
  const isGM = Boolean(profile?.isGameMaster);
  const allSkins = getAllSkins(false, isGM);
  const gmExclusiveSkin = isGM ? allSkins.find((s) => s.gmOnly) ?? null : null;
  const catalogSkins = allSkins.filter((s) => {
    if (s.gmOnly) return false;
    const alreadyOwned = ownedSkins.includes(s.id) || equippedSkin === s.id;
    // Soul skins stay visible permanently even when Soul Event is turned off.
    if (s.currency === 'snowflakes' && !snowActive && !alreadyOwned && !isGM) return false;
    if (s.currency === 'event_tokens' && !seasonalActive && !alreadyOwned && !isGM) return false;
    return true;
  });

  const handleQrisTrigger = (item: QrisTargetItem) => {
    if (!profile) {
      onRequireLogin();
      return;
    }
    if (onBuyQrisItem) {
      onBuyQrisItem(item);
    } else if (item.itemType === 'emote' && onBuyEmote) {
      const em = EMOTES.find((x) => x.id === item.itemId);
      if (em) onBuyEmote(em);
    }
  };

  const handleSkinAction = async (skin: NinjaSkinDef) => {
    setFeedback(null);
    if (!profile) {
      onRequireLogin();
      return;
    }
    const unlocked = isSkinUnlocked(skin.id, ownedSkins, isGM);
    if (!unlocked && skin.currency === 'idr') {
      handleQrisTrigger({
        itemType: 'skin',
        itemId: skin.id,
        itemName: skin.name,
        description: skin.description,
        priceIdr: skin.price,
        previewNode: (
          <div className="h-12 w-12 overflow-hidden rounded-lg border border-[#d4a359]/50 bg-[#120b1f]">
            <SkinPreviewCanvas skinId={skin.id} active />
          </div>
        ),
      });
      return;
    }

    setBusyId(skin.id);
    try {
      if (unlocked) {
        const patch = await equipNinjaSkin(profile, skin.id);
        onProfilePatched(patch);
        setFeedback({ type: 'ok', text: `Skin ${skin.name} dipakai!` });
      } else {
        const patch = await buyNinjaSkin(profile, skin);
        onProfilePatched(patch);
        setFeedback({ type: 'ok', text: `Berhasil membeli & memakai ${skin.name}!` });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Transaksi gagal.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleNickStyleAction = async (style: NickStyleDef) => {
    setFeedback(null);
    if (!profile) {
      onRequireLogin();
      return;
    }
    const unlocked = isNickStyleUnlocked(style.id, ownedNickStyles, isGM);
    if (!unlocked && style.currency === 'idr') {
      handleQrisTrigger({
        itemType: 'nick_style',
        itemId: style.id,
        itemName: style.name,
        description: style.description,
        priceIdr: style.price,
        previewNode: (
          <div className="rounded-md border border-white/10 bg-[#120b1f] px-2 py-1">
            <StyledNickname
              name={profile.username}
              nickStyleId={style.id}
              className="font-pixel text-[10px]"
            />
          </div>
        ),
      });
      return;
    }

    setBusyId(`ns_${style.id}`);
    try {
      if (unlocked) {
        const patch = await equipNickStyle(profile, style.id);
        onProfilePatched(patch);
        setFeedback({ type: 'ok', text: `Gaya nama "${style.name}" dipakai!` });
      } else {
        const patch = await buyNickStyle(profile, style);
        onProfilePatched(patch);
        setFeedback({ type: 'ok', text: `Berhasil membeli & memakai "${style.name}"!` });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengubah gaya nama.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRedeem = async () => {
    if (!profile) {
      onRequireLogin();
      return;
    }
    if (!redeemInput.trim()) return;
    setRedeeming(true);
    setFeedback(null);
    try {
      const res = await redeemCodeForPlayer(profile, redeemInput);
      onProfilePatched(res.patch);
      setRedeemInput('');
      setFeedback({ type: 'ok', text: `Berhasil! ${res.summary}` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Kode redeem gagal.',
      });
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0614]/86 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Toko Skin, Gaya Nick & Emote Ninja"
    >
      <div className="pixel-panel flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#1a112b]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#d4a359] bg-[#24173b] px-4 py-3">
          <div className="pr-1">
            <h2 className="font-pixel text-sm sm:text-base text-[#ffd43b]">SHOP NINJA</h2>
            <p className="mt-0.5 text-[11px] font-semibold text-[#cbb9d9]">
              Koleksi Skin, Gaya Nama &amp; Emote / Dance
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

        {/* 3 Shop Tabs */}
        <div className="grid grid-cols-3 gap-1 border-b-2 border-[#34224f] bg-[#140d21] p-1.5">
          <button
            type="button"
            onClick={() => setTab('skins')}
            className={`cursor-pointer py-2 text-[11px] sm:text-xs font-bold transition-colors ${
              tab === 'skins'
                ? 'bg-[#d93829] text-[#fff9e6]'
                : 'text-[#cbb9d9] hover:text-white'
            }`}
          >
            SKIN ({catalogSkins.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('nickstyles')}
            className={`cursor-pointer py-2 text-[11px] sm:text-xs font-bold transition-colors ${
              tab === 'nickstyles'
                ? 'bg-[#e67700] text-[#fff9e6]'
                : 'text-[#cbb9d9] hover:text-white'
            }`}
          >
            GAYA NICK ({NICK_STYLES.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('emotes')}
            className={`cursor-pointer py-2 text-[11px] sm:text-xs font-bold transition-colors ${
              tab === 'emotes'
                ? 'bg-[#7048e8] text-[#fff9e6]'
                : 'text-[#cbb9d9] hover:text-white'
            }`}
          >
            EMOTE ({EMOTES.length})
          </button>
        </div>

        {/* Wallet + Redeem bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#34224f] bg-[#140d21] px-4 py-2">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold tabular-nums">
            <span className="text-[#ffd43b]">{coins.toLocaleString('id-ID')} Koin</span>
            <span className="text-[#d0bfff]">{crystals.toLocaleString('id-ID')} Crystal</span>
            <span className="text-[#66d9e8]">👻 {souls.toLocaleString('id-ID')} Soul</span>
            {snowActive && (
              <span className="text-[#74c0fc]">❄ {snowflakes.toLocaleString('id-ID')}</span>
            )}
            {seasonalActive && (
              <span className="text-[#63e6be]">
                ◈ {eventTokens.toLocaleString('id-ID')} {tokenLabel}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={redeemInput}
              onChange={(e) => setRedeemInput(e.target.value.toUpperCase())}
              placeholder="Kode Redeem"
              className="w-28 rounded border border-white/15 bg-[#1e1430] px-2 py-1 text-[11px] font-bold uppercase text-white placeholder:text-white/40"
            />
            <button
              type="button"
              disabled={redeeming}
              onClick={() => void handleRedeem()}
              className="rounded bg-[#2b8a3e] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#37b24d] disabled:opacity-50"
            >
              {redeeming ? '...' : 'KLAIM'}
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`border-b-2 border-[#34224f] px-4 py-2 text-center text-xs font-bold ${
              feedback.type === 'ok'
                ? 'bg-[#123326] text-[#8ce99a]'
                : 'bg-[#3b151e] text-[#ff8787]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* TAB 1: SKINS (Already sorted by rarity: Bawaan → Langka → Epic → Legend) */}
        {tab === 'skins' && (
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4">
            {gmExclusiveSkin && (
              <div className="flex items-center gap-3 border-2 border-[#ff6b6b] bg-gradient-to-r from-[#3a0d16] via-[#261124] to-[#2e1c14] p-2.5 sm:p-3">
                <div className="shrink-0 border border-[#ffd43b]/70 bg-[#1a0a12] p-1">
                  <SkinPreviewCanvas
                    skinId={gmExclusiveSkin.id}
                    active={equippedSkin === gmExclusiveSkin.id}
                  />
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <span className="font-pixel inline-block text-[7px] text-[#ffd43b]">
                    KHUSUS AKUN GM · TERSEMBUNYI DARI PEMAIN LAIN
                  </span>
                  <h3 className="font-pixel mt-0.5 text-[10px] sm:text-xs text-[#fff9e6]">
                    {gmExclusiveSkin.name}
                  </h3>
                  <p className="mt-0.5 text-[10px] leading-tight text-[#f0cfd4]">
                    {gmExclusiveSkin.description}
                  </p>
                  <button
                    type="button"
                    disabled={equippedSkin === gmExclusiveSkin.id || busyId === gmExclusiveSkin.id}
                    onClick={() => void handleSkinAction(gmExclusiveSkin)}
                    className={`pixel-btn font-pixel mt-2 cursor-pointer px-3 py-1.5 text-[8px] sm:text-[9px] whitespace-nowrap ${
                      equippedSkin === gmExclusiveSkin.id
                        ? 'cursor-default bg-[#2d4f38] text-[#b2f2bb]'
                        : 'bg-[#c92a2a] text-[#fff9e6]'
                    }`}
                  >
                    {equippedSkin === gmExclusiveSkin.id
                      ? 'SEDANG DIPAKAI'
                      : busyId === gmExclusiveSkin.id
                        ? '...'
                        : 'PAKAI AVATAR GM'}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
            {catalogSkins.map((skin) => {
              const unlocked = isSkinUnlocked(skin.id, ownedSkins, isGM);
              const equipped = equippedSkin === skin.id;
              const isIdr = skin.currency === 'idr';
              const pendingQris =
                isIdr &&
                myQrisOrders.some(
                  (o) =>
                    o.status === 'pending' &&
                    o.itemType === 'skin' &&
                    o.itemId === skin.id
                );
              const affordable = profile
                ? canAffordSkin(skin, { coins, crystals, snowflakes, souls, eventTokens })
                : false;
              const isLegend = skin.rarity === 'legend';

              return (
                <div
                  key={skin.id}
                  className={`relative flex flex-col justify-between border-2 p-2.5 text-center transition-colors ${
                    equipped
                      ? 'border-[#ffd43b] bg-[#2f2045]'
                      : isIdr
                        ? 'border-[#e6c88a] bg-gradient-to-b from-[#231926] to-[#16101b]'
                        : isLegend
                          ? 'border-[#f59f00] bg-[#241633]'
                          : 'border-[#402d5c] bg-[#1e1430]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="font-pixel text-[7px] leading-tight"
                      style={{ color: isIdr ? '#e6c88a' : skin.rarityColor }}
                    >
                      {isIdr ? 'MEWAH · QRIS' : skin.rarityLabel.toUpperCase()}
                    </span>
                    {skin.yearBadge && (
                      <span className="font-pixel bg-[#c92a2a] px-1 py-0.5 text-[7px] text-[#fff9e6] border border-[#0d0814]">
                        {skin.yearBadge}
                      </span>
                    )}
                  </div>

                  <div className="my-1.5 flex items-center justify-center bg-[#120b1f]/80 py-1 border border-[#32224a]">
                    <SkinPreviewCanvas skinId={skin.id} active={equipped} />
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <h3
                      className="font-pixel text-[9px] sm:text-[10px] leading-snug"
                      style={{ color: isIdr ? '#f3dfa2' : isLegend ? '#ffd43b' : '#fff9e6' }}
                    >
                      {skin.name}
                    </h3>
                    <p className="text-[10px] leading-tight text-[#b8a5cc]">{skin.description}</p>
                  </div>

                  <div className="mt-2 flex flex-col gap-1.5">
                    <div
                      className="text-[11px] font-extrabold tabular-nums"
                      style={{
                        color: unlocked
                          ? '#8ce99a'
                          : pendingQris
                            ? '#ffd43b'
                            : currencyColor(skin.currency),
                      }}
                    >
                      {unlocked
                        ? equipped
                          ? 'SEDANG DIPAKAI'
                          : isGM && skin.id !== 'default' && !ownedSkins.includes(skin.id)
                            ? 'TERBUKA (GM)'
                            : 'DIMILIKI'
                        : pendingQris
                          ? 'MENUNGGU GM'
                          : isIdr
                            ? formatRupiah(skin.price)
                            : `${skin.price} ${
                                skin.currency === 'event_tokens'
                                  ? tokenLabel
                                  : CURRENCY_LABELS[skin.currency]
                              }`}
                    </div>

                    <button
                      type="button"
                      disabled={equipped || busyId === skin.id}
                      onClick={() => void handleSkinAction(skin)}
                      className={`pixel-btn font-pixel w-full cursor-pointer py-2 text-[8px] sm:text-[9px] whitespace-nowrap ${
                        equipped
                          ? 'cursor-default bg-[#2d4f38] text-[#b2f2bb]'
                          : unlocked
                            ? 'bg-[#3b5bdb] text-[#fff9e6]'
                            : !profile
                              ? 'bg-[#493269] text-[#ffe066]'
                              : isIdr
                                ? 'bg-[#0ca678] text-[#fff9e6]'
                                : affordable
                                  ? 'bg-[#d93829] text-[#fff9e6]'
                                  : 'bg-[#2a213d] text-[#8b7d99]'
                      }`}
                    >
                      {busyId === skin.id
                        ? 'PROSES...'
                        : equipped
                          ? 'DIPAKAI'
                          : unlocked
                            ? 'PAKAI'
                            : !profile
                              ? 'MASUK'
                              : isIdr
                                ? pendingQris
                                  ? 'CEK QRIS'
                                  : 'BELI QRIS'
                                : affordable
                                  ? 'BELI'
                                  : 'KURANG'}
                    </button>
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        )}

        {/* TAB 2: NICKNAME STYLES (Solid Coin & 3-Color Gradients) */}
        {tab === 'nickstyles' && (
          <div className="grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto p-3 sm:grid-cols-3 sm:gap-3 sm:p-4">
            {NICK_STYLES.map((style) => {
              const unlocked = isNickStyleUnlocked(style.id, ownedNickStyles, isGM);
              const equipped = equippedNickStyle === style.id;
              const isIdr = style.currency === 'idr';
              const pendingQris =
                isIdr &&
                myQrisOrders.some(
                  (o) =>
                    o.status === 'pending' &&
                    o.itemType === 'nick_style' &&
                    o.itemId === style.id
                );
              const affordable = profile ? canAffordNickStyle(style, coins) : false;

              return (
                <div
                  key={style.id}
                  className={`flex flex-col justify-between border-2 p-3 text-center transition-colors ${
                    equipped
                      ? 'border-[#ffd43b] bg-[#2f2045]'
                      : isIdr
                        ? 'border-[#f08c00]/75 bg-[#23152e]'
                        : 'border-[#402d5c] bg-[#1e1430]'
                  }`}
                >
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-1 text-[7px] font-pixel">
                      <span
                        className={`truncate ${
                          style.kind === 'gradient3' ? 'text-[#ffd43b]' : 'text-[#b8a5cc]'
                        }`}
                      >
                        {style.kind === 'gradient3' ? '3 WARNA' : 'SOLID'}
                      </span>
                      {isIdr && <span className="shrink-0 text-[#63e6be]">QRIS</span>}
                    </div>

                    <div className="flex min-h-[54px] items-center justify-center rounded border border-[#32224a] bg-[#120b1f] px-2 py-2">
                      <StyledNickname
                        name={profile?.username || 'Shinobi'}
                        nickStyleId={style.id}
                        className="font-pixel text-[10px]"
                      />
                    </div>

                    <h3 className="mt-2 font-pixel text-[9px] text-[#fff9db]">{style.name}</h3>
                    <p className="mt-1 text-[10px] leading-tight text-[#b8a5cc]">
                      {style.description}
                    </p>
                  </div>

                  <div className="mt-2.5 flex flex-col gap-1.5">
                    <div
                      className="text-[11px] font-extrabold tabular-nums"
                      style={{
                        color: unlocked
                          ? '#8ce99a'
                          : pendingQris
                            ? '#ffd43b'
                            : isIdr
                              ? '#63e6be'
                              : '#ffd43b',
                      }}
                    >
                      {unlocked
                        ? equipped
                          ? 'SEDANG DIPAKAI'
                          : isGM && style.id !== 'default' && !ownedNickStyles.includes(style.id)
                            ? 'TERBUKA (GM)'
                            : 'DIMILIKI'
                        : pendingQris
                          ? 'MENUNGGU GM'
                          : style.currency === 'free'
                            ? 'GRATIS'
                            : isIdr
                              ? formatRupiah(style.price)
                              : `${style.price} Koin`}
                    </div>

                    <button
                      type="button"
                      disabled={equipped || busyId === `ns_${style.id}`}
                      onClick={() => void handleNickStyleAction(style)}
                      className={`pixel-btn font-pixel w-full cursor-pointer py-2 text-[8px] whitespace-nowrap ${
                        equipped
                          ? 'cursor-default bg-[#2d4f38] text-[#b2f2bb]'
                          : unlocked
                            ? 'bg-[#3b5bdb] text-[#fff9e6]'
                            : !profile
                              ? 'bg-[#493269] text-[#ffe066]'
                              : isIdr
                                ? 'bg-[#0ca678] text-[#fff9e6]'
                                : affordable
                                  ? 'bg-[#e67700] text-[#fff9e6]'
                                  : 'bg-[#2a213d] text-[#8b7d99]'
                      }`}
                    >
                      {busyId === `ns_${style.id}`
                        ? 'PROSES...'
                        : equipped
                          ? 'DIPAKAI'
                          : unlocked
                            ? 'PAKAI'
                            : !profile
                              ? 'MASUK'
                              : isIdr
                                ? pendingQris
                                  ? 'CEK QRIS'
                                  : 'BELI QRIS'
                                : affordable
                                  ? 'BELI'
                                  : 'KURANG'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: EMOTES & DANCE */}
        {tab === 'emotes' && (
          <div className="grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto p-3 sm:grid-cols-3 sm:gap-3 sm:p-4">
            {EMOTES.map((em) => {
              const unlocked = isEmoteUnlocked(em.id, ownedEmotes, isGM);
              const pending = myQrisOrders.some(
                (o) =>
                  o.status === 'pending' &&
                  ((o.itemType === 'emote' && o.itemId === em.id) || o.emoteId === em.id)
              );
              return (
                <div
                  key={em.id}
                  className={`flex flex-col justify-between border-2 p-3 text-center ${
                    unlocked
                      ? 'border-[#63e6be]/60 bg-[#1a2433]'
                      : 'border-[#402d5c] bg-[#1e1430]'
                  }`}
                >
                  <div>
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-white/10 bg-[#120b1f] text-3xl">
                      {em.icon}
                    </div>
                    <h3 className="mt-2 font-pixel text-[9px] text-[#fff9db]">{em.name}</h3>
                    <p className="mt-1 text-[10px] leading-tight text-[#b8a5cc]">
                      {em.description}
                    </p>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    <div
                      className="text-[11px] font-extrabold"
                      style={{
                        color: unlocked ? '#8ce99a' : pending ? '#ffd43b' : '#74c0fc',
                      }}
                    >
                      {unlocked
                        ? 'DIMILIKI'
                        : pending
                          ? 'MENUNGGU GM'
                          : formatRupiah(em.priceIdr)}
                    </div>
                    <div className="flex gap-1.5">
                      {onPreviewEmote && (
                        <button
                          type="button"
                          onClick={() => {
                            onPreviewEmote(em.id);
                          }}
                          className="rounded border border-white/20 bg-white/10 px-2 py-1.5 text-[10px] font-bold text-white"
                        >
                          TES
                        </button>
                      )}
                      {unlocked ? (
                        <span className="flex-1 rounded bg-[#2d4f38] py-1.5 font-pixel text-[8px] text-[#b2f2bb]">
                          SIAP
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            handleQrisTrigger({
                              itemType: 'emote',
                              itemId: em.id,
                              itemName: em.name,
                              description: em.description,
                              priceIdr: em.priceIdr,
                              icon: em.icon,
                            })
                          }
                          className="pixel-btn font-pixel flex-1 cursor-pointer bg-[#7048e8] py-1.5 text-[8px] text-white"
                        >
                          {pending ? 'CEK QRIS' : 'BELI QRIS'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="border-t-2 border-[#34224f] bg-[#140d21] px-4 py-2 text-center text-[10px] font-semibold text-[#b8a5cc]">
          {tab === 'skins'
            ? 'Urutan rarity: Bawaan → Langka → Epic → Legend · Iblis Merah, Iblis Hitam & item QRIS disetujui manual GM'
            : tab === 'nickstyles'
              ? 'Gaya nama tampil di Lobi, Profil, Papan Skor & Chat · Sayap khusus eksklusif Game Master'
              : 'Emote QRIS disetujui manual oleh Game Master · Bisa dipakai di Lobi & Duel!'}
        </div>
      </div>
    </div>
  );
};
