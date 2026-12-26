// Walls, doors and windows of the 3D views. Each wall is modelled in its own frame: x runs along the wall
// from its start, y up, and z across it (+z is the side wallNormal points to).

import * as THREE from 'three';
import { bake, bar, blackMetal, board, disc, drum, metal, paint, rod, sub, surface, type Mat } from './furn/kit';
import { designOf, finishOf, frameOf, handleOf, leafParts, openingSpan, sashes, type Part, type Sash } from './joinery';
import { FRAME, foldRuns } from './openings';
import { isOutdoor } from './railings';
import { buildRailing } from './three-rails';
import { facesOf, finishOf as wallFinish, flushNext, outerSide, paintOf, type Face, type Side } from './paint';
import { dist, endpointConnected, pointInPoly, projectOnSegment, wallDir, wallLen, wallNormal, wallSolidSpans, type Floor, type Opening, type Pt, type Wall } from './model';

export interface WallMaterials { facade: THREE.Material; inner: THREE.Material; cap: THREE.Material; glass: THREE.Material; paint: (color: string) => THREE.Material }

const white = () => paint('#f3f1ec', 0.42);
const finish = (o: Opening, exterior: boolean) => { const l = finishOf(o, exterior); return surface(l.mat, l.color); };
/** What the opening around a stained window or door is lined with, and a door's frame and trim; the others have white ones. */
const lining = (o: Opening): Mat | null => (o.mat === 'stained' && o.color && o.kind !== 'gap' ? surface(o.mat, o.color) : null);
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

/** One side of a wall from u0 to u1, with its openings cut out, in the wall's own frame. */
export function faceGeometry(f: Floor, w: Wall, H: number, side: Side, u0: number, u1: number, off = 0): THREE.BufferGeometry {
  const s = new THREE.Shape(), holes = wallSolidSpans(f, w).holes.filter((h) => h.e > u0 && h.s < u1), z = w.thickness / 2 + off;
  s.moveTo(u0, 0);
  for (const { o, s: a, e: b } of holes) if (o.kind !== 'window') { const top = Math.min(openingSpan(o, H)[1], H - 0.001); s.lineTo(a, 0); s.lineTo(a, top); s.lineTo(b, top); s.lineTo(b, 0); }
  s.lineTo(u1, 0); s.lineTo(u1, H); s.lineTo(u0, H); s.closePath();
  for (const { o, s: a, e: b } of holes) if (o.kind === 'window') { const [y0, y1] = openingSpan(o, H), k = new THREE.Path(); k.moveTo(a, y0); k.lineTo(a, y1); k.lineTo(b, y1); k.lineTo(b, y0); k.closePath(); s.holes.push(k); }
  const g = new THREE.ShapeGeometry(s);
  if (side < 0) {
    g.setIndex([...g.index!.array].reverse());
    const n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0, -1);
  }
  return g.translate(0, 0, side * z);
}

/** Puts something made in a wall's own frame where the wall stands. */
export function placeAtWall(o: THREE.Object3D, w: Wall) {
  const d = wallDir(w);
  o.position.set(w.a.x, 0, w.a.y); o.rotation.y = -Math.atan2(d.y, d.x);
}

/** Whether a wall ends on the middle of one that goes on to both sides (in one piece or two). */
function endsInside(f: Floor, w: Wall, end: 'a' | 'b'): boolean {
  const p = w[end], d = wallDir(w);
  return f.walls.some((o) => {
    if (o === w || o.rail || Math.abs(d.x * wallDir(o).x + d.y * wallDir(o).y) > 0.5) return false;
    const at = projectOnSegment(p, o.a, o.b), s = at.t * wallLen(o);
    if (at.d > 0.02) return false;
    if (s > w.thickness && wallLen(o) - s > w.thickness) return true;
    return !!flushNext(f, o, 1, s < wallLen(o) / 2 ? 'a' : 'b');
  });
}

/** How far a wall reaches: to the middle of a wall it ends on, so that it stays well behind the paint on the other side; at a
 *  corner to a hair short of the other wall's far face, so the two never flicker (of the thinnest one, where several meet). */
