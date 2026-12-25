// Changing a room's size: a whole side of it moves at once, with every piece of wall in it, its doors, windows and
// columns, what stands against it, and the same wall on the other floors. Walls that end at it get longer or shorter,
// so nothing comes apart. Works on copies of the floors: a change that can't be made leaves the plan as it was.

import { corners, WallStop, wallsStop } from './collide';
import { DEF } from './furniture';
import { bboxOf, dist, pointInPoly, projectOnSegment, splitWall, wallDir, wallLen, type Floor, type Furniture, type Opening, type Pt, type Room, type Wall } from './model';
import { isOutdoor } from './railings';
import { isColumn } from './structure';
import { hostOf, thingsOn } from './surfaces';
import { linesUp } from './unitsnap';
import { WallMove } from './wallmove';

type End = 'a' | 'b';
/** One straight side of a room; `n` points out of the room. */
export interface RoomSide { p: Pt; q: Pt; n: Pt }
/** A distance across a room, and the sides at its two ends (-1: that end can't be moved by itself). */
export interface Measure { key: string; /** Along it, to the right or down. */ u: Pt; lo: number; hi: number; size: number; a: Pt; b: Pt; /** Points into the room, for where it is drawn. */ into: Pt }
export type MeasureEnd = 'lo' | 'hi';

export interface SizeOptions {
  end: MeasureEnd;
  /** What lies behind the side keeps its size and moves along; else it gives or takes the difference. */
  push: boolean;
  /** Move all of a wall that goes on past the room; else only the part at this room. */
  whole: boolean;
  /** Move the same wall on the other floors too. */
  floors: boolean;
}
export interface SideInfo { /** "Right wall" */ label: string; /** Rooms right behind it. */ behind: string[]; indoors: boolean; goesOn: boolean; floors: string[] }
export type SizeResult =
  | { ok: true; floors: Floor[]; /** Other rooms that got another size. */ rooms: string[]; /** Doors and windows that had to become narrower. */ narrowed: number; /** Furniture that is in a wall now. */ stuck: string[] }
  | { ok: false; why: string };

const MIN_ROOM = 0.5, MIN_GAP = 0.3;
/** What stands this close to a wall belongs to it and moves along (m). */
const AGAINST = 0.35;
/** How far walls on one line may be out of line (m). */
const LINE = 0.06;

const dot = (p: Pt, q: Pt) => p.x * q.x + p.y * q.y;
const plus = (p: Pt, d: Pt): Pt => ({ x: +(p.x + d.x).toFixed(4), y: +(p.y + d.y).toFixed(4) });
const times = (p: Pt, k: number): Pt => ({ x: p.x * k, y: p.y * k });
const across = (n: Pt): Pt => ({ x: -n.y, y: n.x });
const range = (ps: Pt[], u: Pt): [number, number] => { const v = ps.map((p) => dot(p, u)); return [Math.min(...v), Math.max(...v)]; };
const overlap = (a: [number, number], b: [number, number]) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
const m2 = (v: number) => `${Math.max(0, v).toFixed(2)} m`;

/** The straight sides of a room, in order round it. */
export function roomSides(r: Room): RoomSide[] {
  const pts = r.poly.filter((p, i) => dist(p, r.poly[(i + 1) % r.poly.length]) > 1e-4);
  const dir = (p: Pt, q: Pt) => { const L = dist(p, q) || 1; return { x: (q.x - p.x) / L, y: (q.y - p.y) / L }; };
  const at = pts.filter((p, i) => dot(dir(pts[(i + pts.length - 1) % pts.length], p), dir(p, pts[(i + 1) % pts.length])) < 0.9998);
  const turn = at.reduce((s, p, i) => { const q = at[(i + 1) % at.length]; return s + p.x * q.y - q.x * p.y; }, 0) > 0 ? 1 : -1;
  return at.map((p, i) => { const q = at[(i + 1) % at.length], d = dir(p, q); return { p, q, n: { x: d.y * turn || 0, y: -d.x * turn || 0 } }; });
}

