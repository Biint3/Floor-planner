// Walls, doors and windows of the 3D views. Each wall is modelled in its own frame: x runs along the wall
// from its start, y up, and z across it (+z is the side wallNormal points to).

import * as THREE from 'three';
import { bake, bar, blackMetal, board, disc, drum, metal, paint, rod, sub, surface, type Mat } from './furn/kit';
import { designOf, finishOf, frameOf, handleOf, leafParts, openingSpan, sashes, type Part, type Sash } from './joinery';
import { FRAME, foldRuns } from './openings';
import { buildRailing } from './three-rails';
import { endpointConnected, pointInPoly, wallDir, wallLen, wallNormal, wallSolidSpans, type Floor, type Opening, type Pt, type Wall } from './model';

export interface WallMaterials { facade: THREE.Material; inner: THREE.Material; cap: THREE.Material; glass: THREE.Material }

const white = () => paint('#f3f1ec', 0.42);
const finish = (o: Opening, exterior: boolean) => { const l = finishOf(o, exterior); return surface(l.mat, l.color); };
const handleMetal = (o: Opening) => surface(handleOf(o).mat, handleOf(o).color);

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
  const heights = (o: Opening) => openingSpan(o, H);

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
    if (h.o.kind === 'window') windowUnit(g, h.o, h.s, h.e, y0, y1, z, outer, mats.glass);
    else if (h.o.kind === 'slider') slider(g, h.o, h.s, h.e, y1, mats.glass);
    else if (h.o.kind !== 'gap') door(g, h.o, h.s, h.e, y1, z, openAngle, !!w.exterior, mats.glass);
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

/** A framed pane in the plane of the wall, its bottom left corner at (x, y) and its middle at z. */
function sash(g: THREE.Group, s: Sash, x: number, y: number, z: number, d: number, m: Mat, glass: THREE.Material) {
  const { k, w, h } = s, gap = 0.0015, bar = Math.min(0.024, k * 0.75);
  for (const e of [x + k / 2 + gap, x + w - k / 2 - gap]) board(g, k, h - 2 * gap, d, m, e, y + gap, z, 'y', 0.004);
  for (const e of [y + gap, y + h - k - gap]) board(g, w - 2 * k, k, d, m, x + w / 2, e, z, 'x', 0.004);
  const iw = w - 2 * k, ih = h - 2 * k;
  for (let i = 1; i < s.cols; i++) board(g, bar, ih, d * 0.6, m, x + k + (iw * i) / s.cols, y + k, z, 'y', 0.003);
  for (let i = 1; i < s.rows; i++) board(g, iw, bar, d * 0.6, m, x + w / 2, y + k + (ih * i) / s.rows - bar / 2, z, 'x', 0.003);
  board(g, iw + 0.004, ih + 0.004, 0.012, glass, x + w / 2, y + k - 0.002, z).castShadow = false;
}

function windowUnit(g: THREE.Group, o: Opening, a: number, b: number, y0: number, y1: number, z: number, outer: number, glass: THREE.Material) {
  const m = finish(o, !!outer), hm = handleMetal(o), W = b - a, h = y1 - y0, fw = frameOf(o), fd = Math.min(0.09, z * 1.4), zf = outer ? outer * (z - fd / 2 - 0.03) : 0;
  const inS = outer ? -outer : 1;
  for (const x of [a + fw / 2, b - fw / 2]) board(g, fw, h, fd, m, x, y0, zf, 'y', 0.004);
  for (const y of [y0, y1 - fw]) board(g, W - 2 * fw, fw, fd, m, (a + b) / 2, y, zf, 'x', 0.004);
  for (const s of sashes('window', designOf(o), W - 2 * fw, h - 2 * fw)) {
    const cd = fd * (s.track ? 0.42 : 0.72), x = a + fw + s.x, y = y0 + fw + s.y, zz = zf + inS * (0.008 + s.track * cd * 0.52);
    sash(g, s, x, y, zz, cd, m, glass);
    if (!s.handle) continue;
    const hx = s.handle > 0 ? x + s.w - s.k / 2 : x + s.k / 2, hy = y + s.h * 0.45, hz = zz + (inS * cd) / 2;
    board(g, 0.024, 0.06, 0.008, hm, hx, hy, hz + inS * 0.004, 'y', 0.003); rod(g, [hx, hy + 0.03, hz], [hx, hy + 0.03, hz + inS * 0.03], 0.006, hm); rod(g, [hx, hy + 0.034, hz + inS * 0.03], [hx, hy - 0.07, hz + inS * 0.03], 0.0065, hm);
  }
  // inner sill board, and a metal one outside
  const wm = white(), din = z + (outer ? outer * zf : 0) - fd / 2, zi = inS * (z + 0.03) - inS * (din + 0.03) / 2;
  board(g, W + 0.06, 0.022, 0.035, wm, (a + b) / 2, y0 - 0.02, inS * (z + 0.0175), 'x', 0.006);
  board(g, W - 0.002, 0.008, Math.max(0.01, din), wm, (a + b) / 2, y0, zi - inS * 0.015, 'x', 0.002);
  if (outer) { const o = board(g, W + 0.05, 0.006, 0.1, metal('#9aa0a5', 0.45), (a + b) / 2, y0 - 0.004, outer * (z + 0.012), 'x', 0.002); o.rotation.x = outer * 0.1; }
}

