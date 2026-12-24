// The openings for stairs in the 3D views (stairwells.ts): the hole in a floor or ceiling, its sides, and the railing around it.

import * as THREE from 'three';
import { ball, blackMetal, rod, wf } from './furn/kit';
import { SLAB, type Floor, type Pt } from './model';
import { guardOf, within, type Well } from './stairwells';

type Vert = number[];

/** Cuts the openings out of a shape that lies in the frame of the floor (y up): what is inside goes, straight down through it. */
export function cutWells(geo: THREE.BufferGeometry, wells: Well[]): THREE.BufferGeometry {
  if (!wells.length) return geo;
  const g = geo.index ? geo.toNonIndexed() : geo, names = Object.keys(g.attributes), at = names.map((n) => g.attributes[n] as THREE.BufferAttribute);
  const size = at.map((a) => a.itemSize), p0 = size.slice(0, names.indexOf('position')).reduce((s, v) => s + v, 0);
  let tris: Vert[][] = [];
  for (let i = 0; i < at[0].count; i++) {
    const v = at.flatMap((a) => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k)));
    if (i % 3) tris[tris.length - 1].push(v); else tris.push([v]);
  }
  for (const w of wells) for (const part of w.parts) tris = tris.flatMap((t) => outside(t, part, p0));
  const flat = tris.flat(), out = new THREE.BufferGeometry();
  let o = 0;
  names.forEach((n, i) => { const from = o; o += size[i]; out.setAttribute(n, new THREE.Float32BufferAttribute(flat.flatMap((v) => v.slice(from, from + size[i])), size[i])); });
  if (geo !== g) g.dispose();
  geo.dispose();
  return out;
}

/** What is left of a triangle outside a convex outline: edge by edge, the piece beyond it comes off. */
function outside(tri: Vert[], part: Pt[], p0: number): Vert[][] {
  const n = part.length, area = part.reduce((s, p, i) => s + p.x * part[(i + 1) % n].y - part[(i + 1) % n].x * p.y, 0), sign = area > 0 ? 1 : -1;
  const out: Vert[][] = [];
  let rest = tri;
  for (let i = 0; i < n && rest.length; i++) {
    const a = part[i], b = part[(i + 1) % n], L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    /** How far a point is inside this edge. */
    const inside = (v: Vert) => (((b.x - a.x) * (v[p0 + 2] - a.y) - (b.y - a.y) * (v[p0] - a.x)) / L) * sign;
    const far: Vert[] = [], near: Vert[] = [];
    rest.forEach((v, k) => {
      const w = rest[(k + 1) % rest.length], d = inside(v), e = inside(w);
      if (d >= -1e-6) near.push(v);
      if (d <= 1e-6) far.push(v);
      if ((d > 1e-6 && e < -1e-6) || (d < -1e-6 && e > 1e-6)) { const t = d / (d - e), m = v.map((x, j) => x + (w[j] - x) * t); near.push(m); far.push(m); }
    });
    if (rest.every((v) => inside(v) <= 1e-6)) return [tri];
    for (let k = 2; k < far.length; k++) out.push([far[0], far[k - 1], far[k]]);
    rest = near;
  }
  return out;
}

/** The sides of an opening through the floor, where there is floor (`foot`), and the railing around it. */
export function buildWell(f: Floor, w: Well, foot: Pt[] | null): THREE.Group {
  const g = new THREE.Group(), pos: number[] = [];
  if (foot) w.poly.forEach((a, i) => {
    const b = w.poly[(i + 1) % w.poly.length];
    for (const [s, e] of within(a, b, [foot])) {
      const p = [a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s], q = [a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e], y0 = 0.003, y1 = -SLAB - 0.002;
      pos.push(p[0], y0, p[1], q[0], y0, q[1], q[0], y1, q[1], p[0], y0, p[1], q[0], y1, q[1], p[0], y1, p[1]);
    }
  });
  if (pos.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, lining);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  const wood = wf('oak'), metal = blackMetal(), H = 0.95;
  for (const [a, b] of guardOf(f, w)) {
    const L = Math.hypot(b.x - a.x, b.y - a.y), k = Math.max(1, Math.ceil(L / 0.11)); // never more than 11 cm apart
    for (let i = 0; i <= k; i++) { const x = a.x + ((b.x - a.x) * i) / k, z = a.y + ((b.y - a.y) * i) / k; rod(g, [x, 0, z], [x, H, z], i % k ? 0.0075 : 0.014, metal); }
    rod(g, [a.x, H, a.y], [b.x, H, b.y], 0.022, wood);
    for (const p of [a, b]) ball(g, 0.022, wood, p.x, H, p.y);
  }
  return g;
}
const lining = new THREE.MeshStandardMaterial({ color: '#f1eee8', roughness: 0.8, side: THREE.DoubleSide });
