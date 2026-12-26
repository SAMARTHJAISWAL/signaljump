// server/scores.js
import { createHash, randomInt, randomUUID } from "node:crypto";

// src/course.js
var LANE = 2.6;
var GANTRY = 30;
var STOPS = [
  { en: "Silk Board", kn: "\u0CB8\u0CBF\u0CB2\u0CCD\u0C95\u0CCD \u0CAC\u0CCB\u0CB0\u0CCD\u0CA1\u0CCD" },
  { en: "HSR Layout", kn: "\u0C8E\u0C9A\u0CCD\u200C\u0C8E\u0CB8\u0CCD\u200C\u0C86\u0CB0\u0CCD \u0CB2\u0CC7\u0C94\u0C9F\u0CCD" },
  { en: "27th Main, HSR", kn: "27\u0CA8\u0CC7 \u0CAE\u0CC1\u0C96\u0CCD\u0CAF\u0CB0\u0CB8\u0CCD\u0CA4\u0CC6" },
  { en: "Agara", kn: "\u0C85\u0C97\u0CB0" },
  { en: "Koramangala", kn: "\u0C95\u0CCB\u0CB0\u0CAE\u0C82\u0C97\u0CB2" },
  { en: "Outer Ring Road", kn: "\u0CB9\u0CCA\u0CB0 \u0CB5\u0CB0\u0CCD\u0CA4\u0CC1\u0CB2 \u0CB0\u0CB8\u0CCD\u0CA4\u0CC6" },
  { en: "Marathahalli", kn: "\u0CAE\u0CBE\u0CB0\u0CA4\u0CCD\u0CA4\u0CB9\u0CB3\u0CCD\u0CB3\u0CBF" },
  { en: "Mahadevapura", kn: "\u0CAE\u0CB9\u0CA6\u0CC7\u0CB5\u0CAA\u0CC1\u0CB0" },
  { en: "Domlur", kn: "\u0CA6\u0CCA\u0CAE\u0CCD\u0CAE\u0CB2\u0CC2\u0CB0\u0CC1" },
  { en: "100 Feet Road", kn: "100 \u0C85\u0CA1\u0CBF \u0CB0\u0CB8\u0CCD\u0CA4\u0CC6" },
  { en: "Indiranagar", kn: "\u0C87\u0C82\u0CA6\u0CBF\u0CB0\u0CBE\u0CA8\u0C97\u0CB0" }
];
var LAST = STOPS.length - 1;
var STREETS_PER_STOP = 2;
function stopAt(n) {
  const k = n % (2 * LAST);
  return k <= LAST ? k : 2 * LAST - k;
}
var KINDS = {
  auto: { act: "block", len: 2.7, w: 1.45, fail: "crash" },
  car: { act: "block", len: 4, w: 1.8, fail: "crash" },
  bus: { act: "block", len: 10.5, w: 2.3, fail: "crash" },
  tanker: { act: "block", len: 7, w: 2.1, fail: "crash" },
  scooter: { act: "block", len: 1.8, w: 0.8, fail: "crash", v: 7 },
  cow: { act: "jump", len: 1.5, w: 2, h: 0.95, fail: "crash" },
  barricade: { act: "jump", len: 0.5, w: 2.2, h: 0.95, fail: "crash" },
  pothole: { act: "jump", len: 2.4, w: 1.9, h: 0.12, fail: "trip" },
  drain: { act: "jump", len: 2.6, w: 8.4, h: 0.12, fail: "trip", wide: true },
  cables: { act: "slide", len: 0.5, w: 8.4, fail: "trip", wide: true },
  girder: { act: "slide", len: 0.6, w: 2.4, fail: "crash" }
};
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var speedAt = (dist) => 11 + 11.5 * dist / (dist + 1700);
var VEHICLES = ["auto", "auto", "auto", "car", "car", "bus", "bus", "tanker"];
var LOW = ["pothole", "pothole", "barricade", "cow"];
function makeSegment(i, prev, seed) {
  const r = rng(seed * 7919 + i * 104729 + 17);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const L = 150 + Math.round(r() * 40);
  const heading = prev ? prev.heading + prev.turn : 0;
  const turn2 = heading === 0 ? r() < 0.5 ? -1 : 1 : -heading;
  const stop = i % STREETS_PER_STOP === 0 ? stopAt(i / STREETS_PER_STOP) : null;
  const start = prev ? prev.start + prev.L : 0;
  const origin = prev ? [prev.origin[0] + dirOf(prev.heading)[0] * prev.L, prev.origin[1] + dirOf(prev.heading)[1] * prev.L] : [0, 0];
  const obs = [];
  const items = [];
  const hard = Math.min(1, start / 2400);
  let s = i === 0 ? 62 : stop !== null ? 46 : 30;
  let safe = 0;
  while (s < L - 30) {
    const gap = Math.max(12, speedAt(start + s) * (1.25 - 0.3 * hard));
    const from = s;
    const roll = r();
    const add = (kind, lane, back = 0) => obs.push({ kind, lane, s: s + back, row: s, id: `${i}:${obs.length}` });
    let len = 3;
    let over = false;
    if (roll < 0.1) {
      add("drain", 0);
      len = 2.6;
      over = true;
    } else if (roll < 0.21) {
      add("cables", 0);
      len = 0.5;
    } else if (roll < 0.33 && s + 30 < L - 30) {
      s += 24;
      const lane = pick([-1, 0, 1]);
      add("scooter", lane);
      const others = [-1, 0, 1].filter((l) => l !== lane);
      safe = pick(others);
      if (r() < 0.6) add("pothole", others.find((l) => l !== safe));
    } else {
      safe = Math.max(-1, Math.min(1, safe + pick([-1, 0, 1, safe ? -safe : 1])));
      for (const lane of [-1, 0, 1]) {
        if (lane === safe) continue;
        if (r() < 0.78 + 0.18 * hard) {
          const jam = r() < 0.68 ? 8 + r() * 16 : 1;
          let back = 0;
          do {
            let kind = pick(VEHICLES);
            if (s + back + KINDS[kind].len > L - 24) kind = "auto";
            if (s + back + KINDS[kind].len > L - 24) break;
            add(kind, lane, back);
            back += KINDS[kind].len;
            len = Math.max(len, back);
            back += 0.8 + r() * 0.8;
          } while (back < jam);
        } else if (r() < 0.6) add(pick(LOW), lane);
      }
      if (r() < 0.25 + 0.35 * hard) {
        const kind = r() < 0.7 ? pick(LOW) : "girder";
        add(kind, safe);
        over = KINDS[kind].act === "jump";
      }
    }
    const kindHere = obs.find((o) => o.row === s && (o.lane === safe || KINDS[o.kind].wide));
    if (r() < 0.62) {
      const n = Math.max(6, Math.floor((len + 4) / 1.9));
      for (let c = 0; c < n; c++) {
        const cs = s - 4.5 + c * 1.9;
        const y = over && kindHere ? 0.7 + 1.15 * Math.max(0, 1 - (c - 2.6) / 2.9 * ((c - 2.6) / 2.9)) : 0.7;
        if (kindHere && KINDS[kindHere.kind].act === "slide" && Math.abs(cs - s) < 1.6) continue;
        if (cs > from - 8) items.push({ kind: "coin", lane: safe, s: cs, y, id: `${i}c${items.length}` });
      }
    } else if (r() < 0.2 && start + s > 150) {
      items.push({ kind: r() < 0.55 ? "coffee" : "magnet", lane: safe, s: s + len + gap * 0.5, y: 0.9, id: `${i}p${items.length}` });
    }
    s += len + gap * (0.95 + r() * 0.35);
  }
  return { i, L, heading, turn: turn2, stop, start, origin, obs, items: items.filter((c) => c.s < L - 14), metro: r() < 0.45 && i > 0, seed: Math.floor(r() * 1e9) };
}
function dirOf(h) {
  return [[0, -1], [1, 0], [0, 1], [-1, 0]][(h % 4 + 4) % 4];
}

