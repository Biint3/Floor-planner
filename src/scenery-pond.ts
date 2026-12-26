// A lawn between a pond and a stream, with forest around: a paved yard along the home, a lane that comes in from the left over a
// wooden bridge, and a bathing jetty. Drawn as a map in metres for a home of 5.4 by 11 m; a home of another size
// pushes everything outwards. As everywhere, +z is where the home looks out to, and the pond lies there.

import * as THREE from 'three';
import { pointInPoly, projectOnSegment, type Pt } from './model';
import { bareTree, C, fbm, mix, noise, Plants, rock, step, type Spot } from './scenery-kit';
import { doorSteps, meadow, type Site } from './scenery-places';

type XZ = readonly [number, number];
const pts = (l: readonly XZ[]): Pt[] => l.map(([x, y]) => ({ x, y }));
const HOME = { w: 2.7, d: 5.5 };

/** Rounds off the corners of an outline. */
function smooth(l: Pt[], closed: boolean): Pt[] {
  const c = new THREE.CatmullRomCurve3(l.map((p) => new THREE.Vector3(p.x, 0, p.y)), closed, 'centripetal');
  return c.getPoints(l.length * 4).map((p) => ({ x: p.x, y: p.z }));
}
const POND = smooth(pts([[-14.6, 13.6], [-12.4, 12.2], [-9.8, 11.9], [-7, 12.9], [-5.2, 14.7], [-3.7, 18.1], [-1.7, 22.2], [-0.4, 26.2], [0.2, 30.8], [0.4, 36], [0.3, 41], [-0.8, 43.9], [-3.4, 44.4], [-6.4, 43.3], [-9.9, 41.1], [-12.2, 38.5], [-14.2, 34.6], [-15, 28.7], [-15.4, 22.3], [-15.5, 17.3]]), true);
const STREAM = smooth(pts([[-420, 40], [-260, -22], [-160, 16], [-112, 6], [-80.6, -2.9], [-59.6, -9.2], [-36.5, -10.2], [-21.8, -15.3], [-7.6, -16.3], [1.3, -14.4], [7.4, -11.2], [11.6, -6.4], [13.8, -1], [15.4, 2.3], [17.4, 7.4], [19.6, 12], [22.3, 17], [24.4, 19.9], [26.8, 20.8], [28.9, 19.8], [31.2, 16.9], [33.4, 13.9], [36, 13.4], [38.6, 16.2], [40.2, 21.3], [44.4, 26.5], [50.7, 23.9], [77, 28], [119, 20], [190, 46], [420, 10]]), false);
/** The overflow of the pond, which joins the stream. */
const BROOK = smooth(pts([[0.5, 43], [7, 45.6], [13.7, 44.2], [23.4, 38.9], [34.9, 34.4], [40.7, 30.7], [44.4, 26.7]]), false);
const ISLAND = { x: -8.3, y: 15.6, r: 1.5 };
const YARD = pts([[-8, -11.9], [-3.9, -11.9], [-2.8, -9.2], [-2.8, -5.2], [-1.9, -5.2], [-1.9, 4.6], [-0.6, 4.6], [-0.6, 7.8], [-8.7, 7.8], [-9.2, 3.2], [-7.1, 2.6]]);
const BRIDGE = pts([[-7, -11.8], [-8.6, -20.8]]), LANE = smooth(pts([[-8.6, -20.4], [-9.3, -23.8], [-12.6, -28], [-22.6, -33.5], [-38.5, -40.7], [-45, -47], [-55, -55], [-90, -69], [-150, -90], [-260, -130]]), false);
/** The gravel yard across the bridge, where cars turn around a small round bed. */
const GRAVEL = pts([[-7.4, -37.7], [-6.8, -38.6], [-3.7, -39.1], [-2.0, -38.7], [0.9, -39.8], [3.7, -40.1], [3.8, -34.2], [0.2, -33.8], [0.5, -30.5], [0.7, -27.0], [0.3, -22.0], [-2.9, -21.0], [-4.2, -22.5], [-6.6, -22.0], [-7.0, -20.3], [-9.8, -20.3], [-9.1, -22.6], [-10.6, -24.4], [-13.5, -26.4], [-14.1, -28.0], [-11.4, -32.0], [-8.1, -33.1], [-7.3, -33.8]]);
const BED = smooth(pts([[-9.3, -26.8], [-7.7, -28.0], [-2.9, -27.8], [-1.8, -26.0], [-2.2, -23.6], [-5.0, -22.9], [-7.4, -22.7], [-9.1, -24.0]]), true);
/** Distance into the gravel (m), below 0 outside it. */
function gravel(x: number, z: number): number {
  if (x < -18 || x > 8 || z < -44 || z > -16) return -9;
  const to = (l: Pt[]) => { const p = { x, y: z }, d = Math.min(toLine(x, z, l), projectOnSegment(p, l[l.length - 1], l[0]).d); return pointInPoly(p, l) ? d : -d; };
  return Math.min(to(GRAVEL), -to(BED));
}
const WOODS = [
  pts([[-75, -46], [-14, -42], [4, -40], [4, -78], [-75, -78]]),
  pts([[-75, -48], [-13, -48], [-13, -18], [-22, -18.5], [-36, -20], [-50, -25], [-75, -32]]),
  pts([[2, -60], [75, -60], [75, 16], [48, 11], [39, 7], [32, -2.5], [22, -8], [14, -13], [8, -20], [2, -32]]),
  pts([[11, 50], [21, 44], [27, 34], [36, 28], [50, 25], [75, 23], [75, 78], [6, 78]]),
  pts([[-75, 50], [-34, 47], [-22, 54], [-12, 78], [-75, 78]]),
];
/** Tall birches to the left of the home, close together: [x, z, height]. */
const GROVE = [
  [-22, -13.3, 19], [-27.4, -11.1, 18], [-19.5, -8.4, 21], [-33, -7.1, 16], [-32.3, -5.2, 17], [-30.9, -9.4, 16], [-28.2, -8.2, 19], [-17.4, 0.9, 22], [-18.9, 2.4, 20], [-19.7, -2.9, 19], [-18.2, 3.1, 18],
  [-24.4, 2.1, 19], [-24, 3.8, 18], [-25.3, 0.4, 17], [-30, 6.5, 17], [-28.6, 5.4, 19], [-27.9, 8, 18], [-26.6, 6.7, 20], [-29.4, 2.3, 16], [-28.6, 18.7, 16], [-27.6, 19.8, 17], [-26.4, 18.6, 14],
  [-44, 9.1, 15], [-42.7, 10.2, 14], [-46.4, 10.9, 13], [-41.1, 7.6, 16], [-43.4, 6.6, 15], [-36.3, 32.1, 14], [-35.2, 33.4, 12], [-23.5, 32.4, 15], [-25, 36.3, 13], [-26.6, 34.2, 14], [-19.2, 41, 12],
] as const;

