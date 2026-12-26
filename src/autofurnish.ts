// Auto-furnishing, laid out the way an interior designer would: a focal wall and a conversation
// area in living rooms, walkways kept clear (90 cm main paths, 60 cm beside beds, 75 cm behind
// dining chairs), beds against a solid wall with a rug under the lower two thirds, desks with side
// light, plants in the corners near windows. Colours, wood and how full the rooms get come from the
// chosen interior style (styles.ts).

import { bikeFootprint, defaultBikeZ, myBikes } from './bikes';
import { wellsOf } from './stairwells';
import { chimneysIn } from './chimneys';
import { store } from './store';
import { STRUCTURE } from './structure';
import { isBase, isUnit, UNITS } from './units';
import { isOpenPlanKitchen, roomTypeFromName } from './danish';
import { DEF } from './furniture';
import { baseKind } from './shops';
import { isWardrobe } from './wardrobes';
import { headroom, slopeZones, type SlopeZone } from './slopes';
import { dress, styleById, type Density, type InteriorStyle } from './styles';
import {
  bboxOf, lerp, pointInPoly, polyArea, uid,
  type BBox, type Floor, type Furniture, type Room, type RoomType, type BikeMount,
} from './model';

type Edge = 'n' | 'e' | 's' | 'w';
const ROT: Record<Edge, number> = { n: 0, e: 90, s: 180, w: -90 };
const EDGES: Edge[] = ['n', 'e', 's', 'w'];
/** Unit vector from an edge into the room. */
const INWARD: Record<Edge, [number, number]> = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] };
/** Unit vector along an edge (the direction its `along` coordinate grows). */
const ALONG: Record<Edge, [number, number]> = { n: [1, 0], s: [1, 0], w: [0, 1], e: [0, 1] };
const opposite: Record<Edge, Edge> = { n: 's', s: 'n', e: 'w', w: 'e' };
const perp = (e: Edge): Edge[] => (e === 'n' || e === 's' ? ['w', 'e'] : ['n', 's']);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Pieces the user can ask for (or rule out) per room type; unset = the designer decides. */
export type WishId = 'desk' | 'tv' | 'dining' | 'reading' | 'wardrobe' | 'dresser' | 'bookshelf' | 'stove' | 'sofabed' | 'island' | 'bathtub' | 'bikes';
export const WISHES: { id: WishId; label: string; types: RoomType[] }[] = [
  { id: 'desk', label: 'Desk', types: ['bedroom', 'living', 'office'] },
  { id: 'tv', label: 'TV', types: ['living', 'bedroom'] },
  { id: 'dining', label: 'Dining table', types: ['living', 'kitchen'] },
  { id: 'reading', label: 'Reading chair', types: ['living', 'bedroom', 'office'] },
  { id: 'wardrobe', label: 'Wardrobe', types: ['bedroom', 'entry'] },
  { id: 'dresser', label: 'Dresser', types: ['bedroom'] },
  { id: 'bookshelf', label: 'Bookshelf', types: ['living', 'bedroom', 'office'] },
  { id: 'stove', label: 'Wood stove', types: ['living'] },
  { id: 'sofabed', label: 'Guest bed', types: ['living', 'office'] },
  { id: 'island', label: 'Island', types: ['kitchen'] },
  { id: 'bathtub', label: 'Bathtub', types: ['bath'] },
  { id: 'bikes', label: 'Bikes', types: ['living', 'bedroom', 'office', 'entry', 'hall', 'utility', 'storage', 'garage', 'other'] },
];
export type Wishes = Partial<Record<WishId, boolean>>;

export interface FurnishOptions {
  style?: InteriorStyle;
  density?: Density;
  /** What the user wants in the room (true), doesn't want (false), or leaves to the designer. */
  wishes?: Wishes;
}

/** One proposed layout for a room. */
export interface Layout {
  items: Furniture[];
  /** Why the main pieces are where they are. */
  notes: string[];
  /** Wishes that didn't fit, with the reason. */
  missed: string[];
  score: number;
}

interface Ctx {
  b: BBox;
  /** Blocked intervals along each edge (doors need clearance, windows block tall items). */
  doors: Record<Edge, [number, number][]>;
  windows: Record<Edge, [number, number][]>;
  /** Stretches of each edge that have a wall (open-plan boundaries have none); null = don't check. */
  walls: Record<Edge, [number, number][]> | null;
  /** Footprints of placed pieces plus reserved walkways. */
  placed: BBox[];
  out: Furniture[];
  /** Room outline, for L-shaped and other non-rectangular rooms. */
  poly: Room['poly'];
  /** Names printed inside the room on the imported plan (where "Køk." sits in an open plan). */
  labels: NonNullable<Room['labels']>;
  /** Pieces already in the room that stay: fixtures drawn on the plan, stairs, the user's bikes. */
  fixed: Furniture[];
  /** Kinds among them, so the designer doesn't add a second toilet or kitchen. */
  have: Set<string>;
  f: Floor;
  /** Sloped ceilings: tall pieces must not go where the ceiling is low. */
  zones: SlopeZone[];
  s: InteriorStyle;
  /** 0 essential, 1 balanced, 2 layered. */
  lvl: number;
  wish: Wishes;
  /** Layout variant: each bit swaps the designer's first and second choice at one decision. */
  v: number;
  notes: string[];
  missed: string[];
  /** Wishes that were asked for and placed. */
  got: Set<WishId>;
  /** Compromises the layout made (a smaller bed…), subtracted when ranking. */
  cost: number;
  /** The bed, once placed (TV and reading chair relate to it). */
  bed?: { e: Edge; it: Furniture };
  /** The part of the room a zone (the sofa area) is laid out in, when the room is shared. */
  zone?: BBox;
}

/** Free depth in front of an edge, within the current zone when the room is shared. */
function depthIn(ctx: Ctx, e: Edge) {
  const { b, zone: z } = ctx;
  if (!z) return depthFrom(b, e);
  return e === 'n' ? z.maxY - b.minY : e === 's' ? b.maxY - z.minY : e === 'w' ? z.maxX - b.minX : b.maxX - z.minX;
}

/** The user's wish if they made one, else the designer's default. */
const want = (ctx: Ctx, id: WishId, auto: boolean) => ctx.wish[id] ?? auto;
/** Variant choice: second option instead of the first when bit `slot` of the variant is set. */
function vary<T>(ctx: Ctx, slot: number, list: T[]): T[] {
  if (!((ctx.v >> slot) & 1) || list.length < 2) return list;
  return [list[1], list[0], ...list.slice(2)];
}
const rankOf = (ctx: Ctx, slot: number) => (ctx.v >> slot) & 1;
function gotOrMissed(ctx: Ctx, id: WishId, ok: boolean, need: string, expected = false) {
  if (ok) ctx.got.add(id);
  else if (ctx.wish[id] || (expected && ctx.wish[id] !== false)) ctx.missed.push(need);
}

/** Whether a footprint lies inside the room outline, not just its bounding box. */
function inRoom(ctx: Ctx, fp: BBox): boolean {
  if (ctx.poly.length <= 4) return true;
  const m = 0.05;
  const xs = [fp.minX + m, (fp.minX + fp.maxX) / 2, fp.maxX - m], ys = [fp.minY + m, (fp.minY + fp.maxY) / 2, fp.maxY - m];
  if (!xs.every((x) => ys.every((y) => pointInPoly({ x, y }, ctx.poly)))) return false;
  // a wall stub poking into the room leaves a notch the sample points can miss
  const inside = (p: { x: number; y: number }) => p.x > fp.minX + m && p.x < fp.maxX - m && p.y > fp.minY + m && p.y < fp.maxY - m;
  return !ctx.poly.some((p, i) => {
    const q = ctx.poly[(i + 1) % ctx.poly.length];
    for (let k = 0; k <= 10; k++) if (inside({ x: p.x + ((q.x - p.x) * k) / 10, y: p.y + ((q.y - p.y) * k) / 10 })) return true;
    return false;
  });
}

function edgeLen(b: BBox, e: Edge) { return e === 'n' || e === 's' ? b.maxX - b.minX : b.maxY - b.minY; }
/** Room depth measured away from an edge. */
function depthFrom(b: BBox, e: Edge) { return e === 'n' || e === 's' ? b.maxY - b.minY : b.maxX - b.minX; }
const sum = (r: [number, number][]) => r.reduce((s, [a, c]) => s + (c - a), 0);

function footprint(x: number, y: number, w: number, d: number, rot: number): BBox {
  const r = ((rot % 180) + 180) % 180;
  const [fw, fd] = r === 90 ? [d, w] : [w, d];
  return { minX: x - fw / 2, minY: y - fd / 2, maxX: x + fw / 2, maxY: y + fd / 2 };
}

const overlap = (a: BBox, b: BBox, m = 0.02) =>
  a.minX < b.maxX - m && a.maxX > b.minX + m && a.minY < b.maxY - m && a.maxY > b.minY + m;

function buildCtx(room: Room, f: Floor, o: FurnishOptions, v = 0): Ctx {
  const b0 = bboxOf(room.poly);
  const b = { minX: b0.minX + 0.03, minY: b0.minY + 0.03, maxX: b0.maxX - 0.03, maxY: b0.maxY - 0.03 };
  const doors: Ctx['doors'] = { n: [], e: [], s: [], w: [] };
  const windows: Ctx['windows'] = { n: [], e: [], s: [], w: [] };
  for (const op of f.openings) {
    const w = f.walls.find((x) => x.id === op.wallId);
    if (!w) continue;
    const c = lerp(w.a, w.b, op.t);
    const tol = w.thickness / 2 + 0.25;
    const horiz = Math.abs(w.a.y - w.b.y) < Math.abs(w.a.x - w.b.x);
    let edge: Edge | null = null;
    if (horiz && c.x > b.minX - 0.1 && c.x < b.maxX + 0.1) {
      if (Math.abs(c.y - b.minY) < tol) edge = 'n';
      else if (Math.abs(c.y - b.maxY) < tol) edge = 's';
    } else if (!horiz && c.y > b.minY - 0.1 && c.y < b.maxY + 0.1) {
      if (Math.abs(c.x - b.minX) < tol) edge = 'w';
      else if (Math.abs(c.x - b.maxX) < tol) edge = 'e';
    }
    if (!edge) continue;
    const along = edge === 'n' || edge === 's' ? c.x - b.minX : c.y - b.minY;
    if (op.kind === 'window') windows[edge].push([along - op.width / 2, along + op.width / 2]);
    else doors[edge].push([along - op.width / 2 - 0.15, along + op.width / 2 + 0.15]);
  }
  // which parts of each edge are real walls
  const walls: Ctx['walls'] = { n: [], e: [], s: [], w: [] };
  for (const w of f.walls) {
    if (w.rail) continue;
    const tol = w.thickness / 2 + 0.2;
    const horiz = Math.abs(w.a.y - w.b.y) < Math.abs(w.a.x - w.b.x);
    if (horiz && Math.abs(w.a.y - w.b.y) < 0.05) {
      const y = (w.a.y + w.b.y) / 2, lo = Math.min(w.a.x, w.b.x) - b.minX, hi = Math.max(w.a.x, w.b.x) - b.minX;
      if (Math.abs(y - b.minY) < tol) walls.n.push([lo, hi]);
      if (Math.abs(y - b.maxY) < tol) walls.s.push([lo, hi]);
    } else if (!horiz && Math.abs(w.a.x - w.b.x) < 0.05) {
      const x = (w.a.x + w.b.x) / 2, lo = Math.min(w.a.y, w.b.y) - b.minY, hi = Math.max(w.a.y, w.b.y) - b.minY;
      if (Math.abs(x - b.minX) < tol) walls.w.push([lo, hi]);
      if (Math.abs(x - b.maxX) < tol) walls.e.push([lo, hi]);
    }
  }
  // what stays in the room takes its floor, plus the space to use it
  // (and so does the opening of stairs that come up from the floor below)
  const fixed = [...f.furniture.filter((fu) => keepOnRefurnish(fu) && fu.kind !== 'floor-area'), ...wellsOf(f).map((w) => w.stairs), ...flues(f)].filter((fu) => pointInPoly(fu, room.poly));
  const placed: BBox[] = [];
  const FRONT: Record<string, number> = { 'kitchen-run': 1.0, wardrobe: 0.8, toilet: 0.55, vanity: 0.55, bathtub: 0.6, shower: 0.6, washer: 0.6, dryer: 0.6, 'utility-counter': 0.8 };
  for (const fu of fixed) {
    if (isUnit(fu.kind) && offFloor(fu)) continue; // hangs over the counter or stands on it
    const fp = footprint(fu.x, fu.y, fu.w, fu.d, fu.rot);
    placed.push(fp);
    const fr = FRONT[isBase(fu.kind) ? 'kitchen-run' : fu.kind];
    if (fr && fu.kind !== 'shower') {
      const z = frontBox(fp, edgeOfRot(fu.rot), fr);
      placed.push({ minX: Math.max(z.minX, b.minX), minY: Math.max(z.minY, b.minY), maxX: Math.min(z.maxX, b.maxX), maxY: Math.min(z.maxY, b.maxY) });
    }
  }
  const perim = 2 * (b.maxX - b.minX + b.maxY - b.minY);
  const covered = EDGES.reduce((t, e) => t + Math.min(edgeLen(b, e), sum(walls[e])), 0);
  const s = o.style ?? styleById();
  const lvl = { essential: 0, balanced: 1, layered: 2 }[o.density ?? s.density];
  return {
    b, doors, windows, walls: covered > perim * 0.3 ? walls : null, placed, fixed, have: new Set(fixed.map((x) => (isWardrobe(x.kind) ? 'wardrobe' : x.kind === 'secretary' ? 'desk' : baseKind(x.kind)))), out: [], poly: room.poly, labels: (room.labels ?? []).filter((l) => pointInPoly(l, room.poly)), f, zones: slopeZones(f), s, lvl,
    wish: o.wishes ?? {}, v, notes: [], missed: [], got: new Set(), cost: 0,
  };
}

