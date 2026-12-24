// A lawn between a pond and a stream, with forest around: a paved yard along the home, a lane that comes in over a
// wooden bridge, and a bathing jetty. Drawn as a map in metres for a home of 5.4 by 11 m; a home of another size
// pushes everything outwards. As everywhere, +z is where the home looks out to, and the pond lies there.

import * as THREE from 'three';
import { pointInPoly, projectOnSegment, type Pt } from './model';
import { C, fbm, mix, noise, Plants, rock, step, type Spot } from './scenery-kit';
import { doorSteps, meadow, type Site } from './scenery-places';

type XZ = readonly [number, number];
const pts = (l: readonly XZ[]): Pt[] => l.map(([x, y]) => ({ x, y }));
const HOME = { w: 2.7, d: 5.5 };

/** Rounds off the corners of an outline. */
function smooth(l: Pt[], closed: boolean): Pt[] {
  const c = new THREE.CatmullRomCurve3(l.map((p) => new THREE.Vector3(p.x, 0, p.y)), closed, 'centripetal');
  return c.getPoints(l.length * 4).map((p) => ({ x: p.x, y: p.z }));
}
const POND = smooth(pts([[-15.7, 14.4], [-11.3, 11.8], [-6.6, 12.4], [-4.7, 15.8], [-3.4, 20.2], [-1.3, 25.5], [0.3, 30.7], [2.4, 38], [0.8, 44], [-2.9, 45.6], [-7.1, 44.4], [-12.3, 41.2], [-15.3, 34.9], [-16.5, 24.4]]), true);
const STREAM = smooth(pts([[-420, 40], [-260, -22], [-160, 16], [-112, 6], [-80.6, -2.9], [-59.6, -9.2], [-36.5, -10.2], [-21.8, -15.3], [-7.6, -16.3], [1.3, -14.4], [9.7, -11.8], [16.2, -8.1], [18.6, -5], [14.4, -1.6], [17.1, 3.4], [18.6, 9.7], [20.7, 15], [24.4, 21.3], [30.7, 18.6], [34.9, 13.9], [38.3, 16.5], [40.2, 21.3], [44.4, 26.5], [50.7, 23.9], [77, 28], [119, 20], [190, 46], [420, 10]]), false);
/** The overflow of the pond, which joins the stream. */
const BROOK = smooth(pts([[0.5, 43], [7, 45.6], [13.7, 44.2], [23.4, 38.9], [34.9, 34.4], [40.7, 30.7], [44.4, 26.7]]), false);
const ISLAND = { x: -8.3, y: 15.6, r: 1.5 };
const YARD = pts([[-8, -11.9], [-3.9, -11.9], [-2.8, -9.2], [-2.8, 5.7], [-0.6, 5.7], [-0.6, 7.8], [-8.7, 7.8], [-9.2, 3.2], [-7.1, 2.6]]);
const BRIDGE = pts([[-7, -11.8], [-8.6, -20.8]]), LANE = smooth(pts([[-8.6, -20.4], [-9.6, -30], [-14, -48], [-22, -80], [-24, -140], [-60, -240]]), false);
const WOODS = [
  pts([[-38, -27], [-11, -27], [-11, -9], [-14, -4], [-14, 5], [-18, 12], [-24, 10], [-31, 5], [-38, -4]]),
  pts([[-5, -42], [18, -42], [14, -14], [4, -10.5], [-4.5, -11.5]]),
  pts([[12, -42], [62, -42], [62, -5], [48, 14], [44, 12], [27, 4], [26, -4], [20, -12]]),
  pts([[-72, 42], [-30, 41], [-18, 45], [-13, 54], [-10, 72], [-72, 72]]),
  pts([[14, 72], [17, 50], [28, 41], [45, 34], [72, 31], [72, 72]]),
];

const toLine = (x: number, z: number, l: Pt[]) => { let d = Infinity; for (let i = 1; i < l.length; i++) d = Math.min(d, projectOnSegment({ x, y: z }, l[i - 1], l[i]).d); return d; };
/** Distance to the edge of the water: above 0 on land, below 0 in the water. */
function shore(x: number, z: number): number {
  const p = { x, y: z }, e = Math.min(toLine(x, z, POND), projectOnSegment(p, POND[POND.length - 1], POND[0]).d);
  const pond = pointInPoly(p, POND) ? Math.max(-e, ISLAND.r - Math.hypot(x - ISLAND.x, z - ISLAND.y)) : e;
  return Math.min(pond, toLine(x, z, STREAM) - 1.15 - noise(x, z, 9) * 0.3, Math.abs(x) < 60 ? toLine(x, z, BROOK) - 0.55 : Infinity);
}