/** Boulders at the head of the pond, on its right bank, by the grove and where the stream turns: [x, z, size]. */
const STONES = [
  [-15.4, 9.6, 0.35], [-13.2, 9.7, 0.4], [-13.8, 11.2, 0.3], [-16.6, 10.4, 0.32], [0.6, 23.1, 0.4], [1.1, 24, 0.32], [0.9, 25.2, 0.36], [1.7, 25.7, 0.28], [-18.8, 4.2, 0.4], [-18, 4.6, 0.3], [-17.3, 4.2, 0.34],
  [24.2, 22.6, 0.4], [25.1, 23.3, 0.5], [26, 22.9, 0.36], [26.8, 23.4, 0.44], [27.6, 22.9, 0.34], [25.6, 24.2, 0.36], [26.6, 24.4, 0.3], [-28.6, 21.6, 0.42], [-27.4, 22.4, 0.36], [2.9, -8.4, 0.4], [3.9, -8, 0.34],
] as const;

const toLine = (x: number, z: number, l: Pt[]) => { let d = Infinity; for (let i = 1; i < l.length; i++) d = Math.min(d, projectOnSegment({ x, y: z }, l[i - 1], l[i]).d); return d; };
/** Distance to the edge of the water: above 0 on land, below 0 in the water. */
function shore(x: number, z: number): number {
  const p = { x, y: z }, e = Math.min(toLine(x, z, POND), projectOnSegment(p, POND[POND.length - 1], POND[0]).d);
  const pond = pointInPoly(p, POND) ? Math.max(-e, ISLAND.r - Math.hypot(x - ISLAND.x, z - ISLAND.y)) : e;
  return Math.min(pond, toLine(x, z, STREAM) - 1.35 - noise(x, z, 9) * 0.3, Math.abs(x) < 60 ? toLine(x, z, BROOK) - 0.55 : Infinity);
}

