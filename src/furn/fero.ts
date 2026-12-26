// Homary's Fero pieces, after their product photos and size drawings: an extendable TV stand and a block coffee table,
// both walnut veneer on MDF. No handles: a groove runs over the drawers, to pull them by the top of their front.

import * as THREE from 'three';
import { add, board, brass, ceramic, clay, paint, type Mat, type Parent } from './kit';
import { bowl, books, stack, twigs, vase } from './decor';
import { applyPbr } from '../pbr';
import { FERO } from '../shops';

type Size = { w: number; d: number; h: number };
type XY = [x: number, y: number];

const veneers = new Map<number, THREE.Material>();
/** Their walnut, matched to the photos: a mid brown, less red than the app's own. `k` darkens it, for what lies deep in a groove. */
function walnut(k = 1): Mat {
  let m = veneers.get(k);
  if (!m) veneers.set(k, m = applyPbr(new THREE.MeshStandardMaterial({ color: '#76503c', roughness: 0.55 }), 'veneer-walnut', { exact: new THREE.Color(0.6 * k, 0.53 * k, 0.53 * k) }));
  return m;
}
const dark = () => paint('#1c1512', 0.9);

let grainAt = 0;
/** A board standing in the x-y plane, `t` thick with its front at z, cut to the outline `pts`; the grain runs along x, or up. */
function cut(g: Parent, pts: XY[], t: number, m: Mat, z: number, up = false) {
  const b = 0.001, s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - 2 * b, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1 });
  const p = geo.getAttribute('position'), n = geo.getAttribute('normal'), uv = geo.getAttribute('uv'), off = (grainAt = (grainAt + 0.377) % 7);
  for (let i = 0; i < p.count; i++) {
    // the grain is along v on every face it lies in
    const x = p.getX(i), y = p.getY(i), q = p.getZ(i), face = Math.abs(n.getZ(i)) > 0.5, flat = Math.abs(n.getY(i)) > 0.7;
    if (face) uv.setXY(i, (up ? x : y) + off, (up ? y : x) + off);
    else if (flat) uv.setXY(i, q + off, x + off);
    else uv.setXY(i, q + off, y + off);
  }
  return add(g, geo, m, 0, 0, z - t + b);
}

/**
 * The stand: a long top on a cabinet with a slanted side, joined below by a base board, and a lower cabinet with a
 * slanted end that slides out from between them. Two short posts carry the free end of the top on the lower cabinet.
 */
export function feroStand(g: THREE.Group, { w, d, h }: Size) {
  const m = walnut(), F = FERO, X0 = -w / 2, X1 = w / 2, front = d / 2, t = F.side, gap = 0.0025;
  const deck = h - F.board; // underside of the top
  /** Where a slanted side is at height y, when it is at x on the floor side (y = F.board). */
  const lean = (x: number, y: number) => x - (y - F.board) * F.lean;

  // the part that stays: top, base board, the cabinet on the right
  board(g, F.top, F.board, d, m, X1 - F.top / 2, deck, 0, 'x', 0.0015);
  board(g, F.base, F.board, d - 0.002, m, X1 - F.base / 2, 0, 0, 'x', 0.0015);
  const c0 = X1 - F.cabinet; // the foot of its slanted side
  board(g, t, deck - F.board, d - 0.002, m, X1 - t / 2, F.board, 0, 'y', 0.001);
  cut(g, [[c0, F.board], [c0 + t, F.board], [lean(c0, deck) + t, deck], [lean(c0, deck), deck]], d - 0.002, m, front - 0.001, true);
  drawers(g, m, { y0: F.board, y1: deck, left: (y) => lean(c0, y) + t, right: () => X1 - t, front, splits: [], gap, groove: 0.02 });

  // the part that slides: a box with its own top and bottom, on two feet at its far end
  const y0 = F.board + 0.001, y1 = F.low, e = X0 + F.slide, end = (y: number) => lean(e, y);
  const deep = d - 0.004, f = front - 0.002;
  cut(g, [[X0, y1 - t], [end(y1 - t), y1 - t], [end(y1), y1], [X0, y1]], deep, m, f);
  cut(g, [[X0, y0], [end(y0), y0], [end(y0 + t), y0 + t], [X0, y0 + t]], deep, m, f);
  board(g, t, y1 - y0 - 2 * t, deep, m, X0 + t / 2, y0 + t, 0, 'y', 0.001);
  cut(g, [[end(y0 + t) - t, y0 + t], [end(y0 + t), y0 + t], [end(y1 - t), y1 - t], [end(y1 - t) - t, y1 - t]], deep, m, f, true);
  drawers(g, m, { y0: y0 + t, y1: y1 - t, left: () => X0 + t, right: (y) => end(y) - t, front: f, splits: [X0 + F.split], gap, groove: 0.02 });
  for (const z of [-1, 1]) board(g, 0.06, y0, 0.05, m, X0 + 0.068, 0, z * (d / 2 - 0.045), 'x', 0.001);

  // posts under the free end of the top; they slide over the lower cabinet
  const px = X1 - F.top + 0.06;
  for (const z of [-1, 1]) board(g, 0.05, deck - F.low, 0.03, m, px, F.low, z * (d / 2 - 0.04), 'y', 0.001);

  // things on it, clear of where a television goes
  vase(g, X1 - 0.13, h, -0.02, 0.17, clay('#2c2a29'), 1); twigs(g, X1 - 0.13, h + 0.14, -0.02, 0.26, 6);
  const open = X1 - F.top - X0;
  if (open > 0.35) stack(g, X0 + open * 0.4, F.low, 0.02, 2, 3, 0.26, 0.19);
  if (open > 0.75) vase(g, X0 + open * 0.75, F.low, -0.03, 0.15, ceramic('#eee9e0'), 1);
  const from = e + 0.02, to = lean(c0, deck);
  if (to - from > 0.35) books(g, from, from + Math.min(0.24, (to - from) * 0.4), F.board, -0.04, 0.26, 0.2, 17);
  if (to - from > 0.6) { const pile = stack(g, to - 0.2, F.board, 0.02, 2, 9, 0.27, 0.2); bowl(g, 0.06, 0.05, brass(), to - 0.2, pile, 0.02); }
}

