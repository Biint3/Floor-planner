// Keeps furniture out of walls: an item being moved or resized stops at a wall (and slides
// along it) instead of passing through. Door openings can be passed; windows are solid.
// Dragged on until it fits on the other side, an item hops over the wall into that room.

import { DEF } from './furniture';
import { isBike } from './bikes';
import { pointInPoly, wallDir, wallLen, wallNormal, type Floor, type Furniture, type Pt } from './model';
import { detectRooms } from './rooms';
import { isStructure } from './structure';

type Box = Pick<Furniture, 'x' | 'y' | 'w' | 'd' | 'rot'>;

export function corners(b: Box, shrink = 0): Pt[] {
  const a = (b.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const hw = Math.max(0.005, b.w / 2 - shrink), hd = Math.max(0.005, b.d / 2 - shrink);
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, ly]) => ({ x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c }));
}

/** Solid wall pieces as rectangles (door and gap openings left out). */
function wallRects(f: Floor): Pt[][] {
  const out: Pt[][] = [];
  for (const w of f.walls) {
    const L = wallLen(w);
    if (L < 0.02) continue;
    const holes = f.openings
      .filter((o) => o.wallId === w.id && o.kind !== 'window')
      .map((o) => [Math.max(0, o.t * L - o.width / 2), Math.min(L, o.t * L + o.width / 2)] as [number, number])
      .sort((p, q) => p[0] - q[0]);
    const spans: [number, number][] = [];
    let cur = 0;
    for (const [s, e] of holes) { if (s > cur + 1e-3) spans.push([cur, s]); cur = Math.max(cur, e); }
    if (cur < L - 1e-3) spans.push([cur, L]);
    const dir = wallDir(w), n = wallNormal(w), t = w.thickness / 2;
    for (let [s, e] of spans) {
      // close the corners where walls meet
      if (s < 1e-3) s = -t;
      if (e > L - 1e-3) e = L + t;
      const p = (u: number, v: number) => ({ x: w.a.x + dir.x * u + n.x * v, y: w.a.y + dir.y * u + n.y * v });
      out.push([p(s, -t), p(e, -t), p(e, t), p(s, t)]);
    }
  }
  return out;
}

export function overlaps(a: Pt[], b: Pt[]): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const ax = -(q.y - p.y), ay = q.x - p.x;
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const v of a) { const d = v.x * ax + v.y * ay; minA = Math.min(minA, d); maxA = Math.max(maxA, d); }
      for (const v of b) { const d = v.x * ax + v.y * ay; minB = Math.min(minB, d); maxB = Math.max(maxB, d); }
      if (maxA <= minB || maxB <= minA) return false;
    }
  }
  return true;
}

/** Items that walls stop: not wall- or ceiling-mounted pieces, wall-hung bikes, stairs or columns (those may stand in a wall). */
export function wallsStop(fu: Furniture): boolean {
  const def = DEF[fu.kind];
  if (!def || def.wall || def.ceiling || isStructure(fu.kind) || fu.kind === 'car') return false;
  if (isBike(fu.kind) && fu.mount && fu.mount !== 'floor') return false;
  return true;
}

