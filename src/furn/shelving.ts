// Shelves and small tables, with things on them or empty (`bare`), so one's own accessories can stand there.
// The heights of their boards are also in surfaces.ts.

import * as THREE from 'three';
import { boardsOf } from '../surfaces';
import { elevation, PLAN, type Piece } from './piece';
import { add, bar, blackMetal, board, brass, ceramic, clay, disc, fabric, own, paint, rng, rod, roundRect, skin, slab, slabGeo, sub, surfaceGeo, tint, turned, wf, type Mat, type Parent } from './kit';
import { books, bowl, candle, shelfPlant, stack, vase } from './decor';
import { basket } from './living';
import { framed } from './wallpieces';

/** Something to look at in a compartment from x0 to x1 on a board at y; `k` picks what. */
export function fill(g: Parent, x0: number, x1: number, y: number, z: number, room: number, d: number, k: number, box = true) {
  const w = x1 - x0, mid = (x0 + x1) / 2, tall = Math.min(room - 0.03, 0.29);
  switch (k % 8) {
    case 0: books(g, x0 + 0.01, x0 + w * 0.74, y, z, tall, d - 0.04, 60 + k); return;
    case 1: if (box) { basket(g, mid, y, z, w - 0.03, Math.min(room - 0.05, 0.27), d - 0.05); return; } stack(g, mid, y, z, 3, k, Math.min(0.24, w - 0.04), Math.min(0.17, d - 0.04)); return;
    case 2: { const t = stack(g, mid, y, z, 3, k, Math.min(0.25, w - 0.05), Math.min(0.18, d - 0.05)); if (t - y + 0.12 < room) bowl(g, 0.06, 0.05, clay('#c08a68'), mid, t, z); return; }
    case 3: vase(g, mid - w * 0.14, y, z, Math.min(0.24, room - 0.04), ceramic('#e6dfd0'), 1.1); vase(g, mid + w * 0.18, y, z + 0.02, Math.min(0.14, room - 0.05), clay('#8c9682'), 0.9); return;
    case 4: shelfPlant(g, mid, y, z, Math.min(0.06, room * 0.22), k, '#d8cdb9'); return;
    case 5: books(g, x0 + w * 0.32, x1 - 0.01, y, z, tall, d - 0.04, 80 + k); bowl(g, Math.min(0.055, w * 0.15), 0.06, ceramic('#51666f'), x0 + w * 0.16, y, z); return;
    case 6: framed(sub(g, mid, y, z - d * 0.2), Math.min(0.2, w - 0.06), Math.min(0.27, room - 0.03), 0.014, wf('oak'), k % 7, 0.14); return;
    default: candle(g, mid - 0.05, y, z, Math.min(0.12, room - 0.1)); candle(g, mid + 0.05, y, z + 0.03, Math.min(0.08, room - 0.1));
  }
}

/** Open cubes of about 33 cm, thick outer frame. */
export function cubeShelf({ g, w, d, h, f }: Piece) {
  const m = skin(() => paint(own('#f0ede6'), 0.45)), T = 0.038, t = 0.016, cols = Math.max(1, Math.round((w - 0.04) / 0.36)), rows = Math.max(1, Math.round((h - 0.04) / 0.36));
  const iw = w - 2 * T, ih = h - 2 * T;
  for (const s of [-1, 1]) board(g, T, h - 2 * T, d, m, s * (w / 2 - T / 2), T, 0, 'y');
  board(g, w, T, d, m); board(g, w, T, d, m, 0, h - T, 0);
  for (let i = 1; i < cols; i++) board(g, t, ih, d - 0.004, m, -iw / 2 + (iw / cols) * i, T, 0, 'y');
  for (let j = 1; j < rows; j++) board(g, iw, t, d - 0.004, m, 0, T + (ih / rows) * j - t / 2, 0);
  if (f.bare || PLAN.on) return;
  const cw = iw / cols, ch = ih / rows, r = rng(cols * 7 + rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    // baskets at the bottom, lighter things further up, some left open
    const k = j === 0 ? 1 : [0, 2, 6, 5, 3, 4, 0, 7][(i * 3 + j * 5) % 8];
    fill(g, -iw / 2 + cw * i + t, -iw / 2 + cw * (i + 1) - t, T + ch * j + (j ? t / 2 : 0), 0, ch - t, d, k + 8 * Math.floor(r() * 3));
  }
}

