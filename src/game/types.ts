import type { SpecialTitleId } from './ranks';

export type Side = 'left' | 'right';
export type BranchSide = Side | 'none';
export type GameMode = 'classic' | 'rush' | 'duel';
export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover' | 'victory';
export type BiomeId = 'dusk' | 'moonlit' | 'crimson';
export type BranchStyle = 'leafy' | 'lantern' | 'thorn';

export interface TreeSegment {
  id: number;
  index: number;
  branch: BranchSide;
  branchStyle: BranchStyle;
  coin: Side | null;
  timeBonus: Side | null;
  snowflake: Side | null;
  soul?: Side | null;
  barkVariant: number;
}

export interface CoreGameState {
  mode: GameMode;
  phase: GamePhase;
  playerSide: Side;
  playerIndex: number;
  score: number;
  height: number;
  targetHeight: number | null; // 80 for rush, 100 for duel, null for classic endless
  coins: number;
  snowflakes: number;
  souls: number;
  comboCount: number;
  comboMultiplier: number;
  bestCombo: number;
  comboTimer: number; // 0..1 normalized remaining time for combo decay
  hitBranchSide: Side | null;
  stunRemaining: number; // seconds remaining for dizzy stun (duel mode)
  hitsTaken: number;
  segments: TreeSegment[];
  nextSegmentId: number;
  biome: BiomeId;
  timeElapsed: number;
  timeRemaining: number; // countdown seconds for Kilat Puncak
  bonusTimeCollected: number;
  timedOut: boolean;
}

export interface DifficultyParams {
  branchChance: number;
  switchChance: number;
  coinChance: number;
  comboDuration: number; // seconds before combo streak resets
  windStrength: number;
}

export interface ClimbResult {
  nextState: CoreGameState;
  hitBranch: boolean;
  stunned: boolean;
  reachedSummit: boolean;
  collectedCoin: boolean;
  collectedTimeBonus: boolean;
  collectedSnowflake: boolean;
  collectedSoul: boolean;
  pointsEarned: number;
  leveledUpCombo: boolean;
  biomeChanged: boolean;
}

export interface LeaderboardEntry {
  id: string;
  uid?: string;
  name: string;
  score: number;
  height: number;
  bestCombo: number;
  biome: BiomeId;
  title?: string;
  trophies?: number;
  specialTitle?: SpecialTitleId | null;
  isGameMaster?: boolean;
  nickStyle?: string | null;
  createdAt: number;
}

export interface RushLeaderboardEntry {
  id: string;
  uid?: string;
  name: string;
  timeMs: number;
  height: number;
  bestCombo: number;
  title?: string;
  trophies?: number;
  specialTitle?: SpecialTitleId | null;
  isGameMaster?: boolean;
  nickStyle?: string | null;
  createdAt: number;
}

export interface RunSummary {
  mode: GameMode;
  outcome: 'gameover' | 'victory';
  score: number;
  height: number;
  targetHeight: number | null;
  timeMs: number;
  timeRemainingMs: number;
  timedOut: boolean;
  bestCombo: number;
  coins: number;
  snowflakes: number;
  souls: number;
  hitsTaken: number;
  biome: BiomeId;
  hitSide: Side | null;
  isNewBest: boolean;
  qualifiesForBoard: boolean;
}

export interface HudSnapshot {
  mode: GameMode;
  phase: GamePhase;
  score: number;
  bestScore: number;
  height: number;
  targetHeight: number | null;
  timeElapsedMs: number;
  timeRemainingMs: number;
  coins: number;
  snowflakes: number;
  souls: number;
  comboCount: number;
  comboMultiplier: number;
  comboTimer: number;
  stunRemaining: number;
  biome: BiomeId;
  playerSide: Side;
  muted: boolean;
  runSummary: RunSummary | null;
}

export const LEADERBOARD_LIMIT = 20;
export const SUMMIT_RUSH_TARGET = 80;
export const RUSH_START_SECONDS = 18.0;
export const RUSH_TIME_BONUS_SECONDS = 2.5;
export const DUEL_SUMMIT_TARGET = 100;
export const DUEL_STUN_SECONDS = 1.0;

export const MODE_LABELS: Record<GameMode, { title: string; subtitle: string }> = {
  classic: {
    title: 'Bayangan Tanpa Batas',
    subtitle: 'Panjat terus tanpa batas · Kena dahan = Game Over',
  },
  rush: {
    title: 'Kilat Puncak',
    subtitle: `Capai ${SUMMIT_RUSH_TARGET}m sebelum waktu habis · Ambil jam +2.5d`,
  },
  duel: {
    title: 'Duel Kembar',
    subtitle: `Balapan atas-bawah ke ${DUEL_SUMMIT_TARGET}m · Kena dahan pusing 1 detik`,
  },
};

export const BIOME_LABELS: Record<BiomeId, string> = {
  dusk: 'Senja Bambu',
  moonlit: 'Malam Rembulan',
  crimson: 'Bulan Merah',
};

export function formatRaceTime(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const totalSec = Math.floor(clamped / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  const centi = Math.floor((clamped % 1000) / 10);
  return `${min}:${String(sec).padStart(2, '0')}.${String(centi).padStart(2, '0')}`;
}
