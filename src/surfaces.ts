// What small things stand on: the heights of table tops, seats and shelf boards, and keeping what stands on a
// piece with it when that is moved or turned.

import { bedWallParts, DEF } from './furniture';
import { footprint } from './corners';
import type { Floor, Furniture, Pt } from './model';
import { pointInPoly } from './model';
import { myItem } from './myitems';
import { benchSeat } from './readingbench';
import { benchDepth, benchSeats, hasSaunaBack, isSaunaCorner } from './sauna';
import { foldSecretary, SECRETARY, topDepth } from './secretary';
import { baseKind, shopItem } from './shops';
import { grown, tvsOn } from './tvmount';
import { besideMachine, isDryer, isMachine, machineFor, machineHeight, machineOver, machineUnder } from './laundry';

/** Heights that are not the top of the piece: seats, beds, and tops with something higher on them. */
const SEAT: Record<string, number> = {
  sofa: 0.45, 'sofa-bed': 0.45, 'sofa-corner': 0.45, 'sofa-chaise-left': 0.45, 'sofa-chaise-right': 0.45, armchair: 0.44, 'lounge-chair': 0.41, 'dining-bench': 0.45, chair: 0.45, stool: 0.73,
  'bed-double': 0.55, 'bed-single': 0.5, 'bed-wall': 0.55, pouf: 0.38, 'sauna-bench-low': 0.45,
};
const TOPS = new Set(['coffee-table', 'coffee-round', 'coffee-oval', 'tv-unit', 'sideboard', 'dining-table', 'dining-round', 'dining-wall', 'kitchen-run', 'island', 'utility-counter', 'nightstand', 'dresser', 'desk', 'secretary', 'washer', 'dryer',
  'unit-base', 'unit-drawers', 'unit-sink', 'unit-oven', 'unit-oven-only', 'unit-dishwasher', 'unit-fridge', 'unit-corner', 'unit-open', 'unit-worktop', 'console-table', 'side-table', 'tray-table', 'radiator', 'dishwasher']);
/** Pieces shown with things on them, that can also be shown empty. */
const STYLED = new Set(['coffee-table', 'coffee-round', 'coffee-oval', 'tv-unit', 'sideboard', 'dining-table', 'dining-round', 'dining-wall', 'kitchen-run', 'island', 'utility-counter', 'nightstand', 'dresser', 'desk', 'secretary', 'bookshelf',
  'console-table', 'side-table', 'tray-table', 'wall-shelf', 'floating-shelf', 'picture-ledge', 'cube-shelf', 'shelf-system', 'open-shelf', 'trolley', 'bed-wall', 'unit-open', 'unit-wall-open', 'unit-wall-glass']);

const kindOf = (kind: string) => { const like = myItem(kind)?.like; return like && DEF[like] ? like : baseKind(kind); };
export const canBeBare = (kind: string) => STYLED.has(kindOf(kind));
/** Small things that stand on something. */
export const standsOn = (kind: string) => !!DEF[kind]?.onTop;
/** Goes on what is under it when it is put down: small things, and a washer or dryer on another one. */
export const goesOn = (kind: string) => standsOn(kind) || isMachine(kind);

/** Let into a worktop, not only standing on it. */
export const isHob = (kind: string) => kind === 'unit-hob';

