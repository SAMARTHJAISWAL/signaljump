// The leaderboard. A browser sends its key presses, never a score: the run is played again here
// from the seed this server handed out, and the score is whatever that replay earns.
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { replay, score, RULES, STEP } from '../src/run.js';
import { stopAt } from '../src/course.js';

const TICKET_LIFE = 6 * 3600;
const MAX_STEPS = 40 * 60 / STEP;
const MAX_LOG = 12000;
export const TOP = 20;
const BOARD = 'sj:board', PEOPLE = 'sj:people';

const RUDE = /fuck|cunt|nigg|fag+ot|hitler|bitch|whore|slut|chutiy|madarch|bhench|behench|bhosd|gaandu|sulemag|bolimag/;
const RUDE_ALONE = /^(shit|nazi|rape|rapist|porn|randi)$/; // whole words only: Akshit, Nazia and Brandi are names
export function cleanName(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if ([...name].length < 2 || [...name].length > 16) return null;
  if (!/^[\p{L}\p{M}\p{N} _'-]+$/u.test(name) || !/[\p{L}\p{N}]/u.test(name) || /\p{M}{5}/u.test(name)) return null;
  const plain = name.toLowerCase().replace(/[013457]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' })[c]);
  const joined = plain.replace(/[^\p{L}]/gu, '');
  return RUDE.test(joined) || [joined, ...plain.split(/[ _'-]/)].some((w) => RUDE_ALONE.test(w)) ? null : name;
}

function goodLog(log, steps) {
  if (!Number.isInteger(steps) || steps < 1 || steps > MAX_STEPS || !Array.isArray(log) || log.length > MAX_LOG) return false;
  let last = 0;
  return log.every((e) => {
    const ok = Array.isArray(e) && e.length === 2 && Number.isInteger(e[0]) && e[0] >= last && e[0] <= steps && 'lrudc'.includes(e[1]) && e[1]?.length === 1;
    last = ok ? e[0] : last;
    return ok;
  });
}

const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 32);
const isPlayer = (p) => typeof p === 'string' && /^[0-9a-f-]{36}$/.test(p);

export function makeBoard(redis, now = Date.now) {
  async function board(player) {
    const me = isPlayer(player) ? hash(player) : null;
    const [flat, rank, mine] = await Promise.all([
      redis('ZRANGE', BOARD, 0, TOP - 1, 'REV', 'WITHSCORES'),
      me ? redis('ZREVRANK', BOARD, me) : null, me ? redis('ZSCORE', BOARD, me) : null,
    ]);
    const ids = flat.filter((_, i) => i % 2 === 0);
    const people = ids.length ? await redis('HMGET', PEOPLE, ...ids) : [];
    const top = ids.map((id, i) => ({ ...JSON.parse(people[i] || '{"name":"Runner"}'), score: Number(flat[i * 2 + 1]), me: id === me }));
    return { top, me: rank === null ? null : { rank: rank + 1, score: Number(mine) } };
  }
  async function limit(ip, kind, most) {
    const key = `sj:rate:${kind}:${hash(ip)}:${Math.floor(now() / 60000)}`;
    const n = await redis('INCR', key);
    if (n === 1) await redis('EXPIRE', key, 120);
    return n <= most;
  }

  return async function handle(method, body, player, ip) {
    if (method === 'GET') return [200, await board(player)];
    if (method !== 'POST' || !body || typeof body !== 'object') return [405, { error: 'Not allowed.' }];
    if (body.type === 'start') {
      if (!(await limit(ip, 'start', 40))) return [429, { error: 'Too many runs at once. Wait a minute.' }];
      const id = randomUUID(), seed = randomInt(1, 1e9);
      await redis('SET', `sj:run:${id}`, JSON.stringify({ seed, at: now() }), 'EX', TICKET_LIFE);
      return [200, { id, seed, rules: RULES }];
    }
    if (body.type !== 'save') return [400, { error: 'Not allowed.' }];
    if (!(await limit(ip, 'save', 12))) return [429, { error: 'Too many tries. Wait a minute.' }];
    if (body.rules !== RULES) return [409, { error: 'The game has been updated. Reload the page to save scores.' }];
    const name = cleanName(body.name);
    if (!name) return [400, { error: 'Use 2 to 16 letters or numbers, and keep it polite.' }];
    if (!isPlayer(player) || !isPlayer(body.id) || !goodLog(body.log, body.steps)) return [400, { error: 'This run can’t be saved.' }];
    const raw = await redis('GET', `sj:run:${body.id}`);
    if (!raw) return [410, { error: 'This run is too old to save.' }];
    const ticket = JSON.parse(raw), me = hash(player);
    // Nobody can finish a three-minute run in ten seconds.
    if (body.steps * STEP > (now() - ticket.at) / 1000 + 3) return [400, { error: 'This run can’t be saved.' }];
    // A run belongs to whoever saves it first.
    const owner = `sj:owner:${body.id}`;
    if (!(await redis('SET', owner, me, 'NX', 'EX', TICKET_LIFE)) && (await redis('GET', owner)) !== me) return [400, { error: 'This run can’t be saved.' }];
    const run = replay(ticket.seed, body.log, body.steps);
    const points = score(run);
    const before = await redis('ZSCORE', BOARD, me);
    if (before === null || points > Number(before)) {
      await redis('HSET', PEOPLE, me, JSON.stringify({ name, stop: run.reached < 0 ? 0 : stopAt(run.reached), back: run.won }));
      await redis('ZADD', BOARD, 'GT', points, me);
    }
    return [200, { ...(await board(player)), saved: points }];
  };
}

export function upstash(url, token) {
  return async (...command) => {
    const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(command) });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || `store ${res.status}`);
    return data.result;
  };
}

// Just enough of Redis, in memory, for the tests and for npm run dev.
export function memory() {
  const kv = new Map(), hashes = new Map(), sets = new Map();
  const of = (m, k) => m.get(k) ?? m.set(k, new Map()).get(k);
  const ranked = (k) => [...of(sets, k)].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1));
  const run = {
    GET: (k) => kv.get(k) ?? null,
    SET: (k, v, ...o) => (o.includes('NX') && kv.has(k) ? null : (kv.set(k, v), 'OK')),
    INCR: (k) => { const n = (kv.get(k) ?? 0) + 1; kv.set(k, n); return n; },
    EXPIRE: () => 1,
    HSET: (k, f, v) => { of(hashes, k).set(f, v); return 1; },
    HMGET: (k, ...f) => f.map((x) => of(hashes, k).get(x) ?? null),
    ZADD: (k, _gt, s, m) => { const z = of(sets, k); if (!(z.get(m) >= s)) z.set(m, s); return 1; },
    ZSCORE: (k, m) => { const s = of(sets, k).get(m); return s === undefined ? null : String(s); },
    ZREVRANK: (k, m) => { const i = ranked(k).findIndex((e) => e[0] === m); return i < 0 ? null : i; },
    ZRANGE: (k, a, b) => ranked(k).slice(a, b + 1).flatMap(([m, s]) => [m, String(s)]),
  };
  return async (name, ...args) => run[name](...args);
}