/** World centre for a piece against an edge at position `along` (centre). */
function posOnEdge(ctx: Ctx, e: Edge, along: number, d: number, offset = 0) {
  const { b } = ctx;
  switch (e) {
    case 'n': return { x: b.minX + along, y: b.minY + d / 2 + offset };
    case 's': return { x: b.minX + along, y: b.maxY - d / 2 - offset };
    case 'w': return { x: b.minX + d / 2 + offset, y: b.minY + along };
    case 'e': return { x: b.maxX - d / 2 - offset, y: b.minY + along };
  }
}

/** Position of a point along an edge. */
const alongOf = (ctx: Ctx, e: Edge, p: { x: number; y: number }) => (e === 'n' || e === 's' ? p.x - ctx.b.minX : p.y - ctx.b.minY);

/** Box in front of a piece standing against edge `e` (its walkway). */
function frontBox(fp: BBox, e: Edge, depth: number): BBox {
  switch (e) {
    case 'n': return { ...fp, minY: fp.maxY, maxY: fp.maxY + depth };
    case 's': return { ...fp, maxY: fp.minY, minY: fp.minY - depth };
    case 'w': return { ...fp, minX: fp.maxX, maxX: fp.maxX + depth };
    case 'e': return { ...fp, maxX: fp.minX, minX: fp.minX - depth };
  }
}

interface PlaceOpts {
  w?: number; d?: number;
  /** Tall pieces stay clear of windows. */
  tall?: boolean;
  offset?: number;
  /** Free floor needed in front of the piece (walkway / door / drawer clearance); it is reserved. */
  clearance?: number;
  /** How far the piece may slide from where it was asked for (a nightstand belongs next to the bed). */
  maxShift?: number;
}

/** Whether a piece fits against edge `e` centred at `along`; its position, footprint and walkway if so. */
function fit(ctx: Ctx, kind: string, e: Edge, along: number, w: number, d: number, opts: PlaceOpts) {
  const L = edgeLen(ctx.b, e);
  if (along - w / 2 < -1e-6 || along + w / 2 > L + 1e-6) return null;
  const lo = along - w / 2, hi = along + w / 2;
  if (ctx.doors[e].some(([a, b2]) => lo < b2 && hi > a)) return null;
  if (opts.tall && ctx.windows[e].some(([a, b2]) => lo < b2 && hi > a)) return null;
  if (!onWall(ctx, e, lo, hi)) return null;
  const p = posOnEdge(ctx, e, along, d, opts.offset ?? 0);
  const rot = ROT[e];
  const fp = footprint(p.x, p.y, w, d, rot);
  if (ctx.placed.some((q) => overlap(q, fp)) || !inRoom(ctx, fp)) return null;
  if (ctx.zones.length && headroom(ctx.f, { id: '', kind, x: p.x, y: p.y, w, d, rot }, ctx.zones)) return null;
  if (blocksDoorSwing(ctx, fp)) return null;
  let front: BBox | null = null;
  if ((opts.clearance ?? 0) > 0) {
    front = frontBox(fp, e, opts.clearance!);
    // the walkway may run up to the far wall but not through furniture
    const { b } = ctx;
    front = { minX: Math.max(front.minX, b.minX), minY: Math.max(front.minY, b.minY), maxX: Math.min(front.maxX, b.maxX), maxY: Math.min(front.maxY, b.maxY) };
    if (ctx.placed.some((q) => overlap(q, front!))) return null;
  }
  return { p, fp, front, rot };
}

function tryPlace(ctx: Ctx, kind: string, e: Edge, pref: 'center' | 'start' | 'end' | number, opts: PlaceOpts = {}): Furniture | null {
  const def = DEF[kind];
  const w = opts.w ?? def.w, d = opts.d ?? def.d;
  const L = edgeLen(ctx.b, e);
  if (w > L) return null;
  const startPref = typeof pref === 'number' ? pref : pref === 'center' ? L / 2 : pref === 'start' ? w / 2 : L - w / 2;
  for (let s = 0; s <= Math.min(L, opts.maxShift ?? L) + 1e-6; s += 0.05) for (const along of [startPref + s, startPref - s]) {
    const ok = fit(ctx, kind, e, along, w, d, opts);
    if (!ok) continue;
    const it = commit(ctx, kind, ok.p.x, ok.p.y, w, d, ok.rot);
    if (ok.front) reserve(ctx, ok.front);
    return it;
  }
  return null;
}

/** A spot a scored search considered. */
interface Spot { e: Edge; along: number; x: number; y: number; w: number; d: number }

/**
 * Best spot for a piece anywhere along the walls, by a designer's score (daylight, view, the door,
 * distance to what it belongs with). `rank` picks a lesser, clearly different spot for alternatives.
 */
function bestPlace(ctx: Ctx, kind: string, sizes: [number, number][], opts: PlaceOpts, score: (s: Spot) => number, rank = 0): { it: Furniture; spot: Spot } | null {
  const found: (Spot & { sc: number; front: BBox | null; rot: number })[] = [];
  for (const [w, d] of sizes) {
    for (const e of EDGES) {
      const L = edgeLen(ctx.b, e);
      for (let along = w / 2; along <= L - w / 2 + 1e-6; along += 0.1) {
        const ok = fit(ctx, kind, e, along, w, d, opts);
        if (!ok) continue;
        const spot = { e, along, x: ok.p.x, y: ok.p.y, w, d };
        const sc0 = score(spot);
        if (sc0 === -Infinity) continue; // ruled out
        // bigger sizes first: each step down costs a little
        found.push({ ...spot, sc: sc0 - sizes.findIndex((z) => z[0] === w && z[1] === d) * 0.6, front: ok.front, rot: ok.rot });
      }
    }
  }
  if (!found.length) return null;
  found.sort((a, c) => c.sc - a.sc);
  const distinct: typeof found = [];
  for (const f of found) if (!distinct.some((g) => g.e === f.e && Math.abs(g.along - f.along) < 0.8)) distinct.push(f);
  const pick = distinct[Math.min(rank, distinct.length - 1)];
  const it = commit(ctx, kind, pick.x, pick.y, pick.w, pick.d, pick.rot);
  if (pick.front) reserve(ctx, pick.front);
  return { it, spot: pick };
}

/** World centres of the room's windows, with the edge each is on. */
function windowSpots(ctx: Ctx) {
  const out: { e: Edge; x: number; y: number; w: number }[] = [];
  for (const e of EDGES) for (const [a, c] of ctx.windows[e]) {
    const p = posOnEdge(ctx, e, (a + c) / 2, 0);
    out.push({ e, x: p.x, y: p.y, w: c - a });
  }
  return out;
}

/** Desk score: daylight from the side, a view if it faces a window, never the door at your back. */
function deskScore(ctx: Ctx, s: Spot): number {
  let sc = 0;
  for (const win of windowSpots(ctx)) {
    const dist = Math.hypot(win.x - s.x, win.y - s.y);
    if (win.e === s.e) sc += dist < s.w / 2 + 0.6 ? 1.6 : 0.3; // under the window: daylight on the desk
    else if (win.e === opposite[s.e]) sc -= 0.6; // window behind you: glare on the screen
    else sc += 3 * Math.max(0, 1 - dist / 3) * Math.min(1, win.w); // light from the side
  }
  if (ctx.doors[opposite[s.e]].length) sc -= 1.5; // sitting with your back to the door
  if (ctx.doors[s.e].length) sc -= 0.3;
  // corners are calmer and leave the middle of the wall free
  const L = edgeLen(ctx.b, s.e);
  sc += Math.min(s.along - s.w / 2, L - s.along - s.w / 2) < 0.3 ? 0.4 : 0;
  return sc;
}

/** Why a desk spot is good, for the designer's notes. */
function deskWhy(ctx: Ctx, s: Spot): string {
  const wins = windowSpots(ctx);
  if (wins.some((w) => w.e !== s.e && w.e !== opposite[s.e] && Math.hypot(w.x - s.x, w.y - s.y) < 2.5)) return 'daylight from the side, no glare on the screen';
  if (wins.some((w) => w.e === s.e)) return 'under the window, with a view and daylight on the desk';
  return 'a quiet wall with the door in view';
}

/** The edge a wall piece stands against (from its rotation). */
function edgeOf(_ctx: Ctx, it: Furniture): Edge {
  return (EDGES.find((e) => ROT[e] === ((it.rot % 360) + 540) % 360 - 180) ?? (it.rot === 180 || it.rot === -180 ? 's' : 'n'));
}

const WALL_NAME: Record<Edge, string> = { n: 'north', e: 'east', s: 'south', w: 'west' };

/** Box in edge coordinates: `a0..a1` along the edge, `d0..d1` out from the wall. */
function edgeBox(ctx: Ctx, e: Edge, a0: number, a1: number, d0: number, d1: number): BBox {
  const { b } = ctx;
  switch (e) {
    case 'n': return { minX: b.minX + a0, maxX: b.minX + a1, minY: b.minY + d0, maxY: b.minY + d1 };
    case 's': return { minX: b.minX + a0, maxX: b.minX + a1, minY: b.maxY - d1, maxY: b.maxY - d0 };
    case 'w': return { minX: b.minX + d0, maxX: b.minX + d1, minY: b.minY + a0, maxY: b.minY + a1 };
    case 'e': return { minX: b.maxX - d1, maxX: b.maxX - d0, minY: b.minY + a0, maxY: b.minY + a1 };
  }
}

/** Whether [lo, hi] along an edge has a wall behind it (small gaps allowed). */
function onWall(ctx: Ctx, e: Edge, lo: number, hi: number): boolean {
  if (!ctx.walls) return true;
  const iv = ctx.walls[e].filter(([a, c]) => c > lo && a < hi).sort((a, c) => a[0] - c[0]);
  let at = lo + 0.08;
  for (const [a, c] of iv) { if (a > at) return false; at = Math.max(at, c); }
  return at >= hi - 0.08;
}