export class WallStop {
  private rects: Pt[][];
  private drawn: Pt[][];
  private closed: Pt[][] | null = null;
  constructor(private f: Floor) { this.rects = wallRects(f); this.drawn = f.rooms.map((r) => r.poly); }
  /** The room a point is in: a drawn one, or else a space closed in by walls. Null outdoors. */
  private roomOf(p: Pt): Pt[] | null {
    const inside = (poly: Pt[]) => pointInPoly(p, poly);
    return this.drawn.find(inside) ?? (this.closed ??= detectRooms(this.f)).find(inside) ?? null;
  }
  /** Whether a footprint cuts into a wall (touching is fine). */
  hits(b: Box, tolerance = 0.002): boolean {
    const c = corners(b, tolerance);
    return this.rects.some((r) => overlaps(c, r));
  }
  /** Clearly inside a wall already (e.g. placed there before), so it shouldn't be trapped. */
  stuck(b: Box): boolean { return this.hits(b, 0.03); }
  /** Last free point on the way from `from` to `to` (swept, so a fast drag can't jump a wall). */
  /** Stopping test: keeps a millimetre clear of the wall face. */
  private touch(b: Box): boolean { return this.hits(b, -0.001); }
  private sweep(b: Box, from: Pt, to: Pt): { p: Pt; blocked: boolean } {
    const at = (t: number) => ({ ...b, x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
    const n = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.04));
    let lo = 0;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (!this.touch(at(t))) { lo = t; continue; }
      let hi = t;
      for (let k = 0; k < 10; k++) { const m = (lo + hi) / 2; if (this.touch(at(m))) hi = m; else lo = m; }
      const q = at(lo);
      return { p: { x: q.x, y: q.y }, blocked: true };
    }
    return { p: { ...to }, blocked: false };
  }
  /**
   * Where an item held back by a wall lands on the other side of it, or null while it should
   * stay put. It has to be dragged to where it fits in a room (never out of the house). Into
   * another room it may still be a little short of that, so that tight rooms can be reached.
   */
  private hop(b: Box, from: Pt, to: Pt): Pt | null {
    const room = this.roomOf(to);
    if (!room) return null;
    if (!this.touch({ ...b, ...to })) return to;
    if (this.roomOf(from) === room) return null;
    const reach = Math.min(0.2, Math.min(b.w, b.d) / 4);
    for (let r = 0.01; r <= reach; r += 0.01) {
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4, p = { x: to.x + Math.cos(a) * r, y: to.y + Math.sin(a) * r };
        if (pointInPoly(p, room) && !this.touch({ ...b, ...p })) return p;
      }
    }
    return null;
  }
  /** Moves from `from` towards `to`: walls stop it and it slides along them, until it fits in the room beyond. */
  move(b: Box, from: Pt, to: Pt): { x: number; y: number; blocked: boolean } {
    const s = this.sweep(b, from, to);
    if (!s.blocked) return { ...s.p, blocked: false };
    const over = this.hop(b, from, to);
    if (over) return over === to ? { ...to, blocked: false } : this.slideTo(b, over, to);
    return this.slideTo(b, from, to);
  }
  private slideTo(b: Box, from: Pt, to: Pt): { x: number; y: number; blocked: boolean } {
    const s = this.sweep(b, from, to);
    if (!s.blocked) return { ...s.p, blocked: false };
    // slide along the wall: the remaining x motion, then the remaining y motion (and the other order)
    const slide = (first: 'x' | 'y') => {
      const a = this.sweep(b, s.p, first === 'x' ? { x: to.x, y: s.p.y } : { x: s.p.x, y: to.y }).p;
      return this.sweep(b, a, first === 'x' ? { x: a.x, y: to.y } : { x: to.x, y: a.y }).p;
    };
    const best = [slide('x'), slide('y')].sort((p, q) => Math.hypot(p.x - to.x, p.y - to.y) - Math.hypot(q.x - to.x, q.y - to.y))[0];
    return { ...best, blocked: true };
  }
  /** Grows or shrinks from `prev` towards `next`, stopping where the item would enter a wall. */
  resize(prev: Box, next: Box): { box: Box; blocked: boolean } {
    if (!this.touch(next)) return { box: next, blocked: false };
    if (this.stuck(prev)) return { box: next, blocked: false }; // already inside a wall: don't trap it
    const at = (t: number): Box => ({
      rot: next.rot,
      x: prev.x + (next.x - prev.x) * t, y: prev.y + (next.y - prev.y) * t,
      w: prev.w + (next.w - prev.w) * t, d: prev.d + (next.d - prev.d) * t,
    });
    let lo = 0, hi = 1;
    for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (this.touch(at(m))) hi = m; else lo = m; }
    return { box: at(lo), blocked: true };
  }
}

/**
 * Moves an item to `to`, stopped by walls. An item that already sits in a wall moves freely
 * until it is clear. Returns whether a wall stopped it.
 */
export function moveItem(stop: WallStop, fu: Furniture, to: Pt): boolean {
  if (!wallsStop(fu) || stop.stuck(fu)) { fu.x = to.x; fu.y = to.y; return false; }
  const r = stop.move(fu, { x: fu.x, y: fu.y }, to);
  fu.x = +r.x.toFixed(4); fu.y = +r.y.toFixed(4);
  return r.blocked;
}