/** Its width and depth, and for a room that is not a rectangle the length of each side too. */
export function measuresOf(r: Room): Measure[] {
  const sides = roomSides(r);
  if (sides.length < 3) return [];
  const out: Measure[] = [];
  const orient = (d: Pt): Pt => (Math.abs(d.x) >= Math.abs(d.y) ? (d.x < 0 ? times(d, -1) : d) : d.y < 0 ? times(d, -1) : d);
  const long = sides.reduce((a, b) => (dist(b.p, b.q) > dist(a.p, a.q) ? b : a));
  const first = orient(long.n), second = orient(across(long.n));
  const square = sides.every((s) => Math.abs(dot(s.n, first)) < 0.02 || Math.abs(dot(s.n, first)) > 0.9998);
  if (square) {
    const [ux, uy] = Math.abs(first.x) >= Math.abs(second.x) ? [first, second] : [second, first];
    for (const [key, u, v] of [['w', ux, uy], ['d', uy, ux]] as const) {
      const [lo, hi] = range(r.poly, u), [v0] = range(r.poly, v);
      const end = (at: number, way: 1 | -1) => sides.findIndex((s) => dot(s.n, u) * way > 0.99 && Math.abs(dot(s.p, u) - at) < 0.02);
      const P = (k: number): Pt => ({ x: u.x * k + v.x * v0, y: u.y * k + v.y * v0 });
      out.push({ key, u, lo: end(lo, -1), hi: end(hi, 1), size: hi - lo, a: P(lo), b: P(hi), into: v });
    }
    if (sides.length === 4) return out;
  }
  sides.forEach((s, i) => {
    const N = sides.length, prev = (i + N - 1) % N, next = (i + 1) % N, L = dist(s.p, s.q);
    const d = times({ x: s.q.x - s.p.x, y: s.q.y - s.p.y }, 1 / L), u = orient(d), same = dot(u, d) > 0;
    const can = (k: number) => (Math.abs(dot(sides[k].n, u)) > 0.9998 ? k : -1);
    const lo = can(same ? prev : next), hi = can(same ? next : prev);
    if ((lo < 0 && hi < 0) || L < 0.2 || out.some((m) => Math.abs(m.size - L) < 1e-3 && m.lo === lo && m.hi === hi)) return;
    out.push({ key: `e${i}`, u, lo, hi, size: L, a: same ? s.p : s.q, b: same ? s.q : s.p, into: times(s.n, -1) });
  });
  return out;
}

// ---------------------------------------------------------------- the walls of a side

const parallel = (w: Wall, n: Pt) => wallLen(w) > 0.02 && Math.abs(dot(wallDir(w), n)) < 0.03;
const centre = (w: Wall, n: Pt) => (dot(w.a, n) + dot(w.b, n)) / 2;
const spanOf = (ws: Wall[], v: Pt) => range(ws.flatMap((w) => [w.a, w.b]), v);

/** Where a side of a room is, in terms of the walls in it: all of them on one line across `n`. */
interface Line { n: Pt; v: Pt; c: number; walls: Wall[]; span: [number, number] }

