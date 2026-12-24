// Walls, doors and windows of the 3D views. Each wall is modelled in its own frame: x runs along the wall
// from its start, y up, and z across it (+z is the side wallNormal points to).

import * as THREE from 'three';
import { bake, bar, board, chrome, disc, drum, enamel, metal, paint, rod, sub } from './furn/kit';
import { buildRailing } from './three-rails';
import { endpointConnected, pointInPoly, wallDir, wallLen, wallNormal, wallSolidSpans, type Floor, type Opening, type Pt, type Wall } from './model';

export interface WallMaterials { facade: THREE.Material; inner: THREE.Material; cap: THREE.Material; glass: THREE.Material }

const white = () => paint('#f3f1ec', 0.42);
const dark = () => paint('#34373a', 0.45);

/** Flat rectangles gathered into one mesh, with texture coordinates in metres. */
class Quads {
  private p: number[] = []; private u: number[] = []; private i: number[] = [];
  add(a: number[], b: number[], c: number[], d: number[], w: number, h: number) {
    const k = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d); this.u.push(0, 0, w, 0, w, h, 0, h); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  mesh(m: THREE.Material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i);
    g.computeVertexNormals();
    return solid(new THREE.Mesh(g, m));
  }
}
const solid = (m: THREE.Mesh) => { m.castShadow = m.receiveShadow = true; return m; };

export function buildWall(f: Floor, w: Wall, H: number, foot: Pt[] | null, mats: WallMaterials, openAngle: number): THREE.Group | null {
  const L = wallLen(w);
  if (L < 0.01) return null;
  if (w.rail) return buildRailing(f, w, mats, openAngle);
  const d = wallDir(w), n = wallNormal(w), t = w.thickness, z = t / 2;
  const out = new THREE.Group();
  out.position.set(w.a.x, 0, w.a.y); out.rotation.y = -Math.atan2(d.y, d.x);
  // which side faces outside?
  const mid = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
  const outside = (k: number) => !!(w.exterior && foot) && !pointInPoly({ x: mid.x + n.x * k, y: mid.y + n.y * k }, foot);
  const posOut = outside(z + 0.12), negOut = outside(-(z + 0.12)), outer = posOut ? 1 : negOut ? -1 : 0;
  // joined ends run into the other wall, a hair short of its far face so the two never flicker
  const x0 = endpointConnected(f, w, 'a') ? -(z - 0.0012) : 0, x1 = L + (endpointConnected(f, w, 'b') ? z - 0.0012 : 0);
  const { spans, holes } = wallSolidSpans(f, w);
  const heights = (o: Opening): [number, number] => {
    if (o.kind === 'window') { const sill = o.sill ?? 0.9; return [sill, Math.min(H - 0.05, sill + (o.height ?? 1.2))]; }
    return [0, o.kind === 'gap' ? Math.min(H, 2.2) : Math.min(2.1, H - 0.05)];
  };

  // both faces in one piece each, with the openings cut out: no joints to see or to leak light
  const s = new THREE.Shape();
  s.moveTo(x0, 0);
  for (const { o, s: a, e: b } of holes) if (o.kind !== 'window') { const top = Math.min(heights(o)[1], H - 0.001); s.lineTo(a, 0); s.lineTo(a, top); s.lineTo(b, top); s.lineTo(b, 0); }
  s.lineTo(x1, 0); s.lineTo(x1, H); s.lineTo(x0, H); s.closePath();
  for (const { o, s: a, e: b } of holes) if (o.kind === 'window') { const [y0, y1] = heights(o), k = new THREE.Path(); k.moveTo(a, y0); k.lineTo(a, y1); k.lineTo(b, y1); k.lineTo(b, y0); k.closePath(); s.holes.push(k); }
  const front = new THREE.ShapeGeometry(s), back = front.clone();
  back.setIndex([...back.index!.array].reverse());
  const nb = back.getAttribute('normal'); for (let i = 0; i < nb.count; i++) nb.setXYZ(i, 0, 0, -1);
  front.translate(0, 0, z); back.translate(0, 0, -z);
  out.add(solid(new THREE.Mesh(front, posOut ? mats.facade : mats.inner)), solid(new THREE.Mesh(back, negOut ? mats.facade : mats.inner)));

  // ends, reveals and the cut top
  const ends = new Quads(), rev = new Quads(), top = new Quads();
  ends.add([x0, 0, -z], [x0, 0, z], [x0, H, z], [x0, H, -z], t, H); ends.add([x1, 0, z], [x1, 0, -z], [x1, H, -z], [x1, H, z], t, H);
  top.add([x0, H, z], [x1, H, z], [x1, H, -z], [x0, H, -z], x1 - x0, t);
  for (const { o, s: a, e: b } of holes) {
    const [y0, y1] = heights(o);
    rev.add([a, y0, z], [a, y0, -z], [a, y1, -z], [a, y1, z], t, y1 - y0); rev.add([b, y0, -z], [b, y0, z], [b, y1, z], [b, y1, -z], t, y1 - y0);
    rev.add([a, y1, -z], [b, y1, -z], [b, y1, z], [a, y1, z], b - a, t); if (y0 > 0) rev.add([a, y0, z], [b, y0, z], [b, y0, -z], [a, y0, -z], b - a, t);
  }
  out.add(ends.mesh(outer ? mats.facade : mats.inner), top.mesh(mats.cap));
  if (holes.length) out.add(rev.mesh(mats.inner));

  // joinery
  const g = new THREE.Group(), wd = white();
  for (const side of [1, -1]) {
    if (side === outer) continue;
    for (const [a, b] of spans) if (b - a > 0.1) board(g, b - a, 0.085, 0.014, wd, (a + b) / 2, 0, side * (z + 0.007), 'x', 0.004);
  }
  for (const h of holes) {
    const [y0, y1] = heights(h.o);
    if (h.o.kind === 'window') windowUnit(g, h.s, h.e, y0, y1, z, outer, mats.glass);
    else if (h.o.kind === 'slider') slider(g, h.s, h.e, y1, mats.glass);
    else if (h.o.kind !== 'gap') door(g, h.o, h.s, h.e, y1, z, outer, openAngle, !!w.exterior);
    if (h.o.kind !== 'gap' && h.o.kind !== 'window') for (const side of [1, -1]) if (side !== outer) casing(g, h.s, h.e, y1, side, z);
  }
  out.add(bake(g));
  return out;
}