/** The fronts in an opening between two sides that may slant, under a groove with a rail set back in it. */
function drawers(g: Parent, m: Mat, o: { y0: number; y1: number; left: (y: number) => number; right: (y: number) => number; front: number; splits: number[]; gap: number; groove: number; /** Drawers on the other side too, so no back; and more light gets into the groove. */ through?: boolean }) {
  const { y0, y1, left, right, front, gap } = o, T = 0.018, top = y1 - o.groove, inside = 0.026;
  const quad = (a: (y: number) => number, b: (y: number) => number, lo: number, hi: number): XY[] => [[a(lo), lo], [b(lo), lo], [b(hi), hi], [a(hi), hi]];
  // what shows in the gaps, and what closes the box at the back
  cut(g, quad(left, right, y0, top + 0.003), 0.004, dark(), front - T - 0.002);
  if (!o.through) cut(g, quad(left, right, y0, y1), 0.006, m, -front + 0.012);
  // the rail in the groove, and the dark over the edge of the drawers
  cut(g, quad(left, right, top - 0.03, y1), 0.012, walnut(o.through ? 0.7 : 0.45), front - inside);
  const xs = [left, ...o.splits.map((x) => () => x), right];
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i], b = xs[i + 1];
    cut(g, quad((y) => a(y) + (i ? gap / 2 : gap), (y) => b(y) - (i + 2 < xs.length ? gap / 2 : gap), y0 + gap, top), T, m, front - 0.001);
  }
}

/** The coffee table: a closed block on a plinth set back all round, with two drawers on each long side. */
export function feroTable(g: THREE.Group, { w, d, h }: Size) {
  const m = walnut(), t = 0.015, foot = 0.053, inset = 0.034, gap = 0.0025, x = w / 2 - t;
  board(g, w - 2 * inset, foot, d - 2 * inset, m, 0, 0, 0, 'x', 0.001);
  board(g, w, t, d, m, 0, foot, 0, 'x', 0.001);
  board(g, w, t, d, m, 0, h - t, 0, 'x', 0.001);
  for (const s of [-1, 1]) {
    board(g, t, h - foot - 2 * t, d, m, s * (w - t) / 2, foot + t, 0, 'y', 0.001);
    const side = new THREE.Group();
    if (s < 0) side.rotation.y = Math.PI;
    g.add(side);
    drawers(side, m, { y0: foot + t, y1: h - t, left: () => -x, right: () => x, front: d / 2, splits: [0], gap, groove: 0.036, through: true });
  }
  stack(g, -w * 0.2, h, d * 0.05, 2, 6, 0.27, 0.2);
  bowl(g, 0.13, 0.07, clay('#2c2a29'), w * 0.2, h, -d * 0.06);
}
