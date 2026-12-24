// Small things that make a room look lived in: books, vases, plants, lamps, throws, clothes.

import * as THREE from 'three';
import { skin,
  own,  accentOr, add, ball, bar, blackMetal, board, boxGeo, brass, ceramic, clay, disc, drapeGeo, fabric, glow, leafGeo, leafMat, loft, metal, paint,
  matKey, picture, pillowGeo, plastic, rng, rod, shade, sub, surfaceGeo, tint, turned, type Mat, type Parent,
} from './kit';
import { thing } from './styling';

export { STYLING } from './styling';

const SPINES = ['#b8483a', '#2f4a62', '#d9b25c', '#e9e2d2', '#4d6b52', '#7a5566', '#d98d5f', '#23262b', '#c9c0ae', '#87a0ad', '#f3efe6', '#a33d35', '#54606b', '#e3d4b8'];

/** One book standing with its spine to +z, underside at y. */
export function book(g: Parent, t: number, h: number, d: number, i: number, x: number, y: number, z: number, lean = 0) {
  const b = sub(g, x, y, z); b.rotation.z = lean;
  const m = paint(SPINES[i % SPINES.length], 0.62);
  board(b, t * 0.8, h - 0.006, d - 0.006, paint('#efe7d6', 0.95), 0, 0.003, -0.002, 'y', 0.001);
  for (const s of [-1, 1]) board(b, 0.0022, h, d, m, s * (t / 2 - 0.0011), 0, 0, 'y', 0.0008);
  add(b, boxGeo(t, h, 0.004, { r: 0.0018 }), m, 0, h / 2, d / 2 - 0.002);
  if (t > 0.018) board(b, t * 0.55, h * 0.2, 0.0008, paint(i % 3 ? '#e8dcc0' : '#3a332c', 0.7), 0, h * 0.62, d / 2 + 0.0002, 'y', 0.0003);
}
/** A row of books along x from x0 to x1, with a gap or a leaning one here and there. */
export function books(g: Parent, x0: number, x1: number, y: number, z: number, maxH: number, d: number, seed: number) {
  if (!thing(g, 'books', (x0 + x1) / 2, y, z, x1 - x0, maxH, d, seed)) return;
  const r = rng(seed);
  let x = x0, i = Math.floor(r() * 14);
  while (x < x1 - 0.03) {
    const t = 0.013 + r() * r() * 0.034, h = Math.min(maxH, 0.17 + r() * 0.1), bd = Math.min(d, 0.13 + r() * 0.07);
    if (x + t > x1) break;
    const lean = r() < 0.07 && x + t + 0.05 < x1 ? -0.16 : 0;
    book(g, t, h, bd, i, x + t / 2 + (lean ? 0.022 : 0), y, z + d / 2 - bd / 2 - 0.004 - r() * 0.012, lean);
    x += t + 0.0008 + (lean ? 0.045 : 0); i += 1 + Math.floor(r() * 3);
  }
}
const stackHeight = (n: number, seed: number) => { const r = rng(seed); let h = 0; for (let i = 0; i < n; i++) { h += 0.014 + r() * 0.018; r(); r(); } return h; };
/** Books lying flat, one on the other. Returns the height of the top one. */
export function stack(g: Parent, x: number, y: number, z: number, n = 3, seed = 1, w = 0.24, d = 0.17) {
  if (!thing(g, 'stack', x, y, z, n, seed, w, d)) return y + stackHeight(n, seed);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const t = 0.014 + r() * 0.018, k = 1 - i * 0.08, b = sub(g, x, y, z, (r() - 0.5) * 0.4);
    const m = paint(SPINES[Math.floor(r() * 14)], 0.6);
    board(b, w * k - 0.006, t * 0.76, d * k - 0.006, paint('#efe7d6', 0.95), 0.002, t * 0.12, 0, 'x', 0.001);
    for (const yy of [0, t - 0.0025]) board(b, w * k, 0.0025, d * k, m, 0, yy, 0, 'x', 0.001);
    board(b, 0.004, t, d * k, m, -w * k / 2 + 0.002, 0, 0, 'x', 0.0015);
    y += t;
  }
  return y;
}

