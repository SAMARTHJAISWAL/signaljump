import * as THREE from 'three';
import { STOPS, LANE, LAST, KINDS, STREETS_PER_STOP, GANTRY, stopAt } from './course.js';
import { newRun, press, step, STEP, score, seg, inTurnZone, carryOn, autopilot } from './run.js';
import { makeWorld, place } from './world.js';
import { figure, pose } from './models.js';
import * as T from './textures.js';
import * as sound from './audio.js';
import { makeClient } from './board.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const demo = params.has('demo');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('signal-jump.' + k)) ?? d; } catch { return d; } }, set(k, v) { if (demo) return; try { localStorage.setItem('signal-jump.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };

const HOW = { // what stopped you, and how not to do it again
  auto: ['You hit an auto.', 'It was never going by the meter. Change lane to get past.'],
  car: ['You hit a car.', 'It hasn’t moved since morning. Change lane to get past.'],
  bus: ['You hit a bus.', 'Look for the gap early: a bus is long. Change lane to get past.'],
  tanker: ['You hit a water tanker.', 'It’s late too. Change lane to get past.'],
  scooter: ['You met a scooter on the wrong side.', 'Watch for a headlight coming at you, and give it the lane.'],
  cow: ['You ran into a cow.', 'It has right of way. Jump over.'],
  barricade: ['You ran into a barricade.', 'Yellow boards at knee height: jump over.'],
  girder: ['You ran into a girder.', 'Red and white beams at head height: slide under.'],
  corner: ['You ran into the metro work.', 'The yellow board shows the way. Turn as you reach the bend.'],
  pothole: ['He caught you.', 'You stepped in a pothole with the cop right behind. Jump over them.'],
  drain: ['He caught you.', 'You fell in the dug-up road with the cop right behind. Jump over it.'],
  cables: ['He caught you.', 'The hanging cables got you with the cop right behind. Slide under them.'],
};

const online = makeClient(store);
const practice = demo || params.has('seed'); // a course you chose yourself does not count
let ticket = null, spare = 0, savedBest = store.get('savedBest', 0);
let renderer, scene, camera, world, runner, cop, run, mode = 'title', clock = 0, phase = 0, yaw = 0, shake = 0, copGap = 3, overAt = 0, muted = store.get('muted', false);
let best = store.get('best', 0);
const focus = new THREE.Vector3(), v = new THREE.Vector3(), camAt = new THREE.Vector3(), camLook = new THREE.Vector3();

async function boot() {
  await Promise.all(['ಸಿಗ್ನಲ್', 'SIGNAL'].flatMap((s) => [500, 700, 800].map((w) => document.fonts.load(`${w} 40px "Baloo Tamma 2"`, s)))).catch(() => {});
  try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch { document.body.dataset.mode = 'nogl'; return; }
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);
  world = makeWorld(scene, renderer);
  const small = Math.min(innerWidth, innerHeight) < 600;
  world.sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  runner = figure({ skin: '#8f5d3e', hair: '#1a1210', top: '#e4572e', legs: '#2d3d57', shoe: '#f2c230', pack: '#22384f', print: T.shirt() });
  cop = figure({ skin: '#7d4e33', hair: '#17110f', top: '#f7f7f3', legs: '#a88a58', shoe: '#2b1c14', hat: '#f7f7f3', tie: true });
  scene.add(runner.root, cop.root);
  if (!practice) await Promise.race([online.fetchTicket(), new Promise((r) => setTimeout(r, 1500))]);
  fresh();
  resize();
  addEventListener('resize', resize);
  setMuted(muted);
  show('title');
  if (!practice) online.read().then(() => { for (const b of document.querySelectorAll('.toboard')) b.hidden = false; }, () => {});
  requestAnimationFrame(loop);
  if (demo) begin();
}