function blocksDoorSwing(ctx: Ctx, fp: BBox): boolean {
  const { b } = ctx;
  for (const e of EDGES) {
    for (let [a, c] of ctx.doors[e]) {
      let zone: BBox;
      // the stored interval has 15 cm of clearance on each side; the leaf sweeps its own width
      a += 0.15; c -= 0.15;
      const depth = Math.min(1.0, c - a);
      if (e === 'n') zone = { minX: b.minX + a, maxX: b.minX + c, minY: b.minY, maxY: b.minY + depth };
      else if (e === 's') zone = { minX: b.minX + a, maxX: b.minX + c, minY: b.maxY - depth, maxY: b.maxY };
      else if (e === 'w') zone = { minX: b.minX, maxX: b.minX + depth, minY: b.minY + a, maxY: b.minY + c };
      else zone = { minX: b.maxX - depth, maxX: b.maxX, minY: b.minY + a, maxY: b.minY + c };
      if (overlap(zone, fp)) return true;
    }
  }
  return false;
}

function commit(ctx: Ctx, kind: string, x: number, y: number, w: number, d: number, rot: number): Furniture {
  const item: Furniture = dress({ id: uid('f'), kind, x: +x.toFixed(3), y: +y.toFixed(3), w: +w.toFixed(3), d: +d.toFixed(3), rot }, ctx.s);
  ctx.out.push(item);
  ctx.placed.push(footprint(x, y, w, d, rot));
  return item;
}

/** Keep an area free (walkways, chair zones) without putting anything there. */
function reserve(ctx: Ctx, box: BBox) { ctx.placed.push(box); }

/** Rugs and ceiling lamps don't take floor space from other pieces. */
function layer(ctx: Ctx, kind: string, x: number, y: number, w: number, d: number, rot: number): Furniture {
  const item: Furniture = dress({ id: uid('f'), kind, x: +x.toFixed(3), y: +y.toFixed(3), w: +w.toFixed(3), d: +d.toFixed(3), rot }, ctx.s);
  ctx.out.push(item);
  return item;
}

function free(ctx: Ctx, kind: string, x: number, y: number, rot = 0, w?: number, d?: number): Furniture | null {
  const def = DEF[kind];
  const fw = w ?? def.w, fd = d ?? def.d;
  const fp = footprint(x, y, fw, fd, rot);
  const { b } = ctx;
  if (fp.minX < b.minX - 1e-3 || fp.maxX > b.maxX + 1e-3 || fp.minY < b.minY - 1e-3 || fp.maxY > b.maxY + 1e-3) return null;
  if (!inRoom(ctx, fp) || blocksDoorSwing(ctx, fp)) return null;
  if (ctx.placed.some((q) => overlap(q, fp))) return null;
  return commit(ctx, kind, x, y, fw, fd, rot);
}

/** A rug clipped to the room, so it never runs under a wall. */
function rug(ctx: Ctx, x: number, y: number, w: number, d: number, rot: number, round = false) {
  const b = ctx.zone ?? ctx.b;
  const fp = footprint(x, y, w, d, rot);
  const cut = { minX: Math.max(fp.minX, b.minX + 0.1), minY: Math.max(fp.minY, b.minY + 0.1), maxX: Math.min(fp.maxX, b.maxX - 0.1), maxY: Math.min(fp.maxY, b.maxY - 0.1) };
  let cw = cut.maxX - cut.minX, cd = cut.maxY - cut.minY;
  if (cw < 1 || cd < 1) return null;
  if (round) { const r = Math.min(cw, cd); cw = cd = r; }
  // in L-shaped rooms, shrink it towards its centre until it lies inside
  const mx = (cut.minX + cut.maxX) / 2, my = (cut.minY + cut.maxY) / 2;
  let k = 1;
  for (; k >= 0.6; k -= 0.05) if (inRoom(ctx, { minX: mx - (cw * k) / 2, maxX: mx + (cw * k) / 2, minY: my - (cd * k) / 2, maxY: my + (cd * k) / 2 })) break;
  if (k < 0.6 || cw * k < 1 || cd * k < 1) return null;
  cw *= k; cd *= k;
  const swap = (((rot % 180) + 180) % 180) === 90;
  return layer(ctx, round ? 'rug-round' : 'rug', mx, my, swap ? cd : cw, swap ? cw : cd, round ? 0 : rot);
}

/** Edges sorted by usefulness: long, few doors, few windows. */
function rankEdges(ctx: Ctx, avoidWindows = false): Edge[] {
  const score = (e: Edge) => edgeLen(ctx.b, e) - sum(ctx.doors[e]) * 1.5 - (avoidWindows ? sum(ctx.windows[e]) * 1.2 : 0);
  return [...EDGES].sort((a, c) => score(c) - score(a));
}

/** Plants in free corners, the ones nearest a window first (plants want light). */
function plants(ctx: Ctx, n: number) {
  if (n <= 0) return;
  const { b } = ctx;
  const corners: { x: number; y: number; e: Edge[] }[] = [
    { x: b.minX + 0.3, y: b.minY + 0.3, e: ['n', 'w'] }, { x: b.maxX - 0.3, y: b.minY + 0.3, e: ['n', 'e'] },
    { x: b.minX + 0.3, y: b.maxY - 0.3, e: ['s', 'w'] }, { x: b.maxX - 0.3, y: b.maxY - 0.3, e: ['s', 'e'] },
  ];
  const light = (c: typeof corners[number]) => c.e.reduce((s, e) => s + sum(ctx.windows[e]), 0);
  corners.sort((a, c) => light(c) - light(a));
  let k = 0;
  for (const c of corners) {
    if (k >= n) break;
    if (free(ctx, 'plant', c.x, c.y, 0, 0.5, 0.5)) k++;
  }
}

/** Floor lamp in the corner beside a seat (sofa arm, armchair, reading corner). */
function lampBeside(ctx: Ctx, seat: Furniture, e: Edge) {
  const [ax, ay] = ALONG[e], [ix, iy] = INWARD[e];
  const back = -seat.d / 2 + 0.22;
  for (const side of [1, -1]) {
    const t = side * (seat.w / 2 + 0.24);
    if (free(ctx, 'floor-lamp', seat.x + ax * t + ix * back, seat.y + ay * t + iy * back, 0, 0.4, 0.4)) return true;
  }
  return false;
}

// ---------------------------------------------------------------- living

/** Sofa wall: a solid wall with a good viewing distance to the wall it faces. */
function sofaEdges(ctx: Ctx, skip?: Edge): Edge[] {
  const score = (e: Edge) => {
    const L = edgeLen(ctx.b, e), D = depthIn(ctx, e);
    let s = Math.min(L, 4.5) - sum(ctx.doors[e]) * 2 - sum(ctx.windows[e]) * 0.6;
    if (D >= 3 && D <= 5) s += 1.2; else if (D < 2.6) s -= 2;
    // the TV wall opposite should be solid too (no glare, no door in the middle)
    s -= sum(ctx.windows[opposite[e]]) * 0.3 + sum(ctx.doors[opposite[e]]) * 0.3;
    return s;
  };
  return EDGES.filter((e) => e !== skip).sort((a, c) => score(c) - score(a));
}

/**
 * Conversation area: sofa against the best wall, coffee table 45 cm in front, a rug that the front
 * legs stand on, the TV on the facing wall at 2–4 m, armchairs angled in from the sides, a floor
 * lamp at the sofa's arm. Then storage, a stove and plants round the edges.
 */
function livingZone(ctx: Ctx, area: number, skip?: Edge) {
  const { b, s, lvl } = ctx;
  let sofa: Furniture | null = null, se: Edge = 'n';
  const sofaKind = want(ctx, 'sofabed', false) ? 'sofa-bed' : 'sofa';
  for (const e of vary(ctx, 0, sofaEdges(ctx, skip))) {
    const D = depthIn(ctx, e);
    if (D < 2.2) continue;
    // in a shared room, the wall's stretch inside the sofa zone
    const z = ctx.zone;
    const [lo, hi] = !z ? [0, edgeLen(b, e)] : e === 'n' || e === 's' ? [Math.max(0, z.minX - b.minX), Math.min(edgeLen(b, e), z.maxX - b.minX)] : [Math.max(0, z.minY - b.minY), Math.min(edgeLen(b, e), z.maxY - b.minY)];
    const L = hi - lo;
    if (L < 1.8) continue;
    const ideal = clamp(L * 0.6, 1.6, s.generous ? 2.8 : 2.4) - (lvl === 0 ? 0.2 : 0);
    for (let w = Math.min(ideal, L - 0.5); w >= 1.6; w -= 0.2) {
      sofa = tryPlace(ctx, sofaKind, e, (lo + hi) / 2, { w, d: 0.92 });
      if (sofa) break;
    }
    if (sofa) { se = e; break; }
  }
  if (sofa) {
    const D = depthIn(ctx, se);
    const [ix, iy] = INWARD[se], [ax, ay] = ALONG[se];
    const front = sofa.d / 2; // from sofa centre to its front edge
    // coffee table: 40–45 cm from the seat, about 2/3 of the sofa
    const round = !!s.round;
    const ctW = round ? (sofa.w > 2.3 ? 0.9 : 0.8) : clamp(sofa.w * 0.55, 0.9, 1.3), ctD = round ? ctW : 0.6;
    const gap = 0.45;
    const tOff = front + gap + ctD / 2;
    const tx = sofa.x + ix * tOff, ty = sofa.y + iy * tOff;
    const room = D - sofa.d - gap - ctD; // what is left in front of the table
    const table = room >= 0.9 ? free(ctx, round ? 'coffee-round' : 'coffee-table', tx, ty, ROT[se], ctW, ctD) : null;
    // rug: front legs of the sofa on it, reaching 60 cm past the table
    const rugD = clamp(0.25 + gap + ctD + 0.6, 1.6, Math.min(2.4, D - sofa.d + 0.25 - 0.4));
    const rugW = clamp(sofa.w + 0.4, 2.0, 3.0);
    if (rugD >= 1.4) {
      const rOff = front - 0.25 + rugD / 2;
      if (s.roundRug) rug(ctx, tx, ty, Math.min(2.4, Math.max(1.6, sofa.w * 0.85)), Math.min(2.4, Math.max(1.6, sofa.w * 0.85)), 0, true);
      else rug(ctx, sofa.x + ix * rOff, sofa.y + iy * rOff, rugW, rugD, ROT[se]);
    }
    // TV on the facing wall, centred on the sofa, when the distance suits a screen
    const view = D - sofa.d;
    let tv: Furniture | null = null;
    if (want(ctx, 'tv', view >= 2 && view <= 4.8)) {
      tv = tryPlace(ctx, 'tv-unit', opposite[se], alongOf(ctx, se, sofa), { w: clamp(sofa.w * 0.75, 1.4, 2.0), clearance: 0.5 });
      if (!tv) {
        // nothing straight ahead (a door, a window): elsewhere on the facing wall or, when asked for,
        // the wall that faces the sofa best, 2–4 m away
        const sf = sofa, asked = !!ctx.wish.tv;
        tv = bestPlace(ctx, 'tv-unit', [[1.6, 0.45], [1.2, 0.4], [1.0, 0.4]], { clearance: 0.5 }, (sp) => {
          const dist = Math.hypot(sp.x - sf.x, sp.y - sf.y);
          if (!asked && sp.e !== opposite[se]) return -Infinity;
          return (sp.e === opposite[se] ? 2 : sp.e === se ? -5 : 0) - Math.abs(dist - 3);
        })?.it ?? null;
      }
      gotOrMissed(ctx, 'tv', !!tv, 'TV: no free wall facing the sofa at 2–4 m.');
    }
    ctx.notes.push(`${sofaKind === 'sofa-bed' ? 'Sofa bed' : 'Sofa'} on the ${WALL_NAME[se]} wall${tv ? `, facing the TV ${(Math.hypot(tv.x - sofa.x, tv.y - sofa.y) - sofa.d / 2 - 0.22).toFixed(1)} m away` : ''}${table ? ', coffee table 45 cm from the seat' : ''}.`);
    if (!table) ctx.missed.push('Coffee table: no free floor in front of the sofa.');
    if (sofaKind === 'sofa-bed') ctx.got.add('sofabed');
    // armchairs: beside the table, facing in, with a walkway behind them
    const nChairs = clamp(s.armchairs + (lvl - 1), 0, 2);
    if (table && nChairs > 0) {
      let placed = 0;
      for (const side of [1, -1]) {
        if (placed >= nChairs) break;
        const lat = ctW / 2 + 0.3 + 0.4;
        for (const shift of [0, -0.2, 0.25]) {
          const x = tx + ax * side * lat + ix * shift, y = ty + ay * side * lat + iy * shift;
          // the chair's back faces away from the table
          const backEdge: Edge = se === 'n' || se === 's' ? (side > 0 ? 'e' : 'w') : (side > 0 ? 's' : 'n');
          if (free(ctx, 'armchair', x, y, ROT[backEdge], 0.8, 0.8)) { placed++; break; }
        }
      }
    }
    if ((s.floorLamp && lvl >= 1) || lvl >= 2) lampBeside(ctx, sofa, se);
    // keep the conversation area itself free and a 90 cm walk in front of the TV
    reserve(ctx, footprint(sofa.x + ix * (front + gap + ctD / 2), sofa.y + iy * (front + gap + ctD / 2), sofa.w + 0.4, gap + ctD + 0.5, ROT[se]));
  }
  if (!sofa && ctx.wish.sofabed) ctx.missed.push('Guest bed: no wall long enough for a sofa bed.');
  if (want(ctx, 'reading', false)) gotOrMissed(ctx, 'reading', readingCorner(ctx), 'Reading chair: no free corner left.');
  if (want(ctx, 'desk', false)) gotOrMissed(ctx, 'desk', placeDesk(ctx, [[1.4, 0.7], [1.2, 0.6], [1.0, 0.55]]), 'Desk: no free wall of 1 m with 75 cm for the chair.');
  if (want(ctx, 'stove', !!s.stove && area >= 16)) {
    let ok = false;
    for (const e of rankEdges(ctx, true)) if ((ok = !!tryPlace(ctx, 'wood-stove', e, 'end', { tall: true, clearance: 0.8, offset: 0.1 }))) break;
    gotOrMissed(ctx, 'stove', ok, 'Wood stove: no solid wall with 80 cm clear in front.');
  }
  if (want(ctx, 'bookshelf', s.bookshelf && lvl >= 1 && area >= 14)) {
    let ok = false;
    for (const e of rankEdges(ctx, true)) if ((ok = !!tryPlace(ctx, 'bookshelf', e, 'end', { tall: true, clearance: 0.9 }))) break;
    gotOrMissed(ctx, 'bookshelf', ok, 'Bookshelf: no free wall away from the windows.');
  }
  if (s.sideboard && (lvl >= 1 && area >= 18 || lvl >= 2)) for (const e of rankEdges(ctx)) if (tryPlace(ctx, 'sideboard', e, 'start', { clearance: 0.9 })) break;
  plants(ctx, clamp(s.plants + (lvl - 1), lvl === 0 ? 0 : 1, 4));
}