export const vase = (g: Parent, x: number, y: number, z: number, h: number, m: Mat = ceramic(), k = 1) => thing(g, 'vase', x, y, z, h, matKey(m), k) && turned(g, [
  [0, 0], [0.032 * k, 0], [0.05 * k, h * 0.12], [0.062 * k, h * 0.36], [0.05 * k, h * 0.62], [0.024 * k, h * 0.84], [0.022 * k, h * 0.93], [0.031 * k, h], [0.027 * k, h], [0.018 * k, h * 0.92], [0.018 * k, h * 0.7], [0, h * 0.68],
], m, x, y, z, 36);

/** Bare or leafy twigs out of a vase. */
export function twigs(g: Parent, x: number, y: number, z: number, h: number, seed = 5, leafy = true) {
  if (!thing(g, 'twigs', x, y, z, h, seed, leafy ? 1 : 0)) return;
  const r = rng(seed);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + r(), s = h * (0.16 + r() * 0.24), hh = h * (0.7 + r() * 0.3);
    const p = (t: number): number[] => [x + Math.cos(a) * s * t * t, y + hh * t, z + Math.sin(a) * s * t * t];
    bar(g, [p(0), p(0.35), p(0.7), p(1)], (t) => 0.0024 - t * 0.0014, paint('#6b5136', 0.9), { seg: 8, round: 5 });
    if (!leafy) continue;
    for (let k = 0; k < 9; k++) {
      const t = 0.35 + (k / 9) * 0.65, q = p(t), b = a + (k % 2 ? 1.2 : -1.2) + r() * 0.6;
      const l = add(g, leafGeo(0.045 + r() * 0.02, 0.026, 0.5), leafMat(2), q[0], q[1], q[2]);
      l.rotation.set(0.9 + r() * 0.4, b, 0, 'YXZ');
    }
  }
}

export function bowl(g: Parent, r: number, h: number, m: Mat, x: number, y: number, z: number) {
  if (!thing(g, 'bowl', x, y, z, r, h, matKey(m))) return;
  turned(g, [[0, 0.003], [r * 0.42, 0], [r * 0.46, h * 0.06], [r * 0.8, h * 0.45], [r, h], [r - 0.006, h], [r * 0.78, h * 0.5], [r * 0.4, h * 0.14], [0, h * 0.1]], m, x, y, z, 40);
}
export function fruit(g: Parent, x: number, y: number, z: number, r = 0.09) {
  if (!thing(g, 'fruit', x, y, z, r)) return;
  const cols = ['#c9442f', '#e0a32e', '#d8642a', '#7fa83c', '#c9442f', '#e0a32e'];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.26, k = i === 5 ? 0 : 1, f = add(g, new THREE.SphereGeometry(0.036, 18, 12), paint(cols[i], 0.42), x + Math.cos(a) * r * 0.52 * k, y + (k ? 0 : 0.034), z + Math.sin(a) * r * 0.52 * k);
    f.scale.y = 0.92;
    rod(g, [f.position.x, f.position.y + 0.03, f.position.z], [f.position.x + 0.004, f.position.y + 0.042, f.position.z], 0.0012, paint('#4a3a25'));
  }
}
export function mug(g: Parent, x: number, y: number, z: number, col = '#e9e4da', a = 0.6) {
  if (!thing(g, 'mug', x, y, z, col, a)) return;
  turned(g, [[0, 0], [0.034, 0], [0.039, 0.006], [0.04, 0.088], [0.037, 0.088], [0.036, 0.012], [0, 0.01]], ceramic(col), x, y, z, 28);
  disc(g, 0.0355, 0.002, paint('#3b2415', 0.25), x, y + 0.07, z, 24);
  const c = Math.cos(a), s = Math.sin(a);
  bar(g, [[0.038, 0.07], [0.062, 0.066], [0.064, 0.036], [0.038, 0.022]].map(([q, h]) => [x + c * q, y + h, z + s * q]), 0.0045, ceramic(col), { seg: 14, round: 8 });
}
export function candle(g: Parent, x: number, y: number, z: number, h = 0.12) {
  if (!thing(g, 'candle', x, y, z, h)) return;
  turned(g, [[0, 0], [0.042, 0], [0.042, 0.006], [0.012, 0.012], [0.012, 0.03], [0.017, 0.034], [0, 0.034]], brass(), x, y, z, 28);
  disc(g, 0.011, h, paint('#f4eee0', 0.55), x, y + 0.03, z, 16);
  rod(g, [x, y + 0.03 + h, z], [x + 0.001, y + 0.042 + h, z], 0.0008, paint('#222'));
}

