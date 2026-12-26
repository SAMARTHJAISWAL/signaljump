// Everything solid. Each model is a handful of rounded shapes merged into one coloured mesh.
// Models face -z, sit on y = 0 and are centred on their own footprint.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from './textures.js';

const tmp = new THREE.Color();
export class Shape {
  constructor() { this.parts = []; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    g.deleteAttribute('uv');
    tmp.set(color);
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set([tmp.r, tmp.g, tmp.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.parts.push(g);
    return this;
  }
  box(w, h, d, color, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  soft(w, h, d, color, x, y, z, radius = 0.12, rx, ry, rz) {
    return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.01, h / 2.01, d / 2.01)), color, x, y, z, rx, ry, rz);
  }
  cyl(r1, r2, h, color, x, y, z, rx, ry, rz, n = 14) { return this.add(new THREE.CylinderGeometry(r1, r2, h, n), color, x, y, z, rx, ry, rz); }
  ball(rad, color, x, y, z, sy = 1, detail = 2) { const g = new THREE.IcosahedronGeometry(rad, detail); g.scale(1, sy, 1); return this.add(g, color, x, y, z); }
  limb(rad, len, color, x, y, z, rx, ry, rz) { return this.add(new THREE.CapsuleGeometry(rad, len, 4, 10), color, x, y, z, rx, ry, rz); }
  thin(rad, len, color, x, y, z, rx, ry, rz) { return this.add(new THREE.CapsuleGeometry(rad, len, 2, 6), color, x, y, z, rx, ry, rz); }
  put(shape, m) { for (const p of shape.parts) this.parts.push(p.clone().applyMatrix4(m)); return this; }
  wheel(x, z, rad = 0.32, w = 0.2) {
    return this.cyl(rad, rad, w, '#1b1b1d', x, rad, z, 0, 0, Math.PI / 2, 18).cyl(rad * 0.55, rad * 0.55, w + 0.02, '#a9adb0', x, rad, z, 0, 0, Math.PI / 2, 12);
  }
  geo() { return mergeGeometries(this.parts); }
}

export const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 });
export const gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.25 });
export const lamp = new THREE.MeshBasicMaterial({ vertexColors: true });

function solid(shape, mat = paint) {
  const m = new THREE.Mesh(shape.geo(), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function lights(shape) { return new THREE.Mesh(shape.geo(), lamp); }
export function board(texture, w, h, x, y, z, ry = 0, lit = 0.25) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6, emissive: '#fff', emissiveMap: texture, emissiveIntensity: lit }));
  m.position.set(x, y, z); m.rotation.y = ry;
  return m;
}
const group = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };

