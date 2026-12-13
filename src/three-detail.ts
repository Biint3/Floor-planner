// Detailed procedural furniture: rounded upholstery, fabric and wood textures, and the colour
// picked in the plan. Local frame as in three-furniture.ts: origin at the floor centre,
// x = width, z = depth (back at -d/2, front at +d/2), y up.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { bedWallParts, chairGapOf, defaultColor } from './furniture';
import type { Furniture, WoodFinish } from './model';
import { fabricTexture, grainTexture, stoneTexture } from './textures';
import { applyPbr, metreUV } from './pbr';

const cache = new Map<string, THREE.Material>();
function cached<T extends THREE.Material>(key: string, make: () => T): T {
  let m = cache.get(key) as T | undefined;
  if (!m) { m = make(); cache.set(key, m); }
  return m;
}

/** Upholstery linen by default; 'cotton' for bedding, 'wool' for rugs. Tinted by `color`. */
export const fabric = (color: string, weave: 'linen' | 'cotton' | 'wool' = 'linen') => cached(`fab${color}${weave}`, () => applyPbr(new THREE.MeshPhysicalMaterial({
  color, map: fabricTexture(), roughness: 0.92, sheen: weave === 'cotton' ? 0.3 : 0.7, sheenRoughness: 0.75, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.45),
}), weave, { color }));
// Photo veneers have vertical grain; the procedural fallback runs horizontally unless `vertical`.
export const wood = (tone: 'oak' | 'light' | 'walnut' | 'white-oak' = 'oak', vertical = false) => cached(`wood${tone}${vertical}`, () => applyPbr(new THREE.MeshStandardMaterial({
  map: grainTexture({ oak: '#c69462', light: '#dcb684', walnut: '#6e4a33', 'white-oak': '#d9c3a0' }[tone], vertical), roughness: 0.6,
}), `veneer-${tone}`, { rotate: !vertical }));
/** Finish of the piece being built (styles set it); null keeps each part's own wood. */
let FINISH: WoodFinish | undefined;
const wf = (tone: 'oak' | 'light' | 'walnut' | 'white-oak' = 'oak', vertical = false): THREE.Material => {
  if (FINISH === 'black') return paint('#26272a', 0.42);
  if (FINISH === 'white') return paint('#eeece7', 0.4);
  return wood(FINISH ?? tone, vertical);
};
/** Cushion / throw colour of the piece being built (styles set it). */
let ACCENT: string | undefined;
export const paint = (color: string, rough = 0.5) => cached(`paint${color}${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough }));
export const metal = (color = '#c8ccd0', rough = 0.3) => cached(`metal${color}${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.85 }));
export const ceramic = () => cached('ceramic', () => new THREE.MeshPhysicalMaterial({ color: '#fbfbfa', roughness: 0.12, clearcoat: 0.6 }));
export const stone = () => cached('stone', () => new THREE.MeshStandardMaterial({ map: stoneTexture(), roughness: 0.3 }));
const glassDark = () => cached('glassDark', () => new THREE.MeshPhysicalMaterial({ color: '#15171a', roughness: 0.08, metalness: 0.2, clearcoat: 1 }));
const water = () => cached('water', () => new THREE.MeshPhysicalMaterial({ color: '#cfe6ee', roughness: 0.05, transmission: 0.2, clearcoat: 1 }));
const glow = () => cached('glow', () => new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffd9a0', emissiveIntensity: 0.6, roughness: 0.9, side: THREE.DoubleSide }));
const leafMat = (i: number) => cached('leaf' + i, () => new THREE.MeshStandardMaterial({ color: ['#3f7a2f', '#5d9a3f', '#4c8a38'][i], roughness: 0.7, side: THREE.DoubleSide }));

/** Lighter/darker variant of a colour. */
const tint = (c: string, k: number) => '#' + new THREE.Color(c).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#000000'), Math.abs(k)).getHexString();

function add(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(metreUV(geo), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true; mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}
/** Rounded box with its bottom at y. */
function rb(g: THREE.Object3D, w: number, h: number, d: number, r: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const rr = Math.max(0.001, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
  return add(g, new RoundedBoxGeometry(w, h, d, 3, rr), m, x, y + h / 2, z);
}
function cy(g: THREE.Object3D, rt: number, rb_: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 24) {
  return add(g, new THREE.CylinderGeometry(rt, rb_, h, seg), m, x, y + h / 2, z);
}
function lathe(g: THREE.Object3D, pts: [number, number][], m: THREE.Material, x = 0, y = 0, z = 0, seg = 32) {
  return add(g, new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), m, x, y, z);
}
function taperedLegs(g: THREE.Object3D, w: number, d: number, h: number, inset: number, m: THREE.Material, r = 0.022, splay = 0) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = cy(g, r, r * 0.65, h, m, sx * (w / 2 - inset), 0, sz * (d / 2 - inset), 10);
    leg.rotation.z = -sx * splay; leg.rotation.x = sz * splay;
  }
}

