// Fruit and bread. Their skins share one picture (public/tex/food, made by scripts/make-textures.py), so a whole bowl
// of fruit is a single material.

import * as THREE from 'three';
import { applyPbr } from '../pbr';
import { add, merge, noise, paint, rng, rod, steel, sub, surfaceGeo, tubeGeo, wood, board, type Parent } from './kit';

/** Squares of the picture, in reading order. */
const CELL = { apple: 0, green: 1, orange: 2, lemon: 3, pear: 4, lime: 5, crust: 6, base: 7, crumb: 8, banana: 9 };
type Cell = keyof typeof CELL;

let skinMat: THREE.MeshPhysicalMaterial | undefined;
/** Fruit skin is waxy; the bread's roughness comes from the picture. */
const food = () => (skinMat ??= applyPbr(new THREE.MeshPhysicalMaterial({ color: '#c98a45', roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.45 }), 'food', { repeat: 1 }));

/** Moves a shape's texture coordinates (0..1) to a square of the picture. */
function onto(g: THREE.BufferGeometry, cell: Cell): THREE.BufferGeometry {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute, i = CELL[cell], e = 0.008;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % 4) + e + uv.getX(k) * (1 - 2 * e)) / 4, 1 - (Math.floor(i / 4) + 1 - e - uv.getY(k) * (1 - 2 * e)) / 4);
  return g;
}

/** Turns a surface inside out when the point `i` on it does not look along `way`. */
function outward(g: THREE.BufferGeometry, i: number, way: [number, number, number]) {
  const n = g.getAttribute('normal');
  if (n.getX(i) * way[0] + n.getY(i) * way[1] + n.getZ(i) * way[2] > 0) return g;
  for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k));
  const a = g.index!.array; for (let k = 0; k < a.length; k += 3) { const t = a[k]; a[k] = a[k + 1]; a[k + 1] = t; }
  return g;
}
/** A round fruit: `at` gives the distance from the axis and the height for an angle from the bottom (0) to the stem (π). */
function round(cell: Cell, seed: number, at: (phi: number, around: number) => [number, number], uneven = 0.02) {
  return onto(surfaceGeo(22, 14, (u, v) => {
    const a = u * Math.PI * 2, [r, y] = at(v * Math.PI, a);
    const k = 1 + uneven * noise(Math.cos(a) * 1.3 + seed, y * 28 + seed * 3, Math.sin(a) * 1.3);
    return [Math.sin(a) * r * k, y * k, Math.cos(a) * r * k];
  }), cell);
}
const shapes = new Map<string, THREE.BufferGeometry>();
const shape = (key: string, make: () => THREE.BufferGeometry) => { let g = shapes.get(key); if (!g) shapes.set(key, (g = make())); return g.clone(); };
const bark = () => paint('#5b4227', 0.85);

