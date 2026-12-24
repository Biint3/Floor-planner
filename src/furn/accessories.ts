// Small things that stand on tables and shelves, and plants, baskets and vases for the floor.

import * as THREE from 'three';
import { elevation, type Piece } from './piece';
import { add, ball, bar, board, brass, disc, fabric, leafGeo, leafMat, loft, own, paint, rng, rod, roundRect, skin, slab, slabGeo, smoothed, sub, surfaceGeo, turned, wf, wicker, wood, stoneware, type Mat, type Parent } from './kit';
import { books, bowl, candle, fruit, mug, pillow, pot, shelfPlant, stack, twigs } from './decor';

/** Group at the height the piece stands at. */
const at = (p: Piece) => sub(p.g, 0, elevation(p.f), 0);

// ---------------------------------------------------------------- vases, bowls and candles

/** Two soft bulges and a short neck. */
export function bulgeVase(g: Parent, R: number, h: number, m: Mat, x = 0, y = 0, z = 0) {
  // the belly, the shoulder and the lip are blended, so the light runs over it without a break
  const hump = (t: number, c: number, s: number) => Math.exp(-(((t - c) / s) ** 2)), n = 44;
  const out = [...Array(n + 1).keys()].map((i): [number, number] => { const t = i / n; return [R * Math.min(1, (0.3 + 0.7 * hump(t, 0.25, t < 0.25 ? 0.3 : 0.23) + 0.4 * hump(t, 0.66, 0.15) + 0.12 * hump(t, 1, 0.05)) * (t < 0.05 ? 0.86 + 2.8 * t : 1)), h * (0.008 + 0.98 * t)]; });
  const rim = out[n][0], lip = Math.min(0.004, rim * 0.18);
  return turned(g, [[0, 0], [out[0][0] * 0.94, 0], ...out, [rim - lip * 0.4, h], [rim - lip, h * 0.995], [rim - lip * 1.3, h * 0.95], [R * 0.24, h * 0.86], [0, h * 0.7]], m, x, y, z, 56);
}
/** Full-bellied vase with fine upright grooves. */
export function groovedVase(g: Parent, R: number, h: number, m: Mat) {
  const prof = (v: number) => R * (v < 0.02 ? 0.5 : 0.5 + 0.5 * Math.sin(Math.min(1, v * 1.12) ** 0.85 * Math.PI) ** 0.75 * (1 - 0.18 * v));
  const n = 44;
  add(g, surfaceGeo(n * 4, 26, (u, v) => { const a = -u * Math.PI * 2, r = Math.max(R * 0.42, prof(v)) - (v > 0.03 && v < 0.9 ? Math.abs(Math.sin(u * n * Math.PI)) ** 6 * 0.0022 : 0); return [Math.cos(a) * r, h * v, Math.sin(a) * r]; }, [R * 6, h]), m);
  disc(g, R * 0.42, 0.004, m, 0, 0, 0, 40);
  turned(g, [[R * 0.42, h], [R * 0.4, h], [R * 0.36, h * 0.6], [0, h * 0.55]], m, 0, 0, 0, 40);
}
export function vasePiece(p: Piece) { bulgeVase(at(p), Math.min(p.w, p.d) / 2, p.h, skin(() => stoneware(own('#d8cbb6'), 0))); }
export function vaseTwigs(p: Piece) {
  const g = at(p), h = p.h * 0.4, R = Math.min(0.085, Math.min(p.w, p.d) * 0.24);
  bulgeVase(g, R, h, skin(() => stoneware(own('#e6decf'), 0)));
  twigs(g, 0, h * 0.9, 0, p.h - h * 0.9, 5); twigs(g, 0.006, h * 0.9, 0.004, (p.h - h) * 0.8, 19);
}
export function fruitBowl(p: Piece) {
  const g = at(p), R = Math.min(p.w, p.d) / 2, h = p.h * 0.66;
  bowl(g, R, h, skin(() => wood('walnut')), 0, 0, 0); fruit(g, 0, h * 0.62, 0, R * 0.86);
}
export function candles(p: Piece) {
  const g = at(p), { w, d, h } = p, m = skin(() => brass());
  [[-0.34, 1, 0.1], [0.02, 0.76, -0.12], [0.35, 0.56, 0.14]].forEach(([x, k, z]) => stick(g, x * w, z * d, h * k, Math.min(0.036, w * 0.15), m));
}
/** Slim candlestick with a tall candle. */
export function stick(g: Parent, x: number, z: number, h: number, r: number, m: Mat) {
  const s = h * 0.48;
  turned(g, [[0, 0], [r, 0], [r, 0.005], [r * 0.3, 0.012], [0.005, 0.02], [0.005, s - 0.02], [0.012, s - 0.012], [0.013, s + 0.008], [0, s + 0.008]], m, x, 0, z, 28);
  turned(g, [[0, s], [0.0105, s], [0.009, h - 0.02], [0.003, h - 0.012], [0, h - 0.012]], paint('#f4eee0', 0.55), x, 0, z, 16);
  rod(g, [x, h - 0.013, z], [x + 0.001, h, z], 0.0008, paint('#222'));
}
export function trayPiece(p: Piece) {
  const g = at(p), { w, d } = p, m = skin(() => wf('walnut'));
  slab(g, roundRect(w, d, 0.03), 0.008, m, 0, 0.002);
  const pts = roundRect(w - 0.008, d - 0.008, 0.027).getPoints(6).slice(0, -1).map((q) => [q.x, 0.016, q.y]);
  bar(g, pts, 0.007, m, { closed: true, seg: 64, round: 6 });
  candle(g, -w * 0.24, 0.008, -d * 0.12, 0.06); mug(g, w * 0.2, 0.008, d * 0.08, '#d8cdb9'); bowl(g, 0.036, 0.024, stoneware('#8c9682', 0), -w * 0.02, 0.008, d * 0.2);
}

