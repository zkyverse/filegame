import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COIN_BONUS_POINTS,
  COIN_MIN_HEIGHT,
  LOOT_MIN_HEIGHT,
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
import {
  DUEL_STUN_SECONDS,
  LEADERBOARD_LIMIT,
  LeaderboardEntry,
  RushLeaderboardEntry,
} from './types';
import {
  DECAY_FLOOR_TROPHIES,
  LEGEND_RANK_MIN_TROPHIES,
  applyDuelTrophyDelta,
  computeInactivityDecay,
  getTitleRank,
  isGameMasterAccount,
} from './ranks';
import {
  DEFAULT_GLOBAL_EVENTS,
  getEffectiveCoinRainState,
  isGuildMissionActive,
  isSnowEventActive,
  isSoulEventActive,
} from './events';
import {
  NINJA_SKINS,
  canAffordSkin,
  getAllSkins,
  getNinjaSkin,
  isSkinUnlocked,
  registerCustomSkins,
  sortSkinsByRarity,
} from './skins';
import { BGM_TRACKS, getBgmTrackById } from './audio';
import {
  NICK_STYLES,
  canAffordNickStyle,
  isNickStyleUnlocked,
} from './nickStyles';
import { getCurrentSeasonKey, getSeasonRewardForRank } from './seasons';
import { getEmoteDef, isEmoteUnlocked } from './emotes';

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
  assert.equal(getTitleRank(320).label, 'Shogun Puncak');
  assert.equal(getTitleRank(599).label, 'Shogun Puncak');
  assert.equal(getTitleRank(600).label, 'Legenda Rembulan');
  assert.equal(getTitleRank(850).label, 'Legenda Rembulan');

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
  HELP_REQUEST_COOLDOWN_MS,
  HELP_REQUEST_LIMITS,
  computeGuildWarScore,
  countUnreadMessages,
  createEmptyWarRounds,
  expRequiredForGuildLevel,
  formatGuildTag,
  formatLastSeen,
  generateDeterministicGuildTag,
  generateRandomGuildTag,
  getExpiredChatMessageIds,
  getGuildLevelInfo,
  getGuildLevelTier,
  isGuildOfficer,
  isPlayerOnline,
  isSameSenderAsPrevious,
  isValidRandomGuildTag,
  makeFriendPairId,
  matchesGuildSearch,
  sanitizeGuildTag,
} from './guild';

