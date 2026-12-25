// The sauna (sizes and shapes in ../sauna.ts): slatted benches with a lit back, heaters full of stones, and the things
// that hang and stand in one. Wood is pale aspen unless another is picked.

import * as THREE from 'three';
import { elevation, PLAN, type Piece } from './piece';
import {
  add, ball, bar, blackMetal, board, boxGeo, brass, disc, drum, glass, glow, metal, noise, paint, picture, rng, rod, roundRect, skin, slab, steel, sub, surface, turned, vesselGeo, weldNormals, wf,
  type Mat, type Parent,
} from './kit';
import { fire } from './living';
import { benchDepth, benchSeats } from '../sauna';

const aspen = () => wf('light');
const warm = () => glow('#ffb566', 0.9);

// ---------------------------------------------------------------- benches

const T = 0.028;
/** Rows of boards of about 9 cm, 12 mm apart: where each starts in `deep`, and how wide it is. */
function rows(deep: number): { at: number; w: number }[] {
  const n = Math.max(1, Math.round((deep + 0.012) / 0.102)), w = (deep - (n - 1) * 0.012) / n;
  return [...Array(n).keys()].map((i) => ({ at: i * (w + 0.012), w }));
}
/** A seat of boards along x from 0 to `len`, going forward from z = 0; its top at y. */
function seat(g: Parent, len: number, deep: number, y: number, m: Mat) {
  for (const r of rows(deep)) add(g, boxGeo(len, T, r.w, { r: 0.007, grain: 'x' }), m, len / 2, y - T / 2, r.at + r.w / 2);
  const n = Math.max(2, Math.ceil(len / 0.65) + 1);
  for (let i = 0; i < n; i++) board(g, 0.042, 0.062, deep - 0.03, m, 0.05 + ((len - 0.1) / (n - 1)) * i, y - T - 0.062, deep / 2, 'z');
}
/** What closes a bench below its front edge: a rail, and slats down to y0 with the light behind them. */
function front(g: Parent, x0: number, x1: number, z: number, y0: number, y1: number, m: Mat, light: boolean) {
  const len = x1 - x0, x = (x0 + x1) / 2, top = y1 - T - 0.004;
  if (len < 0.05) return;
  board(g, len, 0.07, 0.022, m, x, top - 0.07, z - 0.032, 'x', 0.005);
  const n = Math.max(1, Math.round((top - 0.07 - y0 - 0.03) / 0.088)), s = (top - 0.07 - y0 - 0.03) / n;
  for (let i = 0; i < n; i++) board(g, len, s - 0.03, 0.018, m, x, y0 + 0.03 + s * i, z - 0.05, 'x', 0.004);
  const k = Math.max(2, Math.ceil(len / 0.65) + 1);
  for (let i = 0; i < k; i++) board(g, 0.042, top - y0, 0.034, m, x0 + 0.021 + ((len - 0.042) / (k - 1)) * i, y0, z - 0.077, 'y');
  if (light && !PLAN.on) board(g, len - 0.06, 0.014, 0.012, warm(), x, top - 0.03, z - 0.104);
}
/** The back rest on the wall z = 0 from x0 to x1: three rounded boards leaning a little, lit from behind. */
function back(g: Parent, x0: number, x1: number, y: number, m: Mat) {
  const len = x1 - x0, x = (x0 + x1) / 2, n = Math.max(2, Math.ceil(len / 0.8) + 1);
  for (let i = 0; i < n; i++) board(g, 0.045, 0.485, 0.03, m, x0 + 0.1 + ((len - 0.2) / (n - 1)) * i, y, 0.016, 'y');
  for (let i = 0; i < 3; i++) add(g, boxGeo(len, 0.085, 0.022, { r: 0.009, grain: 'x' }), m, x, y + 0.2 + i * 0.12, 0.052 - i * 0.005, -0.07);
  if (!PLAN.on) for (const yy of [0.262, 0.382]) board(g, len - 0.12, 0.01, 0.008, warm(), x, y + yy - 0.03, 0.012);
}

