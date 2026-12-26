import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBoard, memory, cleanName } from '../server/scores.js';
import { newRun, replay, score, RULES, STEP } from '../src/run.js';
import { play } from './play.js';

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222';
function setup() {
  const clock = { t: 1e12 };
  const api = makeBoard(memory(), () => clock.t);
  const start = async () => (await api('POST', { type: 'start' }, A, 'ip'))[1];
  const save = (who, t, run, more) => api('POST', { type: 'save', id: t.id, rules: RULES, name: 'Asha', log: run.log, steps: run.steps, ...more }, who, 'ip');
  const wait = (run) => { clock.t += run.steps * STEP * 1000 + 1000; };
  return { clock, api, start, save, wait };
}

test('a real run is saved with the score it earned', async () => {
  const { api, start, save, wait } = setup();
  const t = await start(), run = play(newRun(t.seed), 40);
  wait(run);
  const [status, out] = await save(A, t, run);
  assert.equal(status, 200);
  assert.equal(out.saved, score(run));
  assert.deepEqual(out.me, { rank: 1, score: score(run) });
  assert.deepEqual((await api('GET', null, B, 'ip'))[1].top.map((r) => [r.name, r.score, r.me]), [['Asha', score(run), false]]);
  assert.ok(!JSON.stringify(out).includes(A));
});

test('only the best run counts, and a longer version of the same run replaces it', async () => {
  const { start, save, wait } = setup();
  const t = await start(), run = play(newRun(t.seed), 20);
  wait(run); await save(A, t, run);
  play(run, 20); wait(run);
  const [, better] = await save(A, t, run);
  assert.equal(better.me.score, score(run));
  const t2 = await start(), short = play(newRun(t2.seed), 5);
  wait(short);
  const [, out] = await save(A, t2, short, { name: 'Other' });
  assert.equal(out.me.score, score(run));
  assert.equal(out.top.length, 1);
  assert.equal(out.top[0].name, 'Asha');
});

test('made-up runs are turned away or earn only what they replay to', async () => {
  const { start, save, wait } = setup();
  const t = await start(), run = play(newRun(t.seed), 60);
  assert.equal((await save(A, t, run))[0], 400, 'finished faster than time allows');
  wait(run);
  const still = await save(A, t, { log: [], steps: run.steps });
  assert.equal(still[1].saved, score(replay(t.seed, [], run.steps)), 'no key presses earns only what standing still earns');
  assert.ok(still[1].saved < score(run));
  assert.equal((await save(B, t, run))[0], 400, 'someone else’s run');
  assert.equal((await save(A, { id: B }, run))[0], 410, 'unknown run');
  assert.equal((await save(A, t, run, { rules: 0 }))[0], 409);
  for (const log of [[[5, 'x']], [[9, 'l'], [3, 'l']], [[-1, 'l']], 'l', [[1.5, 'l']], [[0, '']]]) assert.equal((await save(A, t, { log, steps: 100 }))[0], 400);
});

test('too many saves in a minute are refused', async () => {
  const { start, save } = setup();
  const t = await start();
  let last;
  for (let i = 0; i < 13; i++) [last] = await save(A, t, { log: [], steps: 1 });
  assert.equal(last, 429);
});

test('names', () => {
  for (const ok of ['Asha', 'ಸಮರ್ಥ', 'समर्थ', 'BMTC 500-K', "D'Souza", 'Akshit', 'Harshit 07', 'Nazia', 'Rakshita']) assert.equal(cleanName(ok), ok);
  for (const bad of ['', 'a', '  ', 'x'.repeat(17), '<b>hi</b>', 'go to x.com', 'f u c k', 'sh1t', 'sh i t', 'big shit', '---', null, 7]) assert.equal(cleanName(bad), null, String(bad));
});
