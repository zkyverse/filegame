import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COIN_BONUS_POINTS,
  SAFE_OPENING_SEGMENTS,
  attemptClimb,
  createInitialGameState,
  createInitialTree,
  createSeededRng,
  getBiomeForHeight,
  getComboMultiplier,
  getDifficultyParams,
  insertLeaderboardEntry,
  qualifiesForLeaderboard,
  rankLeaderboard,
  rankRushLeaderboard,
  sanitizePlayerName,
  tickComboTimer,
} from './logic';
import { DUEL_STUN_SECONDS, LeaderboardEntry, RushLeaderboardEntry } from './types';
import { applyDuelTrophyDelta, getTitleRank, isGameMasterAccount } from './ranks';
import { DEFAULT_GLOBAL_EVENTS, getEffectiveCoinRainState, isSnowEventActive } from './events';
import { NINJA_SKINS, canAffordSkin, getNinjaSkin, isSkinUnlocked } from './skins';

function seededRng(seed: number): () => number {
  return createSeededRng(seed);
}

test('initial tree has safe opening segments with no branches', () => {
  const { segments } = createInitialTree(30, seededRng(42));
  for (let i = 0; i < SAFE_OPENING_SEGMENTS; i++) {
    assert.equal(segments[i].branch, 'none', `segment ${i} must be branch-free`);
  }
});

test('two duel trees built from the same seed are strictly identical', () => {
  const a = createInitialTree(40, createSeededRng(99999), 100);
  const b = createInitialTree(40, createSeededRng(99999), 100);
  assert.deepEqual(
    a.segments.map((s) => s.branch),
    b.segments.map((s) => s.branch)
  );
});

test('generated tree is always solvable over 1,000 segments', () => {
  const rng = seededRng(1337);
  let state = createInitialGameState('playing', rng, 'classic');

  for (let step = 0; step < 1000; step++) {
    const nextSeg = state.segments.find((s) => s.index === state.playerIndex + 1);
    assert.ok(nextSeg, `next segment ${state.playerIndex + 1} must exist`);
    const safeSide = nextSeg.branch === 'left' ? 'right' : 'left';
    const result = attemptClimb(state, safeSide, rng);
    assert.equal(result.hitBranch, false);
    assert.equal(result.nextState.phase, 'playing');
    assert.equal(result.nextState.height, step + 1);
    state = result.nextState;
  }

  assert.equal(state.height, 1000);
  assert.ok(state.score >= 1000);
});

test('hitting a branch triggers gameover in classic mode', () => {
  const rng = seededRng(7);
  let state = createInitialGameState('playing', rng, 'classic');
  while (true) {
    const nextSeg = state.segments.find((s) => s.index === state.playerIndex + 1)!;
    if (nextSeg.branch === 'left' || nextSeg.branch === 'right') {
      const hitResult = attemptClimb(state, nextSeg.branch, rng);
      assert.equal(hitResult.hitBranch, true);
      assert.equal(hitResult.stunned, false);
      assert.equal(hitResult.nextState.phase, 'gameover');
      assert.equal(hitResult.nextState.hitBranchSide, nextSeg.branch);
      break;
    }
    state = attemptClimb(state, 'left', rng).nextState;
  }
});

test('hitting a branch in DUEL mode stuns for 1 second instead of gameover and blocks climbing while dizzy', () => {
  const rng = seededRng(123);
  let state = createInitialGameState('playing', rng, 'duel', 100);
  while (true) {
    const nextSeg = state.segments.find((s) => s.index === state.playerIndex + 1)!;
    if (nextSeg.branch === 'left' || nextSeg.branch === 'right') {
      const hitResult = attemptClimb(state, nextSeg.branch, rng);
      assert.equal(hitResult.hitBranch, true);
      assert.equal(hitResult.stunned, true);
      assert.equal(hitResult.nextState.phase, 'playing');
      assert.equal(hitResult.nextState.stunRemaining, DUEL_STUN_SECONDS);
      assert.equal(hitResult.nextState.hitsTaken, 1);

      // Blocked during stun
      const blocked = attemptClimb(hitResult.nextState, nextSeg.branch === 'left' ? 'right' : 'left', rng);
      assert.equal(blocked.nextState.height, hitResult.nextState.height);

      // Recovers after 1.0s
      const recovered = tickComboTimer(hitResult.nextState, 1.05);
      assert.equal(recovered.stunRemaining, 0);
      const safe = attemptClimb(recovered, nextSeg.branch === 'left' ? 'right' : 'left', rng);
      assert.equal(safe.nextState.height, hitResult.nextState.height + 1);
      break;
    }
    state = attemptClimb(state, 'left', rng).nextState;
  }
});

