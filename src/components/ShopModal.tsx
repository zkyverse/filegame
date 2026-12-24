import React, { useEffect, useRef, useState } from 'react';
import {
  CURRENCY_LABELS,
  NINJA_SKINS,
  NinjaSkinDef,
  NinjaSkinId,
  canAffordSkin,
  isSkinUnlocked,
} from '../game/skins';
import { drawNinjaSprite } from '../game/sprites';
import { PlayerProfile } from '../services/authService';
import { buyNinjaSkin, equipNinjaSkin } from '../services/economyService';

interface ShopModalProps {
  profile: PlayerProfile | null;
  onProfilePatched: (patch: Partial<PlayerProfile>) => void;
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

      // Subtle retro stage pedestal shadow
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
  return '#b8a5cc';
}

export const ShopModal: React.FC<ShopModalProps> = ({
  profile,
  onProfilePatched,
  onRequireLogin,
  onClose,
}) => {
  const [busyId, setBusyId] = useState<NinjaSkinId | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const coins = profile?.coins ?? 0;
  const crystals = profile?.crystals ?? 0;
  const snowflakes = profile?.snowflakes ?? 0;
  const ownedSkins = profile?.ownedSkins ?? ['default'];
  const equippedSkin: NinjaSkinId = profile?.equippedSkin ?? 'default';
  const isGM = Boolean(profile?.isGameMaster);

  const handleAction = async (skin: NinjaSkinDef) => {
    setFeedback(null);
    if (!profile) {
      onRequireLogin();
      return;
    }
    setBusyId(skin.id);
    try {
      const unlocked = isSkinUnlocked(skin.id, ownedSkins, isGM);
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

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0614]/86 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Toko Skin Ninja"
    >
      <div className="pixel-panel flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#1a112b]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#d4a359] bg-[#24173b] px-4 py-3">
          <div className="pr-1">
            <h2 className="font-pixel text-sm sm:text-base text-[#ffd43b]">SHOP SKIN</h2>
            <p className="mt-0.5 text-[11px] font-semibold text-[#cbb9d9]">
              Koleksi ninja eksklusif · Koin, Crystal & Salju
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

        {/* Wallet strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#34224f] bg-[#140d21] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold tabular-nums">
            <span className="flex items-center gap-1.5 text-[#ffd43b]">
              <span className="inline-block h-2.5 w-2.5 bg-[#ffd43b] border border-[#0d0814]" />
              {coins.toLocaleString('id-ID')} Koin
            </span>
            <span className="flex items-center gap-1.5 text-[#d0bfff]">
              <span className="inline-block h-2.5 w-2.5 rotate-45 bg-[#b197fc] border border-[#0d0814]" />
              {crystals.toLocaleString('id-ID')} Crystal
            </span>
            <span className="flex items-center gap-1.5 text-[#74c0fc]">
              <span aria-hidden="true">❄</span>
              {snowflakes.toLocaleString('id-ID')} Salju
            </span>
          </div>
          {isGM && (
            <span className="font-pixel text-[8px] text-[#ffd43b]">
              AKSES GM: SEMUA TERBUKA
            </span>
          )}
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

        {/* Scrollable Skin Grid */}
        <div className="grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto p-3 sm:grid-cols-3 sm:gap-3 sm:p-4">
          {NINJA_SKINS.map((skin) => {
            const unlocked = isSkinUnlocked(skin.id, ownedSkins, isGM);
            const equipped = equippedSkin === skin.id;
            const affordable = profile ? canAffordSkin(skin, { coins, crystals, snowflakes }) : false;
            const isLegend = skin.rarity === 'legend';

            return (
              <div
                key={skin.id}
                className={`relative flex flex-col justify-between border-2 p-2.5 text-center transition-colors ${
                  equipped
                    ? 'border-[#ffd43b] bg-[#2f2045]'
                    : isLegend
                      ? 'border-[#f59f00] bg-[#241633]'
                      : 'border-[#402d5c] bg-[#1e1430]'
                }`}
              >
                {/* Rarity + Optional Event Year Badge */}
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="font-pixel text-[7px] leading-tight"
                    style={{ color: skin.rarityColor }}
                  >
                    {skin.rarityLabel.toUpperCase()}
                  </span>
                  {skin.yearBadge && (
                    <span className="font-pixel bg-[#c92a2a] px-1 py-0.5 text-[7px] text-[#fff9e6] border border-[#0d0814]">
                      {skin.yearBadge}
                    </span>
                  )}
                </div>

                {/* Live Pixel Canvas Preview */}
                <div className="my-1.5 flex items-center justify-center bg-[#120b1f]/80 py-1 border border-[#32224a]">
                  <SkinPreviewCanvas skinId={skin.id} active={equipped} />
                </div>

                <div className="flex flex-col gap-0.5">
                  <h3
                    className="font-pixel text-[9px] sm:text-[10px] leading-snug"
                    style={{ color: isLegend ? '#ffd43b' : '#fff9e6' }}
                  >
                    {skin.name}
                  </h3>
                  <p className="text-[10px] leading-tight text-[#b8a5cc]">{skin.description}</p>
                </div>

                {/* Price or Status */}
                <div className="mt-2 flex flex-col gap-1.5">
                  <div
                    className="text-[11px] font-extrabold tabular-nums"
                    style={{ color: unlocked ? '#8ce99a' : currencyColor(skin.currency) }}
                  >
                    {unlocked
                      ? equipped
                        ? 'SEDANG DIPAKAI'
                        : isGM && skin.id !== 'default' && !ownedSkins.includes(skin.id)
                          ? 'TERBUKA (GM)'
                          : 'DIMILIKI'
                      : `${skin.price} ${CURRENCY_LABELS[skin.currency]}`}
                  </div>

                  <button
                    type="button"
                    disabled={equipped || busyId === skin.id}
                    onClick={() => {
                      void handleAction(skin);
                    }}
                    className={`pixel-btn font-pixel w-full cursor-pointer py-2 text-[8px] sm:text-[9px] whitespace-nowrap ${
                      equipped
                        ? 'cursor-default bg-[#2d4f38] text-[#b2f2bb]'
                        : unlocked
                          ? 'bg-[#3b5bdb] text-[#fff9e6]'
                          : !profile
                            ? 'bg-[#493269] text-[#ffe066]'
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
                            : affordable
                              ? 'BELI'
                              : 'KURANG'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tip footer */}
        <div className="border-t-2 border-[#34224f] bg-[#140d21] px-4 py-2 text-center text-[10px] font-semibold text-[#b8a5cc]">
          Crystal dari menang Duel Kembar (+3) & Kilat Puncak (+1) · Salju ❄ dari Event Salju
        </div>
      </div>
    </div>
  );
};