function fresh() {
  ticket = practice ? null : online.takeTicket();
  spare = 0;
  run = newRun(ticket ? ticket.seed : params.has('seed') ? +params.get('seed') : Math.floor(Math.random() * 1e9));
  if (world) { world.reset(); world.sync(run, true); }
  yaw = 0; phase = 0; copGap = 3; shake = 0;
  $('line').style.setProperty('--at', 0);
}

let ratio = Math.min(devicePixelRatio, 2);
function resize() {
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 72 : 58;
  camera.updateProjectionMatrix();
}

function show(m) {
  mode = m; document.body.dataset.mode = m;
  const main = { title: 'start', over: 'again', won: 'back', paused: 'resume', board: 'bclose' }[m];
  if (main) $(main).focus({ preventScroll: true });
}
function begin() {
  if (!demo) sound.wake();
  if (mode !== 'title' || (!ticket && online.ready)) fresh();
  show('run');
  say('');
  sound.play('caught');
}
function pause() { if (mode === 'run') { show('paused'); } }
function resume() { if (mode === 'paused') { sound.wake(); show('run'); } }

let sayTimer;
function say(html, ms = 1900) {
  $('say').innerHTML = html; $('say').classList.toggle('on', !!html);
  clearTimeout(sayTimer); if (html) sayTimer = setTimeout(() => $('say').classList.remove('on'), ms);
}

function finish() {
  const s = score(run), top = s > best;
  if (top) { best = s; store.set('best', best); }
  const [head, tip] = run.cause.how === 'caught' && !['pothole', 'drain', 'cables'].includes(run.cause.kind)
    ? ['He caught you.', 'You clipped the traffic twice in a row. After one stumble, run clean for a few seconds.'] : HOW[run.cause.kind];
  const reached = STOPS[stopAt(Math.max(0, run.reached))];
  $('ohead').textContent = head; $('otip').textContent = tip;
  $('ostop').textContent = reached.en; $('ostopkn').textContent = reached.kn;
  $('oscore').textContent = s; $('obest').textContent = best; $('ocoins').textContent = run.coins;
  $('onew').hidden = !top;
  show('over');
  offerSave('over');
}

// After a run worth keeping, ask for a name. Nothing is sent until they press Save.
function offerSave(where) {
  const form = document.querySelector(`#${where} form`), placed = document.querySelector(`#${where} .placed`);
  placed.textContent = '';
  form.hidden = !ticket || score(run) <= savedBest;
  form.elements.name.value = store.get('name', '');
  form.querySelector('.note').textContent = 'Everyone can see it.';
  if (!practice && !online.ready) online.fetchTicket();
}
for (const form of document.querySelectorAll('form.save')) form.onsubmit = async (e) => {
  e.preventDefault();
  const note = form.querySelector('.note'), button = form.querySelector('button'), name = form.elements.name.value, kept = run;
  if (button.disabled) return;
  button.disabled = true; note.textContent = 'Saving…';
  try {
    const out = await online.save(ticket.id, name, kept);
    store.set('name', name.trim());
    savedBest = out.me.score; store.set('savedBest', savedBest);
    if (run !== kept) return;
    form.hidden = true;
    form.parentElement.querySelector('.placed').textContent = `Saved. You’re number ${out.me.rank}.`;
    form.parentElement.querySelector('.go').focus({ preventScroll: true });
  } catch (err) { note.textContent = err.name === 'TimeoutError' || err instanceof TypeError ? 'Can’t reach the leaderboard. Try again.' : err.message; } finally { button.disabled = false; }
};
let cameFrom = 'title';
async function openBoard() {
  cameFrom = mode; show('board');
  $('rows').replaceChildren(); $('bnote').textContent = 'Loading…';
  try {
    const { top, me } = await online.read();
    $('bnote').textContent = !top.length ? 'Nobody yet. Be the first.' : me && me.rank > top.length ? `You’re number ${me.rank}, with ${me.score}.` : '';
    $('rows').replaceChildren(...top.map((r, i) => {
      const li = document.createElement('li'), n = document.createElement('i'), b = document.createElement('b'), small = document.createElement('small'), s = document.createElement('strong');
      n.textContent = i + 1; b.textContent = r.name; s.textContent = r.score;
      small.textContent = r.back ? 'Made it to Indiranagar' : `Got to ${STOPS[r.stop]?.en ?? 'Silk Board'}`;
      b.append(small); li.append(n, b, s); li.classList.toggle('me', r.me);
      return li;
    }));
  } catch (err) { $('bnote').textContent = 'Can’t reach the leaderboard. Try again later.'; }
}