export function pond(s: Site) {
  s.plants = new Plants(s.r, 40, 26);
  s.eye = [-1.3, 1, 3.35];
  const wide = s.hw - HOME.w, deep = s.hd - HOME.d;
  const on = (v: number, half: number, more: number) => (Math.abs(v) < half + more ? (v * half) / (half + more) : v - Math.sign(v) * more);
  /** From the map to the site and back: outside the home everything moves with its walls. */
  const X = (x: number) => (Math.abs(x) < HOME.w ? (x / HOME.w) * s.hw : x + Math.sign(x) * wide), Z = (z: number) => (Math.abs(z) < HOME.d ? (z / HOME.d) * s.hd : z + Math.sign(z) * deep);
  const map = (x: number, z: number): XZ => [on(x, HOME.w, wide), on(z, HOME.d, deep)];
  const wy = s.base - 0.62;
  s.water = { y: wy, deep: '#161f1d', shallow: '#3f4d40' };

  // the shore is asked for again and again at the same spots
  const land = (x: number, z: number, d: number) => { const far = Math.hypot(x, z); return s.base + step(9, 26, s.off(x, z)) * fbm(x, z, 24) * 0.22 + step(85, 320, far) * (fbm(x, z, 120, 2) + 0.55) * 9 * step(2, 40, d); };
  const height = (x: number, z: number) => {
    const d = shore(...map(x, z));
    return d < 0 ? wy + Math.max(d * 0.62, -2.2) : mix(wy + d * 0.45, land(x, z, d), step(0, 2, d));
  };
  const lawn = (x: number, z: number) => { const n = noise(x, z, 9, 3) * 2.4; return step(-28, -24, x + n) * (1 - step(12, 18, x + n)) * step(-13, -9, z + n) * (1 - step(48, 54, z + n)); };
  const wooded = (x: number, z: number) => {
    const p = { x: x + noise(x, z, 8, 7) * 2, y: z + noise(x, z, 8, 9) * 2 };
    if (WOODS.some((w) => pointInPoly(p, w))) return true;
    return Math.hypot(x, z - 12) > 66 && fbm(x, z, 58, 4) > (x < 0 && Math.abs(z) < 60 ? 0.12 : -0.22); // rough meadows to the left
  };
  s.ground = {
    radius: 420, fine: 58 + Math.max(wide, deep, 0), colors: { sand: '#a8937f', soil: '#40382a' }, height,
    look: (x, z, h) => {
      const m = map(x, z), mown = lawn(...m), wood = wooded(...m) ? 1 : 0, bank = 1 - step(0.02, 0.2, h - wy), t = meadow(x, z, mix(0.86, 1, mown));
      const lane = m[1] < -19 ? 1 - step(1.1, 1.9, toLine(m[0], m[1], LANE)) : 0;
      return { tint: [t[0] * mix(1.08, 0.94, mown) * (1 - wood * 0.38), t[1] * (1 - wood * 0.32), t[2] * mix(0.8, 1, mown) * (1 - wood * 0.35)] as Spot['tint'], soil: Math.max(bank * 0.85, wood * 0.35), sand: lane };
    },
  };
  const dry = (x: number, z: number, m = 0.35) => height(x, z) > wy + m;
  const lane = (x: number, z: number) => z < -9 && Math.min(toLine(x, z, LANE), toLine(x, z, BRIDGE)) < 3.2;
  const put = (kind: Parameters<Plants['add']>[0], x: number, z: number, h: number, tint?: string) => s.plants.add(kind, X(x), height(X(x), Z(z)), Z(z), h, tint);

  // trees that stand by themselves: the row behind the home, those over the pond, and the old willow
  put('willow', 9.5, 39.5, 14);
  for (const [x, z, h] of [[6.9, -8.8, 8], [9.2, -5.2, 9.5], [10.6, -0.6, 8], [9.9, 4.4, 9], [11.6, 8.6, 10], [13.6, 12.6, 9]] as const) put(x > 10 ? 'oak' : 'birch', x, z, h, x > 10 ? '#b9cbb4' : '#b4c49c');
  for (const [x, z, h] of [[2.6, 23.6, 8], [5.8, 26, 10], [4.4, 30.4, 9.5], [8.6, 29.4, 11], [6.2, 34, 8.5], [14, 19, 10], [15.8, 22.6, 11], [13.4, 25.6, 9], [18, 26.4, 8], [24.4, 31.8, 5]] as const) put('oak', x, z, h, '#9fb39c');
  for (const [x, z, h] of [[-37, 14.4, 11], [-39.6, 27.6, 13], [-37.6, 30.4, 12], [-41, 31, 10], [-28.6, 29.7, 11], [-27.4, 27.4, 8], [-31, 11.6, 9], [-30.4, 15.4, 10], [-29.8, 19.4, 8]] as const) put('spruce', x, z, h);
  for (const [x, z, h] of [[4.6, 3.4, 1.1], [5.6, 4.6, 1.3], [4.3, 5.2, 0.8], [-15.4, 10.4, 1.5], [-14, 9.8, 1.2], [-16.4, 11.4, 1.1], [23, 4.6, 1.2], [24.6, 6.8, 1.4], [22.4, 8, 1], [28.6, 27.6, 1.6], [27.4, 29.4, 1.2], [35.4, 27, 1.8], [16.4, 35.4, 1.2]] as const) put('bush', x, z, h, h < 1.4 && x < 6 ? '#ffe9e4' : '#dbe8c6');
  for (const [x, z] of [[-8.6, 15.4], [-7.8, 16.2], [-8.9, 16.3]] as const) put('bush', x, z, 0.8, '#dce6c4');

  const inWoods = (x: number, z: number) => { const m = map(x, z); return wooded(...m) && !lane(...m) && dry(x, z); };
  const tree = (x: number, z: number, y: number) => { const k = s.r(); s.plants.add(k < 0.62 ? 'spruce' : k < 0.8 ? 'pine' : 'birch', x, y, z, s.r.in(9, 17)); };
  s.scatter(820, 12, 72, inWoods, tree);
  s.scatter(1300, 72, 250, inWoods, tree);
  s.scatter(240, 24, 75, (x, z) => { const m = map(x, z); return !lawn(...m) && !wooded(...m) && !lane(...m) && dry(x, z) && noise(x, z, 14, 5) > 0.1; }, (x, z, y) => s.plants.add('bush', x, y, z, s.r.in(0.8, 2.4), '#cfe0b4'));
  s.scatter(3200, 9, 60, (x, z) => { const m = map(x, z), d = shore(...m); return d > 0.05 && d < 0.8 && noise(x, z, 6, 3) > -0.1 && !lane(...m) && !(m[0] > -5 && m[0] < 0.6 && m[1] > 25 && m[1] < 30); }, (x, z, y) => s.plants.add(s.r() < 0.3 ? 'reeds' : 'grass', x, y, z, s.r.in(0.5, 1.15), '#d8dcb0'));
  s.scatter(3000, 14, 58, (x, z) => { const m = map(x, z); return lawn(...m) < 0.4 && !lane(...m) && dry(x, z); }, (x, z, y) => s.plants.add('grass', x, y, z, s.r.in(0.3, 0.75), '#eeeec0'));

  // the paved yard and the bridge
  const yard = new THREE.ShapeGeometry(new THREE.Shape(YARD.map((p) => new THREE.Vector2(X(p.x), -Z(p.y))))).rotateX(-Math.PI / 2);
  s.solid.place(0, 0, 0); s.paving.add(yard, C('#dcc3b0'), new THREE.Matrix4().makeTranslation(0, s.base + 0.03, 0));
  const boards = (a: Pt, b: Pt, half: number, y: number, rails: boolean) => {
    const p = { x: X(a.x), y: Z(a.y) }, q = { x: X(b.x), y: Z(b.y) }, len = Math.hypot(q.x - p.x, q.y - p.y), S = s.solid.place(p.x, y, p.y, Math.atan2(q.x - p.x, q.y - p.y)), wood = ['#a08c76', '#ad9a83', '#95836d'];
    for (let i = 0; i * 0.2 < len; i++) S.box(-half, -0.05, i * 0.2, half, 0, Math.min(len, i * 0.2 + 0.185), C(wood[(i * 7) % 3]), true);
    for (const e of [-1, 1]) {
      S.box(e * (half - 0.1) - 0.08, -0.3, 0, e * (half - 0.1) + 0.08, -0.05, len, C('#6f604e'), true);
      if (!rails) continue;
      for (let i = 0; i <= 5; i++) S.box(e * half - 0.05, -0.3, (i / 5) * (len - 0.1), e * half + 0.05, 1, (i / 5) * (len - 0.1) + 0.1, C('#84725c'));
      for (const h of [0.5, 0.95]) S.box(e * half - 0.035, h, 0, e * half + 0.035, h + 0.1, len, C('#93806a'), true);
    }
    const nx = ((q.y - p.y) / len) * half, ny = (-(q.x - p.x) / len) * half;
    s.boards.push({ y, poly: [{ x: p.x + nx, y: p.y + ny }, { x: q.x + nx, y: q.y + ny }, { x: q.x - nx, y: q.y - ny }, { x: p.x - nx, y: p.y - ny }] });
  };
  boards(BRIDGE[0], BRIDGE[1], 1.15, s.base + 0.05, true);
  // the jetty: a gangway from the bank to a platform out on the water
  boards({ x: 0.6, y: 27.2 }, { x: -3, y: 27.8 }, 0.6, wy + 0.42, false);
  boards({ x: -4.4, y: 26.4 }, { x: -4.4, y: 30.3 }, 1.5, wy + 0.42, false);
  for (const [x, z] of [[-5.7, 26.6], [-3.1, 26.6], [-5.7, 30.1], [-3.1, 30.1]] as const) s.solid.place(X(x), wy, Z(z)).add(new THREE.CylinderGeometry(0.08, 0.08, 3, 8), C('#75654f'), new THREE.Matrix4().makeTranslation(0, -0.9, 0));

  // a ring of stones for a fire, a swing by the far trees, and a few boulders at the head of the pond
  const [fx, fz] = [X(-21.6), Z(24)], fy = height(fx, fz);
  for (let i = 0; i < 9; i++) rock(s.solid.place(0, 0, 0), fx + Math.cos(i * 0.7) * 0.62, fy, fz + Math.sin(i * 0.7) * 0.62, 0.17, s.r, '#77726a');
  s.solid.place(fx, fy, fz).add(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 14), C('#3a2f28'));
  const gx = X(-8.1), gz = Z(49.6), S = s.solid.place(gx, height(gx, gz), gz, 0.2), post = C('#8a745a');
  for (const x of [-1.6, 1.6]) for (const e of [-1, 1]) S.quad([x - 0.05, 0, e * 0.9 + 0.05], [x + 0.05, 0, e * 0.9 + 0.05], [x + 0.05, 2.3, 0.05], [x - 0.05, 2.3, 0.05], post), S.quad([x + 0.05, 0, e * 0.9 - 0.05], [x - 0.05, 0, e * 0.9 - 0.05], [x - 0.05, 2.3, -0.05], [x + 0.05, 2.3, -0.05], post);
  S.box(-1.75, 2.24, -0.06, 1.75, 2.36, 0.06, post, true);
  for (const x of [-0.75, 0.75]) { S.box(x - 0.24, 0.5, -0.1, x + 0.24, 0.54, 0.1, C('#5f4d3b'), true); for (const e of [-0.22, 0.22]) S.box(x + e - 0.01, 0.52, -0.01, x + e + 0.01, 2.26, 0.01, C('#3c3c3c')); }
  s.solid.place(0, 0, 0);
  for (const [x, z, k] of [[-10.6, 11.2, 0.5], [-9.7, 10.9, 0.35], [-11.5, 11.3, 0.3], [-1.6, 24, 0.3], [-15.8, 20, 0.35]] as const) rock(s.solid, X(x), height(X(x), Z(z)), Z(z), k, s.r, '#a39c8e');
  doorSteps(s);
  s.haze = [70, 400];
}
