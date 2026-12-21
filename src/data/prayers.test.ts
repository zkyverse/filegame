import test from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_PRAYERS } from './prayers';

test('DAILY_PRAYERS has unique IDs and no leading double alif typos', () => {
  const seen = new Set<number>();
  for (const prayer of DAILY_PRAYERS) {
    assert.equal(seen.has(prayer.id), false, `Duplicate prayer ID ${prayer.id}`);
    seen.add(prayer.id);
    assert.equal(
      prayer.arab.startsWith('اا'),
      false,
      `Prayer ID ${prayer.id} (${prayer.name}) starts with double alif: ${prayer.arab.slice(0, 10)}`
    );
    assert.ok(prayer.arti.trim().length >= 12, `Prayer ID ${prayer.id} arti looks truncated: "${prayer.arti}"`);
  }
});

test('Doa Sebelum Wudhu (id 7) and Doa Sesudah Wudhu (id 8) are not swapped', () => {
  const before = DAILY_PRAYERS.find((p) => p.id === 7);
  const after = DAILY_PRAYERS.find((p) => p.id === 8);
  assert.ok(before && after);
  assert.match(before.arti, /niat berwudhu/i);
  assert.match(after.arti, /bersaksi bahwa tiada Tuhan selain Allah/i);
  assert.match(after.arti, /bertaubat/i);
});

test('Duduk Antara 2 Sujud (id 77) translation is complete', () => {
  const p = DAILY_PRAYERS.find((x) => x.id === 77);
  assert.ok(p);
  assert.notEqual(p.arti.trim(), 'Ya Allah,');
  assert.match(p.arti, /ampunilah aku/i);
  assert.match(p.arti, /maafkanlah aku/i);
});

test('Tasyahud Awal/Akhir and Doa Jenazah (ids 78, 79, 85, 86) are typo-free and complete', () => {
  for (const id of [78, 79, 85, 86]) {
    const p = DAILY_PRAYERS.find((x) => x.id === id);
    assert.ok(p, `Missing prayer id ${id}`);
    assert.equal(p.arab.startsWith('اا'), false, `Prayer id ${id} still has double alif`);
  }
  const p86 = DAILY_PRAYERS.find((x) => x.id === 86)!;
  assert.equal(p86.arti.includes('(Lanjutan sama'), false);
  assert.match(p86.arti, /siksa api neraka/i);
});
