// 3D models of the structural elements: columns, beams and stairs (steps and outlines from ../structure.ts).

import * as THREE from 'three';
import { areaFloor, FLOOR, type FloorKind } from '../floors';
import type { Pt } from '../model';
import { applyPbr } from '../pbr';
import { hSection, octagon, railSide, stairLayout, treadCount } from '../structure';
import { add, ball, blackMetal, board, boxGeo, disc, fabric, paint, peeled, rod, roundRect, skin, slab, stained, surfaceGeo, wf, wood, type Mat } from './kit';
import type { Piece } from './piece';

const shape = (p: Pt[]) => new THREE.Shape(p.map((q) => new THREE.Vector2(q.x, q.y)));

export function column({ g, f, w, d, floorHeight }: Piece) {
  // a hair taller than the walls, so the top of one that stands in a wall shows
  const H = (f.h ?? floorHeight) + (f.h ? 0 : 0.003), steel = f.kind === 'column-steel';
  const m = skin(() => (steel ? blackMetal() : wood('oak')));
  const outline = (k: number): THREE.Shape => {
    const a = w + k, b = d + k;
    return f.kind === 'column-round' ? new THREE.Shape(new THREE.EllipseCurve(0, 0, a / 2, b / 2, 0, Math.PI * 2, false, 0).getPoints(48))
      : f.kind === 'column-oct' ? shape(octagon(a, b)) : roundRect(a, b, 0.004);
  };
  if (steel) slab(g, shape(hSection(w, d)), H, m, 0, 0.001);
  else if (f.kind === 'column') add(g, boxGeo(w, H, d, { r: 0.004, grain: 'y' }), m, 0, H / 2, 0);
  else slab(g, outline(0), H, m, 0, 0.003);
  if (!f.trim) return;
  if (steel) { for (const y of [0, H - 0.015]) slab(g, roundRect(w + 0.08, d + 0.08, 0.004), 0.015, m, y, 0.001); return; }
  const k = Math.min(0.14, Math.max(0.05, Math.min(w, d) * 0.4));
  slab(g, outline(k), 0.1, m, 0, 0.004); slab(g, outline(k * 0.5), 0.05, m, 0.1, 0.004);
  slab(g, outline(k), 0.06, m, H - 0.06, 0.004); slab(g, outline(k * 0.5), 0.05, m, H - 0.11, 0.004);
}

/** A beam under the ceiling, along x. */
export function beam({ g, f, w, d, h, floorHeight }: Piece) {
  const deep = f.h ?? h;
  if (f.kind === 'beam-log') { logBeam(g, f.id ?? '', w, d, deep, floorHeight); return; }
  add(g, boxGeo(w, deep, d, { r: 0.004, grain: 'x' }), skin(() => wood('oak')), 0, floorHeight - deep / 2, 0);
}

/** A round log, not quite even, that lies with its flattened top against the ceiling. */
function logBeam(g: Piece['g'], id: string, w: number, d: number, deep: number, H: number) {
  // each log shows another part of the picture
  const n = [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 7), at = (n % 97) * 0.31, seed = n % 13;
  const m = skin(() => peeled('#d5bb98')), ry = Math.max(d, deep) / 2, y0 = H - deep + ry;
  const R = (a: number, x: number) => 1 + 0.012 * Math.sin(x * 1.9 + seed) + 0.01 * Math.sin(2 * a + x * 0.8 + seed) + 0.006 * Math.sin(3 * a - x * 3.1) - 0.028;
  const spot = (a: number, x: number, k: number): [number, number, number] => [x, Math.min(H, y0 - Math.cos(a) * ry * R(a, x) * k), -Math.sin(a) * (d / 2) * R(a, x) * k];
  const turn = Math.PI * 2, bevel = 0.008, long = Math.max(8, Math.round(w / 0.14));
  const skinGeo = surfaceGeo(40, long + 2, (u, v) => {
    const j = Math.round(v * (long + 2)), end = j === 0 || j === long + 2;
    return spot(u * turn + Math.PI, end ? (j ? w / 2 : -w / 2) : -w / 2 + bevel + ((w - 2 * bevel) * (j - 1)) / long, end ? 1 - bevel / (d / 2) : 1);
  }, [0.75, w]);
  const uv = skinGeo.getAttribute('uv') as THREE.BufferAttribute, p = skinGeo.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + seed * 0.11, p.getX(i) + at);
  add(g, skinGeo, m, 0, 0, 0);
  // the sawn ends show the rings around the middle
  for (const s of [-1, 1]) {
    const face = surfaceGeo(40, 1, (u, v) => spot(-s * u * turn + Math.PI, (s * w) / 2, Math.max(0.001, v * (1 - bevel / (d / 2)))), [0.02, d / 2]), q = face.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < q.count; i++) q.setXY(i, q.getY(i), q.getX(i) + at + s);
    add(g, face, m, 0, 0, 0);
  }
}