/** Trim around a door opening. */
function casing(g: THREE.Group, a: number, b: number, h: number, side: number, z: number) {
  const m = white(), k = 0.07, zz = side * (z + 0.009);
  for (const [x, s] of [[a, -1], [b, 1]]) board(g, k, h + 0.012, 0.018, m, x + s * (k / 2 - 0.012), 0, zz, 'y', 0.004);
  board(g, b - a + 2 * k - 0.024, k, 0.02, m, (a + b) / 2, h - 0.012, zz, 'x', 0.004);
}

function windowUnit(g: THREE.Group, a: number, b: number, y0: number, y1: number, z: number, outer: number, glass: THREE.Material) {
  const m = white(), W = b - a, h = y1 - y0, fw = 0.045, fd = Math.min(0.09, z * 1.4), zf = outer ? outer * (z - fd / 2 - 0.03) : 0;
  const inS = outer ? -outer : 1;
  for (const x of [a + fw / 2, b - fw / 2]) board(g, fw, h, fd, m, x, y0, zf, 'y', 0.004);
  for (const y of [y0, y1 - fw]) board(g, W - 2 * fw, fw, fd, m, (a + b) / 2, y, zf, 'x', 0.004);
  // side-hung casements with slim frames, a handle each
  const n = Math.max(1, Math.round(W / 0.75)), u = (W - 2 * fw) / n, k = 0.042, cd = fd * 0.72, ch = h - 2 * fw;
  for (let i = 0; i < n; i++) {
    const x = a + fw + u * (i + 0.5), zz = zf + inS * 0.008;
    for (const s of [-1, 1]) board(g, k, ch - 0.006, cd, m, x + s * (u / 2 - k / 2 - 0.0015), y0 + fw + 0.003, zz, 'y', 0.004);
    for (const y of [y0 + fw + 0.003, y1 - fw - k - 0.003]) board(g, u - 2 * k, k, cd, m, x, y, zz, 'x', 0.004);
    const pane = board(g, u - 2 * k + 0.004, ch - 2 * k + 0.004, 0.012, glass, x, y0 + fw + k - 0.002, zz); pane.castShadow = false;
    const hx = x + (i % 2 ? -1 : 1) * (u / 2 - k / 2), hy = y0 + h * 0.45, hz = zz + inS * cd / 2;
    board(g, 0.024, 0.06, 0.008, metal(), hx, hy, hz + inS * 0.004, 'y', 0.003); rod(g, [hx, hy + 0.03, hz], [hx, hy + 0.03, hz + inS * 0.03], 0.006, metal()); rod(g, [hx, hy + 0.034, hz + inS * 0.03], [hx, hy - 0.07, hz + inS * 0.03], 0.0065, metal());
  }
  // inner sill board, and a metal one outside
  const din = z + (outer ? outer * zf : 0) - fd / 2, zi = inS * (z + 0.03) - inS * (din + 0.03) / 2;
  board(g, W + 0.06, 0.022, 0.035, m, (a + b) / 2, y0 - 0.02, inS * (z + 0.0175), 'x', 0.006);
  board(g, W - 0.002, 0.008, Math.max(0.01, din), m, (a + b) / 2, y0, zi - inS * 0.015, 'x', 0.002);
  if (outer) { const o = board(g, W + 0.05, 0.006, 0.1, metal('#9aa0a5', 0.45), (a + b) / 2, y0 - 0.004, outer * (z + 0.012), 'x', 0.002); o.rotation.x = outer * 0.1; }
}