test('Kilat Puncak rush mode triggers victory on reaching summit height', () => {
  const rng = seededRng(55);
  let state = createInitialGameState('playing', rng, 'rush', 10);
  for (let i = 0; i < 10; i++) {
    const nextSeg = state.segments.find((s) => s.index === state.playerIndex + 1)!;
    const safeSide = nextSeg.branch === 'left' ? 'right' : 'left';
    const res = attemptClimb(state, safeSide, rng);
    state = res.nextState;
    if (i === 9) {
      assert.equal(res.reachedSummit, true);
      assert.equal(state.phase, 'victory');
    }
  }
});

test('Kilat Puncak countdown ticks after first move, adds bonus time on pickup, and ends on timeout', () => {
  const rng = seededRng(9);
  let state = createInitialGameState('playing', rng, 'rush', 80);
  const startRemaining = state.timeRemaining;
  assert.ok(startRemaining > 0);

  // Before first step, countdown stays paused
  const idle = tickComboTimer(state, 2);
  assert.equal(idle.timeRemaining, startRemaining);

  // Place a timeBonus pickup on segment 1 safe lane
  const seg1 = state.segments.find((s) => s.index === 1)!;
  seg1.branch = 'none';
  seg1.timeBonus = 'right';

  const res = attemptClimb(state, 'right', rng);
  assert.equal(res.collectedTimeBonus, true);
  assert.ok(res.nextState.timeRemaining > startRemaining);
  state = res.nextState;

  // Countdown ticks down once moving
  const ticked = tickComboTimer(state, 3);
  assert.ok(ticked.timeRemaining < state.timeRemaining);
  assert.equal(ticked.phase, 'playing');

  // Exhausting timer triggers timeout gameover
  const expired = tickComboTimer(ticked, 100);
  assert.equal(expired.timeRemaining, 0);
  assert.equal(expired.timedOut, true);
  assert.equal(expired.phase, 'gameover');
});

test('collecting a coin awards bonus points and increments coin counter', () => {
  const state = createInitialGameState('playing', seededRng(1));
  const target = state.segments.find((s) => s.index === 1)!;
  target.branch = 'none';
  target.coin = 'right';

  const result = attemptClimb(state, 'right', seededRng(2));
  assert.equal(result.collectedCoin, true);
  assert.equal(result.nextState.coins, 1);
  assert.equal(result.pointsEarned, 1 + COIN_BONUS_POINTS);
});

test('combo multiplier scales and decays on timer without killing the player', () => {
  assert.equal(getComboMultiplier(0), 1);
  assert.equal(getComboMultiplier(6), 2);
  assert.equal(getComboMultiplier(12), 3);
  assert.equal(getComboMultiplier(20), 4);
  assert.equal(getComboMultiplier(32), 5);

  let state = createInitialGameState('playing', seededRng(1));
  for (let i = 0; i < 6; i++) {
    const nextSeg = state.segments.find((s) => s.index === state.playerIndex + 1)!;
    const safeSide = nextSeg.branch === 'left' ? 'right' : 'left';
    state = attemptClimb(state, safeSide, seededRng(i + 10)).nextState;
  }
  assert.equal(state.comboMultiplier, 2);
  const decayed = tickComboTimer(state, 5);
  assert.equal(decayed.phase, 'playing');
  assert.equal(decayed.comboCount, 0);
});

test('biome progression and rush leaderboard ranking work accurately', () => {
  assert.equal(getBiomeForHeight(0), 'dusk');
  assert.equal(getBiomeForHeight(50), 'moonlit');
  assert.equal(getBiomeForHeight(120), 'crimson');
  assert.ok(getDifficultyParams(150).branchChance > getDifficultyParams(0).branchChance);

  const rush: RushLeaderboardEntry[] = [
    { id: 'slow', name: 'A', timeMs: 32500, height: 80, bestCombo: 10, createdAt: 1 },
    { id: 'fast', name: 'B', timeMs: 18200, height: 80, bestCombo: 35, createdAt: 2 },
  ];
  const rankedRush = rankRushLeaderboard(rush);
  assert.equal(rankedRush[0].id, 'fast');

  const classic: LeaderboardEntry[] = Array.from({ length: 12 }, (_, idx) => ({
    id: `id-${idx}`,
    name: `N${idx}`,
    score: idx === 11 ? 500 : idx * 20,
    height: idx * 5,
    bestCombo: idx,
    biome: 'dusk',
    createdAt: 1000 + idx,
  }));
  const ranked = rankLeaderboard(classic, 10);
  assert.equal(ranked.length, 10);
  assert.equal(ranked[0].score, 500);
  assert.equal(qualifiesForLeaderboard(ranked, 999), true);
  assert.equal(insertLeaderboardEntry(ranked, { id: 'x', name: 'X', score: 999, height: 100, bestCombo: 10, biome: 'crimson', createdAt: 9999 })[0].id, 'x');
});