test('guild EXP level curve, war 3-0 / 2-1 scoring, and helpers work accurately', () => {
  const lv1 = getGuildLevelInfo(0);
  assert.equal(lv1.level, 1);
  assert.equal(lv1.nextLevelExp, 100);

  const lv2 = getGuildLevelInfo(GUILD_WAR_WIN_EXP); // 120 EXP -> Lv.2 with 20/160
  assert.equal(lv2.level, 2);
  assert.equal(lv2.currentExp, 20);
  assert.equal(lv2.nextLevelExp, 160);

  const lv3 = getGuildLevelInfo(270); // 100 + 160 = 260 -> Lv.3 with 10/220
  assert.equal(lv3.level, 3);
  assert.equal(lv3.currentExp, 10);
  assert.equal(lv3.nextLevelExp, 220);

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

test('random 5-char alphanumeric guild tags, deterministic fallback, search, chat grouping, and 100-message pruning', () => {
  // Legacy format helper stays valid
  assert.equal(formatGuildTag(1), '#001');

  // New random 5-char alphanumeric tags (e.g. K87JH)
  const rng = createSeededRng(4242);
  const generated = new Set<string>();
  for (let i = 0; i < 20; i++) {
    const tag = generateRandomGuildTag(generated, rng);
    assert.equal(tag.length, 5);
    assert.match(tag, /^[A-Z0-9]{5}$/);
    assert.match(tag, /[A-Z]/, 'tag must contain at least one letter');
    assert.match(tag, /[0-9]/, 'tag must contain at least one digit');
    assert.equal(generated.has(tag), false, 'tag must avoid collisions');
    assert.equal(isValidRandomGuildTag(tag), true);
    generated.add(tag);
  }
  assert.equal(isValidRandomGuildTag('#001'), false);
  assert.equal(isValidRandomGuildTag('12345'), false);

  // Deterministic legacy fallback stays stable for the same guildId
  const det1 = generateDeterministicGuildTag('GLD_LEGACY_A');
  const det2 = generateDeterministicGuildTag('GLD_LEGACY_A');
  const det3 = generateDeterministicGuildTag('GLD_LEGACY_B');
  assert.equal(det1, det2);
  assert.equal(det1.length, 5);
  assert.notEqual(det1, det3);

  const g = { name: 'Bayangan Utara', tag: 'K87JH' };
  assert.equal(matchesGuildSearch(g, ''), true);
  assert.equal(matchesGuildSearch(g, 'bayang'), true);
  assert.equal(matchesGuildSearch(g, 'K87JH'), true);
  assert.equal(matchesGuildSearch(g, '#k87jh'), true);
  assert.equal(matchesGuildSearch(g, '87J'), true);
  assert.equal(matchesGuildSearch(g, 'ZZ999'), false);

  // Leaderboard limit is Top 20, season rewards only Top 10
  assert.equal(LEADERBOARD_LIMIT, 20);
  const manyScores: LeaderboardEntry[] = Array.from({ length: 25 }, (_, i) => ({
    id: `p-${i}`,
    uid: `u-${i}`,
    name: `N${i}`,
    score: (i + 1) * 10,
    height: i + 1,
    bestCombo: i,
    biome: 'dusk',
    createdAt: i + 1,
  }));
  const ranked20 = rankLeaderboard(manyScores);
  assert.equal(ranked20.length, 20);
  assert.equal(ranked20[0].score, 250);
  assert.ok(getSeasonRewardForRank(10).coins > 0);
  assert.equal(getSeasonRewardForRank(11).coins, 0);
  assert.equal(getSeasonRewardForRank(11).trophies, 0);
  assert.equal(getSeasonRewardForRank(11).crystals, 0);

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
  assert.equal(NINJA_SKINS.length, 18);
  assert.equal(NINJA_SKINS.filter((s) => !s.gmOnly).length, 17);
  assert.equal(NINJA_SKINS.filter((s) => s.rarity === 'legend').length, 7);

  const sutra = getNinjaSkin('sutra_noir');
  assert.equal(sutra.currency, 'souls');
  assert.equal(sutra.price, 190);
  assert.equal(sutra.rarity, 'legend');

  // Verify rarity & currency breakdown after swapping Iblis Merah/Hitam to QRIS and Sutra Noir to Soul
  const newRareCoinIds = ['midnight', 'rubah_bayangan', 'samurai_baja'];
  for (const id of newRareCoinIds) {
    const s = getNinjaSkin(id);
    assert.equal(s.rarity, 'rare');
    assert.equal(s.currency, 'coins');
  }
  const newEpicSoulIds = ['roh_biru', 'pemburu_jiwa'];
  for (const id of newEpicSoulIds) {
    const s = getNinjaSkin(id);
    assert.equal(s.rarity, 'epic');
    assert.equal(s.currency, 'souls');
  }
  assert.equal(getNinjaSkin('petir_ungu').rarity, 'epic');
  assert.equal(getNinjaSkin('petir_ungu').currency, 'crystals');

  for (const id of ['iblis_merah', 'iblis_hitam']) {
    const s = getNinjaSkin(id);
    assert.equal(s.rarity, 'legend');
    assert.equal(s.currency, 'idr');
    assert.equal(s.price, 15000);
  }
  assert.equal(getNinjaSkin('malaikat_cahaya').rarity, 'legend');
  assert.equal(getNinjaSkin('malaikat_cahaya').currency, 'souls');
  assert.equal(getNinjaSkin('raja_kematian').rarity, 'legend');
  assert.equal(getNinjaSkin('raja_kematian').currency, 'crystals');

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

  assert.equal(canAffordSkin(sutra, { coins: 9999, crystals: 999, snowflakes: 999, souls: 189 }), false);
  assert.equal(canAffordSkin(sutra, { coins: 0, crystals: 0, snowflakes: 0, souls: 190 }), true);
  assert.equal(canAffordSkin(getNinjaSkin('iblis_merah'), { coins: 999999, crystals: 9999, snowflakes: 9999, souls: 9999 }), false);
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
  assert.equal(gmOverride.multiplier, 4);
  assert.equal(gmOverride.source, 'gm');
  assert.equal(isSnowEventActive(gmConfig, fri1530Wib), true);

  const gm5x = getEffectiveCoinRainState(
    { ...gmConfig, coinRaidMultiplier: 5 },
    fri1530Wib
  );
  assert.equal(gm5x.multiplier, 5);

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

test('duel branch layouts stay 100% identical even when coinMultiplier, snowActive, or soulActive differ', () => {
  const treeA = createInitialTree(120, createSeededRng(54321), 100, 'duel', 1, false, false);
  const treeB = createInitialTree(120, createSeededRng(54321), 100, 'duel', 3, true, true);
  assert.deepEqual(
    treeA.segments.map((s) => s.branch),
    treeB.segments.map((s) => s.branch)
  );
  assert.deepEqual(
    treeA.segments.map((s) => s.branchStyle),
    treeB.segments.map((s) => s.branchStyle)
  );
});

test('Soul event timer, Soul orb spawn/collection, and shocked face emote icon work accurately', () => {
  const now = 1_800_000_000_000;
  assert.equal(isSoulEventActive(DEFAULT_GLOBAL_EVENTS, now), false);
  assert.equal(
    isSoulEventActive({ ...DEFAULT_GLOBAL_EVENTS, soulEnabled: true, soulUntilMs: null }, now),
    true
  );
  assert.equal(
    isSoulEventActive(
      { ...DEFAULT_GLOBAL_EVENTS, soulEnabled: true, soulUntilMs: now + 60_000 },
      now
    ),
    true
  );
  assert.equal(
    isSoulEventActive(
      { ...DEFAULT_GLOBAL_EVENTS, soulEnabled: true, soulUntilMs: now - 1_000 },
      now
    ),
    false
  );

  const soulTree = createInitialTree(200, seededRng(99), null, 'classic', 1, false, true);
  assert.ok(soulTree.segments.some((s) => s.soul !== null));

  const state = createInitialGameState('playing', seededRng(1), 'classic', null, 1, false, true);
  const seg1 = state.segments.find((s) => s.index === 1)!;
  seg1.branch = 'none';
  seg1.soul = 'right';
  const picked = attemptClimb(state, 'right', seededRng(2), 1, false, true);
  assert.equal(picked.collectedSoul, true);
  assert.equal(picked.nextState.souls, 1);

  const shockEmote = getEmoteDef('sweat');
  assert.equal(shockEmote.icon, '😱');
});

test('presence helpers format online and offline last-seen durations accurately', () => {
  const now = 1_700_000_000_000;
  assert.equal(isPlayerOnline(now - 30_000, now), true);
  assert.equal(isPlayerOnline(now - 180_000, now), false);
  // Explicit offline flag immediately marks user offline even if timestamp is fresh
  assert.equal(isPlayerOnline(now - 5_000, now, false), false);
  // Tolerates minor device clock skew (friend clock slightly ahead)
  assert.equal(isPlayerOnline(now + 45_000, now, true), true);

  assert.equal(formatLastSeen(now - 10_000, now), 'Online');
  assert.match(formatLastSeen(now - 5 * 60_000, now), /^Terakhir online 5 mnt lalu \(\d{2}:\d{2}\)$/);
  assert.match(formatLastSeen(now - 3 * 3600_000, now), /^Terakhir online 3 jam lalu \(\d{2}:\d{2}\)$/);
  assert.match(formatLastSeen(now - 2 * 86400_000, now), /^Terakhir online \d+ \w+ · \d{2}:\d{2}$/);
  assert.equal(formatLastSeen(null, now), 'Offline · Belum tercatat');
});

test('BGM track lookup, skin rarity sorting, nick styles, and unread message counting work accurately', () => {
  // BGM tracks (default + 3 GM-selectable MP3s)
  assert.equal(BGM_TRACKS.length, 4);
  assert.equal(getBgmTrackById('unknown').id, 'default');
  assert.equal(getBgmTrackById('mice_on_venus').label, 'Mice on Venus');
  assert.equal(getBgmTrackById('victory').id, 'victory');
  assert.equal(getBgmTrackById('dhurke').id, 'dhurke');

  // Skin rarity order: common -> rare -> epic -> legend (IDR luxury skin at end of legend)
  const sorted = sortSkinsByRarity(NINJA_SKINS);
  const rankMap = { common: 0, rare: 1, epic: 2, legend: 3 };
  for (let i = 1; i < sorted.length; i++) {
    assert.ok(rankMap[sorted[i].rarity] >= rankMap[sorted[i - 1].rarity]);
  }
  assert.equal(sorted[0].id, 'default');
  assert.equal(sorted[sorted.length - 1].currency, 'idr');
  assert.equal(sorted[sorted.length - 2].currency, 'idr');

  // Nick styles (free, coin solid, coin 3-color gradient, QRIS IDR 3-color gradient)
  assert.equal(isNickStyleUnlocked('default', [], false), true);
  assert.equal(isNickStyleUnlocked('grad_imperial', [], false), false);
  assert.equal(isNickStyleUnlocked('grad_imperial', ['grad_imperial'], false), true);
  assert.equal(isNickStyleUnlocked('grad_imperial', [], true), true);
  const gradCoin = NICK_STYLES.find((s) => s.id === 'grad_senja')!;
  assert.equal(canAffordNickStyle(gradCoin, gradCoin.price - 1), false);
  assert.equal(canAffordNickStyle(gradCoin, gradCoin.price), true);
  const gradIdr = NICK_STYLES.find((s) => s.id === 'grad_royal_gold')!;
  assert.equal(canAffordNickStyle(gradIdr, 999999), false);

  // Unread counter skips own messages and counts only messages newer than lastReadMs
  const sampleMsgs = [
    { senderUid: 'friend', createdAtMs: 1000 },
    { senderUid: 'me', createdAtMs: 2500 },
    { senderUid: 'friend', createdAtMs: 3000 },
    { senderUid: 'friend', createdAtMs: 4000 },
  ];
  assert.equal(countUnreadMessages(sampleMsgs, 'me', 1500), 2);
  assert.equal(countUnreadMessages(sampleMsgs, 'me', 4000), 0);
});

test('Legenda Rembulan inactivity decay floors cleanly at 590 trophies', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const now = 1_800_000_000_000;

  assert.equal(LEGEND_RANK_MIN_TROPHIES, 600);
  assert.equal(DECAY_FLOOR_TROPHIES, 590);

  // Below 600: never decays
  assert.equal(computeInactivityDecay(595, now - 5 * dayMs, now).newTrophies, 595);
  // Less than 24h inactive: no decay
  assert.equal(computeInactivityDecay(650, now - dayMs + 60_000, now).newTrophies, 650);
  // 2 full days inactive from 640 -> -30 = 610
  const d2 = computeInactivityDecay(640, now - 2 * dayMs, now);
  assert.equal(d2.daysMissed, 2);
  assert.equal(d2.newTrophies, 610);
  // Heavy inactivity floors at 590 (never below 590)
  const floorRes = computeInactivityDecay(605, now - 10 * dayMs, now);
  assert.equal(floorRes.newTrophies, 590);
});

test('weekly season reward curve and Friday 15:00 WIB season key rollover work accurately', () => {
  assert.deepEqual(getSeasonRewardForRank(1), { rank: 1, trophies: 45, coins: 80, crystals: 8 });
  assert.deepEqual(getSeasonRewardForRank(2), { rank: 2, trophies: 32, coins: 55, crystals: 6 });
  assert.deepEqual(getSeasonRewardForRank(3), { rank: 3, trophies: 24, coins: 40, crystals: 4 });
  assert.deepEqual(getSeasonRewardForRank(5), { rank: 5, trophies: 16, coins: 25, crystals: 3 });
  assert.deepEqual(getSeasonRewardForRank(10), { rank: 10, trophies: 10, coins: 15, crystals: 2 });
  assert.deepEqual(getSeasonRewardForRank(11), { rank: 11, trophies: 0, coins: 0, crystals: 0 });

  // Friday 2026-12-25 14:55 WIB (07:55 UTC) vs 15:05 WIB (08:05 UTC)
  const beforeReset = Date.UTC(2026, 11, 25, 7, 55, 0);
  const afterReset = Date.UTC(2026, 11, 25, 8, 5, 0);
  assert.notEqual(getCurrentSeasonKey(beforeReset), getCurrentSeasonKey(afterReset));
});

test('custom skins registry and emote unlock helpers work accurately', () => {
  registerCustomSkins([
    {
      id: 'idul_fitri_test',
      name: 'Pendekar Ketupat',
      rarity: 'epic',
      rarityLabel: 'Epic',
      rarityColor: '#b197fc',
      currency: 'event_tokens',
      price: 60,
      description: 'Test skin',
      parts: { headgear: 'peci', face: 'classic', scarf: 'cape', aura: 'lantern_gold' },
      palette: {
        suitDark: '#0b3d24',
        suitMid: '#1f7a4c',
        suitRim: '#51cf66',
        skin: '#f1c27d',
        eye: '#fff9db',
        band: '#1f7a4c',
        bandLight: '#51cf66',
        belt: '#ffd43b',
        steel: '#e9ecef',
        trim: '#ffd43b',
        boots: '#0b3d24',
        scarfA: '#ffd43b',
        scarfB: '#fff3bf',
      },
      isCustom: true,
      active: true,
    },
  ]);
  const loaded = getNinjaSkin('idul_fitri_test');
  assert.equal(loaded.id, 'idul_fitri_test');
  assert.equal(loaded.parts?.headgear, 'peci');
  assert.equal(canAffordSkin(loaded, { coins: 0, crystals: 0, snowflakes: 0, eventTokens: 59 }), false);
  assert.equal(canAffordSkin(loaded, { coins: 0, crystals: 0, snowflakes: 0, eventTokens: 60 }), true);
  registerCustomSkins([]);

  assert.equal(isEmoteUnlocked('wave', [], false), true);
  assert.equal(isEmoteUnlocked('joget', [], false), false);
  assert.equal(isEmoteUnlocked('joget', ['joget'], false), true);
  assert.equal(isEmoteUnlocked('taunt_laugh', [], true), true);
});

test('GM-exclusive avatar skin is hidden from non-GM shops and blocked from non-GM unlock', () => {
  const gmSkin = getNinjaSkin('gm_creator');
  assert.equal(gmSkin.id, 'gm_creator');
  assert.equal(gmSkin.gmOnly, true);
  assert.equal(gmSkin.specialFeature, 'gm_avatar');

  const playerShop = getAllSkins(false, false);
  const gmShop = getAllSkins(false, true);
  assert.equal(playerShop.some((s) => s.id === 'gm_creator'), false);
  assert.equal(gmShop.some((s) => s.id === 'gm_creator'), true);

  assert.equal(isSkinUnlocked('gm_creator', ['gm_creator'], false), false);
  assert.equal(isSkinUnlocked('gm_creator', [], false), false);
  assert.equal(isSkinUnlocked('gm_creator', [], true), true);
});

test('loot altitude gates: coins start at 15m and souls/snowflakes start at 50m', () => {
  assert.equal(COIN_MIN_HEIGHT, 15);
  assert.equal(LOOT_MIN_HEIGHT, 50);

  const tree = createInitialTree(200, seededRng(2026), null, 'classic', 3, true, true);
  for (const seg of tree.segments) {
    if (seg.index < COIN_MIN_HEIGHT) {
      assert.equal(seg.coin, null, `coin must not spawn at ${seg.index}m`);
    }
    if (seg.index < LOOT_MIN_HEIGHT) {
      assert.equal(seg.snowflake, null, `snowflake must not spawn at ${seg.index}m`);
      assert.equal(seg.soul, null, `soul must not spawn at ${seg.index}m`);
    }
  }
  assert.ok(tree.segments.some((s) => s.index >= COIN_MIN_HEIGHT && s.coin !== null));
  assert.ok(tree.segments.some((s) => s.index >= LOOT_MIN_HEIGHT && s.snowflake !== null));
  assert.ok(tree.segments.some((s) => s.index >= LOOT_MIN_HEIGHT && s.soul !== null));
});

test('guild level tiers (1-10, 11-13, 14-15, 16-17, 18-19, 20+), steeper EXP curve, mission active, and help limits', () => {
  assert.equal(getGuildLevelTier(1).id, 'pemula');
  assert.equal(getGuildLevelTier(10).id, 'pemula');
  assert.equal(getGuildLevelTier(11).id, 'baja');
  assert.equal(getGuildLevelTier(13).id, 'baja');
  assert.equal(getGuildLevelTier(14).id, 'giok');
  assert.equal(getGuildLevelTier(15).id, 'giok');
  assert.equal(getGuildLevelTier(16).id, 'kristal');
  assert.equal(getGuildLevelTier(17).id, 'kristal');
  assert.equal(getGuildLevelTier(18).id, 'shogun');
  assert.equal(getGuildLevelTier(19).id, 'shogun');
  assert.equal(getGuildLevelTier(20).id, 'legenda');
  assert.equal(getGuildLevelTier(30).id, 'legenda');
  assert.equal(getGuildLevelTier(20).animated, true);

  // EXP requirement strictly rises across every tier boundary
  assert.ok(expRequiredForGuildLevel(11) > expRequiredForGuildLevel(10));
  assert.ok(expRequiredForGuildLevel(14) > expRequiredForGuildLevel(13));
  assert.ok(expRequiredForGuildLevel(16) > expRequiredForGuildLevel(15));
  assert.ok(expRequiredForGuildLevel(18) > expRequiredForGuildLevel(17));
  assert.ok(expRequiredForGuildLevel(20) > expRequiredForGuildLevel(19));

  const now = 1_800_000_000_000;
  assert.equal(isGuildMissionActive(DEFAULT_GLOBAL_EVENTS, now), false);
  const activeCfg = {
    ...DEFAULT_GLOBAL_EVENTS,
    guildMission: {
      id: 'gm_1',
      active: true,
      title: 'Panjat 5.000m',
      targetMeters: 5000,
      rewardCoins: 300,
      rewardCrystals: 10,
      rewardGuildExp: 200,
      untilMs: null,
    },
  };
  assert.equal(isGuildMissionActive(activeCfg, now), true);
  assert.equal(
    isGuildMissionActive(
      { ...activeCfg, guildMission: { ...activeCfg.guildMission, untilMs: now - 1 } },
      now
    ),
    false
  );

  // Balanced help request limits & 6-hour cooldown
  assert.equal(HELP_REQUEST_COOLDOWN_MS, 6 * 60 * 60 * 1000);
  assert.equal(HELP_REQUEST_LIMITS.coins.maxAmount, 100);
  assert.equal(HELP_REQUEST_LIMITS.coins.donateStep, 25);
  assert.equal(HELP_REQUEST_LIMITS.souls.maxAmount, 5);
  assert.equal(HELP_REQUEST_LIMITS.souls.donateStep, 1);
});
