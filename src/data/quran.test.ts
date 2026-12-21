import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALL_SURAHS,
  getJuzForSurahVerse,
  getJuzStart,
  JUZ_START_MAP,
  toArabicIndicDigits,
} from './quran.ts';

test('JUZ_START_MAP contains 30 strictly ascending valid Juz boundaries', () => {
  assert.equal(JUZ_START_MAP.length, 30);
  let prevKey = 0;
  for (let i = 0; i < JUZ_START_MAP.length; i++) {
    const entry = JUZ_START_MAP[i];
    assert.equal(entry.juz, i + 1);
    const surah = ALL_SURAHS.find((s) => s.id === entry.surahId);
    assert.ok(surah, `Surah ${entry.surahId} must exist`);
    assert.ok(
      entry.verse >= 1 && entry.verse <= surah.verses,
      `Juz ${entry.juz} verse ${entry.verse} must be within ${surah.name} (1..${surah.verses})`
    );
    const key = entry.surahId * 1000 + entry.verse;
    assert.ok(key > prevKey, `Juz ${entry.juz} must come after previous Juz`);
    prevKey = key;
  }
});

test('getJuzForSurahVerse maps key Juz transition verses accurately', () => {
  assert.equal(getJuzForSurahVerse(1, 1), 1);
  assert.equal(getJuzForSurahVerse(2, 130), 1);
  assert.equal(getJuzForSurahVerse(2, 141), 1);
  assert.equal(getJuzForSurahVerse(2, 142), 2);
  assert.equal(getJuzForSurahVerse(2, 252), 2);
  assert.equal(getJuzForSurahVerse(2, 253), 3);
  assert.equal(getJuzForSurahVerse(3, 92), 3);
  assert.equal(getJuzForSurahVerse(3, 93), 4);
  assert.equal(getJuzForSurahVerse(36, 27), 22);
  assert.equal(getJuzForSurahVerse(36, 28), 23);
  assert.equal(getJuzForSurahVerse(77, 50), 29);
  assert.equal(getJuzForSurahVerse(78, 1), 30);
  assert.equal(getJuzForSurahVerse(114, 6), 30);
});

test('getJuzStart clamps out-of-range Juz inputs safely', () => {
  assert.deepEqual(getJuzStart(0), { juz: 1, surahId: 1, verse: 1 });
  assert.deepEqual(getJuzStart(2), { juz: 2, surahId: 2, verse: 142 });
  assert.deepEqual(getJuzStart(99), { juz: 30, surahId: 78, verse: 1 });
});

test('toArabicIndicDigits converts integers to Arabic-Indic numerals', () => {
  assert.equal(toArabicIndicDigits(1), '١');
  assert.equal(toArabicIndicDigits(130), '١٣٠');
  assert.equal(toArabicIndicDigits(286), '٢٨٦');
  assert.equal(toArabicIndicDigits(0), '٠');
});
