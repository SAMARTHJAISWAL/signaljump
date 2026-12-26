import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, step, autopilot, carryOn, replay, score, STEP } from '../src/run.js';

export const play = (run, seconds, drive = autopilot) => {
  for (let t = 0; t < seconds && run.state === 'run'; t += STEP) { drive(run); step(run); }
  return run;
};

// 300 courses, split over three files so they run side by side.
export function courses(from, to) {
  test(`the autopilot reaches Indiranagar and gets back on courses ${from} to ${to - 1}`, () => {
    const lost = [];
    for (let seed = from; seed < to; seed++) {
      const run = play(newRun(seed), 400);
      if (run.state !== 'won') { lost.push([seed, run.state, run.cause, Math.round(run.dist)]); continue; }
      carryOn(run);
      play(run, 200);
      if (run.state !== 'run') lost.push([seed, 'back', run.cause, Math.round(run.dist)]);
      if (seed % 10 === 0) {
        const again = replay(seed, JSON.parse(JSON.stringify(run.log)), run.steps);
        assert.deepEqual([score(again), again.x, again.s, again.steps], [score(run), run.x, run.s, run.steps]);
      }
    }
    assert.deepEqual(lost, []);
  });
}
