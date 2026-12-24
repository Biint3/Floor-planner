// Moving, turning, copying and deleting several selected things together.

import { WallStop, wallsStop } from './collide';
import { dist, pointInPoly, uid, wallDir, wallLen, wallNormal, type Floor, type Furniture, type Opening, type Pt, type Wall } from './model';
import { freeSpans } from './openings';
import { boundsOf, wallsAround, type Ref } from './selection';
import { Riders, standsOn } from './surfaces';
import { putDown } from './unpack';
import { WallMove } from './wallmove';

const near = (p: Pt, q: Pt) => dist(p, q) < 1e-3;

const idsOf = (items: Ref[], t: Ref['type']) => new Set(items.filter((r) => r.type === t).map((r) => r.id));
/** What stands on the pieces of a group and is not in it itself. */
function ridersOf(f: Floor, pieces: Set<string>): Set<string> {
  return new Set(f.furniture.filter((x) => pieces.has(x.id)).flatMap((x) => new Riders(f, x).ids).filter((id) => !pieces.has(id)));
}

/** Create it before the move, then call `to` with the distance from the start, as often as needed. Furniture keeps its
 *  arrangement and walls stop it, unless walls move too. Walls take the corners they share, their doors and windows and
 *  the floors along. Doors and windows on a wall that stays slide along it. */
export class GroupMove {
  private readonly furniture: { fu: Furniture; x: number; y: number; rides: boolean }[];
  private readonly ends: { w: Wall; end: 'a' | 'b'; orig: Pt }[] = [];
  private readonly walls: WallMove | null = null;
  private readonly rooms: { r: Floor['rooms'][number]; poly: Pt[] }[] = [];
  private readonly slides: { list: { o: Opening; t: number }[]; d: Pt; L: number; lo: number; hi: number }[] = [];
  /** The only direction the group can move in: across its walls, while other walls hang on to them. */
  private readonly across: Pt | null = null;
  private stop: WallStop | null = null;
  private now: Pt = { x: 0, y: 0 };

  constructor(private f: Floor, items: Ref[]) {
    const fus = idsOf(items, 'furniture'), ws = idsOf(items, 'wall'), os = idsOf(items, 'opening'), rs = idsOf(items, 'room'), on = ridersOf(f, fus);
    this.furniture = f.furniture.filter((x) => fus.has(x.id) || on.has(x.id)).map((fu) => ({ fu, x: fu.x, y: fu.y, rides: on.has(fu.id) }));
    const walls = f.walls.filter((w) => ws.has(w.id));
    if (walls.length) {
      const corners = walls.flatMap((w) => [w.a, w.b]);
      for (const w of f.walls) for (const end of ['a', 'b'] as const) if (ws.has(w.id) || corners.some((p) => near(p, w[end]))) this.ends.push({ w, end, orig: { ...w[end] } });
      const n = wallNormal(walls[0]);
      const parallel = walls.every((w) => Math.abs(wallDir(w).x * n.x + wallDir(w).y * n.y) < 0.02);
      if (parallel && this.ends.some((e) => !ws.has(e.w.id))) this.across = n;
      this.walls = new WallMove(f, this.ends);
    }
    for (const r of f.rooms) if (rs.has(r.id) && wallsAround(f, r).every((w) => ws.has(w.id))) this.rooms.push({ r, poly: r.poly });
    const moving = new Set(this.ends.map((e) => e.w.id)), rest = { ...f, openings: f.openings.filter((o) => !os.has(o.id)) };
    for (const w of f.walls) {
      const L = wallLen(w), list = moving.has(w.id) || L < 0.01 ? [] : f.openings.filter((o) => o.wallId === w.id && os.has(o.id)).map((o) => ({ o, t: o.t }));
      if (!list.length) continue;
      let lo = -Infinity, hi = Infinity;
      const spans = freeSpans(rest, w);
      for (const { o } of list) {
        const c = o.t * L, s = spans.find(([a, b]) => c >= a && c <= b) ?? [0, L];
        lo = Math.max(lo, Math.min(0, s[0] - (c - o.width / 2))); hi = Math.min(hi, Math.max(0, s[1] - (c + o.width / 2)));
      }
      this.slides.push({ list, d: wallDir(w), L, lo, hi });
    }
  }

  /** Whether anything in it can be moved (a floor stays between its walls). */
  get canMove() { return !!(this.furniture.length || this.ends.length || this.rooms.length || this.slides.length); }
  get hasWalls() { return !!this.walls; }
  /** Where a piece of the group was at the start. */
  from(id: string): Pt | null { const k = this.furniture.find((x) => x.fu.id === id); return k ? { x: k.x, y: k.y } : null; }