function auto(hood) {
  const s = new Shape();
  s.soft(1.36, 0.62, 2.3, '#1f7a3d', 0, 0.68, 0.12, 0.16).soft(1.2, 0.5, 0.75, '#1f7a3d', 0, 0.75, -1.02, 0.22)
    .soft(1.42, 0.62, 1.75, hood, 0, 1.6, 0.28, 0.24).soft(1.4, 0.14, 2.35, hood, 0, 1.88, 0, 0.07)
    .soft(1.3, 0.75, 0.1, hood, 0, 1.25, 1.18, 0.04)
    .box(0.8, 0.34, 0.03, '#27343c', 0, 1.5, 1.245)
    .box(1.2, 0.62, 0.04, '#8fb4c2', 0, 1.42, -1.08, -0.18)
    .box(0.07, 0.9, 0.07, '#222', 0.62, 1.4, -0.95).box(0.07, 0.9, 0.07, '#222', -0.62, 1.4, -0.95)
    .soft(1.1, 0.5, 0.3, '#3a2b28', 0, 1.0, 0.72, 0.08)
    .limb(0.17, 0.32, '#8c7a4d', 0, 1.15, -0.35).ball(0.14, '#6b4631', 0, 1.55, -0.38)
    .box(0.5, 0.15, 0.02, '#f4d23c', 0, 0.62, 1.28).soft(1.3, 0.1, 0.12, '#222', 0, 0.42, 1.25, 0.04)
    .wheel(0.56, 0.78, 0.27).wheel(-0.56, 0.78, 0.27).wheel(0, -1.08, 0.27);
  const l = new Shape().soft(0.14, 0.12, 0.05, '#ff3a26', 0.55, 0.78, 1.27, 0.02).soft(0.14, 0.12, 0.05, '#ff3a26', -0.55, 0.78, 1.27, 0.02).cyl(0.1, 0.1, 0.05, '#fff2c4', 0, 0.95, -1.4, Math.PI / 2);
  return group(solid(s, gloss), lights(l));
}
function car(color) {
  const s = new Shape();
  s.soft(1.74, 0.62, 3.95, color, 0, 0.66, 0, 0.2).soft(1.52, 0.62, 2.2, '#1f2a31', 0, 1.2, 0.25, 0.26).soft(1.44, 0.14, 1.65, color, 0, 1.5, 0.28, 0.07)
    .box(0.09, 0.5, 0.09, color, 0.7, 1.2, 0.3).box(0.09, 0.5, 0.09, color, -0.7, 1.2, 0.3)
    .soft(1.7, 0.2, 0.16, '#24262a', 0, 0.48, 1.95, 0.06).box(0.52, 0.14, 0.02, '#f6f5ef', 0, 0.74, 1.985).box(0.46, 0.05, 0.022, '#222', 0, 0.74, 1.987)
    .soft(0.16, 0.13, 0.1, color, 0.93, 1.05, -0.6, 0.04).soft(0.16, 0.13, 0.1, color, -0.93, 1.05, -0.6, 0.04);
  for (const x of [0.76, -0.76]) s.wheel(x, 1.22).wheel(x, -1.25);
  const l = new Shape();
  for (const x of [0.68, -0.68]) l.soft(0.3, 0.17, 0.06, '#ff3322', x, 0.83, 1.96, 0.03).soft(0.3, 0.15, 0.06, '#fff3cf', x, 0.76, -1.96, 0.03);
  return group(solid(s, gloss), lights(l));
}
function bus(color, stripe) {
  const s = new Shape();
  s.soft(2.3, 2.5, 10.3, color, 0, 1.72, 0, 0.16).soft(2.32, 0.24, 10.2, stripe, 0, 1.12, 0, 0.03).soft(2.1, 0.12, 9.6, '#e9ecec', 0, 3.0, 0, 0.05)
    .soft(1.9, 0.85, 0.08, '#17222a', 0, 2.05, 5.13, 0.04).soft(2.0, 1.1, 0.08, '#17222a', 0, 2.0, -5.13, 0.04)
    .soft(2.25, 0.26, 0.16, '#26282b', 0, 0.52, 5.12, 0.05).box(0.6, 0.16, 0.03, '#f4d23c', 0, 0.8, 5.17)
    .soft(0.9, 0.24, 1.4, '#d8dcdc', 0, 3.12, 1.5, 0.08);
  for (const x of [1.155, -1.155]) for (let i = 0; i < 7; i++) s.box(0.03, 0.72, 1.12, '#1c2a33', x, 2.1, -4 + i * 1.32);
  for (const x of [0.95, -0.95]) s.wheel(x, 2.9, 0.46, 0.34).wheel(x, -3.3, 0.46, 0.34);
  const l = new Shape();
  for (const x of [0.92, -0.92]) l.soft(0.2, 0.42, 0.06, '#ff2f20', x, 0.98, 5.15, 0.03).soft(0.34, 0.2, 0.06, '#fff3cf', x, 0.82, -5.15, 0.03);
  return group(solid(s, gloss), lights(l), board(shared.busBack, 1.5, 0.36, 0, 2.72, 5.17, 0, 0.9));
}
function tanker() {
  const s = new Shape();
  s.soft(2, 1.9, 1.7, '#d2562c', 0, 1.5, -2.6, 0.16).box(1.7, 0.75, 0.05, '#1c2a33', 0, 1.9, -3.46).box(1.9, 0.28, 6.8, '#2c2d30', 0, 0.72, 0)
    .cyl(1.02, 1.02, 4.7, '#3b83b8', 0, 1.9, 0.95, Math.PI / 2, 0, 0, 24).cyl(1.05, 1.05, 0.12, '#d9e3e8', 0, 1.9, 3.26, Math.PI / 2, 0, 0, 24)
    .cyl(1.05, 1.05, 0.12, '#d9e3e8', 0, 1.9, -1.3, Math.PI / 2, 0, 0, 24).cyl(0.3, 0.3, 0.2, '#29506d', 0, 2.95, 1).cyl(0.13, 0.13, 0.5, '#d2562c', 0, 1.1, 3.4, Math.PI / 2)
    .box(1.9, 0.16, 0.12, '#f4d23c', 0, 0.66, 3.42);
  for (const x of [0.85, -0.85]) s.wheel(x, 2.2, 0.46, 0.34).wheel(x, 1.1, 0.46, 0.34).wheel(x, -2.4, 0.46, 0.34);
  const l = new Shape();
  for (const x of [0.8, -0.8]) l.soft(0.24, 0.16, 0.05, '#ff2f20', x, 0.86, 3.44, 0.03);
  return group(solid(s, gloss), lights(l), board(shared.water, 1.35, 0.68, 0, 1.95, 3.33));
}
function scooter() { // on the wrong side, so it faces you
  const s = new Shape();
  s.soft(0.42, 0.55, 0.9, '#c62f3a', 0, 0.62, -0.4, 0.14).soft(0.46, 0.7, 0.16, '#c62f3a', 0, 0.72, 0.42, 0.08).soft(0.36, 0.08, 0.6, '#2a2a2c', 0, 0.36, 0.12, 0.03)
    .box(0.62, 0.05, 0.05, '#222', 0, 1.12, 0.42).soft(0.34, 0.12, 0.7, '#1f1f22', 0, 0.94, -0.42, 0.05)
    .limb(0.18, 0.42, '#f08a24', 0, 1.32, -0.28).ball(0.19, '#f2f2ee', 0, 1.85, -0.26).box(0.24, 0.11, 0.03, '#1b2429', 0, 1.85, -0.075)
    .limb(0.06, 0.5, '#f08a24', 0.26, 1.27, 0.08, 1.15).limb(0.06, 0.5, '#f08a24', -0.26, 1.27, 0.08, 1.15)
    .limb(0.08, 0.4, '#30425e', 0.17, 0.92, -0.02, 1.4).limb(0.08, 0.4, '#30425e', -0.17, 0.92, -0.02, 1.4).limb(0.07, 0.36, '#30425e', 0.2, 0.62, 0.24).limb(0.07, 0.36, '#30425e', -0.2, 0.62, 0.24)
    .soft(0.6, 0.6, 0.55, '#f08a24', 0, 1.35, -0.78, 0.06).wheel(0, 0.62, 0.24, 0.12).wheel(0, -0.72, 0.24, 0.12);
  return group(solid(s, gloss), lights(new Shape().ball(0.11, '#fffbe2', 0, 0.98, 0.52)));
}
function cow() {
  const s = new Shape(), c = '#e9e0d0', d = '#8b6547';
  // lying across the lane with her legs tucked in, head up, looking left
  s.soft(1.35, 0.52, 0.66, c, 0.15, 0.36, 0, 0.24).ball(0.19, c, -0.3, 0.64, 0, 0.8).soft(0.34, 0.5, 0.32, c, -0.56, 0.6, 0, 0.14, 0, 0, 0.45)
    .soft(0.44, 0.24, 0.22, c, -0.84, 0.86, 0, 0.09, 0, 0, 0.22).soft(0.15, 0.18, 0.2, '#6d5146', -1.05, 0.8, 0, 0.06, 0, 0, 0.22)
    .cyl(0.012, 0.045, 0.34, '#3d342d', -0.7, 1.08, 0.13, 0.35, 0, 0.3).cyl(0.012, 0.045, 0.34, '#3d342d', -0.7, 1.08, -0.13, -0.35, 0, 0.3)
    .soft(0.1, 0.08, 0.26, d, -0.66, 0.9, 0.22, 0.03, 0.35).soft(0.1, 0.08, 0.26, d, -0.66, 0.9, -0.22, 0.03, -0.35).ball(0.025, '#15100e', -0.86, 0.92, 0.11, 1, 1).ball(0.025, '#15100e', -0.86, 0.92, -0.11, 1, 1);
  for (const z of [0.32, -0.32]) s.soft(0.6, 0.38, 0.12, d, 0.45, 0.38, z * 0.94, 0.06).soft(0.3, 0.26, 0.1, d, -0.12, 0.44, z * 0.96, 0.05).limb(0.065, 0.5, c, -0.4, 0.09, z * 1.15, 0, 0, 1.5).limb(0.065, 0.4, c, 0.55, 0.09, z * 1.25, 0, 0, 1.5).soft(0.12, 0.09, 0.12, '#3d342d', -0.74, 0.08, z * 1.15, 0.03);
  s.limb(0.03, 0.5, d, 0.88, 0.3, 0.12, 0, 0, 0.25).add(new THREE.TorusGeometry(0.2, 0.045, 6, 14), '#ee8a1a', -0.5, 0.6, 0, Math.PI / 2, 0.5, 0);
  return solid(s);
}
function barricade() {
  const s = new Shape();
  for (const x of [0.95, -0.95]) s.cyl(0.035, 0.035, 1.05, '#e5b51f', x, 0.5, 0.16, 0.28).cyl(0.035, 0.035, 1.05, '#e5b51f', x, 0.5, -0.16, -0.28);
  s.box(2.1, 0.72, 0.05, '#e5b51f', 0, 0.62, 0.14);
  return group(solid(s), board(shared.barricade, 2.05, 0.7, 0, 0.62, 0.17));
}
function blob(rx, rz, seed) {
  const sh = new THREE.Shape();
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * Math.PI * 2, k = 1 + 0.13 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 5 + seed * 2);
    sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rx * k, Math.sin(a) * rz * k);
  }
  return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
}
const flat = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.receiveShadow = true; return m; };
export const puddle = new THREE.MeshStandardMaterial({ color: '#6f5a45', roughness: 0.06, metalness: 0.35 });
const mud = new THREE.MeshStandardMaterial({ color: '#2b2523', roughness: 1 });
function pothole() {
  const g = group(flat(blob(1.0, 1.25, 1), mud, 0.012), flat(blob(0.76, 0.98, 1), puddle, 0.02));
  const s = new Shape();
  for (let i = 0; i < 11; i++) { const a = i * 1.9; s.ball(0.06 + (i % 3) * 0.035, '#5d5651', Math.cos(a) * 1.02, 0.03, Math.sin(a) * 1.28, 0.7, 0); }
  g.add(solid(s));
  return g;
}
function drain() {
  const s = new Shape();
  for (let i = 0; i < 15; i++) s.ball(0.2 + (i % 4) * 0.07, i % 2 ? '#8a6a4c' : '#765a42', -4 + i * 0.57, 0.02, 1.4 + (i % 3) * 0.07, 0.6, 1).ball(0.16 + (i % 3) * 0.06, '#765a42', -4 + i * 0.57, 0.02, -1.4, 0.6, 1);
  for (const x of [-3.9, 3.9]) s.cyl(0.03, 0.17, 0.62, '#ee6a1f', x, 0.31, 1.85).cyl(0.1, 0.12, 0.12, '#f7f5ee', x, 0.36, 1.85).box(0.4, 0.04, 0.4, '#26262a', x, 0.03, 1.85);
  return group(flat(new THREE.PlaneGeometry(8.4, 2.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#17120f', roughness: 1 }), 0.013), solid(s));
}
function cables() { // the black loops that hang off every pole
  const s = new Shape();
  for (const x of [-4.9, 4.9]) s.cyl(0.09, 0.12, 6, '#77736d', x, 3, 0);
  for (let i = 0; i < 7; i++) {
    const low = 1.3 + i * 0.17;
    const pts = [];
    for (let k = 0; k <= 8; k++) { const u = k / 4 - 1; pts.push(new THREE.Vector3(u * 4.9, low + 0.95 * u ** 4 + 0.25 * u * u, (i % 3) * 0.1 - 0.1)); }
    s.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.045, 5), i % 3 === 1 ? '#3b3b45' : '#141416');
  }
  for (let i = 0; i < 6; i++) s.box(0.36, 0.42, 0.03, i % 2 ? '#f0423a' : '#fbd02c', -3.4 + i * 1.36, 1.38, 0.12);
  s.add(new THREE.TorusGeometry(0.42, 0.06, 6, 18), '#17171a', 1.7, 1.75, 0.08).add(new THREE.TorusGeometry(0.34, 0.05, 6, 18), '#17171a', -2.1, 1.72, 0.08);
  return solid(s);
}
function girder() {
  const s = new Shape();
  for (const x of [1.12, -1.12]) s.box(0.12, 2, 0.12, '#8d9093', x, 1, 0).box(0.5, 0.08, 0.7, '#55585b', x, 0.04, 0);
  s.box(2.4, 0.66, 0.24, '#b52a22', 0, 1.62, 0);
  return group(solid(s), board(shared.girder, 2.4, 0.62, 0, 1.62, 0.13));
}

export const shared = {};
const kits = {};
export function buildKits() {
  shared.busBack = T.busBack(); shared.barricade = T.barricade(); shared.girder = T.girder();
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#eef4f6'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#14528a'; g.textAlign = 'center'; g.font = `800 50px ${T.FONT}`; g.fillText('ನೀರು', 128, 58); g.font = `800 42px ${T.FONT}`; g.fillText('WATER', 128, 108);
  shared.water = new THREE.CanvasTexture(c); shared.water.colorSpace = THREE.SRGBColorSpace;
  Object.assign(kits, {
    auto: [auto('#f3c51d'), auto('#f3c51d'), auto('#2a2a2c')],
    car: ['#f1f1ee', '#9b2226', '#33475b', '#bcc3c7', '#c9762b'].map(car),
    bus: [bus('#2f6fb5', '#f2f4f4'), bus('#b9322c', '#f4d9b0'), bus('#3a8a5f', '#f2f4f4')],
    tanker: [tanker()], scooter: [scooter()], cow: [cow()], barricade: [barricade()], pothole: [pothole()], drain: [drain()], cables: [cables()], girder: [girder()],
    coin: [coin()], coffee: [coffee()], magnet: [magnet()],
  });
}
export function make(kind, n = 0) { const k = kits[kind]; return k[n % k.length].clone(); }

function coin() {
  const s = new Shape().cyl(0.33, 0.33, 0.08, '#f6b81f', 0, 0, 0, Math.PI / 2, 0, 0, 22).cyl(0.24, 0.24, 0.1, '#ffd65c', 0, 0, 0, Math.PI / 2, 0, 0, 22);
  const m = new THREE.Mesh(s.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.55, emissive: '#a86400', emissiveIntensity: 0.55 }));
  return m;
}
function coffee() { // steel tumbler and davara
  const s = new Shape().cyl(0.5, 0.4, 0.26, '#cfd5d8', 0, 0, 0, 0, 0, 0, 24).cyl(0.31, 0.23, 0.62, '#eef2f3', 0, 0.36, 0, 0, 0, 0, 24).cyl(0.345, 0.345, 0.05, '#eef2f3', 0, 0.66, 0, 0, 0, 0, 24).ball(0.29, '#d9b083', 0, 0.68, 0, 0.45);
  return new THREE.Mesh(s.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.5, emissive: '#5a4a3a', emissiveIntensity: 0.5 }));
}
function magnet() {
  const s = new Shape().add(new THREE.TorusGeometry(0.36, 0.13, 10, 18, Math.PI), '#d92b2b', 0, 0.2, 0).cyl(0.13, 0.13, 0.32, '#d92b2b', 0.36, 0.05, 0).cyl(0.13, 0.13, 0.32, '#d92b2b', -0.36, 0.05, 0).cyl(0.135, 0.135, 0.17, '#f4f4f4', 0.36, -0.17, 0).cyl(0.135, 0.135, 0.17, '#f4f4f4', -0.36, -0.17, 0);
  return new THREE.Mesh(s.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: '#701515', emissiveIntensity: 0.6 }));
}