const LEARN = { jump: ['↑', 'Jump'], slide: ['↓', 'Slide'], turn: ['', 'Turn'] };
const learnt = { jump: 0, slide: 0, turn: 0 };
function teach() { // the first few times, say which key
  const touch = matchMedia('(pointer: coarse)').matches;
  const here = seg(run);
  let want = '';
  if (run.s > here.L - 24 && run.s < here.L && !run.queued && learnt.turn < 3) want = 'turn';
  else {
    const o = here.obs.find((q) => q.s > run.s && q.s - run.s < run.speed * 0.95 && (KINDS[q.kind].wide || q.lane === run.lane) && KINDS[q.kind].act !== 'block');
    if (o && learnt[KINDS[o.kind].act] < 2 && run.y === 0 && !run.slide) want = KINDS[o.kind].act;
  }
  const el = $('hint');
  if (el.dataset.want !== want + here.turn) {
    el.dataset.want = want + here.turn;
    el.classList.toggle('on', !!want);
    if (want) {
      const key = want === 'turn' ? (here.turn < 0 ? '←' : '→') : LEARN[want][0];
      const way = { '←': 'left', '→': 'right', '↑': 'up', '↓': 'down' }[key];
      el.innerHTML = touch ? `Swipe ${way} to ${want}` : `<kbd>${key}</kbd> ${LEARN[want][1]}`;
    }
  }
}

function events() {
  for (const e of run.events.splice(0)) {
    if (e === 'jump' || e === 'slide' || e === 'turn') learnt[e]++;
    if (e === 'trip') { shake = 0.35; say('He’s right behind you!'); }
    if (e === 'crash') shake = 0.8;
    if (e === 'smash') shake = 0.3;
    if (e === 'coffee') say('Filter coffee! Run through anything');
    if (e === 'magnet') say('Coin magnet');
    if (e === 'turn') world.sync(run);
    if (e === 'stop') {
      const s = STOPS[stopAt(run.reached)];
      if (run.reached > 0 && run.state !== 'won') say(`<b lang="kn">${s.kn}</b> ${s.en}`, 2400);
      if (run.state === 'won') {
        sound.play('win');
        const sc = score(run); if (sc > best) { best = sc; store.set('best', best); }
        $('wtime').textContent = `${Math.floor(run.time / 60)}:${String(Math.floor(run.time % 60)).padStart(2, '0')}`;
        $('wscore').textContent = sc; $('wcoins').textContent = run.coins;
        show('won');
        offerSave('won');
      }
    }
    sound.play(e);
  }
  if (run.state === 'dead' && mode === 'run') { mode = 'falling'; overAt = clock + 1.15; $('hint').classList.remove('on'); }
}

let lastHud = '';
function hud() {
  const leg = run.at, stopNo = Math.max(1, Math.floor((leg + (run.s >= GANTRY || run.segs[leg].i % STREETS_PER_STOP ? STREETS_PER_STOP : 0)) / STREETS_PER_STOP));
  const target = run.segs.find((g) => g.i === stopNo * STREETS_PER_STOP);
  const m = target ? Math.max(0, Math.round((target.start + GANTRY - (seg(run).start + run.s)) / 10) * 10) : 0;
  const s = STOPS[stopAt(stopNo)];
  const key = [stopNo, m, score(run), run.coins].join();
  if (key === lastHud) return;
  lastHud = key;
  $('nkn').textContent = s.kn; $('nen').textContent = s.en; $('nm').textContent = `${m} m`;
  $('score').textContent = score(run); $('coins').textContent = run.coins;
  const total = LAST * STREETS_PER_STOP;
  let f = (run.segs[run.at].i + run.s / seg(run).L) / total; f = f % 2; if (f > 1) f = 2 - f;
  $('line').style.setProperty('--at', Math.min(1, f));
}