const reach = (f: Floor, w: Wall): [number, number] => {
  const d = wallDir(w), k = (end: 'a' | 'b') => {
    if (!endpointConnected(f, w, end) || endsInside(f, w, end)) return 0;
    const across = f.walls.filter((o) => { const u = wallDir(o); return o !== w && !o.rail && Math.min(dist(o.a, w[end]), dist(o.b, w[end])) < 0.02 && Math.abs(d.x * u.x + d.y * u.y) < 0.5; });
    return Math.min(w.thickness, ...across.map((o) => o.thickness)) / 2 - 0.0012;
  };
  return [-k('a'), wallLen(w) + k('b')];
};

/** Counts the texture of a facade from the plan's origin, not from the wall's start, so that it runs on over walls in one line. */
function carryOn(g: THREE.BufferGeometry, w: Wall) {
  const d = wallDir(w), k = d.x + d.y * 0.999 < 0 ? -1 : 1, u0 = (w.a.x * d.x + w.a.y * d.y) * k, uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * k);
}

/** Two faces that meet in one plane overlap by this much (m), so that nothing shows through the joint. */
const LAP = 0.002;
/** The stretch a face is drawn on. Where the next wall carries on in the same plane each stops at the joint, as they may differ in colour. */
export function faceSpan(f: Floor, x: Pick<Face, 'w' | 'side' | 's0' | 's1'>): [number, number] {
  const [x0, x1] = reach(f, x.w);
  return [x.s0 > 1e-3 ? x.s0 : flushNext(f, x.w, x.side, 'a') ? -LAP : x0, x.s1 < wallLen(x.w) - 1e-3 ? x.s1 : flushNext(f, x.w, x.side, 'b') ? wallLen(x.w) + LAP : x1];
}

