// Builds the streets, the sky and the weather around the run.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KINDS, LANE, ROAD_HALF, GANTRY, STOPS, LAST, STREETS_PER_STOP, rng } from './course.js';
import { obstacleS } from './run.js';
import * as T from './textures.js';
import * as M from './models.js';
import { placesOn, shopOn } from './names.js';

const FOOT = 2.8; // footpath width
const FACE = ROAD_HALF + FOOT; // where the buildings start
const DEPTH = 11;

// One look per stop, blended as you go: a morning start, a cloudburst, and Indiranagar after dark.
const MOODS = [
  { top: '#5fa3d6', low: '#ffe2b8', sun: '#ffe0ad', power: 3.3, fill: 1.15, night: 0, rain: 0, far: 175, at: [-0.38, 0.86, -0.42] },
  { top: '#4a9adf', low: '#dcecf2', sun: '#fff1d6', power: 3.5, fill: 1.2, night: 0, rain: 0, far: 190, at: [-0.34, 0.9, -0.36] },
  { top: '#4c93d2', low: '#e5edf0', sun: '#fff4dc', power: 3.2, fill: 1.25, night: 0, rain: 0, far: 185, at: [-0.3, 0.95, -0.2] },
  { top: '#66747f', low: '#a9b3b8', sun: '#cfd9e0', power: 1.3, fill: 1.35, night: 0.25, rain: 0.35, far: 140, at: [-0.2, 0.95, -0.2] },
  { top: '#586673', low: '#c2a98f', sun: '#e6c9a4', power: 1.4, fill: 1.3, night: 0.4, rain: 0.55, far: 135, at: [-0.2, 0.95, -0.2] },
  { top: '#434f5b', low: '#83909a', sun: '#b7c6d2', power: 0.8, fill: 1.25, night: 0.5, rain: 1, far: 110, at: [-0.2, 0.95, -0.2] },
  { top: '#7b8fae', low: '#ffd09a', sun: '#ffc27a', power: 2.8, fill: 1.05, night: 0.2, rain: 0, far: 165, at: [0.4, 0.8, -0.42] },
  { top: '#5d6fa8', low: '#ff9d63', sun: '#ff9a54', power: 2.9, fill: 0.95, night: 0.45, rain: 0, far: 165, at: [0.42, 0.62, -0.62] },
  { top: '#3c3f7d', low: '#e0709a', sun: '#ff8a7a', power: 1.5, fill: 0.95, night: 0.8, rain: 0, far: 155, at: [0.42, 0.6, -0.62] },
  { top: '#171d46', low: '#5a4a86', sun: '#a9b5ff', power: 0.9, fill: 0.9, night: 1, rain: 0, far: 145, at: [-0.4, 0.8, -0.3] },
  { top: '#0f1536', low: '#4d3b6c', sun: '#a9b5ff', power: 0.8, fill: 0.95, night: 1, rain: 0, far: 145, at: [-0.4, 0.8, -0.3] },
];