/** The walls that run along a side of a room; null when it is open. */
function lineAt(f: Floor, s: RoomSide): Line | null {
  const n = s.n, v = across(n), at = dot(s.p, n), span = range([s.p, s.q], v);
  const walls = f.walls.filter((w) => parallel(w, n) && Math.abs(centre(w, n) - at) <= w.thickness / 2 + 0.1 && overlap(spanOf([w], v), span) > Math.min(0.1, (span[1] - span[0]) / 2));
  if (!walls.length) return null;
  const c = centre(walls.reduce((a, b) => (wallLen(b) > wallLen(a) ? b : a)), n);
  return { n, v, c, walls: walls.filter((w) => Math.abs(centre(w, n) - c) < LINE), span };
}
/** The same wall on another floor. */
function lineOn(f: Floor, l: Line): Line | null {
  const walls = f.walls.filter((w) => parallel(w, l.n) && Math.abs(centre(w, l.n) - l.c) < LINE && overlap(spanOf([w], l.v), l.span) > 0.5);
  return walls.length ? { ...l, walls } : null;
}
/** All the walls that go on in the same line. */
function wholeLine(f: Floor, l: Line): Line {
  const walls = new Set(l.walls);
  for (let more = true; more;) {
    more = false;
    for (const w of f.walls) {
      if (walls.has(w) || !parallel(w, l.n) || Math.abs(centre(w, l.n) - l.c) >= LINE) continue;
      if ([...walls].some((o) => overlap(spanOf([w], l.v), spanOf([o], l.v)) > -0.1)) { walls.add(w); more = true; }
    }
  }
  return { ...l, walls: [...walls], span: spanOf([...walls], l.v) };
}
/** Only the part of the line at the room: walls that go on past it are cut at its corners. */
function partOfLine(f: Floor, l: Line): Line | { why: string } {
  let part = l.walls;
  for (const [end, way] of [[l.span[0], -1], [l.span[1], 1]] as const) {
    for (const w of [...part]) {
      const s = spanOf([w], l.v);
      if ((way < 0 ? end - s[0] : s[1] - end) < 0.25) continue;
      // at the wall that stands across it there, or else where the room ends
      const cross = f.walls.filter((o) => o !== w && !parallel(o, l.n)).flatMap((o) => [o.a, o.b]).filter((p) => Math.abs(dot(p, l.n) - l.c) < w.thickness / 2 + 0.05)
        .map((p) => dot(p, l.v)).filter((k) => (k - end) * way > -0.05 && (k - end) * way < 0.3).sort((a, b) => Math.abs(a - end) - Math.abs(b - end))[0];
      const k = cross ?? end + (way * w.thickness) / 2, a = dot(w.a, l.v), b = dot(w.b, l.v), t = (k - a) / (b - a), L = wallLen(w);
      if (t * L < 0.02 || (1 - t) * L < 0.02) continue;
      if (f.openings.some((o) => o.wallId === w.id && Math.abs(o.t - t) * L < o.width / 2 - 0.02)) return { why: 'A door or window stands right at the corner of this room, so the wall can’t be cut there. Move the whole wall instead.' };
      const rest = splitWall(f, w, t);
      if ((dot(rest.a, l.v) + dot(rest.b, l.v) - dot(w.a, l.v) - dot(w.b, l.v)) * way < 0) part = part.map((x) => (x === w ? rest : x));
    }
  }
  return { ...l, walls: part, span: spanOf(part, l.v) };
}

const touches = (w: Wall, o: Wall) => { const near = Math.max(w.thickness, o.thickness) / 2 + 0.03; return [w.a, w.b].some((p) => projectOnSegment(p, o.a, o.b).d <= near) || [o.a, o.b].some((p) => projectOnSegment(p, w.a, w.b).d <= near); };
const polyTouches = (a: Pt[], b: Pt[], near: number) => {
  const by = (p: Pt[], q: Pt[]) => p.some((x) => q.some((y, i) => projectOnSegment(x, y, q[(i + 1) % q.length]).d <= near));
  return by(a, b) || by(b, a);
};
/** What lies behind a line and hangs on to it: walls and rooms, as far as it goes. */
function beyond(f: Floor, l: Line, room: Room | null): { walls: Set<Wall>; rooms: Set<Room> } {
  const walls = new Set<Wall>(), rooms = new Set<Room>(), far = (p: Pt, by = 0.03) => dot(p, l.n) >= l.c - by;
  for (let more = true; more;) {
    more = false;
    const all = [...l.walls, ...walls];
    for (const w of f.walls) {
      if (all.includes(w) || walls.has(w) || !far(w.a) || !far(w.b) || Math.max(dot(w.a, l.n), dot(w.b, l.n)) < l.c + 0.1) continue;
      if (all.some((o) => touches(w, o)) || [...rooms].some((r) => polyTouches([w.a, w.b], r.poly, w.thickness / 2 + 0.1))) { walls.add(w); more = true; }
    }
    for (const r of f.rooms) {
      if (r === room || rooms.has(r) || r.poly.length < 3 || !r.poly.every((p) => far(p, 0.1))) continue;
      if (all.some((w) => polyTouches([w.a, w.b], r.poly, w.thickness / 2 + 0.1)) || [...rooms].some((o) => polyTouches(o.poly, r.poly, 0.05))) { rooms.add(r); more = true; }
    }
  }
  return { walls, rooms };
}
/** The rooms right behind a side. */
function behind(f: Floor, l: Line, room: Room | null): Room[] {
  return f.rooms.filter((r) => {
    if (r === room || r.poly.length < 3) return false;
    return roomSides(r).some((s) => dot(s.n, l.n) < -0.99 && dot(s.p, l.n) > l.c - 0.1 && dot(s.p, l.n) < l.c + 0.35 && overlap(range([s.p, s.q], l.v), l.span) > 0.2);
  });
}