// ---------------------------------------------------------------- kitchen & dining

/** Fridge on the wall round the corner from the end of a kitchen run. */
function fridgeRound(ctx: Ctx, e: Edge, run: Furniture): Furniture | null {
  const a0 = alongOf(ctx, e, run), L = edgeLen(ctx.b, e);
  for (const p of perp(e)) {
    // does this perpendicular wall meet the run's end?
    const atStart = p === (e === 'n' || e === 's' ? 'w' : 'n');
    const end = atStart ? a0 - run.w / 2 : L - (a0 + run.w / 2);
    if (end > 0.7) continue;
    const it = tryPlace(ctx, 'fridge', p, e === 'n' || e === 'w' ? 'start' : 'end', { tall: true, offset: 0, clearance: 0.9 });
    if (it) return it;
  }
  return null;
}

/** Single base cabinets the user placed, as one run per wall. */
function unitRuns(list: Furniture[]): Furniture[] {
  const rows = new Map<Edge, Furniture[]>();
  for (const u of list) if (isBase(u.kind)) { const e = edgeOfRot(u.rot); rows.set(e, [...(rows.get(e) ?? []), u]); }
  return [...rows.values()].map((us) => {
    const fps = us.map((u) => footprint(u.x, u.y, u.w, u.d, u.rot));
    const x0 = Math.min(...fps.map((p) => p.minX)), x1 = Math.max(...fps.map((p) => p.maxX)), y0 = Math.min(...fps.map((p) => p.minY)), y1 = Math.max(...fps.map((p) => p.maxY));
    const flat = edgeOfRot(us[0].rot) === 'n' || edgeOfRot(us[0].rot) === 's';
    return { ...us[0], kind: 'kitchen-run', x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: flat ? x1 - x0 : y1 - y0, d: flat ? y1 - y0 : x1 - x0 };
  });
}

/** Kitchen run along the best wall, fridge at its end, and an island with stools when the room is deep enough. */
function kitchenZone(ctx: Ctx, area: number): Edge | null {
  const drawn = [...ctx.fixed.filter((x) => x.kind === 'kitchen-run'), ...unitRuns(ctx.fixed)];
  if (drawn.length) return drawnKitchen(ctx, drawn);
  const { b } = ctx;
  const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
  let order = rankEdges(ctx, false);
  // In an open plan the plan's own "Køk." label says where the kitchen is: start from the wall nearest it
  const kl = ctx.labels.length > 1 ? (ctx.labels.find((l) => /køk|kitchen|kokken/i.test(l.name)) ?? ctx.labels.find((l) => roomTypeFromName(l.name) === 'kitchen')) : undefined;
  if (kl) {
    const dist = (e: Edge) => e === 'n' ? kl.y - b.minY : e === 's' ? b.maxY - kl.y : e === 'w' ? kl.x - b.minX : b.maxX - kl.x;
    order = [...order].sort((a, c) => dist(a) - dist(c));
  }
  for (const e of order) {
    const L = edgeLen(b, e);
    // 1.1 m in front of the counters for working and opening the dishwasher; a shorter run when a door
    // is in the way or the fridge needs the end of the wall (never a fridge in front of a window)
    let run: Furniture | null = null, rw = 0;
    for (let w = Math.min(4.2, L - 0.7); w >= 1.2 && !run; w -= 0.3) {
      for (const pref of ['start', 'end'] as const) {
        const mark = { placed: ctx.placed.length, out: ctx.out.length };
        run = tryPlace(ctx, 'kitchen-run', e, pref, { w, clearance: 1.1 });
        if (!run) continue;
        const a0 = alongOf(ctx, e, run);
        const fridge = tryPlace(ctx, 'fridge', e, a0 + w / 2 + 0.32, { tall: true }) ?? tryPlace(ctx, 'fridge', e, a0 - w / 2 - 0.32, { tall: true })
          ?? fridgeRound(ctx, e, run);
        if (fridge || w - 0.3 < 1.2) { rw = w; break; }
        ctx.placed.length = mark.placed; ctx.out.length = mark.out; run = null;
      }
    }
    if (!run) continue;
    const depth = depthFrom(b, e);
    ctx.notes.push(`Kitchen run on the ${WALL_NAME[e]} wall with 1.1 m to work in front${ctx.out.some((x) => x.kind === 'fridge') ? ', fridge at its end, clear of the windows' : ''}.`);
    const island = want(ctx, 'island', depth >= 3.6 && rw >= 2) && depth >= 3.3 && rw >= 1.6 ? placeIsland(ctx, run, e, rw) : null;
    if (ctx.wish.island) gotOrMissed(ctx, 'island', !!island, 'Island: the kitchen needs about 3.3 m from the counters to the opposite wall.');
    return e;
  }
  if (area > 6) free(ctx, 'dining-round', cx, cy, 0, 0.9, 0.9);
  return null;
}

/** Island 1.1 m in front of a kitchen run, stools on the far side, pendants above. */
function placeIsland(ctx: Ctx, run: Furniture, e: Edge, rw: number): Furniture | null {
  const { b, lvl } = ctx;
  let island: Furniture | null = null;
  {
      const [ix, iy] = INWARD[e], [ax, ay] = ALONG[e];
      const off = 0.31 + 1.1 + 0.45;
      const ix0 = run.x + ix * off, iy0 = run.y + iy * off;
      const iw = Math.min(2.2, rw - 0.4);
      // the island needs its stools and 90 cm behind them
      const zone = footprint(ix0 + ix * 0.9, iy0 + iy * 0.9, iw, 0.9 + 0.9 + 0.9, ROT[e]);
      const fits = zone.minX >= b.minX - 1e-3 && zone.maxX <= b.maxX + 1e-3 && zone.minY >= b.minY - 1e-3 && zone.maxY <= b.maxY + 1e-3;
      island = fits || ctx.wish.island ? free(ctx, 'island', ix0, iy0, ROT[e], iw, 0.9) : null;
      if (island) {
        const n = Math.max(2, Math.floor(iw / 0.6));
        for (let i = 0; i < n; i++) {
          const t = -iw / 2 + (iw / n) * (i + 0.5);
          free(ctx, 'stool', ix0 + ax * t + ix * 0.75, iy0 + ay * t + iy * 0.75, ROT[opposite[e]]);
        }
        if (lvl >= 1) for (const t of iw > 1.6 ? [-iw / 4, iw / 4] : [0]) layer(ctx, 'pendant', ix0 + ax * t, iy0 + ay * t, 0.35, 0.35, 0);
        ctx.notes.push('Island 1.1 m from the counters, with stools on the far side.');
      }
  }
  return island;
}

/** The wall a piece against a wall stands on, from its rotation. */
function edgeOfRot(rot: number): Edge {
  const r = ((Math.round(rot) % 360) + 360) % 360;
  return r === 90 ? 'e' : r === 180 ? 's' : r === 270 ? 'w' : 'n';
}

/**
 * The kitchen drawn on the plan is kept as it is: no new run or fridge. Stools go on the far side
 * of a drawn island, and an island is only added when one was asked for.
 */
function drawnKitchen(ctx: Ctx, runs: Furniture[]): Edge {
  const { lvl } = ctx;
  const main = runs.reduce((a, c) => (c.w > a.w ? c : a));
  const e = edgeOfRot(main.rot);
  const total = runs.reduce((t, r) => t + r.w, 0);
  const isl = ctx.fixed.find((x) => x.kind === 'island');
  const walls = new Set(runs.map((r) => edgeOfRot(r.rot)));
  const facing = (walls.has('n') && walls.has('s')) || (walls.has('e') && walls.has('w'));
  const shape = walls.size < 2 ? '' : walls.size > 2 ? ' on three walls' : facing ? ' on facing walls' : ' in an L';
  ctx.notes.push(`Kitchen kept as drawn on the plan: ${total.toFixed(1)} m of units${shape}${isl ? ' and an island' : ''}.`);
  if (isl) {
    // stools on the side away from the counters, facing the island
    const long = isl.w >= isl.d;
    const horiz = (((Math.round(isl.rot) % 180) + 180) % 180 === 0) === long; // long side runs along x
    const away = horiz ? Math.sign(isl.y - main.y) || 1 : Math.sign(isl.x - main.x) || 1;
    const len = Math.max(isl.w, isl.d), dep = Math.min(isl.w, isl.d);
    const n = Math.max(2, Math.floor(len / 0.6));
    let got = 0;
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + (len / n) * (i + 0.5);
      const x = horiz ? isl.x + t : isl.x + away * (dep / 2 + 0.3), y = horiz ? isl.y + away * (dep / 2 + 0.3) : isl.y + t;
      const rot = horiz ? (away > 0 ? 180 : 0) : (away > 0 ? -90 : 90);
      if (free(ctx, 'stool', x, y, rot)) got++;
    }
    if (lvl >= 1) for (const t of len > 1.6 ? [-len / 4, len / 4] : [0]) layer(ctx, 'pendant', horiz ? isl.x + t : isl.x, horiz ? isl.y : isl.y + t, 0.35, 0.35, 0);
    if (got) ctx.notes.push(`${got} stools at the island, on the side away from the counters.`);
    // walk round the island
    reserve(ctx, footprint(isl.x, isl.y, horiz ? len + 1.0 : dep + 1.8, horiz ? dep + 1.8 : len + 1.0, 0));
    if (ctx.wish.island) ctx.got.add('island');
  } else if (ctx.wish.island) {
    gotOrMissed(ctx, 'island', !!placeIsland(ctx, main, e, main.w), 'Island: no room in front of the drawn kitchen.');
  }
  return e;
}