export function bench({ g, w, d, h }: Piece) {
  const m = aspen(), { u } = benchDepth('sauna-bench', w, d), [lo, hi] = benchSeats(h), k = sub(g, -w / 2, 0, -d / 2);
  seat(k, w, u, hi, m); front(k, 0, w, u, lo, hi, m, true);
  // the lower seat goes on a little under the upper one
  const s = sub(k, 0, 0, u - 0.05); seat(s, w, d - u + 0.05, lo, m); front(k, 0, w, d, 0.05, lo, m, true);
  for (const x of [0.03, w - 0.03]) { board(k, 0.045, hi - T, 0.045, m, x, 0, 0.04, 'y'); board(k, 0.045, lo - T, 0.045, m, x, 0, d - 0.1, 'y'); }
  back(k, 0.02, w - 0.02, hi, m);
}

export function cornerBench({ g, w, d, h }: Piece) {
  const m = aspen(), { a, u } = benchDepth('sauna-bench-corner', w, d), [lo, hi] = benchSeats(h);
  // right run: along x from the corner. Left run: seen from its own wall, along x from its free end to the corner
  const R = sub(g, -w / 2, 0, -d / 2), L = sub(g, -w / 2, 0, d / 2, Math.PI / 2);
  seat(R, w, u, hi, m); seat(L, d - u - 0.012, u, hi, m);
  front(R, u - 0.03, w, u, lo, hi, m, true); front(L, 0, d - u + 0.03, u, lo, hi, m, true);
  const lr = sub(R, u - 0.05, 0, u - 0.05), ll = sub(L, 0, 0, u - 0.05);
  seat(lr, w - u + 0.05, a - u + 0.05, lo, m); seat(ll, d - a - 0.012, a - u + 0.05, lo, m);
  front(R, a - 0.03, w, a, 0.05, lo, m, true); front(L, 0, d - a + 0.03, a, 0.05, lo, m, true);
  for (const [s, x] of [[R, w - 0.03], [L, 0.03]] as const) { board(s, 0.045, hi - T, 0.045, m, x, 0, 0.04, 'y'); board(s, 0.045, lo - T, 0.045, m, x, 0, a - 0.1, 'y'); }
  back(R, 0.07, w - 0.02, hi, m); back(L, 0.02, d - 0.07, hi, m);
}

export function lowBench({ g, w, d, h }: Piece) {
  const m = aspen(), k = sub(g, -w / 2, 0, -d / 2);
  for (const r of rows(d)) add(k, boxGeo(w, T, r.w, { r: 0.007, grain: 'x' }), m, w / 2, h - T / 2, r.at + r.w / 2);
  const x = Math.min(0.14, w * 0.15);
  for (const s of [x, w - x]) {
    for (const z of [0.05, d - 0.05]) board(k, 0.042, h - T, 0.06, m, s, 0, z, 'y', 0.005);
    board(k, 0.036, 0.062, d - 0.04, m, s, h - T - 0.062, d / 2, 'z'); board(k, 0.03, 0.05, d - 0.1, m, s, 0.09, d / 2, 'z');
  }
  board(k, w - 2 * x, 0.05, 0.026, m, w / 2, 0.092, d / 2, 'x', 0.005);
}

// ---------------------------------------------------------------- heaters

/** A few different split stones, turned and used over and over. */
function stoneShapes(): THREE.BufferGeometry[] {
  return [1, 2, 3, 4].map((seed) => {
    const s = new THREE.IcosahedronGeometry(1, 1), p = s.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.9 + 0.42 * noise(x * 1.25 + seed * 3.1, y * 1.25, z * 1.25 + seed);
      p.setXYZ(i, x * k, y * k * 0.78, z * k * 0.92);
    }
    weldNormals(s);
    return s;
  });
}
interface Stone { x: number; y: number; z: number; r: number }
function pile(g: Parent, list: Stone[], seed: number) {
  const shapes = stoneShapes(), r = rng(seed), tones = ['#5a5b5b', '#6b6a67', '#4b4d4f'].map((c) => surface('stone', c));
  for (const s of list) {
    const geo = shapes[Math.floor(r() * 4)].clone(), k = s.r * (0.94 + r() * 0.22);
    add(g, geo, tones[Math.floor(r() * 3)], s.x, s.y, s.z, r() * 6, r() * 6, r() * 6).scale.setScalar(k);
  }
}
/** Stones heaped in a box w × d, rising to the middle. */
function heap(w: number, d: number, y: number, rise: number, r: number, clear?: number): Stone[] {
  const out: Stone[] = [], nx = Math.max(2, Math.round(w / (r * 1.72))), nz = Math.max(2, Math.round(d / (r * 1.72)));
  for (let l = 0; l < 2; l++) for (let i = 0; i < nx - l; i++) for (let j = 0; j < nz - l; j++) {
    const x = (w / nx) * (i + 0.5 + l / 2) - w / 2, z = (d / nz) * (j + 0.5 + l / 2) - d / 2, e = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2));
    if (clear && Math.hypot(x, z) < clear + r * 0.7) continue;
    out.push({ x, y: y + l * rise * (1.15 - 0.5 * e) + 0.008 * Math.sin(i * 3 + j * 5), z, r });
  }
  return out;
}

