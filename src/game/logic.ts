import {
  BiomeId,
  BranchSide,
  BranchStyle,
  ClimbResult,
  CoreGameState,
  DUEL_STUN_SECONDS,
  DUEL_SUMMIT_TARGET,
  DifficultyParams,
  GameMode,
  LEADERBOARD_LIMIT,
  LeaderboardEntry,
  RUSH_START_SECONDS,
  RUSH_TIME_BONUS_SECONDS,
  RushLeaderboardEntry,
  SUMMIT_RUSH_TARGET,
  Side,
  TreeSegment,
} from './types';

export const VISIBLE_TREE_BUFFER = 22;
export const SAFE_OPENING_SEGMENTS = 3;
export const COIN_BONUS_POINTS = 5;
export const COIN_MIN_HEIGHT = 15;
export const LOOT_MIN_HEIGHT = 50;

export function createSeededRng(seed: number): () => number {
  let s = (Math.floor(Math.abs(seed)) || 1) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function getBiomeForHeight(height: number): BiomeId {
  if (height >= 120) return 'crimson';
  if (height >= 50) return 'moonlit';
  return 'dusk';
}

export function getDifficultyParams(height: number): DifficultyParams {
  const t = Math.min(1, Math.max(0, height / 150));
  return {
    branchChance: 0.52 + t * 0.36,
    switchChance: 0.42 + t * 0.34,
    coinChance: 0.08,
    comboDuration: Math.max(0.72, 1.45 - t * 0.65),
    windStrength: 0.6 + t * 1.4,
  };
}

export function getComboMultiplier(comboCount: number): number {
  if (comboCount >= 32) return 5;
  if (comboCount >= 20) return 4;
  if (comboCount >= 12) return 3;
  if (comboCount >= 6) return 2;
  return 1;
}

function pickBranchStyle(height: number, rng: () => number): BranchStyle {
  const roll = rng();
  if (height >= 80 && roll < 0.32) return 'thorn';
  if (height >= 20 && roll < 0.22) return 'lantern';
  if (roll < 0.12) return 'lantern';
  return 'leafy';
}

export function generateNextSegment(
  id: number,
  index: number,
  prevBranch: BranchSide,
  rng: () => number = Math.random,
  targetHeight: number | null = null,
  mode: GameMode = 'classic',
  coinMultiplier: number = 1,
  snowActive = false,
  soulActive = false
): TreeSegment {
  const barkVariant = Math.floor(rng() * 4);

  if (index < SAFE_OPENING_SEGMENTS || (targetHeight !== null && index >= targetHeight)) {
    return {
      id,
      index,
      branch: 'none',
      branchStyle: 'leafy',
      coin: null,
      timeBonus: null,
      snowflake: null,
      soul: null,
      barkVariant,
    };
  }

  const diff = getDifficultyParams(index);
  const mustPlaceBranch = prevBranch === 'none';
  const placeBranch = mustPlaceBranch || rng() < diff.branchChance;

  let branch: BranchSide = 'none';
  if (placeBranch) {
    if (prevBranch === 'left' || prevBranch === 'right') {
      const shouldSwitch = rng() < diff.switchChance;
      branch = shouldSwitch ? (prevBranch === 'left' ? 'right' : 'left') : prevBranch;
    } else {
      branch = rng() < 0.5 ? 'left' : 'right';
    }
  }

  let coin: Side | null = null;
  let timeBonus: Side | null = null;
  let snowflake: Side | null = null;
  let soul: Side | null = null;

  // Draw pickup RNG rolls unconditionally so branch layouts NEVER desync across players
  // when coinMultiplier, snowActive, soulActive, or mode differ!
  const safeLaneRoll = rng();
  const coinRoll = rng();
  const snowRoll = rng();
  const soulRoll = rng();

  const safeLane: Side =
    branch === 'left' ? 'right' : branch === 'right' ? 'left' : safeLaneRoll < 0.5 ? 'left' : 'right';

  const effectiveCoinChance = Math.min(0.65, diff.coinChance * coinMultiplier);

  // In Kilat Puncak mode, place challenging +2.5s hourglass pickups periodically on safe lanes!
  // Loot gates: Coins start at 15m, Soul/Snow/Event tokens start at 50m.
  if (mode === 'rush' && index >= 7 && index < (targetHeight ?? 80) - 3 && index % 8 === 0) {
    timeBonus = safeLane;
  } else if (index >= COIN_MIN_HEIGHT && coinRoll < effectiveCoinChance) {
    coin = safeLane;
  } else if (soulActive && index >= LOOT_MIN_HEIGHT && soulRoll < (snowActive ? 0.16 : 0.24)) {
    soul = safeLane;
  } else if (snowActive && index >= LOOT_MIN_HEIGHT && snowRoll < 0.22) {
    snowflake = safeLane;
  }

  return {
    id,
    index,
    branch,
    branchStyle: branch === 'none' ? 'leafy' : pickBranchStyle(index, rng),
    coin,
    timeBonus,
    snowflake,
    soul,
    barkVariant,
  };
}

export function createInitialTree(
  count: number = VISIBLE_TREE_BUFFER,
  rng: () => number = Math.random,
  targetHeight: number | null = null,
  mode: GameMode = 'classic',
  coinMultiplier: number = 1,
  snowActive = false,
  soulActive = false
): { segments: TreeSegment[]; nextSegmentId: number } {
  const segments: TreeSegment[] = [];
  let prevBranch: BranchSide = 'none';
  let id = 1;

  for (let i = 0; i < count; i++) {
    const seg = generateNextSegment(
      id++,
      i,
      prevBranch,
      rng,
      targetHeight,
      mode,
      coinMultiplier,
      snowActive,
      soulActive
    );
    segments.push(seg);
    prevBranch = seg.branch;
  }

  return { segments, nextSegmentId: id };
}

export function getTargetHeightForMode(mode: GameMode): number | null {
  if (mode === 'rush') return SUMMIT_RUSH_TARGET;
  if (mode === 'duel') return DUEL_SUMMIT_TARGET;
  return null;
}

export function createInitialGameState(
  phase: CoreGameState['phase'] = 'title',
  rng: () => number = Math.random,
  mode: GameMode = 'classic',
  customTargetHeight?: number | null,
  coinMultiplier: number = 1,
  snowActive = false,
  soulActive = false
): CoreGameState {
  const targetHeight = customTargetHeight !== undefined ? customTargetHeight : getTargetHeightForMode(mode);
  const { segments, nextSegmentId } = createInitialTree(
    VISIBLE_TREE_BUFFER,
    rng,
    targetHeight,
    mode,
    coinMultiplier,
    snowActive,
    soulActive
  );
  return {
    mode,
    phase,
    playerSide: 'left',
    playerIndex: 0,
    score: 0,
    height: 0,
    targetHeight,
    coins: 0,
    snowflakes: 0,
    souls: 0,
    comboCount: 0,
    comboMultiplier: 1,
    bestCombo: 0,
    comboTimer: 0,
    hitBranchSide: null,
    stunRemaining: 0,
    hitsTaken: 0,
    segments,
    nextSegmentId,
    biome: 'dusk',
    timeElapsed: 0,
    timeRemaining: mode === 'rush' ? RUSH_START_SECONDS : 0,
    bonusTimeCollected: 0,
    timedOut: false,
  };
}

export function attemptClimb(
  state: CoreGameState,
  chosenSide: Side,
  rng: () => number = Math.random,
  coinMultiplier: number = 1,
  snowActive = false,
  soulActive = false
): ClimbResult {
  if (state.phase !== 'playing' || state.stunRemaining > 0) {
    return {
      nextState: state,
      hitBranch: false,
      stunned: false,
      reachedSummit: false,
      collectedCoin: false,
      collectedTimeBonus: false,
      collectedSnowflake: false,
      collectedSoul: false,
      pointsEarned: 0,
      leveledUpCombo: false,
      biomeChanged: false,
    };
  }

  const targetIndex = state.playerIndex + 1;
  const targetSegment = state.segments.find((s) => s.index === targetIndex);

  if (!targetSegment) {
    return {
      nextState: state,
      hitBranch: false,
      stunned: false,
      reachedSummit: false,
      collectedCoin: false,
      collectedTimeBonus: false,
      collectedSnowflake: false,
      collectedSoul: false,
      pointsEarned: 0,
      leveledUpCombo: false,
      biomeChanged: false,
    };
  }

  if (targetSegment.branch === chosenSide) {
    if (state.mode === 'duel') {
      return {
        nextState: {
          ...state,
          playerSide: chosenSide,
          hitBranchSide: chosenSide,
          stunRemaining: DUEL_STUN_SECONDS,
          hitsTaken: state.hitsTaken + 1,
          comboCount: 0,
          comboMultiplier: 1,
          comboTimer: 0,
        },
        hitBranch: true,
        stunned: true,
        reachedSummit: false,
        collectedCoin: false,
        collectedTimeBonus: false,
        collectedSnowflake: false,
        collectedSoul: false,
        pointsEarned: 0,
        leveledUpCombo: false,
        biomeChanged: false,
      };
    }

    return {
      nextState: {
        ...state,
        phase: 'gameover',
        playerSide: chosenSide,
        hitBranchSide: chosenSide,
        hitsTaken: state.hitsTaken + 1,
      },
      hitBranch: true,
      stunned: false,
      reachedSummit: false,
      collectedCoin: false,
      collectedTimeBonus: false,
      collectedSnowflake: false,
      collectedSoul: false,
      pointsEarned: 0,
      leveledUpCombo: false,
      biomeChanged: false,
    };
  }

  const nextHeight = state.height + 1;
  const nextComboCount = state.comboCount + 1;
  const nextMultiplier = getComboMultiplier(nextComboCount);
  const leveledUpCombo = nextMultiplier > state.comboMultiplier;
  const nextBestCombo = Math.max(state.bestCombo, nextComboCount);

  const collectedCoin = targetSegment.coin === chosenSide;
  const collectedTimeBonus = state.mode === 'rush' && targetSegment.timeBonus === chosenSide;
  const collectedSnowflake = targetSegment.snowflake === chosenSide;
  const collectedSoul = targetSegment.soul === chosenSide;
  const basePoints = nextMultiplier;
  const pointsEarned = basePoints + (collectedCoin ? COIN_BONUS_POINTS : 0);

  const nextTimeRemaining = collectedTimeBonus
    ? state.timeRemaining + RUSH_TIME_BONUS_SECONDS
    : state.timeRemaining;
  const nextBonusCollected = collectedTimeBonus
    ? state.bonusTimeCollected + RUSH_TIME_BONUS_SECONDS
    : state.bonusTimeCollected;

  const nextBiome = getBiomeForHeight(nextHeight);
  const biomeChanged = nextBiome !== state.biome;
  const reachedSummit = state.targetHeight !== null && nextHeight >= state.targetHeight;

  let nextSegments = state.segments.map((seg) =>
    (collectedCoin || collectedTimeBonus || collectedSnowflake || collectedSoul) &&
    seg.id === targetSegment.id
      ? {
          ...seg,
          coin: collectedCoin ? null : seg.coin,
          timeBonus: collectedTimeBonus ? null : seg.timeBonus,
          snowflake: collectedSnowflake ? null : seg.snowflake,
          soul: collectedSoul ? null : seg.soul,
        }
      : seg
  );
  nextSegments = nextSegments.filter((seg) => seg.index >= targetIndex - 4);

  let nextSegmentId = state.nextSegmentId;
  while (nextSegments.length < VISIBLE_TREE_BUFFER + 4) {
    const lastSeg = nextSegments[nextSegments.length - 1];
    const newSeg = generateNextSegment(
      nextSegmentId++,
      lastSeg.index + 1,
      lastSeg.branch,
      rng,
      state.targetHeight,
      state.mode,
      coinMultiplier,
      snowActive,
      soulActive
    );
    nextSegments.push(newSeg);
  }

  return {
    nextState: {
      ...state,
      phase: reachedSummit ? 'victory' : 'playing',
      playerSide: chosenSide,
      playerIndex: targetIndex,
      height: nextHeight,
      score: state.score + pointsEarned,
      coins: state.coins + (collectedCoin ? 1 : 0),
      snowflakes: state.snowflakes + (collectedSnowflake ? 1 : 0),
      souls: state.souls + (collectedSoul ? 1 : 0),
      comboCount: nextComboCount,
      comboMultiplier: nextMultiplier,
      bestCombo: nextBestCombo,
      comboTimer: 1,
      hitBranchSide: null,
      segments: nextSegments,
      nextSegmentId,
      biome: nextBiome,
      timeRemaining: nextTimeRemaining,
      bonusTimeCollected: nextBonusCollected,
    },
    hitBranch: false,
    stunned: false,
    reachedSummit,
    collectedCoin,
    collectedTimeBonus,
    collectedSnowflake,
    collectedSoul,
    pointsEarned,
    leveledUpCombo,
    biomeChanged,
  };
}

/**
 * Advances elapsed time, Kilat Puncak countdown, Duel stun recovery, and combo gauge.
 */
export function tickComboTimer(state: CoreGameState, dt: number): CoreGameState {
  if (state.phase !== 'playing') return state;

  const nextElapsed = state.timeElapsed + dt;
  const nextStun = state.stunRemaining > 0 ? Math.max(0, state.stunRemaining - dt) : 0;

  // Kilat Puncak countdown ticks down ONLY after the player makes their first step!
  let nextTimeRemaining = state.timeRemaining;
  let timedOut = false;
  let nextPhase: CoreGameState['phase'] = state.phase;

  if (state.mode === 'rush' && state.height > 0) {
    nextTimeRemaining = Math.max(0, state.timeRemaining - dt);
    if (nextTimeRemaining <= 0) {
      timedOut = true;
      nextPhase = 'gameover';
    }
  }

  if (state.comboTimer <= 0 && state.comboCount === 0) {
    return {
      ...state,
      phase: nextPhase,
      timeElapsed: nextElapsed,
      timeRemaining: nextTimeRemaining,
      timedOut,
      stunRemaining: nextStun,
    };
  }

  const diff = getDifficultyParams(state.height);
  const nextTimer = state.comboTimer - dt / diff.comboDuration;

  if (nextTimer <= 0) {
    return {
      ...state,
      phase: nextPhase,
      timeElapsed: nextElapsed,
      timeRemaining: nextTimeRemaining,
      timedOut,
      stunRemaining: nextStun,
      comboTimer: 0,
      comboCount: 0,
      comboMultiplier: 1,
    };
  }

  return {
    ...state,
    phase: nextPhase,
    timeElapsed: nextElapsed,
    timeRemaining: nextTimeRemaining,
    timedOut,
    stunRemaining: nextStun,
    comboTimer: nextTimer,
  };
}

export function sanitizePlayerName(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9 _-]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 12)
    .trim();
}