/** Cushion standing against a back: `lean` tips it backwards. */
export function pillow(g: Parent, w: number, h: number, t: number, m: Mat, x: number, y: number, z: number, lean = -0.25, turn = 0, seed = 1, piping = false) {
  const p = sub(g, x, y + h / 2, z); p.rotation.set(lean, turn, 0, 'YXZ');
  add(p, pillowGeo(w, h, t, seed, 0.12), m);
  if (piping) {
    const pts: number[][] = [];
    const N = 9, e = (i: number) => (i / N) * 2 - 1;
    const edge = (u: number, v: number) => [u * w / 2 * (1 - 0.07 * (1 - v * v)), v * h / 2 * (1 - 0.07 * (1 - u * u)), 0];
    for (let i = 0; i < N; i++) pts.push(edge(e(i), -1));
    for (let i = 0; i < N; i++) pts.push(edge(1, e(i)));
    for (let i = 0; i < N; i++) pts.push(edge(-e(i), 1));
    for (let i = 0; i < N; i++) pts.push(edge(-1, -e(i)));
    bar(p, pts, 0.0035, m, { closed: true, seg: 72, round: 5 });
  }
  return p;
}

/** Terracotta or glazed pot with soil; returns the height of the soil. */
export function pot(g: Parent, r: number, h: number, m: Mat) {
  turned(g, [[0, 0], [r * 0.7, 0], [r * 0.74, 0.008], [r * 0.97, h * 0.93], [r, h * 0.95], [r, h], [r * 0.93, h], [r * 0.9, h * 0.86], [0, h * 0.86]], m, 0, 0, 0, 44);
  const soil = add(g, surfaceGeo(16, 4, (u, v) => { const a = u * Math.PI * 2, q = r * 0.92 * v; return [Math.cos(a) * q, h * 0.88 + Math.sin(u * 40 + v * 9) * 0.003 * v, Math.sin(a) * q]; }, [1, 1]), paint('#3a2a1d', 1));
  soil.material = paint('#3a2a1d', 1);
  return h * 0.88;
}

/** Fiddle-leaf fig: a few trunks with big, gently folded leaves all the way up. */
export function fig(g: Parent, w: number, h: number, seed = 7) {
  const R = Math.min(w, 0.62) / 2, r = rng(seed);
  const ph = Math.min(0.34, h * 0.28), pr = Math.min(0.19, R * 0.72), y0 = pot(g, pr, ph, skin(() => clay(own('#c9b9a2'))));
  const n = 3, top = h - y0;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.5, hh = top * (k ? 0.66 + r() * 0.16 : 0.9), s = R * (k ? 0.42 : 0.1);
    const p = (t: number) => new THREE.Vector3(Math.cos(a) * (0.02 + s * t), y0 + hh * t, Math.sin(a) * (0.02 + s * t));
    bar(g, [0, 0.33, 0.66, 1].map((t) => p(t).toArray()), (t) => 0.011 - t * 0.006, paint('#76604a', 0.95), { seg: 10, round: 7 });
    const m = Math.round(9 + hh * 11);
    for (let i = 0; i < m; i++) {
      const t = 0.24 + (i / (m - 1)) * 0.76, q = p(t), dir = i * 2.4 + k * 1.3 + r() * 0.5;
      const len = (0.17 + r() * 0.07) * (1 - 0.25 * Math.max(0, t - 0.7) / 0.3) * Math.min(1.1, R / 0.24);
      const up = 0.95 - t * 0.55 + (r() - 0.5) * 0.35;
      const leaf = add(g, leafGeo(len, len * 0.66, 0.75 + r() * 0.5, 0.22, 0.006), leafMat(r() < 0.72 ? 0 : 1), q.x, q.y, q.z);
      leaf.rotation.set(up, dir, (r() - 0.5) * 0.4, 'YXZ');
    }
  }
}
/** Small trailing or bushy plant in a pot of radius r. */
export function shelfPlant(g: Parent, x: number, y: number, z: number, r = 0.055, seed = 3, col = '#e6dfd2') {
  if (!thing(g, 'potted', x, y, z, r, seed, col)) return;
  const c = sub(g, x, y, z), q = rng(seed), y0 = pot(c, r, r * 1.7, clay(col));
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, len = r * (1.5 + q() * 1.1), up = 0.35 + (i / 26) * 1.1;
    const l = add(c, leafGeo(len, len * 0.42, 1 + q(), 0.2), leafMat(i % 3 === 0 ? 1 : 2), Math.cos(a) * r * 0.2, y0, Math.sin(a) * r * 0.2);
    l.rotation.set(up, a, 0, 'YXZ');
  }
}

