// Railings in the 3D views, in the same frame as walls: x along the wall, y up, z across it.

import * as THREE from 'three';
import { add, bake, blackMetal, board, paint, steel, sub, wood, type Mat, type Parent } from './furn/kit';
import { wallDir, wallLen, wallSolidSpans, type Floor, type Rail, type Wall } from './model';
import { railInset, railJoins } from './railings';
import type { WallMaterials } from './three-walls';

const POST = 0.044;

export function buildRailing(f: Floor, w: Wall, mats: WallMaterials, openAngle: number): THREE.Group | null {
  const L = wallLen(w), rail = w.rail!;
  if (L < 0.01) return null;
  const d = wallDir(w), g = new THREE.Group(), out = new THREE.Group();
  out.position.set(w.a.x, 0, w.a.y); out.rotation.y = -Math.atan2(d.y, d.x);
  const solid = rail.style === 'parapet', z = w.thickness / 2;
  const end = (k: 'a' | 'b') => railInset(f, w, k) || (solid && railJoins(f, w, k) ? 0.0012 - z : 0);
  const x0 = end('a'), x1 = L - end('b');
  const { spans, holes } = wallSolidSpans(f, w);
  for (const [s, e] of spans) {
    const a = s < 1e-3 ? x0 : Math.max(s, x0), b = e > L - 1e-3 ? x1 : Math.min(e, x1);
    if (b - a < 0.03) continue;
    if (solid) parapet(g, a, b, rail.height, w.thickness, w.exterior ? mats.facade : mats.inner);
    else section(g, a, b, rail, mats.glass);
  }
  // doors in a railing are gates; the other openings are left open
  for (const { o, s, e } of holes) {
    if (o.kind !== 'door' && o.kind !== 'double') continue;
    const side = o.side ?? 1, A = (openAngle * Math.PI) / 180, gate: Rail = solid ? { ...rail, style: 'bars' } : rail;
    const leaves: [number, number][] = o.kind === 'double' ? [[s, 1], [e, -1]] : [[o.hinge === 'b' ? e : s, o.hinge === 'b' ? -1 : 1]];
    const lw = (e - s) / leaves.length - 0.01;
    for (const [hx, dir] of leaves) section(sub(g, hx + dir * 0.005, 0, 0, -Math.atan2(Math.sin(A) * side, Math.cos(A) * dir)), 0, lw, gate, mats.glass);
  }
  out.add(bake(g));
  return out;
}

const metalOf = (r: Rail): Mat => (r.color === 'white' ? paint('#f3f1ec', 0.45) : r.color === 'steel' ? steel() : blackMetal());

function parapet(g: Parent, a: number, b: number, h: number, t: number, m: THREE.Material) {
  const cap = 0.04, w = b - a, y = h - cap, geo = new THREE.BoxGeometry(w, y, t), uv = geo.getAttribute('uv');
  // texture coordinates in metres, so brick and boards keep their size
  const size = [[t, y], [t, y], [w, t], [w, t], [w, y], [w, y]];
  for (let i = 0; i < uv.count; i++) { const [su, sv] = size[i >> 2]; uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); }
  add(g, geo, m, (a + b) / 2, y / 2, 0);
  board(g, w, cap, t + 0.04, paint('#d8d5ce', 0.75), (a + b) / 2, y, 0, 'x', 0.006);
}

/** A straight run of railing between two end posts. */
function section(g: Parent, a: number, b: number, rail: Rail, glass: THREE.Material) {
  const m = metalOf(rail), h = rail.height, W = b - a, mid = (a + b) / 2, top = h - 0.035, foot = 0.08;
  const n = Math.max(1, Math.ceil(W / (rail.style === 'glass' ? 1.2 : 1.5)));
  const post = (i: number) => a + POST / 2 + ((W - POST) * i) / n;
  for (let i = 0; i <= n; i++) {
    board(g, POST, top, POST, m, post(i), 0, 0, 'y', 0.003);
    board(g, 0.085, 0.008, 0.085, m, post(i), 0, 0, 'x', 0.002);
  }
  board(g, W + 0.012, 0.035, 0.06, rail.style === 'wood' ? wood('oak') : m, mid, top, 0, 'x', 0.006);
  if (rail.style !== 'glass') board(g, W - POST, 0.028, 0.03, m, mid, foot, 0, 'x', 0.003);
  if (rail.style === 'wood') board(g, W - POST, 0.028, 0.03, m, mid, top - 0.08, 0, 'x', 0.003);
  for (let i = 0; i < n; i++) {
    const p = post(i) + POST / 2, q = post(i + 1) - POST / 2, w = q - p, c = (p + q) / 2;
    if (w < 0.02) continue;
    if (rail.style === 'bars') {
      // never more than 11 cm apart, as the building rules ask
      const k = Math.ceil(w / 0.11);
      for (let j = 1; j < k; j++) add(g, new THREE.CylinderGeometry(0.007, 0.007, top - foot, 10, 1), m, p + (w * j) / k, (top + foot) / 2, 0);
    } else if (rail.style === 'rails') {
      const k = Math.max(2, Math.round((top - foot) / 0.12));
      for (let j = 1; j < k; j++) { const r = add(g, new THREE.CylinderGeometry(0.007, 0.007, w, 10, 1), m, c, foot + ((top - foot) * j) / k, 0); r.rotation.z = Math.PI / 2; }
    } else if (rail.style === 'wood') {
      const k = Math.max(1, Math.round(w / 0.1)), u = w / k;
      for (let j = 0; j < k; j++) board(g, u - 0.014, top - foot - 0.02, 0.02, wood('oak'), p + u * (j + 0.5), foot - 0.01, 0.026, 'y', 0.003);
    } else board(g, w - 0.02, top - 0.09, 0.012, glass, c, 0.06, 0).castShadow = false;
  }
}