export function heater(p: Piece) {
  const { w, d, h } = p, g = sub(p.g, 0, elevation(p.f), 0), m = aspen(), bw = w - 0.14, bd = d - 0.12, zc = -d / 2 + 0.02 + bd / 2, bh = h - 0.1;
  const body = steel('#b9bcbf'), dark = paint('#26272a', 0.55), y1 = bh;
  // an open steel box: sides, back and a dark front that leans back a little
  for (const s of [-1, 1]) board(g, 0.012, y1 - 0.02, bd, body, s * (bw / 2 - 0.006), 0.02, zc, 'y', 0.003);
  board(g, bw, y1 - 0.02, 0.012, body, 0, 0.02, zc - bd / 2 + 0.006, 'x', 0.003);
  board(g, bw - 0.02, 0.02, bd - 0.02, dark, 0, 0.03, zc);
  board(g, bw - 0.026, y1 - 0.06, 0.012, dark, 0, 0.05, zc + bd / 2 - 0.008, 'x', 0.004);
  for (let i = 0; i < 9; i++) board(g, bw * 0.62, 0.005, 0.004, blackMetal(), 0, y1 * 0.42 + i * 0.018, zc + bd / 2 - 0.001, 'x', 0.001);
  // the rim the stones lie in
  for (const [rw, rd, x, z] of [[bw + 0.012, 0.018, 0, bd / 2 - 0.004], [bw + 0.012, 0.018, 0, -bd / 2 + 0.004], [0.018, bd, bw / 2 - 0.004, 0], [0.018, bd, -bw / 2 + 0.004, 0]]) board(g, rw, 0.022, rd, body, x, y1 - 0.02, zc + z, 'x', 0.004);
  // elements between the stones, and two controls below
  board(g, bw - 0.03, 0.01, bd - 0.03, dark, 0, y1 - 0.09, zc);
  for (let i = 0; i < 3; i++) { const x = (i - 1) * bw * 0.28; bar(g, [[x, y1 - 0.08, zc - bd * 0.36], [x, y1 + 0.02, zc - bd * 0.33], [x, y1 + 0.02, zc + bd * 0.33], [x, y1 - 0.08, zc + bd * 0.36]], 0.005, metal('#5b4a42', 0.5), { seg: 22, round: 7 }); }
  pile(g, heap(bw - 0.095, bd - 0.095, y1 - 0.004, 0.05, 0.038), 5);
  for (const s of [-1, 1]) { drum(g, 0.021, 0.026, blackMetal(), s * 0.07, 0.115, zc + bd / 2 + 0.01, 'z', 28); board(g, 0.003, 0.016, 0.002, paint('#efece4'), s * 0.07, 0.117, zc + bd / 2 + 0.0235); }
  // the wooden guard around it, held off the wall
  const y = y1 - 0.1, X = w / 2 - 0.013;
  for (const yy of [y, y - 0.17]) {
    add(g, boxGeo(w, 0.055, 0.024, { r: 0.008, grain: 'x' }), m, 0, yy, d / 2 - 0.013);
    for (const s of [-1, 1]) add(g, boxGeo(0.024, 0.055, d - 0.026, { r: 0.008, grain: 'z' }), m, s * X, yy, -0.013);
  }
  for (const s of [-1, 1]) { board(g, 0.022, 0.24, 0.03, m, s * (X - 0.022), y - 0.205, d / 2 - 0.045, 'y'); board(g, 0.022, 0.24, 0.03, m, s * (X - 0.022), y - 0.205, -d / 2 + 0.016, 'y'); }
}