export function makeWorld(scene, renderer) {
  M.buildKits();
  const roadMap = T.road(), paveMap = T.paving(), kerbMap = T.kerb(), shops = T.shops(), dot = T.glowDot();
  const mats = {
    road: new THREE.MeshStandardMaterial({ map: roadMap, roughness: 0.95 }),
    pave: new THREE.MeshStandardMaterial({ map: paveMap, roughness: 0.95 }),
    kerb: new THREE.MeshStandardMaterial({ map: kerbMap, roughness: 0.8 }),
    shop: new THREE.MeshStandardMaterial({ map: shops.map, emissiveMap: shops.glow, emissive: '#fff', emissiveIntensity: 0, roughness: 0.7 }),
    halo: new THREE.PointsMaterial({ map: dot, color: '#ffc47a', size: 5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
    pool: new THREE.MeshBasicMaterial({ map: dot, color: '#ffb45e', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
    concrete: new THREE.MeshStandardMaterial({ color: '#b9b4aa', roughness: 0.9 }),
    walls: T.walls().map((w) => new THREE.MeshStandardMaterial({ map: w.map, emissiveMap: w.glow, emissive: '#fff', emissiveIntensity: 0, roughness: w.glass ? 0.25 : 0.9, metalness: w.glass ? 0.3 : 0 })),
  };
  const stopSigns = STOPS.map(T.stopSign);
  const arrows = { '-1': T.diversion(-1), 1: T.diversion(1) };
  const props = {
    trees: [M.tree(true), M.tree(false)], light: M.streetlight(), stall: M.stall(),
    people: [
      M.person('#3f7cac', '#2e3440', '#8a5a3c', '#17120f'), M.person('#d1495b', '#d1495b', '#9c6a48', '#17120f', true), M.person('#f2efe6', '#f2efe6', '#6e452e', '#8b8782'),
      M.person('#edae49', '#7a2e55', '#8a5a3c', '#17120f', true), M.person('#5b8c5a', '#3b3226', '#7b4e34', '#17120f'), M.person('#7d5ba6', '#26304a', '#a87450', '#2b1a10'),
    ],
  };

  // sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, night: { value: 0 }, cloud: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, low, sun, dir; uniform float night, cloud, time;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.1 + 3.7; a *= .5; } return s; }
      void main(){
        vec3 v = normalize(d); float y = max(v.y, 0.);
        vec3 c = mix(low, top, pow(smoothstep(0., .62, y), .7));
        float s = max(dot(v, normalize(dir)), 0.);
        c += sun * (pow(s, 900.) * 3. + pow(s, 14.) * .28) * (1. - cloud);
        if (v.y > .02) {
          vec2 p = v.xz / (v.y + .18) * 1.5 + time * .008;
          float k = smoothstep(.48 - cloud * .3, .85 - cloud * .2, fbm(p));
          vec3 cc = mix(mix(low, vec3(1.), .55) * (1. - night * .75), top * .75, cloud * .7);
          c = mix(c, cc, k * .85 * smoothstep(.02, .2, v.y));
          vec2 q = floor(v.xz / (v.y + .3) * 130.);
          c += step(.9965, h(q)) * night * night * (1. - k) * (1. - cloud) * .8;
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1; sky.frustumCulled = false;
  scene.add(sky);
  scene.fog = new THREE.Fog('#fff', 30, 170);
  const sun = new THREE.DirectionalLight('#fff', 3);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 40, bottom: -26, near: 1, far: 170 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  const fill = new THREE.HemisphereLight('#fff', '#8a7a68', 1);
  scene.add(sun, sun.target, fill);

  // a tiny painted room, so paint and glass have something to reflect
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 d; void main(){ float y = normalize(d).y; vec3 c = mix(vec3(.9,.85,.75), vec3(.45,.68,.95), smoothstep(0., .7, y)); c = mix(vec3(.2,.18,.17), c, smoothstep(-.08, .05, y)); gl_FragColor = vec4(c, 1.); }' })));
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, 0.02).texture;
  pm.dispose();

  // rain falls in a box that travels with the camera
  const DROPS = 2600, BOX = [22, 14, 30];
  const drops = new Float32Array(DROPS * 6);
  const dr = rng(9);
  for (let i = 0; i < DROPS; i++) { const p = [(dr() - 0.5) * BOX[0], dr() * BOX[1], (dr() - 0.5) * BOX[2]]; drops.set([...p, p[0] + 0.03, p[1] + 0.55, p[2]], i * 6); }
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(drops, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#cfe0ec', transparent: true, opacity: 0.35, fog: false }));
  rain.frustumCulled = false; scene.add(rain);

  const streets = new Map();
  let glow = 0.15; // how brightly the names are lit

  function plane(w, l, x, y, z, uw, ul) {
    const g = new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uw, uv.getY(i) * ul);
    return g.translate(x, y, z);
  }
  // Walls whose bricks stay the same size however big the building is.
  function block(w, h, d, x, y, z, unit = 13) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    const uv = g.attributes.uv, nrm = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const across = Math.abs(nrm.getX(i)) > 0.5 ? d : w;
      const n = Math.max(1, Math.round((across / unit) * 4)) / 4, m = Math.max(1, Math.round((h / unit) * 4)) / 4;
      if (Math.abs(nrm.getY(i)) > 0.5) uv.setXY(i, 0.01, 0.01); else uv.setXY(i, uv.getX(i) * n, uv.getY(i) * m);
    }
    return g.translate(x, y, z);
  }

  function buildStreet(seg, fromEdge, seed) {
    const r = rng(seg.seed);
    const g = new THREE.Group();
    const { L } = seg;
    const start = 120; // the first street carries on behind you
    const inTurn = fromEdge; // the side we turned towards is the inside of the bend
    const mesh = (geos, mat, cast = false, take = true) => {
      if (!geos.length) return null;
      const m = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], mat);
      m.castShadow = cast; m.receiveShadow = take; m.userData.own = true; g.add(m); return m;
    };
    // Each place on this street gets one shop with a board; made-up shops fill the rest.
    const places = placesOn(seg.i, seed), perSide = Math.ceil(places.length / 2), apart = (L - 24) / perSide;
    const hung = [], named = [], boards = [], names = [];
    const span = (a, b) => [(a + b) / 2, b - a]; // distances along the street
    {
      const a = fromEdge ? ROAD_HALF : -start, [c, l] = span(a, L + ROAD_HALF);
      mesh([plane(ROAD_HALF * 2, l, 0, 0, -c, 1, l / 15)], mats.road);
    }
    const pave = [], kerb = [], front = [], hall = mats.walls.map(() => []), stuff = new M.Shape(), bulbs = [], pools = [];
    const put = (shape, x, y, s, ry = 0, k = 1) => stuff.put(shape, new THREE.Matrix4().compose(new THREE.Vector3(x, y, -s), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(k, k, k)));
    for (const side of [-1, 1]) {
      const inner = side === seg.turn;
      const wasInner = side === inTurn; // same side as the way we turned in
      const a = !fromEdge ? -start : wasInner ? ROAD_HALF : -ROAD_HALF;
      const b = inner ? L - ROAD_HALF : L + ROAD_HALF;
      const [c, l] = span(a, b), [pc, pl] = span(a, inner ? L - FACE : b);
      pave.push(plane(FOOT, pl, side * (ROAD_HALF + FOOT / 2), 0.17, -pc, 1, pl / 2.8));
      const k = new THREE.PlaneGeometry(l, 0.17); const uv = k.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * l) / 2);
      kerb.push(k.rotateY(-side * Math.PI / 2).translate(side * ROAD_HALF, 0.085, -c));

      let s = !fromEdge ? -start : wasInner ? FACE + DEPTH + 0.2 : -FACE - DEPTH;
      let mine = side < 0 ? 0 : perSide, due = 9 + r() * 4;
      const signed = [];
      const stopS = inner ? L - FACE : L + FACE;
      while (s < stopS - 3) {
        let w = 8 + r() * 8;
        if (stopS - s - w < 6) w = stopS - s;
        const tall = r();
        const wi = Math.floor(r() * mats.walls.length);
        const glass = wi === 4 || wi === 5;
        const h = glass ? 20 + r() * 24 : wi === 6 ? 9 + r() * 4 : tall < 0.75 ? 7 + r() * 9 : 16 + r() * 14;
        const x = side * (FACE + DEPTH / 2);
        const mid = s + w / 2;
        hall[wi].push(block(DEPTH, h, w - 0.15, x, 3.6 + h / 2, -mid));
        stuff.box(DEPTH, 3.6, w - 0.15, '#8d8376', x, 1.8, -mid).box(DEPTH + 0.5, 0.3, w, '#d9d0bf', x, 3.72, -mid).box(DEPTH + 0.3, 0.5, w - 0.05, '#cfc6b6', x, 3.6 + h + 0.2, -mid);
        if (!glass && h < 17) {
          if (r() < 0.8) stuff.cyl(0.75, 0.8, 1.5, r() < 0.7 ? '#1d1d20' : '#d8dadb', side * (FACE + 2 + r() * 3), 3.6 + h + 1.2, -mid + (r() - 0.5) * w * 0.5);
          for (let f = 3.25; f < h - 1; f += 3.25) if (r() < 0.45) stuff.box(1, 0.14, 2.6, '#d9d0bf', side * (FACE - 0.4), 3.6 + f - 0.2, -mid).box(0.06, 0.8, 2.6, '#6d7a80', side * (FACE - 0.88), 3.6 + f + 0.25, -mid);
        }
        const n = Math.max(1, Math.round(w / 5.4));
        for (let i = 0; i < n; i++) {
          const sw = w / n - 0.15, ps = s + (i + 0.5) * (w / n);
          const known = ps >= due && ps < L - 9 && mine < (side < 0 ? perSide : places.length);
          const shop = known ? places[mine++] : shopOn(seg.i, named.length - hung.length);
          const p = new THREE.PlaneGeometry(sw, 2.33), u = p.attributes.uv;
          for (let j = 0; j < u.count; j++) u.setXY(j, ((shop.look % T.LOOK_COLS) + u.getX(j)) / T.LOOK_COLS, 1 - (Math.floor(shop.look / T.LOOK_COLS) + 1 - u.getY(j)) / T.LOOK_ROWS);
          front.push(p.rotateY(-side * Math.PI / 2).translate(side * (FACE - 0.06), 1.335, -ps));
          names.push(new THREE.PlaneGeometry(sw, 1.17).rotateY(-side * Math.PI / 2).translate(side * (FACE - 0.06), 3.085, -ps));
          named.push(shop);
          if (known) {
            due += apart; signed.push(ps); hung.push(shop);
            boards.push(new THREE.PlaneGeometry(3.2, 1.6).translate(side * (FACE - 1.75), 4.5, -ps + 0.07));
            stuff.box(3.3, 1.7, 0.1, '#2b2e31', side * (FACE - 1.75), 4.5, -ps).box(3.6, 0.08, 0.08, '#2b2e31', side * (FACE - 1.7), 5.42, -ps);
          }
          if (r() < 0.55) stuff.box(1.15, 0.06, sw, ['#c4452f', '#2f6f9f', '#e1a730', '#3f7d57'][Math.floor(r() * 4)], side * (FACE - 0.6), 2.5, -ps, 0, 0, side * 0.22);
        }
        s += w;
      }
      const f0 = Math.max(a, -20) + 3;
      for (let p = f0 + r() * 5; p < L - 16; p += 8 + r() * 7) {
        const roll = r(), x = side * (ROAD_HALF + 0.75);
        if (seg.metro && roll < 0.55) continue;
        if (roll < 0.62 && signed.some((b) => b > p - 2 && b < p + 10)) continue; // keep the boards in view
        if (roll < 0.62) put(props.trees[r() < 0.42 ? 0 : 1], x, 0.15, p, r() * 6, 0.85 + r() * 0.4);
        else if (roll < 0.74) put(props.stall, side * (ROAD_HALF + 1.4), 0.17, p, Math.PI / 2);
      }
      for (let p = f0; p < b - 2; p += 2.5 + r() * 5) put(props.people[Math.floor(r() * 6)], side * (ROAD_HALF + 1.3 + r() * 1.1), 0.17, p, r() * 6.3, 0.94 + r() * 0.1);
      for (let p = 14 + (side > 0 ? 14 : 0); p < L - 8; p += 28) {
        put(props.light, side * (ROAD_HALF + 0.35), 0.15, p, side > 0 ? 0 : Math.PI);
        bulbs.push(side * (ROAD_HALF - 1.2), 6.55, -p);
        pools.push(plane(9, 11, side * (ROAD_HALF - 2), 0.03, -p, 1, 1));
      }
    }
    if (seg.metro) { // the viaduct runs down the street and stops short of the bend
      const a = 16, b = L - 20, [c, l] = span(a, b), slab = [];
      slab.push(new THREE.BoxGeometry(6.4, 1.1, l).translate(0, 11.4, -c), new THREE.BoxGeometry(0.25, 1.1, l).translate(3.1, 12.4, -c), new THREE.BoxGeometry(0.25, 1.1, l).translate(-3.1, 12.4, -c));
      for (let p = a + 3; p < b; p += 24) {
        slab.push(new THREE.BoxGeometry(11.8, 1.2, 1.7).translate(0, 10.3, -p));
        for (const x of [-5.2, 5.2]) slab.push(new THREE.CylinderGeometry(0.62, 0.7, 10, 16).toNonIndexed().translate(x, 5, -p));
      }
      mesh(slab.map((q) => (q.index ? q.toNonIndexed() : q)), mats.concrete, true);
      const train = new M.Shape();
      for (let i = 0; i < 2; i++) {
        train.soft(2.7, 2.9, 17, '#dfe3e6', 0, 14.2, i * 17.6, 0.3).box(2.74, 0.5, 16.6, '#6b2c91', 0, 13.3, i * 17.6).box(2.74, 0.85, 15, '#1b2830', 0, 14.6, i * 17.6);
      }
      const t = new THREE.Mesh(train.geo(), M.gloss); t.userData = { own: true, train: true, a: a + 28, b: b + 61, off: r() * 200 };
      g.add(t);
    }
    mesh(pave, mats.pave); mesh(kerb, mats.kerb); mesh(front, mats.shop);
    {
      const { map, at } = T.signs(hung, named);
      const fit = (q, [u0, v0, u1, v1]) => { const u = q.attributes.uv; for (let j = 0; j < u.count; j++) u.setXY(j, u.getX(j) ? u1 : u0, u.getY(j) ? v1 : v0); return q; };
      const m = mesh([...boards.map((q, i) => fit(q, at.boards[i])), ...names.map((q, i) => fit(q, at.fronts[i]))], new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#fff', emissiveIntensity: glow, roughness: 0.65 }));
      m.userData.mat = m.userData.names = true;
    }
    hall.forEach((q, i) => mesh(q, mats.walls[i], true));
    mesh([stuff.geo()], M.paint, true);
    if (bulbs.length) {
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3));
      const pts = new THREE.Points(pg, mats.halo); pts.userData.own = true; g.add(pts);
      mesh(pools, mats.pool, false, false);
    }

    // the end of the street: metro work, and an arrow you cannot miss
    const wall = new M.Shape();
    for (let i = 0; i < 5; i++) wall.box(1.66, 2.6, 0.08, i % 2 ? '#2f7d4f' : '#e9ecea', -3.36 + i * 1.68, 1.3, -(L + ROAD_HALF - 0.1));
    for (const x of [-3.4, 3.4]) wall.cyl(0.08, 0.08, 5.4, '#6a6f72', x, 2.7, -(L + ROAD_HALF - 0.15));
    const wm = mesh([wall.geo()], M.paint, true);
    wm.userData.own = true;
    g.add(own(M.board(arrows[seg.turn], 8, 3, 0, 4.2, -(L + ROAD_HALF - 0.3), 0, 0.55)));
    if (seg.stop !== null) {
      const arch = new M.Shape();
      for (const x of [-5, 5]) arch.cyl(0.16, 0.18, 7.8, '#7c8487', x, 3.9, -GANTRY);
      arch.box(10.4, 0.22, 0.22, '#7c8487', 0, 7.7, -GANTRY).box(10.4, 0.22, 0.22, '#7c8487', 0, 5.7, -GANTRY);
      mesh([arch.geo()], M.paint, true);
      g.add(own(M.board(stopSigns[seg.stop], 8, 2, 0, 6.7, -(GANTRY - 0.16), 0, 0.5)));
    }
    if (seg.i === 0) { // the signal you jumped
      const post = new M.Shape();
      post.cyl(0.09, 0.12, 5.4, '#3d4346', 4.75, 2.7, -11).cyl(0.06, 0.06, 2.4, '#3d4346', 3.6, 5.3, -11, 0, 0, Math.PI / 2).soft(0.42, 1.2, 0.34, '#17191b', 2.5, 5, -11, 0.08);
      mesh([post.geo()], M.paint, true);
      const l = new M.Shape().ball(0.14, '#ff2a1a', 2.5, 5.38, -10.8).ball(0.13, '#40330f', 2.5, 5, -10.8).ball(0.13, '#0f3a1e', 2.5, 4.62, -10.8);
      const q = new THREE.Mesh(l.geo(), M.lamp); q.userData.own = true; g.add(q);
      const zebra = [];
      for (let i = 0; i < 7; i++) zebra.push(plane(0.6, 3, -3.6 + i * 1.2, 0.012, -9, 1, 1));
      mesh(zebra, new THREE.MeshStandardMaterial({ color: '#e9e5d8', roughness: 0.9 }));
    }

    const live = new Map();
    seg.obs.forEach((o, i) => {
      const k = KINDS[o.kind], m = M.make(o.kind, Math.floor(r() * 30));
      m.position.set(k.wide ? 0 : o.lane * LANE, 0, -(o.s + k.len / 2));
      if (o.kind === 'auto' || o.kind === 'car') m.rotation.y = (r() - 0.5) * 0.12;
      if (o.kind === 'scooter') m.rotation.y = Math.PI;
      if (o.kind === 'cow' && r() < 0.5) m.rotation.y = Math.PI;
      g.add(m); live.set(o.id, { m, o, k });
    });
    const items = seg.items.map((c) => { const m = M.make(c.kind); m.position.set(c.lane * LANE, c.y, -c.s); g.add(m); return { m, c }; });

    g.position.set(seg.origin[0], 0, seg.origin[1]);
    g.rotation.y = (-seg.heading * Math.PI) / 2;
    scene.add(g);
    return { g, seg, live, items, names: named.map((n) => n.en), boards: hung.map((n) => n.en) };
  }
  function own(m) { m.userData.own = true; m.userData.mat = true; return m; }

  function drop(i) {
    const st = streets.get(i);
    if (!st) return;
    scene.remove(st.g);
    st.g.traverse((m) => { if (m.userData.own) { m.geometry.dispose(); if (m.userData.names) m.material.map.dispose(); if (m.userData.mat) m.material.dispose(); } });
    streets.delete(i);
  }
  let queue = [];
  function sync(run, now = false) {
    const here = run.segs[run.at].i;
    for (const i of [...streets.keys()]) if (i < here - 1 || i > here + 2 || streets.get(i).seg !== run.segs[i]) drop(i);
    queue = [];
    for (let i = Math.max(0, here - 1); i <= here + 2; i++) if (!streets.has(i)) queue.push(run.segs[i]);
    if (now) while (queue.length) buildNext(run);
  }
  function buildNext(run) {
    const s = queue.shift();
    if (s) streets.set(s.i, buildStreet(s, s.i ? run.segs[s.i - 1].turn : 0, run.seed));
  }

  const A = {}, look = { top: new THREE.Color(), low: new THREE.Color(), sun: new THREE.Color() }, col = new THREE.Color(), dir = new THREE.Vector3();
  function weather(run, focus, camera, t, dt) {
    const at = run.segs[run.at];
    const f = at.i / STREETS_PER_STOP + (run.s / at.L) / STREETS_PER_STOP;
    const fold = (n) => { const k = n % (2 * LAST); return k <= LAST ? k : 2 * LAST - k; };
    const v = fold(f), i = Math.min(LAST - 1, Math.floor(v)), k = THREE.MathUtils.smoothstep(v - i, 0.25, 1);
    const a = MOODS[i], b = MOODS[i + 1];
    for (const n of ['top', 'low', 'sun']) look[n].set(a[n]).lerp(col.set(b[n]), k);
    for (const n of ['power', 'fill', 'night', 'rain', 'far']) A[n] = a[n] + (b[n] - a[n]) * k;
    dir.fromArray(a.at).lerp(new THREE.Vector3().fromArray(b.at), k).normalize();
    const u = sky.material.uniforms;
    u.top.value.copy(look.top); u.low.value.copy(look.low); u.sun.value.copy(look.sun); u.dir.value.copy(dir); u.night.value = A.night; u.cloud.value = Math.min(1, A.rain * 1.6); u.time.value = t;
    sky.position.copy(camera.position);
    scene.fog.color.copy(look.low); scene.fog.near = A.far * 0.22; scene.fog.far = A.far;
    sun.color.copy(look.sun); sun.intensity = A.power;
    sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(dir, 80);
    fill.color.copy(look.top).lerp(col.set('#ffffff'), 0.55); fill.intensity = A.fill * 1.45;
    scene.environmentIntensity = 0.5 * (1 - A.night * 0.55);
    mats.shop.emissiveIntensity = A.night * 0.95; glow = 0.15 + A.night * 0.6;
    for (const st of streets.values()) for (const c of st.g.children) if (c.userData.names) c.material.emissiveIntensity = glow;
    for (const w of mats.walls) w.emissiveIntensity = A.night * A.night * 1.1;
    mats.halo.opacity = A.night * 0.85; mats.pool.opacity = A.night * 0.34;
    mats.road.roughness = 0.95 - 0.62 * A.rain; mats.road.color.setScalar(1 - 0.4 * A.rain);
    rain.visible = A.rain > 0.05; rain.material.opacity = 0.62 * A.rain;
    if (rain.visible) {
      const p = rainGeo.attributes.position.array, fall = 24 * dt;
      for (let q = 0; q < DROPS; q++) { const y = q * 6 + 1; p[y] -= fall; if (p[y] < 0) p[y] += BOX[1]; p[y + 3] = p[y] + 0.55; }
      rainGeo.attributes.position.needsUpdate = true;
      rain.position.set(focus.x, 0, focus.z); rain.rotation.y = camera.rotation.y;
    }
    return A;
  }

  function frame(run, t, dt) {
    if (queue.length) buildNext(run);
    for (const st of streets.values()) {
      for (const c of st.g.children) if (c.userData.train) {
        const u = c.userData, z = ((t * 13 + u.off) % 420); c.visible = z > u.a && z < u.b - 70; c.position.z = -z;
      }
      if (Math.abs(st.seg.i - run.segs[run.at].i) > 1) continue;
      for (const [id, e] of st.live) {
        if (e.k.v) e.m.position.z = -(obstacleS(run, e.o) + e.k.len / 2);
        if (run.smashed.has(id) && e.k.fail === 'crash' && e.m.position.y < 40) { // coffee: off it goes
          e.m.position.y += dt * 17; e.m.position.x += dt * 9 * (e.o.lane || 1); e.m.rotation.z += dt * 5; e.m.rotation.x += dt * 3;
        }
      }
      for (const { m, c } of st.items) {
        if (!m.visible) continue;
        m.rotation.y = t * 3 + c.s * 0.25;
        if (run.taken.has(c.id)) { m.position.y += dt * 9; m.scale.multiplyScalar(1 - Math.min(0.9, dt * 9)); if (m.scale.x < 0.1) m.visible = false; }
      }
    }
  }
  return { streets, sync, frame, weather, reset() { for (const i of [...streets.keys()]) drop(i); }, sun };
}

export function place(run, s, x, out = new THREE.Vector3()) {
  const g = run.segs[run.at], a = (-g.heading * Math.PI) / 2;
  return out.set(g.origin[0] + x * Math.cos(a) - s * Math.sin(a), 0, g.origin[1] - x * Math.sin(a) - s * Math.cos(a));
}
