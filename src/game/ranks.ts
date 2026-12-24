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
  | 'gamemaster';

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
    id: 'amethyst',
    label: 'Legenda Rembulan',
    minTrophies: 280,
    maxTrophies: 399,
    primary: '#9775fa',
    secondary: '#2b164d',
    accent: '#ffd43b',
    glow: 'rgba(151, 117, 250, 0.5)',
    isGameMaster: false,
  },
  {
    id: 'shogun',
    label: 'Shogun Puncak',
    minTrophies: 400,
    maxTrophies: null,
    primary: '#f59f00',
    secondary: '#4f1b0d',
    accent: '#fff3bf',
    glow: 'rgba(255, 212, 59, 0.55)',
    isGameMaster: false,
  },
];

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

export function isGameMasterAccount(email?: string | null, flag?: boolean): boolean {
  if (flag === true) return true;
  if (!email) return false;
  return email.trim().toLowerCase() === GAME_MASTER_EMAIL;
}

export function getTitleRank(trophies: number, isGameMaster = false): TitleRankInfo {
  if (isGameMaster) return GAME_MASTER_RANK;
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