/**
 * Dining table with 75 cm behind every chair (90 cm where it can), the biggest that fits up to
 * eight seats, round in round-friendly styles; a pendant above it and a sideboard on a free wall.
 */
function dining(ctx: Ctx, near: { x: number; y: number } | null, within?: BBox) {
  const { b, s, lvl } = ctx;
  const W = b.maxX - b.minX, H = b.maxY - b.minY;
  const square = Math.min(W, H) / Math.max(W, H) > 0.75;
  const rect: [string, number, number][] = [['dining-table', 2.2, 0.95], ['dining-table', 1.8, 0.9], ['dining-table', 1.4, 0.85]];
  const round: [string, number, number][] = [['dining-round', 1.3, 1.3], ['dining-round', 1.1, 1.1], ['dining-round', 0.9, 0.9]];
  const opts = s.round || square ? [...round, ...rect] : [...rect, ...round];
  const target = near ?? { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
  // chair (45 cm) plus the walkway behind it: 90 cm, 75 cm, then a squeeze
  for (const pad of [0.45 + 0.9, 0.45 + 0.75, 0.45 + 0.4]) {
    for (const [kind, w, d] of opts) {
      let best: { x: number; y: number; rot: number; sc: number; z: BBox } | null = null;
      for (const rot of [0, 90]) {
        const t0 = footprint(0, 0, w, d, rot);
        const tw = t0.maxX, td = t0.maxY;
        // a chair with its back to a wall needs no walk behind it: 55 cm from table to wall will do
        const wallGap = 0.55;
        for (let x = b.minX + tw + wallGap; x <= b.maxX - tw - wallGap + 1e-6; x += 0.1) for (let y = b.minY + td + wallGap; y <= b.maxY - td - wallGap + 1e-6; y += 0.1) {
          if (within && (x < within.minX || x > within.maxX || y < within.minY || y > within.maxY)) continue;
          const zr = { minX: x - tw - pad, maxX: x + tw + pad, minY: y - td - pad, maxY: y + td + pad };
          const z = { minX: Math.max(zr.minX, b.minX), maxX: Math.min(zr.maxX, b.maxX), minY: Math.max(zr.minY, b.minY), maxY: Math.min(zr.maxY, b.maxY) };
          const atWall = Number(zr.minX < b.minX) + Number(zr.maxX > b.maxX) + Number(zr.minY < b.minY) + Number(zr.maxY > b.maxY);
          if (atWall > 2) continue;
          if (ctx.placed.some((q) => overlap(q, z)) || blocksDoorSwing(ctx, z) || !inRoom(ctx, z)) continue;
          // near the kitchen in open plans, else in the middle; the long side follows the room;
          // chairs against a wall are a small compromise
          const sc = Math.hypot(x - target.x, y - target.y) + ((rot === 0) === (W >= H) ? 0 : 0.3) + atWall * 0.35;
          if (!best || sc < best.sc) best = { x, y, rot, sc, z };
        }
      }
      if (!best) continue;
      commit(ctx, kind, best.x, best.y, w, d, best.rot);
      const seats = kind === 'dining-round' ? (w > 1.3 ? 6 : 4) : Math.max(1, Math.round((w - 0.2) / 0.6)) * 2 + (w > 1.5 ? 2 : 0);
      ctx.notes.push(`${kind === 'dining-round' ? 'Round table' : 'Dining table'} for ${seats}, ${Math.round((pad - 0.45) * 100)} cm to walk behind the chairs${near && !within ? ', next to the kitchen' : ''}.`);
      // the chairs and the walk round them stay free
      reserve(ctx, best.z);
      if (lvl >= 1 && kind === 'dining-table' && w >= 1.8) {
        const a = (best.rot * Math.PI) / 180;
        for (const k of [-w / 4, w / 4]) layer(ctx, 'pendant', best.x + Math.cos(a) * k, best.y + Math.sin(a) * k, 0.4, 0.4, 0);
      } else layer(ctx, 'pendant', best.x, best.y, 0.5, 0.5, 0);
      return true;
    }
  }
  return false;
}

/**
 * A living room that also seats the table: the sofa area at one end of the room, the dining table at
 * the other (by the windows, where daylight falls on the table), as a designer zones a stue. Falls
 * back to fitting the table wherever the sofa area leaves room.
 */
function livingAndDining(ctx: Ctx, area: number): boolean {
  const { b } = ctx;
  const W = b.maxX - b.minX, H = b.maxY - b.minY, long = Math.max(W, H);
  const ends = vary(ctx, 4, ((W >= H ? ['w', 'e'] : ['n', 's']) as Edge[])
    .sort((p, q) => sum(ctx.windows[q]) - sum(ctx.windows[p]) + (sum(ctx.doors[p]) - sum(ctx.doors[q])) * 0.5));
  const snap = () => ({ placed: ctx.placed.length, out: ctx.out.length, notes: ctx.notes.length, missed: ctx.missed.length, got: new Set(ctx.got), cost: ctx.cost });
  const undo = (m: ReturnType<typeof snap>) => {
    ctx.placed.length = m.placed; ctx.out.length = m.out; ctx.notes.length = m.notes; ctx.missed.length = m.missed; ctx.got = m.got; ctx.cost = m.cost;
  };
  for (const de of ends) for (const dd of [2.8, 2.6, 2.4, 2.2]) {
    if (long - dd < 1.9) continue;
    const m = snap();
    const dz = edgeBox(ctx, de, 0, edgeLen(b, de), 0, dd);
    const lz: BBox = de === 'n' ? { ...b, minY: dz.maxY } : de === 's' ? { ...b, maxY: dz.minY } : de === 'w' ? { ...b, minX: dz.maxX } : { ...b, maxX: dz.minX };
    ctx.placed.push(dz);
    ctx.zone = lz;
    livingZone(ctx, area);
    ctx.zone = undefined;
    ctx.placed.splice(ctx.placed.indexOf(dz), 1);
    // the sofa area must have come out whole: sofa and coffee table
    const ok = ctx.out.slice(m.out).some((x) => x.kind.startsWith('sofa')) && dining(ctx, { x: (dz.minX + dz.maxX) / 2, y: (dz.minY + dz.maxY) / 2 }, dz);
    if (ok) {
      ctx.notes.push(`Dining at the ${WALL_NAME[de]} end${sum(ctx.windows[de]) ? ', by the windows' : ''}; the sofa area has the other end.`);
      return true;
    }
    undo(m);
  }
  // no clean split: the sofa area first, the table where it still fits
  livingZone(ctx, area);
  return dining(ctx, null);
}

/** Open-plan kitchen + living ("alrum"): kitchen first, then the sofa area, then dining between them. */
function openPlan(ctx: Ctx, area: number) {
  const mark = { placed: ctx.placed.length, out: ctx.out.length, notes: ctx.notes.length };
  let ke = kitchenZone(ctx, area);
  // dining goes next to the kitchen before the sofa claims the room
  const near = () => {
    const kitchenItems = ctx.out.slice(mark.out);
    return kitchenItems.find((x) => x.kind === 'island') ?? kitchenItems[0]
      ?? ctx.fixed.find((x) => x.kind === 'island') ?? ctx.fixed.find((x) => x.kind === 'kitchen-run') ?? ctx.fixed.find((x) => isBase(x.kind)) ?? null;
  };
  if (want(ctx, 'dining', true)) {
    let ok = dining(ctx, near());
    // a dining table matters more than an island nobody asked for: drop the island and try again
    const island = !ok && ctx.wish.island === undefined && ctx.out.slice(mark.out).some((x) => x.kind === 'island');
    // the island is where you eat, or (the alternative, or when a table was asked for) it makes way for one
    const drawnIsland = !ok && ctx.have.has('island');
    if ((island || drawnIsland) && !ctx.wish.dining && (drawnIsland || !rankOf(ctx, 3))) {
      ctx.notes.push('No room for a separate dining table: the island with its stools is where you eat.');
      ok = true;
    } else if (island) {
      ctx.placed.length = mark.placed; ctx.out.length = mark.out; ctx.notes.length = mark.notes;
      ctx.wish = { ...ctx.wish, island: false };
      ke = kitchenZone(ctx, area);
      delete ctx.wish.island;
      ok = dining(ctx, near());
      if (ok) ctx.notes.push('No island: the floor is better used for a dining table.');
    }
    if (ok) { if (ctx.out.some((x) => x.kind.startsWith('dining'))) ctx.got.add('dining'); }
    else gotOrMissed(ctx, 'dining', ok, 'Dining table: not enough free floor with room for the chairs.', true);
  }
  livingZone(ctx, area, ke ?? undefined);
}

// ---------------------------------------------------------------- bedrooms

/** Headboard wall: solid, not the door wall, long enough for the bed and nightstands. */
function bedEdges(ctx: Ctx, need: number, depth: number): Edge[] {
  const score = (e: Edge) => {
    const L = edgeLen(ctx.b, e);
    if (L < need || depthFrom(ctx.b, e) < depth) return -99;
    return Math.min(L, 4) - sum(ctx.doors[e]) * 3 - sum(ctx.windows[e]) * 0.8
      // seeing the door from the bed (door on a side wall, not behind the head) feels safest
      + (sum(ctx.doors[opposite[e]]) > 0 ? 0.2 : 0);
  };
  return EDGES.filter((e) => score(e) > -99).sort((a, c) => score(c) - score(a));
}

function bedroom(ctx: Ctx, area: number) {
  const { b, s, lvl } = ctx;
  const W = b.maxX - b.minX, H = b.maxY - b.minY, minDim = Math.min(W, H);
  const double = minDim >= 2.6 && area >= 8;
  const kind = double ? 'bed-double' : 'bed-single';
  const def = DEF[kind];
  // a variant tries the next size down (180 → 160 → 140 cm) to make room for what was asked for
  const bw0 = double ? (minDim >= 3.2 && area >= 12 ? 1.8 : 1.6) : def.w;
  const bw = double && rankOf(ctx, 3) ? bw0 - 0.2 : bw0;
  // Layouts to try: the bed centred on its wall, then pushed to one end so a wardrobe fits beside it.
  const edges = vary(ctx, 0, bedEdges(ctx, bw + (double ? 0.9 : 0.1), def.d + 0.6));
  let layouts: { e: Edge; pref: 'center' | 'start' | 'end' | number; exact?: boolean }[] = [];
  const builtIn = ctx.have.has('wardrobe');
  if (builtIn) { ctx.notes.push('Built-in wardrobe kept as drawn on the plan.'); if (ctx.wish.wardrobe) ctx.got.add('wardrobe'); }
  const needRobe = want(ctx, 'wardrobe', true) && !builtIn;
  for (const e of double ? edges : edges.slice(0, 2)) {
    const L = edgeLen(b, e);
    if (double) {
      if (edges.indexOf(e) < 2) layouts.push({ e, pref: 'center' }, { e, pref: L - bw / 2 - 0.5 }, { e, pref: bw / 2 + 0.5 });
      // then every other spot along the wall, nearest the middle first: room for both nightstands
      // may be just past a wardrobe's door clearance (the walk-in beside the bed can share it)
      const spots: number[] = [];
      for (let a = bw / 2 + 0.42; a <= L - bw / 2 - 0.42 + 1e-6; a += 0.05) spots.push(a);
      spots.sort((p, q) => Math.abs(p - L / 2) - Math.abs(q - L / 2));
      for (const a of spots) layouts.push({ e, pref: a, exact: true });
    }
    else layouts.push({ e, pref: 'start' }, { e, pref: 'end' });
  }
  layouts = vary(ctx, 2, layouts);
  // a double bed first looks for a spot with a nightstand on both sides
  // then one with a real way in on each side (or the bed against a wall), then anything
  for (const pass of double ? [2, 1, 0] : [1, 0]) for (let i = 0; i < layouts.length && !ctx.bed; i++) {
    const both = pass === 2;
    const { e: be, pref, exact } = layouts[i];
    const mark = { placed: ctx.placed.length, out: ctx.out.length };
    const bed = tryPlace(ctx, kind, be, pref, { w: bw, d: def.d, maxShift: exact ? 0 : undefined });
    if (!bed) continue;
    const along = alongOf(ctx, be, bed);
    // a 45 cm nightstand, or a slim 40 cm one where that is what fits
    const stand = (dir: number) => tryPlace(ctx, 'nightstand', be, along + dir * (bw / 2 + 0.25), { maxShift: 0.1 })
      ?? tryPlace(ctx, 'nightstand', be, along + dir * (bw / 2 + 0.2), { w: 0.4, maxShift: 0.02 });
    const ns1 = stand(-1);
    const ns2 = double ? stand(1) : ns1;
    const gap = Math.min(along - bw / 2, edgeLen(b, be) - along - bw / 2);
    if ((both && (!ns1 || !ns2)) || (pass === 1 && gap > 0.05 && gap < 0.42)) { ctx.placed.length = mark.placed; ctx.out.length = mark.out; continue; }
    // 60 cm to get in on each side (in front of the nightstands), 60–70 cm at the foot
    const foot = depthFrom(b, be) - def.d >= 1.3 ? 0.7 : 0.6;
    reserve(ctx, edgeBox(ctx, be, along - bw / 2 - 0.6, along - bw / 2, 0.62, def.d));
    reserve(ctx, edgeBox(ctx, be, along + bw / 2, along + bw / 2 + 0.6, 0.62, def.d));
    reserve(ctx, edgeBox(ctx, be, along - bw / 2 - 0.6, along + bw / 2 + 0.6, def.d, def.d + foot));
    // full-height wardrobe on a solid wall with 90 cm in front for the doors
    let robe: Furniture | null = null;
    if (needRobe) for (const e of [be, ...rankEdges(ctx, true).filter((x) => x !== be)]) {
      const L = edgeLen(b, e);
      const w = clamp(Math.floor((L * 0.5) / 0.5) * 0.5, 1.0, lvl >= 1 ? 2.5 : 2.0);
      robe = tryPlace(ctx, 'wardrobe', e, 'start', { tall: true, w, clearance: 0.9 }) ?? tryPlace(ctx, 'wardrobe', e, 'end', { tall: true, w: 1.0, clearance: 0.8 })
        ?? tryPlace(ctx, 'wardrobe', e, 'start', { tall: true, w: 1.0, clearance: 0.7 });
      if (robe) break;
    }
    if (needRobe && !robe && (pass > 0 || i < layouts.length - 1)) {
      // undo and try the next layout
      ctx.placed.length = mark.placed; ctx.out.length = mark.out;
      continue;
    }
    // rug under the lower two thirds, 50 cm out at the sides
    if (s.rugsEverywhere || lvl >= 2 || (lvl >= 1 && double)) {
      const rd = Math.min(def.d * 0.66 + 0.6, depthFrom(b, be) - def.d * 0.34 - 0.15);
      const r = edgeBox(ctx, be, along - bw / 2 - 0.5, along + bw / 2 + 0.5, def.d * 0.34, def.d * 0.34 + rd);
      rug(ctx, (r.minX + r.maxX) / 2, (r.minY + r.maxY) / 2, bw + 1.0, rd, ROT[be]);
    }
    ctx.bed = { e: be, it: bed };
    const doorInView = EDGES.some((e) => e !== be && ctx.doors[e].length);
    if (bw < bw0) ctx.cost += 4;
    if (bw < bw0) ctx.notes.push(`A ${Math.round(bw * 100)} cm bed instead of ${Math.round(bw0 * 100)} cm leaves room for everything.`);
    const s1 = along - bw / 2, s2 = edgeLen(b, be) - along - bw / 2, side = Math.min(s1, s2);
    const sides = side >= 0.58 ? '60 cm free on each side'
      : side < 0.1 ? `one side against the wall, ${Math.round(Math.min(0.6, Math.max(s1, s2)) * 100)} cm free on the other`
      : `a nightstand and ${Math.round(side * 100)} cm to get in on each side`;
    ctx.notes.push(`Bed against the ${WALL_NAME[be]} wall${doorInView ? ' with the door in view' : ''}, ${sides}${robe ? `, wardrobe on the ${WALL_NAME[edgeOf(ctx, robe)]} wall with 90 cm to open it` : ''}.`);
    if (needRobe && ctx.wish.wardrobe) gotOrMissed(ctx, 'wardrobe', !!robe, 'Wardrobe: no solid wall left with 70–90 cm in front for the doors.');
    break;
  }
  if (!ctx.bed) tightBed(ctx, kind, bw);
  if (want(ctx, 'desk', !double && minDim >= 2.0)) {
    gotOrMissed(ctx, 'desk', placeDesk(ctx, [[1.2, 0.6], [1.0, 0.5]]), 'Desk: no free wall of 1 m with 75 cm for the chair – try another layout or a smaller bed.');
  }
  if (want(ctx, 'dresser', double && area > 11 && lvl >= 1)) {
    let ok = false;
    for (const e of rankEdges(ctx)) if ((ok = !!tryPlace(ctx, 'dresser', e, 'end', { clearance: 0.8 }))) break;
    gotOrMissed(ctx, 'dresser', ok, 'Dresser: no free wall with 80 cm for the drawers.');
  }
  if (want(ctx, 'tv', false)) {
    // on the wall the bed faces, centred on it
    const bd = ctx.bed;
    const tv = bd ? tryPlace(ctx, 'tv-unit', opposite[bd.e], alongOf(ctx, bd.e, bd.it), { w: 1.2, d: 0.4, clearance: 0.3 }) : null;
    gotOrMissed(ctx, 'tv', !!tv, 'TV: the wall facing the bed is taken or has no wall.');
    if (tv) ctx.notes.push('TV on the wall facing the bed.');
  }
  if (want(ctx, 'bookshelf', false)) {
    let ok = false;
    for (const e of rankEdges(ctx, true)) if ((ok = !!tryPlace(ctx, 'bookshelf', e, 'end', { tall: true, w: 0.8, clearance: 0.7 }))) break;
    gotOrMissed(ctx, 'bookshelf', ok, 'Bookshelf: no free wall away from the windows.');
  }
  // reading corner: an armchair with its back to a wall and a floor lamp tucked into the corner
  if (want(ctx, 'reading', area >= 13 && (lvl >= 2 || (lvl >= 1 && s.armchairs >= 2)))) gotOrMissed(ctx, 'reading', readingCorner(ctx), 'Reading chair: no free corner left.');
  plants(ctx, lvl >= 1 ? Math.min(2, Math.max(1, s.plants - 1) + (lvl - 1)) : 0);
}

/**
 * A small bedroom without room for a walkway round the bed: the bed goes into a corner with one
 * long side against the wall (as most small Danish bedrooms are furnished), a nightstand on the
 * open side and as much floor as is left at the foot.
 */
function tightBed(ctx: Ctx, kind: string, bw: number) {
  const { b } = ctx;
  const area = polyArea(ctx.poly);
  const W = b.maxX - b.minX, H = b.maxY - b.minY;
  // a 140 cm double still goes into a corner of a 6.5 m² room; else 120, then a single
  const sizes: [string, number][] = kind === 'bed-double' || (area >= 6.5 && Math.max(W, H) >= 2.6)
    ? [['bed-double', Math.min(bw, 1.6)], ['bed-double', 1.4], ['bed-double', 1.2], ['bed-single', 0.9]]
    : [['bed-single', bw]];
  const seen = new Set<string>();
  for (const [k, w] of sizes) {
    if (seen.has(k + w)) continue;
    seen.add(k + w);
    const def = DEF[k];
    for (const e of bedEdges(ctx, w + 0.05, def.d + 0.05)) {
      for (const pref of ['start', 'end'] as const) {
        const bed = tryPlace(ctx, k, e, pref, { w, d: def.d });
        if (!bed) continue;
        const along = alongOf(ctx, e, bed);
        const open = pref === 'start' ? 1 : -1;
        tryPlace(ctx, 'nightstand', e, along + open * (w / 2 + 0.25), { maxShift: 0.1 });
        // 50 cm to get in on the open side
        reserve(ctx, open > 0 ? edgeBox(ctx, e, along + w / 2, along + w / 2 + 0.5, 0.42, def.d) : edgeBox(ctx, e, along - w / 2 - 0.5, along - w / 2, 0.42, def.d));
        const footRoom = depthFrom(b, e) - def.d;
        reserve(ctx, edgeBox(ctx, e, along - w / 2, along + w / 2, def.d, def.d + Math.max(0, Math.min(0.6, footRoom))));
        ctx.bed = { e, it: bed };
        ctx.cost += 2;
        ctx.notes.push(`Small room: a ${Math.round(w * 100)} cm bed in the corner against the ${WALL_NAME[e]} wall, ${Math.max(0, Math.round(footRoom * 100))} cm free at the foot.`);
        return;
      }
    }
  }
  ctx.missed.push('Bed: the room is too small for a bed with a way to get in.');
}

function placeDesk(ctx: Ctx, sizes: [number, number][]): boolean {
  const r = bestPlace(ctx, 'desk', sizes, { clearance: 0.75 }, (sp) => deskScore(ctx, sp), rankOf(ctx, 1));
  if (r) ctx.notes.push(`Desk on the ${WALL_NAME[r.spot.e]} wall: ${deskWhy(ctx, r.spot)}.`);
  return !!r;
}

function readingCorner(ctx: Ctx): boolean {
  const { b } = ctx;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const wx = sx < 0 ? b.minX : b.maxX, wy = sy < 0 ? b.minY : b.maxY;
    const back: Edge = sy < 0 ? 'n' : 's';
    const chair = free(ctx, 'armchair', wx - sx * (0.44 + 0.4), wy - sy * 0.42, ROT[back], 0.8, 0.8);
    if (chair) {
      free(ctx, 'floor-lamp', wx - sx * 0.22, wy - sy * 0.22, 0, 0.4, 0.4);
      reserve(ctx, footprint(chair.x, chair.y - sy * 0.7, 0.8, 0.6, 0));
      ctx.notes.push('Reading chair in a corner with a floor lamp beside it.');
      return true;
    }
  }
  return false;
}