// Street furniture, merged into one mesh per street by world.js
export const tree = (bloom) => {
  const s = new Shape();
  const leaf = bloom ? ['#e79ab8', '#f2b6cb', '#d9809f'] : ['#4d7f36', '#649a43', '#3d6b2f'];
  s.cyl(0.13, 0.24, 3.2, '#6b5140', 0, 1.6, 0, 0, 0, 0.05, 8).cyl(0.07, 0.12, 1.6, '#6b5140', 0.45, 3.4, 0, 0, 0, -0.7, 6).cyl(0.07, 0.12, 1.6, '#6b5140', -0.45, 3.4, 0.1, 0.2, 0, 0.7, 6);
  [[0, 4.9, 0, 1.35], [1.15, 4.2, 0.3, 1.05], [-1.15, 4.3, -0.2, 1.1], [0.3, 4.3, 1.15, 0.95], [-0.2, 4.2, -1.15, 1], [0.7, 5.3, -0.6, 0.85]].forEach(([x, y, z, q], i) => {
    const g = new THREE.IcosahedronGeometry(q, 2), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const f = 1 + 0.13 * Math.sin(p.getX(k) * 7 + i) * Math.cos(p.getZ(k) * 6 + p.getY(k) * 5); p.setXYZ(k, p.getX(k) * f, p.getY(k) * f * 0.78, p.getZ(k) * f); }
    g.setAttribute('normal', p.clone()); g.normalizeNormals(); s.add(g, leaf[i % 3], x, y, z);
  });
  return s;
};
export const streetlight = () => new Shape().cyl(0.06, 0.1, 6.4, '#5c6468', 0, 3.2, 0, 0, 0, 0, 8).cyl(0.04, 0.05, 1.7, '#5c6468', -0.75, 6.45, 0, 0, 0, 1.4, 6);
export const person = (shirt, legs, skin, hair, dress) => {
  const s = new Shape();
  if (dress) s.cyl(0.19, 0.34, 1.0, legs, 0, 0.52, 0, 0, 0, 0, 8); else s.thin(0.09, 0.62, legs, 0.11, 0.42, 0).thin(0.09, 0.62, legs, -0.11, 0.42, 0);
  return s.add(new THREE.CapsuleGeometry(0.17, 0.3, 3, 8).scale(1.25, 1, 0.8), shirt, 0, 1.17, 0).thin(0.06, 0.46, shirt, 0.28, 1.13, 0.02, 0, 0, 0.12).thin(0.06, 0.46, shirt, -0.28, 1.13, 0.08, -0.4, 0, -0.1).ball(0.145, skin, 0, 1.65, 0, 1.12, 1).ball(0.155, hair, 0, 1.7, 0.035, 0.95, 1);
};
export const stall = () => new Shape().box(1.7, 0.8, 0.9, '#3c7d50', 0, 0.55, 0).box(2.1, 0.07, 1.4, '#e2572c', 0, 2.15, 0, 0.1).cyl(0.03, 0.03, 2.1, '#888', 0.9, 1.1, 0.5).cyl(0.03, 0.03, 2.1, '#888', -0.9, 1.1, 0.5).cyl(0.03, 0.03, 2.1, '#888', 0.9, 1.1, -0.5).cyl(0.03, 0.03, 2.1, '#888', -0.9, 1.1, -0.5)
  .ball(0.17, '#79a83c', -0.55, 1.08, 0, 1, 1).ball(0.17, '#6c9c35', -0.2, 1.08, 0.1, 1, 1).ball(0.17, '#79a83c', 0.18, 1.08, 0, 1, 1).ball(0.17, '#87b548', 0.55, 1.08, 0.1, 1, 1).ball(0.17, '#87b548', 0, 1.3, 0.03, 1, 1);