function sofa(g: THREE.Group, w: number, d: number, col: string, seats?: number) {
  const body = fabric(col), cush = fabric(tint(col, 0.08)), dark = fabric(tint(col, -0.15));
  taperedLegs(g, w - 0.1, d - 0.1, 0.12, 0.05, wf('walnut'), 0.02);
  const aw = 0.2;
  rb(g, w, 0.2, d - 0.04, 0.05, dark, 0, 0.12, 0);
  rb(g, aw, 0.48, d, 0.08, body, -w / 2 + aw / 2, 0.12, 0);
  rb(g, aw, 0.48, d, 0.08, body, w / 2 - aw / 2, 0.12, 0);
  rb(g, w - 0.02, 0.56, 0.2, 0.08, body, 0, 0.24, -d / 2 + 0.1);
  const n = seats ?? (w > 2.3 ? 3 : 2), cw = (w - aw * 2) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + aw + cw * (i + 0.5);
    rb(g, cw - 0.015, 0.17, d - 0.3, 0.07, cush, x, 0.31, 0.11);
    const back = rb(g, cw - 0.03, 0.44, 0.17, 0.08, cush, x, 0.44, -d / 2 + 0.28);
    back.rotation.x = -0.14;
  }
  const accents = ['#e8e2d8', '#d8a03a', '#3f7d6e', '#b5543c'];
  for (const [sx, k] of [[-1, 0], [1, 1]] as const) {
    const p = rb(g, 0.42, 0.4, 0.12, 0.06, fabric(ACCENT ? (k ? tint(ACCENT, 0.35) : ACCENT) : accents[(k + col.length) % 4]), sx * (w / 2 - aw - 0.26), 0.47, -d / 2 + 0.4);
    p.rotation.x = -0.25; p.rotation.z = sx * 0.12;
  }
}

function armchair(g: THREE.Group, w: number, d: number, col: string) {
  const body = fabric(col), cush = fabric(tint(col, 0.08));
  taperedLegs(g, w - 0.1, d - 0.1, 0.16, 0.05, wf('oak'), 0.02, 0.06);
  rb(g, w, 0.2, d - 0.04, 0.07, body, 0, 0.16, 0);
  rb(g, 0.13, 0.36, d - 0.06, 0.06, body, -w / 2 + 0.065, 0.2, 0.02);
  rb(g, 0.13, 0.36, d - 0.06, 0.06, body, w / 2 - 0.065, 0.2, 0.02);
  const back = rb(g, w - 0.04, 0.55, 0.16, 0.08, body, 0, 0.28, -d / 2 + 0.09);
  back.rotation.x = -0.12;
  rb(g, w - 0.28, 0.13, d - 0.24, 0.06, cush, 0, 0.35, 0.07);
}

function chair(g: THREE.Object3D, x: number, z: number, rotY: number) {
  const c = new THREE.Group();
  const legM = metal('#2b2d30', 0.4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = cy(c, 0.011, 0.011, 0.45, legM, sx * 0.18, 0, sz * 0.17, 8);
    leg.rotation.z = -sx * 0.05; leg.rotation.x = sz * 0.05;
  }
  // moulded oak seat and back on black steel legs
  rb(c, 0.45, 0.03, 0.43, 0.012, wf('oak'), 0, 0.45, 0);
  const back = rb(c, 0.44, 0.22, 0.022, 0.01, wf('oak'), 0, 0.64, -0.2);
  back.rotation.x = -0.12;
  c.position.set(x, 0, z);
  c.rotation.y = rotY;
  tagChair(c, x, z, rotY);
  g.add(c);
}

/**
 * Marks a chair of a table or desk so the 3D view can slide it in and out: `axis` points from
 * the table outwards, `base` is the distance along it of the table edge (centre = base + gap).
 */
function tagChair(c: THREE.Object3D, x: number, z: number, rotY: number) {
  const ax = -Math.sin(rotY), az = -Math.cos(rotY); // the chair's back faces away from the table
  const along = x * ax + z * az;
  c.userData.chair = { ax, az, along, px: x - ax * along, pz: z - az * along };
}

function bed(g: THREE.Group, w: number, d: number, col: string, double: boolean) {
  const frame = wf('light');
  taperedLegs(g, w, d, 0.1, 0.06, wf('oak'), 0.025);
  rb(g, w, 0.22, d, 0.03, frame, 0, 0.1, 0);
  rb(g, w + 0.02, 0.95, 0.1, 0.04, fabric('#d8d1c4'), 0, 0.08, -d / 2 + 0.05);
  const linen = fabric('#f6f4ef', 'cotton');
  rb(g, w - 0.06, 0.2, d - 0.14, 0.07, fabric('#ffffff', 'cotton'), 0, 0.3, 0.03);
  // duvet over the lower two thirds, folded back at the top
  rb(g, w - 0.01, 0.1, d * 0.68, 0.05, linen, 0, 0.47, d / 2 - d * 0.34 - 0.02);
  rb(g, w - 0.01, 0.05, 0.16, 0.025, fabric('#ebe7df', 'cotton'), 0, 0.55, d / 2 - d * 0.68 + 0.06);
  // throw at the foot in the plan colour
  rb(g, w + 0.03, 0.06, d * 0.26, 0.03, fabric(col), 0, 0.54, d / 2 - d * 0.13 - 0.01);
  const pw = double ? (w - 0.3) / 2 : w - 0.26;
  const xs = double ? [-pw / 2 - 0.05, pw / 2 + 0.05] : [0];
  // sleeping pillows standing against the headboard, then smaller cushions in front
  for (const x of xs) {
    const p = rb(g, pw, 0.44, 0.15, 0.07, fabric('#ffffff', 'cotton'), x, 0.46, -d / 2 + 0.2);
    p.rotation.x = -0.32;
  }
  const cw = Math.min(0.5, pw * 0.75);
  for (const x of double ? [-cw / 2 - 0.03, cw / 2 + 0.03] : [0]) {
    const p = rb(g, cw, 0.34, 0.13, 0.06, fabric(ACCENT ?? tint(col, 0.55)), x, 0.5, -d / 2 + 0.36);
    p.rotation.x = -0.28;
  }
  const deco = rb(g, Math.min(0.4, pw * 0.6), 0.24, 0.12, 0.05, fabric(tint(col, 0.2)), 0, 0.53, -d / 2 + 0.5);
  deco.rotation.x = -0.25;
}