/** Table lamp: turned base and a linen shade with its bulb. */
export function tableLamp(g: Parent, x: number, y: number, z: number, h = 0.4, base: Mat = ceramic('#d9d2c4')) {
  if (!thing(g, 'lamp', x, y, z, h, matKey(base))) return;
  const bh = h * 0.55, R = h * 0.3;
  turned(g, [[0, 0], [0.055, 0], [0.06, 0.008], [0.066, bh * 0.32], [0.045, bh * 0.72], [0.014, bh * 0.92], [0.01, bh], [0, bh]], base, x, y, z, 36);
  rod(g, [x, y + bh, z], [x, y + h * 0.72, z], 0.005, brass());
  shadeRing(g, x, y + h * 0.52, z, R * 0.78, R, h * 0.44);
}
/** Open drum shade with rims and a glowing bulb inside. */
export function shadeRing(g: Parent, x: number, y: number, z: number, rt: number, rb: number, h: number, color = '#f1e7d5') {
  add(g, new THREE.CylinderGeometry(rt, rb, h, 48, 1, true), shade(color), x, y + h / 2, z);
  for (const [r, yy] of [[rt, h], [rb, 0]]) add(g, new THREE.TorusGeometry(r, 0.0022, 5, 48), paint('#d8cbb3', 0.8), x, y + yy, z, Math.PI / 2);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; rod(g, [x, y + h * 0.8, z], [x + Math.cos(a) * rt, y + h, z + Math.sin(a) * rt], 0.0015, brass()); }
  ball(g, Math.min(0.032, rt * 0.4), glow('#ffe0a8', 1.5), x, y + h * 0.55, z);
}

/** A framed print, flat against the wall (front to +z). */
export function print(g: Parent, w: number, h: number, x: number, y: number, z: number, frame: Mat, which = 0) {
  const t = 0.018;
  for (const s of [-1, 1]) { board(g, t, h, 0.024, frame, x + s * (w / 2 - t / 2), y, z, 'y', 0.002); board(g, w - 2 * t, t, 0.024, frame, x, y + (s > 0 ? h - t : 0), z, 'x', 0.002); }
  board(g, w - 0.02, h - 0.02, 0.006, paint('#f6f3ec', 0.95), x, y + 0.01, z - 0.004);
  add(g, new THREE.PlaneGeometry(w - 0.12, h - 0.12), art(which), x, y + h / 2, z);
}
const art = (k: number) => picture('art' + k, 384, 384, (c) => {
  c.fillStyle = '#efe6d6'; c.fillRect(0, 0, 384, 384);
  if (k === 0) {
    const hill = (y: number, a: number, col: string) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 384); for (let x = 0; x <= 384; x += 6) c.lineTo(x, y + Math.sin(x / 60 + a) * 24 + Math.sin(x / 21 + a * 2) * 6); c.lineTo(384, 384); c.fill(); };
    c.fillStyle = '#d9824f'; c.beginPath(); c.arc(250, 110, 44, 0, 7); c.fill();
    hill(190, 1, '#c9b49a'); hill(238, 3, '#96907a'); hill(286, 5, '#5f6b58'); hill(330, 2, '#33443f');
  } else {
    for (const [x, y, r, col] of [[150, 150, 96, '#2f4a56'], [238, 214, 84, '#c96f45'], [128, 268, 58, '#d9b36a']] as const) { c.globalAlpha = 0.9; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r, r * 0.8, 0.5, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.strokeStyle = '#22292b'; c.lineWidth = 3; c.beginPath(); c.moveTo(70, 330); c.bezierCurveTo(150, 60, 230, 380, 320, 70); c.stroke();
  }
});