const WORDS: [Pt, string][] = [[{ x: 1, y: 0 }, 'Right'], [{ x: -1, y: 0 }, 'Left'], [{ x: 0, y: 1 }, 'Bottom'], [{ x: 0, y: -1 }, 'Top']];
export const sideWord = (n: Pt) => WORDS.reduce((a, b) => (dot(b[0], n) > dot(a[0], n) ? b : a))[1];

/** What there is to know about a side before moving it. */
export function sideInfo(floors: Floor[], at: number, room: Room, side: number): SideInfo {
  const f = floors[at], s = roomSides(room)[side], l = lineAt(f, s), label = `${sideWord(s.n)} ${l ? (l.walls.every((w) => w.rail) ? 'railing' : 'wall') : 'side'}`;
  if (!l) return { label, behind: [], indoors: false, goesOn: false, floors: [] };
  const next = behind(f, l, room), whole = wholeLine(f, l), out = 0.3;
  return {
    label, behind: next.map((r) => r.name), indoors: next.some((r) => !isOutdoor(r)),
    goesOn: whole.span[0] < l.span[0] - out || whole.span[1] > l.span[1] + out,
    floors: floors.filter((o) => o !== f && lineOn(o, l)).map((o) => o.name),
  };
}
/** What is most likely meant: an outer wall moves rather than one between rooms, and terraces move along with it. */
export function usualOptions(floors: Floor[], at: number, room: Room, m: Measure, end?: MeasureEnd): SizeOptions {
  const lo = m.lo < 0 ? null : sideInfo(floors, at, room, m.lo), hi = m.hi < 0 ? null : sideInfo(floors, at, room, m.hi);
  const e = end ?? (!hi ? 'lo' : !lo ? 'hi' : hi.indoors && !lo.indoors ? 'lo' : 'hi'), info = e === 'lo' ? lo : hi;
  return { end: e, push: !info?.indoors, whole: true, floors: true };
}

// ---------------------------------------------------------------- moving it