/** A cage of steel bars filled with stones from the floor up. */
export function pillarHeater({ g, w, d, h }: Piece) {
  const m = aspen(), S = Math.min(w, d) / 2, R = S - 0.075, black = blackMetal(), y0 = 0.1, y1 = h - 0.045;
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; disc(g, 0.018, 0.03, black, Math.cos(a) * R * 0.8, 0, Math.sin(a) * R * 0.8, 20); }
  disc(g, R, 0.075, black, 0, 0.026, 0, 56);
  drum(g, 0.017, 0.022, steel(), -0.04, 0.064, R, 'z', 24); drum(g, 0.017, 0.022, steel(), 0.04, 0.064, R, 'z', 24);
  // stones only where they are seen: around a dark core, and on top
  const list: Stone[] = [], r = 0.041, ring = R - 0.047, n = Math.max(6, Math.round((Math.PI * 2 * ring) / (r * 1.75))), lv = Math.max(3, Math.round((y1 - y0 - 0.03) / (r * 1.5)));
  for (let l = 0; l < lv; l++) for (let i = 0; i < n; i++) { const a = ((i + (l % 2) / 2) / n) * Math.PI * 2; list.push({ x: Math.cos(a) * ring, y: y0 + 0.032 + ((y1 - y0 - 0.03) / lv) * (l + 0.35), z: Math.sin(a) * ring, r }); }
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, q = i ? 0 : 1; list.push({ x: q ? 0 : Math.cos(a) * ring * 0.52, y: y1 - (q ? -0.012 : 0.006), z: q ? 0 : Math.sin(a) * ring * 0.52, r }); }
  disc(g, ring - 0.012, y1 - y0 - 0.05, paint('#1c1c1d', 0.95), 0, y0, 0, 28);
  pile(g, list, 9);
  const bars = Math.max(12, Math.round((Math.PI * 2 * R) / 0.058));
  for (let i = 0; i < bars; i++) { const a = (i / bars) * Math.PI * 2; rod(g, [Math.cos(a) * R, y0 - 0.01, Math.sin(a) * R], [Math.cos(a) * R, h - 0.02, Math.sin(a) * R], 0.0032, black); }
  const hoop = (y: number, rad: number, t: number, k: Mat) => bar(g, [...Array(24).keys()].map((i) => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * rad, y, Math.sin(a) * rad]; }), t, k, { closed: true, seg: 56, round: 8 });
  for (let i = 0; i < 4; i++) hoop(y0 + 0.02 + ((h - 0.03 - y0 - 0.02) / 3) * i, R + 0.003, i === 3 ? 0.0065 : 0.0042, black);
  // a round wooden guard on three arms
  const yg = h * 0.72, o = S - 0.014;
  slab(g, (() => { const s = new THREE.Shape(); s.absarc(0, 0, S, 0, Math.PI * 2, false); const q = new THREE.Path(); q.absarc(0, 0, S - 0.028, 0, Math.PI * 2, true); s.holes.push(q); return s; })(), 0.045, m, yg, 0.007, { curve: 40 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; rod(g, [Math.cos(a) * R, yg + 0.022, Math.sin(a) * R], [Math.cos(a) * o, yg + 0.022, Math.sin(a) * o], 0.005, black); }
}