// A jointed person. Returns the group and its joints for pose() to move.
export function figure({ skin, hair, top, legs, shoe, hat, pack, print, tie }) {
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const put = (parent, shape) => { const m = solid(shape); m.receiveShadow = false; parent.add(m); return m; };
  const root = new THREE.Group();
  const hips = joint(root, 0, 0.93, 0);
  put(hips, new Shape().soft(0.34, 0.24, 0.23, legs, 0, 0, 0, 0.1).soft(0.345, 0.05, 0.235, '#2c211b', 0, 0.1, 0, 0.02));
  const chest = joint(hips, 0, 0.1, 0);
  const body = new Shape().soft(0.4, 0.4, 0.24, top, 0, 0.17, 0, 0.11).soft(0.47, 0.32, 0.26, top, 0, 0.38, 0, 0.13).cyl(0.06, 0.07, 0.12, skin, 0, 0.57, 0);
  if (pack) body.soft(0.33, 0.44, 0.17, pack, 0, 0.29, 0.19, 0.08).box(0.05, 0.36, 0.02, pack, 0.14, 0.34, -0.13).box(0.05, 0.36, 0.02, pack, -0.14, 0.34, -0.13);
  if (tie) body.box(0.3, 0.05, 0.27, '#3a2a1c', 0, 0.02, 0).box(0.05, 0.3, 0.02, '#1f3d7a', 0.13, 0.38, -0.132);
  put(chest, body);
  if (print) { const p = board(print, 0.29, 0.29, 0, 0.31, 0.28, 0, 0.15); p.material.transparent = true; chest.add(p); }
  const head = joint(chest, 0, 0.62, 0);
  const h = new Shape().ball(0.135, skin, 0, 0.12, 0, 1.15).ball(0.145, hair, 0, 0.165, 0.03, 0.98).ball(0.03, skin, 0.135, 0.11, 0, 1, 1).ball(0.03, skin, -0.135, 0.11, 0, 1, 1)
    .ball(0.017, '#1a1412', 0.05, 0.13, -0.127, 1, 1).ball(0.017, '#1a1412', -0.05, 0.13, -0.127, 1, 1).ball(0.022, skin, 0, 0.095, -0.138, 1, 1).box(0.05, 0.012, 0.01, hair, 0.05, 0.165, -0.13).box(0.05, 0.012, 0.01, hair, -0.05, 0.165, -0.13);
  if (hat) h.cyl(0.24, 0.24, 0.025, hat, 0, 0.21, 0, 0, 0, 0, 20).cyl(0.13, 0.15, 0.13, hat, 0, 0.28, 0, 0, 0, 0, 20).cyl(0.152, 0.155, 0.04, '#1f3d7a', 0, 0.235, 0, 0, 0, 0, 20).box(0.13, 0.03, 0.015, hair, 0, 0.065, -0.14);
  put(head, h);
  const arm = (x) => {
    const up = joint(chest, x * 0.27, 0.47, 0);
    put(up, new Shape().limb(0.062, 0.2, top, 0, -0.12, 0));
    const lo = joint(up, 0, -0.27, 0);
    put(lo, new Shape().limb(0.046, 0.2, skin, 0, -0.11, 0).ball(0.058, skin, 0, -0.26, 0, 1.1, 1));
    return [up, lo];
  };
  const leg = (x) => {
    const up = joint(hips, x * 0.1, -0.06, 0);
    put(up, new Shape().limb(0.085, 0.27, legs, 0, -0.19, 0));
    const lo = joint(up, 0, -0.42, 0);
    put(lo, new Shape().limb(0.066, 0.28, legs, 0, -0.17, 0).soft(0.12, 0.1, 0.28, shoe, 0, -0.39, -0.05, 0.045).soft(0.11, 0.03, 0.26, '#cfc8b8', 0, -0.437, -0.05, 0.014));
    return [up, lo];
  };
  return { root, hips, chest, head, arms: [arm(-1), arm(1)], legs: [leg(-1), leg(1)] };
}