/** Move a line of walls by `by` (along its `n`). Returns why it can't be done, or how many openings became narrower. */
function moveLine(f: Floor, l: Line, by: number, room: Room | null, push: boolean): { why: string } | { narrowed: number } {
  const { n, v, c, span } = l, d = times(n, by), way = Math.sign(by);
  const half = Math.max(...l.walls.map((w) => w.thickness)) / 2;
  const more = push ? beyond(f, l, room) : { walls: new Set<Wall>(), rooms: new Set<Room>() };
  const moved = new Set([...l.walls, ...more.walls]);

  // something in the way
  for (const w of moved) for (const o of f.walls) {
    if (moved.has(o) || !parallel(w, n) || !parallel(o, n) || overlap(spanOf([w], v), spanOf([o], v)) < 0.15) continue;
    const free = (centre(o, n) - centre(w, n)) * way - (o.thickness + w.thickness) / 2;
    if ((centre(o, n) - centre(w, n)) * way > 0 && free - MIN_GAP < Math.abs(by)) return { why: `The wall can only move ${m2(free - MIN_GAP)} that way: another wall is in the way.` };
  }

  // the ends of walls that move, and those that stay because the rest of the line stays there
  const online = (w: Wall) => parallel(w, n) && Math.abs(centre(w, n) - c) < LINE;
  const ends: { w: Wall; end: End }[] = [], stay: { w: Wall; end: End }[] = [];
  for (const w of f.walls) for (const end of ['a', 'b'] as const) {
    if (moved.has(w)) { ends.push({ w, end }); continue; }
    if (online(w)) continue;
    const p = w[end], other = w[end === 'a' ? 'b' : 'a'];
    const onIt = l.walls.some((o) => projectOnSegment(p, o.a, o.b).d <= o.thickness / 2 + 0.02);
    const held = onIt && (dot(other, n) - c) * way > 0 && f.walls.some((o) => !moved.has(o) && o !== w && online(o) && projectOnSegment(p, o.a, o.b).d < 0.1);
    if (held) stay.push({ w, end });
    else if ([...moved].some((o) => dist(o.a, p) < 5e-3 || dist(o.b, p) < 5e-3)) ends.push({ w, end });
  }

  const furniture = furnitureShifts(f, l, by, more.rooms);
  const move = new WallMove(f, ends, stay);
  const was = f.walls.map((w) => ({ w, a: { ...w.a }, b: { ...w.b }, L: wallLen(w), d: wallDir(w), on: f.openings.filter((o) => o.wallId === w.id).map((o) => ({ o, at: o.t * wallLen(w) })) }));
  const rooms = [...more.rooms].map((r) => ({ r, poly: r.poly }));
  // a terrace beside it that ends level with the wall goes on doing so
  const level = f.rooms.filter((r) => r !== room && !more.rooms.has(r)).flatMap((r) => roomSides(r)
    .filter((s) => Math.abs(dot(s.n, n)) > 0.9998 && Math.abs(dot(s.p, n) - c) < half + 0.02 && overlap(range([s.p, s.q], v), span) > -0.2 && !lineAt(f, s)).map((s) => ({ r, at: dot(s.p, n) })));
  for (const e of ends) e.w[e.end] = plus(e.w[e.end], d);
  move.follow();
  for (const k of rooms) k.r.poly = k.poly.map((p) => plus(p, d));

  for (const k of level) k.r.poly = k.r.poly.map((p) => (Math.abs(dot(p, n) - k.at) < 2e-3 ? plus(p, d) : p));

  let narrowed = 0;
  for (const k of was) {
    if (k.L < 0.05) continue;
    const L = wallLen(k.w);
    if (L < 0.1 || dot(k.d, wallDir(k.w)) < 0.9) return { why: 'A wall that ends at this side would disappear. Move or delete that wall first.' };
    const a = dist(k.a, k.w.a) > 1e-6, b = dist(k.b, k.w.b) > 1e-6;
    if (a === b || !k.on.length) continue;
    const r = keepOpenings(k.on, k.L, L, a, half);
    if (r === null) return { why: 'The doors and windows in the walls beside it don’t fit any more. Make one of them narrower or delete it first.' };
    narrowed += r;
  }
  for (const [fu, k] of furniture) Object.assign(fu, plus(fu, times(n, k)));
  return { narrowed };
}

const isDoor = (o: Opening) => o.kind !== 'window' && o.kind !== 'slider' && o.kind !== 'gap';
/** The openings of a wall that got longer or shorter at one end. What stands in the corner there stays in the corner;
 *  the rest stays where it is, until the corner reaches it. Returns how many became narrower, null when they don't fit. */
function keepOpenings(on: { o: Opening; at: number }[], L0: number, L1: number, atA: boolean, half: number): number | null {
  // measured from the end that stays; the ones nearest to the moved corner first
  const list = on.map(({ o, at }) => { const m = atA ? L0 - at : at; return { o, a: m - o.width / 2, b: m + o.width / 2 }; }).sort((p, q) => q.b - p.b);
  const by = L1 - L0;
  let narrowed = 0;
  if (by > 0) {
    const [x, y] = list;
    if (L0 - x.b <= half + 0.12) {
      // a window that filled the space up to the next one goes on filling it
      if (!isDoor(x.o) && y && x.a - y.b < 0.12) x.b += by; else { x.a += by; x.b += by; }
    }
  } else {
    let limit = L1 - Math.max(0, Math.min(half, L0 - list[0].b));
    for (let i = 0; i < list.length && list[i].b > limit + 1e-6; i++) {
      const x = list[i], next = list[i + 1], floor = next ? next.b : Math.min(half, x.a), gap = next ? Math.min(0.1, Math.max(0, x.a - next.b)) : 0;
      const width = x.b - x.a, least = isDoor(x.o) ? width : Math.min(width, Math.max(0.4, width / 2));
      const a = Math.min(x.a, Math.max(limit - width, Math.min(floor + gap, limit - least)));
      if (!next && a < floor - 1e-6) return null;
      if (limit - a < width - 1e-6) narrowed++;
      x.a = a; x.b = limit; limit = a - gap;
    }
  }
  for (const { o, a, b } of list) { const m = (a + b) / 2; o.width = +(b - a).toFixed(4); o.t = (atA ? L1 - m : m) / L1; }
  return narrowed;
}