/** A wood-burning stove with its stones around the flue; from its ceiling up the flue is in ../chimneys.ts. */
export function saunaStove({ g, w, d, h, floorHeight: H }: Piece) {
  const iron = skin(() => paint('#26272a', 0.6)), trim = blackMetal(), zf = d / 2 - 0.045, bh = h - 0.27;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) disc(g, 0.02, 0.11, trim, sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.08), 20, 0.015);
  add(g, boxGeo(w - 0.03, bh, d - 0.09, { r: 0.028 }), iron, 0, 0.1 + bh / 2, -0.01);
  // door: a frame, the fire behind the glass, a coiled grip and hinges
  const dw = w * 0.64, dh = bh * 0.62, y = 0.1 + bh * 0.5 + 0.015;
  add(g, boxGeo(dw, dh, 0.022, { r: 0.012 }), trim, 0, y, zf + 0.004);
  board(g, dw - 0.07, dh - 0.07, 0.003, fire(), 0, y - (dh - 0.07) / 2, zf + 0.0155);
  bar(g, [[dw / 2 - 0.018, y - 0.05, zf + 0.014], [dw / 2 - 0.018, y - 0.045, zf + 0.042], [dw / 2 - 0.018, y + 0.045, zf + 0.042], [dw / 2 - 0.018, y + 0.05, zf + 0.014]], 0.0065, metal('#aeb2b6', 0.3), { seg: 20 });
  for (const s of [-1, 1]) rod(g, [-dw / 2 - 0.004, y + s * dh * 0.32 - 0.02, zf + 0.008], [-dw / 2 - 0.004, y + s * dh * 0.32 + 0.02, zf + 0.008], 0.007, trim);
  board(g, dw * 0.8, 0.05, 0.014, trim, 0, 0.125, zf, 'x', 0.005); drum(g, 0.009, 0.02, metal('#aeb2b6', 0.3), 0, 0.15, zf + 0.014, 'z', 18);
  // the basket on top: bars on every side, stones up to its rim
  const y0 = 0.1 + bh, bw = w - 0.05, bd = d - 0.11, y1 = h - 0.03, zc = -0.01;
  for (const yy of [y0 + 0.02, (y0 + y1) / 2, y1]) bar(g, roundRect(bw, bd, 0.035).getPoints(5).slice(0, -1).map((q) => [q.x, yy, q.y + zc]), 0.0055, trim, { closed: true, seg: 56, round: 7 });
  const nx = Math.round(bw / 0.06), nz = Math.round(bd / 0.06);
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) { const x = -bw / 2 + 0.03 + ((bw - 0.06) / nx) * i; rod(g, [x, y0 - 0.01, zc + (s * bd) / 2], [x, y1, zc + (s * bd) / 2], 0.0036, trim); }
  for (let i = 0; i <= nz; i++) for (const s of [-1, 1]) { const z = zc - bd / 2 + 0.03 + ((bd - 0.06) / nz) * i; rod(g, [(s * bw) / 2, y0 - 0.01, z], [(s * bw) / 2, y1, z], 0.0036, trim); }
  const st = sub(g, 0, 0, -0.02), hh = (y1 - y0) / 2;
  pile(st, [0, 1].flatMap((l) => heap(bw - 0.05, bd - 0.05, y0 + 0.04 + l * hh * 0.86, l ? 0.05 : 0.03, 0.044, 0.06)), 13);
  const top = Math.max(1.2, PLAN.on ? 1.3 : H);
  disc(g, 0.06, top - y0, trim, 0, y0, -0.02, 32); disc(g, 0.067, 0.03, trim, 0, h + 0.12, -0.02, 32);
  if (!PLAN.on) disc(g, 0.11, 0.012, metal('#c3c7ca', 0.35), 0, H - 0.012, -0.02, 32);
}

// ---------------------------------------------------------------- things

