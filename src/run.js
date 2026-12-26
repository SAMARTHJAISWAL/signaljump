// One run, from the first step to the last. Pure state: main.js draws it, the tests play it.
import { KINDS, LANE, GANTRY, LAST, STREETS_PER_STOP, makeSegment, speedAt } from './course.js';

const GRAVITY = 27;
const JUMP = 8.9;
const SLIDE = 0.68;
const TURN_EARLY = 15;
const TURN_LATE = 2.7;
export const RULES = 1; // raise this whenever a change here or in course.js would alter a replay
export const STEP = 1 / 120;
export const CHASE = 6; // seconds the cop stays close after a trip
const LANE_TIME = 0.16;

export function newRun(seed) {
  const segs = [makeSegment(0, null, seed)];
  for (let i = 1; i < 4; i++) segs.push(makeSegment(i, segs[i - 1], seed));
  return {
    seed, segs, at: 0, s: 6, x: 0, lane: 0, from: 0, y: 0, vy: 0, slide: 0, dive: false, queued: 0,
    speed: speedAt(0), dist: 0, coins: 0, time: 0, chase: 3, coffee: 0, magnet: 0,
    state: 'run', cause: null, reached: -1, taken: new Set(), moved: new Map(), smashed: new Set(), won: false, events: [], steps: 0, log: [],
  };
}

export const seg = (run) => run.segs[run.at];
export const score = (run) => Math.floor(run.dist) + run.coins * 10;
export const obstacleS = (run, o) => o.s - (run.moved.get(o.id) || 0);

export function inTurnZone(run) {
  return run.s > seg(run).L - TURN_EARLY;
}

export function press(run, key) {
  if (run.state !== 'run') return;
  run.log.push([run.steps, key[0]]);
  if (key === 'left' || key === 'right') {
    const d = key === 'left' ? -1 : 1;
    if (inTurnZone(run) && d === seg(run).turn) {
      run.queued = d;
      return;
    }
    const next = Math.max(-1, Math.min(1, run.lane + d));
    if (next === run.lane) return;
    run.from = run.lane;
    run.lane = next;
    run.events.push('swish');
  } else if (key === 'up') {
    if (run.y <= 0.05) {
      run.vy = JUMP; run.y = 0.06; run.slide = 0;
      run.events.push('jump');
    }
  } else if (key === 'down') {
    if (run.y > 0.05) { run.vy = Math.min(run.vy, -15); run.dive = true; }
    else { run.slide = SLIDE; run.events.push('slide'); }
  }
}

function trip(run, cause) {
  if (run.chase > 0 && run.time > 3) return end(run, 'caught', cause);
  run.chase = CHASE;
  run.events.push('trip');
}

function end(run, how, cause) {
  run.state = 'dead';
  run.cause = { how, kind: cause };
  run.events.push(how === 'caught' ? 'caught' : 'crash');
}

function turn(run) {
  const old = seg(run);
  const side = old.turn;
  const t = side * run.x;
  const x = -side * (run.s - old.L);
  run.at++;
  const last = run.segs[run.segs.length - 1];
  run.segs.push(makeSegment(last.i + 1, last, run.seed));
  run.s = t;
  run.x = x;
  run.lane = run.from = Math.max(-1, Math.min(1, Math.round(x / LANE)));
  run.queued = 0;
  run.events.push('turn');
}