/** A loosely folded blanket or towel, `n` layers. */
export function folded(g: Parent, w: number, d: number, h: number, m: Mat, x: number, y: number, z: number, n = 3) {
  for (let i = 0; i < n; i++) add(g, boxGeo(w - i * 0.004, h / n, d - (i % 2) * 0.008, { r: h / n / 2.1, wrinkle: 0.0025, scale: 9, puff: [0.002, 0.003, 0.004], step: 0.05, seed: i + 3 }), m, x + (i % 2 ? 0.003 : -0.002), y + h / n * (i + 0.5), z);
}
/** A throw laid over something of w × d at height y, with tassels on the hanging ends. */
export function throwOver(g: Parent, w: number, d: number, y: number, x: number, z: number, m: Mat, drop: { l?: number; r?: number; f?: number; b?: number }, seed = 4) {
  add(g, drapeGeo(w, d, drop, { fold: 0.008, r: 0.045, wrinkle: 0.003, seed, lift: 0.006, step: 0.04 }), m, x, y, z);
}

/** A shirt, dress or coat on a hanger; faces along x, hook at the origin's height y. */
export function garment(g: Parent, x: number, y: number, z: number, len: number, col: string, wide = 0.42, thick = 0.045, seed = 1, weave: 'cotton' | 'linen' | 'wool' = 'cotton', turn = 0) {
  const c = sub(g, x, y, z, turn);
  bar(c, [[0, -0.05, 0], [0, -0.01, 0], [0, 0.012, 0.012], [0, 0.004, 0.026]], 0.0016, metal(), { seg: 12, round: 5 });
  bar(c, [[0, -0.12, -wide / 2 + 0.03], [0, -0.055, -0.03], [0, -0.05, 0], [0, -0.055, 0.03], [0, -0.12, wide / 2 - 0.03]], 0.006, paint('#a8794a', 0.6), { seg: 16, round: 6 });
  // the cloth: narrow at the neck, sloping shoulders, folds towards the hem
  const N = 26, M = 12;
  const at = (a: number, v: number): [number, number, number] => {
    const sh = Math.min(1, 0.22 + Math.sqrt(Math.min(1, v * 6)) * 0.78), half = (wide / 2) * sh * (1 - 0.06 * v);
    const t = (thick / 2) * (0.35 + Math.min(1, v * 4) * 0.65);
    const cx = Math.cos(a), sz = Math.sin(a);
    const f = 1 + Math.sin(a * 9 + seed + v * 2) * 0.28 * v;
    return [cx * t * f, -0.055 - 0.07 * Math.min(1, v * 6) * Math.abs(sz) - v * len, Math.sign(sz) * Math.abs(sz) ** 0.8 * half];
  };
  add(c, surfaceGeo(N, M, (u, v) => at(-u * Math.PI * 2, v), [wide * 2, len]), fabric(col, weave));
}
export const WARDROBE_COLORS = ['#f1ede4', '#2f3e52', '#8a9a86', '#c7a27c', '#3b3b3e', '#b0563f', '#d9d2c5', '#5c7288', '#e7d9c0', '#7a5a52', '#4a5a48', '#cfd5d8'];
/** Clothes along a rail from x0 to x1. */
export function clothesRail(g: Parent, x0: number, x1: number, y: number, z: number, len: number, seed: number, wide = 0.42) {
  rod(g, [x0, y, z], [x1, y, z], 0.0125, metal('#b9bdc1', 0.25));
  const r = rng(seed);
  for (let x = x0 + 0.05, i = Math.floor(r() * 9); x < x1 - 0.04; x += 0.05 + r() * 0.045, i++) {
    const coat = r() < 0.3;
    garment(g, x, y + 0.008, z, len * (0.62 + r() * 0.38), WARDROBE_COLORS[(i * 5 + seed) % WARDROBE_COLORS.length], wide, coat ? 0.07 : 0.045, i, coat ? 'wool' : 'cotton', (r() - 0.5) * 0.12);
  }
}