/** A pail of staves with two hoops and a bail, water in it, and a ladle resting on its rim. */
export function bucket(p: Piece) {
  const { w, d, h } = p, m = aspen(), R = d / 2, g = sub(p.g, -w / 2 + R, elevation(p.f), 0), H = h * 0.66, hoop = brass();
  const n = 18, side = (t: number) => R * (0.8 + 0.2 * t) - 0.006;
  for (let i = 0; i < n; i++) {
    // each stave is flat, a little wider at the top
    const a = (i / n) * Math.PI * 2, s = sub(g, 0, 0, 0, -a), tilt = Math.atan((side(1) - side(0)) / H), ear = i === 0 || i === n / 2 ? 0.045 : 0;
    add(s, boxGeo(0.012, H + ear, (Math.PI * 2 * side(0.55)) / n - 0.0008, { r: 0.0025, grain: 'y', step: 0.08, warp: (q) => { q.z *= side(q.y / H + 0.5) / side(0.55); } }), m, (side(0) + side(1)) / 2 + (ear / 2) * Math.sin(tilt), (H + ear) / 2, 0, 0, 0, -tilt);
  }
  disc(g, side(0.05) - 0.004, 0.012, m, 0, 0.012, 0, 32); disc(g, side(0.74) - 0.005, 0.003, glass('#8fb4bd', 0.6), 0, H * 0.74, 0, 36);
  for (const t of [0.16, 0.8]) turned(g, [[side(t - 0.03) + 0.0066, H * (t - 0.03)], [side(t - 0.03) + 0.0082, H * (t - 0.03)], [side(t + 0.03) + 0.0082, H * (t + 0.03)], [side(t + 0.03) + 0.0066, H * (t + 0.03)]], hoop, 0, 0, 0, 48);
  const X = side(1) + 0.003, Y = H + 0.024;
  bar(g, [...Array(9).keys()].map((i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * X, Y + Math.sin(a) * (h - Y - 0.008) * 1.0, Math.sin(a) * 0.03]; }), 0.0042, hoop, { seg: 40, round: 8 });
  drum(g, 0.0115, 0.1, m, 0, h - 0.0115, 0.03, 'x', 18);
  // the ladle: its bowl in the pail, the long handle out over the rim
  const lx = -R * 0.12, ly = H * 0.86;
  add(g, vesselGeo([[0.022, 0], [0.036, 0.012], [0.041, 0.034], [0.041, 0.05]], 0.0025, { seg: 28 }), hoop, lx, ly - 0.03, 0.035);
  bar(g, [[lx + 0.04, ly + 0.012, 0.035], [R * 0.85, H + 0.014, 0.02], [w - R - 0.012, H + 0.052, 0.006]], (t) => 0.0062 + 0.0035 * t, m, { seg: 22, round: 10 });
}

export function headrest(p: Piece) {
  const g = sub(p.g, 0, elevation(p.f), 0), { w, d, h } = p, m = aspen(), n = 6;
  // the slats follow a curve that rises to the back and rolls over
  const at = (t: number): [number, number] => [d / 2 - 0.016 - t * (d - 0.05), 0.022 + (h - 0.04) * Math.sin(t * 0.92 * Math.PI * 0.5) ** 1.5];
  for (let i = 0; i < n; i++) { const t = i / (n - 1), [z, y] = at(t), [z2, y2] = at(Math.min(1, t + 0.05)), [z1, y1] = at(Math.max(0, t - 0.05)); add(g, boxGeo(w, 0.014, 0.042, { r: 0.0055, grain: 'x' }), m, 0, y + 0.004, z, Math.atan2(y2 - y1, z1 - z2)); }
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.06), sh = new THREE.Shape(); sh.moveTo(-d / 2 + 0.03, 0); sh.lineTo(d / 2 - 0.006, 0);
    for (let i = 0; i <= 12; i++) { const [z, y] = at(i / 12); sh.lineTo(z, Math.max(0.004, y - 0.005)); }
    sh.closePath();
    const e = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }); e.rotateY(-Math.PI / 2); add(g, e, m, x + 0.01, 0, 0);
  }
}

/** A half round shade of slats around a warm light. */
export function saunaLight(p: Piece) {
  const g = sub(p.g, 0, elevation(p.f), -p.d / 2), { w, d, h } = p, m = aspen(), n = 9;
  board(g, w * 0.86, h * 0.9, 0.012, m, 0, h * 0.05, 0.006, 'x', 0.004);
  const rib = (y: number) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + 0.012, 0.002); s.lineTo(w / 2 - 0.012, 0.002); for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI; s.lineTo(Math.cos(a) * (w / 2 - 0.012), Math.sin(a) * (d - 0.012) + 0.002); } slab(g, s, 0.012, m, y, 0.002); };
  rib(0.025); rib(h - 0.037);
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI, x = Math.cos(a) * (w / 2 - 0.007), z = Math.sin(a) * (d - 0.007); add(g, boxGeo(0.03, h, 0.01, { r: 0.0035, grain: 'y' }), m, x, h / 2, z, 0, Math.atan2(Math.cos(a) / (w / 2), Math.sin(a) / d), 0); }
  const b = ball(g, 0.045, glow('#ffc27a', 1.5), 0, h / 2, d * 0.45); b.scale.set(1, 1.5, 0.9);
}

