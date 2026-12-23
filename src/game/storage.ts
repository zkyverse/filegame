import { LEADERBOARD_LIMIT, LeaderboardEntry } from './types';
import { rankLeaderboard } from './logic';

const LEADERBOARD_KEY = 'kage_climb_leaderboard_v1';
const LAST_NAME_KEY = 'kage_climb_last_name_v1';
const MUTE_KEY = 'kage_climb_muted_v1';

function isValidEntry(value: unknown): value is LeaderboardEntry {
  if (!value || typeof value !== 'object') return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.name === 'string' &&
    typeof e.score === 'number' &&
    Number.isFinite(e.score) &&
    typeof e.height === 'number' &&
    typeof e.bestCombo === 'number' &&
    (e.biome === 'dusk' || e.biome === 'moonlit' || e.biome === 'crimson') &&
    typeof e.createdAt === 'number'
  );
}

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return rankLeaderboard(parsed.filter(isValidEntry), LEADERBOARD_LIMIT);
  } catch {
    return [];
  }
}

export function saveLeaderboard(entries: LeaderboardEntry[]): void {
  try {
    const ranked = rankLeaderboard(entries, LEADERBOARD_LIMIT);
    window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(ranked));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

export function clearLeaderboard(): void {
  try {
    window.localStorage.removeItem(LEADERBOARD_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadLastPlayerName(): string {
  try {
    return window.localStorage.getItem(LAST_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveLastPlayerName(name: string): void {
  try {
    window.localStorage.setItem(LAST_NAME_KEY, name);
  } catch {
    // Ignore storage errors
  }
}

export function loadMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}
