// Lamps: on tables, on walls, on the floor and from the ceiling. What shines is made of `glow`, `shade` or
// `opal` (kit.ts); no lights of their own, so any number of lamps costs the same to draw.

import * as THREE from 'three';
import { DEF } from '../furniture';
import { spotsOf } from '../homeware';
import { elevation, PLAN, type Piece } from './piece';
import {
  add, ball, bar, blackMetal, board, boxGeo, brass, ceramic, disc, glow, opal, own, paint, rod, shade, skin, smoothed, sub, surfaceGeo, turned, turnedGeo, wf, wicker, type Mat, type Parent,
} from './kit';
import { shadeRing } from './decor';

/** Underside of a lamp that hangs: its own height, or against the ceiling. */
export const hangs = ({ f, h, floorHeight }: Piece) => f.z ?? DEF[f.kind]?.z ?? floorHeight - h;
/** Cable from a lamp up to its canopy at the ceiling; left out of the plan, which looks from above. */
export function cable(g: Parent, x: number, y: number, z: number, H: number, m: Mat, canopy = m, r = 0.0028) {
  if (PLAN.on || H - y < 0.02) return;
  rod(g, [x, y, z], [x, H, z], r, m);
  turned(g, [[0, 0], [0.05, 0.004], [0.055, 0.012], [0.055, 0.03], [0, 0.03]], canopy, x, H - 0.03, z, 28);
}
const bulb = (g: Parent, r: number, x: number, y: number, z: number, k = 1.6) => ball(g, r, glow('#ffdfa6', k), x, y, z);
/** Lathe surface without thickness, seen from both sides. */
const sheet = (g: Parent, pts: [number, number][], m: Mat, x = 0, y = 0, z = 0, seg = 56) => add(g, turnedGeo(pts[pts.length - 1][1] < pts[0][1] ? [...pts].reverse() : pts, seg), sides(m), x, y, z);

// ---------------------------------------------------------------- on tables

/** Jar-shaped base with a linen shade. */
export function jarLamp(g: Parent, h: number, R: number, base: Mat, cloth = '#efe4d0', neck: Mat = brass()) {
  const bh = h * 0.5, br = R * 0.62;
  turned(g, smoothed([[0, 0], [br * 0.6, 0], [br * 0.6, 0], [br * 0.68, 0.006], [br * 0.93, bh * 0.32], [br, bh * 0.58], [br * 0.84, bh * 0.84], [br * 0.46, bh * 0.97], [br * 0.36, bh], [br * 0.36, bh], [0, bh]]), base, 0, 0, 0, 56);
  turned(g, [[br * 0.36, bh], [br * 0.36, bh + 0.02], [0.012, bh + 0.024], [0.012, h * 0.7], [0, h * 0.7]], neck, 0, 0, 0, 28);
  shadeRing(g, 0, h * 0.56, 0, R * 0.74, R, h * 0.44, cloth);
}
export function tableLamp(p: Piece) {
  jarLamp(sub(p.g, 0, elevation(p.f), 0), p.h, Math.min(p.w, p.d) / 2, skin(() => ceramic(own('#e4dccb'))));
}
/** Half a globe on a trumpet foot. */
export function domeLamp(p: Piece) {
  const g = sub(p.g, 0, elevation(p.f), 0), R = Math.min(p.w, p.d) / 2, m = skin(() => opal(own('#f4f1ea')));
  trumpet(g, p.h, R, m, m);
}
export function trumpet(g: Parent, h: number, R: number, dome: Mat, foot: Mat) {
  const t = h - R * 0.95;
  turned(g, [[0, 0], [R * 0.62, 0], [R * 0.62, 0.006], [R * 0.44, 0.022], [R * 0.2, t * 0.3], [R * 0.1, t * 0.62], [R * 0.075, t], [R * 0.075, h * 0.8], [0, h * 0.8]], foot, 0, 0, 0, 48);
  sheet(g, [...Array(15).keys()].map((i): [number, number] => { const a = (i / 14) * Math.PI / 2; return [Math.cos(a) * R, t + Math.sin(a) * R * 0.95]; }), dome);
  bulb(g, R * 0.24, 0, t + R * 0.4, 0);
}
/** Two half globes, the big one over the small one. */
export function flowerpot(g: Parent, R: number, y: number, m: Mat, inner: Mat = m) {
  const half = (r: number, y0: number, s: number, k: number): [number, number][] => [...Array(13).keys()].map((i): [number, number] => { const a = (i / 12) * Math.PI / 2; return [Math.cos(a) * r, y0 + s * Math.sin(a) * r * k]; });
  sheet(g, half(R, y + R * 0.4, 1, 0.98), m);
  sheet(g, half(R * 0.52, y + R * 0.42, -1, 0.8), inner);
  bulb(g, R * 0.2, 0, y + R * 0.55, 0);
}

