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

// What is behind each shop front. The names over them are painted street by street, in signs().
export const LOOK_COLS = 4, LOOK_ROWS = 4;
export function shops() {
  const W = 512, H = 256;
  const paint = (night, k) => canvas(W * LOOK_COLS * k, H * LOOK_ROWS * k, (g) => {
    g.scale(k, k);
    g.fillStyle = '#000'; g.fillRect(0, 0, W * LOOK_COLS, H * LOOK_ROWS);
    for (let i = 0; i < 15; i++) {
      g.save(); g.translate((i % LOOK_COLS) * W, Math.floor(i / LOOK_COLS) * H);
      g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.translate(0, -128);
      if (!night) { g.fillStyle = '#8d8175'; g.fillRect(0, 128, W, H); }
      const shut = i === 8 || i === 5;
      const grad = g.createLinearGradient(0, 130, 0, 384);
      grad.addColorStop(0, night ? '#ffe0a0' : '#5b4634'); grad.addColorStop(1, night ? '#a06a30' : '#2a211c');
      if (!(night && shut)) { g.fillStyle = grad; g.fillRect(24, 128, W - 48, H); }
      if (shut) {
        if (!night) for (let y = 128; y < 384; y += 10) { g.fillStyle = y % 20 ? '#8fa0a6' : '#75868c'; g.fillRect(24, y, W - 48, 10); }
      } else {
        stock(g, i, night, W, 384);
        g.fillStyle = night ? '#c98f4a' : '#b98d5c'; g.fillRect(24, 322, W * 0.56, 62);
      }
      g.restore();
    }
  });
  return { map: tex(paint(false, 1), false), glow: tex(paint(true, 0.5), false) };
}

// One street's names on one canvas: boards that hang over the footpath, then the signs over the shops.
// Plain lettering in our own colours, never anyone's logo. Returns where each one landed, as [u0, v0, u1, v1].
const small = () => matchMedia('(pointer: coarse)').matches;
export function signs(boards, fronts) {
  const W = 2048, BW = 512, BH = 256, SW = 341, SH = 76;
  const top = Math.ceil(boards.length / 4) * BH, H = Math.max(BH, top + Math.ceil(fronts.length / 6) * SH);
  const k = small() ? 0.6 : 1, at = { boards: [], fronts: [] };
  const uv = (x, y, w, h) => [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H];
  const map = tex(canvas(W * k, Math.ceil(H * k), (g) => {
    g.scale(k, k);
    boards.forEach(({ en, kn, bg, fg }, i) => {
      const x = (i % 4) * BW, y = Math.floor(i / 4) * BH;
      at.boards.push(uv(x, y, BW, BH));
      g.save(); g.translate(x, y);
      g.fillStyle = bg; g.fillRect(0, 0, BW, BH);
      g.strokeStyle = fg; g.lineWidth = 7; g.strokeRect(13, 13, BW - 26, BH - 26);
      const words = en.split(' '), two = en.length > 11 && words.length > 1;
      let cut = 1; // break where the two lines come out most even
      if (two) for (let c = 1; c < words.length; c++) if (longest(words, c) < longest(words, cut)) cut = c;
      const lines = two ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [en];
      text(g, kn, BW / 2, two ? 58 : 76, two ? 50 : 64, fg, BW - 60, 700);
      lines.forEach((l, j) => text(g, l, BW / 2, two ? 126 + j * 72 : 172, two ? 78 : 104, fg, BW - 56));
      g.restore();
    });
    fronts.forEach(({ en, kn, bg, fg }, i) => {
      const x = (i % 6) * SW, y = top + Math.floor(i / 6) * SH;
      at.fronts.push(uv(x, y, SW, SH));
      g.fillStyle = bg; g.fillRect(x, y, SW, SH);
      text(g, kn, x + SW / 2, y + 28, 34, fg, SW - 24);
      text(g, en, x + SW / 2, y + 59, 23, fg, SW - 24, 700);
    });
  }), false);
  return { map, at };
}
const longest = (words, c) => Math.max(words.slice(0, c).join(' ').length, words.slice(c).join(' ').length);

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
  } else if (i === 14) { // a pub: bottles, taps, warm lamps
    for (let y = 0; y < 2; y++) { plank(196 + y * 56); for (let x = 46; x < W - 50; x += 19) { hue([35, 110, 20, 5, 48][Math.floor(r() * 5)], 65, 40); g.fillRect(x, 164 + y * 56, 11, 32); g.fillRect(x + 3, 152 + y * 56, 5, 14); } }
    for (let x = 0; x < 5; x++) { hue(42, 95, 68); dot(76 + x * 90, 142, 11); g.fillStyle = '#d8b24a'; g.fillRect(70 + x * 90, 276, 9, 44); g.fillRect(60 + x * 90, 276, 22, 8); }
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