// src/run.js
var GRAVITY = 27;
var JUMP = 8.9;
var SLIDE = 0.68;
var TURN_EARLY = 15;
var TURN_LATE = 2.7;
var RULES = 2;
var STEP = 1 / 120;
var CHASE = 6;
var LANE_TIME = 0.16;
function newRun(seed) {
  const segs = [makeSegment(0, null, seed)];
  for (let i = 1; i < 4; i++) segs.push(makeSegment(i, segs[i - 1], seed));
  return {
    seed,
    segs,
    at: 0,
    s: 6,
    x: 0,
    lane: 0,
    from: 0,
    y: 0,
    vy: 0,
    slide: 0,
    dive: false,
    queued: 0,
    speed: speedAt(0),
    dist: 0,
    coins: 0,
    time: 0,
    chase: 3,
    coffee: 0,
    magnet: 0,
    state: "run",
    cause: null,
    reached: -1,
    taken: /* @__PURE__ */ new Set(),
    moved: /* @__PURE__ */ new Map(),
    smashed: /* @__PURE__ */ new Set(),
    won: false,
    events: [],
    steps: 0,
    log: []
  };
}
var seg = (run) => run.segs[run.at];
var score = (run) => Math.floor(run.dist) + run.coins * 10;
var obstacleS = (run, o) => o.s - (run.moved.get(o.id) || 0);
function inTurnZone(run) {
  return run.s > seg(run).L - TURN_EARLY;
}
function press(run, key) {
  if (run.state !== "run") return;
  run.log.push([run.steps, key[0]]);
  if (key === "left" || key === "right") {
    const d = key === "left" ? -1 : 1;
    if (inTurnZone(run) && d === seg(run).turn) {
      run.queued = d;
      return;
    }
    const next = Math.max(-1, Math.min(1, run.lane + d));
    if (next === run.lane) return;
    run.from = run.lane;
    run.lane = next;
    run.events.push("swish");
  } else if (key === "up") {
    if (run.y <= 0.05) {
      run.vy = JUMP;
      run.y = 0.06;
      run.slide = 0;
      run.events.push("jump");
    }
  } else if (key === "down") {
    if (run.y > 0.05) {
      run.vy = Math.min(run.vy, -15);
      run.dive = true;
    } else {
      run.slide = SLIDE;
      run.events.push("slide");
    }
  }
}
function trip(run, cause) {
  if (run.chase > 0 && run.time > 3) return end(run, "caught", cause);
  run.chase = CHASE;
  run.events.push("trip");
}
function end(run, how, cause) {
  run.state = "dead";
  run.cause = { how, kind: cause };
  run.events.push(how === "caught" ? "caught" : "crash");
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
  run.events.push("turn");
}
function step(run, dt = STEP) {
  if (run.state !== "run") return;
  run.steps++;
  run.time += dt;
  run.speed = speedAt(run.dist) * (run.coffee > 0 ? 1.3 : 1);
  const ds = run.speed * dt;
  run.s += ds;
  run.dist += ds;
  for (const k of ["chase", "coffee", "magnet", "slide"]) run[k] = Math.max(0, run[k] - dt);
  const goal = run.lane * LANE;
  const dx = LANE / LANE_TIME * dt;
  run.x += Math.max(-dx, Math.min(dx, goal - run.x));
  if (run.y > 0 || run.vy > 0) {
    run.vy -= GRAVITY * dt;
    run.y += run.vy * dt;
    if (run.y <= 0) {
      run.y = 0;
      run.vy = 0;
      if (run.dive) {
        run.slide = SLIDE;
        run.events.push("slide");
      } else run.events.push("land");
      run.dive = false;
    }
  }
  let here = seg(run);
  if (run.queued && run.s >= here.L) {
    turn(run);
    here = seg(run);
  } else if (run.s > here.L + TURN_LATE) return end(run, "crash", "corner");
  if (here.stop !== null && run.s >= GANTRY && run.reached < here.i / STREETS_PER_STOP) {
    run.reached = here.i / STREETS_PER_STOP;
    run.events.push("stop");
    if (run.reached === LAST && !run.won) {
      run.won = true;
      run.state = "won";
      return;
    }
  }
  for (const o of here.obs) {
    const k = KINDS[o.kind];
    if (k.v && o.s - run.s < 55 && run.s < o.s + 5) run.moved.set(o.id, (run.moved.get(o.id) || 0) + k.v * dt);
    if (run.smashed.has(o.id)) continue;
    const s = obstacleS(run, o);
    if (run.s + 0.25 < s || run.s - 0.25 > s + k.len) continue;
    const gap = k.wide ? 0 : Math.abs(run.x - o.lane * LANE);
    if (gap > k.w / 2 + 0.28) continue;
    if (k.act === "jump" && run.y > Math.max(0.05, k.h - 0.25)) continue;
    if (k.act === "slide" && run.slide > 0) continue;
    if (run.coffee > 0) {
      run.smashed.add(o.id);
      run.events.push("smash");
      continue;
    }
    if (k.act === "jump" && k.h < 0.2 && run.s < s + 0.35) continue;
    if (k.fail === "trip") {
      run.smashed.add(o.id);
      trip(run, o.kind);
      if (run.state !== "run") return;
      continue;
    }
    if (run.lane === o.lane && run.from !== o.lane && Math.abs(run.x - goal) > 0.3 && run.s > s + 0.5) {
      const back = run.from;
      run.from = run.lane;
      run.lane = back;
      trip(run, o.kind);
      if (run.state !== "run") return;
      continue;
    }
    if (run.lane !== o.lane && !k.wide) continue;
    return end(run, "crash", o.kind);
  }
  for (const c of here.items) {
    if (run.taken.has(c.id)) continue;
    const pull = run.magnet > 0 && c.kind === "coin";
    if (Math.abs(c.s - run.s) > (pull ? 5 : 0.8)) continue;
    if (!pull && (Math.abs(c.lane * LANE - run.x) > 1.1 || Math.abs(c.y - 0.9 - run.y) > 1.15)) continue;
    run.taken.add(c.id);
    if (c.kind === "coin") run.coins++;
    else run[c.kind] = c.kind === "coffee" ? 5 : 9;
    run.events.push(c.kind);
  }
}
function carryOn(run) {
  if (run.state === "won") {
    run.log.push([run.steps, "c"]);
    run.state = "run";
    run.chase = 3;
  }
}
var KEY = { l: "left", r: "right", u: "up", d: "down" };
function replay(seed, log, steps) {
  const run = newRun(seed);
  let i = 0;
  for (; ; ) {
    while (i < log.length && log[i][0] === run.steps) {
      const key = log[i++][1];
      if (key === "c") carryOn(run);
      else press(run, KEY[key]);
    }
    if (run.state !== "run" || run.steps >= steps) return run;
    step(run);
    run.events.length = 0;
  }
}

