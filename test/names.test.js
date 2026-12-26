import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, placesOn, shopOn, PER_STREET } from '../src/names.js';
import { STOPS, LAST, STREETS_PER_STOP } from '../src/course.js';

const once = (list) => { const seen = new Set(), twice = []; for (const n of list) { if (seen.has(n)) twice.push(n); seen.add(n); } return twice; };

test('every stop has its own places, and none is listed twice', () => {
  assert.equal(PLACES.length, STOPS.length);
  const all = PLACES.flat();
  assert.ok(all.length > 150, `${all.length} places`);
  assert.deepEqual(once(all.map((p) => p.en)), []);
  assert.deepEqual(once(all.map((p) => p.kn)), []);
  for (const p of all) assert.ok(p.en && p.kn && p.look !== undefined, p.en);
});

test('no name comes up twice between Silk Board and Indiranagar', () => {
  for (let seed = 0; seed < 50; seed++) {
    const names = [];
    for (let i = 0; i < (LAST + 1) * STREETS_PER_STOP; i++) {
      names.push(...placesOn(i, seed).map((p) => p.en));
      for (let n = 0; n < PER_STREET * (i ? 1 : 2); n++) names.push(shopOn(i, n).en);
    }
    assert.deepEqual(once(names), []);
  }
});