/** All fruits are placed by their middle; `a` is the radius, `tip` leans them, `turn` spins them. */
export function apple(g: Parent, x: number, y: number, z: number, a = 0.038, green = false, tip = 0, turn = 0, v = 0) {
  const s = sub(g, x, y, z); s.rotation.set(tip, turn, 0, 'YXZ'); s.scale.setScalar(a);
  add(s, shape(`apple${green}${v % 3}`, () => round(green ? 'green' : 'apple', v * 7 + (green ? 3 : 0), (p, around) => {
    const up = -Math.cos(p), r = Math.sin(p) ** 0.88 * (1 + 0.075 * up);
    let h = up * 0.86;
    if (up > 0) h -= 0.4 * Math.exp(-((r / 0.36) ** 2)); else h += 0.24 * Math.exp(-((r / 0.33) ** 2)) + 0.05 * Math.cos(around * 5) * Math.exp(-(((r - 0.42) / 0.25) ** 2));
    return [r, h];
  }, 0.05)), food());
  add(s, shape('stem', () => tubeGeo([[0, 0.42, 0], [0.02, 0.66, 0.01], [0.1, 0.9, 0.05], [0.17, 1.0, 0.09]], (t) => 0.034 + 0.022 * Math.abs(t - 0.35) * 2, { seg: 8, round: 6 })), bark());
  add(s, shape('calyx', () => { const c = new THREE.ConeGeometry(0.1, 0.12, 5); c.rotateX(Math.PI); c.translate(0, -0.61, 0); return c; }), bark());
}
export function orange(g: Parent, x: number, y: number, z: number, a = 0.038, tip = 0, turn = 0, v = 0) {
  const s = sub(g, x, y, z); s.rotation.set(tip, turn, 0, 'YXZ'); s.scale.setScalar(a);
  add(s, shape(`orange${v % 3}`, () => round('orange', v * 5 + 1, (p) => { const up = -Math.cos(p), r = Math.sin(p); return [r, up * 0.95 - (up > 0 ? 0.06 : -0.05) * Math.exp(-((r / 0.2) ** 2))]; }, 0.03)), food());
  add(s, shape('button', () => { const c = new THREE.CylinderGeometry(0.075, 0.1, 0.05, 6); c.translate(0, 0.9, 0); return c; }), paint('#6f7138', 0.8));
}
export function lemon(g: Parent, x: number, y: number, z: number, a = 0.03, tip = 1.4, turn = 0, v = 0, lime = false) {
  const s = sub(g, x, y, z); s.rotation.set(tip, turn, 0, 'YXZ'); s.scale.setScalar(a);
  const long = lime ? 1.12 : 1.32;
  add(s, shape(`lemon${lime}${v % 2}`, () => round(lime ? 'lime' : 'lemon', v * 9 + 2, (p) => {
    const up = -Math.cos(p), r = Math.sin(p) ** 1.12, tipped = Math.exp(-((r / 0.24) ** 2));
    return [r * (1 - 0.12 * tipped), up * long + Math.sign(up) * tipped * (up > 0 ? 0.16 : 0.1)];
  }, 0.06)), food());
}
export function pear(g: Parent, x: number, y: number, z: number, a = 0.036, tip = 0, turn = 0, v = 0) {
  const s = sub(g, x, y, z); s.rotation.set(tip, turn, 0, 'YXZ'); s.scale.setScalar(a);
  add(s, shape(`pear${v % 2}`, () => round('pear', v * 6 + 4, (p) => {
    const up = -Math.cos(p), t = Math.max(0, Math.min(1, (up + 0.25) / 1.15)), neck = t * t * (3 - 2 * t);
    const r = Math.sin(p) ** 0.92 * (1 - 0.5 * neck);
    return [r, (up > 0 ? up * 1.62 : up * 0.9) - (up > 0 ? 0.1 * Math.exp(-((r / 0.14) ** 2)) : -0.16 * Math.exp(-((r / 0.28) ** 2)))];
  }, 0.07)), food());
  add(s, shape('pearStem', () => tubeGeo([[0, 1.42, 0], [0.03, 1.7, 0], [0.14, 1.98, 0.05]], (t) => 0.04 + 0.03 * t * t, { seg: 7, round: 6 })), bark());
}
/** A hand of bananas lying on their backs, `n` of them; the middle of the bunch at (x, z), its underside at y. */
export function bananas(g: Parent, x: number, y: number, z: number, n = 4, turn = 0, k = 1) {
  const s = sub(g, x, y, z, turn); s.scale.setScalar(k);
  for (let i = 0; i < n; i++) {
    const b = sub(s, 0.09, 0.018, 0); b.rotation.set(0, (i - (n - 1) / 2) * 0.2, 0);
    add(b, shape(`banana${i % 2}`, () => {
      const L = 0.175 + (i % 2) * 0.012, arc = 1.25, R = L / arc;
      return onto(outward(surfaceGeo(10, 16, (u, v) => {
        // along an arc in the x/y plane; five blunt edges, thin at the neck and pinched at the end
        const t = v, a = (t - 0.5) * arc, q = -u * Math.PI * 2;
        const thick = 0.0168 * Math.min(1, 0.3 + 5 * Math.max(0, t - 0.02)) ** 0.6 * (t > 0.8 ? 1 - 0.68 * ((t - 0.8) / 0.2) ** 0.8 : 1);
        const e = thick * (1 + 0.07 * Math.cos(q * 5)), rr = R - Math.cos(q) * e;
        return [Math.sin(a) * rr, R - Math.cos(a) * rr - 0.002, Math.sin(q) * e];
      }), 11 * 8, [0, 1, 0]), 'banana');
    }), food(), -0.082);
  }
  add(s, shape('hand', () => { const c = new THREE.SphereGeometry(0.016, 12, 8); c.scale(0.8, 0.9, 1.5); return c; }), paint('#6b4a22', 0.8), 0.09, 0.05, 0);
}

// ---------------------------------------------------------------- bread