// ---------------------------------------------------------------- rooms

/** Weight of each piece when ranking layouts: the room's main pieces count most. */
const WEIGHT: Record<string, number> = {
  sofa: 10, 'sofa-bed': 10, 'sofa-corner': 10, 'sofa-chaise-left': 10, 'sofa-chaise-right': 10, 'bed-double': 10, 'bed-single': 10, 'kitchen-run': 10, 'dining-table': 8, 'dining-round': 8, 'dining-wall': 8,
  desk: 5, wardrobe: 5, 'tv-unit': 4, fridge: 5, island: 4, toilet: 6, shower: 5, bathtub: 5, vanity: 4,
  armchair: 2, dresser: 2, bookshelf: 2, sideboard: 2, nightstand: 3, 'coffee-table': 3, 'coffee-round': 3,
  rug: 0.5, 'rug-round': 0.5, plant: 0.3, pendant: 0.3, 'floor-lamp': 0.5,
};

/**
 * Candidate layouts for a room, best first: the designer's first choices, then variants that put
 * the main piece on another wall or the next-best spot. Wishes that fit count a lot, misses cost.
 */
export function proposeLayouts(room: Room, f: Floor, opts: FurnishOptions = {}): Layout[] {
  const out: Layout[] = [];
  const seen = new Set<string>();
  for (let v = 0; v < 16; v++) {
    const ctx = buildCtx(room, f, opts, v);
    layoutRoom(ctx, room);
    const sig = ctx.out.filter((i) => (WEIGHT[i.kind] ?? 1) >= 1).map((i) => `${i.kind}@${i.x.toFixed(1)},${i.y.toFixed(1)}`).sort().join('|');
    if (seen.has(sig)) continue;
    seen.add(sig);
    const score = ctx.out.reduce((t, i) => t + (WEIGHT[i.kind] ?? 1), 0) + ctx.got.size * 6 - ctx.missed.length * 6 - ctx.cost - v * 0.01;
    out.push({ items: ctx.out, notes: ctx.notes, missed: ctx.missed, score });
  }
  return out.sort((a, c) => c.score - a.score);
}