function plant(g: THREE.Group, w: number, h: number) {
  const R = Math.min(w, 0.6) / 2;
  const potH = Math.min(0.38, h * 0.32);
  lathe(g, [[0, 0], [R * 0.6, 0], [R * 0.72, potH * 0.9], [R * 0.76, potH], [R * 0.68, potH], [0, potH * 0.92]], paint('#c47a4f', 0.85));
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.06, 0.12, 0, 0.3);
  leafShape.quadraticCurveTo(-0.06, 0.12, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 6);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const n = 26;
  for (let i = 0; i < n; i++) {
    const stem = new THREE.Group();
    stem.position.set((rnd() - 0.5) * R * 0.4, potH * 0.9, (rnd() - 0.5) * R * 0.4);
    stem.rotation.y = (i / n) * Math.PI * 2 * 3 + rnd();
    const lean = 0.25 + rnd() * 0.75;
    const len = (h - potH) * (0.55 + rnd() * 0.5);
    const s = cy(stem, 0.004, 0.006, len * 0.6, paint('#5b7a3a'), 0, 0, 0, 4);
    s.rotation.z = lean * 0.6;
    s.position.x = -Math.sin(lean * 0.6) * len * 0.3;
    const leaf = new THREE.Mesh(leafGeo, leafMat(i % 3));
    const sc = (len / 0.3) * (0.55 + rnd() * 0.3);
    leaf.scale.set(sc * 0.9, sc, sc);
    leaf.position.set(-Math.sin(lean * 0.6) * len * 0.6, Math.cos(lean * 0.6) * len * 0.6, 0);
    leaf.rotation.set(0.3 + rnd() * 0.6, 0, lean);
    leaf.castShadow = true;
    stem.add(leaf);
    g.add(stem);
  }
}

function lampShade(g: THREE.Object3D, rTop: number, rBot: number, h: number, y: number, x = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 32, 1, true), glow());
  m.position.set(x, y + h / 2, z);
  g.add(m);
  return m;
}

function cabinets(g: THREE.Group, w: number, d: number, h: number, y: number, front: THREE.Material, z0 = 0, handleTop = true) {
  const n = Math.max(1, Math.round(w / 0.6));
  rb(g, w, h, d - 0.02, 0.005, paint('#e9e6df', 0.6), 0, y, z0 - 0.01);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w / n) * (i + 0.5);
    rb(g, w / n - 0.006, h - 0.006, 0.02, 0.004, front, x, y + 0.003, z0 + d / 2 - 0.01);
    rb(g, Math.min(0.22, w / n - 0.12), 0.012, 0.022, 0.005, metal('#2b2d30', 0.35), x, y + (handleTop ? h - 0.06 : 0.04), z0 + d / 2 + 0.012);
  }
}