  /** Move it to `by` from the start. `free`: walls don't stop furniture. Returns the piece that a wall holds back. */
  to(by: Pt, free = false): string | null {
    let d = by, blocked: string | null = null;
    if (this.across) { const k = by.x * this.across.x + by.y * this.across.y; d = { x: this.across.x * k, y: this.across.y * k }; }
    else if (!this.walls && !free) ({ d, blocked } = this.held(by));
    this.now = d;
    const at = (p: Pt): Pt => ({ x: +(p.x + d.x).toFixed(4), y: +(p.y + d.y).toFixed(4) });
    for (const k of this.furniture) Object.assign(k.fu, at(k));
    for (const e of this.ends) e.w[e.end] = at(e.orig);
    this.walls?.follow();
    for (const k of this.rooms) k.r.poly = k.poly.map(at);
    for (const s of this.slides) {
      const along = Math.max(s.lo, Math.min(s.hi, d.x * s.d.x + d.y * s.d.y));
      for (const k of s.list) k.o.t = k.t + along / s.L;
    }
    return blocked;
  }

  /** Let go: small things stand on what is under them now. */
  drop() { for (const k of this.furniture) if (!k.rides && standsOn(k.fu.kind)) putDown(this.f, k.fu); }

  /** As far as walls let all of the furniture go together: along a wall when it is in the way, and over it once
   *  everything fits on the other side. */
  private held(by: Pt): { d: Pt; blocked: string | null } {
    const stop = (this.stop ??= new WallStop(this.f));
    const put = (k: { fu: Furniture; x: number; y: number }, d: Pt) => ({ ...k.fu, x: k.x + d.x, y: k.y + d.y });
    const solid = this.furniture.filter((k) => !k.rides && wallsStop(k.fu) && !stop.stuck(put(k, this.now)));
    const tries: { d: Pt; id: string }[] = [];
    for (const k of solid) {
      const r = stop.move(k.fu, put(k, this.now), put(k, by));
      if (r.blocked) tries.push({ d: { x: r.x - k.x, y: r.y - k.y }, id: k.fu.id });
    }
    if (!tries.length) return { d: by, blocked: null };
    const far = (p: Pt) => dist(p, by);
    const ok = tries.sort((a, b) => far(a.d) - far(b.d)).find((t) => solid.every((k) => !stop.hits(put(k, t.d), 0)));
    return ok ? { d: ok.d, blocked: ok.id } : { d: this.now, blocked: tries[tries.length - 1].id };
  }
}

/** Turn the furniture a quarter around the middle of the group. */
export function turnGroup(f: Floor, items: Ref[], right: boolean) {
  const ids = idsOf(items, 'furniture'), b = boundsOf(f, items.filter((r) => r.type === 'furniture')), on = ridersOf(f, ids);
  if (!b) return;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, k = right ? 1 : -1;
  for (const fu of f.furniture) {
    if (!ids.has(fu.id) && !on.has(fu.id)) continue;
    const dx = fu.x - cx, dy = fu.y - cy;
    fu.x = +(cx - k * dy).toFixed(4); fu.y = +(cy + k * dx).toFixed(4);
    fu.rot = (((fu.rot + k * 90) % 360) + 360) % 360;
  }
}

/** Copies of the furniture with what stands on it, a little beside it; returns the copies of the pieces themselves. */
export function copyGroup(f: Floor, items: Ref[]): Ref[] {
  const ids = idsOf(items, 'furniture'), on = ridersOf(f, ids), b = boundsOf(f, items.filter((r) => r.type === 'furniture'));
  if (!b) return [];
  const from = f.furniture.filter((x) => ids.has(x.id) || on.has(x.id));
  let by: Pt = { x: 0.3, y: 0.3 };
  if (on.size) {
    // clear of the first ones, so that it stays plain what stands on which
    const w = b.x1 - b.x0 + 0.05, d = b.y1 - b.y0 + 0.05, inRoom = (p: Pt) => f.rooms.some((r) => r.poly.length > 2 && pointInPoly(p, r.poly));
    const ways = [{ x: w, y: 0 }, { x: -w, y: 0 }, { x: 0, y: d }, { x: 0, y: -d }];
    by = ways.find((v) => from.every((x) => inRoom({ x: x.x + v.x, y: x.y + v.y }))) ?? ways[0];
  }
  const made = from.map((fu) => ({ fu: { ...structuredClone(fu), id: uid('f'), x: +(fu.x + by.x).toFixed(4), y: +(fu.y + by.y).toFixed(4) }, rides: on.has(fu.id) }));
  f.furniture.push(...made.map((k) => k.fu));
  const own = made.filter((k) => !k.rides).map((k) => k.fu);
  for (const x of own) if (standsOn(x.kind)) putDown(f, x);
  return own.map((x) => ({ type: 'furniture', id: x.id }));
}

/** Delete it, with the doors and windows of its walls. */
export function deleteGroup(f: Floor, items: Ref[]) {
  const wall = idsOf(items, 'wall'), opening = idsOf(items, 'opening'), room = idsOf(items, 'room'), piece = idsOf(items, 'furniture');
  const riders = f.furniture.filter((x) => piece.has(x.id)).map((x) => new Riders(f, x)), left = ridersOf(f, piece);
  f.walls = f.walls.filter((w) => !wall.has(w.id));
  f.openings = f.openings.filter((o) => !opening.has(o.id) && !wall.has(o.wallId));
  f.rooms = f.rooms.filter((r) => !room.has(r.id));
  f.furniture = f.furniture.filter((x) => !piece.has(x.id));
  if (left.size) for (const r of riders) r.drop(f);
}
