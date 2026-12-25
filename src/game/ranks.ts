export const GAME_MASTER_EMAIL = 'pandurizky377@gmail.com';
export const DUEL_WIN_TROPHIES = 20;
export const DUEL_LOSS_TROPHIES = 10;

export type TitleTierId =
  | 'bronze'
  | 'jade'
  | 'silver'
  | 'crimson'
  | 'amethyst'
  | 'shogun'
  | 'vip'
  | 'chairman'
  | 'ceo'
  | 'gamemaster';

export type SpecialTitleId = 'vip' | 'chairman' | 'ceo';

export const SPECIAL_TITLE_IDS: SpecialTitleId[] = ['vip', 'chairman', 'ceo'];

export interface TitleRankInfo {
  id: TitleTierId;
  label: string;
  minTrophies: number;
  maxTrophies: number | null;
  primary: string;
  secondary: string;
  accent: string;
  glow: string;
  isGameMaster: boolean;
  isSpecialTitle?: boolean;
}

export const TITLE_TIERS: TitleRankInfo[] = [
  {
    id: 'bronze',
    label: 'Pemula Bayangan',
    minTrophies: 0,
    maxTrophies: 39,
    primary: '#a47148',
    secondary: '#5c3a21',
    accent: '#e6be8a',
    glow: 'rgba(164, 113, 72, 0.35)',
    isGameMaster: false,
  },
  {
    id: 'jade',
    label: 'Pendaki Bambu',
    minTrophies: 40,
    maxTrophies: 99,
    primary: '#2b9348',
    secondary: '#14452f',
    accent: '#9ef0b3',
    glow: 'rgba(43, 147, 72, 0.4)',
    isGameMaster: false,
  },
  {
    id: 'silver',
    label: 'Ninja Kilat',
    minTrophies: 100,
    maxTrophies: 179,
    primary: '#48cae4',
    secondary: '#1b3a4b',
    accent: '#e0faff',
    glow: 'rgba(72, 202, 228, 0.45)',
    isGameMaster: false,
  },
  {
    id: 'crimson',
    label: 'Master Dahan',
    minTrophies: 180,
    maxTrophies: 279,
    primary: '#e03131',
    secondary: '#4a1019',
    accent: '#ffd43b',
    glow: 'rgba(224, 49, 49, 0.48)',
    isGameMaster: false,
  },
  {
    id: 'shogun',
    label: 'Shogun Puncak',
    minTrophies: 320,
    maxTrophies: 599,
    primary: '#f59f00',
    secondary: '#4f1b0d',
    accent: '#fff3bf',
    glow: 'rgba(255, 212, 59, 0.55)',
    isGameMaster: false,
  },
  {
    id: 'amethyst',
    label: 'Legenda Rembulan',
    minTrophies: 600,
    maxTrophies: null,
    primary: '#9775fa',
    secondary: '#2b164d',
    accent: '#ffd43b',
    glow: 'rgba(177, 151, 252, 0.65)',
    isGameMaster: false,
  },
];

export const LEGEND_RANK_MIN_TROPHIES = 600;
export const DECAY_FLOOR_TROPHIES = 590;
export const DECAY_PER_DAY_TROPHIES = 15;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export interface InactivityDecayResult {
  newTrophies: number;
  deducted: number;
  daysMissed: number;
}

/**
 * If a player is in Legenda Rembulan (600+ trophies) and has not played for >= 24 hours,
 * deduct 15 trophies per full missed day down to a safe floor of 590 (Shogun Puncak).
 */
export function computeInactivityDecay(
  trophies: number,
  lastPlayedAtMs: number | null | undefined,
  nowMs: number = Date.now()
): InactivityDecayResult {
  const safeTrophies = Math.max(0, Math.floor(Number.isFinite(trophies) ? trophies : 0));
  if (safeTrophies < LEGEND_RANK_MIN_TROPHIES || !lastPlayedAtMs || !Number.isFinite(lastPlayedAtMs)) {
    return { newTrophies: safeTrophies, deducted: 0, daysMissed: 0 };
  }
  const elapsedMs = nowMs - lastPlayedAtMs;
  if (elapsedMs < ONE_DAY_MS) {
    return { newTrophies: safeTrophies, deducted: 0, daysMissed: 0 };
  }
  const daysMissed = Math.floor(elapsedMs / ONE_DAY_MS);
  const newTrophies = Math.max(DECAY_FLOOR_TROPHIES, safeTrophies - daysMissed * DECAY_PER_DAY_TROPHIES);
  return {
    newTrophies,
    deducted: safeTrophies - newTrophies,
    daysMissed,
  };
}

export const SPECIAL_TITLE_RANKS: Record<SpecialTitleId, TitleRankInfo> = {
  vip: {
    id: 'vip',
    label: 'V.I.P',
    minTrophies: 0,
    maxTrophies: null,
    primary: '#20c997',
    secondary: '#0b2e26',
    accent: '#ffe066',
    glow: 'rgba(32, 201, 151, 0.52)',
    isGameMaster: false,
    isSpecialTitle: true,
  },
  chairman: {
    id: 'chairman',
    label: 'Chairman',
    minTrophies: 0,
    maxTrophies: null,
    primary: '#339af0',
    secondary: '#0d2240',
    accent: '#e7f5ff',
    glow: 'rgba(51, 154, 240, 0.54)',
    isGameMaster: false,
    isSpecialTitle: true,
  },
  ceo: {
    id: 'ceo',
    label: 'CEO',
    minTrophies: 0,
    maxTrophies: null,
    primary: '#f03e3e',
    secondary: '#2e0d1a',
    accent: '#ffd43b',
    glow: 'rgba(240, 62, 62, 0.56)',
    isGameMaster: false,
    isSpecialTitle: true,
  },
};

export const GAME_MASTER_RANK: TitleRankInfo = {
  id: 'gamemaster',
  label: 'Game Master',
  minTrophies: 0,
  maxTrophies: null,
  primary: '#ffd43b',
  secondary: '#2b1026',
  accent: '#fff9db',
  glow: 'rgba(255, 212, 59, 0.72)',
  isGameMaster: true,
};

export function isValidSpecialTitle(raw: unknown): raw is SpecialTitleId {
  return raw === 'vip' || raw === 'chairman' || raw === 'ceo';
}

export function isGameMasterAccount(email?: string | null, flag?: boolean): boolean {
  if (flag === true) return true;
  if (!email) return false;
  return email.trim().toLowerCase() === GAME_MASTER_EMAIL;
}

export function getTitleRank(
  trophies: number,
  isGameMaster = false,
  specialTitle?: SpecialTitleId | null
): TitleRankInfo {
  if (isGameMaster) return GAME_MASTER_RANK;
  if (specialTitle && isValidSpecialTitle(specialTitle)) {
    return SPECIAL_TITLE_RANKS[specialTitle];
  }
  const safe = Math.max(0, Math.floor(Number.isFinite(trophies) ? trophies : 0));
  for (let i = TITLE_TIERS.length - 1; i >= 0; i--) {
    if (safe >= TITLE_TIERS[i].minTrophies) {
      return TITLE_TIERS[i];
    }
  }
  return TITLE_TIERS[0];
}

export function applyDuelTrophyDelta(currentTrophies: number, won: boolean): number {
  const safe = Math.max(0, Math.floor(Number.isFinite(currentTrophies) ? currentTrophies : 0));
  if (won) return Math.min(1000000, safe + DUEL_WIN_TROPHIES);
  return Math.max(0, safe - DUEL_LOSS_TROPHIES);
}
