import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMinutesToTimeString,
  calculateDistanceKm,
  calculateDistanceToKaabaKm,
  calculateQiblaBearing,
  computeNextStreakState,
  isSafeUrl,
} from './islamicMath';

test('addMinutesToTimeString adds 20 minutes for Duha time', () => {
  assert.equal(addMinutesToTimeString('05:45', 20), '06:05');
  assert.equal(addMinutesToTimeString('05:30 (WIB)', 20), '05:50');
  assert.equal(addMinutesToTimeString('23:50', 20), '00:10');
});

test('addMinutesToTimeString adds 2 minutes for Ihtiyat', () => {
  assert.equal(addMinutesToTimeString('04:19', 2), '04:21');
  assert.equal(addMinutesToTimeString('17:59 (WITA)', 2), '18:01');
});

test('calculateDistanceToKaabaKm computes dynamic distances per Indonesian city', () => {
  const bandaAceh = calculateDistanceToKaabaKm(5.5483, 95.3238);
  const jakarta = calculateDistanceToKaabaKm(-6.1805, 106.8284);
  const jayapura = calculateDistanceToKaabaKm(-2.5489, 140.7055);

  assert.equal(calculateDistanceKm(21.422487, 39.826206, 21.422487, 39.826206), 0);
  assert.ok(bandaAceh > 6000 && bandaAceh < 6500, `Expected Banda Aceh ~6243 km, got ${bandaAceh}`);
  assert.ok(jakarta > 7850 && jakarta < 8000, `Expected Jakarta ~7916 km, got ${jakarta}`);
  assert.ok(jayapura > 11000 && jayapura < 11800, `Expected Jayapura ~11350 km, got ${jayapura}`);
  assert.ok(bandaAceh < jakarta && jakarta < jayapura);
});

test('calculateQiblaBearing points roughly WNW from Jakarta', () => {
  const bearing = calculateQiblaBearing(-6.1805, 106.8284);
  assert.ok(bearing > 294 && bearing < 296, `Expected ~295 deg, got ${bearing}`);
});

test('computeNextStreakState increments, recovers, and resets properly using local dates', () => {
  const day1 = computeNextStreakState(
    { currentStreak: 0, lastActiveDate: '', recoverableStreak: 0, recoveryMonth: '', recoveryQuota: 3 },
    new Date(2026, 5, 10)
  );
  assert.equal(day1.currentStreak, 1);
  assert.equal(day1.lastActiveDate, '2026-06-10');

  const day2 = computeNextStreakState(day1, new Date(2026, 5, 11));
  assert.equal(day2.currentStreak, 2);

  // Missed 2 days (diffDays = 3) -> recoverable
  const afterShortGap = computeNextStreakState(
    { ...day2, currentStreak: 12 },
    new Date(2026, 5, 14)
  );
  assert.equal(afterShortGap.currentStreak, 1);
  assert.equal(afterShortGap.recoverableStreak, 12);

  // Missed 5 days (diffDays = 6) -> permanently lost
  const afterLongGap = computeNextStreakState(
    { ...afterShortGap, currentStreak: 12 },
    new Date(2026, 5, 20)
  );
  assert.equal(afterLongGap.currentStreak, 1);
  assert.equal(afterLongGap.recoverableStreak, 0);

  // Month change resets recovery quota
  const nextMonth = computeNextStreakState(
    { ...afterShortGap, recoveryQuota: 0 },
    new Date(2026, 6, 1)
  );
  assert.equal(nextMonth.recoveryQuota, 3);
});

test('isSafeUrl blocks dangerous protocols and accepts safe URLs', () => {
  assert.equal(isSafeUrl('https://equran.id/api/v2/surat/1'), true);
  assert.equal(isSafeUrl('http://example.com'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeUrl('data:image/jpeg;base64,/9j/4AAQ', false), false);
  assert.equal(isSafeUrl('data:image/jpeg;base64,/9j/4AAQ', true), true);
});