function slider(g: THREE.Group, a: number, b: number, h: number, glass: THREE.Material) {
  const m = dark(), k = 0.055;
  for (const x of [a + 0.02, b - 0.02]) board(g, 0.04, h, 0.12, m, x, 0, 0, 'y', 0.003);
  board(g, b - a - 0.08, 0.04, 0.12, m, (a + b) / 2, h - 0.04, 0, 'x', 0.003); board(g, b - a - 0.08, 0.018, 0.12, metal('#8f9498', 0.4), (a + b) / 2, 0, 0, 'x', 0.003);
  const mid = (a + b) / 2;
  for (const [x0, x1, z] of [[a + 0.04, mid + 0.03, -0.026], [mid - 0.03, b - 0.04, 0.026]]) {
    const y0 = 0.018, H = h - 0.04 - y0;
    for (const x of [x0 + k / 2, x1 - k / 2]) board(g, k, H, 0.045, m, x, y0, z, 'y', 0.003);
    for (const y of [y0, y0 + H - k]) board(g, x1 - x0 - 2 * k, k, 0.045, m, (x0 + x1) / 2, y, z, 'x', 0.003);
    board(g, x1 - x0 - 2 * k + 0.004, H - 2 * k + 0.004, 0.012, glass, (x0 + x1) / 2, y0 + k - 0.002, z).castShadow = false;
  }
  for (const s of [-1, 1]) { rod(g, [mid + 0.01, 0.95, s * 0.075], [mid + 0.01, 1.2, s * 0.075], 0.008, chrome()); for (const y of [0.97, 1.18]) rod(g, [mid + 0.01, y, s * 0.075], [mid + 0.01, y, s * 0.045], 0.006, chrome()); }
}

function door(g: THREE.Group, o: Opening, a: number, b: number, h: number, z: number, outer: number, angle: number, front: boolean) {
  const m = white(), lm = front ? enamel('#2f3d3a', 0.45) : white(), fw = 0.035;
  for (const x of [a + fw / 2, b - fw / 2]) board(g, fw, h, z * 2 + 0.004, m, x, 0, 0, 'y', 0.003);
  board(g, b - a - 2 * fw, fw, z * 2 + 0.004, m, (a + b) / 2, h - fw, 0, 'x', 0.003);
  if (front) board(g, b - a - 2 * fw, 0.016, z * 2 - 0.02, paint('#a98d68', 0.6), (a + b) / 2, 0, 0, 'x', 0.004);
  const side = o.side ?? 1, leaves: [number, number][] = o.kind === 'double' ? [[a + fw, 1], [b - fw, -1]] : [[o.hinge === 'b' ? b - fw : a + fw, o.hinge === 'b' ? -1 : 1]];
  const lw = (b - a - 2 * fw) / leaves.length - 0.004, lh = h - fw - 0.012, A = (angle * Math.PI) / 180;
  void outer;
  for (const [hx, dir] of leaves) {
    // leaf along +x from its hinge, shown open
    const l = sub(g, hx, 0.008, side * z, -Math.atan2(Math.sin(A) * side, Math.cos(A) * dir));
    board(l, lw - 0.02, lh - 0.02, 0.024, lm, lw / 2, 0.01, 0, 'y', 0.002);
    const st = Math.min(0.11, lw * 0.18), rails: [number, number][] = [[0, 0.2], [lh * 0.44, 0.13], [lh - 0.11, 0.11]];
    for (const x of [st / 2, lw - st / 2]) board(l, st, lh, 0.04, lm, x, 0, 0, 'y', 0.004);
    for (const [y, k] of rails) board(l, lw - 2 * st + 0.002, k, 0.039, lm, lw / 2, y, 0, 'x', 0.004);
    // raised panels between the rails
    for (const [y, k] of [[0.2, lh * 0.44 - 0.2], [lh * 0.44 + 0.13, lh * 0.56 - 0.24]]) board(l, lw - 2 * st - 0.07, k - 0.07, 0.033, lm, lw / 2, y + 0.035, 0, 'y', 0.006);
    const x = lw - 0.055, y = 1.0;
    for (const s of [-1, 1]) {
      drum(l, 0.025, 0.008, chrome(), x, y, s * 0.024, 'z', 28); bar(l, [[x, y, s * 0.024], [x, y, s * 0.062], [x - 0.02, y, s * 0.066], [x - 0.12, y, s * 0.066]], 0.0085, chrome(), { seg: 18 });
      drum(l, 0.022, 0.006, chrome(), x, y - 0.085, s * 0.023, 'z', 24);
    }
    for (const y of [0.2, lh - 0.25]) disc(l, 0.008, 0.09, chrome(), 0, y, -side * dir * 0.018, 14);
  }
}