test('sanitizePlayerName strips unsafe symbols and trims', () => {
  assert.equal(sanitizePlayerName('  kage!@#  '), 'KAGE');
  assert.equal(sanitizePlayerName('   '), '');
});

test('Duel Kembar trophies (+20 win / -10 loss, min 0), title tiers, and Game Master email', () => {
  assert.equal(applyDuelTrophyDelta(0, true), 20);
  assert.equal(applyDuelTrophyDelta(20, true), 40);
  assert.equal(applyDuelTrophyDelta(20, false), 10);
  assert.equal(applyDuelTrophyDelta(5, false), 0);

  assert.equal(getTitleRank(0).label, 'Pemula Bayangan');
  assert.equal(getTitleRank(40).label, 'Pendaki Bambu');
  assert.equal(getTitleRank(100).label, 'Ninja Kilat');
  assert.equal(getTitleRank(180).label, 'Master Dahan');
  assert.equal(getTitleRank(280).label, 'Legenda Rembulan');
  assert.equal(getTitleRank(400).label, 'Shogun Puncak');

  assert.equal(isGameMasterAccount('pandurizky377@gmail.com'), true);
  assert.equal(isGameMasterAccount('PANDURIZKY377@GMAIL.COM'), true);
  assert.equal(isGameMasterAccount('other@gmail.com'), false);
  assert.equal(getTitleRank(0, true).label, 'Game Master');
  assert.equal(getTitleRank(0, true).isGameMaster, true);
});

test('leaderboards deduplicate per player and retain only personal best (400->300 stays 400, 400->405 updates)', () => {
  const classicEntries: LeaderboardEntry[] = [
    { id: 'a1', uid: 'uid-a', name: 'SI A', score: 400, height: 80, bestCombo: 10, biome: 'moonlit', title: 'Ninja Kilat', createdAt: 1 },
    { id: 'a2', uid: 'uid-a', name: 'SI A', score: 300, height: 60, bestCombo: 8, biome: 'dusk', title: 'Ninja Kilat', createdAt: 2 },
    { id: 'b1', uid: 'uid-b', name: 'SI B', score: 250, height: 50, bestCombo: 5, biome: 'dusk', title: 'Pemula Bayangan', createdAt: 3 },
    { id: 'b2', name: 'si b', score: 210, height: 42, bestCombo: 4, biome: 'dusk', createdAt: 4 },
  ];
  const ranked1 = rankLeaderboard(classicEntries, 10);
  // SI A keeps 400; SI B has uid-b and a legacy entry without uid
  assert.equal(ranked1.filter((e) => e.uid === 'uid-a').length, 1);
  assert.equal(ranked1[0].score, 400);

  // Now SI A scores 405 -> replaces 400 with 405
  const updated = insertLeaderboardEntry(ranked1, {
    id: 'a3',
    uid: 'uid-a',
    name: 'SI A',
    score: 405,
    height: 82,
    bestCombo: 12,
    biome: 'moonlit',
    title: 'Master Dahan',
    createdAt: 5,
  });
  assert.equal(updated.filter((e) => e.uid === 'uid-a').length, 1);
  assert.equal(updated[0].score, 405);
  assert.equal(updated[0].title, 'Master Dahan');

  // Rush keeps only fastest timeMs per player
  const rushEntries: RushLeaderboardEntry[] = [
    { id: 'r1', uid: 'uid-x', name: 'X', timeMs: 25000, height: 80, bestCombo: 10, createdAt: 1 },
    { id: 'r2', uid: 'uid-x', name: 'X', timeMs: 31000, height: 80, bestCombo: 9, createdAt: 2 },
    { id: 'r3', uid: 'uid-x', name: 'X', timeMs: 21500, height: 80, bestCombo: 15, createdAt: 3 },
    { id: 'r4', name: 'LEGACY', timeMs: 28000, height: 80, bestCombo: 8, createdAt: 4 },
    { id: 'r5', name: 'legacy', timeMs: 24000, height: 80, bestCombo: 11, createdAt: 5 },
  ];
  const rankedRush = rankRushLeaderboard(rushEntries, 10);
  assert.equal(rankedRush.length, 2);
  assert.equal(rankedRush[0].timeMs, 21500);
  assert.equal(rankedRush[1].timeMs, 24000);
});