// ---------------------------------------------------------------- on the floor and the wall

/** Slim pole with a tilted cone. */
export function readingLamp({ g, w, d, h }: Piece) { angledLamp(g, Math.min(w, d), h, skin(() => blackMetal())); }
export function angledLamp(g: Parent, s: number, h: number, m: Mat) {
  const z = -s * 0.12, y = h - 0.02;
  disc(g, s * 0.42, 0.014, m, 0, 0, z, 44);
  rod(g, [0, 0.014, z], [0, h * 0.72, z], 0.007, m);
  bar(g, [[0, h * 0.72, z], [0, h * 0.86, z + 0.004], [0, y, z + 0.04]], 0.007, m, { seg: 10 });
  const head = sub(g, 0, y, z + 0.045); head.rotation.x = -0.62;
  turned(head, [[0, 0.055], [0.02, 0.055], [0.026, 0.045], [0.034, 0]], m, 0, 0, 0, 28);
  sheet(head, [[0.082, -0.14], [0.034, 0.002]], m, 0, 0, 0, 44);
  disc(head, 0.034, 0.012, glow('#ffe3b4', 1.6), 0, -0.07, 0, 24);
}
/** The same material seen from both sides, for thin shades. */
const both = new WeakMap<THREE.Material, THREE.Material>();
function sides(m: Mat): Mat {
  if (m.side === THREE.DoubleSide) return m;
  let k = both.get(m);
  if (!k) { k = Object.assign(m.clone(), { side: THREE.DoubleSide }); both.set(m, k); }
  return k;
}

export function wallLamp(p: Piece) {
  const g = sub(p.g, 0, elevation(p.f), 0), { w, d, h } = p, m = skin(() => brass()), zb = -d / 2, zs = d / 2 - w / 2;
  const back = turned(g, [[0, 0], [w * 0.32, 0], [w * 0.32, 0.012], [0, 0.016]], m, 0, h * 0.3, zb, 36); back.rotation.x = Math.PI / 2;
  bar(g, [[0, h * 0.3, zb + 0.012], [0, h * 0.3, zs - 0.05], [0, h * 0.24, zs - 0.006], [0, h * 0.36, zs]], 0.0055, m, { seg: 18 });
  disc(g, 0.018, 0.03, m, 0, h * 0.34, zs, 24);
  shadeRing(g, 0, h * 0.42, zs, w * 0.32, w / 2, h * 0.56);
}

// ---------------------------------------------------------------- from the ceiling