export function furnishRoom(room: Room, f: Floor, opts: FurnishOptions = {}): Furniture[] {
  return proposeLayouts(room, f, opts)[0]?.items ?? [];
}

function layoutRoom(ctx: Ctx, room: Room) {
  layoutByType(ctx, room);
  if (ctx.wish.bikes && room.type !== 'garage') gotOrMissed(ctx, 'bikes', placeBikes(ctx, room.type), 'Bikes: no free stretch of wall for them.');
}

function layoutByType(ctx: Ctx, room: Room) {
  const { b, s, lvl } = ctx;
  const W = b.maxX - b.minX, H = b.maxY - b.minY;
  const minDim = Math.min(W, H);
  const area = polyArea(room.poly);
  const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
  const longIsX = W >= H;

  if ((room.type === 'living' || room.type === 'kitchen' || room.type === 'dining') && isOpenPlanKitchen(room.name) && area >= 12) {
    openPlan(ctx, area);
    return;
  }

  switch (room.type) {
    case 'bedroom':
      bedroom(ctx, area);
      break;
    case 'living':
      // a big living room ("stue") also holds the dining table
      if (want(ctx, 'dining', area >= 30)) gotOrMissed(ctx, 'dining', livingAndDining(ctx, area), 'Dining table: not enough free floor with room for the chairs.', true);
      else livingZone(ctx, area);
      break;
    case 'kitchen': {
      kitchenZone(ctx, area);
      if (want(ctx, 'dining', false)) {
        const run = ctx.out.find((x) => x.kind === 'island') ?? ctx.out.find((x) => x.kind === 'kitchen-run')
          ?? ctx.fixed.find((x) => x.kind === 'island') ?? ctx.fixed.find((x) => x.kind === 'kitchen-run') ?? ctx.fixed.find((x) => isBase(x.kind));
        gotOrMissed(ctx, 'dining', dining(ctx, run ?? null), 'Dining table: not enough free floor next to the kitchen.');
      }
      break;
    }
    case 'dining': {
      dining(ctx, null);
      if (s.sideboard || lvl >= 2) for (const e of rankEdges(ctx)) if (tryPlace(ctx, 'sideboard', e, 'center', { clearance: 0.3 })) break;
      plants(ctx, lvl >= 1 ? 1 + (lvl - 1) : 0);
      break;
    }
    case 'bath': {
      const big = Math.max(W, H) >= 2.4 && minDim >= 1.7;
      const edges = vary(ctx, 0, rankEdges(ctx));
      const has = (k: string) => ctx.have.has(k);
      if (['toilet', 'shower', 'bathtub', 'vanity'].some(has)) ctx.notes.push('Bathroom fittings kept as drawn on the plan.');
      let tub = has('bathtub') || has('shower');
      if (has('bathtub')) ctx.got.add('bathtub');
      else if (has('shower')) { if (ctx.wish.bathtub) ctx.missed.push('Bathtub: the plan has a shower here.'); }
      else if (want(ctx, 'bathtub', big)) {
        for (const e of edges) if ((tub = !!tryPlace(ctx, 'bathtub', e, 'end', { w: Math.min(1.7, edgeLen(b, e)), clearance: 0.6 }))) break;
        gotOrMissed(ctx, 'bathtub', tub, 'Bathtub: needs a wall of about 1.7 m with 60 cm in front.');
      }
      if (!tub) {
        let ok = false;
        for (const sz of [0.9, 0.8]) {
          for (const e of edges) if ((ok = !!tryPlace(ctx, 'shower', e, 'end', { w: Math.min(sz, minDim), d: Math.min(sz, minDim) }))) break;
          if (ok) break;
        }
        // Small baths often draw the shower as just a floor drain beside the fittings
        if (!ok) {
          if (has('toilet') || has('vanity')) ctx.notes.push('No shower drawn; the open floor by the drain is the shower area.');
          else ctx.missed.push('Shower: no corner of 80 × 80 cm clear of the door.');
        }
      }
      // 60 cm in front of the toilet and the basin
      if (!has('toilet')) for (const e of edges) if (tryPlace(ctx, 'toilet', e, 'start', { clearance: 0.6 })) break;
      if (!has('vanity')) for (const e of edges) if (tryPlace(ctx, 'vanity', e, 'center', { w: area > 6 && lvl >= 1 ? 1.0 : 0.6, clearance: 0.6 }) || tryPlace(ctx, 'vanity', e, 'center', { clearance: 0.5 })) break;
      if (area > 6 && !has('washer')) for (const e of edges) if (tryPlace(ctx, 'washer', e, 'end', { clearance: 0.6 })) break;
      if (lvl >= 2 && area > 5) plants(ctx, 1);
      break;
    }
    case 'toilet': {
      const edges = rankEdges(ctx);
      if (!ctx.have.has('toilet')) for (const e of edges) if (tryPlace(ctx, 'toilet', e, 'center', { clearance: 0.5 })) break;
      if (!ctx.have.has('vanity')) for (const e of edges) if (tryPlace(ctx, 'vanity', e, 'center', { w: 0.5, d: 0.35 })) break;
      break;
    }
    case 'utility': {
      const edges = rankEdges(ctx);
      if (ctx.have.has('washer') || ctx.have.has('utility-counter')) ctx.notes.push('Utility fittings kept as drawn on the plan.');
      if (!ctx.have.has('washer')) for (const e of edges) if (tryPlace(ctx, 'washer', e, 'start', { clearance: 0.8 })) {
        tryPlace(ctx, 'dryer', e, 'start');
        if (edgeLen(b, e) > 2.2 && !ctx.have.has('utility-counter')) tryPlace(ctx, 'utility-counter', e, 'end', { w: Math.min(1.6, edgeLen(b, e) - 1.4) });
        break;
      }
      if (lvl >= 1 && area > 5) for (const e of rankEdges(ctx, true)) if (tryPlace(ctx, 'drying-rack', e, 'center')) break;
      break;
    }
    case 'office': {
      if (want(ctx, 'desk', true)) gotOrMissed(ctx, 'desk', placeDesk(ctx, area > 9 ? [[1.6, 0.75], [1.4, 0.7], [1.2, 0.6]] : [[1.4, 0.7], [1.2, 0.6], [1.0, 0.55]]), 'Desk: no free wall of 1 m with 75 cm for the chair.');
      if (want(ctx, 'sofabed', false)) {
        let ok = false;
        for (const e of vary(ctx, 2, rankEdges(ctx, false))) if ((ok = !!tryPlace(ctx, 'sofa-bed', e, 'center', { w: 2.0, d: 0.95, clearance: 1.0 }))) break;
        gotOrMissed(ctx, 'sofabed', ok, 'Guest bed: a sofa bed needs a 2 m wall with 1 m in front to unfold.');
        if (ok) ctx.notes.push('Sofa bed with 1 m in front to unfold it for guests.');
      }
      if (want(ctx, 'bookshelf', true)) {
        let ok = false;
        for (const e of rankEdges(ctx, true)) if ((ok = !!tryPlace(ctx, 'bookshelf', e, 'start', { tall: true, w: area > 10 && lvl >= 1 ? 1.6 : 1.0, clearance: 0.8 }))) break;
        gotOrMissed(ctx, 'bookshelf', ok, 'Bookshelf: no free wall away from the windows.');
      }
      if (want(ctx, 'reading', area >= 9 && lvl >= 1)) {
        let ok = false;
        for (const e of rankEdges(ctx, false)) {
          const chair = tryPlace(ctx, 'armchair', e, 'end', { clearance: 0.6 });
          if (chair) { ok = true; if (s.floorLamp || lvl >= 2 || ctx.wish.reading) lampBeside(ctx, chair, e); break; }
        }
        gotOrMissed(ctx, 'reading', ok, 'Reading chair: no free wall left.');
      }
      if (s.rugsEverywhere && lvl >= 1 && area >= 9) rug(ctx, cx, cy, Math.min(2.4, W - 1), Math.min(1.7, H - 1), longIsX ? 0 : 90);
      plants(ctx, lvl >= 1 ? 1 : 0);
      break;
    }
    case 'entry':
    case 'hall': {
      if (room.type === 'entry') {
        if (ctx.have.has('wardrobe')) ctx.notes.push('Built-in wardrobe kept as drawn on the plan.');
        else if (want(ctx, 'wardrobe', true)) {
          let ok = false;
          for (const e of vary(ctx, 0, rankEdges(ctx, true))) if ((ok = !!tryPlace(ctx, minDim > 1.6 ? 'wardrobe' : 'dresser', e, 'start', { w: 1.0, d: minDim > 1.6 ? 0.6 : 0.4, tall: true, clearance: 0.8 }))) break;
          gotOrMissed(ctx, 'wardrobe', ok, 'Wardrobe: no solid wall with 80 cm in front.');
        }
        // Danish entrance: coat hooks above a shoe rack, a bench to sit on in the larger ones
        for (const e of rankEdges(ctx, true)) {
          const shoes = tryPlace(ctx, 'shoe-rack', e, 'end', { clearance: 0.8 });
          if (shoes) {
            const hooks = layer(ctx, 'coat-hooks', shoes.x, shoes.y, 0.9, 0.25, shoes.rot);
            const back = (0.3 - 0.25) / 2;
            const a = (shoes.rot * Math.PI) / 180;
            hooks.x = +(shoes.x + Math.sin(a) * back).toFixed(3);
            hooks.y = +(shoes.y - Math.cos(a) * back).toFixed(3);
            break;
          }
        }
        if (lvl >= 2 && minDim >= 1.8) for (const e of rankEdges(ctx, false)) if (tryPlace(ctx, 'dining-bench', e, 'center', { w: 1.0, clearance: 0.8 })) break;
      } else if (minDim >= 1.4 && lvl >= 1) {
        // a slim console in a wide hall keeps the 90 cm passage
        for (const e of rankEdges(ctx, true)) if (tryPlace(ctx, 'sideboard', e, 'center', { w: 1.0, d: 0.35, clearance: 0.9 })) break;
      }
      plants(ctx, lvl >= 1 && area > 3 ? 1 : 0);
      if (lvl >= 1 && area >= 4) rug(ctx, cx, cy, Math.max(W, H) * 0.6, Math.min(W, H) * 0.55, longIsX ? 0 : 90);
      break;
    }
    case 'deck': {
      // a lounge set (table, two or three chairs) wherever it fits clear of the door
      const sets: [number, [number, number, number][]][] = [
        [0.75, [[0, -0.85, 0], [0, 0.85, 180], ...(lvl >= 1 ? [[-0.85, 0, -90] as [number, number, number]] : [])]],
        [0.75, [[0, -0.85, 0], [0, 0.85, 180]]],
        [0.75, [[-0.85, 0, -90], [0.85, 0, 90]]],
        [0.6, [[0, -0.65, 0], [0, 0.65, 180]]],
        [0.6, [[-0.65, 0, -90], [0.65, 0, 90]]],
      ];
      done: for (const [tw, chairs] of sets) {
        const cw = tw > 0.7 ? 0.75 : 0.5, ck = tw > 0.7 ? 'armchair' : 'chair';
        for (let dy = 0; dy <= Math.max(W, H) / 2; dy += 0.2) for (const [ox, oy] of [[0, dy], [0, -dy], [dy, 0], [-dy, 0]]) {
          const x = cx + ox, y = cy + oy;
          const all = [footprint(x, y, tw, tw, 0), ...chairs.map(([px, py]) => footprint(x + px, y + py, cw, cw, 0))];
          if (all.some((fp) => fp.minX < b.minX || fp.maxX > b.maxX || fp.minY < b.minY || fp.maxY > b.maxY || !inRoom(ctx, fp) || blocksDoorSwing(ctx, fp) || ctx.placed.some((q) => overlap(q, fp)))) continue;
          commit(ctx, 'coffee-round', x, y, tw, tw, 0);
          for (const [px, py, r] of chairs) commit(ctx, ck, x + px, y + py, cw, cw, r);
          break done;
        }
      }
      plants(ctx, lvl >= 1 ? Math.min(3, s.plants) : 1);
      break;
    }
    case 'garage': {
      // Shed / skur / bike room: bikes hung on a wall rail, gear on the wall, pump on the floor.
      if (minDim >= 2.4 && Math.max(W, H) >= 4.8) free(ctx, 'car', cx, cy, longIsX ? 90 : 0);
      else if (minDim >= 1.1 && area >= 2.5 && want(ctx, 'bikes', true)) {
        const ok = unplacedBikes(ctx).length ? placeBikes(ctx, 'garage') : placeBikeWall(ctx);
        if (ctx.wish.bikes) gotOrMissed(ctx, 'bikes', ok, 'Bikes: no free stretch of wall for them.');
      }
      break;
    }
    case 'storage': {
      if (area > 2) for (const e of rankEdges(ctx)) if (tryPlace(ctx, 'bookshelf', e, 'center', { w: Math.min(1.6, edgeLen(b, e) - 0.2) })) break;
      break;
    }
    case 'stairs': {
      const run = Math.min(Math.max(W, H) - 0.3, 3.4);
      if (run >= 2) free(ctx, 'stairs', cx, cy, longIsX ? 90 : 180, Math.min(1.0, minDim - 0.1), run);
      break;
    }
    default:
      break;
  }
}

