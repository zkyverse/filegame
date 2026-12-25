export type SeasonalThemeId = 'none' | 'snow' | 'ketupat' | 'angpao' | 'lentera' | 'merdeka';

export interface SeasonalEventConfig {
  active: boolean;
  title: string;
  theme: SeasonalThemeId;
  tokenName: string;
  untilMs: number | null;
}

export interface BroadcastBannerConfig {
  text: string;
  untilMs: number | null;
}

export interface GuildMissionConfig {
  id: string;
  active: boolean;
  title: string;
  targetMeters: number;
  rewardCoins: number;
  rewardCrystals: number;
  rewardGuildExp: number;
  untilMs: number | null;
}

export interface GlobalEventsConfig {
  coinRainEnabled: boolean;
  coinRainUntilMs: number | null; // null = manual ON until turned OFF
  coinRaidMultiplier?: 3 | 4 | 5;
  snowEnabled: boolean;
  snowUntilMs: number | null; // null = manual ON until turned OFF
  soulEnabled?: boolean;
  soulUntilMs?: number | null; // null = manual ON until turned OFF
  seasonalEvent?: SeasonalEventConfig | null;
  broadcastBanner?: BroadcastBannerConfig | null;
  lastResetSeasonKey?: string | null;
  activeBgmId?: string | null;
  guildMission?: GuildMissionConfig | null;
  updatedAtMs?: number;
}

export interface EffectiveCoinRain {
  active: boolean;
  multiplier: 1 | 2 | 3 | 4 | 5;
  source: 'none' | 'friday_auto' | 'gm';
  endsAtMs: number | null;
}

export const DEFAULT_GLOBAL_EVENTS: GlobalEventsConfig = {
  coinRainEnabled: false,
  coinRainUntilMs: null,
  coinRaidMultiplier: 4,
  snowEnabled: false,
  snowUntilMs: null,
  soulEnabled: false,
  soulUntilMs: null,
  seasonalEvent: null,
  broadcastBanner: null,
  lastResetSeasonKey: null,
  activeBgmId: 'default',
  guildMission: null,
};

export const SEASONAL_THEME_META: Record<
  SeasonalThemeId,
  { label: string; icon: string; tokenDefault: string; accent: string }
> = {
  none: { label: 'Nonaktif', icon: '○', tokenDefault: 'Token', accent: '#b8a5cc' },
  snow: { label: 'Salju Natal', icon: '❄', tokenDefault: 'Salju', accent: '#74c0fc' },
  ketupat: { label: 'Ketupat (Lebaran)', icon: '◈', tokenDefault: 'Ketupat', accent: '#63e6be' },
  angpao: { label: 'Angpao (Imlek)', icon: '🧧', tokenDefault: 'Angpao', accent: '#ff6b6b' },
  lentera: { label: 'Lentera Emas', icon: '🏮', tokenDefault: 'Lentera', accent: '#ffd43b' },
  merdeka: { label: 'Merdeka 17 Agt', icon: '★', tokenDefault: 'Bintang', accent: '#ff8787' },
};

// Indonesia Western Time (WIB = UTC+7)
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface WibParts {
  dayOfWeek: number; // 0=Sun, 5=Fri
  hour: number;
  minute: number;
  second: number;
  msIntoDay: number;
}

export function getWibParts(nowMs: number): WibParts {
  const shifted = new Date(nowMs + WIB_OFFSET_MS);
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  const ms = shifted.getUTCMilliseconds();
  return {
    dayOfWeek: shifted.getUTCDay(),
    hour,
    minute,
    second,
    msIntoDay: ((hour * 60 + minute) * 60 + second) * 1000 + ms,
  };
}

/**
 * Automatic scheduled event: Every Friday 15:00 - 16:00 WIB -> 2x Coin Rain.
 */
export function getFridayAutoCoinRainWindow(nowMs: number): { active: boolean; endsAtMs: number } {
  const wib = getWibParts(nowMs);
  const active = wib.dayOfWeek === 5 && wib.hour === 15;
  const startOfWibDayUtc = nowMs - wib.msIntoDay;
  const endsAtMs = startOfWibDayUtc + 16 * HOUR_MS;
  return { active, endsAtMs };
}

export function isFridayAutoCoinRainActive(nowMs: number): boolean {
  return getFridayAutoCoinRainWindow(nowMs).active;
}