/** How far each piece goes along `n`: what stands against the side goes with it, and what it would run into makes room. */
function furnitureShifts(f: Floor, l: Line, by: number, pushed: Set<Room>): Map<Furniture, number> {
  const { n, v, c, span } = l, out = new Map<Furniture, number>(), way = Math.sign(by);
  const half = Math.max(...l.walls.map((w) => w.thickness)) / 2;
  const boxes = f.furniture.filter((fu) => !(DEF[fu.kind]?.onTop && hostOf(f, fu))).map((fu) => { const ps = corners(fu); return { fu, n: range(ps, n), v: range(ps, v), at: dot(fu, n) }; });
  type Box = (typeof boxes)[number];
  const roomOf = (b: Box) => f.rooms.find((r) => r.poly.length > 2 && pointInPoly(b.fu, r.poly));
  const row: Box[] = [];
  for (const b of boxes) {
    const mid = dot(b.fu, v), r = roomOf(b);
    if (r && pushed.has(r)) { out.set(b.fu, by); continue; }
    if (mid < span[0] - half || mid > span[1] + half) continue;
    if (Math.abs(b.at - c) <= half + 0.05 && isColumn(b.fu.kind)) { out.set(b.fu, by); continue; }
    const side = b.at > c ? 1 : -1, gap = side > 0 ? b.n[0] - (c + half) : c - half - b.n[1];
    if (gap < -0.1 - half) continue;
    const ext = r && range(r.poly, n), other = ext ? (side > 0 ? ext[1] - b.n[1] : b.n[0] - ext[0]) : Infinity;
    if (gap <= AGAINST && gap <= other + 0.01) { out.set(b.fu, by); if (linesUp(b.fu.kind)) row.push(b); }
    else if (side === way && gap < Math.abs(by)) out.set(b.fu, way * (Math.abs(by) - Math.max(0, gap)));
  }
  // a row of cabinets that ends at the side stays together
  while (row.length) {
    const b = row.pop()!;
    for (const o of boxes) {
      if (out.has(o.fu) || !linesUp(o.fu.kind) || overlap(o.v, b.v) < 0.5 * Math.min(o.v[1] - o.v[0], b.v[1] - b.v[0])) continue;
      if (Math.min(Math.abs(o.n[0] - b.n[1]), Math.abs(o.n[1] - b.n[0])) > 0.02) continue;
      out.set(o.fu, by); row.push(o);
    }
  }
  for (const [fu, k] of [...out]) for (const x of thingsOn(f, fu)) out.set(x, k);
  return out;
}

const copyFloor = (f: Floor): Floor => ({ ...f, ...structuredClone({ walls: f.walls, openings: f.openings, rooms: f.rooms, furniture: f.furniture }) });

/** Give a measure of a room another size. */
export function resizeRoom(floors: Floor[], at: number, roomId: string, key: string, size: number, opt: SizeOptions): SizeResult {
  const room = floors[at].rooms.find((r) => r.id === roomId), m = room && measuresOf(room).find((x) => x.key === key);
  if (!room || !m) return { ok: false, why: 'This room can’t be measured.' };
  if (!(size >= MIN_ROOM)) return { ok: false, why: `A room has to be at least ${MIN_ROOM} m.` };
  if (!(size <= 100)) return { ok: false, why: 'That is more than 100 m.' };
  const side = opt.end === 'lo' ? m.lo : m.hi;
  if (side < 0) return { ok: false, why: 'This side can’t be moved by itself.' };
  let by = size - m.size, res = tryMove(floors, at, room, side, m.u, opt, by);
  for (let i = 0; i < 2 && res.ok; i++) {
    // a floor that did not lie exactly along its wall is put right on the way: take that into account
    const now = measuresOf(res.floors[at].rooms.find((r) => r.id === roomId)!).find((x) => x.key === key), off = now ? size - now.size : NaN;
    if (Math.abs(off) < 2e-4) return res;
    if (!(Math.abs(off) < 0.4)) return { ok: false, why: 'The walls around this room don’t allow that.' };
    by += off;
    res = tryMove(floors, at, room, side, m.u, opt, by);
  }
  return res;
}

