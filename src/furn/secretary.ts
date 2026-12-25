import * as THREE from 'three';
import { caseDepth, SECRETARY, topDepth } from '../secretary';
import { notebook } from './bedroom';
import { knob, mug, shelfPlant, stack, twigs, vase } from './decor';
import { add, board, brass, ceramic, disc, legs, paint, roundRect, slabGeo, sub, wf, type Mat, type Parent } from './kit';
import type { Piece } from './piece';

/** A letter or a card standing in a compartment, leaning a little. */
const letter = (g: Parent, w: number, h: number, c: string, x: number, y: number, z: number, lean: number) => add(g, new THREE.BoxGeometry(w, h, 0.0015), paint(c, 0.9), x, y + h / 2, z, -0.12, 0, lean);

/** Brass keyhole plate with its key, on a face that looks along +z. */
function lock(g: Parent, x: number, y: number, z: number) {
  const m = brass(), plate = slabGeo(roundRect(0.018, 0.034, 0.009), 0.002, 0.0006);
  plate.rotateX(Math.PI / 2);
  add(g, plate, m, x, y, z);
  const shank = new THREE.CylinderGeometry(0.0022, 0.0022, 0.018, 10).rotateX(Math.PI / 2);
  add(g, shank, m, x, y, z + 0.01);
  add(g, new THREE.TorusGeometry(0.0085, 0.002, 8, 20).rotateY(Math.PI / 2), m, x, y, z + 0.026);
}

/**
 * Secretary desk in the Scandinavian manner of the 1950s and 60s: tapered legs, a case with two drawers, and over them a
 * slanted front that folds down onto two pull-out supports, with small drawers and letter compartments behind it.
 */
export function secretary({ g, f, w, d, h }: Piece) {
  const m = wf('walnut'), brs = brass(), S = SECRETARY, t = S.side, desk = S.desk, under = S.under;
  const open = !!f.down, deep = caseDepth(f), top = topDepth(f), back = -d / 2, front = back + deep, mid = (back + front) / 2;
  const T = 0.018, iw = w - 2 * t, lid = h - T, rise = lid - desk, run = deep - top;

  // legs, with a rail between them under the case
  legs(sub(g, 0, 0, mid), w, deep, under + 0.004, m, { r: 0.0195, r1: 0.0115, inset: 0.055, splay: 0.05 });
  for (const s of [-1, 1]) board(g, w - 0.15, 0.03, 0.016, m, 0, under - 0.03, mid + s * (deep / 2 - 0.055), 'x', 0.004);

  // sides: one board each, cut along the slant
  const cut = new THREE.Shape([[under, back], [lid, back], [lid, back + top], [desk, front], [under, front]].map(([a, b]) => new THREE.Vector2(a, b)));
  for (const s of [-1, 1]) add(g, slabGeo(cut, t, 0.0015).rotateZ(Math.PI / 2), m, s * (w / 2 - t / 2) + t / 2, 0, 0);
  board(g, w, T, top + 0.004, m, 0, lid, back + top / 2 + 0.002, 'x', 0.004);
  board(g, iw, T, deep - 0.004, m, 0, under, mid - 0.002); // bottom of the case
  board(g, iw, T, deep - 0.001, m, 0, desk - T, mid); // writing surface
  board(g, iw, lid - under - T, 0.008, m, 0, under + T, back + 0.008, 'x', 0.001);

  // the supports of the leaf, in slots beside the drawers
  const y0 = under + T, dh = desk - T - y0, sw = 0.02, out = open ? Math.min(0.25, d - deep - 0.05) : 0;
  for (const s of [-1, 1]) {
    const x = s * (iw / 2 - sw / 2 - 0.0015);
    board(g, sw, dh - 0.004, deep * 0.8, m, x, y0 + 0.002, front - deep * 0.4 - 0.001 + out, 'z', 0.002);
    knob(g, x, y0 + dh / 2, front - 0.001 + out, brs, 0.006);
  }
  // two drawers in a dark gap
  const dw = iw - 2 * (sw + 0.003), half = dw / 2;
  board(g, dw, dh, 0.004, paint('#1d1612', 0.95), 0, y0, front - 0.022, 'x', 0.0005);
  for (const s of [-1, 1]) {
    board(g, half - 0.0035, dh - 0.005, 0.018, m, (s * half) / 2, y0 + 0.0025, front - 0.01, 'x', 0.002);
    knob(g, (s * half) / 2, y0 + dh / 2, front - 0.001, brs, 0.011);
  }

  // the leaf: turned about its hinge, from lying level in front of the desk to closing the slant
  const long = open ? d - deep : Math.hypot(rise, run), leaf = new THREE.Group();
  leaf.position.set(0, desk, front);
  leaf.rotation.x = open ? Math.PI : Math.atan2(rise, run);
  g.add(leaf);
  // in the leaf's own frame its outside looks along +y closed and down when open, and it runs along -z from the hinge
  buildLeaf(leaf, iw - 0.003, long, m, open);
  if (open) for (const s of [-1, 1]) board(g, 0.045, 0.0012, 0.024, brs, s * iw * 0.36, desk - 0.0004, front, 'x', 0.0004);
  if (!open) return dressTop(g, w, h, back, top);

  inside(g, iw, desk, rise, back + 0.012, Math.min(0.18, top - 0.035), m, !f.bare);
  // someone was writing
  notebook(sub(g, w * 0.02, desk, front + 0.1, 0.1), 0, 0, 0, paint('#7a3b2a', 0.6));
  mug(g, w * 0.3, desk, front + 0.03, '#c9bda8', 2.4);
  dressTop(g, w, h, back, top);
}