export function step(run, dt = STEP) {
  if (run.state !== 'run') return;
  run.steps++;
  run.time += dt;
  run.speed = speedAt(run.dist) * (run.coffee > 0 ? 1.3 : 1);
  const ds = run.speed * dt;
  run.s += ds;
  run.dist += ds;
  for (const k of ['chase', 'coffee', 'magnet', 'slide']) run[k] = Math.max(0, run[k] - dt);

  const goal = run.lane * LANE;
  const dx = (LANE / LANE_TIME) * dt;
  run.x += Math.max(-dx, Math.min(dx, goal - run.x));
  if (run.y > 0 || run.vy > 0) {
    run.vy -= GRAVITY * dt;
    run.y += run.vy * dt;
    if (run.y <= 0) {
      run.y = 0; run.vy = 0;
      if (run.dive) { run.slide = SLIDE; run.events.push('slide'); } else run.events.push('land');
      run.dive = false;
    }
  }

  let here = seg(run);
  if (run.queued && run.s >= here.L) { turn(run); here = seg(run); }
  else if (run.s > here.L + TURN_LATE) return end(run, 'crash', 'corner');

  if (here.stop !== null && run.s >= GANTRY && run.reached < here.i / STREETS_PER_STOP) {
    run.reached = here.i / STREETS_PER_STOP;
    run.events.push('stop');
    if (run.reached === LAST && !run.won) { run.won = true; run.state = 'won'; return; }
  }

  for (const o of here.obs) {
    const k = KINDS[o.kind];
    if (k.v && o.s - run.s < 55 && run.s < o.s + 5) run.moved.set(o.id, (run.moved.get(o.id) || 0) + k.v * dt);
    if (run.smashed.has(o.id)) continue;
    const s = obstacleS(run, o);
    if (run.s + 0.25 < s || run.s - 0.25 > s + k.len) continue;
    const gap = k.wide ? 0 : Math.abs(run.x - o.lane * LANE);
    if (gap > k.w / 2 + 0.28) continue;
    if (k.act === 'jump' && run.y > Math.max(0.05, k.h - 0.25)) continue;
    if (k.act === 'slide' && run.slide > 0) continue;
    if (run.coffee > 0) { run.smashed.add(o.id); run.events.push('smash'); continue; }
    if (k.act === 'jump' && k.h < 0.2 && run.s < s + 0.35) continue;
    if (k.fail === 'trip') { run.smashed.add(o.id); trip(run, o.kind); if (run.state !== 'run') return; continue; }
    // Brushing the side of something you steered into: bounce back to the lane you came from.
    if (run.lane === o.lane && run.from !== o.lane && Math.abs(run.x - goal) > 0.3 && run.s > s + 0.5) {
      const back = run.from;
      run.from = run.lane; run.lane = back;
      trip(run, o.kind);
      if (run.state !== 'run') return;
      continue;
    }
    if (run.lane !== o.lane && !k.wide) continue; // already on the way out
    return end(run, 'crash', o.kind);
  }

  for (const c of here.items) {
    if (run.taken.has(c.id)) continue;
    const pull = run.magnet > 0 && c.kind === 'coin';
    if (Math.abs(c.s - run.s) > (pull ? 5 : 0.8)) continue;
    if (!pull && (Math.abs(c.lane * LANE - run.x) > 1.1 || Math.abs(c.y - 0.9 - run.y) > 1.15)) continue;
    run.taken.add(c.id);
    if (c.kind === 'coin') run.coins++;
    else run[c.kind] = c.kind === 'coffee' ? 5 : 9;
    run.events.push(c.kind);
  }
}

export function carryOn(run) {
  if (run.state === 'won') { run.log.push([run.steps, 'c']); run.state = 'run'; run.chase = 3; }
}

// Runs a recorded game again from its seed and key presses.
const KEY = { l: 'left', r: 'right', u: 'up', d: 'down' };
export function replay(seed, log, steps) {
  const run = newRun(seed);
  let i = 0;
  for (;;) {
    while (i < log.length && log[i][0] === run.steps) {
      const key = log[i++][1];
      if (key === 'c') carryOn(run); else press(run, KEY[key]);
    }
    if (run.state !== 'run' || run.steps >= steps) return run;
    step(run);
    run.events.length = 0;
  }
}

// Plays the game by looking at what is ahead. Used by the tests, and by ?demo in the browser.
export function autopilot(run) {
  const here = seg(run);
  if (inTurnZone(run)) {
    if (!run.queued && run.s > here.L - 8) press(run, here.turn < 0 ? 'left' : 'right');
    return;
  }
  const ahead = here.obs.filter((o) => obstacleS(run, o) + KINDS[o.kind].len > run.s - 0.4 && !run.smashed.has(o.id));
  if (!ahead.length) return;
  const row = ahead.filter((o) => o.row === ahead[0].row);
  const inLane = (l) => row.find((o) => KINDS[o.kind].wide || o.lane === l);
  const cost = (l) => { const o = inLane(l); return !o ? 0 : KINDS[o.kind].act === 'block' ? 99 : 1; };
  const d = obstacleS(run, ahead[0]) - run.s;
  const settled = Math.abs(run.x - run.lane * LANE) < 0.05;
  if (settled && d < run.speed * 1.0 + 6) {
    const best = [-1, 0, 1].sort((a, b) => cost(a) - cost(b) || Math.abs(a - run.lane) - Math.abs(b - run.lane))[0];
    const boxed = Math.abs(best - run.lane) > 1 && cost(0) === 99 && d < run.speed * 0.45;
    if (!boxed && cost(best) < cost(run.lane)) return press(run, best < run.lane ? 'left' : 'right');
  }
  const mine = inLane(run.lane);
  if (!mine) return;
  const act = KINDS[mine.kind].act;
  if (act === 'jump' && run.y === 0 && d > 0 && d < run.speed * 0.17 + 0.4) press(run, 'up');
  if (act === 'slide' && run.slide === 0 && run.y === 0 && d > 0 && d < run.speed * 0.25) press(run, 'down');
}