/** Move a side of a room so that the measure along `u` grows by `by`. */
function tryMove(floors: Floor[], at: number, room: Room, side: number, u: Pt, opt: SizeOptions, by: number): SizeResult {
  const next = floors.map(copyFloor), f = next[at], r = f.rooms.find((x) => x.id === room.id)!, s = roomSides(r)[side];
  const out = (opt.end === 'hi' ? by : -by) * Math.sign(dot(u, s.n)), at0 = lineAt(f, s);
  const inWall = (x: Floor) => { const stop = new WallStop(x); return new Set(x.furniture.filter((fu) => wallsStop(fu) && stop.stuck(fu)).map((fu) => fu.id)); };
  const touched = [f];
  let narrowed = 0;
  if (Math.abs(by) < 1e-9) return { ok: true, floors: next, rooms: [], narrowed: 0, stuck: [] };
  if (!at0) {
    // an open side: only the floor
    const on = (p: Pt) => projectOnSegment(p, s.p, s.q).d < 1e-3;
    r.poly = r.poly.map((p) => (on(p) ? plus(p, times(s.n, out)) : p));
  } else {
    const above = opt.floors ? next.flatMap((o) => { const l = o === f ? null : lineOn(o, at0); return l ? [{ o, l }] : []; }) : [];
    for (const { o, l } of [{ o: f, l: at0 }, ...above]) {
      const line = opt.whole ? wholeLine(o, l) : partOfLine(o, l);
      const done = 'why' in line ? line : moveLine(o, line, out, o === f ? r : null, opt.push);
      if ('why' in done) return { ok: false, why: o === f ? done.why : `${o.name}: ${done.why}` };
      narrowed += done.narrowed;
      if (o !== f) touched.push(o);
    }
  }
  const rooms: string[] = [], stuck: string[] = [];
  for (const o of touched) {
    const old = floors[next.indexOf(o)], before = inWall(old), now = inWall(o);
    for (const x of o.rooms) {
      if (x.id === room.id) continue;
      const a = bboxOf(old.rooms.find((k) => k.id === x.id)!.poly), b = bboxOf(x.poly);
      if (Math.abs(a.maxX - a.minX - b.maxX + b.minX) + Math.abs(a.maxY - a.minY - b.maxY + b.minY) > 2e-3) rooms.push(x.name);
    }
    for (const fu of o.furniture) if (now.has(fu.id) && !before.has(fu.id)) stuck.push(fu.name ?? DEF[fu.kind]?.label ?? fu.kind);
  }
  return { ok: true, floors: next, rooms, narrowed, stuck };
}

/** Sizes as people write them, in metres: "6.586", "6,586 m", "6586", "658.6 cm", or two at once: "6586 x 4930". */
export function readSizes(text: string): number[] | null {
  const parts = text.toLowerCase().trim().split(/\s*[x×*]\s*/);
  if (!text.trim() || parts.length > 2) return null;
  const out = parts.map((t) => {
    const k = /^(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?$/.exec(t.trim());
    if (!k) return NaN;
    const v = parseFloat(k[1].replace(',', '.')), unit = k[2] ?? /(mm|cm|m)$/.exec(parts[parts.length - 1])?.[1] ?? (v >= 100 ? 'mm' : 'm');
    return +(v * (unit === 'mm' ? 0.001 : unit === 'cm' ? 0.01 : 1)).toFixed(4);
  });
  return out.some((v) => !Number.isFinite(v)) ? null : out;
}
/** In metres, to the millimetre where it is not a whole centimetre. */
export const sizeText = (v: number) => { const mm = Math.round(v * 1000); return (mm / 1000).toFixed(mm % 10 ? 3 : 2); };