/** One shoe, toe to +z. */
export function shoe(g: Parent, x: number, y: number, z: number, col: string, side = 1, ry = 0, k = 1) {
  const s = sub(g, x, y, z, ry); s.scale.setScalar(k);
  const up = col === '#6b452c' ? paint(col, 0.4) : fabric(col, 'cotton'), soleM = paint(col === '#f0eee8' ? '#e9e6df' : '#efece4', 0.7);
  loft(s, [{ y: 0, w: 0.082, d: 0.27 }, { y: 0.004, w: 0.09, d: 0.28 }, { y: 0.022, w: 0.092, d: 0.284 }, { y: 0.026, w: 0.086, d: 0.276 }], soleM, side * 0.003, 0, 0, { n: 2.5, seg: 32 });
  loft(s, [{ y: 0.024, w: 0.086, d: 0.272 }, { y: 0.045, w: 0.086, d: 0.262, z: -0.004 }, { y: 0.064, w: 0.078, d: 0.2, z: -0.034 }, { y: 0.082, w: 0.07, d: 0.142, z: -0.062 }, { y: 0.1, w: 0.068, d: 0.112, z: -0.076 }, { y: 0.099, w: 0.056, d: 0.1, z: -0.076 }, { y: 0.05, w: 0.05, d: 0.092, z: -0.074 }], up, 0, 0, 0, { n: 2.3, seg: 32 });
  for (let i = 0; i < 4; i++) rod(s, [-0.022, 0.066 + i * 0.008, 0.012 - i * 0.018], [0.022, 0.066 + i * 0.008, 0.012 - i * 0.018], 0.0022, paint('#f4f2ec', 0.8));
}

/** Flat-screen on a foot or bare; bottom at y, facing +z. */
export function screen(g: Parent, w: number, h: number, x: number, y: number, z: number, which: 'tv' | 'desk') {
  add(g, boxGeo(w, h, 0.022, { r: 0.004 }), plastic('#141517'), x, y + h / 2, z);
  board(g, w * 0.55, h * 0.45, 0.03, plastic('#1b1c1f'), x, y + h * 0.12, z - 0.022, 'x', 0.01);
  const m = which === 'desk' ? picture('desk', 512, 300, (c) => {
    const gr = c.createLinearGradient(0, 0, 512, 300); gr.addColorStop(0, '#27415c'); gr.addColorStop(0.55, '#5c7f8f'); gr.addColorStop(1, '#d9a884');
    c.fillStyle = gr; c.fillRect(0, 0, 512, 300);
    c.fillStyle = '#f7f7f5'; c.fillRect(70, 40, 250, 205); c.fillStyle = '#dcdfe3'; c.fillRect(70, 40, 250, 16);
    c.fillStyle = '#b9bfc6'; for (let i = 0; i < 9; i++) c.fillRect(88, 74 + i * 17, 120 + ((i * 53) % 90), 5);
    c.fillStyle = '#20242a'; c.fillRect(290, 90, 160, 150); c.fillStyle = '#7fc8a9'; for (let i = 0; i < 8; i++) c.fillRect(302 + (i % 3) * 8, 106 + i * 15, 40 + ((i * 37) % 80), 4);
  }, { emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.15 }) : picture('tv', 64, 36, (c) => { const gr = c.createLinearGradient(0, 0, 64, 36); gr.addColorStop(0, '#0d0e11'); gr.addColorStop(0.5, '#17191d'); gr.addColorStop(1, '#090a0c'); c.fillStyle = gr; c.fillRect(0, 0, 64, 36); }, { roughness: 0.08, metalness: 0.2 });
  add(g, new THREE.PlaneGeometry(w - 0.012, h - 0.014), m, x, y + h / 2 + 0.002, z + 0.0116);
}

/** Bar handle on a front, along x or y. */
export function handle(g: Parent, len: number, x: number, y: number, z: number, axis: 'x' | 'y', m: Mat = blackMetal()) {
  const h = len / 2, o = 0.026;
  const P = (s: number, k: number): number[] => (axis === 'x' ? [x + s, y, z + k] : [x, y + s, z + k]);
  rod(g, P(-h, o), P(h, o), 0.005, m);
  for (const s of [-h * 0.8, h * 0.8]) rod(g, P(s, 0), P(s, o), 0.0042, m);
}
export const knob = (g: Parent, x: number, y: number, z: number, m: Mat = brass(), r = 0.014) => add(g, new THREE.LatheGeometry([[0, 0], [r * 0.45, 0], [r * 0.4, r * 0.7], [r, r * 1.2], [r * 0.9, r * 1.7], [0, r * 1.9]].map(([a, b]) => new THREE.Vector2(a, b)), 20), m, x, y, z, Math.PI / 2);

export const throwColor = (col: string) => accentOr(tint(col, 0.5));