function slider(g: THREE.Group, o: Opening, a: number, b: number, h: number, glass: THREE.Material) {
  const m = finish(o, true), hm = handleMetal(o), fw = frameOf(o), y0 = 0.018;
  for (const x of [a + fw / 2, b - fw / 2]) board(g, fw, h, 0.12, m, x, 0, 0, 'y', 0.003);
  board(g, b - a - 2 * fw, fw, 0.12, m, (a + b) / 2, h - fw, 0, 'x', 0.003); board(g, b - a - 2 * fw, y0, 0.12, metal('#8f9498', 0.4), (a + b) / 2, 0, 0, 'x', 0.003);
  for (const s of sashes('slider', designOf(o), b - a - 2 * fw, h - fw - y0)) {
    const x = a + fw + s.x, z = s.track * 0.026;
    sash(g, s, x, y0, z, 0.045, m, glass);
    if (!s.handle) continue;
    const hx = s.handle > 0 ? x + s.w - s.k / 2 : x + s.k / 2;
    for (const e of [-1, 1]) { rod(g, [hx, 0.95, e * 0.075], [hx, 1.2, e * 0.075], 0.008, hm); for (const y of [0.97, 1.18]) rod(g, [hx, y, e * 0.075], [hx, y, z + e * 0.02], 0.006, hm); }
  }
}

const DEPTH: Record<Part['as'], number> = { frame: 0.04, field: 0.024, raised: 0.033, bar: 0.03, glass: 0.01 };
/** A door leaf in its own frame: from the hinge along +x, its middle at z = 0. */
function leaf(l: THREE.Object3D, design: string, w: number, h: number, m: Mat, glass: THREE.Material) {
  for (const p of leafParts(design, w, h)) {
    const b = board(l, p.w, p.h, DEPTH[p.as], p.as === 'glass' ? glass : m, p.x + p.w / 2, p.y, 0, p.w > p.h ? 'x' : 'y', p.as === 'glass' ? 0.001 : 0.004);
    if (p.as === 'glass') b.castShadow = false;
  }
}
/** Levers with a rose and a lock on both faces, near the edge at x. */
function levers(l: THREE.Object3D, x: number, m: Mat) {
  const y = 1.0;
  for (const s of [-1, 1]) {
    drum(l, 0.025, 0.008, m, x, y, s * 0.024, 'z', 28); bar(l, [[x, y, s * 0.024], [x, y, s * 0.062], [x - 0.02, y, s * 0.066], [x - 0.12, y, s * 0.066]], 0.0085, m, { seg: 18 });
    drum(l, 0.022, 0.006, m, x, y - 0.085, s * 0.023, 'z', 24);
  }
}