const laid = new Map<FloorKind, THREE.MeshStandardMaterial>();
/** A part of the floor in another finish, just over the floor of the room. Its first tile starts in the back left corner. */
export function floorArea({ g, f, w, d }: Piece) {
  const kind = areaFloor(f), geo = new THREE.PlaneGeometry(w, d), uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, (uv.getY(i) - 1) * d);
  let m = laid.get(kind);
  if (!m) laid.set(kind, m = applyPbr(Object.assign(new THREE.MeshStandardMaterial({ color: FLOOR[kind].color, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), { userData: { noShadow: true } }), kind));
  add(g, geo, m, 0, 0.007, 0, -Math.PI / 2);
}

/** Steps of boards from a terrace down to the ground; `floorHeight` is how high the terrace lies. The terrace is at 0. */
export function terraceSteps({ g, w, d, floorHeight }: Piece) {
  const n = treadCount(d), up = floorHeight > 1.6 ? 0.45 : Math.max(0.12, floorHeight), rise = up / (n + 1), deep = d / n, m = skin(() => stained('#96543a')), T = 0.028, half = w / 2;
  for (let i = 0; i < n; i++) {
    const y = -rise * (i + 1), z0 = -d / 2 + deep * i, k = Math.max(1, Math.round(deep / 0.145)), b = deep / k;
    for (let j = 0; j < k; j++) add(g, boxGeo(w, T, b - 0.006, { r: 0.003, grain: 'x' }), m, 0, y - T / 2, z0 + b * (j + 0.5));
    // boards close the front and the sides, down to the ground
    const low = i === n - 1 ? up + y + 0.04 : rise, h = low - T, end = z0 + deep - 0.012;
    if (h < 0.02) continue;
    add(g, boxGeo(w - 0.02, h, T, { r: 0.003, grain: 'x' }), m, 0, y - T - h / 2, end - T / 2);
    const side = up + y + 0.04 - T;
    for (const s of [-1, 1]) add(g, boxGeo(T, side, deep, { r: 0.003, grain: 'z' }), m, s * (half - 0.01 - T / 2), y - T - side / 2, end - deep / 2);
  }
}

/** The board along the side of a flight from a to b (x, y, z), cut upright at both ends and flat on the floor. */
function string(g: Piece['g'], a: number[], b: number[], t: number, h: number, m: Mat) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), k = (b[1] - a[1]) / L, top = b[1] - 0.034, at = (y: number) => Math.min(L, Math.max(0, (y - a[1]) / k));
  if (!(L > 0.02 && k > 0)) return;
  const low = (s: number) => Math.max(0, a[1] + k * s - h / 2), high = (s: number) => Math.min(top, a[1] + k * s + h / 2);
  const line = [0, at(h / 2), at(top - h / 2), L].sort((p, q) => p - q).filter((v, i, l) => !i || v - l[i - 1] > 1e-4);
  const side = new THREE.Shape([...line.map((v) => new THREE.Vector2(v, low(v))), ...line.reverse().map((v) => new THREE.Vector2(v, high(v)))]);
  const geo = new THREE.ExtrudeGeometry(side, { depth: t, bevelEnabled: false });
  geo.translate(0, 0, -t / 2);
  add(g, geo, m, a[0], 0, a[2], 0, -Math.atan2(b[2] - a[2], b[0] - a[0]));
}