/** Heights (m above the floor) at which things can stand on or in a piece, from the bottom up. */
export function boardsOf(f: Pick<Furniture, 'kind' | 'h' | 'z' | 'down' | 'cushions'> & Partial<Pick<Furniture, 'w' | 'd'>>): number[] {
  const def = DEF[f.kind], kind = kindOf(f.kind), h = f.h ?? def?.h ?? 0, z = f.z ?? def?.z ?? 0, item = shopItem(f.kind);
  const own = item?.boards ?? (item?.tops && [...new Set(item.tops(f.w ?? item.w, f.d ?? item.d).map((t) => t.z))]);
  if (own) return own.map((v) => +(z + v).toFixed(3));
  const up = (list: number[]) => list.map((v) => +v.toFixed(3));
  switch (kind) {
    case 'bookshelf': {
      const t = 0.022, rows = Math.max(2, Math.round((h - 0.1) / 0.36)), rh = (h - 0.07 - t) / rows;
      return up([...[...Array(rows).keys()].map((i) => 0.05 + t + i * rh), h]);
    }
    case 'cube-shelf': {
      const T = 0.038, rows = Math.max(1, Math.round((h - 0.04) / 0.36));
      return up([...[...Array(rows).keys()].map((j) => T + ((h - 2 * T) / rows) * j + (j ? 0.008 : 0)), h]);
    }
    case 'shelf-system': {
      const n = Math.max(2, Math.round((h - 0.6) / 0.34) + 1);
      return up([...Array(n).keys()].map((i) => 0.3 + ((h - 0.6) / (n - 1)) * i));
    }
    case 'open-shelf': {
      // the lowest board lies on cleats: they reach down to the feet, or on the floor end a little above it
      const low = 0.063 + (z ? 0 : 0.019), rows = Math.max(1, Math.round((h - low) / 0.34));
      return up([...Array(rows + 1).keys()].map((i) => z + low + ((h - low) / rows) * i));
    }
    case 'trolley': return up([0.1, 0.1 + (h - 0.19) / 2, h - 0.09]);
    case 'floating-shelf': return up([z + h]);
    case 'picture-ledge': return up([z + 0.014]);
    case 'wall-shelf': return up([z + 0.025]);
    case 'unit-worktop': return up([z + h]);
    case 'tray-table': return up([h - 0.026]);
    case 'coffee-table': return up([0.166, h]);
    case 'secretary': return up(f.down ? [SECRETARY.desk, h] : [h]);
    case 'nightstand': return up([0.168, h]);
    case 'unit-open': return up([0.118, 0.118 + 0.77 / 3, 0.118 + 1.54 / 3, h]);
    case 'unit-wall-open': case 'unit-wall-glass': return up([z + 0.018, z + h / 2 + 0.018, z + h]);
    case 'reading-bench': return up([benchSeat(h, f.cushions)]);
    case 'sauna-bench': case 'sauna-bench-corner': return up(benchSeats(h));
    case 'bed-wall': return [SEAT[kind], ...NICHE];
  }
  if (kind in SEAT) return [SEAT[kind]];
  return TOPS.has(kind) ? up([z + h]) : [];
}
/** Bed wall: the top of the bedside table and the shelves over it. */
const NICHE = [0.68, 1, 1.38, 1.76];

/** A board things can stand on: where it is in the piece (its own frame, back at -y) and how high a thing fits there. */
export interface Board { z: number; x0: number; x1: number; y0: number; y1: number; room: number }
export function surfacesOf(f: Pick<Furniture, 'kind' | 'h' | 'z' | 'w' | 'd' | 'down' | 'cushions' | 'mirrored'>): Board[] {
  const boards = boardsAsMade(f);
  return f.mirrored ? boards.map((b) => ({ ...b, x0: -b.x1, x1: -b.x0 })) : boards;
}
function boardsAsMade(f: Pick<Furniture, 'kind' | 'h' | 'z' | 'w' | 'd' | 'down' | 'cushions'>): Board[] {
  const kind = kindOf(f.kind), zs = boardsOf(f), h = f.h ?? DEF[f.kind]?.h ?? 0, X = f.w / 2, Y = f.d / 2;
  const roomAt = (i: number) => (i + 1 < zs.length ? zs[i + 1] - zs[i] - 0.024 : Infinity);
  const tops = shopItem(f.kind)?.tops;
  if (tops) return tops(f.w, f.d).map((t) => ({ ...t, z: +((f.z ?? 0) + t.z).toFixed(3) }));
  if (kind === 'bed-wall') {
    const { sw, nw, bw } = bedWallParts(f.w), n = X - sw;
    return [{ z: zs[0], x0: -bw / 2, x1: bw / 2, y0: -Y, y1: Y, room: Infinity },
      ...[-1, 1].flatMap((s) => NICHE.map((z, i) => ({ z, x0: s < 0 ? -n : n - nw, x1: s < 0 ? -n + nw : n, y0: -Y, y1: -Y + (i ? 0.31 : 0.42), room: (NICHE[i + 1] ?? 2.2) - z - 0.02 })))].sort((a, b) => a.z - b.z);
  }
  if (kind === 'secretary') {
    // the narrow top, and when it is open the desk in front of the compartments, which has nothing over it
    const t = -Y + topDepth(f), s = SECRETARY.side, top: Board = { z: h, x0: -X, x1: X, y0: -Y, y1: t, room: Infinity };
    return f.down ? [{ z: SECRETARY.desk, x0: -X + s, x1: X - s, y0: t, y1: Y, room: Infinity }, top] : [top];
  }
  if (hasSaunaBack(kind)) {
    // two steps; in a corner each goes along both walls
    const { a, u } = benchDepth(kind, f.w, f.d), [lo, hi] = zs, B = (z: number, x0: number, x1: number, y0: number, y1: number): Board => ({ z, x0, x1, y0, y1, room: Infinity });
    if (!isSaunaCorner(kind)) return [B(lo, -X, X, -Y + u, Y), B(hi, -X, X, -Y, -Y + u)];
    return [B(lo, -X + u, X, -Y + u, -Y + a), B(lo, -X + u, -X + a, -Y + a, Y), B(hi, -X, X, -Y, -Y + u), B(hi, -X, -X + u, -Y + u, Y)];
  }
  // bookcases have uprights between their compartments
  const bays = kind === 'bookshelf' || kind === 'open-shelf' ? Math.max(1, Math.round(f.w / 0.95)) : kind === 'cube-shelf' ? Math.max(1, Math.round((f.w - 0.04) / 0.36)) : 1, side = kind === 'cube-shelf' ? 0.038 : 0.022;
  return zs.flatMap((z, i): Board[] => {
    const top = i === zs.length - 1, room = kind === 'nightstand' && !top ? (h - 0.15) * 0.58 - 0.045 : roomAt(i);
    if (top || bays === 1) return [{ z, x0: -X, x1: X, y0: -Y, y1: Y, room }];
    const w = (f.w - 2 * side) / bays;
    return [...Array(bays).keys()].map((b) => ({ z, x0: b ? -X + side + w * b : -X, x1: b < bays - 1 ? -X + side + w * (b + 1) : X, y0: -Y, y1: Y, room }));
  });
}