/** Shelves hung between slim ladders against the wall. */
export function shelfSystem({ g, w, d, h, f }: Piece) { ladderShelf(g, w, d, h, boardsOf(f), skin(() => wf('oak')), blackMetal(), !!f.bare); }
export function ladderShelf(g: Parent, w: number, d: number, h: number, heights: number[], m: Mat, side: Mat, bare: boolean, bay = 0.6) {
  const n = Math.max(1, Math.round(w / bay)), bw = (w - 0.012) / n, T = 0.02;
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + 0.006 + bw * i;
    for (const z of [-1, 1]) add(g, new THREE.CylinderGeometry(0.0042, 0.0042, h, 8), side, x, h / 2, z * (d / 2 - 0.006));
    const k = Math.round(h / 0.1);
    for (let j = 0; j <= k; j++) add(g, new THREE.CylinderGeometry(0.0024, 0.0024, d - 0.012, 6, 1, true).rotateX(Math.PI / 2), side, x, 0.006 + ((h - 0.012) / k) * j, 0);
  }
  heights.forEach((y, j) => {
    for (let i = 0; i < n; i++) board(g, bw - 0.012, T, d - 0.016, m, -w / 2 + 0.006 + bw * (i + 0.5), y - T, 0);
    if (bare || PLAN.on && j < heights.length - 1) return;
    const room = (heights[j + 1] ?? h + 0.12) - y - T;
    for (let i = 0; i < n; i++) fill(g, -w / 2 + 0.02 + bw * i, -w / 2 - 0.01 + bw * (i + 1), y, 0, room, d, [1, 0, 3, 5, 2, 4, 6][(i * 2 + j * 3) % 7] + i * 8, j === 0);
  });
}

/** A bookcase without back or sides, as one builds it by hand: boards lie on cleats between slim uprights, so one looks
 *  through it. It is seen from both sides, and things stand apart on it with room to look between them. */
