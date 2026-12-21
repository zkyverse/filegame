import test from 'node:test';
import assert from 'node:assert/strict';
import { tokenizeTajwid } from './tajwid';

test('tokenizeTajwid preserves exact source text verbatim', () => {
  const sample = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ';
  const segments = tokenizeTajwid(sample);
  assert.equal(segments.map((s) => s.text).join(''), sample);
});

test('tokenizeTajwid does NOT match stray spaces or Latin letters', () => {
  const latin = 'n\u0651 m\u0651 q\u0652 t\u0652 b\u0652 j\u0652 d\u0652  \u0651  \u0652';
  const segments = tokenizeTajwid(latin);
  assert.equal(segments.some((s) => s.rule !== null), false);
});

test('tokenizeTajwid correctly highlights core Arabic tajwid rules', () => {
  // Ghunnah musyaddah
  assert.ok(tokenizeTajwid('إِنَّ').some((s) => s.rule === 'ghunnah'));
  // Qalqalah
  assert.ok(tokenizeTajwid('يَقْطَعُ').some((s) => s.rule === 'qalqalah'));
  // Lafadz Allah
  assert.ok(tokenizeTajwid('بِسْمِ اللهِ').some((s) => s.rule === 'allah'));
  // Iqlab (nun sukun + ba)
  assert.ok(tokenizeTajwid('مِنْ بَعْدِ').some((s) => s.rule === 'iqlab'));
  // Idgham bighunnah (nun sukun + waw)
  assert.ok(tokenizeTajwid('مِنْ وَلِيٍّ').some((s) => s.rule === 'idgham-big'));
  // Idgham bilaghunnah (nun sukun + ra)
  assert.ok(tokenizeTajwid('مِنْ رَبِّهِمْ').some((s) => s.rule === 'idgham-bil'));
  // Ikhfa haqiqi (nun sukun + qaf)
  assert.ok(tokenizeTajwid('مِنْ قَبْلُ').some((s) => s.rule === 'ikhfa'));
  // Ikhfa syafawi (mim sukun + ba)
  assert.ok(tokenizeTajwid('هُمْ بِهِ').some((s) => s.rule === 'ikhfa-syafawi'));
  // Idgham mimi (mim sukun + mim)
  assert.ok(tokenizeTajwid('لَهُمْ مَغْفِرَةٌ').some((s) => s.rule === 'ghunnah'));
});