// how: run (phase), jump, slide, idle, fallen, stop
export function pose(f, how, t, k = 1) {
  const p = { hy: 0.93, hx: 0, hz: 0, cx: 0, cy: 0, head: 0, a: [[0, 0], [0, 0]], l: [[0, 0], [0, 0]], az: 0.1, ry: 0 };
  if (how === 'run') {
    const s = Math.sin(t), c = Math.cos(t);
    p.hy = 0.9 + 0.055 * Math.abs(c); p.hx = -0.16; p.cy = 0.16 * s; p.cx = -0.06; p.head = 0.16;
    p.l = [[0.95 * s + 0.2, -0.95 - 0.75 * c], [-0.95 * s + 0.2, -0.95 + 0.75 * c]].map(([a, b]) => [a, Math.min(-0.12, b)]);
    p.a = [[-0.95 * s, 1.5], [0.95 * s, 1.5]]; p.az = 0.16;
  } else if (how === 'jump') {
    p.hx = -0.25; p.l = [[1.45, -1.5], [0.35, -1.7]]; p.a = [[1.9, 0.6], [-0.8, 0.9]]; p.az = 0.5; p.head = 0.2; p.hy = 0.98;
  } else if (how === 'slide') {
    p.hy = 0.26; p.hx = 1.1; p.cx = -0.25; p.head = -0.55; p.l = [[0.55, -0.15], [0.95, -1.2]]; p.a = [[-0.7, 0.3], [1.3, 0.6]]; p.az = 0.45;
  } else if (how === 'fallen') {
    p.hy = 0.17; p.hx = 1.5; p.l = [[0.35, -0.5], [-0.05, -0.1]]; p.a = [[2.5, 0.4], [0.5, 0.5]]; p.az = 0.9;
  } else if (how === 'stop') {
    p.a = [[1.5 + 0.12 * Math.sin(t * 5), 0.1], [-0.1, 0.9]]; p.az = 0.12; p.cx = 0.02 * Math.sin(t * 2);
  } else if (how === 'cheer') {
    p.hy = 0.93 + 0.1 * Math.abs(Math.sin(t * 5)); p.a = [[2.8, 0.3], [2.8, 0.3]]; p.az = 0.35; p.l = [[0.1, -0.2], [0.1, -0.2]];
  } else {
    p.cx = -0.03 + 0.015 * Math.sin(t * 2); p.head = -0.38; p.a = [[0.75, 1.35], [-0.05, 0.12]]; p.l = [[0.04, -0.04], [-0.02, 0]]; p.ry = 0;
  }
  const mix = (o, key, v) => { o[key] += (v - o[key]) * k; };
  mix(f.hips.position, 'y', p.hy); mix(f.hips.rotation, 'x', p.hx); mix(f.chest.rotation, 'x', p.cx); mix(f.chest.rotation, 'y', p.cy); mix(f.head.rotation, 'x', p.head);
  f.arms.forEach(([u, l], i) => { mix(u.rotation, 'x', p.a[i][0]); mix(l.rotation, 'x', p.a[i][1]); mix(u.rotation, 'z', (i ? 1 : -1) * p.az); });
  f.legs.forEach(([u, l], i) => { mix(u.rotation, 'x', p.l[i][0]); mix(l.rotation, 'x', p.l[i][1]); });
}