import {
  GUILD_WAR_WIN_EXP,
  computeGuildWarScore,
  createEmptyWarRounds,
  formatGuildTag,
  getExpiredChatMessageIds,
  getGuildLevelInfo,
  isGuildOfficer,
  isSameSenderAsPrevious,
  makeFriendPairId,
  matchesGuildSearch,
  sanitizeGuildTag,
} from './guild';

test('guild EXP level curve, war 3-0 / 2-1 scoring, and helpers work accurately', () => {
  const lv1 = getGuildLevelInfo(0);
  assert.equal(lv1.level, 1);
  assert.equal(lv1.nextLevelExp, 100);

  const lv2 = getGuildLevelInfo(GUILD_WAR_WIN_EXP); // 120 EXP -> Lv.2 with 20/150
  assert.equal(lv2.level, 2);
  assert.equal(lv2.currentExp, 20);
  assert.equal(lv2.nextLevelExp, 150);

  const lv3 = getGuildLevelInfo(260); // 100 + 150 = 250 -> Lv.3 with 10/200
  assert.equal(lv3.level, 3);
  assert.equal(lv3.currentExp, 10);

  assert.equal(isGuildOfficer('leader'), true);
  assert.equal(isGuildOfficer('co_leader'), true);
  assert.equal(isGuildOfficer('member'), false);
  assert.equal(makeFriendPairId('uidB', 'uidA'), 'uidA_uidB');
  assert.equal(sanitizeGuildTag(' kage!#1 '), 'KAGE1');

  const r30 = createEmptyWarRounds().map((r) => ({ ...r, winnerGuildId: 'gA' }));
  const sum30 = computeGuildWarScore(r30, 'gA', 'gB');
  assert.equal(sum30.scoreA, 3);
  assert.equal(sum30.scoreB, 0);
  assert.equal(sum30.isComplete, true);
  assert.equal(sum30.winnerSide, 'A');

  const r21 = createEmptyWarRounds().map((r, i) => ({
    ...r,
    winnerGuildId: i === 1 ? 'gB' : 'gA',
  }));
  const sum21 = computeGuildWarScore(r21, 'gA', 'gB');
  assert.equal(sum21.scoreA, 2);
  assert.equal(sum21.scoreB, 1);
  assert.equal(sum21.isComplete, true);
  assert.equal(sum21.winnerSide, 'A');
});

test('auto guild tags, search by name/tag, chat grouping, and 100-message pruning work cleanly', () => {
  assert.equal(formatGuildTag(1), '#001');
  assert.equal(formatGuildTag(12), '#012');
  assert.equal(formatGuildTag(105), '#105');
  assert.equal(formatGuildTag(1000), '#1000');

  const g = { name: 'Bayangan Utara', tag: '#007', tagNumber: 7 };
  assert.equal(matchesGuildSearch(g, ''), true);
  assert.equal(matchesGuildSearch(g, 'bayang'), true);
  assert.equal(matchesGuildSearch(g, '#007'), true);
  assert.equal(matchesGuildSearch(g, '007'), true);
  assert.equal(matchesGuildSearch(g, '7'), true);
  assert.equal(matchesGuildSearch(g, '#008'), false);

  const msgs = [
    { id: '1', senderUid: 'a', createdAtMs: 1 },
    { id: '2', senderUid: 'a', createdAtMs: 2 },
    { id: '3', senderUid: 'b', createdAtMs: 3 },
    { id: '4', senderUid: 'b', createdAtMs: 4 },
    { id: '5', senderUid: 'a', createdAtMs: 5 },
  ];
  assert.equal(isSameSenderAsPrevious(msgs, 0), false);
  assert.equal(isSameSenderAsPrevious(msgs, 1), true);
  assert.equal(isSameSenderAsPrevious(msgs, 2), false);
  assert.equal(isSameSenderAsPrevious(msgs, 3), true);
  assert.equal(isSameSenderAsPrevious(msgs, 4), false);

  const many = Array.from({ length: 105 }, (_, idx) => ({
    id: `m-${idx + 1}`,
    createdAtMs: idx + 1,
  }));
  const expired = getExpiredChatMessageIds(many, 100);
  assert.equal(expired.length, 5);
  assert.deepEqual(expired.sort(), ['m-1', 'm-2', 'm-3', 'm-4', 'm-5']);
});

