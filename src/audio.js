// Every sound is made here from oscillators and noise. Nothing is downloaded.
let ac, out, music, noise, muted = false, beat = 0, next = 0;

export function wake() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = muted ? 0 : 0.8;
    const squash = ac.createDynamicsCompressor(); out.connect(squash).connect(ac.destination);
    music = ac.createGain(); music.gain.value = 0.32; music.connect(out);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
}
export function mute(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.03); }
export function hush() { ac?.suspend(); }

function tone(f, len, { type = 'sine', vol = 0.2, to = f, at = 0, dest = out } = {}) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(dest); o.start(t); o.stop(t + len + 0.02);
}
function hiss(len, { f = 1200, to = f, q = 1, vol = 0.2, at = 0, type = 'bandpass', dest = out } = {}) {
  const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(b).connect(g).connect(dest); s.start(t, Math.random() * 0.4); s.stop(t + len);
}
export function horn(vol = 0.05) {
  if (!ac) return;
  const f = [330, 392, 440, 294, 520][Math.floor(Math.random() * 5)], n = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) for (const k of [1, 1.26]) tone(f * k, 0.16 + Math.random() * 0.16, { type: 'square', vol: vol * 0.5, at: i * 0.24 });
}
const whistle = () => { for (const at of [0, 0.2]) for (const f of [2300, 2380]) tone(f, at ? 0.42 : 0.14, { vol: 0.05, at, to: f * 1.02 }); };

const SFX = {
  coin: () => { tone(1180, 0.09, { type: 'triangle', vol: 0.12 }); tone(1770, 0.16, { type: 'triangle', vol: 0.12, at: 0.06 }); },
  jump: () => hiss(0.22, { f: 500, to: 1700, vol: 0.14 }),
  slide: () => hiss(0.45, { f: 1500, to: 380, vol: 0.2 }),
  swish: () => hiss(0.13, { f: 900, to: 1800, vol: 0.09 }),
  turn: () => hiss(0.3, { f: 600, to: 2200, vol: 0.14 }),
  land: () => tone(120, 0.1, { vol: 0.24, to: 55 }),
  step: () => hiss(0.045, { f: 420, vol: 0.09, type: 'lowpass' }),
  trip: () => { tone(170, 0.2, { type: 'sawtooth', vol: 0.18, to: 70 }); hiss(0.2, { f: 700, vol: 0.2 }); setTimeout(whistle, 180); },
  crash: () => { hiss(0.7, { f: 2600, to: 180, vol: 0.55, q: 0.5 }); tone(120, 0.5, { type: 'sawtooth', vol: 0.32, to: 38 }); setTimeout(() => horn(0.09), 420); },
  caught: () => { whistle(); setTimeout(whistle, 650); },
  smash: () => { hiss(0.35, { f: 1900, to: 250, vol: 0.32 }); horn(0.06); },
  coffee: () => [392, 494, 587, 784].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.14, at: i * 0.07 })),
  magnet: () => [330, 415, 659].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.14, at: i * 0.07 })),
  stop: () => [523, 659, 784].forEach((f, i) => tone(f, 0.5, { vol: 0.13, at: i * 0.13 })),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.4, { type: 'triangle', vol: 0.16, at: i * 0.14 })),
};
export function play(name) { if (ac && !muted) SFX[name]?.(); }

// A fast folk-style loop: a drum pattern, a drone and a plucked tune in the Mohanam scale.
const SCALE = [294, 330, 370, 440, 494, 588, 660, 740];
const TUNE = [0, 2, 3, 2, 4, 3, 2, 1, 0, 2, 3, 5, 4, 3, 2, 3, 5, 4, 5, 6, 5, 4, 3, 2, 4, 3, 2, 1, 2, 1, 0, 0];
const DRUM = 'D..tD.t.D..tDtt.';
export function groove(on, tempo = 1) {
  if (!ac || muted || ac.state !== 'running') return;
  if (!on) { next = 0; return; }
  if (next < ac.currentTime) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.15) {
    const at = next - ac.currentTime, d = DRUM[beat % 16];
    if (d === 'D') tone(125, 0.24, { vol: 0.55, to: 58, at, dest: music });
    if (d === 't') { tone(410, 0.07, { vol: 0.24, to: 300, at, dest: music }); hiss(0.04, { f: 3200, vol: 0.14, at, dest: music }); }
    if (beat % 2) hiss(0.03, { f: 7500, vol: 0.09, at, dest: music, type: 'highpass' });
    if (beat % 2 === 0 && Math.floor(beat / 64) % 4 !== 0) { const f = SCALE[TUNE[(beat / 2) % 32]]; tone(f, 0.3, { type: 'triangle', vol: 0.22, at, dest: music }); tone(f * 2, 0.12, { type: 'square', vol: 0.025, at, dest: music }); }
    if (beat % 8 === 0) tone([147, 147, 110, 147][Math.floor(beat / 16) % 4], 0.6, { type: 'sawtooth', vol: 0.07, at, dest: music });
    beat++; next += 0.135 / tempo;
  }
}