// ---------------------------------------------------------------- books, beads and sculpture

export const bookStack = (p: Piece) => { stack(at(p), 0, 0, 0, Math.max(2, Math.round(p.h / 0.024)), 12, p.w * 0.97, p.d * 0.95); };
export const bookRow = (p: Piece) => { books(at(p), -p.w / 2, p.w / 2 + 0.01, 0, 0, p.h, p.d, 31); };
export function beads(p: Piece) {
  const g = at(p), m = skin(() => wood('light')), n = 34;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = 1 + 0.16 * Math.sin(a * 3 + 1); add(g, new THREE.SphereGeometry(0.0115, 14, 10), m, Math.cos(a) * (p.w / 2 - 0.028) * k, 0.0115, Math.sin(a) * (p.d / 2 - 0.022) * k); }
  // the tassel
  const x = p.w / 2 - 0.02; for (let i = 0; i < 9; i++) rod(g, [x - 0.02, 0.008, p.d * 0.2], [x + 0.012, 0.003, p.d * 0.2 + 0.012 + i * 0.005], 0.0016, paint('#d9cdb6', 0.95));
}
/** Linked arches in stone. */
export function sculpture(p: Piece) {
  const g = at(p), { w, d, h } = p, m = skin(() => stoneware(own('#e2dacb'), 0)), R = w * 0.34, t = Math.min(d * 0.38, w * 0.15);
  board(g, w * 0.7, 0.03, d, m, 0, 0, 0, 'x', 0.008);
  const y = 0.03 + (h - 0.03) / 2, k = (h - 0.03) / 2 - t;
  bar(g, [...Array(24).keys()].map((i) => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * R * (1 + 0.14 * Math.sin(2 * a)), y + Math.sin(a) * k, Math.sin(a * 2) * d * 0.09]; }), t, m, { closed: true, seg: 90, round: 16 });
}
export function jars(p: Piece) {
  const g = at(p), { w, h } = p, m = skin(() => stoneware(own('#dcd2c1'), 0)), raw = stoneware('#b08a68', 0);
  const foot = (xx: number, rr: number) => turned(g, [[0, 0], [rr * 0.93, 0], [rr * 0.985, 0.004], [rr * 1.004, 0.02], [rr, 0.024]], raw, xx, 0, 0, 40);
  const x = -w / 2 + 0.065; turned(g, [[0, 0], [0.05, 0], [0.055, 0.006], [0.056, 0.14], [0.052, 0.15], [0.048, 0.15], [0.048, 0.02], [0, 0.02]], m, x, 0, 0, 40); foot(x, 0.0565);
  const r = rng(6), W = [wood('oak'), wood('light'), wood('walnut')];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3, tx = x + Math.cos(a) * 0.045, tz = Math.sin(a) * 0.04, ty = h - 0.03 - r() * 0.06;
    rod(g, [x + Math.cos(a) * 0.01, 0.03, 0], [tx, ty, tz], 0.0042, W[i % 3]);
    const s = add(g, new THREE.SphereGeometry(0.022, 14, 10), W[i % 3], tx, ty + 0.012, tz); s.scale.set(0.95, 1.35, 0.28);
  }
  for (const [xx, hh, rr] of [[0.0, 0.17, 0.05], [w / 2 - 0.055, 0.12, 0.05]]) { turned(g, [[0, 0], [rr * 0.95, 0], [rr, 0.006], [rr, hh - 0.01], [rr * 0.94, hh], [0, hh]], m, xx, 0, 0, 40); foot(xx, rr); disc(g, rr * 0.98, 0.014, wood('oak'), xx, hh, 0, 36); ball(g, 0.009, wood('oak'), xx, hh + 0.02, 0); }
}
export function cuttingBoards(p: Piece) {
  const g = at(p), { w, d, h } = p;
  const plank = (bw: number, bh: number, m: Mat, x: number, z: number, lean: number, round: boolean) => {
    const c = sub(g, x, 0, z); c.rotation.x = -lean;
    const s = round ? new THREE.Shape().absarc(0, 0, bw / 2, 0, Math.PI * 2, false) as THREE.Shape : roundRect(bw, bh, 0.03);
    const hole = new THREE.Path(); hole.absarc(0, round ? bw * 0.4 : bh / 2 - 0.035, 0.011, 0, Math.PI * 2, true); s.holes.push(hole);
    const geo = slabGeo(s, 0.02, 0.004, { grain: 'z', curve: 24 }); geo.rotateX(-Math.PI / 2);
    add(c, geo, m, 0, (round ? bw : bh) / 2, 0.02);
  };
  const m = skin(() => wf('oak'));
  plank(w * 0.6, h, m, -w * 0.18, -d / 2 + 0.05, 0.14, false);
  plank(Math.min(w * 0.62, h * 0.8), 0, wood('walnut'), w * 0.19, -d / 2 + 0.078, 0.17, true);
}
export function cushion(p: Piece) {
  const g = at(p); pillow(g, p.w, p.h, Math.min(0.17, p.d), skin(() => fabric(p.col, 'linen')), 0, 0.005, -p.d * 0.1, -0.24, 0, 4, true);
}

