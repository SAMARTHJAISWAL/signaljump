// Everything painted: roads, walls, shopfronts and signs, drawn on canvases at start-up.
import * as THREE from 'three';
import { rng } from './course.js';

export const FONT = '"Baloo Tamma 2", "Noto Sans Kannada", sans-serif';
const r = rng(42);

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
function tex(c, repeat = true, color = true) {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function speckle(g, w, h, n, tones, size = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = tones[Math.floor(r() * tones.length)];
    const s = 0.5 + r() * size;
    g.fillRect(r() * w, r() * h, s, s);
  }
}
function text(g, str, x, y, size, color, max, weight = 800) {
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${weight} ${size}px ${FONT}`;
  g.fillText(str, x, y, max);
}

export function road() {
  return tex(canvas(512, 1024, (g, w, h) => {
    g.fillStyle = '#6b6865'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 16000, ['#7a7672', '#5b5856', '#85807a', '#625f5d']);
    for (let i = 0; i < 9; i++) { // old repairs
      g.fillStyle = `rgba(28,27,31,${0.18 + r() * 0.25})`;
      g.fillRect(r() * w, r() * h, 40 + r() * 110, 50 + r() * 200);
    }
    g.fillStyle = 'rgba(25,24,28,.16)'; // tyre tracks
    for (const x of [0.12, 0.25, 0.43, 0.57, 0.75, 0.88]) g.fillRect(w * x - 14, 0, 28, h);
    g.strokeStyle = 'rgba(20,20,24,.55)';
    for (let i = 0; i < 12; i++) {
      let x = r() * w, y = r() * h;
      g.lineWidth = 1 + r() * 1.5; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 7; k++) g.lineTo((x += (r() - 0.5) * 50), (y += r() * 40));
      g.stroke();
    }
    g.fillStyle = 'rgba(240,236,222,.82)';
    for (const x of [1 / 3, 2 / 3]) { g.fillRect(w * (0.5 + (x - 0.5) * 0.93) - 5, 0, 10, h * 0.2); g.fillRect(w * (0.5 + (x - 0.5) * 0.93) - 5, h * 0.5, 10, h * 0.2); }
    g.fillStyle = 'rgba(235,190,60,.8)'; g.fillRect(12, 0, 8, h); g.fillRect(w - 20, 0, 8, h);
    speckle(g, w, h, 5000, ['rgba(96,93,90,.8)'], 2);
  }));
}

export function paving() {
  return tex(canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#a29a8d'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = 150 + r() * 26; g.fillStyle = `rgb(${v},${v - 7},${v - 20})`;
      g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    }
    speckle(g, w, h, 2500, ['#8c8476', '#b8b0a2', '#7d766b']);
  }));
}
export function kerb() {
  return tex(canvas(128, 16, (g) => {
    g.fillStyle = '#e8b92e'; g.fillRect(0, 0, 64, 16);
    g.fillStyle = '#2a292b'; g.fillRect(64, 0, 64, 16);
    speckle(g, 128, 16, 200, ['rgba(120,110,90,.6)']);
  }));
}

// A wall tile is four floors by four windows. Each has a twin that glows at night.
const WALLS = [
  { wall: '#e4c79c', trim: '#f4e6cb', kind: 'flat' },
  { wall: '#d98f73', trim: '#f3d9c5', kind: 'flat' },
  { wall: '#9fc0b5', trim: '#e9f1ea', kind: 'flat' },
  { wall: '#e9e2d2', trim: '#b8705a', kind: 'flat' },
  { wall: '#6f9ab3', trim: '#dfeaf0', kind: 'glass' },
  { wall: '#4d7f86', trim: '#c7dfde', kind: 'glass' },
  { wall: '#a4553f', trim: '#ead9bd', kind: 'stone' },
];
export function walls() {
  return WALLS.map(({ wall, trim, kind }) => {
    const lit = [];
    const map = tex(canvas(512, 512, (g, w, h) => {
      g.fillStyle = wall; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 3500, ['rgba(255,255,255,.09)', 'rgba(60,40,30,.09)'], 4);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        const X = x * 128, Y = y * 128;
        if (kind === 'glass') {
          const v = r() * 0.35;
          const grad = g.createLinearGradient(X, Y, X + 128, Y + 128);
          grad.addColorStop(0, `rgba(225,242,250,${0.25 + v})`); grad.addColorStop(1, `rgba(15,45,65,${0.35 + v})`);
          g.fillStyle = grad; g.fillRect(X + 3, Y + 5, 122, 104);
          g.fillStyle = trim; g.fillRect(X, Y + 112, 128, 12);
          g.fillStyle = 'rgba(20,40,55,.6)'; g.fillRect(X + 62, Y + 4, 4, 106);
          lit.push([X + 3, Y + 5, 122, 104]);
          continue;
        }
        g.fillStyle = trim; g.fillRect(X + 24, Y + 18, 80, 76);
        const grad = g.createLinearGradient(0, Y + 24, 0, Y + 88);
        grad.addColorStop(0, '#2c3a45'); grad.addColorStop(1, '#5d7380');
        g.fillStyle = grad; g.fillRect(X + 31, Y + 25, 66, 62);
        lit.push([X + 31, Y + 25, 66, 62]);
        g.strokeStyle = trim; g.lineWidth = 3;
        for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(X + 31 + k * 16.5, Y + 25); g.lineTo(X + 31 + k * 16.5, Y + 87); g.stroke(); }
        g.fillStyle = 'rgba(50,30,20,.3)'; g.fillRect(X + 18, Y + 96, 92, 7);
        g.fillStyle = trim; g.fillRect(X + 18, Y + 12, 92, 7);
        if (kind === 'flat' && r() < 0.4) { // washing on the grille
          for (let k = 0; k < 4; k++) { g.fillStyle = ['#c8443c', '#3568a8', '#efe9dc', '#e2a72e', '#4e8a56'][Math.floor(r() * 5)]; g.fillRect(X + 32 + k * 16, Y + 70, 13, 20 + r() * 12); }
        } else if (kind === 'flat' && r() < 0.35) { g.fillStyle = '#dcdcd6'; g.fillRect(X + 58, Y + 78, 40, 24); g.fillStyle = '#8b8e8d'; g.beginPath(); g.arc(X + 72, Y + 90, 9, 0, 7); g.fill(); }
        if (kind === 'stone') { g.fillStyle = trim; g.beginPath(); g.arc(X + 64, Y + 20, 40, Math.PI, 0); g.fill(); g.fillStyle = '#33424c'; g.beginPath(); g.arc(X + 64, Y + 25, 31, Math.PI, 0); g.fill(); }
      }
      for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(50,40,35,.09)'; g.fillRect(r() * w, 0, 4 + r() * 16, h * (0.3 + r() * 0.7)); }
    }));
    const glow = tex(canvas(512, 512, (g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
      for (const [x, y, w, h] of lit) {
        if (r() < 0.48) continue;
        g.fillStyle = kind === 'glass' ? ['#cfe6ff', '#fff3d2'][Math.floor(r() * 2)] : ['#ffcf83', '#ffe3ae', '#d6e8ff'][Math.floor(r() * 3)];
        g.globalAlpha = 0.55 + r() * 0.45; g.fillRect(x, y, w, h); g.globalAlpha = 1;
      }
    }));
    return { map, glow, glass: kind === 'glass' };
  });
}

const SHOPS = [
  ['ದರ್ಶಿನಿ', 'DARSHINI', '#b3261e', '#ffe9a8'], ['ಅಯ್ಯಂಗಾರ್ ಬೇಕರಿ', 'IYENGAR BAKERY', '#f3c62f', '#7a1d14'],
  ['ಮೆಡಿಕಲ್ಸ್', 'MEDICALS', '#f7f7f2', '#15803d'], ['ಫಿಲ್ಟರ್ ಕಾಫಿ', 'FILTER COFFEE', '#4a2a1a', '#f6dfb8'],
  ['ಮೊಬೈಲ್ ರಿಪೇರಿ', 'MOBILE REPAIR', '#1d4ed8', '#ffffff'], ['ಪುಸ್ತಕ', 'BOOKS', '#14532d', '#fdf6d8'],
  ['ಹೂವು', 'FLOWERS', '#be185d', '#fff1c9'], ['ಎಳನೀರು', 'TENDER COCONUT', '#3f8f3a', '#ffffff'],
  ['ಪಿಜಿ', 'PG FOR GENTS', '#ffffff', '#1e3a8a'], ['ದೋಸೆ', 'DOSA CORNER', '#e2701b', '#fff7e0'],
  ['ರೇಷ್ಮೆ ಸೀರೆ', 'SILK SAREES', '#6b1a4b', '#ffd98a'], ['ಜೆರಾಕ್ಸ್', 'XEROX', '#0f766e', '#ffffff'],
  // Places people know. Plain lettering in our own colours, never anyone's logo. Last entry: which stock is on show.
  ['ಇರಾನಿ ಎಸ್‌ಟಿಡಿ ಟೀ', 'IRANI STD TEA', '#7a3b12', '#ffe7b0', 3], ['ಆಶಾ ಟಿಫಿನ್ಸ್', 'ASHA TIFFINS', '#fff3cf', '#a3201a', 0],
  ['ಎಚ್‌ಎಸ್‌ಆರ್ ಹೈ ಸ್ಟ್ರೀಟ್', 'HSR HIGH STREET', '#16202c', '#ffd35c', 9], ['ನಿಫ್ಟ್ ಬೆಂಗಳೂರು', 'NIFT BENGALURU', '#f4f1ea', '#22222a', 10],
  ['ಕಾರ್ನರ್ ಹೌಸ್', 'CORNER HOUSE', '#8e1f3d', '#fff1dc', 12], ['ಕ್ಯಾಲಿಫೋರ್ನಿಯಾ ಬರಿಟೋ', 'CALIFORNIA BURRITO', '#e8a416', '#3a1d0c', 9],
  ['ನ್ಯಾಚುರಲ್ಸ್', 'NATURALS', '#2f7d3b', '#fffbe0', 12], ['ಥರ್ಡ್ ವೇವ್ ಕಾಫಿ', 'THIRD WAVE COFFEE', '#1f4e5f', '#f8ead2', 3],
  ['ಬಿಡಿಎ ಕಾಂಪ್ಲೆಕ್ಸ್', 'BDA COMPLEX', '#1e4f9c', '#ffffff', 11], ['ರಾಮೇಶ್ವರಂ ಕೆಫೆ', 'RAMESHWARAM CAFE', '#f0b429', '#5b1410', 0],
  ['ಟಾಯ್ಟ್', 'TOIT', '#20342b', '#f6d488', 9], ['ಎಂಟಿಆರ್', 'MTR', '#a81e22', '#ffffff', 0],
  ['ಗ್ಲೆನ್ಸ್ ಬೇಕ್‌ಹೌಸ್', 'GLEN’S BAKEHOUSE', '#c8475c', '#fff6ea', 1], ['ನಾಗಾರ್ಜುನ', 'NAGARJUNA', '#14613b', '#ffe79a', 0],
  ['ಇಕೋಸ್ಪೇಸ್', 'ECOSPACE', '#33475b', '#e6f2f7', 13], ['ಫ್ಯಾಕ್ಟರಿ ಔಟ್‌ಲೆಟ್', 'FACTORY OUTLET', '#d9381e', '#fff200', 10],
  ['ಫೀನಿಕ್ಸ್ ಮಾರ್ಕೆಟ್‌ಸಿಟಿ', 'PHOENIX MARKETCITY', '#3d2352', '#ffe1c2', 13], ['ಗಾಲ್ಫ್ ಲಿಂಕ್ಸ್', 'EMBASSY GOLF LINKS', '#e9efe3', '#1f5a34', 13],
  ['ನಮ್ಮ ಮೆಟ್ರೋ', 'METRO STATION', '#6b2c91', '#ffffff', 13], ['ಪಾನಿ ಪುರಿ', 'PANI PURI', '#0e7a86', '#fff3b8', 0],
];
export const EVERYDAY = 12; // shops before this one could be on any street
const [TEA, ASHA, HIGH, NIFT, CORNER, BURRITO, NATURALS, WAVE, BDA, RAMESHWARAM, TOIT, MTR, GLENS, NAGARJUNA, ECOSPACE, OUTLET, PHOENIX, GOLF, METRO, PURI] = Array.from({ length: 20 }, (_, i) => EVERYDAY + i);
// Who is on the street at each stop, in STOPS order.
export const LOCALS = [
  [TEA, ASHA, BURRITO, BDA],
  [ASHA, TEA, CORNER, HIGH, WAVE, NATURALS, BDA, BURRITO],
  [NIFT, CORNER, HIGH, BURRITO, TEA, NATURALS, PURI, WAVE, ASHA],
  [TEA, NATURALS, BDA, ASHA, BURRITO],
  [ECOSPACE, BURRITO, NAGARJUNA, WAVE],
  [OUTLET, NAGARJUNA, PURI, OUTLET, BURRITO],
  [PHOENIX, METRO, WAVE, BURRITO],
  [GOLF, TEA, BURRITO, PURI],
  [TOIT, MTR, NAGARJUNA, CORNER, WAVE, BURRITO, GLENS],
  [RAMESHWARAM, CORNER, GLENS, NATURALS, TOIT, METRO, MTR, WAVE],
];
export const SHOP_COLS = 4, SHOP_ROWS = 8;
export function shops() {
  const W = 512, H = 384;
  const paint = (night, k) => canvas(W * SHOP_COLS * k, H * SHOP_ROWS * k, (g) => {
    g.scale(k, k);
    g.fillStyle = '#000'; g.fillRect(0, 0, W * SHOP_COLS, H * SHOP_ROWS);
    SHOPS.forEach(([kn, en, bg, fg, like], i) => {
      g.save(); g.translate((i % SHOP_COLS) * W, Math.floor(i / SHOP_COLS) * H);
      g.beginPath(); g.rect(0, 0, W, H); g.clip();
      if (!night) {
        g.fillStyle = '#8d8175'; g.fillRect(0, 0, W, H);
      }
      const look = like ?? i, shut = i === 8 || i === 5;
      const grad = g.createLinearGradient(0, 130, 0, H);
      grad.addColorStop(0, night ? '#ffe0a0' : '#5b4634'); grad.addColorStop(1, night ? '#a06a30' : '#2a211c');
      if (!(night && shut)) { g.fillStyle = grad; g.fillRect(24, 128, W - 48, H - 128); }
      if (shut) {
        if (!night) for (let y = 128; y < H; y += 10) { g.fillStyle = y % 20 ? '#8fa0a6' : '#75868c'; g.fillRect(24, y, W - 48, 10); }
      } else {
        stock(g, look, night, W, H);
        g.fillStyle = night ? '#c98f4a' : '#b98d5c'; g.fillRect(24, 322, W * 0.56, H - 322);
      }
      g.globalAlpha = night ? 0.8 : 1;
      g.fillStyle = bg; g.fillRect(6, 10, W - 12, 112);
      text(g, kn, W / 2, 50, 58, fg, W - 50);
      text(g, en, W / 2, 98, 32, fg, W - 60, 700);
      g.restore();
    });
  });
  return { map: tex(paint(false, 1), false), glow: tex(paint(true, 0.5), false) };
}

// The same names on boards that stick out over the footpath, where a runner can read them.
export const BOARD_COLS = 4, BOARD_ROWS = 5;
export function hangingBoards() {
  const W = 512, H = 256;
  return tex(canvas(W * BOARD_COLS, H * BOARD_ROWS, (g) => {
    SHOPS.slice(EVERYDAY).forEach(([kn, en, bg, fg], i) => {
      g.save(); g.translate((i % BOARD_COLS) * W, Math.floor(i / BOARD_COLS) * H);
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.strokeStyle = fg; g.lineWidth = 7; g.strokeRect(13, 13, W - 26, H - 26);
      const words = en.split(' '), two = en.length > 11 && words.length > 1;
      const lines = two ? [words.slice(0, -1).join(' '), words.at(-1)] : [en];
      text(g, kn, W / 2, two ? 58 : 76, two ? 50 : 64, fg, W - 60, 700);
      lines.forEach((l, k) => text(g, l, W / 2, two ? 126 + k * 72 : 172, two ? 78 : 104, fg, W - 56));
      g.restore();
    });
  }), false);
}

// What each shop has on show, so the street does not repeat itself.
function stock(g, i, night, W, H) {
  const hue = (h, s = 60, l = 52) => { g.fillStyle = `hsl(${h} ${s}% ${night ? l + 10 : l}%)`; };
  const dot = (x, y, q) => { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); };
  const plank = (y) => { g.fillStyle = night ? '#8a5a2a' : '#8b6b49'; g.fillRect(34, y, W - 68, 6); };
  if (i === 0 || i === 3 || i === 9) { // eating places: a lit menu, steel vessels, people at the counter
    hue(42, 85, 60); g.fillRect(60, 146, W - 120, 62);
    g.fillStyle = '#5a1d12'; for (let x = 0; x < 4; x++) for (let y = 0; y < 3; y++) g.fillRect(76 + x * 94, 157 + y * 16, 48 + r() * 24, 6);
    for (let x = 0; x < 4; x++) { hue([210, 350, 120, 30][x], 45, 45); g.beginPath(); g.ellipse(90 + x * 108, 318, 36, 60, 0, Math.PI, 0); g.fill(); g.fillStyle = '#8a5a3c'; dot(90 + x * 108, 242, 19); g.fillStyle = '#17110f'; g.beginPath(); g.arc(90 + x * 108, 237, 20, Math.PI, 0); g.fill(); }
  } else if (i === 1) { // cakes and buns
    for (let y = 0; y < 3; y++) { plank(196 + y * 46); for (let x = 50; x < W - 60; x += 38) { hue(28 + r() * 16, 70, 45 + r() * 22); g.beginPath(); g.ellipse(x + 14, 196 + y * 46, 16, 20, 0, Math.PI, 0); g.fill(); } }
  } else if (i === 4) { // phones
    for (let y = 0; y < 3; y++) for (let x = 0; x < 11; x++) { g.fillStyle = '#101216'; g.fillRect(44 + x * 39, 146 + y * 58, 28, 48); hue(r() * 360, 65, 58); g.fillRect(47 + x * 39, 150 + y * 58, 22, 40); }
  } else if (i === 6) { // garlands
    for (let x = 48; x < W - 40; x += 23) { const h = [42, 28, 0, 330][Math.floor(r() * 4)]; for (let y = 134; y < 250 + r() * 60; y += 11) { hue(h, h ? 90 : 0, h ? 56 : 90); dot(x, y, 8); } }
  } else if (i === 7) { // coconuts
    for (let y = 0; y < 5; y++) for (let x = 0; x < 11 - (y % 2); x++) { hue(92 + r() * 16, 48, 36 + r() * 14); dot(60 + x * 39 + (y % 2) * 19, 196 + y * 32, 21); }
  } else if (i === 10) { // saris
    for (let x = 40; x < W - 50; x += 41) { const h = [330, 20, 280, 160, 45, 355][Math.floor(r() * 6)]; hue(h, 65, 42); g.fillRect(x, 136, 37, 182); hue(46, 85, 58); g.fillRect(x, 292, 37, 13); g.fillRect(x + 31, 136, 4, 182); }
  } else if (i === 12) { // ice cream: tubs under glass, cones above
    hue(200, 30, 86); g.fillRect(40, 226, W - 80, 92);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 8; x++) { hue([340, 28, 95, 45, 15, 275][Math.floor(r() * 6)], 62, 66); g.beginPath(); g.ellipse(76 + x * 51, 252 + y * 40, 22, 14, 0, 0, 7); g.fill(); }
    for (let x = 0; x < 7; x++) { g.fillStyle = '#d99a4e'; g.beginPath(); g.moveTo(70 + x * 60, 176); g.lineTo(102 + x * 60, 176); g.lineTo(86 + x * 60, 216); g.fill(); hue([340, 28, 95, 45][x % 4], 65, 70); dot(86 + x * 60, 166, 18); }
  } else if (i === 13) { // a glass lobby
    for (let x = 0; x < 4; x++) { hue(200, 32, 58 + x * 4); g.fillRect(36 + x * 112, 140, 104, 178); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(50 + x * 112, 318); g.lineTo(90 + x * 112, 140); g.lineTo(112 + x * 112, 140); g.lineTo(72 + x * 112, 318); g.fill(); }
  } else { // medicines, paper
    for (let y = 0; y < 3; y++) { plank(196 + y * 48); for (let x = 40; x < W - 50; x += 21) { hue([200, 150, 0, 40][Math.floor(r() * 4)], i === 11 ? 10 : 45, 62 + r() * 22); const q = 16 + r() * 20; g.fillRect(x, 196 + y * 48 - q, 17, q); } }
  }
}

function sign(w, h, draw) { return tex(canvas(w, h, draw), false); }

export function stopSign(stop) {
  return sign(1024, 256, (g, w, h) => {
    g.fillStyle = '#0b6b3f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
    text(g, stop.kn, w / 2, 98, 108, '#fff', w - 90);
    text(g, stop.en, w / 2, 196, 74, '#fff', w - 90, 700);
  });
}
export function diversion(turn) {
  return sign(1024, 384, (g, w, h) => {
    g.fillStyle = '#f4b81c'; g.fillRect(0, 0, w, h);
    g.save(); g.beginPath(); g.rect(0, 0, w, 44); g.rect(0, h - 44, w, 44); g.clip();
    g.fillStyle = '#1c1b1d';
    for (let x = -h; x < w; x += 90) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 45, h); g.lineTo(x + 45 + h, 0); g.lineTo(x + h, 0); g.fill(); }
    g.restore();
    const cx = turn < 0 ? 170 : w - 170;
    g.fillStyle = '#1c1b1d'; g.save(); g.translate(cx, h / 2); g.scale(turn, 1);
    g.beginPath(); g.moveTo(118, 0); g.lineTo(18, -88); g.lineTo(18, -34); g.lineTo(-110, -34); g.lineTo(-110, 34); g.lineTo(18, 34); g.lineTo(18, 88); g.fill(); g.restore();
    const tx = turn < 0 ? 660 : w - 660;
    text(g, 'ಮೆಟ್ರೋ ಕಾಮಗಾರಿ', tx, 118, 78, '#1c1b1d', 620);
    text(g, 'METRO WORK', tx, 200, 78, '#1c1b1d', 620);
    text(g, 'TAKE DIVERSION', tx, 280, 62, '#a3201a', 620, 700);
  });
}
export function busBack() {
  return sign(512, 128, (g, w, h) => {
    g.fillStyle = '#121212'; g.fillRect(0, 0, w, h);
    text(g, '500-D  ಸಿಲ್ಕ್ ಬೋರ್ಡ್', w / 2, 70, 66, '#ffae2b', w - 30);
  });
}
export function barricade() {
  return sign(512, 192, (g, w, h) => {
    g.fillStyle = '#f2c021'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#15337a'; g.fillRect(0, 50, w, 92);
    text(g, 'ನಿಧಾನ  GO SLOW', w / 2, 102, 62, '#fff', w - 40);
  });
}
export function girder() {
  return sign(512, 128, (g, w, h) => {
    g.fillStyle = '#d6322a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    for (let x = -h; x < w; x += 128) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 64, h); g.lineTo(x + 64 + h, 0); g.lineTo(x + h, 0); g.fill(); }
  });
}
export function shirt() {
  return sign(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    text(g, 'ON THE', w / 2, 96, 54, '#fff4d8', w);
    text(g, 'WAY', w / 2, 158, 84, '#fff4d8', w);
  });
}
export function glowDot() {
  return sign(64, 64, (g) => {
    const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.3, 'rgba(255,255,255,.4)'); d.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = d; g.fillRect(0, 0, 64, 64);
  });
}