export function buildWall(f: Floor, w: Wall, H: number, foot: Pt[] | null, mats: WallMaterials, openAngle: number): THREE.Group | null {
  const L = wallLen(w);
  if (L < 0.01) return null;
  if (w.rail) return buildRailing(f, w, mats, openAngle);
  const t = w.thickness, z = t / 2;
  const out = new THREE.Group();
  placeAtWall(out, w);
  const outer = outerSide(w, foot), [x0, x1] = reach(f, w);
  const { spans, holes } = wallSolidSpans(f, w);
  const heights = (o: Opening) => openingSpan(o, H);

  // both sides, in one piece for each colour with the openings cut out: no joints to see or to leak light
  const faces = facesOf(f, w, outer);
  // a wall that stands outdoors on both sides is made of what the house is made of, unless it is painted
  const free = !outer && !!foot && faces.every((x) => !x.room || isOutdoor(x.room)) && [1, -1].every((e) => { const n = wallNormal(w), k = e * (z + 0.12); return !pointInPoly({ x: (w.a.x + w.b.x) / 2 + n.x * k, y: (w.a.y + w.b.y) / 2 + n.y * k }, foot); });
  const bare = free ? mats.facade : mats.inner;
  const look = (x: Face) => { const c = paintOf(x); return x.outside ? mats.facade : c ? mats.paint(c) : bare; };
  const lookAt = (side: Side, s: number) => { const all = faces.filter((x) => x.side === side); return look(all.find((x) => s <= x.s1) ?? all[all.length - 1]); };
  for (const side of [1, -1] as const) {
    const parts: { s0: number; s1: number; m: THREE.Material }[] = [];
    for (const x of faces) if (x.side === side) { const m = look(x), last = parts[parts.length - 1]; if (last?.m === m) last.s1 = x.s1; else parts.push({ s0: x.s0, s1: x.s1, m }); }
    for (const { s0, s1, m } of parts) {
      const face = solid(new THREE.Mesh(faceGeometry(f, w, H, side, ...faceSpan(f, { w, side, s0, s1 })), m));
      if (m === mats.facade || m.userData.runsOn) carryOn(face.geometry, w);
      face.userData.face = { wall: w.id, side };
      out.add(face);
    }
  }

  // ends, reveals and the cut top
  const by = new Map<THREE.Material, Quads>(), quads = (m: THREE.Material) => { let q = by.get(m); if (!q) by.set(m, (q = new Quads())); return q; };
  /** Across the wall at x, facing `dir`: in one piece, or half in the look of each side. */
  const across = (x: number, dir: Side, y0: number, y1: number, front: THREE.Material, back: THREE.Material) => {
    for (const [za, zb, m] of (front === back ? [[-z, z, front]] : [[-z, 0, back], [0, z, front]]) as [number, number, THREE.Material][]) {
      const [p, q] = dir > 0 ? [zb, za] : [za, zb];
      quads(m).add([x, y0, p], [x, y0, q], [x, y1, q], [x, y1, p], zb - za, y1 - y0);
    }
  };
  // where the house turns inwards, the end of an outside wall shows in the room at that corner
  // looked up for each half of the end, near its edge: beside a thinner wall only a strip of the outer half shows, outdoors
  const beyond = (x: number, dir: Side, side: Side | 0 = 0): Pt => { const d = wallDir(w), n = wallNormal(w), s = x + dir * 0.03, k = side * (z - 0.005); return { x: w.a.x + d.x * s + n.x * k, y: w.a.y + d.y * s + n.y * k }; };
  const endOf = (x: number, dir: Side, half: Side) => {
    const p = beyond(x, dir, half), room = f.rooms.find((r) => pointInPoly(p, r.poly));
    return room ? look({ w, side: 1, room, s0: 0, s1: L, outside: false }) : mats.facade;
  };
  for (const [x, dir, s] of [[x0, -1, 0], [x1, 1, L]] as const) {
    // the end of an inner wall can come out through a thinner outside wall
    const ends = outer || (foot && !pointInPoly(beyond(x, dir), foot));
    across(x, dir, 0, H, ends ? endOf(x, dir, 1) : lookAt(1, s), ends ? endOf(x, dir, -1) : lookAt(-1, s));
  }
  quads(mats.cap).add([x0, H, z], [x1, H, z], [x1, H, -z], [x0, H, -z], x1 - x0, t);
  for (const { o, s: a, e: b } of holes) {
    const [y0, y1] = heights(o), lined = lining(o), rev = quads(lined ?? mats.inner);
    // an open passage is painted like the walls around it; doors and windows have linings
    const gap = o.kind === 'gap' && !outer, m = (s: number, side: Side) => (gap ? lookAt(side, s) : lined ?? mats.inner);
    across(a, 1, y0, y1, m(a, 1), m(a, -1)); across(b, -1, y0, y1, m(b, 1), m(b, -1));
    // (the grain of a lining runs along V)
    rev.add([a, y1, z], [a, y1, -z], [b, y1, -z], [b, y1, z], t, b - a); if (y0 > 0) rev.add([a, y0, -z], [a, y0, z], [b, y0, z], [b, y0, -z], t, b - a);
  }
  for (const [m, q] of by) out.add(q.mesh(m));

  // joinery
  const g = new THREE.Group(), wd = white();
  for (const side of [1, -1]) {
    if (side === outer || free) continue;
    const here = faces.filter((x) => x.side === side), boards = (x: Face) => { const l = wallFinish(paintOf(x)); return l?.boards ? l : null; };
    const skirting = (a: number, b: number, h: number, t: number, m: Mat) => { if (b - a > 0.1) board(g, b - a, h, t, m, (a + b) / 2, 0, side * (z + t / 2), 'x', 0.004); };
    for (const [a, b] of spans) {
      if (!here.some(boards)) skirting(a, b, 0.085, 0.014, wd);
      else for (const x of here) { const l = boards(x), at = [Math.max(a, x.s0), Math.min(b, x.s1)] as const; if (l) skirting(...at, 0.045, 0.016, surface(l.boards!, l.color)); else skirting(...at, 0.085, 0.014, wd); }
    }
  }
  for (const h of holes) {
    const [y0, y1] = heights(h.o);
    if (h.o.kind === 'window') windowUnit(g, h.o, h.s, h.e, y0, y1, z, outer, mats.glass);
    else if (h.o.kind === 'slider') slider(g, h.o, h.s, h.e, y1, mats.glass);
    else if (h.o.kind !== 'gap') door(g, h.o, h.s, h.e, y1, z, openAngle, !!w.exterior, mats.glass);
    if (h.o.kind !== 'gap' && h.o.kind !== 'window') for (const side of [1, -1]) if (side !== outer) casing(g, lining(h.o) ?? white(), h.s, h.e, y1, side, z);
  }
  out.add(bake(g));
  return out;
}

/** Trim around a door opening. */
function casing(g: THREE.Group, m: Mat, a: number, b: number, h: number, side: number, z: number) {
  const k = 0.07, zz = side * (z + 0.009);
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
  const wm = lining(o) ?? white(), din = z + (outer ? outer * zf : 0) - fd / 2, zi = inS * (z + 0.03) - inS * (din + 0.03) / 2;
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
  const m = lining(o) ?? white(), lm = finish(o, front), hm = handleMetal(o), design = designOf(o), fw = FRAME;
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