export function globePendant(p: Piece) {
  const { g, w, d, floorHeight: H } = p, y = hangs(p), R = Math.min(w, d) / 2, m = skin(() => opal(own('#f6f3ec')));
  add(g, new THREE.SphereGeometry(R, 48, 32), m, 0, y + R, 0);
  if (!isShade(m)) bulb(g, R * 0.3, 0, y + 0.004, 0);
  turned(g, [[0.034, 0], [0.034, 0.03], [0.012, 0.045], [0, 0.045]], brass(), 0, y + 2 * R - 0.008, 0, 28);
  cable(g, 0, y + 2 * R + 0.03, 0, H, paint('#e9e5db'), brass());
}
const isShade = (m: Mat) => ((m as THREE.MeshStandardMaterial).emissiveIntensity ?? 0) > 0 && !(m as THREE.MeshStandardMaterial).emissive?.equals(new THREE.Color(0));
/** Bulging wicker shade with ribs, open below. */
export function wovenPendant(p: Piece) {
  const y = hangs(p); woven(p.g, y, p.h, Math.min(p.w, p.d) / 2, skin(() => wicker()));
  cable(p.g, 0, y + p.h, 0, p.floorHeight, paint('#d8c7a4', 0.9), wf('oak'));
}
export function woven(g: Parent, y: number, h: number, R: number, m: Mat) {
  const at = (t: number): [number, number] => [R * (0.2 + 0.8 * Math.sin(Math.PI * (0.94 - 0.76 * t) * 0.86) ** 0.8), h * t];
  sheet(g, [...Array(16).keys()].map((i) => at(i / 15)), m, 0, y);
  for (const t of [0, 0.2, 0.42, 0.66, 1]) { const [r, yy] = at(t); add(g, new THREE.TorusGeometry(r, 0.005, 6, 48), m, 0, y + yy, 0, Math.PI / 2); }
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; bar(g, [0, 0.25, 0.5, 0.75, 1].map((t) => { const [r, yy] = at(t); return [Math.cos(a) * (r + 0.002), y + yy, Math.sin(a) * (r + 0.002)]; }), 0.0028, m, { seg: 10, round: 5 }); }
  bulb(g, Math.min(0.045, R * 0.24), 0, y + h * 0.5, 0);
}
/** Aluminium bar that shines downwards, on two thin wires. */
export function linearPendant(p: Piece) {
  const { g, w, d, h, floorHeight: H } = p, y = hangs(p), m = skin(() => blackMetal());
  add(g, boxGeo(w, h, d, { r: Math.min(h, d) * 0.3 }), m, 0, y + h / 2, 0);
  board(g, w - 0.02, 0.006, d * 0.62, glow('#ffe2b0', 1.5), 0, y - 0.003, 0, 'x', 0.002);
  for (const s of [-1, 1]) cable(g, s * w * 0.36, y + h, 0, H, metalWire(), m, 0.0012);
}
const metalWire = () => paint('#8f9396', 0.4);
/** Flat opal drum with a slim rim. */
export function ceilingLamp(p: Piece) {
  const { g, w, d, h } = p, y = hangs(p), R = Math.min(w, d) / 2;
  turned(g, [[0, 0], [R * 0.9, 0], [R * 0.955, 0.012], [R * 0.96, h * 0.55], [0, h * 0.55]], glow('#ffe6bd', 0.85), 0, y, 0, 56);
  turned(g, [[0, h * 0.45], [R, h * 0.45], [R, h], [0, h]], skin(() => brass()), 0, y, 0, 56);
}