export function pond(s: Site) {
  s.plants = new Plants(s.r, 27, 19);
  s.eye = [-0.3, 0.8, 2.3];
  const wide = s.hw - HOME.w, deep = s.hd - HOME.d;
  const on = (v: number, half: number, more: number) => (Math.abs(v) < half + more ? (v * half) / (half + more) : v - Math.sign(v) * more);
  /** From the map to the site and back: outside the home everything moves with its walls. */
  const X = (x: number) => (Math.abs(x) < HOME.w ? (x / HOME.w) * s.hw : x + Math.sign(x) * wide), Z = (z: number) => (Math.abs(z) < HOME.d ? (z / HOME.d) * s.hd : z + Math.sign(z) * deep);
  const map = (x: number, z: number): XZ => [on(x, HOME.w, wide), on(z, HOME.d, deep)];
  const wy = s.base - 0.62;
  s.water = { y: wy, deep: '#12191a', shallow: '#4c3829' };

  // the shore is asked for again and again at the same spots
  const land = (x: number, z: number, d: number) => { const far = Math.hypot(x, z); return s.base + step(9, 26, s.off(x, z)) * fbm(x, z, 24) * 0.22 + step(85, 320, far) * (fbm(x, z, 120, 2) + 0.55) * 9 * step(2, 40, d); };
  const height = (x: number, z: number) => {
    const m = map(x, z), d = shore(...m);
    return d < 0 ? wy + Math.max(d * (m[0] < 2 && m[1] > 8 ? 1.9 : 0.62), -2.2) : mix(wy + d * 0.45, land(x, z, d), step(0, 2, d));
  };
  const lawn = (x: number, z: number) => { const n = noise(x, z, 9, 3) * 2.4; return step(-28, -24, x + n) * (1 - step(12, 18, x + n)) * step(-13, -9, z + n) * (1 - step(48, 54, z + n)); };
  /** The stream lays down sand on the inside of its bends. */
  const spit = (x: number, z: number) => { if (x < 12 || x > 40 || z < -3 || z > 24) return 0; const d = toLine(x, z, STREAM); return (1 - step(1.6, 2.5 + noise(x, z, 4, 6), d)) * (z < 20.5 && x > 15 ? 1 : 0.35); };
  /** A patch of sand at the head of the pond. */
  const beach = (x: number, z: number) => 1 - step(0.8, 1.15, Math.hypot((x + 9.6) / 1.9, (z - 10.3) / 1.05) + noise(x, z, 1.5, 2) * 0.12);
  const wooded = (x: number, z: number) => {
    if (gravel(x, z) > -1.4 || pointInPoly({ x, y: z }, BED)) return false;
    const p = { x: x + noise(x, z, 8, 7) * 2, y: z + noise(x, z, 8, 9) * 2 };
    if (WOODS.some((w) => pointInPoly(p, w))) return true;
    return Math.hypot(x, z - 12) > 66 && fbm(x, z, 58, 4) > (x < 0 && Math.abs(z) < 60 ? 0.12 : -0.22); // rough meadows to the left
  };
  s.ground = {
    radius: 420, fine: 58 + Math.max(wide, deep, 0), colors: { sand: '#a8937f', soil: '#40382a' }, height,
    look: (x, z, h) => {
      const m = map(x, z), mown = lawn(...m), wood = wooded(...m) ? 1 : 0, bank = 1 - step(0.02, 0.2, h - wy), t = meadow(x, z, mix(0.86, 1, mown));
      const lane = m[1] < -19 ? 1 - step(1.1, 1.9, toLine(m[0], m[1], LANE)) : 0;
      const stones = step(-0.35, 0.35, gravel(...m) + noise(x, z, 1.7, 8) * 0.3), pale = 1.42 + noise(x, z, 3.2, 5) * 0.12 + noise(x, z, 11, 6) * 0.1;
      if (stones > 0.02) return { tint: [mix(t[0], pale, stones), mix(t[1], pale, stones), mix(t[2], pale, stones)] as Spot['tint'], sand: stones };
      return { tint: [t[0] * mix(1.08, 0.94, mown) * (1 - wood * 0.38), t[1] * (1 - wood * 0.32), t[2] * mix(0.8, 1, mown) * (1 - wood * 0.35)] as Spot['tint'], soil: Math.max(bank * 0.85 * (1 - spit(...m)), wood * 0.35), sand: Math.max(lane, beach(...m), spit(...m)) };
    },
  };
  const dry = (x: number, z: number, m = 0.35) => height(x, z) > wy + m;
  const lane = (x: number, z: number) => gravel(x, z) > -0.5 || (z < -9 && Math.min(toLine(x, z, LANE), toLine(x, z, BRIDGE)) < 3.2);
  const put = (kind: Parameters<Plants['add']>[0], x: number, z: number, h: number, tint?: string) => s.plants.add(kind, X(x), height(X(x), Z(z)), Z(z), h, tint, true);

  // trees that stand by themselves: the birch grove, the birches and spruces behind the home, and the old willow over the pond
  put('willow', 8.4, 39.5, 17, '#ffffd8');
  for (const [x, z, h] of GROVE) put('tallbirch', x, z, h);
  for (const [x, z, h] of [[3.6, -10.2, 14], [6.2, 1.7, 15], [7.1, 2.9, 14], [9.2, 10.6, 15], [10.6, 12.6, 17]] as const) put('tallbirch', x, z, h);
  for (const [x, z, h] of [[10.2, -10.2, 13], [8, -14.6, 11], [-4.6, -14.6, 14], [-4.8, -18.6, 13], [0.6, -11.2, 9], [18, -2.6, 14], [26.7, 2.4, 9], [31.2, -1, 14], [24.9, -9, 15], [19.5, 49.5, 12]] as const) put('spruce', x, z, h);
  for (const [x, z, h] of [[4.6, 3.4, 1.1], [5.6, 4.8, 1.3], [4.3, 5.2, 0.8], [-15.2, 10.6, 0.9], [-14.2, 10, 0.8], [-16, 11.1, 0.8], [-24.6, 5.4, 1.6], [-29, 9.4, 1.8], [-31.2, 0.4, 2], [-27.6, 21.4, 1.4], [32.6, 24.2, 1.6], [29.8, 23.8, 1.2], [35.4, 27, 1.8], [16.4, 35.4, 1.2], [13, 43, 1.4]] as const) put('bush', x, z, h, h < 1.4 && x < 6 && x > 0 ? '#ffe9e4' : '#dbe8c6');
  for (const [x, z] of [[-8.6, 15.4], [-7.8, 16.2], [-8.9, 16.3]] as const) put('bush', x, z, 0.8, '#dce6c4');

  // the bed in the middle of the gravel yard, with stones around it
  for (const [x, z, h] of [[-6.2, -26.4, 1.1], [-4.4, -25.2, 0.9], [-7.4, -25.2, 0.8], [-3.6, -26.6, 0.7], [-5.4, -24.2, 0.8]] as const) put('bush', x, z, h, '#cfd8c0');
  BED.forEach((q, i) => { if (i % 2) rock(s.solid, X(q.x), height(X(q.x), Z(q.y)), Z(q.y), 0.17 + (i % 5) * 0.025, s.r, '#a39c8e'); });

  const inWoods = (x: number, z: number) => { const m = map(x, z); return wooded(...m) && !lane(...m) && dry(x, z); };
  // spruces behind, more and more birches to the front
  const tree = (x: number, z: number, y: number) => { const k = s.r(), leafy = z > 20 ? 0.5 : 0.14; s.plants.add(k < leafy ? 'tallbirch' : k < 0.88 ? 'spruce' : 'pine', x, y, z, s.r.in(10, 18)); };
  s.scatter(700, 12, 72, inWoods, tree);
  s.scatter(1300, 72, 250, inWoods, tree);
  s.scatter(240, 24, 75, (x, z) => { const m = map(x, z); return !lawn(...m) && !wooded(...m) && !lane(...m) && dry(x, z) && noise(x, z, 14, 5) > 0.1; }, (x, z, y) => s.plants.add('bush', x, y, z, s.r.in(0.8, 2.4), '#cfe0b4'));
  s.scatter(3200, 9, 60, (x, z) => { const m = map(x, z), d = shore(...m); return d > 0.05 && d < 0.8 && noise(x, z, 6, 3) > -0.1 && !lane(...m) && !(m[0] > -5 && m[0] < 0.6 && m[1] > 25 && m[1] < 30); }, (x, z, y) => s.plants.add(s.r() < 0.3 ? 'reeds' : 'grass', x, y, z, s.r.in(0.5, 1.15), '#d8dcb0'));
  s.scatter(3000, 14, 58, (x, z) => { const m = map(x, z); return lawn(...m) < 0.4 && !lane(...m) && dry(x, z); }, (x, z, y) => s.plants.add('grass', x, y, z, s.r.in(0.3, 0.75), '#eeeec0'));

  // the paved yard and the bridge
  const yard = new THREE.ShapeGeometry(new THREE.Shape(YARD.map((p) => new THREE.Vector2(X(p.x), -Z(p.y))))).rotateX(-Math.PI / 2);
  s.solid.place(0, 0, 0); s.paving.add(yard, C('#ece3d8'), new THREE.Matrix4().makeTranslation(0, s.base + 0.03, 0));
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
  for (const [x, z, k] of STONES) rock(s.solid, X(x), height(X(x), Z(z)), Z(z), k, s.r, '#a39c8e');
  doorSteps(s);
  // trees without leaves: the one that leans over the pond, and two by the stream
  for (const [x, z, h, c, w] of [[-14.6, 41.6, 13, '#c9c1b4', 0.8], [29.4, 8, 8, '#a89f99', 1], [13.5, 25.9, 14, '#b9b1b0', 0.62]] as const) bareTree(s.solid.place(X(x), height(X(x), Z(z)), Z(z)), h, s.r, c, w);
  // a bench at the water, and logs along the yard
  const log = (x: number, z: number, len: number, turn: number, k: number, c: string) => s.solid.place(X(x), height(X(x), Z(z)) + k, Z(z), turn).add(new THREE.CylinderGeometry(k, k, len, 10), C(c), new THREE.Matrix4().makeRotationX(Math.PI / 2));
  log(-2.2, 18.6, 2.1, 0.6, 0.2, '#b3a48e'); log(-10.9, -8.2, 2.6, 0.25, 0.22, '#8b7a66'); log(-10.6, -5.2, 2.8, 0.05, 0.24, '#93816b'); log(-22.4, 23.4, 1.7, 0.3, 0.17, '#7d6c5a');
  s.solid.place(0, 0, 0);
  s.haze = [70, 400];
}
