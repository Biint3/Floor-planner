// Keeps the plan together while walls are moved: room floors follow the faces of their walls,
// walls that end against a moved wall stay attached to it, and doors and windows stay where
// they are when their wall gets longer or shorter. Also measures the free distance on both
// sides of a wall, for the live dimensions.

import { dist, lerp, pointInPoly, polyCentroid, polyMiddle, projectOnSegment, wallDir, wallLen, wallNormal, type Floor, type Opening, type Pt, type Room, type Wall } from './model';
import { roomAtPoint } from './rooms';

type End = 'a' | 'b';
interface Frame { a: Pt; b: Pt; L: number; d: Pt; n: Pt }
/** Part of a room's outline and the wall it runs along, if any. `added`: starts at a corner the outline did not have.
 *  `face`: the wall face it belongs on (offset from the wall's centre line) when it lies elsewhere. */
interface Side { p: Pt; q: Pt; wall: Wall | null; added: boolean; face?: number }

/** How far a room's outline may lie from the face of its wall (m). */
const TOL = 0.08;
/** …and for a floor that was left behind when its wall was moved earlier. */
const LEFT_BEHIND = 0.35;
/** A floor edge further than this from its wall's face is put back on it when the wall moves. */
const OFF_FACE = 0.07;

const frame = (w: Wall): Frame => ({ a: { ...w.a }, b: { ...w.b }, L: wallLen(w), d: wallDir(w), n: wallNormal(w) });
const same = (p: Pt, q: Pt) => dist(p, q) < 1e-6;
const dot = (u: Pt, v: Pt) => u.x * v.x + u.y * v.y;
const minus = (p: Pt, q: Pt): Pt => ({ x: p.x - q.x, y: p.y - q.y });
const local = (f: Frame, p: Pt) => ({ s: dot(minus(p, f.a), f.d), off: dot(minus(p, f.a), f.n) });

/** Where a point that belongs to a wall goes when the wall moves: the same distance from its face and its nearest end. */
function carry(from: Frame, to: Frame, p: Pt, face?: number): Pt {
  const { s, off: at } = local(from, p), off = face ?? at;
  const [o, k] = s > from.L / 2 ? [to.b, s - from.L] : [to.a, s];
  return { x: o.x + to.d.x * k + to.n.x * off, y: o.y + to.d.y * k + to.n.y * off };
}

/** Where the lines through p (direction u) and q (direction v) cross; null when they are nearly parallel. */
function cross(p: Pt, u: Pt, q: Pt, v: Pt): Pt | null {
  const den = u.x * v.y - u.y * v.x;
  if (Math.abs(den) < 0.03 * Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || !den) return null;
  const k = ((q.x - p.x) * v.y - (q.y - p.y) * v.x) / den;
  return { x: p.x + u.x * k, y: p.y + u.y * k };
}

/** Split one side of a room's outline into the parts that run along different walls. `turn` is 1 when the room lies
 *  to the left of p→q, else -1; `reach` is how far from its face a wall may be. */
function sidesOf(p: Pt, q: Pt, walls: [Wall, Frame][], turn: 1 | -1, reach = TOL): Side[] {
  const E = dist(p, q);
  if (E < 1e-6) return [];
  const u = { x: (q.x - p.x) / E, y: (q.y - p.y) / E };
  const along: { w: Wall; lo: number; hi: number; miss: number; face: number }[] = [];
  let cap: Wall | null = null;
  for (const [w, f] of walls) {
    if (f.L < 1e-6) continue;
    const A = local(f, p), B = local(f, q), max = w.thickness / 2 + reach;
    const c = dot(u, f.d);
    if (Math.abs(c) > 0.995) {
      if (Math.max(Math.abs(A.off), Math.abs(B.off)) > max) continue;
      const at = (s: number) => Math.max(0, Math.min(E, (s - A.s) / c));
      const [lo, hi] = [at(0), at(f.L)].sort((x, y) => x - y);
      // the face on the room's side: seen along the wall the room is left or right of it
      const face = turn * Math.sign(c) * w.thickness / 2;
      if (hi - lo > 0.03) along.push({ w, lo, hi, miss: Math.abs((A.off + B.off) / 2 - face), face });
    } else if (Math.abs(c) < 0.1 && Math.max(Math.abs(A.off), Math.abs(B.off)) <= max) {
      // the short side around the free end of a wall
      const m = (A.s + B.s) / 2;
      if (Math.min(Math.abs(m), Math.abs(m - f.L)) <= max) cap = w;
    }
  }
  if (!along.length) return [{ p, q, wall: cap, added: false }];
  const cuts = [...new Set([0, E, ...along.flatMap((x) => [x.lo, x.hi])])].sort((x, y) => x - y);
  const parts: { lo: number; hi: number; w: Wall; face?: number }[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const lo = cuts[i], hi = cuts[i + 1], mid = (lo + hi) / 2;
    const best = along.filter((x) => x.lo <= mid && x.hi >= mid).sort((x, y) => x.miss - y.miss)[0];
    const last = parts[parts.length - 1];
    // stretches without a wall (corners, open plan) go with the wall beside them
    if (last && (!best || best.w === last.w || hi - lo < 0.03)) last.hi = hi;
    else if (best) parts.push({ lo: last ? lo : 0, hi, w: best.w, face: best.miss > OFF_FACE ? best.face : undefined });
  }
  return parts.map((x, i) => ({ p: i ? lerp(p, q, x.lo / E) : p, q: i < parts.length - 1 ? lerp(p, q, x.hi / E) : q, wall: x.w, added: i > 0, face: x.face }));
}