let slow = 0, frames = 0, hornAt = 2;
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (mode === 'paused') return;
  clock += dt;
  if (mode === 'run') {
    spare += dt; // fixed steps, so the server's replay matches exactly
    while (spare >= STEP && run.state === 'run') { if (demo) autopilot(run); step(run); spare -= STEP; }
    events();
    if (mode === 'run') { hud(); teach(); }
    if (clock > hornAt) { sound.horn(0.02 + Math.random() * 0.05); hornAt = clock + 1 + Math.random() * 3.5; }
  }
  if (mode === 'falling' && clock > overAt) finish();
  sound.groove(mode === 'run', 1 + (run.speed - 11) / 38);

  // the runner
  const running = run.state === 'run' && mode !== 'title';
  const drawn = run.s + (mode === 'run' ? spare * run.speed : 0); // fill in between steps
  place(run, drawn, run.x, focus);
  runner.root.position.copy(focus); runner.root.position.y = run.y;
  const heading = (-seg(run).heading * Math.PI) / 2;
  yaw += (heading - yaw) * (1 - Math.exp(-dt * 9));
  const lean = THREE.MathUtils.clamp((run.lane * LANE - run.x) * 0.12, -0.28, 0.28);
  const before = Math.sin(phase);
  if (running) phase += dt * (7.5 + run.speed * 0.36);
  if (running && run.y === 0 && run.slide === 0 && before * Math.sin(phase) < 0) sound.play('step');
  const soft = 1 - Math.exp(-dt * 18);
  runner.root.rotation.set(0, yaw - lean * 1.6, 0);
  runner.root.rotation.z = running ? -lean * 0.6 : 0;
  if (mode === 'title') { runner.root.rotation.y = yaw + 0.3; pose(runner, 'idle', clock, soft); }
  else if (run.state === 'dead') pose(runner, run.cause.how === 'caught' ? 'idle' : 'fallen', clock, soft * 0.7);
  else if (run.state === 'won') { runner.root.rotation.y = yaw; pose(runner, 'cheer', clock, soft); }
  else pose(runner, run.y > 0.05 ? 'jump' : run.slide > 0 ? 'slide' : 'run', phase, soft);

  // the cop: close after a trip, out of sight when you run clean
  const goal = mode === 'title' ? 5 : run.state === 'dead' ? 1.15 : run.state === 'won' ? 14 : run.chase > 0 ? 2.1 : 10;
  copGap += (goal - copGap) * (1 - Math.exp(-dt * (goal < copGap ? 5 : 0.9)));
  const cx = mode === 'title' ? (camera.aspect > 1.1 ? -1.7 : -1.2) : run.state === 'dead' ? run.x + (run.x > 0 ? -0.75 : 0.75) : run.x * 0.75 - 0.75;
  place(run, drawn - copGap, cx, v);
  cop.root.position.copy(v); cop.root.visible = copGap < 8 && run.state !== 'won';
  cop.root.rotation.y = mode === 'title' ? yaw - 0.15 : run.state === 'dead' ? yaw + (run.x > 0 ? -0.5 : 0.5) : yaw;
  pose(cop, mode === 'title' || (run.state === 'dead' && copGap < 2) ? 'stop' : 'run', mode === 'title' || run.state === 'dead' ? clock : phase * 0.96 + 1, soft);

  // the camera
  shake = Math.max(0, shake - dt * 1.4);
  const tall = camera.aspect < 0.8;
  if (mode === 'title' || run.state === 'won') {
    const w = run.state === 'won';
    const wide = camera.aspect > 1.1;
    place(run, run.s + (tall ? 5.6 : 4.7), run.x + (wide ? -1.2 : 0.3) + Math.sin(clock * 0.25) * 0.25, camAt); camAt.y = tall ? 1.6 : 1.45;
    place(run, run.s, run.x + (wide ? 1.35 : 0), camLook); camLook.y = tall ? (w ? 0.6 : 0.75) : 1.12;
    camera.position.copy(camAt);
  } else {
    const side = run.x * 0.72, sin = Math.sin(yaw), cos = Math.cos(yaw), dead = run.state === 'dead';
    const back = dead ? 4.6 : tall ? 6.6 : 5.5, up = dead ? 2.5 : tall ? 3.9 : 3.15, off = side - run.x;
    camAt.set(focus.x + off * cos + back * sin, up + run.y * 0.3, focus.z - off * sin + back * cos);
    camLook.set(focus.x + off * 0.7 * cos - 7 * sin, dead ? 0.4 : 1.15 + run.y * 0.25, focus.z - off * 0.7 * sin - 7 * cos);
    camera.position.lerp(camAt, camera.position.distanceTo(camAt) > 9 ? 1 - Math.exp(-dt * 4) : 1);
    const j = shake * shake * 0.35;
    camera.position.x += (Math.random() - 0.5) * j; camera.position.y += (Math.random() - 0.5) * j;
  }
  camera.lookAt(camLook);
  world.weather(run, focus, camera, clock, dt);
  world.frame(run, clock, dt);
  renderer.render(scene, camera);

  // keep it smooth: drop the resolution if frames are slow
  if (mode === 'run' && document.visibilityState === 'visible') {
    frames++; slow += dt;
    if (frames >= 90) { if (slow / frames > 0.024 && ratio > 0.8) { ratio *= 0.8; resize(); } frames = 0; slow = 0; }
  }
}