/** A soft landscape print. */
const art = () => cached('art', () => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 176;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 176); sky.addColorStop(0, '#e9dcc6'); sky.addColorStop(1, '#f4ece0');
  g.fillStyle = sky; g.fillRect(0, 0, 256, 176);
  const hill = (y: number, a: number, col: string) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 176);
    for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin(x / 40 + a) * 14 + Math.sin(x / 13 + a * 2) * 4);
    g.lineTo(256, 176); g.fill();
  };
  hill(80, 1, '#c9bba6'); hill(105, 3, '#a89a7f'); hill(130, 5, '#7d8466'); hill(152, 2, '#5f6a4f');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
});
const brass = () => metal('#b8955a', 0.3);
const ledStrip = () => cached('led', () => new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffcf8a', emissiveIntensity: 1.4 }));

/** Wardrobe wall wrapped around a double bed: tall wardrobes at both ends, lit shelf niches,
 *  a bridge of cabinets over the headboard and floating nightstands. Good for small bedrooms. */
function bedWall(g: THREE.Group, w: number, d: number, col: string, floorHeight: number) {
  const { sw, nw, bw } = bedWallParts(w);
  const H = Math.min(2.4, floorHeight - 0.05), cd = 0.6, nd = 0.32, z0 = -d / 2;
  const carcass = wf('white-oak'), front = wf('white-oak', true), back = paint('#e8e1d4', 0.8);
  const doorGap = 0.004;
  // tall wardrobes
  for (const sx of [-1, 1]) {
    const cx = sx * (w / 2 - sw / 2);
    rb(g, sw, 0.06, cd - 0.05, 0.002, paint('#cdbfa8'), cx, 0, z0 + cd / 2 - 0.025);
    rb(g, sw, H - 0.06, cd - 0.02, 0.004, carcass, cx, 0.06, z0 + cd / 2 - 0.01);
    const doors = sw > 0.55 ? 2 : 1, dw = sw / doors;
    const split = H - 0.5;
    for (let i = 0; i < doors; i++) {
      const dx = cx - sw / 2 + dw * (i + 0.5);
      rb(g, dw - doorGap, split - 0.07, 0.02, 0.003, front, dx, 0.065, z0 + cd - 0.01);
      rb(g, dw - doorGap, H - split - doorGap, 0.02, 0.003, front, dx, split + doorGap, z0 + cd - 0.01);
      const hx = dx + (doors === 2 ? (i === 0 ? 1 : -1) : -sx) * (dw / 2 - 0.04);
      rb(g, 0.012, 0.42, 0.02, 0.005, brass(), hx, split / 2 - 0.05, z0 + cd + 0.012);
      rb(g, 0.012, 0.14, 0.02, 0.005, brass(), hx, split + 0.06, z0 + cd + 0.012);
    }
  }
  // open shelf niches with warm LED strips
  for (const sx of [-1, 1]) {
    const cx = sx * (w / 2 - sw - nw / 2);
    rb(g, nw, H, 0.02, 0.002, back, cx, 0, z0 + 0.01);
    for (const ex of [-1, 1]) rb(g, 0.02, H - 0.5, nd, 0.002, carcass, cx + ex * (nw / 2 - 0.01), 0.5, z0 + nd / 2);
    for (const y of [0.98, 1.36, 1.74]) {
      rb(g, nw - 0.04, 0.025, nd - 0.02, 0.003, carcass, cx, y, z0 + nd / 2);
      rb(g, nw - 0.08, 0.006, 0.012, 0.002, ledStrip(), cx, y - 0.007, z0 + nd - 0.04);
    }
    // floating nightstand with a drawer
    rb(g, nw + 0.02, 0.22, 0.42, 0.006, carcass, cx, 0.48, z0 + 0.21);
    rb(g, nw - 0.02, 0.17, 0.01, 0.003, front, cx, 0.505, z0 + 0.425);
    rb(g, 0.1, 0.012, 0.015, 0.005, brass(), cx, 0.6, z0 + 0.435);
    // shelf decor: a vase, a small plant pot, books
    lathe(g, [[0, 0], [0.05, 0], [0.06, 0.06], [0.03, 0.15], [0, 0.14]], ceramic(), cx, 1.005, z0 + 0.16);
    lathe(g, [[0, 0], [0.055, 0], [0.065, 0.1], [0, 0.09]], paint('#d6cbb8', 0.8), cx, 1.385, z0 + 0.16);
    for (let i = 0; i < 4; i++) add(g, new THREE.SphereGeometry(0.035, 8, 6), leafMat(i % 3), cx + (i - 1.5) * 0.025, 1.5 + (i % 2) * 0.02, z0 + 0.16);
    for (let i = 0; i < 3; i++) rb(g, 0.025, 0.2 - i * 0.02, 0.16, 0.002, paint(['#8a7a66', '#c9b89c', '#5f6b5a'][i], 0.8), cx - 0.06 + i * 0.03, 1.765, z0 + 0.14);
    // bedside pendant
    cy(g, 0.003, 0.003, 0.45, metal('#2b2d30'), cx, H - 0.95, z0 + 0.42, 4);
    add(g, new THREE.SphereGeometry(0.06, 16, 12), glow(), cx, H - 1.0, z0 + 0.42);
  }
  // bridge of cabinets above the bed, plus the back panel behind the headboard
  const bridgeY = Math.max(1.75, H - 0.6);
  rb(g, bw + 2 * nw, H - bridgeY, 0.42, 0.004, carcass, 0, bridgeY, z0 + 0.21);
  const n = Math.max(2, Math.round((bw + 2 * nw) / 0.55)), fw = (bw + 2 * nw) / n;
  for (let i = 0; i < n; i++) {
    const x = -(bw + 2 * nw) / 2 + fw * (i + 0.5);
    rb(g, fw - doorGap, H - bridgeY - 0.01, 0.02, 0.003, front, x, bridgeY + 0.005, z0 + 0.42);
    rb(g, 0.012, 0.12, 0.02, 0.005, brass(), x + (i % 2 ? -1 : 1) * (fw / 2 - 0.04), bridgeY + 0.03, z0 + 0.432);
  }
  rb(g, bw + 2 * nw - 0.04, 0.008, 0.012, 0.002, ledStrip(), 0, bridgeY - 0.009, z0 + 0.36);
  rb(g, bw, bridgeY, 0.02, 0.002, back, 0, 0, z0 + 0.01);
  // a framed print over the headboard
  if (bridgeY > 1.6) {
    rb(g, Math.min(0.7, bw * 0.45), 0.5, 0.025, 0.004, wf('oak'), 0, bridgeY - 0.72, z0 + 0.035);
    rb(g, Math.min(0.62, bw * 0.4), 0.42, 0.005, 0.002, art(), 0, bridgeY - 0.68, z0 + 0.05);
  }
  // the bed
  const bed_ = new THREE.Group();
  const bd = Math.min(2.08, d - 0.02);
  bed(bed_, bw - 0.06, bd, col, true);
  bed_.position.z = z0 + 0.02 + bd / 2;
  g.add(bed_);
}

/** Swivel desk chair: five-star base, gas lift, upholstered seat and back (back at -z). */
function deskChair(g: THREE.Group, w: number, col: string) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = rb(g, 0.03, 0.025, w * 0.42, 0.01, metal('#2b2d30', 0.4), Math.sin(a) * w * 0.21, 0.05, Math.cos(a) * w * 0.21);
    leg.rotation.y = a;
    add(g, new THREE.SphereGeometry(0.025, 10, 8), paint('#1b1c1f'), Math.sin(a) * w * 0.42, 0.025, Math.cos(a) * w * 0.42);
  }
  cy(g, 0.022, 0.022, 0.36, metal(), 0, 0.07, 0, 10);
  rb(g, 0.5, 0.08, 0.48, 0.035, fabric(col), 0, 0.43, 0.02);
  const back = rb(g, 0.46, 0.5, 0.07, 0.035, fabric(col), 0, 0.55, -0.24);
  back.rotation.x = -0.1;
}