const dial = (key: string, unit: string, from: number, to: number, value: number) => picture(`sauna${key}`, 256, 256, (c) => {
  c.fillStyle = '#f6f1e6'; c.fillRect(0, 0, 256, 256);
  const at = (v: number) => Math.PI * (0.75 + (1.5 * (v - from)) / (to - from));
  c.lineWidth = 13;
  for (const [a, b, col] of (unit === '°C' ? [[0, 60, '#9fb4b8'], [60, 100, '#d08a45'], [100, 120, '#b4452f']] : [[0, 20, '#cdbb97'], [20, 60, '#7fa3a8'], [60, 100, '#53787f']]) as [number, number, string][]) { c.strokeStyle = col; c.beginPath(); c.arc(128, 128, 99, at(a), at(b)); c.stroke(); }
  c.fillStyle = c.strokeStyle = '#2b2622'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 21px sans-serif';
  for (let v = from; v <= to; v += 10) { const a = at(v), big = v % 20 === 0; c.lineWidth = big ? 4 : 2; c.beginPath(); c.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90); c.lineTo(128 + Math.cos(a) * (big ? 76 : 82), 128 + Math.sin(a) * (big ? 76 : 82)); c.stroke(); if (big) c.fillText(String(v), 128 + Math.cos(a) * 58, 128 + Math.sin(a) * 58); }
  c.font = '600 24px sans-serif'; c.fillText(unit, 128, 194);
  const a = at(value); c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(128 - Math.cos(a) * 18, 128 - Math.sin(a) * 18); c.lineTo(128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80); c.stroke(); c.beginPath(); c.arc(128, 128, 9, 0, 7); c.fill();
}, { roughness: 0.5 });

export function gauge(p: Piece) {
  const g = sub(p.g, 0, elevation(p.f), -p.d / 2), { w, d, h } = p, m = aspen(), R = Math.min(h * 0.38, w * 0.21);
  add(g, boxGeo(w, h, d * 0.5, { r: 0.007, grain: 'x' }), m, 0, h / 2, d * 0.25);
  for (const s of [-1, 1]) {
    const x = s * w * 0.24, face = add(g, new THREE.CircleGeometry(R * 0.93, 40), dial(s < 0 ? 'temp' : 'damp', s < 0 ? '°C' : '%', 0, s < 0 ? 120 : 100, s < 0 ? 84 : 22), x, h / 2, d * 0.5 + 0.0065);
    face.castShadow = false;
    drum(g, R * 0.98, 0.006, paint('#2b2622'), x, h / 2, d * 0.5 + 0.002, 'z', 40);
    add(g, new THREE.TorusGeometry(R * 0.96, 0.0042, 10, 48), brass(), x, h / 2, d * 0.5 + 0.007);
  }
}

/** Fifteen minutes of sand between two blocks, on a wooden plate. */
export function sandTimer(p: Piece) {
  const g = sub(p.g, 0, elevation(p.f), -p.d / 2), { w, d, h } = p, m = aspen(), z = d * 0.58, R = Math.min(w * 0.3, d * 0.34), b = 0.022, H = h - 0.07;
  add(g, boxGeo(w, h, 0.012, { r: 0.005, grain: 'y' }), m, 0, h / 2, 0.006);
  for (const y of [0.035, h - 0.035 - b]) board(g, w * 0.78, b, d - 0.014, m, 0, y, d / 2 + 0.004, 'x', 0.006);
  const y0 = 0.035 + b, L = H - 2 * b, bulb: [number, number][] = [[0, 0], [R * 0.9, 0.001], [R, 0.012], [R, L * 0.3], [R * 0.6, L * 0.43], [0.0035, L * 0.5], [R * 0.6, L * 0.57], [R, L * 0.7], [R, L - 0.012], [R * 0.9, L - 0.001], [0, L]];
  const sand = paint('#c4683c', 0.95);
  turned(g, [[0, 0.002], [R * 0.93, 0.002], [R * 0.93, L * 0.14], [0, L * 0.22]], sand, 0, y0, z, 24);
  turned(g, [[0.002, L * 0.51], [R * 0.56, L * 0.58], [R * 0.82, L * 0.65], [0, L * 0.63]], sand, 0, y0, z, 24);
  rod(g, [0, y0 + L * 0.2, z], [0, y0 + L * 0.52, z], 0.0008, sand);
  turned(g, bulb, glass('#e4eef0', 0.24), 0, y0, z, 32);
}