function buildLeaf(leaf: Parent, w: number, long: number, m: Mat, open: boolean) {
  const t = 0.018;
  // a frame with its grain across at the ends keeps such a leaf flat
  const end = 0.045, z = -long / 2 - 0.0005;
  for (const s of [-1, 1]) board(leaf, end, t, long - 0.002, m, s * (w / 2 - end / 2), open ? 0 : -t, z, 'z', 0.002);
  board(leaf, w - 2 * end - 0.0008, t, long - 0.002, m, 0, open ? 0 : -t, z, 'x', 0.002);
  const face = sub(leaf, 0, open ? t : 0, -long + 0.045);
  face.rotation.x = -Math.PI / 2;
  lock(face, 0, 0, 0);
}

/** Behind the leaf: two small drawers on each side with a pigeonhole over them, and between them letters under a long shelf. */
function inside(g: Parent, w: number, y: number, high: number, back: number, deep: number, m: Mat, letters: boolean) {
  const t = 0.008, z = back + deep / 2, bay = w * 0.25, dh = 0.062, dark = paint('#2a1f18', 0.95), front = back + deep;
  const up = 2 * dh + t, mid = w / 2 - bay;
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - bay / 2);
    board(g, t, high, deep, m, s * mid, y, z, 'y', 0.001);
    board(g, bay - t, t, deep, m, x, y + up, z, 'x', 0.001);
    board(g, bay - t, up, 0.003, dark, x, y, front - 0.016, 'x', 0.0005);
    for (const k of [0, 1]) {
      board(g, bay - t - 0.003, dh - 0.003, 0.012, m, x, y + 0.002 + k * (dh + 0.001), front - 0.008, 'x', 0.0015);
      knob(g, x, y + dh / 2 + k * (dh + 0.001), front - 0.002, brass(), 0.0065);
    }
  }
  const shelf = high * 0.68, n = 4, bw = (2 * mid - t) / n;
  board(g, 2 * mid - t, t, deep, m, 0, y + shelf, z, 'x', 0.001);
  for (let i = 1; i < n; i++) board(g, 0.006, shelf, deep - 0.012, m, -mid + t / 2 + bw * i, y, z - 0.006, 'y', 0.001);
  if (!letters) return;
  const papers = ['#efe6d2', '#d9c7a4', '#f6f2e8', '#c9d3d6', '#e8d4c4'];
  for (let i = 0; i < n; i++) for (let k = 0; k < 2 + (i % 3); k++)
    letter(g, bw * (0.62 + 0.08 * ((i + k) % 3)), shelf * (0.62 + 0.09 * ((i * 2 + k) % 4)), papers[(i * 2 + k) % 5], -mid + t / 2 + bw * (i + 0.5) + (k - 1) * 0.003, y + 0.002, front - deep * (0.25 + k * 0.12), ((i + k) % 3 - 1) * 0.03);
  // writing paper and envelopes lying in the pigeonholes
  for (const [x, a, k, c] of [[-0.08, 0.2, 3, 0], [0.11, 0.15, 2, 3], [-w / 2 + bay / 2, 0.14, 2, 1], [w / 2 - bay / 2, 0.13, 3, 2]] as const) {
    const at = Math.abs(x) > mid ? up + t : shelf + t;
    for (let i = 0; i < k; i++) board(g, a - i * 0.006, 0.006, deep * 0.72, paint(papers[(c + i) % 5], 0.9), x + i * 0.003, y + at + i * 0.0062, z + 0.004, 'x', 0.001);
  }
  disc(g, 0.013, 0.03, paint('#2f3e52', 0.25), w / 2 - bay - 0.03, y + shelf + t, z + 0.04, 20); // ink
}

/** What stands on the narrow top. */
function dressTop(g: Parent, w: number, h: number, back: number, top: number) {
  const z = back + top / 2;
  stack(g, -w * 0.27, h, z, 3, 11, 0.2, 0.15);
  vase(g, w * 0.3, h, z, 0.17, ceramic('#51666f'), 0.9); twigs(g, w * 0.3, h + 0.15, z, 0.24, 6);
  shelfPlant(g, w * 0.06, h, z, 0.045, 4);
}