export function rankLeaderboard(
  entries: LeaderboardEntry[],
  limit: number = LEADERBOARD_LIMIT
): LeaderboardEntry[] {
  const bestByPlayer = new Map<string, LeaderboardEntry>();
  const sorted = [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.bestCombo !== a.bestCombo) return b.bestCombo - a.bestCombo;
    return a.createdAt - b.createdAt;
  });

  for (const entry of sorted) {
    const key = entry.uid ? `uid:${entry.uid}` : `name:${entry.name.trim().toUpperCase()}`;
    if (!bestByPlayer.has(key)) {
      bestByPlayer.set(key, entry);
    }
  }

  return Array.from(bestByPlayer.values()).slice(0, limit);
}

export function rankRushLeaderboard(
  entries: RushLeaderboardEntry[],
  limit: number = LEADERBOARD_LIMIT
): RushLeaderboardEntry[] {
  const bestByPlayer = new Map<string, RushLeaderboardEntry>();
  const sorted = [...entries].sort((a, b) => {
    if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
    if (b.bestCombo !== a.bestCombo) return b.bestCombo - a.bestCombo;
    return a.createdAt - b.createdAt;
  });

  for (const entry of sorted) {
    const key = entry.uid ? `uid:${entry.uid}` : `name:${entry.name.trim().toUpperCase()}`;
    if (!bestByPlayer.has(key)) {
      bestByPlayer.set(key, entry);
    }
  }

  return Array.from(bestByPlayer.values()).slice(0, limit);
}

export function qualifiesForLeaderboard(
  entries: LeaderboardEntry[],
  score: number,
  limit: number = LEADERBOARD_LIMIT
): boolean {
  if (score <= 0) return false;
  const ranked = rankLeaderboard(entries, limit);
  if (ranked.length < limit) return true;
  return score > ranked[ranked.length - 1].score;
}

export function insertLeaderboardEntry(
  entries: LeaderboardEntry[],
  newEntry: LeaderboardEntry,
  limit: number = LEADERBOARD_LIMIT
): LeaderboardEntry[] {
  return rankLeaderboard([...entries, newEntry], limit);
}