/** The lit end of a spot. In a group of its own, so it is still a lamp of its own once a piece is joined up. */
function lit(g: Parent, r: number, x: number, y: number, z: number) {
  const k = sub(g, x, y, z); k.userData.keep = true;
  const m = add(k, new THREE.CircleGeometry(r, 24).rotateX(Math.PI / 2), glow('#ffe3b8', 1.7));
  m.userData.lamp = true; m.castShadow = false;
}
/** Short barrel; `tilt` turns it, `lean` in radians. */
export function spot(g: Parent, r: number, len: number, m: Mat, x: number, y: number, z: number, turn = 0, lean = 0) {
  const s = sub(g, x, y, z, turn); s.rotation.set(lean, turn, 0, 'YXZ');
  turned(s, [[r * 0.8, -len + 0.012], [r, -len], [r, -0.006], [r - 0.006, 0], [0, 0]], sides(m), 0, 0, 0, 32);
  lit(s, r * 0.82, 0, -len + 0.012, 0);
}
export function ceilingSpot(p: Piece) {
  const y = hangs(p), m = skin(() => paint(own('#f1f0ec'), 0.45));
  spot(p.g, Math.min(p.w, p.d) / 2, p.h, m, 0, y + p.h, 0);
}
export function spotBar(p: Piece) {
  const y = hangs(p); spotRow(p.g, p.w, p.d, p.h, y, spotsOf(p.w), skin(() => blackMetal()));
}
export function spotRow(g: Parent, w: number, d: number, h: number, y: number, n: number, m: Mat) {
  board(g, w, 0.025, 0.036, m, 0, y + h - 0.025, 0, 'x', 0.004);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w / n) * (i + 0.5);
    rod(g, [x, y + h - 0.025, 0], [x, y + h - 0.05, 0], 0.006, m);
    spot(g, Math.min(0.032, d * 0.32), h - 0.055, m, x, y + h - 0.048, 0, i % 2 ? 0.5 : -0.4, i % 2 ? -0.35 : 0.35);
  }
}
/** Slim profile along the wall that washes it with light. */
export function ledStrip(p: Piece) {
  const y = elevation(p.f), { g, w, d, h } = p;
  board(g, w, h * 0.4, d, skin(() => paint('#e9e8e4', 0.5)), 0, y, 0, 'x', 0.001);
  board(g, w - 0.006, h * 0.6, d * 0.8, glow('#ffdca2', 1.7), 0, y + h * 0.4, 0, 'x', 0.003);
}
/** Three wooden blades under a small motor, with a lamp. */
export function ceilingFan(p: Piece) {
  const { g, w, d, h, floorHeight: H } = p, y = hangs(p), R = Math.min(w, d) / 2, m = skin(() => wf('oak')), body = blackMetal();
  turned(g, [[0, 0.06], [0.085, 0.06], [0.1, 0.075], [0.1, 0.13], [0.07, 0.16], [0.02, 0.17], [0, 0.17]], body, 0, y, 0, 44);
  turned(g, [[0, 0], [0.05, 0.006], [0.08, 0.03], [0.086, 0.06], [0, 0.06]], glow('#ffe6bd', 0.95), 0, y, 0, 44);
  for (let i = 0; i < 3; i++) {
    const b = sub(g, 0, y + 0.105, 0, (i / 3) * Math.PI * 2 + Math.PI / 2);
    add(b, surfaceGeo(16, 10, (u, v) => {
      const a = v * Math.PI * 2, x = 0.09 + u * (R - 0.09), half = (0.05 + 0.03 * Math.sin(u * Math.PI * 0.75)) * Math.min(1, (1 - u) * 14) ** 0.5 * Math.min(1, 0.45 + u * 6), z = Math.cos(a) * half;
      return [x, -z * 0.18 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.5 * 0.005, -z];
    }, [0.2, R]), m);
  }
  if (PLAN.on) return;
  rod(g, [0, y + 0.16, 0], [0, H - 0.02, 0], 0.011, body);
  turned(g, [[0, 0], [0.045, 0], [0.065, 0.045], [0.065, 0.05], [0, 0.05]], body, 0, H - 0.05, 0, 32);
  void h;
}

// ---------------------------------------------------------------- shapes for the products from shops

/** Pleated cloth between two rings: `r` is the radius at height t (0..1). */
export function pleats(g: Parent, y: number, h: number, r: (t: number) => number, color: string, n = 44, depth = 0.05, rows = 1) {
  add(g, surfaceGeo(n * 4, rows, (u, v) => { const a = -u * Math.PI * 2, q = r(v) * (1 + Math.sin(u * n * Math.PI * 2) * depth); return [Math.cos(a) * q, y + h * v, Math.sin(a) * q]; }, [r(0) * 6, h]), shade(color));
}
/** Ring-shaped glass lamp, standing on its edge or flat on the wall. */
export const donut = (g: Parent, R: number, t: number, y: number, z: number, m: Mat) => add(g, new THREE.TorusGeometry(R - t, t, 28, 56), m, 0, y, z);
export { bulb, sheet };