function outlineSides(poly: Pt[], walls: [Wall, Frame][]): Side[] {
  const turn = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p.x * q.y - q.x * p.y; }, 0) > 0 ? 1 : -1;
  const sides = poly.flatMap((p, i) => sidesOf(p, poly[(i + 1) % poly.length], walls, turn));
  // edges without a wall may have been left behind by one that no other edge of the room runs along
  const free = walls.filter(([w]) => !sides.some((s) => s.wall === w));
  return sides.flatMap((s) => (s.wall || dist(s.p, s.q) < 0.3 ? [s] : sidesOf(s.p, s.q, free, turn, LEFT_BEHIND)));
}

/** Create it before moving walls, move the ends of walls, then call `follow` (as often as needed: it always starts from the original plan). */
export class WallMove {
  private was = new Map<Wall, Frame>();
  private rooms: { r: Room; poly: Pt[]; sides: Side[] }[];
  private butts: { w: Wall; end: End; host: Wall; orig: Pt }[] = [];
  private openings: { o: Opening; w: Wall; t: number }[] = [];

  /** `stay`: ends that stay where they are, even when the wall they touch moves away. */
  constructor(private f: Floor, moving: { w: Wall; end: End }[], stay: { w: Wall; end: End }[] = []) {
    for (const w of f.walls) this.was.set(w, frame(w));
    const walls = [...this.was];
    this.rooms = f.rooms.map((r) => ({ r, poly: r.poly, sides: outlineSides(r.poly, walls) }));
    const hosts = new Set(moving.map((m) => m.w));
    for (const w of f.walls) for (const end of ['a', 'b'] as const) {
      if ([...moving, ...stay].some((m) => m.w === w && m.end === end)) continue;
      for (const host of hosts) {
        if (host === w || Math.abs(dot(wallNormal(host), wallDir(w))) < 0.3) continue;
        if (projectOnSegment(w[end], host.a, host.b).d <= host.thickness / 2 + 0.02) { this.butts.push({ w, end, host, orig: { ...w[end] } }); break; }
      }
    }
    for (const o of f.openings) { const w = f.walls.find((x) => x.id === o.wallId); if (w) this.openings.push({ o, w, t: o.t }); }
  }

  /** Length of a wall before the move. */
  lengthBefore(w: Wall): number { return this.was.get(w)?.L ?? wallLen(w); }

  /** How far a wall has moved sideways, along its normal. */
  shift(w: Wall): number {
    const f = this.was.get(w);
    return f ? dot(minus(lerp(w.a, w.b, 0.5), lerp(f.a, f.b, 0.5)), f.n) : 0;
  }

  follow() {
    for (const b of this.butts) {
      const was = this.was.get(b.host)!, now = frame(b.host), self = this.was.get(b.w)!;
      // lengthen or shorten along its own line, up to where the other wall now is
      const at = same(was.a, now.a) && same(was.b, now.b) ? null : cross(b.w[b.end === 'a' ? 'b' : 'a'], self.d, carry(was, now, b.orig), now.d);
      b.w[b.end] = at ?? { ...b.orig };
    }
    const now = new Map<Wall, Frame>();
    for (const [w, was] of this.was) if (!same(w.a, was.a) || !same(w.b, was.b)) now.set(w, frame(w));
    for (const { o, w, t } of this.openings) {
      const was = this.was.get(w)!, to = now.get(w);
      o.t = t;
      if (!to || same(was.a, to.a) === same(was.b, to.b) || to.L < 0.01) continue;
      const m = same(was.a, to.a) ? t * was.L : to.L - (1 - t) * was.L;
      const half = Math.min(0.5, o.width / 2 / to.L);
      o.t = Math.max(half, Math.min(1 - half, m / to.L));
    }
    for (const x of this.rooms) x.r.poly = x.poly;
    for (const x of this.rooms) {
      if (!x.sides.some((s) => s.wall && now.has(s.wall))) continue;
      x.r.poly = this.outline(x.sides, now) ?? this.redetect(x.r) ?? x.poly;
    }
  }