// ---------------------------------------------------------------- baskets and plants

export function basketPiece({ g, w, d, h }: Piece) { ropeBasket(g, w, d, h, skin(() => wicker())); }
export function ropeBasket(g: Parent, w: number, d: number, h: number, m: Mat, n = 2.4) {
  // coils one on the other, a little fuller in the middle
  const rows = Math.max(5, Math.round(h / 0.022)), rings = [];
  const wide = (t: number) => 0.8 + 0.2 * Math.sin(Math.min(1, 0.1 + t * 0.95) * Math.PI * 0.62);
  for (let i = 0; i <= rows; i++) { const t = i / rows; for (const [o, k] of [[0, 0.985], [0.5, 1]]) { if (i === rows && o) break; const y = h * Math.min(1, t + o / rows); rings.push({ y, w: w * wide(y / h) * k, d: d * wide(y / h) * k }); } }
  const top = rings[rings.length - 1];
  loft(g, [...rings, { y: h, w: top.w - 0.022, d: top.d - 0.022 }, { y: 0.02, w: w * 0.78, d: d * 0.78 }], m, 0, 0, 0, { n, seg: 52 });
  for (const s of [-1, 1]) bar(g, [[s * (top.w / 2 - 0.004), h - 0.02, -0.06], [s * (top.w / 2 + 0.004), h + 0.03, -0.045], [s * (top.w / 2 + 0.004), h + 0.045, 0], [s * (top.w / 2 + 0.004), h + 0.03, 0.045], [s * (top.w / 2 - 0.004), h - 0.02, 0.06]], 0.008, m, { seg: 26, round: 7 });
}

