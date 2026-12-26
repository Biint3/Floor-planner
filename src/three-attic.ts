// A roof with rooms right under it (attic.ts) in 3D: shingles or tiles on boards, on rafters that run on from the rooms
// out under the eaves, a ridge beam, boards along the edges and gutters; and the walls cut off along the slopes.

import * as THREE from 'three';
import { bake, board, teak } from './furn/kit';
import { applyPbr } from './pbr';
import { acrossRidge, alongRidge, EAVES, slopeAt, VERGE, type Attic } from './attic';
import { wallDir, wallLen, type Pt, type Wall } from './model';
import { C, Mass, plain, tiles } from './scenery-kit';

type V3 = [number, number, number];
/** Thickness of the roof, straight up (m). */
export const ROOF = 0.17;

let shingles: THREE.MeshStandardMaterial | null = null, boards: THREE.MeshStandardMaterial | null = null;
export const shingleMat = () => (shingles ??= applyPbr(new THREE.MeshStandardMaterial({ color: '#855038', roughness: 0.9 }), 'shingles', { exact: new THREE.Color(0.78, 0.74, 0.72) }));
/** Pine boards 12 cm wide, on the underside of the roof. */
export const liningMat = () => (boards ??= applyPbr(new THREE.MeshStandardMaterial({ color: '#d6a263', roughness: 0.6, side: THREE.DoubleSide }), 'pine', { rough: 0.7 }));

// ---------------------------------------------------------------- cutting along the roof

/** A plane over the floor: y = c + x · a + z · b. What is above it goes, or with `below` what is under it. */
interface Plane { a: number; b: number; c: number; below?: boolean }
/** The two slopes as planes, `up` metres higher. */
export const planesOf = (a: Attic, up = 0): Plane[] => a.slopes.map((s) => ({ a: s.k * a.n.x, b: s.k * a.n.y, c: s.y0 + up }));

/** Takes off what is above each plane. `m` places the shape in the frame of the floor. */
function cutAbove(geo: THREE.BufferGeometry, m: THREE.Matrix4, planes: Plane[]): THREE.BufferGeometry {
  const v = new THREE.Vector3(), over = (p: Plane, i: number) => { v.fromBufferAttribute(geo.getAttribute('position') as THREE.BufferAttribute, i).applyMatrix4(m); return (v.y - p.c - p.a * v.x - p.b * v.z) * (p.below ? -1 : 1); };
  const n = geo.getAttribute('position').count;
  if (planes.every((p) => { for (let i = 0; i < n; i++) if (over(p, i) > 1e-5) return false; return true; })) return geo;
  const g = geo.index ? geo.toNonIndexed() : geo, names = Object.keys(g.attributes), at = names.map((k) => g.getAttribute(k) as THREE.BufferAttribute), size = at.map((k) => k.itemSize);
  const p0 = size.slice(0, names.indexOf('position')).reduce((s, k) => s + k, 0);
  let tris: number[][][] = [];
  for (let i = 0; i < at[0].count; i++) {
    const w = at.flatMap((k) => Array.from({ length: k.itemSize }, (_, j) => k.getComponent(i, j)));
    if (i % 3) tris[tris.length - 1].push(w); else tris.push([w]);
  }
  for (const p of planes) tris = tris.flatMap((t) => {
    const d = t.map((w) => { v.set(w[p0], w[p0 + 1], w[p0 + 2]).applyMatrix4(m); return (v.y - p.c - p.a * v.x - p.b * v.z) * (p.below ? -1 : 1); });
    if (d.every((k) => k <= 1e-6)) return [t];
    const keep: number[][] = [];
    t.forEach((w, i) => {
      const j = (i + 1) % 3;
      if (d[i] <= 0) keep.push(w);
      if ((d[i] < 0 && d[j] > 0) || (d[i] > 0 && d[j] < 0)) { const k = d[i] / (d[i] - d[j]); keep.push(w.map((x, q) => x + (t[j][q] - x) * k)); }
    });
    return keep.slice(2).map((w, i) => [keep[0], keep[i + 1], w]);
  });
  const flat = tris.flat(), out = new THREE.BufferGeometry();
  let o = 0;
  names.forEach((k, i) => { const from = o; o += size[i]; out.setAttribute(k, new THREE.Float32BufferAttribute(flat.flatMap((w) => w.slice(from, from + size[i])), size[i])); });
  return out;
}

/** Cuts a shape that lies in the frame of the floor along the slopes, `up` metres above them. */
export const underRoof = (geo: THREE.BufferGeometry, a: Attic, up = 0) => cutAbove(geo, new THREE.Matrix4(), planesOf(a, up));