const LOAF = { l: 0.235, w: 0.125, h: 0.092 };
/** Height of the loaf's top over the board at (X, Z) in -1..1, with its torn cut (the same line as in the picture). */
function crust(X: number, Z: number): number {
  const R = Math.min(1, Math.hypot(X, Z)), dome = (1 - R ** 2.3) ** 0.56;
  const off = (Z - (0.16 * Math.cos(X * 1.5) - 0.06)) / 0.2, inn = Math.max(0, Math.min(1, (0.8 - Math.abs(X)) * 6));
  const gap = Math.exp(-((off / 0.75) ** 4)) * inn, lip = Math.exp(-(((off + 0.95) / 0.22) ** 2)) * inn;
  return LOAF.h * (0.3 + 0.7 * dome) + 0.0035 * noise(X * 4, Z * 3) - gap * 0.004 + lip * 0.0055;
}
/** Outline of the loaf cut across at X: [z, y] from the front foot over the top to the back foot. */
function across(X: number, n: number): [number, number][] {
  const half = Math.sqrt(1 - X * X), out: [number, number][] = [[-half * 0.86, 0.001], [-half * 0.96, LOAF.h * 0.1], [-half, LOAF.h * 0.22]];
  for (let i = 0; i <= n; i++) { const Z = -Math.cos((i / n) * Math.PI) * half * 0.998; out.push([Z, crust(X, Z)]); }
  out.push([half, LOAF.h * 0.22], [half * 0.96, LOAF.h * 0.1], [half * 0.86, 0.001]);
  out.push(out[0]);
  return out.map(([z, y]) => [(z * LOAF.w) / 2, y]);
}
/** The crumb where a loaf is cut at X, facing +x (`side` 1) or -x. */
function cutFace(X: number, x: number, side: number, k = 1): THREE.BufferGeometry {
  const line = across(X, 22), my = LOAF.h * 0.42, half = Math.max(...line.map((p) => p[0]));
  const g = surfaceGeo(line.length - 1, 5, (u, v) => { const [z, y] = line[Math.round((side > 0 ? 1 - u : u) * (line.length - 1))]; return [x, my + (y - my) * v * k, z * v * k]; });
  const p = g.getAttribute('position'), uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    // the rim of the picture is the crust: each point keeps its share of the way out to it
    const v = Math.floor(i / line.length) / 5, a = Math.atan2(p.getY(i) - my, p.getZ(i) / (half / (LOAF.h * 0.5)));
    uv.setXY(i, 0.5 + Math.cos(a) * v * 0.476, 0.5 + Math.sin(a) * v * 0.476);
  }
  outward(g, line.length * 5 + 11, [side, 0, 0]);
  const n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, side, 0, 0);
  return onto(g, 'crumb');
}
/** A sourdough loaf lying along x, its middle at (x, z) and its underside at y; cut off at `cut` (-1..1) of its length. */
export function loaf(g: Parent, x: number, y: number, z: number, turn = 0, cut = 1) {
  const s = sub(g, x, y, z, turn);
  add(s, shape(`loaf${cut}`, () => {
    const at = (X: number) => (Math.min(X, cut) * LOAF.l) / 2;
    const top = surfaceGeo(44, 20, (u, v) => { const a = -u * Math.PI * 2, r = v ** 0.8, X = Math.cos(a) * r, Z = Math.sin(a) * r, Xc = Math.min(X, cut); return [at(X), crust(Xc, Z), (Z * LOAF.w) / 2]; });
    // seen from above, like the picture
    const p = top.getAttribute('position'), uv = top.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / LOAF.l, 0.5 - p.getZ(i) / LOAF.w);
    const foot = surfaceGeo(44, 5, (u, v) => {
      const a = -u * Math.PI * 2, r = [0.0, 0.86, 0.94, 0.99, 1, 1][Math.round(v * 5)], h = [0, 0, 0.05, 0.14, 0.22, 0.3][Math.round(v * 5)];
      return [at(Math.cos(a) * r), h * LOAF.h, (Math.sin(a) * r * LOAF.w) / 2];
    });
    const parts = [onto(outward(top, 45 * 4, [0, 1, 0]), 'crust'), onto(outward(foot, 45 * 4 + 22, [-1, 0, 0]), 'base')];
    if (cut < 1) parts.push(cutFace(cut, (cut * LOAF.l) / 2 + 0.0004, 1));
    return merge(parts);
  }), food());
  return s;
}
/** A slice of the loaf standing across x like the loaf it came from; lay it down by turning it about z. */
export function slice(g: Parent, x: number, y: number, z: number, X = 0.3, thick = 0.013) {
  const s = sub(g, x, y, z);
  add(s, shape(`slice${X}${thick}`, () => {
    const line = across(X, 22), rim = surfaceGeo(line.length - 1, 1, (u, v) => { const [zz, yy] = line[Math.round((1 - u) * (line.length - 1))]; return [(0.5 - v) * -thick, yy, zz]; });
    return merge([onto(outward(rim, 14, [0, 1, 0]), 'base'), cutFace(X, thick / 2, 1), cutFace(X, -thick / 2, -1)]);
  }), food());
  return s;
}
/** Bread knife with a wooden handle, flat on something at height y, its point towards +x. */
export function breadKnife(g: Parent, x: number, y: number, z: number, turn = 0) {
  const s = sub(g, x, y, z, turn), blade = new THREE.Shape();
  blade.moveTo(0, -0.012); blade.lineTo(0, 0.012); blade.lineTo(0.17, 0.012); blade.quadraticCurveTo(0.2, 0.01, 0.206, -0.004);
  for (let i = 0; i < 16; i++) { const q = 0.2 - i * 0.0125; blade.quadraticCurveTo(q - 0.004, -0.0095, q - 0.0125, -0.012); }
  const b = new THREE.ExtrudeGeometry(blade, { depth: 0.0016, bevelEnabled: false }); b.rotateX(-Math.PI / 2);
  add(s, b, steel('#d5d8da'), 0, 0.004, 0);
  board(s, 0.115, 0.016, 0.024, wood('walnut'), -0.056, 0, 0, 'x', 0.006);
  for (const k of [-0.03, -0.08]) rod(s, [k, 0.002, 0], [k, 0.0165, 0], 0.0028, steel());
}