  private outline(sides: Side[], now: Map<Wall, Frame>): Pt[] | null {
    const moved = sides.map((s) => {
      const to = s.wall && now.get(s.wall);
      const go = (p: Pt) => (to ? carry(this.was.get(s.wall!)!, to, p, s.face) : p);
      const p = go(s.p), q = go(s.q);
      return { p, q, u: minus(q, p), long: dist(s.p, s.q) > 0.05 };
    });
    const out: { p: Pt; added: boolean }[] = [];
    const first: number[] = [], last: number[] = [];
    moved.forEach((m, i) => {
      const prev = moved[(i - 1 + moved.length) % moved.length];
      const x = cross(prev.p, prev.u, m.p, m.u);
      const pts = x && Math.min(dist(x, prev.q), dist(x, m.p)) < 0.6 ? [x] : dist(prev.q, m.p) < 1e-3 ? [m.p] : [prev.q, m.p];
      first.push(out.length);
      for (const p of pts) out.push({ p, added: sides[i].added && pts.length === 1 });
      last.push(out.length - 1);
    });
    // a side that turned around: the wall went past the far side of the room
    for (let i = 0; i < moved.length; i++) {
      const v = minus(out[first[(i + 1) % moved.length]].p, out[last[i]].p);
      if (moved[i].long && dot(v, moved[i].u) < 0) return null;
    }
    const kept = out.filter(({ p, added }, i) => {
      const a = out[(i - 1 + out.length) % out.length].p, b = out[(i + 1) % out.length].p;
      return !same(a, p) && !(added && projectOnSegment(p, a, b).d < 1e-4);
    });
    return kept.length >= 3 ? kept.map(({ p }) => ({ x: +p.x.toFixed(4), y: +p.y.toFixed(4) })) : null;
  }

  /** The room as the walls now enclose it, for moves its old outline can't follow. */
  private redetect(r: Room): Pt[] | null {
    const poly = roomAtPoint(this.f, polyMiddle(r.poly));
    return poly && !this.f.rooms.some((o) => o !== r && pointInPoly(polyCentroid(o.poly), poly)) ? poly : null;
  }
}

export interface Clearance { side: 1 | -1; /** Free distance from face to face (m). */ d: number; /** The stretch of the wall it holds for (m from end a). */ from: number; to: number }

/** Free distance from both faces of a wall to the walls facing it. */
export function clearances(f: Floor, w: Wall): Clearance[] {
  const L = wallLen(w), d = wallDir(w), n = wallNormal(w), step = 0.05;
  const out: Clearance[] = [];
  for (const side of [1, -1] as const) {
    const ray = { x: n.x * side, y: n.y * side };
    let run: (Clearance & { hit: Wall }) | null = null;
    const close = () => { if (run && run.to - run.from > 0.25) out.push({ side, d: run.d, from: run.from, to: run.to }); run = null; };
    for (let s = step / 2; s < L; s += step) {
      const c = { x: w.a.x + d.x * s, y: w.a.y + d.y * s };
      const face = { x: c.x + ray.x * (w.thickness / 2 + 0.01), y: c.y + ray.y * (w.thickness / 2 + 0.01) };
      let best: { o: Wall; d: number } | null = null, covered = false;
      for (const o of f.walls) {
        if (o === w) continue;
        if (projectOnSegment(face, o.a, o.b).d < o.thickness / 2) { covered = true; break; }
        const od = wallDir(o), cos = Math.abs(dot(wallNormal(o), ray));
        const x = cos > 0.3 ? cross(c, ray, o.a, od) : null;
        if (!x) continue;
        const along = dot(minus(x, o.a), od), k = dot(minus(x, c), ray) - w.thickness / 2 - o.thickness / 2 / cos;
        if (along >= 0 && along <= wallLen(o) && k > 0 && (!best || k < best.d)) best = { o, d: k };
      }
      if (covered || !best) { close(); continue; }
      const cur = run as (Clearance & { hit: Wall }) | null;
      if (cur && (cur.hit === best.o || Math.abs(cur.d - best.d) < 0.005)) { cur.to = s; cur.hit = best.o; continue; }
      close();
      run = { side, d: best.d, from: s, to: s, hit: best.o };
    }
    close();
  }
  return out;
}