/** Walls reach a little into the roof, past the boards on its underside, so that no light comes in between. */
const INTO = 0.03;

/** Cuts a wall with its doors and windows along the roof, and closes its top. What stands beside the house ends under the eaves. */
export function trimWall(g: THREE.Group, w: Wall, H: number, a: Attic, cap: THREE.Material) {
  const mid = acrossRidge(a, { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 }), beside = mid < a.t[0] - 0.02 || mid > a.t[1] + 0.02;
  const under = slopeAt(a, mid < a.ridge.t ? a.t[0] - EAVES : a.t[1] + EAVES) - 0.02, top = (p: Pt) => Math.max(beside ? under : -9, slopeAt(a, acrossRidge(a, p)) + INTO);
  const planes = beside ? [{ a: 0, b: 0, c: under }] : planesOf(a, INTO);
  g.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  for (const m of meshes) {
    const whole = m.geometry;
    m.geometry = cutAbove(whole, m.matrixWorld, planes);
    if (!beside) continue;
    // between that and the slope, where the roof reaches out over it
    const more = cutAbove(whole, m.matrixWorld, [...planesOf(a, INTO), { a: 0, b: 0, c: under, below: true }]);
    if (more !== whole && more.getAttribute('position').count) { const k = m.clone(); k.geometry = more; k.userData = {}; m.parent!.add(k); }
  }
  // the cut, in pieces that are flat: it bends at the ridge and where the wall is as high as the room
  const d = wallDir(w), L = wallLen(w), z = w.thickness / 2, at = (s: number, k: number): Pt => ({ x: w.a.x + d.x * s - d.y * k, y: w.a.y + d.y * s + d.x * k });
  const t0 = acrossRidge(a, w.a), dt = d.x * a.n.x + d.y * a.n.y, stops = [-z, L + z];
  if (Math.abs(dt) > 0.05) for (const t of beside ? [a.t[0] - EAVES, a.t[1] + EAVES, ...a.t] : [a.ridge.t, ...a.slopes.map((s) => (H - INTO - s.y0) / s.k)]) stops.push((t - t0) / dt);
  const all = stops.filter((s) => s >= -z && s <= L + z).sort((p, q) => p - q), pos: number[] = [], uv: number[] = [];
  for (let i = 1; i < all.length; i++) {
    const [s, e] = [all[i - 1], all[i]];
    if (e - s < 1e-4 || top(at((s + e) / 2, 0)) > H) continue;
    const q = [[s, z], [e, z], [e, -z], [s, -z]].map(([x, k]) => [x, Math.min(H, top(at(x, k))) + 0.001, k]);
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...q[k]); uv.push(q[k][0], q[k][2]); }
  }
  if (!pos.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, cap);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
}

// ---------------------------------------------------------------- the roof

export interface RoofLook { cover: string; color: string; facade: THREE.Material; /** The rooms see the rafters and boards. */ open: boolean; /** Height of the walls. */ H: number; /** Whether a downpipe at this spot can go to the ground, else it ends on the floor. */ clear: (p: Pt) => boolean; /** Height of the floor above the ground. */ e: number }