/** Detailed model for the common pieces, or null to use the simpler built-in one. */
export function buildDetailed(f: Furniture, floorHeight: number): THREE.Group | null {
  FINISH = f.finish; ACCENT = f.accent;
  try { return buildDetailedInner(f, floorHeight); } finally { FINISH = undefined; ACCENT = undefined; }
}

function buildDetailedInner(f: Furniture, floorHeight: number): THREE.Group | null {
  const g = new THREE.Group();
  const { w, d } = f;
  const col = f.color ?? defaultColor(f.kind);
  switch (f.kind) {
    case 'sofa': sofa(g, w, d, col); break;
    case 'sofa-bed': sofa(g, w, d, col, 2); break;
    case 'armchair': armchair(g, w, d, col); break;
    case 'coffee-table':
      rb(g, w, 0.035, d, 0.012, wf('oak'), 0, 0.38, 0);
      rb(g, w - 0.1, 0.02, d - 0.1, 0.005, wf('oak'), 0, 0.12, 0);
      taperedLegs(g, w, d, 0.38, 0.05, wf('walnut'), 0.02);
      rb(g, 0.22, 0.03, 0.16, 0.005, fabric('#b5543c'), -w * 0.2, 0.415, 0);
      lathe(g, [[0, 0], [0.04, 0], [0.05, 0.08], [0.025, 0.16], [0.03, 0.18], [0, 0.17]], ceramic(), w * 0.22, 0.415, 0.05);
      break;
    case 'coffee-round':
      cy(g, w / 2, w / 2, 0.035, wf('oak'), 0, 0.38, 0, 48);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const l = cy(g, 0.018, 0.012, 0.38, wf('walnut'), Math.cos(a) * w * 0.32, 0, Math.sin(a) * w * 0.32, 8); l.rotation.z = Math.cos(a) * 0.1; l.rotation.x = -Math.sin(a) * 0.1; }
      lathe(g, [[0, 0], [0.05, 0], [0.06, 0.06], [0.04, 0.14], [0, 0.13]], paint('#c47a4f', 0.6), 0.05, 0.415, 0.02);
      break;
    case 'rug':
      rb(g, w, 0.012, d, 0.004, fabric(col, 'wool'), 0, 0, 0);
      rb(g, w - 0.24, 0.013, d - 0.24, 0.004, fabric(tint(col, 0.2), 'wool'), 0, 0, 0);
      break;
    case 'rug-round':
      cy(g, w / 2, w / 2, 0.012, fabric(col, 'wool'), 0, 0, 0, 64);
      cy(g, w / 2 - 0.12, w / 2 - 0.12, 0.013, fabric(tint(col, 0.2), 'wool'), 0, 0, 0, 64);
      break;
    case 'tv-unit':
      rb(g, w, 0.4, d, 0.01, wf('walnut'), 0, 0.08, 0);
      taperedLegs(g, w, d, 0.08, 0.06, metal('#2b2d30'), 0.012);
      for (let i = 1; i < 3; i++) rb(g, 0.004, 0.36, 0.01, 0.001, paint('#3a2a20'), -w / 2 + (w / 3) * i, 0.1, d / 2);
      {
        const tw = Math.min(1.45, w * 0.75), th = tw * 0.57;
        cy(g, 0.12, 0.14, 0.015, metal('#2b2d30'), 0, 0.48, -d / 2 + 0.18, 24);
        rb(g, 0.04, 0.1, 0.03, 0.005, metal('#2b2d30'), 0, 0.49, -d / 2 + 0.18);
        rb(g, tw, th, 0.03, 0.006, metal('#1b1c1f', 0.4), 0, 0.56, -d / 2 + 0.17);
        rb(g, tw - 0.02, th - 0.02, 0.005, 0.002, glassDark(), 0, 0.57, -d / 2 + 0.186);
      }
      break;
    case 'dining-table': {
      rb(g, w, 0.035, d, 0.01, wf('oak'), 0, 0.715, 0);
      taperedLegs(g, w, d, 0.715, 0.09, wf('oak'), 0.028, 0.04);
      // chairs stand `gap` out from the edge: tucked in, set for dinner or pulled out
      const gap = chairGapOf(f);
      const n = Math.max(1, Math.round((w - 0.2) / 0.6));
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (w / n) * (i + 0.5);
        chair(g, x, -d / 2 - gap, 0);
        chair(g, x, d / 2 + gap, Math.PI);
      }
      if (w > 1.5) { chair(g, -w / 2 - gap, 0, Math.PI / 2); chair(g, w / 2 + gap, 0, -Math.PI / 2); }
      lathe(g, [[0, 0], [0.06, 0], [0.07, 0.1], [0.03, 0.22], [0.035, 0.24], [0, 0.23]], ceramic(), 0, 0.75, 0);
      break;
    }
    case 'dining-round': {
      cy(g, w / 2, w / 2, 0.035, wf('oak'), 0, 0.715, 0, 48);
      lathe(g, [[0.3, 0], [0.32, 0.02], [0.06, 0.08], [0.05, 0.68], [0.12, 0.715], [0, 0.715]], wf('walnut'));
      const n = w > 1.3 ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.PI / 4, R = w / 2 + chairGapOf(f);
        chair(g, Math.cos(a) * R, Math.sin(a) * R, -a - Math.PI / 2);
      }
      lathe(g, [[0, 0], [0.06, 0], [0.07, 0.08], [0.03, 0.18], [0, 0.17]], ceramic(), 0, 0.75, 0);
      break;
    }
    case 'chair': chair(g, 0, 0, 0); break;
    case 'stool':
      cy(g, 0.18, 0.17, 0.05, fabric(col), 0, 0.64, 0, 32);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; const l = cy(g, 0.012, 0.012, 0.66, metal('#2b2d30'), Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13, 8); l.rotation.z = Math.cos(a) * 0.1; l.rotation.x = -Math.sin(a) * 0.1; }
      add(g, new THREE.TorusGeometry(0.15, 0.008, 6, 32), metal('#2b2d30'), 0, 0.25, 0).rotation.x = Math.PI / 2;
      break;
    case 'kitchen-run': {
      const front = paint(f.color ?? '#f3f1ec', 0.45);
      rb(g, w, 0.1, d - 0.08, 0.002, paint('#2b2d30'), 0, 0, -0.04);
      cabinets(g, w, d - 0.02, 0.76, 0.1, front);
      rb(g, w + 0.01, 0.035, d + 0.01, 0.004, stone(), 0, 0.86, 0);
      if (w >= 1.2) {
        const sx = -w / 2 + w * 0.18 + 0.25;
        rb(g, 0.52, 0.005, 0.42, 0.01, metal('#b9bec3', 0.25), sx, 0.893, 0);
        rb(g, 0.46, 0.004, 0.36, 0.02, metal('#8d949b', 0.3), sx, 0.896, 0);
        const tap = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 16, Math.PI), metal());
        tap.position.set(sx, 0.895 + 0.18, -d / 2 + 0.11); tap.rotation.y = Math.PI / 2; tap.castShadow = true;
        g.add(tap);
        cy(g, 0.014, 0.014, 0.18, metal(), sx, 0.895, -d / 2 + 0.11, 10);
        const hx = w / 2 - w * 0.3;
        rb(g, 0.6, 0.008, 0.52, 0.004, glassDark(), hx, 0.893, 0);
        for (const [x, z, r] of [[-0.14, -0.12, 0.09], [0.14, -0.12, 0.07], [-0.14, 0.12, 0.07], [0.14, 0.12, 0.09]]) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.003, 4, 32), paint('#6b6e73', 0.4));
          ring.rotation.x = Math.PI / 2; ring.position.set(hx + x, 0.902, z); g.add(ring);
        }
        // oven under the hob
        rb(g, 0.58, 0.58, 0.01, 0.004, glassDark(), hx, 0.2, d / 2 + 0.006);
        rb(g, 0.4, 0.014, 0.02, 0.005, metal(), hx, 0.74, d / 2 + 0.02);
        if (floorHeight > 2.3) {
          cabinets(g, w, 0.35, 0.7, 1.45, front, -d / 2 + 0.175, false);
          rb(g, 0.6, 0.06, 0.4, 0.01, metal('#b9bec3', 0.3), hx, 1.39, -d / 2 + 0.2);
        }
      } else if (floorHeight > 2.3) cabinets(g, w, 0.35, 0.7, 1.45, front, -d / 2 + 0.175, false);
      break;
    }
    case 'utility-counter': {
      // counter with a deep steel sink, no hob
      const front = paint(f.color ?? '#f3f1ec', 0.45);
      rb(g, w, 0.1, d - 0.08, 0.002, paint('#2b2d30'), 0, 0, -0.04);
      cabinets(g, w, d - 0.02, 0.76, 0.1, front);
      rb(g, w + 0.01, 0.035, d + 0.01, 0.004, stone(), 0, 0.86, 0);
      if (w >= 0.7) {
        rb(g, 0.46, 0.005, 0.4, 0.01, metal('#b9bec3', 0.25), 0, 0.893, 0);
        rb(g, 0.4, 0.004, 0.34, 0.02, metal('#8d949b', 0.3), 0, 0.896, 0);
        cy(g, 0.014, 0.014, 0.22, metal(), 0, 0.895, -d / 2 + 0.1, 10);
      }
      break;
    }
    case 'kitchen-tall': {
      const h = Math.min(2.2, floorHeight - 0.1);
      rb(g, w, 0.1, d - 0.08, 0.002, paint('#2b2d30'), 0, 0, -0.04);
      cabinets(g, w, d, h - 0.1, 0.1, paint(f.color ?? '#f3f1ec', 0.45));
      break;
    }
    case 'island': {
      rb(g, w - 0.04, 0.1, d - 0.36, 0.002, paint('#2b2d30'), 0, 0, -0.14);
      cabinets(g, w - 0.04, d - 0.3, 0.76, 0.1, paint(f.color ?? '#f3f1ec', 0.45), -0.15);
      rb(g, w, 0.035, d, 0.004, stone(), 0, 0.86, 0);
      lathe(g, [[0, 0], [0.12, 0], [0.14, 0.05], [0, 0.04]], wf('walnut'), -w * 0.25, 0.895, -0.1);
      for (let i = 0; i < 3; i++) add(g, new THREE.SphereGeometry(0.035, 12, 8), paint(['#e0b04a', '#b5543c', '#79b04f'][i], 0.5), -w * 0.25 + (i - 1) * 0.05, 0.94, -0.1);
      break;
    }
    case 'fridge': {
      const h = Math.min(1.9, floorHeight - 0.2);
      rb(g, w, h, d, 0.02, metal('#d9dcdf', 0.35), 0, 0, 0);
      rb(g, w - 0.01, 0.004, 0.01, 0.001, paint('#9aa0a6'), 0, h * 0.62, d / 2);
      for (const y of [h * 0.3, h * 0.8]) rb(g, 0.02, 0.32, 0.03, 0.008, metal('#8d949b'), w / 2 - 0.06, y - 0.16, d / 2 + 0.015);
      break;
    }
    case 'bed-double': bed(g, w, d, col, true); break;
    case 'bed-single': bed(g, w, d, col, false); break;
    case 'bed-wall': bedWall(g, w, d, col, floorHeight); break;
    case 'nightstand':
      rb(g, w, 0.42, d, 0.01, wf('oak'), 0, 0.1, 0);
      taperedLegs(g, w, d, 0.1, 0.04, wf('walnut'), 0.015);
      rb(g, w - 0.04, 0.003, 0.005, 0.001, paint('#5a3a22'), 0, 0.33, d / 2);
      cy(g, 0.015, 0.015, 0.012, metal('#b38b4a', 0.3), 0, 0.27, d / 2 + 0.005, 10).rotation.x = Math.PI / 2;
      lathe(g, [[0, 0], [0.07, 0], [0.075, 0.03], [0.04, 0.12], [0.015, 0.2], [0, 0.2]], ceramic(), 0, 0.52, -0.02);
      lampShade(g, 0.07, 0.11, 0.15, 0.7, 0, -0.02);
      break;
    case 'wardrobe': {
      const h = Math.min(2.1, floorHeight - 0.1);
      rb(g, w, 0.08, d - 0.06, 0.002, paint('#2b2d30'), 0, 0, -0.03);
      const n = Math.max(1, Math.round(w / 0.5));
      const painted = f.color ? paint(f.color, 0.5) : null;
      rb(g, w, h - 0.08, d - 0.02, 0.005, painted ?? paint('#e9e6df', 0.6), 0, 0.08, -0.01);
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (w / n) * (i + 0.5), dw = w / n - 0.006;
        rb(g, dw, h - 0.09, 0.02, 0.004, painted ?? paint('#efece6', 0.45), x, 0.085, d / 2 - 0.01);
        if (painted) {
          // shaker doors: a raised frame around two recessed panels, brass knobs by the meeting edges
          const tone = paint(tint(f.color!, 0.06), 0.5);
          const split = 0.085 + (h - 0.09) * 0.46;
          for (const [y0, y1] of [[0.16, split - 0.04], [split + 0.04, h - 0.08]]) rb(g, dw - 0.14, y1 - y0, 0.008, 0.003, tone, x, y0, d / 2 + 0.003);
          add(g, new THREE.SphereGeometry(0.016, 12, 8), metal('#b8955a', 0.3), x + (i % 2 ? -1 : 1) * (dw / 2 - 0.035), split, d / 2 + 0.02);
        } else rb(g, 0.012, 0.3, 0.02, 0.005, wf('oak'), x + (i % 2 ? -1 : 1) * (w / n / 2 - 0.05), h / 2 - 0.1, d / 2 + 0.01);
      }
      break;
    }
    case 'dresser': {
      rb(g, w, 0.72, d, 0.01, f.color ? paint(f.color, 0.5) : wf('oak'), 0, 0.14, 0);
      taperedLegs(g, w, d, 0.14, 0.05, wf('walnut'), 0.018, 0.05);
      for (let i = 0; i < 3; i++) {
        rb(g, w - 0.04, 0.005, 0.006, 0.001, paint('#5a3a22'), 0, 0.37 + i * 0.22, d / 2);
        cy(g, 0.018, 0.018, 0.015, metal('#b38b4a', 0.3), 0, 0.26 + i * 0.22, d / 2 + 0.006, 12).rotation.x = Math.PI / 2;
      }
      plant(g, 0.25, 0.4);
      g.children[g.children.length - 1].position.y += 0;
      break;
    }
    case 'desk': {
      rb(g, w, 0.03, d, 0.008, wf('light'), 0, 0.72, 0);
      for (const sx of [-1, 1]) {
        rb(g, 0.03, 0.72, 0.03, 0.006, metal('#2b2d30', 0.4), sx * (w / 2 - 0.05), 0, -d / 2 + 0.06);
        rb(g, 0.03, 0.72, 0.03, 0.006, metal('#2b2d30', 0.4), sx * (w / 2 - 0.05), 0, d / 2 - 0.06);
      }
      cy(g, 0.09, 0.1, 0.012, metal('#2b2d30'), 0, 0.75, -d / 2 + 0.17, 24);
      rb(g, 0.03, 0.2, 0.02, 0.005, metal('#2b2d30'), 0, 0.76, -d / 2 + 0.17);
      rb(g, 0.62, 0.36, 0.025, 0.006, metal('#1b1c1f', 0.4), 0, 0.88, -d / 2 + 0.16);
      rb(g, 0.6, 0.34, 0.004, 0.002, glassDark(), 0, 0.89, -d / 2 + 0.174);
      rb(g, 0.42, 0.012, 0.13, 0.004, paint('#e8e8e8', 0.4), 0, 0.75, 0.02);
      // its swivel chair, facing the desk, `chairGap` out from the front edge
      const c = new THREE.Group();
      deskChair(c, 0.6, '#3b3d41');
      c.position.z = d / 2 + chairGapOf(f);
      c.rotation.y = Math.PI;
      tagChair(c, 0, c.position.z, Math.PI);
      g.add(c);
      break;
    }
    case 'toilet': {
      rb(g, w - 0.04, 0.36, 0.16, 0.04, ceramic(), 0, 0.42, -d / 2 + 0.09);
      const bowl = lathe(g, [[0, 0], [0.12, 0], [0.14, 0.2], [0.18, 0.38], [0.17, 0.4], [0, 0.39]], ceramic(), 0, 0, 0.05);
      bowl.scale.set(1, 1, 1.28);
      const seat = add(g, new THREE.TorusGeometry(0.14, 0.025, 10, 32), ceramic(), 0, 0.41, 0.05);
      seat.rotation.x = Math.PI / 2; seat.scale.set(1, 1.28, 1);
      cy(g, 0.03, 0.03, 0.01, metal(), 0, 0.78, -d / 2 + 0.09, 16);
      break;
    }
    case 'vanity': {
      rb(g, w, 0.5, d - 0.02, 0.01, wf('oak'), 0, 0.3, -0.01);
      rb(g, w, 0.02, d, 0.005, ceramic(), 0, 0.8, 0);
      const basin = lathe(g, [[0, 0.02], [0.14, 0.02], [0.2, 0.1], [0.21, 0.13], [0.19, 0.13], [0.13, 0.04], [0, 0.04]], ceramic(), 0, 0.8, 0.02);
      basin.scale.set(Math.min(1, w / 0.6), 1, 0.85);
      cy(g, 0.012, 0.014, 0.2, metal(), 0, 0.82, -d / 2 + 0.07, 10);
      rb(g, 0.02, 0.02, 0.12, 0.008, metal(), 0, 1.0, -d / 2 + 0.12);
      rb(g, Math.min(w, 0.8), 0.7, 0.02, 0.01, metal('#e6ecef', 0.02), 0, 1.15, -d / 2 + 0.01);
      break;
    }
    case 'bathtub':
      rb(g, w, 0.54, d, 0.08, ceramic(), 0, 0, 0);
      rb(g, w - 0.14, 0.02, d - 0.14, 0.12, water(), 0, 0.5, 0);
      cy(g, 0.012, 0.012, 0.16, metal(), -w / 2 + 0.12, 0.54, 0, 10);
      break;
    case 'floor-lamp':
      cy(g, 0.15, 0.16, 0.025, metal('#2b2d30', 0.4), 0, 0, 0, 32);
      cy(g, 0.01, 0.01, 1.35, metal('#2b2d30', 0.4), 0, 0.025, 0, 8);
      lampShade(g, 0.12, 0.2, 0.28, 1.3);
      break;
    case 'sideboard': {
      rb(g, w, 0.56, d, 0.01, f.color ? paint(f.color, 0.5) : wf('walnut'), 0, 0.2, 0);
      taperedLegs(g, w, d, 0.2, 0.06, wf('walnut'), 0.018, 0.04);
      for (let i = 1; i < 3; i++) rb(g, 0.004, 0.52, 0.006, 0.001, paint('#2f2016'), -w / 2 + (w / 3) * i, 0.22, d / 2);
      lathe(g, [[0, 0], [0.07, 0], [0.09, 0.12], [0.04, 0.3], [0.045, 0.32], [0, 0.31]], paint('#c98a9a', 0.3), -w * 0.3, 0.76, 0);
      rb(g, 0.3, 0.04, 0.22, 0.005, fabric('#3f6c8f'), w * 0.25, 0.76, 0);
      rb(g, 0.28, 0.04, 0.2, 0.005, fabric('#e0b04a'), w * 0.25, 0.8, 0);
      break;
    }
    case 'plant': plant(g, w, f.d && f.w ? Math.max(0.6, Math.min(1.6, 1.2)) : 1.2); break;
    case 'office-chair': deskChair(g, w, col); break;
    default:
      return null;
  }
  return g;
}