/** A point in the room as the piece sees it, and back. */
export const local = (b: Pick<Furniture, 'x' | 'y' | 'rot'>, p: Pt): Pt => {
  const a = (-b.rot * Math.PI) / 180, dx = p.x - b.x, dy = p.y - b.y;
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
};
export const toRoom = (b: Pick<Furniture, 'x' | 'y' | 'rot'>, q: Pt): Pt => {
  const a = (b.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return { x: b.x + q.x * c - q.y * s, y: b.y + q.x * s + q.y * c };
};
function under(b: Furniture, p: Pt): boolean {
  const q = local(b, p), shape = footprint(b);
  return Math.abs(q.x) <= b.w / 2 + 0.001 && Math.abs(q.y) <= b.d / 2 + 0.001 && (!shape || pointInPoly(q, shape));
}
export const near = (a: number, b: number) => Math.abs(a - b) < 0.022;

export const heightOf = (fu: Pick<Furniture, 'kind' | 'h'>) => fu.h ?? DEF[fu.kind]?.h ?? 0;
export const baseOf = (fu: Pick<Furniture, 'kind' | 'z'>) => fu.z ?? DEF[fu.kind]?.z ?? 0;

export interface Place { z: number; on: Furniture; board: Board }
/** Where a small piece can stand at the point it is at: every board under or over that point, from low to high. */
export function placesFor(f: Floor, fu: Furniture): Place[] {
  return f.furniture.filter((b) => b !== fu && b.id !== fu.id && !standsOn(b.kind) && !machineOver(f, b) && under(b, fu)).flatMap((b) => {
    const q = local(b, fu);
    return surfacesOf(b).filter((s) => q.x >= s.x0 - 0.001 && q.x <= s.x1 + 0.001 && q.y >= s.y0 - 0.001 && q.y <= s.y1 + 0.001).map((board) => ({ z: board.z, on: b, board }));
  }).filter((p, i, all) => all.findIndex((q) => q.z === p.z && q.on === p.on) === i).sort((a, b) => a.z - b.z);
}
/** Something else stands at that place already. */
const taken = (f: Floor, fu: Furniture, z: number) => f.furniture.some((o) => o !== fu && o.id !== fu.id && standsOn(o.kind) && near(baseOf(o), z) && Math.hypot(o.x - fu.x, o.y - fu.y) < (Math.min(o.w, o.d) + Math.min(fu.w, fu.d)) / 2 - 0.01);
/** The one it goes to by itself: where it is when that is one of them, else the highest up to chest height it fits on,
 *  a free one first. */
function placeFor(f: Floor, fu: Furniture): Place | null {
  const all = placesFor(f, fu), z = baseOf(fu), h = heightOf(fu);
  const fits = all.filter((p) => p.board.room >= h), low = fits.filter((p) => p.z <= 1.3), free = (l: Place[]) => l.filter((p) => !taken(f, fu, p.z)).pop();
  return all.find((p) => near(p.z, z)) ?? free(low) ?? free(fits) ?? low.pop() ?? all.filter((p) => p.z <= 1.3).pop() ?? all[0] ?? null;
}
/** What a small piece stands on now, if anything: of two tables pushed into each other, the one whose middle is nearer. */
export function hostOf(f: Floor, fu: Furniture): Furniture | null {
  return standsOn(fu.kind) ? placesFor(f, fu).filter((p) => near(p.z, baseOf(fu))).sort((a, b) => Math.hypot(a.on.x - fu.x, a.on.y - fu.y) - Math.hypot(b.on.x - fu.x, b.on.y - fu.y))[0]?.on ?? null : null;
}
/** On a shelf with another one over it, so not to be seen from above. */
export function outOfSight(f: Floor, fu: Furniture): boolean {
  return standsOn(fu.kind) && placesFor(f, fu).some((p) => near(p.z, baseOf(fu)) && p.board.room !== Infinity);
}
/** The small pieces that stand on or in another one. */
export function thingsOn(f: Floor, base: Furniture): Furniture[] {
  if (standsOn(base.kind)) return [];
  const zs = boardsOf(base);
  return zs.length ? f.furniture.filter((x) => x !== base && standsOn(x.kind) && under(base, x) && zs.some((z) => near(z, baseOf(x))) && (hostOf(f, x) ?? base) === base) : [];
}
/** Puts a washer or dryer somewhere, at another height too, with what stands on it. */
function putMachine(f: Floor, fu: Furniture, to: Pt & { rot: number }, z: number) {
  const on = thingsOn(f, fu), up = z - baseOf(fu);
  withRiders(f, fu, () => Object.assign(fu, { x: to.x, y: to.y, rot: to.rot }));
  for (const o of on) o.z = +(baseOf(o) + up).toFixed(3);
  if (z) fu.z = z; else delete fu.z;
}
/** A washer or dryer goes on the one it is held over, else on the floor. */
function settleMachine(f: Floor, fu: Furniture): Furniture | null {
  const low = machineFor(f, fu);
  if (low) putMachine(f, fu, machineUnder(f, fu) === low ? { x: low.x, y: low.y, rot: fu.rot } : low, machineHeight(low));
  else if (fu.z) putMachine(f, fu, fu, 0);
  return low;
}
/** Makes a pair of what was put on each other: the dryer goes on top, and so does what stood on the lower one. */
export function finishStack(f: Floor, fu: Furniture) {
  const low = machineUnder(f, fu);
  if (!low) return;
  for (const o of thingsOn(f, low)) o.z = +(baseOf(o) + machineHeight(fu)).toFixed(3);
  if (isDryer(low.kind) && !isDryer(fu.kind)) { delete fu.z; low.z = machineHeight(fu); }
}
/** Puts two machines on each other where `at` stands. */
export function stackMachines(f: Floor, at: Furniture, other: Furniture) {
  putMachine(f, other, at, 0);
  settleMachine(f, other);
  finishStack(f, other);
}
/** Takes the upper machine down, beside the lower one. */
export function unstackMachines(f: Floor, fu: Furniture) {
  const up = machineUnder(f, fu) ? fu : machineOver(f, fu), low = up && machineUnder(f, up);
  if (up && low) putMachine(f, up, { ...besideMachine(f, low, up), rot: low.rot }, 0);
}
/** The washer or dryer on another one, and what stands on that. */
const stackOn = (f: Floor, base: Furniture): Furniture[] => { const up = machineOver(f, base); return up ? [up, ...thingsOn(f, up)] : []; };
/** Puts a small piece on what is under it, or on the floor. Returns what it stands on. */
export function settle(f: Floor, fu: Furniture): Furniture | null {
  if (isMachine(fu.kind)) return settleMachine(f, fu);
  if (!standsOn(fu.kind)) return null;
  const p = placeFor(f, fu);
  if (p) fu.z = p.z; else delete fu.z;
  return p?.on ?? null;
}

/** Moves something that stands on a piece so far that all of it is on there, or to the middle when it is too big. */
export function keepOn(base: Furniture, fu: Furniture) {
  const q = local(base, fu), b = surfacesOf(base).filter((s) => near(s.z, baseOf(fu))).pop();
  if (!b) return;
  const a = ((fu.rot - base.rot) * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const fit = (v: number, lo: number, hi: number, size: number) => (hi - lo <= size ? (lo + hi) / 2 : Math.max(lo + size / 2, Math.min(hi - size / 2, v)));
  const p = toRoom(base, { x: fit(q.x, b.x0, b.x1, fu.w * c + fu.d * s), y: fit(q.y, b.y0, b.y1, fu.w * s + fu.d * c) });
  fu.x = +p.x.toFixed(4); fu.y = +p.y.toFixed(4);
}

/** A free spot for a thing on a piece: on `prefer` when that board has one, else on the best other board. */
export function freeSpot(f: Floor, base: Furniture, thing: { w: number; d: number; h: number }, prefer?: number): { x: number; y: number; z: number } | null {
  const shape = footprint(base), there = thingsOn(f, base).map((o) => {
    // its reach along the sides of the piece, also when it is turned
    const q = local(base, o), a = ((o.rot - base.rot) * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    return { ...q, z: baseOf(o), w: o.w * c + o.d * s, d: o.w * s + o.d * c };
  });
  // comfortable heights first: table tops and shelves between knee and eye
  const like = (z: number) => (prefer !== undefined && near(z, prefer) ? 0 : 1 + Math.abs(z - 0.95));
  let crowded: { x: number; y: number; z: number; over: number } | null = null;
  for (const b of surfacesOf(base).filter((s) => s.room >= thing.h).sort((p, q) => like(p.z) - like(q.z))) {
    const mx = Math.min(thing.w / 2 + 0.03, (b.x1 - b.x0) / 2), my = Math.min(thing.d / 2 + 0.01, (b.y1 - b.y0) / 2), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    const spots: Pt[] = [];
    for (let x = b.x0 + mx; x <= b.x1 - mx + 1e-6; x += 0.04) for (let y = b.y0 + my; y <= b.y1 - my + 1e-6; y += 0.04) spots.push({ x, y });
    spots.push({ x: cx, y: cy });
    const off = (p: Pt) => Math.abs(p.x - cx) + 2 * Math.abs(p.y - cy);
    for (const p of spots.sort((m, n) => off(m) - off(n))) {
      if (shape && !pointInPoly(p, shape)) continue;
      let over = 0;
      for (const o of there) if (near(o.z, b.z)) over += Math.max(0, (o.w + thing.w) / 2 + 0.01 - Math.abs(o.x - p.x)) * Math.max(0, (o.d + thing.d) / 2 + 0.01 - Math.abs(o.y - p.y));
      if (!over || !crowded || over < crowded.over) crowded = { ...toRoom(base, p), z: b.z, over };
      if (!over) return { x: +crowded.x.toFixed(4), y: +crowded.y.toFixed(4), z: b.z };
    }
  }
  // no room left anywhere: where it covers the least
  return crowded && { x: +crowded.x.toFixed(4), y: +crowded.y.toFixed(4), z: crowded.z };
}

/** Everything that stands on a piece. */
export const allOn = (f: Floor, base: Furniture): Furniture[] => [...thingsOn(f, base), ...stackOn(f, base)];
/** What goes along with a piece: what stands on it, and the TVs that hang on a post. */
export const carried = (f: Floor, base: Furniture): Furniture[] => [...allOn(f, base), ...tvsOn(f, base)];

/** The small pieces that stand on another one, or hang on it: they keep their place on it while that moves, turns, goes
 *  up or down or gets another height. */
export class Riders {
  /** `board`: which one it stands on, and how far over it. What is on a machine on top of this one goes by the top. */
  private list: { fu: Furniture; at: Pt; turn: number; board?: { i: number; over: number } }[];
  private size: { w: number; d: number };
  /** The heights of the boards at the start, and as they were last followed. */
  private boards: number[];
  private last: number[];
  constructor(private f: Floor, private base: Furniture) {
    this.size = { w: base.w, d: base.d };
    this.boards = this.last = boardsOf(base);
    const direct = new Set(thingsOn(f, base)), top = this.boards.length - 1;
    this.list = carried(f, base).map((fu) => {
      const z = baseOf(fu), i = direct.has(fu) ? this.boards.reduce((a, b, k) => (Math.abs(b - z) < Math.abs(this.boards[a] - z) ? k : a), 0) : top;
      return { fu, at: local(base, fu), turn: fu.rot - base.rot, ...(goesOn(fu.kind) && i >= 0 ? { board: { i, over: z - this.boards[i] } } : {}) };
    });
  }
  get ids() { return this.list.map((r) => r.fu.id); }
  /** Their places when the piece they are on is at `b`; on a piece that has grown or shrunk they spread out with it. */
  places(b: Pick<Furniture, 'x' | 'y' | 'rot'> & { w?: number; d?: number } = this.base) {
    const kx = (b.w ?? this.size.w) / this.size.w, ky = (b.d ?? this.size.d) / this.size.d;
    const a = (b.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    return this.list.map((r) => {
      let q = { x: r.at.x * kx, y: r.at.y * ky };
      // what hangs on the side of a post stays against it
      if (!goesOn(r.fu.kind)) { const by = grown({ ...this.base, w: b.w ?? this.size.w, d: b.d ?? this.size.d }, this.size, r.turn); q = { x: r.at.x + by.x, y: r.at.y + by.y }; }
      return { id: r.fu.id, x: +(b.x + q.x * c - q.y * s).toFixed(4), y: +(b.y + q.x * s + q.y * c).toFixed(4), rot: (((b.rot + r.turn) % 360) + 360) % 360 };
    });
  }
  follow() {
    this.places().forEach((p, i) => { const { fu } = this.list[i]; fu.x = p.x; fu.y = p.y; fu.rot = p.rot; });
    this.rise();
  }
  /** Up or down with the boards they stand on. */
  private rise() {
    const now = boardsOf(this.base), was = this.last, top = this.boards.length - 1;
    if (!now.length || (now.length === was.length && now.every((z, i) => z === was[i]))) return;
    this.last = now;
    const lost: Furniture[] = [];
    for (const { fu, board } of this.list) {
      if (!board) continue;
      // what is on the top stays on the top, the rest on the same board counted from the floor
      if (board.i < top && board.i >= now.length - 1) lost.push(fu);
      else fu.z = +(now[board.i === top ? now.length - 1 : board.i] + board.over).toFixed(3);
    }
    // a lower bookcase has fewer boards: what stood on one that is gone finds another place in it
    for (const fu of lost) {
      const rest = { ...this.f, furniture: this.f.furniture.filter((x) => x !== fu) };
      const at = freeSpot(rest, this.base, { w: fu.w, d: fu.d, h: fu.style ? 0 : heightOf(fu) }, now[now.length - 2]);
      if (at) Object.assign(fu, at); else fu.z = now[now.length - 1];
    }
  }
  /** What it stood on is gone: down to whatever is there now. What the piece only was shown with goes with it. */
  drop(f: Floor) {
    f.furniture = f.furniture.filter((x) => !x.style || !this.list.some((r) => r.fu === x));
    for (const r of this.list) if (!r.fu.style) settle(f, r.fu);
  }
}
/** Moves, turns, raises or resizes a piece together with what stands on it. */
export function withRiders(f: Floor, fu: Furniture, change: () => void) {
  const r = new Riders(f, fu);
  change();
  r.follow();
}

/** Opens or closes a secretary desk. What stands on its top stays; what stands on the desk goes on the top when it is closed. */
export function setSecretary(f: Floor, fu: Furniture, down: boolean) {
  const on = down ? [] : thingsOn(f, fu).filter((o) => near(baseOf(o), SECRETARY.desk));
  foldSecretary(fu, down);
  for (const o of on) o.z = heightOf(fu); // off the desk, so that they are not in each other's way
  for (const o of on) { const at = freeSpot({ ...f, furniture: f.furniture.filter((x) => x !== o) }, fu, { w: o.w, d: o.d, h: heightOf(o) }); if (at) Object.assign(o, at); }
}