/** The roof, in the frame of its floor. */
export function atticRoof(a: Attic, o: RoofLook): THREE.Group {
  const out = new THREE.Group(), R = new Mass(), S = new Mass(), B = new Mass(), W = new Mass(), wood = new THREE.Group(), white = C('#ffffff');
  const timber = teak(), x0 = a.s[0] - VERGE, x1 = a.s[1] + VERGE, r = a.ridge, th = ROOF, shingled = o.cover === 'wood', tint = shingled ? white : C(o.color);
  const metal = C(shingled ? '#33302d' : '#8d959a');
  a.slopes.forEach((sl, i) => {
    const way = i ? 1 : -1, e = a.t[i] + way * EAVES, ye = sl.y0 + sl.k * e, l = Math.hypot(e - r.t, r.y - ye), [p, q] = way > 0 ? [x0, x1] : [x1, x0], turn = -Math.atan(sl.k);
    R.quad([p, ye + th, e], [q, ye + th, e], [q, r.y + th, r.t], [p, r.y + th, r.t], tint, x1 - x0, l, 0, -0.02);
    // its underside: boards along the ridge
    S.quad([p, ye + 0.01, e], [p, r.y + 0.01, r.t], [q, r.y + 0.01, r.t], [q, ye + 0.01, e], white, l, x1 - x0);
    /** Something along the slope, from t = f to t = g, its upper side `up` above the ceiling (straight up). */
    const beam = (x: number, w: number, h: number, f: number, g: number, up: number, m: THREE.Material = timber) => {
      const c = (f + g) / 2, k = new THREE.Group();
      k.position.set(x, sl.y0 + sl.k * c + up, c); k.rotation.x = turn;
      board(k, w, h, Math.abs(g - f) * Math.hypot(1, sl.k), m, 0, -h, 0, 'z', 0.004);
      wood.add(k);
    };
    const n = Math.max(1, Math.round((a.s[1] - a.s[0] - 0.7) / 0.95)), tail = e - way * 0.05;
    for (let j = 0; j <= n; j++) beam(a.s[0] + 0.35 + ((a.s[1] - a.s[0] - 0.7) * j) / n, 0.075, 0.15, tail, o.open ? r.t : a.t[i] - way * 0.06, 0.008);
    // boards along the gables: a wide one, and a narrow one over the edge of the shingles
    for (const [x, s] of [[x0, -1], [x1, 1]]) { beam(x + s * 0.012, 0.028, 0.23, e + way * 0.01, r.t, th + 0.004); beam(x + s * 0.02, 0.05, 0.05, e + way * 0.02, r.t, th + 0.03); }
    board(wood, x1 - x0, th + 0.03, 0.026, timber, (x0 + x1) / 2, ye - 0.025, e + way * 0.013, 'x', 0.004);
    // boards over the ridge
    if (shingled) beam((x0 + x1) / 2, x1 - x0 + 0.07, 0.026, r.t + way * 0.15, r.t - way * 0.012, th + 0.036);
    // gutter and downpipes
    const pipe = (f: V3, g: V3, k: number) => { const u = new THREE.Vector3(...f), d = new THREE.Vector3(...g).sub(u); B.add(new THREE.CylinderGeometry(k, k, d.length(), 10), metal, new THREE.Matrix4().compose(u.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1))); };
    const gz = e + way * 0.085, gy = ye + 0.05;
    pipe([x0, gy, gz], [x1, gy, gz], 0.058);
    for (const [s, k] of [[a.s[0], 1], [a.s[1], -1]]) {
      const x = s + k * 0.14, z = a.t[i] + way * 0.06, spot = { x: a.u.x * x + a.n.x * (z + way * 0.1), y: a.u.y * x + a.n.y * (z + way * 0.1) };
      pipe([x, gy, gz], [x, gy - 0.14, gz], 0.038); pipe([x, gy - 0.12, gz], [x, gy - 0.42, z], 0.038); pipe([x, gy - 0.4, z], [x, o.clear(spot) ? -o.e : 0.02, z], 0.038);
    }
  });
  // the ridge beam comes out through the gables; without rafters in the rooms only its ends are there
  for (const [f, g] of o.open ? [[x0 + 0.05, x1 - 0.05]] : [[x0 + 0.05, a.s[0] + 0.06], [a.s[1] - 0.06, x1 - 0.05]]) board(wood, g - f, 0.2, 0.13, timber, (f + g) / 2, r.y - 0.23, r.t, 'x', 0.006);
  if (!shingled) R.add(new THREE.CylinderGeometry(0.11, 0.11, x1 - x0, 10), tint, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition((x0 + x1) / 2, r.y + th - 0.02, r.t));
  // the gables above the walls, where the roof is higher than the room
  if (r.y > o.H + 0.001) {
    const [lo, hi] = a.slopes.map((s) => (o.H - s.y0) / s.k);
    W.tri([a.s[1], o.H, hi], [a.s[1], o.H, lo], [a.s[1], r.y, r.t], white, o.H); W.tri([a.s[0], o.H, lo], [a.s[0], o.H, hi], [a.s[0], r.y, r.t], white, o.H);
  }
  const top = R.mesh(shingled ? shingleMat() : tiles()), under = S.mesh(liningMat());
  if (!shingled) under.castShadow = false;
  out.add(top, under, B.mesh(plain()), bake(wood));
  if (!W.empty) out.add(W.mesh(o.facade));
  out.matrixAutoUpdate = false;
  out.matrix.makeBasis(new THREE.Vector3(a.u.x, 0, a.u.y), new THREE.Vector3(0, 1, 0), new THREE.Vector3(a.n.x, 0, a.n.y));
  return out;
}

/** Height a chimney at `p` has to reach: well clear of the roof, and over the ridge when that is near. */
export const chimneyTop = (a: Attic, p: Pt) => Math.max(slopeAt(a, acrossRidge(a, p)) + ROOF + 0.8, Math.abs(acrossRidge(a, p) - a.ridge.t) < 3 ? a.ridge.y + ROOF + 0.5 : 0);
/** Whether a point of the plan is under the roof. */
export const isUnder = (a: Attic, p: Pt) => { const s = alongRidge(a, p), t = acrossRidge(a, p); return s > a.s[0] && s < a.s[1] && t > a.t[0] && t < a.t[1]; };