export function openShelf(p: Piece) {
  const { w, d, h, f } = p, z = elevation(f), g = sub(p.g, 0, z, 0), m = skin(() => wf('oak')), t = 0.018, T = 0.021, B = Math.min(0.045, d * 0.3);
  const ys = boardsOf(f).map((y) => y - z), bays = Math.max(1, Math.round(w / 0.95)), pitch = (w - T) / bays;
  // the uprights end under the top board, which lies over them
  for (let b = 0; b <= bays; b++) for (const s of [-1, 1]) board(g, T, h - t, B, m, -w / 2 + T / 2 + pitch * b, 0, s * (d / 2 - B / 2), 'y', 0.002);
  // a cleat under both ends of every board, its lower corners cut off
  if (!PLAN.on) {
    const c = 0.045, e = 0.022, D = d / 2, side = new THREE.Shape([[-c, -D], [-c, D], [-e, D], [0, D - e], [0, e - D], [-e, -D]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (const y of ys) for (let b = 0; b < bays; b++) for (const x of [-w / 2 + T + pitch * b, -w / 2 + pitch * (b + 1) - T]) add(g, slabGeo(side, T, 0.0015, { grain: 'z' }), m, x, y - t - c, 0, 0, 0, -Math.PI / 2);
  }
  ys.forEach((y, j) => {
    const top = j === ys.length - 1;
    if (top && PLAN.on) return; // the plan looks down into it
    if (top) board(g, w, t, d, m, 0, y - t, 0);
    else for (let b = 0; b < bays; b++) board(g, pitch - T, t, d, m, -w / 2 + T / 2 + pitch * (b + 0.5), y - t, 0);
    if (f.bare || (PLAN.on && j < ys.length - 2)) return;
    const room = top ? 0.34 : ys[j + 1] - y - t;
    for (let b = 0; b < bays; b++) {
      const x0 = -w / 2 + T + 0.012 + pitch * b, x1 = -w / 2 + pitch * (b + 1) - 0.012, at = (u: number) => x0 + (x1 - x0) * u, k = (j * 2 + b * 3) % 5;
      if (top) { if (b % 2 === 0) { shelfPlant(g, at(0.78), y, 0, Math.min(0.06, d * 0.26), 9 + b, '#d8cdb9'); stack(g, at(0.3), y, 0, 2, 5 + b, Math.min(0.24, w * 0.4), Math.min(0.17, d - 0.03)); } }
      else if (k === 0) { fill(g, at(0), at(0.55), y, 0, room, d, 8, false); fill(g, at(0.7), at(1), y, 0, room, d, 4, false); }
      else if (k === 1) { fill(g, at(0.02), at(0.4), y, 0, room, d, 3, false); fill(g, at(0.55), at(1), y, 0, room, d, 16, false); }
      else if (k === 2) { fill(g, at(0.05), at(0.42), y, 0, room, d, 2, false); fill(g, at(0.6), at(0.95), y, 0, room, d, 7, false); }
      else if (k === 3) { books(g, at(0.45), at(1), y, 0, Math.min(room - 0.03, 0.27), d - 0.03, 44 + b); bowl(g, Math.min(0.07, d * 0.36), 0.07, ceramic('#51666f'), at(0.2), y, 0); }
      else { fill(g, at(0), at(0.35), y, 0, room, d, 4, false); fill(g, at(0.5), at(0.95), y, 0, room, d, 10, false); }
    }
  });
}

export function floatingShelf(p: Piece) {
  const { w, d, h, f } = p, g = sub(p.g, 0, elevation(f), 0);
  board(g, w, h, d, skin(() => wf('oak')), 0, 0, 0, 'x', 0.003);
  if (!f.bare) onShelf(g, w, d, h);
}
/** A vase, some books and a small plant along a single shelf. */
export function onShelf(g: Parent, w: number, d: number, y: number) {
  books(g, -w / 2 + 0.05, -w / 2 + Math.min(0.32, w * 0.36), y, 0, 0.25, d - 0.03, 17);
  if (w > 0.6) vase(g, w * 0.06, y, 0, 0.2, ceramic('#d8cfbd'), Math.min(1, d / 0.16));
  if (w > 0.45) shelfPlant(g, w / 2 - 0.13, y, 0, Math.min(0.055, d * 0.24), 12);
}

export function pictureLedge(p: Piece) {
  const { w, d, h, f } = p, g = sub(p.g, 0, elevation(f), 0);
  ledge(g, w, d, h, skin(() => paint(own('#f3f2ee'), 0.45)));
  if (!f.bare) onLedge(g, w, d, 0.014);
}
export function ledge(g: Parent, w: number, d: number, h: number, m: Mat) {
  board(g, w, 0.014, d, m, 0, 0, 0, 'x', 0.002);
  board(g, w, h - 0.014, 0.014, m, 0, 0.014, -d / 2 + 0.007, 'x', 0.002);
  board(g, w, 0.022, 0.012, m, 0, 0.014, d / 2 - 0.006, 'x', 0.002);
}
/** Frames leaning on a ledge, some in front of others. */
export function onLedge(g: Parent, w: number, d: number, y: number) {
  const sizes: [number, number][] = [[0.4, 0.5], [0.21, 0.3], [0.3, 0.4], [0.18, 0.24], [0.35, 0.45]];
  let x = -w / 2 + 0.03;
  for (let i = 0; x < w / 2 - 0.2; i++) {
    const [fw, fh] = sizes[i % 5]; if (x + fw > w / 2 - 0.02) break;
    framed(sub(g, x + fw / 2, y, i % 2 ? d * 0.12 : -d * 0.24), fw, fh, 0.014, i % 2 ? wf('oak') : blackMetal(), i + 1, i % 2 ? 0.12 : 0.07);
    x += fw * (i % 2 ? 1.12 : 0.88);
  }
}

export function consoleTable({ g, w, d, h, f }: Piece) {
  const m = wf('oak');
  slab(g, roundRect(w, d, d * 0.42), 0.026, m, h - 0.026, 0.008, { curve: 18 });
  for (const s of [-1, 1]) {
    // fluted half-round legs
    const x = s * (w / 2 - d * 0.42), R = d * 0.27;
    fluted(g, R, h - 0.026, m, x, 0, 0, 22);
  }
  if (f.bare) return;
  vase(g, -w * 0.3, h, 0, 0.28, clay('#e2d9c8'), 1.3);
  stack(g, w * 0.16, h, 0, 3, 21, 0.26, 0.19); bowl(g, 0.07, 0.045, brass(), w * 0.33, h, 0.02);
}
/** Column with rounded ribs all round. */
export function fluted(g: Parent, R: number, h: number, m: Mat, x = 0, y = 0, z = 0, n = 32) {
  const rib = (Math.PI * R) / n;
  add(g, surfaceGeo(n * 6, 1, (u, v) => { const a = -u * Math.PI * 2, q = R - rib + Math.abs(Math.sin(u * n * Math.PI)) * rib; return [Math.cos(a) * q, h * v, Math.sin(a) * q]; }, [Math.PI * 2 * R, h]), m, x, y, z);
}
export function sideTable({ g, w, d, h, f }: Piece) {
  const R = Math.min(w, d) / 2, m = wf('oak');
  fluted(g, R * 0.86, h - 0.024, m, 0, 0, 0, 34);
  disc(g, R, 0.024, m, 0, h - 0.024, 0, 64);
  if (f.bare) return;
  stack(g, -R * 0.18, h, 0.02, 2, 33, Math.min(0.2, R), Math.min(0.15, R * 0.7)); candle(g, R * 0.52, h, -R * 0.15, 0.07);
}
/** Steel tray on a folding frame. */
export function trayTable({ g, w, d, h, f }: Piece) {
  trayOnLegs(g, Math.min(w, d) / 2, h, skin(() => paint(own('#2c4438'), 0.5)));
  if (!f.bare) { stack(g, -0.05, h - 0.026, 0.03, 2, 35, 0.19, 0.14); }
}
export function trayOnLegs(g: Parent, R: number, h: number, m: Mat) {
  const y = h - 0.03;
  turned(g, [[0, 0], [R * 0.97, 0], [R, 0.004], [R, 0.03], [R - 0.004, 0.03], [R - 0.005, 0.005], [0, 0.004]], m, 0, y, 0, 64);
  const q = R * 0.74;
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; rod(g, [Math.cos(a) * q, 0, Math.sin(a) * q], [Math.cos(a) * q, y, Math.sin(a) * q], 0.0065, m); }
  for (const s of [0, 1]) { const a = Math.PI / 4 + (s * Math.PI) / 2, yy = 0.09 + s * 0.013; rod(g, [Math.cos(a) * q, yy, Math.sin(a) * q], [-Math.cos(a) * q, yy, -Math.sin(a) * q], 0.0055, m); }
  add(g, new THREE.TorusGeometry(q, 0.0055, 8, 48), m, 0, y - 0.01, 0, Math.PI / 2);
}
/** Three steel baskets on castors. */
export function trolley({ g, w, d, h, f }: Piece) {
  const m = skin(() => paint(own('#f1f0ec'), 0.45)), tall = 0.09;
  const at = boardsOf(f);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w / 2 - 0.02), z = sz * (d / 2 - 0.03);
    rod(g, [x, 0.06, z], [x, h - 0.02, z], 0.008, m);
    add(g, new THREE.TorusGeometry(0.018, 0.011, 8, 20), paint('#2a2b2d', 0.7), x, 0.029, z, 0, Math.PI / 2, 0); rod(g, [x, 0.03, z], [x, 0.065, z], 0.007, blackMetal());
  }
  at.forEach((y, i) => {
    slab(g, roundRect(w - 0.03, d - 0.02, 0.04), 0.003, m, y - 0.003, 0.0008);
    const pts = roundRect(w - 0.03, d - 0.02, 0.04).getPoints(6).slice(0, -1);
    const n = pts.length;
    add(g, surfaceGeo(n, 1, (u, v) => { const p = pts[Math.round(u * n) % n]; return [p.x, y + v * tall, p.y]; }, [1.5, tall]), thin(m));
    bar(g, pts.map((p) => [p.x, y + tall, p.y]), 0.004, m, { closed: true, seg: 60, round: 6 });
    if (f.bare || PLAN.on && i < 2) return;
    if (i === 2) { vase(g, -w * 0.26, y, 0, 0.16, clay('#c08a68'), 0.9); shelfPlant(g, w * 0.22, y, 0, 0.055, 14); } else if (i === 1) stack(g, 0, y, 0, 4, 40, 0.27, 0.2); else basket(g, 0, y, 0, w - 0.12, 0.15, d - 0.1);
  });
}
const thins = new WeakMap<Mat, Mat>();
function thin(m: Mat): Mat {
  let k = thins.get(m);
  if (!k) { k = Object.assign(m.clone(), { side: THREE.DoubleSide }); thins.set(m, k); }
  return k;
}
/** Round upholstered pouf with a seam. */
export function pouf({ g, w, d, h, col }: Piece) {
  const m = skin(() => fabric(col, 'boucle')), R = Math.min(w, d) / 2;
  turned(g, [[0, 0.012], [R * 0.86, 0.012], [R * 0.97, 0.04], [R, h * 0.35], [R, h * 0.62], [R * 0.97, h * 0.86], [R * 0.86, h * 0.97], [R * 0.5, h], [0, h]], m, 0, 0, 0, 56);
  add(g, new THREE.TorusGeometry(R * 0.985, 0.004, 6, 64), fabric(tint(col, -0.1), 'boucle'), 0, h * 0.8, 0, Math.PI / 2);
  disc(g, R * 0.8, 0.012, blackMetal(), 0, 0, 0, 40);
}