const planter = (p: Piece, r: number, h: number) => pot(p.g, r, h, skin(() => stoneware(own('#cfc2ad'), 0)));
/** Arching fronds with narrow leaflets on both sides. */
export function palm(p: Piece) {
  const { g, w, d, h } = p, R = Math.min(w, d) / 2, y0 = planter(p, Math.min(0.17, R * 0.4), Math.min(0.32, h * 0.2)), r = rng(17), top = h - y0;
  const green = paint('#6f8a45', 0.7), n = 13;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, reach = R * (0.4 + r() * 0.42), up = top * (0.66 + 0.34 * (1 - reach / R) + r() * 0.06), c = sub(g, 0, y0, 0, a);
    const P = (t: number) => new THREE.Vector3(0.012 + reach * t ** 1.9, up * Math.sin(Math.min(1, t * 1.02) * Math.PI * 0.62) / Math.sin(Math.PI * 0.5) * 0.98, 0);
    bar(c, [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => P(t).toArray()), (t) => 0.0062 - t * 0.0046, green, { seg: 14, round: 6 });
    const m = 17;
    for (let k = 0; k < m; k++) {
      const t = 0.3 + (k / (m - 1)) * 0.7, q = P(t), e = P(Math.min(1, t + 0.02)).sub(P(t - 0.02)).normalize(), len = Math.min(0.34, h * 0.19) * Math.sin(0.35 + (k / m) * 2.4) + 0.03;
      for (const s of [-1, 1]) {
        const l = add(c, leafGeo(len, 0.026, 0.55 + r() * 0.3, 0.2, 0, 2, 5), leafMat(k % 4 === 0 ? 1 : 0), q.x, q.y, q.z);
        // along the frond, out to the side and a little down
        const dir = e.clone().multiplyScalar(0.62).add(new THREE.Vector3(0, -0.06 - r() * 0.12, s * 0.8)).normalize();
        l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      }
    }
  }
}
/** Tall stems with big paddle-shaped leaves. */
export function strelitzia(p: Piece) {
  const { g, w, d, h } = p, R = Math.min(w, d) * 0.42, y0 = planter(p, Math.min(0.18, R * 0.46), Math.min(0.32, h * 0.2)), r = rng(29), top = h - y0;
  for (let i = 0; i < 9; i++) {
    const c = sub(g, 0, y0, 0, i * 2.4 + r() * 0.3), k = i < 3 ? 1 : 0.6 + r() * 0.3, len = Math.min(0.62, top * 0.42) * (0.75 + 0.25 * k), stem = Math.max(0.12, top * k - len * 0.9), out = R * (0.16 + (1 - k) * 0.75);
    bar(c, [[0.015, 0, 0], [out * 0.35, stem * 0.5, 0], [out, stem, 0]], (t) => 0.011 - t * 0.005, paint('#6d8a48', 0.65), { seg: 12, round: 7 });
    const l = add(c, leafGeo(len, len * 0.42, 0.5 + r() * 0.5, 0.3, 0.004), leafMat(i % 3 ? 0 : 2), out, stem - 0.01, 0);
    l.rotation.set(0.12 + (1 - k) * 0.9, Math.PI / 2, 0, 'YXZ');
  }
}
/** Thin trunk with a loose, grey-green crown. */
export function olive(p: Piece) {
  const { g, w, d, h } = p, R = Math.min(w, d) / 2, y0 = planter(p, Math.min(0.17, R * 0.5), Math.min(0.32, h * 0.21)), r = rng(41), bark = paint('#8a7a66', 0.95), top = h - y0;
  bar(g, [[0, y0 - 0.01, 0], [0.02, y0 + top * 0.25, 0.01], [-0.012, y0 + top * 0.5, -0.01], [0.006, y0 + top * 0.7, 0]], (t) => 0.018 - t * 0.008, bark, { seg: 18, round: 8 });
  const leaf = leafGeo(0.062, 0.016, 0.35, 0.2, 0, 2, 3), silver = [leafMat(2), leafMat(2), leafMat(1)];
  for (let i = 0; i < 38; i++) {
    const a = i * 2.4, u = (i + 0.5) / 38, dir = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - (2 * u - 1) ** 2), (2 * u - 1) * 0.85 + 0.12, Math.sin(a) * Math.sqrt(1 - (2 * u - 1) ** 2));
    const from = new THREE.Vector3(0, y0 + top * (0.5 + u * 0.2), 0), to = new THREE.Vector3(0, y0 + top * 0.72, 0).add(dir.multiply(new THREE.Vector3(R, top * 0.27, R)).multiplyScalar(0.86 + r() * 0.12));
    bar(g, [from.toArray(), from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, 0.03, 0)).toArray(), to.toArray()], (t) => 0.0055 - t * 0.004, bark, { seg: 6, round: 5 });
    for (let k = 0; k < 30; k++) {
      const q = from.clone().lerp(to, 0.3 + (k / 29) * 0.72), l = add(g, leaf, silver[k % 3], q.x, q.y + 0.012, q.z);
      l.rotation.set(0.5 + r() * 1.1, a + (k % 2 ? 1 : -1) * (0.7 + r() * 0.5), 0, 'YXZ');
    }
  }
}
export function smallPlant(p: Piece) { const R = Math.min(p.w, p.d) * 0.33; const g = at(p); shelfPlant(g, 0, 0, 0, R, 8, own('#d9cdb8')); }
/** Tall jar with dried grasses. */
export function floorVase(p: Piece) {
  const { g, w, d, h } = p, R = Math.min(0.15, Math.min(w, d) * 0.34), vh = h * 0.42, r = rng(53);
  turned(g, smoothed([[0, 0], [R * 0.6, 0], [R * 0.6, 0], [R * 0.8, vh * 0.1], [R, vh * 0.42], [R * 0.86, vh * 0.7], [R * 0.5, vh * 0.88], [R * 0.42, vh * 0.95], [R * 0.52, vh], [R * 0.52, vh], [R * 0.44, vh], [R * 0.34, vh * 0.9], [0, vh * 0.8]]), skin(() => stoneware(own('#cdbfa9'), 0)), 0, 0, 0, 52);
  const straw = paint('#c9ae7e', 0.95), plume = fabric('#dcc7a0', 'boucle'), reach = Math.min(w, d) / 2 - 0.02;
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, s = reach * (0.35 + r() * 0.62), y1 = h - r() * h * 0.13, P = (t: number) => [Math.cos(a) * (0.01 + s * t ** 1.8), vh * 0.85 + (y1 - vh * 0.85) * t, Math.sin(a) * (0.01 + s * t ** 1.8)];
    bar(g, [0, 0.35, 0.7, 1].map(P), 0.0018, straw, { seg: 10, round: 5 });
    bar(g, [0.68, 0.78, 0.9, 1].map(P), (t) => 0.005 + 0.014 * Math.sin(Math.min(1, t * 1.05 + 0.02) * Math.PI) ** 0.7, plume, { seg: 14, round: 7 });
  }
}