// server/scores.js
var TICKET_LIFE = 6 * 3600;
var MAX_STEPS = 40 * 60 / STEP;
var MAX_LOG = 12e3;
var TOP = 20;
var BOARD = "sj:board";
var PEOPLE = "sj:people";
var RUDE = /fuck|cunt|nigg|fag+ot|hitler|bitch|whore|slut|chutiy|madarch|bhench|behench|bhosd|gaandu|sulemag|bolimag/;
var RUDE_ALONE = /^(shit|nazi|rape|rapist|porn|randi)$/;
function cleanName(raw) {
  if (typeof raw !== "string") return null;
  const name = raw.normalize("NFKC").replace(/\s+/g, " ").trim();
  if ([...name].length < 2 || [...name].length > 16) return null;
  if (!/^[\p{L}\p{M}\p{N} _'-]+$/u.test(name) || !/[\p{L}\p{N}]/u.test(name) || new RegExp("\\p{M}{5}", "u").test(name)) return null;
  const plain = name.toLowerCase().replace(/[013457]/g, (c) => ({ 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t" })[c]);
  const joined = plain.replace(/[^\p{L}]/gu, "");
  return RUDE.test(joined) || [joined, ...plain.split(/[ _'-]/)].some((w) => RUDE_ALONE.test(w)) ? null : name;
}
function goodLog(log, steps) {
  if (!Number.isInteger(steps) || steps < 1 || steps > MAX_STEPS || !Array.isArray(log) || log.length > MAX_LOG) return false;
  let last = 0;
  return log.every((e) => {
    const ok = Array.isArray(e) && e.length === 2 && Number.isInteger(e[0]) && e[0] >= last && e[0] <= steps && "lrudc".includes(e[1]) && e[1]?.length === 1;
    last = ok ? e[0] : last;
    return ok;
  });
}
var hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 32);
var isPlayer = (p) => typeof p === "string" && /^[0-9a-f-]{36}$/.test(p);
function makeBoard(redis, now = Date.now) {
  async function board(player) {
    const me = isPlayer(player) ? hash(player) : null;
    const [flat, rank, mine] = await Promise.all([
      redis("ZRANGE", BOARD, 0, TOP - 1, "REV", "WITHSCORES"),
      me ? redis("ZREVRANK", BOARD, me) : null,
      me ? redis("ZSCORE", BOARD, me) : null
    ]);
    const ids = flat.filter((_, i) => i % 2 === 0);
    const people = ids.length ? await redis("HMGET", PEOPLE, ...ids) : [];
    const top = ids.map((id, i) => ({ ...JSON.parse(people[i] || '{"name":"Runner"}'), score: Number(flat[i * 2 + 1]), me: id === me }));
    return { top, me: rank === null ? null : { rank: rank + 1, score: Number(mine) } };
  }
  async function limit(ip, kind, most) {
    const key = `sj:rate:${kind}:${hash(ip)}:${Math.floor(now() / 6e4)}`;
    const n = await redis("INCR", key);
    if (n === 1) await redis("EXPIRE", key, 120);
    return n <= most;
  }
  return async function handle2(method, body, player, ip) {
    if (method === "GET") return [200, await board(player)];
    if (method !== "POST" || !body || typeof body !== "object") return [405, { error: "Not allowed." }];
    if (body.type === "start") {
      if (!await limit(ip, "start", 40)) return [429, { error: "Too many runs at once. Wait a minute." }];
      const id = randomUUID(), seed = randomInt(1, 1e9);
      await redis("SET", `sj:run:${id}`, JSON.stringify({ seed, at: now() }), "EX", TICKET_LIFE);
      return [200, { id, seed, rules: RULES }];
    }
    if (body.type !== "save") return [400, { error: "Not allowed." }];
    if (!await limit(ip, "save", 12)) return [429, { error: "Too many tries. Wait a minute." }];
    if (body.rules !== RULES) return [409, { error: "The game has been updated. Reload the page to save scores." }];
    const name = cleanName(body.name);
    if (!name) return [400, { error: "Use 2 to 16 letters or numbers, and keep it polite." }];
    if (!isPlayer(player) || !isPlayer(body.id) || !goodLog(body.log, body.steps)) return [400, { error: "This run can\u2019t be saved." }];
    const raw = await redis("GET", `sj:run:${body.id}`);
    if (!raw) return [410, { error: "This run is too old to save." }];
    const ticket = JSON.parse(raw), me = hash(player);
    if (body.steps * STEP > (now() - ticket.at) / 1e3 + 3) return [400, { error: "This run can\u2019t be saved." }];
    const owner = `sj:owner:${body.id}`;
    if (!await redis("SET", owner, me, "NX", "EX", TICKET_LIFE) && await redis("GET", owner) !== me) return [400, { error: "This run can\u2019t be saved." }];
    const run = replay(ticket.seed, body.log, body.steps);
    const points = score(run);
    const before = await redis("ZSCORE", BOARD, me);
    if (before === null || points > Number(before)) {
      await redis("HSET", PEOPLE, me, JSON.stringify({ name, stop: run.reached < 0 ? 0 : stopAt(run.reached), back: run.won }));
      await redis("ZADD", BOARD, "GT", points, me);
    }
    return [200, { ...await board(player), saved: points }];
  };
}
function upstash(url2, token2) {
  return async (...command) => {
    const res = await fetch(url2, { method: "POST", headers: { Authorization: `Bearer ${token2}` }, body: JSON.stringify(command) });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || `store ${res.status}`);
    return data.result;
  };
}

// server/api.js
var url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
var token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
var handle = url && token ? makeBoard(upstash(url, token)) : null;
async function api(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!handle) return res.status(503).json({ error: "The leaderboard is not switched on." });
  try {
    const ip = String(req.headers["x-real-ip"] || "unknown");
    const [status, out] = await handle(req.method, req.body, req.headers["x-player"], ip);
    res.status(status).json(out);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "The leaderboard is not answering. Try again." });
  }
}
export {
  api as default
};