test('skins unlock logic (GM unlocks all), affordability, and Santa Rusa 2026 metadata', () => {
  assert.equal(NINJA_SKINS.length, 6);
  assert.equal(NINJA_SKINS.filter((s) => s.rarity === 'legend').length, 1);

  const santa = getNinjaSkin('natal2026');
  assert.equal(santa.yearBadge, '2026');
  assert.equal(santa.currency, 'snowflakes');
  assert.equal(santa.specialFeature, 'antlers');

  assert.equal(isSkinUnlocked('default', [], false), true);
  assert.equal(isSkinUnlocked('shogun_celestial', [], false), false);
  assert.equal(isSkinUnlocked('shogun_celestial', ['shogun_celestial'], false), true);
  assert.equal(isSkinUnlocked('shogun_celestial', [], true), true);
  assert.equal(isSkinUnlocked('natal2026', [], true), true);

  assert.equal(canAffordSkin(santa, { coins: 0, crystals: 0, snowflakes: 179 }), false);
  assert.equal(canAffordSkin(santa, { coins: 0, crystals: 0, snowflakes: 180 }), true);
});

test('Friday 15:00-16:00 WIB automatic 2x Coin Rain vs GM 3x override, snow event, and special title priority', () => {
  // Friday 2026-12-25 15:30 WIB == 2026-12-25 08:30 UTC
  const fri1530Wib = Date.UTC(2026, 11, 25, 8, 30, 0);
  // Friday 2026-12-25 16:05 WIB == 2026-12-25 09:05 UTC
  const fri1605Wib = Date.UTC(2026, 11, 25, 9, 5, 0);

  const autoOn = getEffectiveCoinRainState(DEFAULT_GLOBAL_EVENTS, fri1530Wib);
  assert.equal(autoOn.active, true);
  assert.equal(autoOn.multiplier, 2);
  assert.equal(autoOn.source, 'friday_auto');

  const autoOff = getEffectiveCoinRainState(DEFAULT_GLOBAL_EVENTS, fri1605Wib);
  assert.equal(autoOff.active, false);
  assert.equal(autoOff.multiplier, 1);

  const gmConfig = {
    ...DEFAULT_GLOBAL_EVENTS,
    coinRainEnabled: true,
    coinRainUntilMs: fri1530Wib + 60000,
    snowEnabled: true,
    snowUntilMs: null,
  };
  const gmOverride = getEffectiveCoinRainState(gmConfig, fri1530Wib);
  assert.equal(gmOverride.multiplier, 3);
  assert.equal(gmOverride.source, 'gm');
  assert.equal(isSnowEventActive(gmConfig, fri1530Wib), true);

  // 3x coin multiplier produces noticeably more coins than 1x over 200 segments
  const normalTree = createInitialTree(200, seededRng(77), null, 'classic', 1, false);
  const rainTree = createInitialTree(200, seededRng(77), null, 'classic', 3, false);
  const normalCoins = normalTree.segments.filter((s) => s.coin !== null).length;
  const rainCoins = rainTree.segments.filter((s) => s.coin !== null).length;
  assert.ok(rainCoins > normalCoins, `expected rainCoins (${rainCoins}) > normalCoins (${normalCoins})`);

  // Snowflakes spawn and collect cleanly during snow event
  const snowTree = createInitialTree(200, seededRng(88), null, 'classic', 1, true);
  assert.ok(snowTree.segments.some((s) => s.snowflake !== null));

  const state = createInitialGameState('playing', seededRng(1), 'classic', null, 1, true);
  const seg1 = state.segments.find((s) => s.index === 1)!;
  seg1.branch = 'none';
  seg1.snowflake = 'left';
  const picked = attemptClimb(state, 'left', seededRng(2), 1, true);
  assert.equal(picked.collectedSnowflake, true);
  assert.equal(picked.nextState.snowflakes, 1);

  // Title priority: Game Master > CEO/Chairman/V.I.P > trophy rank
  assert.equal(getTitleRank(500, true, 'ceo').label, 'Game Master');
  assert.equal(getTitleRank(0, false, 'ceo').label, 'CEO');
  assert.equal(getTitleRank(0, false, 'chairman').label, 'Chairman');
  assert.equal(getTitleRank(0, false, 'vip').label, 'V.I.P');
  assert.equal(getTitleRank(100, false, null).label, 'Ninja Kilat');
});
