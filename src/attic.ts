// Rooms under the roof: when the ceiling of the top floor slopes up from two walls that face each other, a gable roof
// lies on those slopes, over low walls, instead of on top of the full height of the floor. Worked out from the plan,
// never stored. The model is in three-attic.ts.

import { slopeZones } from './slopes';
import { wallLen, wallNormal, type Floor, type Project, type Pt, type Wall } from './model';

/** How far the roof reaches out over the low walls and over the gables (m). */
export const EAVES = 0.5, VERGE = 0.4;

export interface Attic {
  /** Unit vectors along the ridge and across it. */
  u: Pt;
  n: Pt;
  /** The outer faces of the gables, along `u`. */
  s: [number, number];
  /** The outer faces of the low walls, along `n`. */
  t: [number, number];
  /** The two slopes: height = y0 + k · t, where t is the distance along `n`. The first one rises with t. */
  slopes: [{ y0: number; k: number }, { y0: number; k: number }];
  /** Where they meet, and how high above the floor. */
  ridge: { t: number; y: number };
}

/** Distance of a point along the ridge and across it. */
export const alongRidge = (a: Attic, p: Pt) => p.x * a.u.x + p.y * a.u.y;
export const acrossRidge = (a: Attic, p: Pt) => p.x * a.n.x + p.y * a.n.y;
/** Height of the ceiling under the roof, which carries on over the walls to the eaves. */
export const slopeAt = (a: Attic, t: number) => Math.min(...a.slopes.map((s) => s.y0 + s.k * t));

/** The roof that lies on the slopes of floor `i`, or null. */
export function atticOf(p: Project, i: number): Attic | null {
  const f = p.floors[i];
  if (i !== p.floors.length - 1 || p.roof !== 'gable') return null;
  const zones = slopeZones(f), len = (z: { a: Pt; b: Pt }) => Math.hypot(z.b.x - z.a.x, z.b.y - z.a.y);
  if (zones.length < 2) return null;
  const A = zones.reduce((m, z) => (len(z) > len(m) ? z : m)), n = A.n, u = { x: n.y, y: -n.x };
  const facing = zones.filter((z) => z.n.x * n.x + z.n.y * n.y < -0.999);
  if (!facing.length) return null;
  const B = facing.reduce((m, z) => (len(z) > len(m) ? z : m));
  const at = (v: Pt, q: Pt) => q.x * v.x + q.y * v.y, mid = (z: { a: Pt; b: Pt }) => ({ x: (z.a.x + z.b.x) / 2, y: (z.a.y + z.b.y) / 2 });
  const ta = at(n, mid(A)), tb = at(n, mid(B));
  if (tb - ta < 1) return null;
  const t: [number, number] = [ta - A.wall.thickness, tb + B.wall.thickness];
  // the house under it: every wall between the two low ones
  const inside = f.walls.filter((w) => !w.rail && [w.a, w.b].every((q) => at(n, q) > t[0] - 0.05 && at(n, q) < t[1] + 0.05));
  if (!inside.length) return null;
  const ends = inside.flatMap((w) => { const o = (Math.abs(at(u, wallNormal(w))) * w.thickness) / 2; return [w.a, w.b].flatMap((q) => [at(u, q) - o, at(u, q) + o]); });
  const s: [number, number] = [Math.min(...ends), Math.max(...ends)];
  // both slopes have to cover most of its length
  if ([A, B].some((z) => len(z) < 0.8 * (s[1] - s[0]) - 0.2)) return null;
  const slopes: Attic['slopes'] = [{ y0: A.knee - A.rise * ta, k: A.rise }, { y0: B.knee + B.rise * tb, k: -B.rise }];
  const rt = (slopes[1].y0 - slopes[0].y0) / (slopes[0].k - slopes[1].k);
  return { u, n, s, t, slopes, ridge: { t: rt, y: slopes[0].y0 + slopes[0].k * rt } };
}

const parallel = (a: Wall, b: Wall) => { const p = wallNormal(a), q = wallNormal(b); return Math.abs(p.x * q.x + p.y * q.y) > 0.999; };

/** Puts the rooms of a floor under the roof: its two long outer walls become low ones, with the ceiling sloping up from
 *  them (`on`), or stand up straight again. Tells whether there were walls to do it with. */
export function setAttic(f: Floor, on: boolean, knee: number, pitch: number): boolean {
  if (!on) { for (const w of f.walls) delete w.slope; return true; }
  const walls = f.walls.filter((w) => !w.rail && wallLen(w) > 0.3), long = new Map<Wall, number>();
  if (!walls.length) return false;
  // the ridge runs along the longer side of the house
  const L = (u: Pt) => { const k = walls.flatMap((w) => [w.a, w.b].map((q) => q.x * u.x + q.y * u.y)); return Math.max(...k) - Math.min(...k); };
  for (const w of walls) { const n = wallNormal(w); long.set(w, L({ x: n.y, y: -n.x }) - L(n)); }
  const lead = [...walls].sort((a, b) => long.get(b)! - long.get(a)! || wallLen(b) - wallLen(a))[0], n = wallNormal(lead);
  const at = (w: Wall) => ((w.a.x + w.b.x) / 2) * n.x + ((w.a.y + w.b.y) / 2) * n.y;
  const same = walls.filter((w) => parallel(w, lead)), lo = Math.min(...same.map(at)), hi = Math.max(...same.map(at));
  if (hi - lo < 1.5) return false;
  for (const w of f.walls) delete w.slope;
  for (const w of same) {
    const m = wallNormal(w), way = m.x * n.x + m.y * n.y > 0 ? 1 : -1;
    if (at(w) < lo + 0.05) w.slope = { side: way, knee, pitch };
    else if (at(w) > hi - 0.05) w.slope = { side: way > 0 ? -1 : 1, knee, pitch };
  }
  return true;
}