export function stairs({ g, f, floorHeight }: Piece) {
  const H = f.h ?? floorHeight, { steps, flights } = stairLayout(f, floorHeight), n = steps.length, rise = H / n;
  const tread = wf('oak'), white = paint('#f1eee8', 0.5), pm = blackMetal(), under = f.stairs?.under ?? 'closed', spiral = f.kind === 'stairs-spiral';
  const runner = f.stairs?.runner ?? (f.kind === 'stairs' && under === 'closed');
  steps.forEach((s, i) => {
    const y = rise * (i + 1), t = s.kind === 'step' ? 0.034 : 0.045, [a, b] = s.front;
    const len = Math.hypot(b.x - a.x, b.y - a.y), turn = -Math.atan2(b.y - a.y, b.x - a.x);
    slab(g, shape(s.poly), t, tread, y - t, 0.005, { grain: Math.abs(Math.sin(turn)) > 0.7 ? 'z' : 'x' });
    if (under === 'solid') slab(g, shape(s.poly), y - t, white, 0, 0);
    else if (under === 'closed') add(g, boxGeo(len, rise - t + 0.004, 0.014, { r: 0.002, grain: 'x' }), white, (a.x + b.x) / 2, y - t - (rise - t) / 2, (a.y + b.y) / 2, 0, turn);
    if (runner && s.kind === 'step') {
      const c = s.poly.reduce((q, p) => ({ x: q.x + p.x / 4, y: q.y + p.y / 4 }), { x: 0, y: 0 }), deep = Math.hypot(s.poly[2].x - b.x, s.poly[2].y - b.y);
      const r = board(g, len * 0.62, 0.007, deep - 0.02, fabric('#8f8a7f', 'wool'), c.x, y, c.y, 'x', 0.003);
      r.rotation.y = turn;
    }
  });
  // the boards that carry the treads
  if (under !== 'solid') for (const q of flights) {
    const L = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y) || 1, nx = -(q.b.y - q.a.y) / L, nz = (q.b.x - q.a.x) / L, k = q.to - q.from + 1;
    const y0 = rise * q.from, y1 = rise * (q.from + k), h = Math.min(0.3, 0.12 + rise);
    for (const s of [-1, 1]) {
      const o = s * (q.width / 2 - 0.014);
      string(g, [q.a.x + nx * o, y0, q.a.y + nz * o], [q.b.x + nx * o, y1, q.b.y + nz * o], 0.028, h, under === 'open' ? tread : white);
    }
  }
  if (spiral) disc(g, 0.055, H + 0.95, pm, 0, 0, 0, 28);
  // balusters on every step, and the handrail over them
  const side = railSide(f);
  for (const k of ['l', 'r'] as const) {
    if (side === 'none' || (!spiral && side !== 'both' && side !== (k === 'l' ? 'left' : 'right'))) continue;
    const top: number[][] = [];
    steps.forEach((s, i) => {
      const c = s.poly.reduce((q, p) => ({ x: q.x + p.x / s.poly.length, y: q.y + p.y / s.poly.length }), { x: 0, y: 0 });
      for (const p of s[k]) {
        // a little in from the edge
        const D = Math.hypot(c.x - p.x, c.y - p.y) || 1, x = p.x + ((c.x - p.x) / D) * 0.02, z = p.y + ((c.y - p.y) / D) * 0.02, y = rise * (i + 1);
        rod(g, [x, y, z], [x, y + 0.87, z], 0.0075, pm);
        top.push([x, y + 0.87, z]);
      }
    });
    for (let i = 1; i < top.length; i++) { rod(g, top[i - 1], top[i], 0.022, tread); if (i > 1) ball(g, 0.022, tread, ...(top[i - 1] as [number, number, number])); }
  }
}
