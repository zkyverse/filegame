// Weekly Top 10 Season Reset (Friday 15:00 WIB) & Balanced Reward Table

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export interface SeasonReward {
  rank: number;
  trophies: number;
  coins: number;
  crystals: number;
}

export interface SeasonArchiveWinner {
  uid: string;
  name: string;
  rank: number;
  value: number; // score for classic, timeMs for rush
  mode: 'classic' | 'rush';
  trophiesAwarded: number;
  coinsAwarded: number;
  crystalsAwarded: number;
}

export interface SeasonArchiveDoc {
  seasonKey: string;
  label: string;
  resetAtMs: number;
  classicWinners: SeasonArchiveWinner[];
  rushWinners: SeasonArchiveWinner[];
}

export interface SeasonClaimDoc {
  id: string;
  seasonKey: string;
  seasonLabel: string;
  uid: string;
  mode: 'classic' | 'rush';
  rank: number;
  trophies: number;
  coins: number;
  crystals: number;
  claimed: boolean;
  createdAtMs: number;
}

/**
 * Returns the UTC timestamp of the most recent Friday 15:00 WIB <= nowMs.
 */
export function getLatestFridayResetMs(nowMs: number): number {
  const shifted = new Date(nowMs + WIB_OFFSET_MS);
  const dow = shifted.getUTCDay(); // 0=Sun .. 5=Fri .. 6=Sat
  const hour = shifted.getUTCHours();
  const min = shifted.getUTCMinutes();
  const sec = shifted.getUTCSeconds();
  const ms = shifted.getUTCMilliseconds();
  const msIntoDay = ((hour * 60 + min) * 60 + sec) * 1000 + ms;
  const startOfWibDayUtc = nowMs - msIntoDay;

  let daysSinceFriday = (dow - 5 + 7) % 7;
  if (daysSinceFriday === 0 && hour < 15) {
    daysSinceFriday = 7;
  }
  return startOfWibDayUtc - daysSinceFriday * DAY_MS + 15 * HOUR_MS;
}

export function getNextFridayResetMs(nowMs: number): number {
  return getLatestFridayResetMs(nowMs) + 7 * DAY_MS;
}

/**
 * Stable season key anchored to the most recent Friday 15:00 WIB reset.
 * Example: "S20261225"
 */
export function getCurrentSeasonKey(nowMs: number = Date.now()): string {
  const resetMs = getLatestFridayResetMs(nowMs);
  const shifted = new Date(resetMs + WIB_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `S${y}${m}${d}`;
}

export function getSeasonLabel(nowMs: number = Date.now()): string {
  const resetMs = getLatestFridayResetMs(nowMs);
  const shifted = new Date(resetMs + WIB_OFFSET_MS);
  const d = shifted.getUTCDate();
  const m = MONTHS_ID[shifted.getUTCMonth()] || 'Jan';
  const y = shifted.getUTCFullYear();
  return `Musim ${d} ${m} ${y}`;
}

export function isSeasonResetDue(
  nowMs: number,
  lastResetSeasonKey?: string | null
): boolean {
  const currentKey = getCurrentSeasonKey(nowMs);
  if (!lastResetSeasonKey) return true;
  return lastResetSeasonKey !== currentKey;
}

export function getSeasonRewardForRank(rank: number): SeasonReward {
  const r = Math.floor(rank);
  if (r === 1) return { rank: 1, trophies: 45, coins: 80, crystals: 8 };
  if (r === 2) return { rank: 2, trophies: 32, coins: 55, crystals: 6 };
  if (r === 3) return { rank: 3, trophies: 24, coins: 40, crystals: 4 };
  if (r === 4 || r === 5) return { rank: r, trophies: 16, coins: 25, crystals: 3 };
  if (r >= 6 && r <= 10) return { rank: r, trophies: 10, coins: 15, crystals: 2 };
  return { rank: r, trophies: 0, coins: 0, crystals: 0 };
}

export const SEASON_REWARD_SUMMARY_ROWS = [
  { label: 'Juara #1', trophies: 45, coins: 80, crystals: 8 },
  { label: 'Juara #2', trophies: 32, coins: 55, crystals: 6 },
  { label: 'Juara #3', trophies: 24, coins: 40, crystals: 4 },
  { label: 'Rank #4–5', trophies: 16, coins: 25, crystals: 3 },
  { label: 'Rank #6–10', trophies: 10, coins: 15, crystals: 2 },
];