function setMuted(m) {
  muted = m; store.set('muted', m); sound.mute(m);
  for (const b of document.querySelectorAll('.mute')) { b.setAttribute('aria-pressed', m); b.textContent = m ? 'Sound off' : 'Sound on'; }
}

const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches?.('input')) return;
  if (e.code === 'Escape' && mode === 'board') return show(cameFrom);
  if (e.code === 'KeyM') return setMuted(!muted);
  if (e.code === 'Escape' || e.code === 'KeyP' || (e.code === 'Space' && mode === 'run')) { e.preventDefault(); if (e.repeat) return; return mode === 'paused' ? resume() : pause(); }
  if (mode === 'run' && KEYS[e.code]) { e.preventDefault(); if (!e.repeat && !demo) press(run, KEYS[e.code]); }
});
let touch = null;
addEventListener('pointerdown', (e) => { if (mode === 'run' && !e.target.closest('button')) touch = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
addEventListener('pointermove', (e) => { // act as soon as the swipe is clear, not when the finger lifts
  if (!touch || e.pointerId !== touch.id || mode !== 'run') return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
  press(run, Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
  touch = null;
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { touch = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.hush(); } });
$('start').onclick = begin; $('again').onclick = begin; $('fresh').onclick = begin;
$('pause').onclick = pause; $('resume').onclick = resume; $('restart').onclick = begin;
for (const b of document.querySelectorAll('.toboard')) b.onclick = openBoard;
$('bclose').onclick = () => show(cameFrom);
$('back').onclick = () => { carryOn(run); show('run'); };
for (const b of document.querySelectorAll('.mute')) b.onclick = () => setMuted(!muted);
if (demo) window.game = { get streets() { return [...world.streets].map(([i, s]) => ({ i, names: s.names, boards: s.boards })); }, get run() { return run; }, get mode() { return mode; }, get info() { return renderer.info.render; }, get ratio() { return ratio; }, skip(n) { while (run.at < n && run.state === 'run') { autopilot(run); step(run); } run.events.length = 0; for (let k = 0; k < 180; k++) { autopilot(run); step(run); } world.sync(run, true); } };
boot();