export function getEffectiveCoinRainState(
  config: GlobalEventsConfig,
  nowMs: number
): EffectiveCoinRain {
  const gmActive =
    config.coinRainEnabled &&
    (config.coinRainUntilMs === null || config.coinRainUntilMs > nowMs);

  if (gmActive) {
    const raw = config.coinRaidMultiplier;
    const multiplier: 3 | 4 | 5 = raw === 5 ? 5 : raw === 4 ? 4 : 3;
    return {
      active: true,
      multiplier,
      source: 'gm',
      endsAtMs: config.coinRainUntilMs,
    };
  }

  const fri = getFridayAutoCoinRainWindow(nowMs);
  if (fri.active) {
    return {
      active: true,
      multiplier: 2,
      source: 'friday_auto',
      endsAtMs: fri.endsAtMs,
    };
  }

  return {
    active: false,
    multiplier: 1,
    source: 'none',
    endsAtMs: null,
  };
}

export function isSnowEventActive(config: GlobalEventsConfig, nowMs: number): boolean {
  if (!config.snowEnabled) return false;
  return config.snowUntilMs === null || config.snowUntilMs > nowMs;
}

export function isSoulEventActive(config: GlobalEventsConfig, nowMs: number): boolean {
  if (!config.soulEnabled) return false;
  return config.soulUntilMs === null || config.soulUntilMs === undefined || config.soulUntilMs > nowMs;
}

export function isGuildMissionActive(config: GlobalEventsConfig, nowMs: number): boolean {
  const m = config.guildMission;
  if (!m || !m.active || !m.id || m.targetMeters <= 0) return false;
  return m.untilMs === null || m.untilMs === undefined || m.untilMs > nowMs;
}

export function getEffectiveSeasonalEvent(
  config: GlobalEventsConfig,
  nowMs: number
): { active: boolean; theme: SeasonalThemeId; title: string; tokenName: string; untilMs: number | null } {
  const ev = config.seasonalEvent;
  if (
    ev &&
    ev.active &&
    ev.theme &&
    ev.theme !== 'none' &&
    (ev.untilMs === null || ev.untilMs > nowMs)
  ) {
    return {
      active: true,
      theme: ev.theme,
      title: ev.title || SEASONAL_THEME_META[ev.theme].label,
      tokenName: ev.tokenName || SEASONAL_THEME_META[ev.theme].tokenDefault,
      untilMs: ev.untilMs,
    };
  }
  if (isSnowEventActive(config, nowMs)) {
    return {
      active: true,
      theme: 'snow',
      title: 'Event Salju',
      tokenName: 'Salju',
      untilMs: config.snowUntilMs,
    };
  }
  return {
    active: false,
    theme: 'none',
    title: '',
    tokenName: 'Token',
    untilMs: null,
  };
}

export function isBroadcastBannerActive(
  config: GlobalEventsConfig,
  nowMs: number
): boolean {
  const b = config.broadcastBanner;
  if (!b || !b.text || !b.text.trim()) return false;
  return b.untilMs === null || b.untilMs > nowMs;
}

export function formatRemainingDuration(remainingMs: number): string {
  const safe = Math.max(0, Math.floor(remainingMs / 1000));
  if (safe <= 0) return 'Selesai';
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (days > 0) return `${days}h ${hours}j`;
  if (hours > 0) return `${hours}j ${String(mins).padStart(2, '0')}m`;
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, '0')}d`;
  return `${secs}d`;
}

export function getNextFridayCoinRainText(nowMs: number): string {
  const wib = getWibParts(nowMs);
  if (wib.dayOfWeek === 5 && wib.hour === 15) {
    return 'Sedang berlangsung sekarang (15:00–16:00 WIB)!';
  }
  let daysUntil = (5 - wib.dayOfWeek + 7) % 7;
  if (daysUntil === 0 && wib.hour >= 16) daysUntil = 7;
  const startOfWibDayUtc = nowMs - wib.msIntoDay;
  const nextStartMs = startOfWibDayUtc + daysUntil * DAY_MS + 15 * HOUR_MS;
  return `Berikutnya dalam ${formatRemainingDuration(nextStartMs - nowMs)}`;
}

/**
 * Compresses a gallery image into a small JPEG data URL (max 360px wide, < 42KB)
 * for News attachments inside Firestore.
 */
export function compressNewsPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Pilih file gambar (JPG/PNG/WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca foto dari galeri.'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        const maxW = 360;
        const maxH = 420;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        let dataUrl = canvas.toDataURL('image/jpeg', 0.68);
        if (dataUrl.length > 36000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.45);
        }
        if (dataUrl.length > 44000) {
          // Final proportional shrink if image is unusually detailed
          const s2 = 0.72;
          const c2 = document.createElement('canvas');
          c2.width = Math.max(1, Math.round(w * s2));
          c2.height = Math.max(1, Math.round(h * s2));
          const ctx2 = c2.getContext('2d');
          if (ctx2) {
            ctx2.drawImage(img, 0, 0, c2.width, c2.height);
            dataUrl = c2.toDataURL('image/jpeg', 0.45);
          }
        }
        if (dataUrl.length > 44000) {
          reject(new Error('Ukuran foto terlalu besar. Pilih foto lain.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