// ---------------------------------------------------------------- together

/** Fruit heaped in a bowl: five below, the rest resting in between; (x, y, z) is the middle of the lower ones. */
export function fruitHeap(g: Parent, x: number, y: number, z: number, r = 0.09) {
  const a = r * 0.325, q = rng(Math.round(r * 1000)), R = a * 1.68, y0 = y + a * 0.28;
  const put = (kind: number, px: number, py: number, pz: number, i: number) => {
    const tip = (q() - 0.5) * 1.5, turn = q() * 6.28;
    if (kind === 0) apple(g, px, py, pz, a, false, tip * 0.7, turn, i);
    else if (kind === 1) orange(g, px, py, pz, a * 0.98, tip, turn, i);
    else if (kind === 2) lemon(g, px, py - a * 0.12, pz, a * 0.8, 1.45, turn, i);
    else if (kind === 3) apple(g, px, py, pz, a * 0.96, true, tip * 0.7, turn, i);
    else pear(g, px, py + a * 0.1, pz, a * 0.88, 1.15, turn, i);
  };
  [0, 1, 3, 0, 1].forEach((k, i) => { const b = (i / 5) * Math.PI * 2 + 0.3; put(k, x + Math.cos(b) * R, y0, z + Math.sin(b) * R, i); });
  [2, 0, 4].forEach((k, i) => { const b = (i / 3) * Math.PI * 2 + 0.95; put(k, x + Math.cos(b) * a * 1.12, y0 + a * 1.42, z + Math.sin(b) * a * 1.12, i + 1); });
}

/** A cut loaf with its slices and the knife on a board; the board's middle at (x, z), its underside at y. */
export function breadBoard(g: Parent, x: number, y: number, z: number, turn = 0) {
  const s = sub(g, x, y, z, turn);
  // a round-cornered board with a handle to hang it by
  const o = new THREE.Shape(), w = 0.19, d = 0.115, r = 0.035;
  o.moveTo(-w + r, -d); o.lineTo(w - r, -d); o.quadraticCurveTo(w, -d, w, -d + r); o.lineTo(w, -0.045); o.quadraticCurveTo(w + 0.004, -0.02, w + 0.03, -0.02);
  o.lineTo(w + 0.075, -0.02); o.absarc(w + 0.075, 0, 0.02, -Math.PI / 2, Math.PI / 2, false); o.lineTo(w + 0.03, 0.02); o.quadraticCurveTo(w + 0.004, 0.02, w, 0.045);
  o.lineTo(w, d - r); o.quadraticCurveTo(w, d, w - r, d); o.lineTo(-w + r, d); o.quadraticCurveTo(-w, d, -w, d - r); o.lineTo(-w, -d + r); o.quadraticCurveTo(-w, -d, -w + r, -d);
  const hole = new THREE.Path(); hole.absarc(w + 0.073, 0, 0.008, 0, Math.PI * 2, true); o.holes.push(hole);
  add(s, slabWithHole(o), wood('oak'));
  loaf(s, -0.055, 0.02, -0.03, 0.12, 0.36);
  for (const [px, pz, t, k] of [[0.075, 0.035, 0.5, 0], [0.098, 0.018, 0.25, 1]] as const) {
    const c = slice(s, 0, 0, 0, 0.4 + k * 0.08); c.rotation.set(0, -t, Math.PI / 2 - k * 0.17, 'YXZ'); c.position.set(px + 0.02, 0.0275 + k * 0.012, pz);
  }
  breadKnife(s, 0.03, 0.02, 0.088, -0.06);
  const q = rng(4);
  for (let i = 0; i < 16; i++) { const c = add(s, new THREE.TetrahedronGeometry(0.0012 + q() * 0.0018), paint('#c08a4c', 0.95), 0.02 + q() * 0.14, 0.0212, -0.06 + q() * 0.13); c.rotation.set(q() * 6, q() * 6, 0); }
}
function slabWithHole(o: THREE.Shape) {
  const g = new THREE.ExtrudeGeometry(o, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, 0.004); g.rotateX(-Math.PI / 2);
  const p = g.getAttribute('position'), uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) + p.getY(i), p.getX(i));
  return g;
}
