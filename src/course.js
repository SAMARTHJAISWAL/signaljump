// The course: stops, obstacles, and the generator that lays them out. No graphics in here.
export const LANE = 2.6;
export const ROAD_HALF = 4.2;
export const GANTRY = 30; // a stop's sign stands this far into its first street

// Out through HSR and Koramangala, round the Outer Ring Road, and in by Domlur to Indiranagar.
export const STOPS = [
  { en: 'Silk Board', kn: 'ಸಿಲ್ಕ್ ಬೋರ್ಡ್' },
  { en: 'HSR Layout', kn: 'ಎಚ್‌ಎಸ್‌ಆರ್ ಲೇಔಟ್' },
  { en: '27th Main, HSR', kn: '27ನೇ ಮುಖ್ಯರಸ್ತೆ' },
  { en: 'Agara', kn: 'ಅಗರ' },
  { en: 'Koramangala', kn: 'ಕೋರಮಂಗಲ' },
  { en: 'Outer Ring Road', kn: 'ಹೊರ ವರ್ತುಲ ರಸ್ತೆ' },
  { en: 'Marathahalli', kn: 'ಮಾರತ್ತಹಳ್ಳಿ' },
  { en: 'Mahadevapura', kn: 'ಮಹದೇವಪುರ' },
  { en: 'Domlur', kn: 'ದೊಮ್ಮಲೂರು' },
  { en: '100 Feet Road', kn: '100 ಅಡಿ ರಸ್ತೆ' },
  { en: 'Indiranagar', kn: 'ಇಂದಿರಾನಗರ' },
];
export const LAST = STOPS.length - 1;
export const STREETS_PER_STOP = 2;

// Past Indiranagar the route runs back the way it came, and so on for ever.
export function stopAt(n) {
  const k = n % (2 * LAST);
  return k <= LAST ? k : 2 * LAST - k;
}

// act: how to get past. block = go round, jump = go over, slide = go under.
// fail: what a direct hit does. crash ends the run, trip costs your lead on the cop.
export const KINDS = {
  auto: { act: 'block', len: 2.7, w: 1.45, fail: 'crash' },
  car: { act: 'block', len: 4, w: 1.8, fail: 'crash' },
  bus: { act: 'block', len: 10.5, w: 2.3, fail: 'crash' },
  tanker: { act: 'block', len: 7, w: 2.1, fail: 'crash' },
  scooter: { act: 'block', len: 1.8, w: 0.8, fail: 'crash', v: 7 },
  cow: { act: 'jump', len: 1.5, w: 2, h: 0.95, fail: 'crash' },
  barricade: { act: 'jump', len: 0.5, w: 2.2, h: 0.95, fail: 'crash' },
  pothole: { act: 'jump', len: 2.4, w: 1.9, h: 0.12, fail: 'trip' },
  drain: { act: 'jump', len: 2.6, w: 8.4, h: 0.12, fail: 'trip', wide: true },
  cables: { act: 'slide', len: 0.5, w: 8.4, fail: 'trip', wide: true },
  girder: { act: 'slide', len: 0.6, w: 2.4, fail: 'crash' },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Plain arithmetic only: browsers disagree on the last digit of Math.exp, and the server replays every run.
export const speedAt = (dist) => 11 + (11.5 * dist) / (dist + 1700);

const VEHICLES = ['auto', 'auto', 'auto', 'car', 'car', 'bus', 'bus', 'tanker'];
const LOW = ['pothole', 'pothole', 'barricade', 'cow'];

export function makeSegment(i, prev, seed) {
  const r = rng(seed * 7919 + i * 104729 + 17);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const L = 150 + Math.round(r() * 40);
  // Heading only ever swings between -1, 0 and 1, so the street can never cross itself.
  const heading = prev ? prev.heading + prev.turn : 0;
  const turn = heading === 0 ? (r() < 0.5 ? -1 : 1) : -heading;
  const stop = i % STREETS_PER_STOP === 0 ? stopAt(i / STREETS_PER_STOP) : null;
  const start = prev ? prev.start + prev.L : 0;
  const origin = prev
    ? [prev.origin[0] + dirOf(prev.heading)[0] * prev.L, prev.origin[1] + dirOf(prev.heading)[1] * prev.L]
    : [0, 0];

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
      add('drain', 0); len = 2.6; over = true;
    } else if (roll < 0.21) {
      add('cables', 0); len = 0.5;
    } else if (roll < 0.33 && s + 30 < L - 30) {
      // Someone on the wrong side of the road. It needs clear road to ride down.
      s += 24;
      const lane = pick([-1, 0, 1]);
      add('scooter', lane);
      const others = [-1, 0, 1].filter((l) => l !== lane);
      safe = pick(others);
      if (r() < 0.6) add('pothole', others.find((l) => l !== safe));
    } else {
      safe = Math.max(-1, Math.min(1, safe + pick([-1, 0, 1, safe ? -safe : 1])));
      for (const lane of [-1, 0, 1]) {
        if (lane === safe) continue;
        if (r() < 0.78 + 0.18 * hard) {
          // A jam: vehicles nose to tail, with the safe lane as the gap between them.
          const jam = r() < 0.68 ? 8 + r() * 16 : 1;
          let back = 0;
          do {
            let kind = pick(VEHICLES);
            if (s + back + KINDS[kind].len > L - 24) kind = 'auto';
            if (s + back + KINDS[kind].len > L - 24) break;
            add(kind, lane, back);
            back += KINDS[kind].len;
            len = Math.max(len, back);
            back += 0.8 + r() * 0.8;
          } while (back < jam);
        } else if (r() < 0.6) add(pick(LOW), lane);
      }
      if (r() < 0.25 + 0.35 * hard) {
        const kind = r() < 0.7 ? pick(LOW) : 'girder';
        add(kind, safe);
        over = KINDS[kind].act === 'jump';
      }
    }
    const kindHere = obs.find((o) => o.row === s && (o.lane === safe || KINDS[o.kind].wide));
    if (r() < 0.62) {
      const n = Math.max(6, Math.floor((len + 4) / 1.9));
      for (let c = 0; c < n; c++) {
        const cs = s - 4.5 + c * 1.9;
        const y = over && kindHere ? 0.7 + 1.15 * Math.max(0, 1 - ((c - 2.6) / 2.9) * ((c - 2.6) / 2.9)) : 0.7;
        if (kindHere && KINDS[kindHere.kind].act === 'slide' && Math.abs(cs - s) < 1.6) continue;
        if (cs > from - 8) items.push({ kind: 'coin', lane: safe, s: cs, y, id: `${i}c${items.length}` });
      }
    } else if (r() < 0.2 && start + s > 150) {
      items.push({ kind: r() < 0.55 ? 'coffee' : 'magnet', lane: safe, s: s + len + gap * 0.5, y: 0.9, id: `${i}p${items.length}` });
    }
    s += len + gap * (0.95 + r() * 0.35);
  }
  return { i, L, heading, turn, stop, start, origin, obs, items: items.filter((c) => c.s < L - 14), metro: r() < 0.45 && i > 0, seed: Math.floor(r() * 1e9) };
}

export function dirOf(h) {
  return [[0, -1], [1, 0], [0, 1], [-1, 0]][((h % 4) + 4) % 4];
}
