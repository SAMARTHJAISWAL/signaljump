import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, LAST, STOPS, makeSegment, stopAt } from '../src/course.js';
import { newRun, step, press, autopilot, carryOn, seg } from '../src/run.js';

const play = (run, seconds, drive = autopilot) => {
  for (let t = 0; t < seconds && run.state === 'run'; t += 1 / 60) { drive(run); step(run, 1 / 60); }
  return run;
};
const street = (obs) => {
  const run = newRun(1);
  run.segs[0] = { ...run.segs[0], obs: obs.map((o, i) => ({ id: `t${i}`, row: o.s, ...o })), items: [] };
  return run;
};
const idle = () => {};

test('every row leaves a lane you can get through', () => {
  for (let seed = 0; seed < 200; seed++) {
    let prev = null;
    for (let i = 0; i < 24; i++) {
      const g = makeSegment(i, prev, seed);
      for (const s of new Set(g.obs.map((o) => o.row))) {
        const shut = new Set(g.obs.filter((o) => o.row === s && KINDS[o.kind].act === 'block').map((o) => o.lane));
        assert.ok(shut.size < 3, `seed ${seed} street ${i} at ${s}`);
      }
      for (const o of g.obs) assert.ok(o.s + KINDS[o.kind].len <= g.L - 15, `clear corner, seed ${seed} street ${i} ${o.kind}`);
      assert.ok(Math.abs(g.heading) <= 1);
      prev = g;
    }
  }
});

test('the autopilot reaches Majestic and gets back on every one of 300 courses', () => {
  const lost = [];
  for (let seed = 0; seed < 300; seed++) {
    const run = play(newRun(seed), 400);
    if (run.state !== 'won') { lost.push([seed, run.state, run.cause, Math.round(run.dist)]); continue; }
    carryOn(run);
    play(run, 200);
    if (run.state !== 'run') lost.push([seed, 'back', run.cause, Math.round(run.dist)]);
  }
  assert.deepEqual(lost, []);
});

test('doing nothing ends the run', () => {
  for (let seed = 0; seed < 50; seed++) assert.equal(play(newRun(seed), 60, idle).state, 'dead');
});

test('missing the corner is a crash', () => {
  const run = play(street([]), 60, idle);
  assert.deepEqual(run.cause, { how: 'crash', kind: 'corner' });
});

test('a late turn lands in an outer lane', () => {
  const run = street([]);
  play(run, 60, (r) => { if (r.at === 0 && r.s > r.segs[0].L + 2) press(r, r.segs[0].turn < 0 ? 'left' : 'right'); if (r.at === 1) r.state = 'stop'; });
  assert.equal(run.at, 1);
  assert.equal(run.lane, -run.segs[0].turn);
});

test('jump clears a barricade, slide clears cables', () => {
  const jump = play(street([{ kind: 'barricade', lane: 0, s: 40 }]), 5);
  assert.equal(jump.state, 'run');
  const slide = play(street([{ kind: 'cables', lane: 0, s: 40 }]), 5);
  assert.equal(slide.state, 'run');
  assert.equal(slide.chase, 0);
});

test('one trip brings the cop close, a second one is caught', () => {
  const one = play(street([{ kind: 'cables', lane: 0, s: 60 }]), 6, idle);
  assert.equal(one.state, 'run');
  assert.ok(one.chase > 0);
  const two = play(street([{ kind: 'cables', lane: 0, s: 60 }, { kind: 'drain', lane: 0, s: 80 }]), 9, idle);
  assert.equal(two.cause.how, 'caught');
});

test('steering into the side of a bus bounces you back', () => {
  const run = street([{ kind: 'bus', lane: 1, s: 60 }]);
  play(run, 7, (r) => { if (r.s > 64 && !r.did) { r.did = true; press(r, 'right'); } });
  assert.equal(run.state, 'run');
  assert.equal(run.lane, 0);
  assert.ok(run.chase > 0);
});

test('coffee takes you through a bus', () => {
  const run = street([{ kind: 'bus', lane: 0, s: 40 }]);
  run.coffee = 5;
  assert.equal(play(run, 5, idle).state, 'run');
});

test('the route goes out to Majestic and back', () => {
  assert.equal(STOPS[stopAt(LAST)].en, 'Majestic');
  assert.equal(stopAt(LAST + 1), LAST - 1);
  assert.equal(stopAt(2 * LAST), 0);
});