function door(g: THREE.Group, o: Opening, a: number, b: number, h: number, z: number, angle: number, front: boolean, glass: THREE.Material) {
  const m = white(), lm = finish(o, front), hm = handleMetal(o), design = designOf(o), fw = FRAME;
  for (const x of [a + fw / 2, b - fw / 2]) board(g, fw, h, z * 2 + 0.004, m, x, 0, 0, 'y', 0.003);
  board(g, b - a - 2 * fw, fw, z * 2 + 0.004, m, (a + b) / 2, h - fw, 0, 'x', 0.003);
  if (front) board(g, b - a - 2 * fw, 0.016, z * 2 - 0.02, paint('#a98d68', 0.6), (a + b) / 2, 0, 0, 'x', 0.004);
  const side = o.side ?? 1, clear = b - a - 2 * fw, lh = h - fw - 0.012, to = o.hinge === 'b' ? 1 : -1;
  // how far the door stands open: 0 shut, 1 fully
  const open = Math.min(1, angle / 88);
  /** A leaf from (x, z) pointing `deg` out of the wall. */
  const turned = (x: number, zz: number, dir: number, deg: number) => { const A = (deg * Math.PI) / 180; return sub(g, x, 0.008, zz, -Math.atan2(Math.sin(A) * side, Math.cos(A) * dir)); };

  if (o.kind === 'pocket' || o.kind === 'barn') {
    const barn = o.kind === 'barn', w = barn ? b - a + 0.08 : clear, zz = barn ? side * (z + 0.05) : 0, lhh = barn ? h + 0.03 : lh;
    const l = sub(g, (a + b) / 2 - w / 2 + to * open * (barn ? w - 0.04 : w * 0.85), 0.008, zz);
    leaf(l, design, w, lhh, lm, glass);
    const hx = to < 0 ? w - 0.06 : 0.06; // on the edge that closes last
    if (barn) {
      const dark = blackMetal(), rail = h + 0.12, x0 = to < 0 ? a - w - 0.02 : a - 0.04, x1 = to < 0 ? b + 0.04 : b + w + 0.02;
      board(g, x1 - x0, 0.045, 0.008, dark, (x0 + x1) / 2, rail, zz, 'x', 0.002);
      for (let i = 0; i < 4; i++) rod(g, [x0 + 0.08 + ((x1 - x0 - 0.16) * i) / 3, rail + 0.022, side * z], [x0 + 0.08 + ((x1 - x0 - 0.16) * i) / 3, rail + 0.022, zz], 0.01, dark);
      for (const x of [w * 0.18, w * 0.82]) { board(l, 0.045, 0.32, 0.006, dark, x, lhh - 0.16, side * 0.024, 'y', 0.002); drum(l, 0.042, 0.02, dark, x, rail + 0.075, 0, 'z', 28); }
      const f = side * 0.062; rod(l, [hx, 0.88, f], [hx, 1.18, f], 0.009, hm); for (const y of [0.91, 1.15]) rod(l, [hx, y, side * 0.02], [hx, y, f], 0.007, hm);
    } else for (const s of [-1, 1]) board(l, 0.03, 0.14, 0.003, hm, hx, 0.95, s * 0.0205, 'y', 0.001);
    return;
  }
  if (o.kind === 'folding') {
    const deg = 78 * open, A = (deg * Math.PI) / 180, zz = side * z * 0.4;
    for (const r of foldRuns(a + fw, b - fw, o)) {
      const u = r.width / 2, c = turned(r.x, zz, r.dir, deg), tx = r.x + r.dir * Math.cos(A) * u, tz = zz + side * Math.sin(A) * u;
      leaf(c, design, u - 0.004, lh, lm, glass);
      const e = turned(tx, tz, r.dir, -deg); leaf(e, design, u - 0.004, lh, lm, glass);
      for (const s of [-1, 1]) drum(e, 0.016, 0.03, hm, 0.05, 1.0, s * 0.035, 'z', 20);
    }
    return;
  }
  const leaves: [number, number][] = o.kind === 'double' ? [[a + fw, 1], [b - fw, -1]] : [[o.hinge === 'b' ? b - fw : a + fw, -to]];
  const lw = clear / leaves.length - 0.004;
  for (const [hx, dir] of leaves) {
    const l = turned(hx, side * z, dir, angle); // shown open
    leaf(l, design, lw, lh, lm, glass);
    levers(l, lw - (design === 'steel' ? 0.02 : 0.055), hm);
    for (const y of [0.2, lh - 0.25]) disc(l, 0.008, 0.09, hm, 0, y, -side * dir * 0.018, 14);
  }
}