/** The user's own bikes ("My bikes") not yet placed anywhere on this floor. */
function unplacedBikes(ctx: Ctx) {
  const here = new Set(ctx.f.furniture.map((fu) => fu.bikeId).filter(Boolean));
  return myBikes().filter((m) => !here.has(m.id));
}

/**
 * Bikes asked for in a room: the user's own bikes when they have any, else a city bike and a road
 * bike. In a living space they hang flat on the wall like a picture; in a hall they stand along the
 * wall out of the way; in a bike room or utility they hang from the front wheel, which takes least wall.
 */
function placeBikes(ctx: Ctx, type: RoomType): boolean {
  const own = unplacedBikes(ctx);
  if (!own.length && myBikes().length) {
    ctx.notes.push('Your bikes are already placed elsewhere on this floor.');
    return true;
  }
  const list: { kind: string; bikeId?: string; name: string }[] = own.length
    ? own.map((m) => ({ kind: m.base, bikeId: m.id, name: m.name || m.model }))
    : [{ kind: 'bike-city', name: 'a city bike' }, { kind: 'bike-road', name: 'a road bike' }];
  const mounts: BikeMount[] = type === 'living' || type === 'bedroom' || type === 'office' ? ['wall-horizontal', 'wall-vertical', 'floor']
    : type === 'entry' || type === 'hall' || type === 'other' ? ['floor', 'wall-horizontal', 'wall-vertical']
    : ['wall-vertical', 'floor', 'wall-horizontal'];
  const done: string[] = [];
  let vertical = 0;
  for (const bk of list) {
    let it: Furniture | null = null, mount: BikeMount = 'floor';
    for (const m of mounts) {
      const fp = bikeFootprint(bk.kind, m, bk.bikeId);
      // vertical bikes side by side: 45 cm apart with handlebars at staggered heights
      const w = m === 'wall-vertical' ? Math.max(0.44, Math.min(fp.w, 0.5)) : fp.w;
      for (const e of rankEdges(ctx, true)) {
        // hung flat it sits above the furniture line, so only the wall must be clear; on the floor
        // or hung by the wheel it needs a way past
        it = tryPlace(ctx, bk.kind, e, 'center', { w, d: fp.d, tall: m !== 'floor', clearance: m === 'wall-horizontal' ? 0.3 : 0.6 });
        if (it) { it.w = fp.w; mount = m; break; }
      }
      if (it) break;
    }
    if (!it) continue;
    it.mount = mount;
    it.z = mount === 'wall-vertical' ? (vertical++ % 2 ? 0.35 : 0.1) : defaultBikeZ(mount);
    if (bk.bikeId) it.bikeId = bk.bikeId;
    done.push(`${bk.name} ${mount === 'wall-horizontal' ? 'flat on the wall' : mount === 'wall-vertical' ? 'hung by the front wheel' : 'along the wall'}`);
  }
  if (done.length) ctx.notes.push(`Bikes: ${done.join(', ')}.`);
  if (done.length && done.length < list.length) ctx.missed.push(`Bikes: room for ${done.length} of ${list.length}.`);
  return done.length > 0;
}

/** Up to four bikes hung vertically along the best wall, with a hook rail and gear. */
function placeBikeWall(ctx: Ctx): boolean {
  const kinds = ['bike-city', 'bike-ebike', 'bike-road', 'bike-kids'];
  for (const e of rankEdges(ctx, false)) {
    const L = edgeLen(ctx.b, e);
    const n = Math.min(kinds.length, Math.floor((L - 0.2) / 0.45));
    if (n < 1) continue;
    const placed: Furniture[] = [];
    for (let i = 0; i < n; i++) {
      // staggered spacing of 45 cm: handlebars pass each other at different heights
      const fp = bikeFootprint(kinds[i], 'wall-vertical');
      const it = tryPlace(ctx, kinds[i], e, 0.35 + i * 0.45, { w: 0.44, d: fp.d });
      if (!it) break;
      it.w = fp.w;
      it.mount = 'wall-vertical';
      it.z = i % 2 ? 0.35 : 0.1;
      placed.push(it);
    }
    if (!placed.length) continue;
    for (const e2 of perp(e)) if (tryPlace(ctx, 'helmet-rail', e2, 'center')) break;
    for (const e2 of perp(e)) if (tryPlace(ctx, 'floor-pump', e2, 'start')) break;
    return true;
  }
  return false;
}

/** Kinds the furnisher never removes or restyles: the building's own parts and the user's bikes. */
export const KEEP_KINDS = new Set([...STRUCTURE.map((s) => s.kind), 'radiator', ...UNITS.map((u) => u.kind)]);
export const keepOnRefurnish = (fu: Furniture) => !!fu.fixed || KEEP_KINDS.has(fu.kind) || fu.kind.startsWith('bike-') && !!fu.bikeId;

/** Furnish the given rooms of a floor. */
export function furnishFloor(f: Floor, rooms: Room[] = f.rooms, opts: FurnishOptions = {}) {
  const out: Furniture[] = [];
  for (const r of rooms) out.push(...furnishRoom(r, f, opts));
  return out;
}

/** Rooms the furnisher has a plan for. */
export const furnishable = (r: Room) => r.type !== 'other';

// ---------------------------------------------------------------- outside layouts (Claude chat)

/** What a room looks like to someone furnishing it: its frame, doors and windows per wall. */
export interface RoomFrame {
  /** Room bounds (world metres); room-local coordinates start at (minX, minY). */
  b: BBox;
  /** Per wall (n/e/s/w): doors and windows as [from, to] metres along it (west→east, north→south). */
  doors: Record<Edge, [number, number][]>;
  windows: Record<Edge, [number, number][]>;
  /** Stretches of each edge that are wall (open-plan sides have none); null when unknown. */
  walls: Record<Edge, [number, number][]> | null;
  /** Pieces in the room that stay put (fixtures, radiators, stairs, the user's bikes). */
  fixed: Furniture[];
}

export function roomFrame(room: Room, f: Floor): RoomFrame {
  const ctx = buildCtx(room, f, {});
  // the door intervals carry 15 cm of clearance each side: hand out the real leaf
  const doors = Object.fromEntries(EDGES.map((e) => [e, ctx.doors[e].map(([a, c]) => [a + 0.15, c - 0.15] as [number, number])])) as RoomFrame['doors'];
  return { b: ctx.b, doors, windows: ctx.windows, walls: ctx.walls, fixed: ctx.fixed };
}

/** Pieces that hang on a wall or from the ceiling, or lie flat: they don't take floor from others. */
const offFloor = (fu: Furniture) => {
  const d = DEF[fu.kind];
  return !!d?.wall || !!d?.ceiling || !!d?.onTop || fu.kind === 'rug' || fu.kind === 'rug-round' || fu.kind === 'floor-area' || fu.mount === 'wall-horizontal' || fu.mount === 'ceiling';
};

/**
 * Checks a layout made outside the designer (a Claude chat) the way the designer checks its own:
 * inside the room, clear of door swings, not on top of each other or of the fixtures, tall pieces
 * clear of windows, room for the chairs of a table. One message per problem, naming the piece.
 */
export function checkLayout(room: Room, f: Floor, items: Furniture[], label: (fu: Furniture) => string): string[] {
  const ctx = buildCtx(room, f, {});
  const out: string[] = [];
  const fpOf = (fu: Furniture) => footprint(fu.x, fu.y, fu.w, fu.d, fu.rot);
  const tol = 0.04;
  const floorFixed = ctx.fixed.filter((x) => !offFloor(x));
  items.forEach((fu, i) => {
    const fp = fpOf(fu), name = label(fu), { b } = ctx;
    const over = [['west', b.minX - fp.minX], ['east', fp.maxX - b.maxX], ['north', b.minY - fp.minY], ['south', fp.maxY - b.maxY]] as const;
    const worst = over.reduce((p, q) => (q[1] > p[1] ? q : p));
    if (worst[1] > tol) { out.push(`${name} goes ${Math.round(worst[1] * 100)} cm through the ${worst[0]} wall.`); return; }
    if (!inRoom(ctx, fp)) { out.push(`${name} is outside the room's outline (it is not a rectangle).`); return; }
    if (fu.kind === 'pendant') return;
    if (!DEF[fu.kind]?.wall && !DEF[fu.kind]?.ceiling && fu.kind !== 'rug' && fu.kind !== 'rug-round' && blocksDoorSwing(ctx, fp)) out.push(`${name} is in the swing of a door.`);
    if (offFloor(fu)) return;
    for (const x of floorFixed) if (overlap(fp, fpOf(x))) out.push(`${name} overlaps the ${DEF[x.kind]?.label.toLowerCase() ?? x.kind} that stays in the room.`);
    for (let j = 0; j < i; j++) {
      const o = items[j];
      if (offFloor(o) || o.kind === 'pendant') continue;
      if (overlap(fp, fpOf(o))) out.push(`${name} overlaps ${label(o)}.`);
    }
    // tall pieces in front of a window
    const h = DEF[fu.kind]?.h ?? 0;
    if (h > 1.2) for (const e of EDGES) {
      const near = e === 'n' ? fp.minY - b.minY : e === 's' ? b.maxY - fp.maxY : e === 'w' ? fp.minX - b.minX : b.maxX - fp.maxX;
      if (near > 0.3) continue;
      const lo = e === 'n' || e === 's' ? fp.minX - b.minX : fp.minY - b.minY, hi = e === 'n' || e === 's' ? fp.maxX - b.minX : fp.maxY - b.minY;
      if (ctx.windows[e].some(([a, c]) => lo < c - 0.05 && hi > a + 0.05)) out.push(`${name} (${h.toFixed(1)} m tall) stands in front of a window on the ${WALL_NAME[e]} wall.`);
    }
    // a table's chairs stand out ~55 cm; they must not land on another piece
    if (fu.kind === 'dining-table' || fu.kind === 'dining-round') {
      const z = { minX: fp.minX - 0.5, maxX: fp.maxX + 0.5, minY: fp.minY - 0.5, maxY: fp.maxY + 0.5 };
      const hit = items.filter((o) => o !== fu && !offFloor(o) && o.kind !== 'pendant' && o.kind !== 'chair' && overlap(z, fpOf(o), 0.05));
      if (hit.length) out.push(`${name}: its chairs need ~50 cm all round but ${hit.map(label).join(', ')} ${hit.length > 1 ? 'are' : 'is'} in the way.`);
    }
  });
  return out;
}

/** Chimneys that come up through this floor: nothing can stand there. */
const flues = (f: Floor): Furniture[] => chimneysIn(store.project, store.project.floors.findIndex((x) => x.id === f.id)).map((c) => ({ id: `flue-${c.stove.id}`, kind: 'column', x: c.at.x, y: c.at.y, w: 0.3, d: 0.3, rot: 0 }));
