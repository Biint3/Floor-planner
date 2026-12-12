import { bikeFootprint } from './bikes';
import { isOpenPlanKitchen } from './danish';
import { DEF } from './furniture';
import { headroom, slopeZones, type SlopeZone } from './slopes';
import {
  bboxOf, lerp, pointInPoly, polyArea, uid, wallLen,
  type BBox, type Floor, type Furniture, type Room,
} from './model';

type Edge = 'n' | 'e' | 's' | 'w';
const ROT: Record<Edge, number> = { n: 0, e: 90, s: 180, w: -90 };

interface Ctx {
  b: BBox;
  /** Blocked intervals along each edge (doors need clearance, windows block tall items). */
  doors: Record<Edge, [number, number][]>;
  windows: Record<Edge, [number, number][]>;
  placed: BBox[];
  out: Furniture[];
  /** Room outline, for L-shaped and other non-rectangular rooms. */
  poly: Room['poly'];
  f: Floor;
  /** Sloped ceilings: tall pieces must not go where the ceiling is low. */
  zones: SlopeZone[];
}

/** Whether a footprint lies inside the room outline, not just its bounding box. */
function inRoom(ctx: Ctx, fp: BBox): boolean {
  if (ctx.poly.length <= 4) return true;
  const m = 0.05;
  const xs = [fp.minX + m, (fp.minX + fp.maxX) / 2, fp.maxX - m], ys = [fp.minY + m, (fp.minY + fp.maxY) / 2, fp.maxY - m];
  return xs.every((x) => ys.every((y) => pointInPoly({ x, y }, ctx.poly)));
}

function edgeLen(b: BBox, e: Edge) { return e === 'n' || e === 's' ? b.maxX - b.minX : b.maxY - b.minY; }

function footprint(x: number, y: number, w: number, d: number, rot: number): BBox {
  const r = ((rot % 180) + 180) % 180;
  const [fw, fd] = r === 90 ? [d, w] : [w, d];
  return { minX: x - fw / 2, minY: y - fd / 2, maxX: x + fw / 2, maxY: y + fd / 2 };
}

const overlap = (a: BBox, b: BBox, m = 0.02) =>
  a.minX < b.maxX - m && a.maxX > b.minX + m && a.minY < b.maxY - m && a.maxY > b.minY + m;

function buildCtx(room: Room, f: Floor): Ctx {
  const b0 = bboxOf(room.poly);
  const b = { minX: b0.minX + 0.03, minY: b0.minY + 0.03, maxX: b0.maxX - 0.03, maxY: b0.maxY - 0.03 };
  const doors: Ctx['doors'] = { n: [], e: [], s: [], w: [] };
  const windows: Ctx['windows'] = { n: [], e: [], s: [], w: [] };
  for (const o of f.openings) {
    const w = f.walls.find((x) => x.id === o.wallId);
    if (!w) continue;
    const c = lerp(w.a, w.b, o.t);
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
    if (o.kind === 'window') windows[edge].push([along - o.width / 2, along + o.width / 2]);
    else doors[edge].push([along - o.width / 2 - 0.15, along + o.width / 2 + 0.15]);
    void wallLen;
  }
  // Room cut by open-plan boundaries? Then the bbox edges may have no wall; that's fine.
  return { b, doors, windows, placed: [], out: [], poly: room.poly, f, zones: slopeZones(f) };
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

function tryPlace(ctx: Ctx, kind: string, e: Edge, pref: 'center' | 'start' | 'end' | number, opts: { w?: number; d?: number; tall?: boolean; offset?: number; clearance?: number } = {}): Furniture | null {
  const def = DEF[kind];
  const w = opts.w ?? def.w, d = opts.d ?? def.d;
  const L = edgeLen(ctx.b, e);
  if (w > L) return null;
  const startPref = typeof pref === 'number' ? pref : pref === 'center' ? L / 2 : pref === 'start' ? w / 2 : L - w / 2;
  const candidates: number[] = [];
  for (let s = 0; s <= L; s += 0.05) { candidates.push(startPref + s, startPref - s); }
  const clearance = opts.clearance ?? (d + 0.6);
  for (const along of candidates) {
    if (along - w / 2 < -1e-6 || along + w / 2 > L + 1e-6) continue;
    const lo = along - w / 2, hi = along + w / 2;
    if (ctx.doors[e].some(([a, b2]) => lo < b2 && hi > a)) continue;
    if (opts.tall && ctx.windows[e].some(([a, b2]) => lo < b2 && hi > a)) continue;
    const p = posOnEdge(ctx, e, along, d, opts.offset ?? 0);
    const rot = ROT[e];
    const fp = footprint(p.x, p.y, w, d, rot);
    if (ctx.placed.some((q) => overlap(q, fp)) || !inRoom(ctx, fp)) continue;
    if (ctx.zones.length && headroom(ctx.f, { id: '', kind, x: p.x, y: p.y, w, d, rot }, ctx.zones)) continue;
    // Keep door swings clear on perpendicular edges
    if (blocksDoorSwing(ctx, fp)) continue;
    void clearance;
    return commit(ctx, kind, p.x, p.y, w, d, rot);
  }
  return null;
}

function blocksDoorSwing(ctx: Ctx, fp: BBox): boolean {
  const { b } = ctx;
  for (const e of ['n', 's', 'w', 'e'] as Edge[]) {
    for (const [a, c] of ctx.doors[e]) {
      let zone: BBox;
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
  const item: Furniture = { id: uid('f'), kind, x: +x.toFixed(3), y: +y.toFixed(3), w, d, rot };
  ctx.out.push(item);
  ctx.placed.push(footprint(x, y, w, d, rot));
  return item;
}

function free(ctx: Ctx, kind: string, x: number, y: number, rot = 0, w?: number, d?: number, force = false): Furniture | null {
  const def = DEF[kind];
  const fw = w ?? def.w, fd = d ?? def.d;
  const fp = footprint(x, y, fw, fd, rot);
  const { b } = ctx;
  if (fp.minX < b.minX - 1e-3 || fp.maxX > b.maxX + 1e-3 || fp.minY < b.minY - 1e-3 || fp.maxY > b.maxY + 1e-3) return null;
  if (!inRoom(ctx, fp)) return null;
  if (!force && ctx.placed.some((q) => overlap(q, fp))) return null;
  return commit(ctx, kind, x, y, fw, fd, rot);
}

/** Edges sorted by usefulness: long, few doors, few windows. */
function rankEdges(ctx: Ctx, avoidWindows = false): Edge[] {
  const score = (e: Edge) => {
    const L = edgeLen(ctx.b, e);
    const blocked = ctx.doors[e].reduce((s, [a, c]) => s + (c - a), 0);
    const win = ctx.windows[e].reduce((s, [a, c]) => s + (c - a), 0);
    return L - blocked * 1.5 - (avoidWindows ? win * 1.2 : 0);
  };
  return (['n', 'e', 's', 'w'] as Edge[]).sort((a, c) => score(c) - score(a));
}

const opposite: Record<Edge, Edge> = { n: 's', s: 'n', e: 'w', w: 'e' };
const perp = (e: Edge): Edge[] => (e === 'n' || e === 's' ? ['w', 'e'] : ['n', 's']);

/** Sofa, rug, coffee table, TV, armchair, plant (and a bookshelf in big rooms). */
function livingZone(ctx: Ctx, W: number, H: number, area: number, skip?: Edge) {
  const { b } = ctx;
  const edges = rankEdges(ctx).filter((e) => e !== skip);
  let sofa: Furniture | null = null;
  for (const e of edges) {
    const sw = Math.min(2.6, edgeLen(b, e) - 0.6);
    if (sw < 1.6) continue;
    sofa = tryPlace(ctx, 'sofa', e, 'center', { w: sw });
    if (sofa) {
      const toward = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }[e];
      const depthAvail = (e === 'n' || e === 's' ? H : W) - 0.9;
      const off = Math.min(1.3, depthAvail / 2);
      const tx = sofa.x + toward[0] * off, ty = sofa.y + toward[1] * off;
      free(ctx, 'rug', tx, ty, ROT[e], Math.min(2.4, sofa.w + 0.2), 1.7, true);
      free(ctx, 'coffee-table', tx, ty, ROT[e], 1.1, 0.6);
      if (depthAvail > 2.6) tryPlace(ctx, 'tv-unit', opposite[e], sofa.x !== undefined ? (e === 'n' || e === 's' ? sofa.x - b.minX : sofa.y - b.minY) : 'center');
      for (const pe of perp(e)) {
        const a = free(ctx, 'armchair', pe === 'w' || pe === 'n' ? (pe === 'w' ? tx - 1.15 : tx) : (pe === 'e' ? tx + 1.15 : tx),
          pe === 'n' ? ty - 1.15 : pe === 's' ? ty + 1.15 : ty, ROT[pe]);
        if (a) break;
      }
      break;
    }
  }
  // plant in a corner
  free(ctx, 'plant', b.minX + 0.35, b.minY + 0.35) ?? free(ctx, 'plant', b.maxX - 0.35, b.maxY - 0.35);
  if (area > 20) for (const e of rankEdges(ctx, true)) if (tryPlace(ctx, 'bookshelf', e, 'end', { tall: true })) break;
}

/** Kitchen run along the best wall, fridge, and an island with stools when the room is deep enough. Returns the wall used. */
function kitchenZone(ctx: Ctx, W: number, H: number, area: number): Edge | null {
  const { b } = ctx;
  const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
  const edges = rankEdges(ctx, false);
  let run: Furniture | null = null;
  for (const e of edges) {
    const L = edgeLen(b, e);
    const rw = Math.min(4.2, L - 0.7);
    if (rw < 1.2) continue;
    run = tryPlace(ctx, 'kitchen-run', e, 'start', { w: rw });
    if (run) {
      const along = (e === 'n' || e === 's' ? run.x - b.minX : run.y - b.minY) + rw / 2 + 0.32;
      tryPlace(ctx, 'fridge', e, along, { tall: true, clearance: 0 }) ?? tryPlace(ctx, 'fridge', e, 'end', { tall: true });
      const depth = e === 'n' || e === 's' ? H : W;
      if (depth >= 3.4 && rw >= 2) {
        const toward = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }[e];
        const off = 0.31 + 1.1 + 0.45;
        const ix = run.x + toward[0] * off, iy = run.y + toward[1] * off;
        const iw = Math.min(2.2, rw - 0.4);
        if (free(ctx, 'island', ix, iy, ROT[e], iw, 0.9)) {
          const n = Math.max(2, Math.floor(iw / 0.6));
          for (let i = 0; i < n; i++) {
            const t = -iw / 2 + (iw / n) * (i + 0.5);
            const dir = e === 'n' || e === 's' ? [1, 0] : [0, 1];
            free(ctx, 'stool', ix + dir[0] * t + toward[0] * 0.75, iy + dir[1] * t + toward[1] * 0.75);
          }
        }
      }
      return e;
    }
  }
  if (!run && area > 6) free(ctx, 'dining-round', cx, cy, 0, 0.9, 0.9);
  return null;
}

/** Dining table (or a round one) in the free space nearest the kitchen. */
function diningNear(ctx: Ctx, near: { x: number; y: number }) {
  const { b } = ctx;
  const opts: [string, number, number][] = [['dining-table', 1.6, 0.9], ['dining-round', 1.0, 1.0]];
  for (const [kind, w, d] of opts) {
    let best: { x: number; y: number; rot: number; s: number } | null = null;
    for (const rot of [0, 90]) {
      // the table plus room for chairs and to walk around them
      const pad = footprint(0, 0, w + 1.3, d + 1.3, rot);
      const hw = (pad.maxX - pad.minX) / 2, hd = (pad.maxY - pad.minY) / 2;
      for (let x = b.minX + hw; x <= b.maxX - hw + 1e-6; x += 0.1) for (let y = b.minY + hd; y <= b.maxY - hd + 1e-6; y += 0.1) {
        const box = { minX: x - hw, maxX: x + hw, minY: y - hd, maxY: y + hd };
        if (ctx.placed.some((q) => overlap(q, box)) || blocksDoorSwing(ctx, box) || !inRoom(ctx, box)) continue;
        const sc = Math.hypot(x - near.x, y - near.y);
        if (!best || sc < best.s) best = { x, y, rot, s: sc };
      }
    }
    if (best) { commit(ctx, kind, best.x, best.y, w, d, best.rot); return; }
  }
}

/** Open-plan kitchen + living ("alrum"): kitchen first, then the sofa area, then dining between them. */
function openPlan(ctx: Ctx, W: number, H: number, area: number) {
  const before = ctx.out.length;
  const ke = kitchenZone(ctx, W, H, area);
  const kitchenItems = ctx.out.slice(before);
  livingZone(ctx, W, H, area, ke ?? undefined);
  const k = kitchenItems.find((x) => x.kind === 'island') ?? kitchenItems[0];
  diningNear(ctx, k ?? { x: (ctx.b.minX + ctx.b.maxX) / 2, y: (ctx.b.minY + ctx.b.maxY) / 2 });
}

export function furnishRoom(room: Room, f: Floor): Furniture[] {
  const ctx = buildCtx(room, f);
  const { b } = ctx;
  const W = b.maxX - b.minX, H = b.maxY - b.minY;
  const minDim = Math.min(W, H);
  const area = polyArea(room.poly);
  const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
  const longIsX = W >= H;

  if ((room.type === 'living' || room.type === 'kitchen' || room.type === 'dining') && isOpenPlanKitchen(room.name) && area >= 12) {
    openPlan(ctx, W, H, area);
    return ctx.out;
  }

  switch (room.type) {
    case 'bedroom': {
      const double = minDim >= 2.6 && area >= 8;
      const kind = double ? 'bed-double' : 'bed-single';
      let bed: Furniture | null = null;
      for (const e of rankEdges(ctx, false)) {
        bed = tryPlace(ctx, kind, e, double ? 'center' : 'start');
        if (bed) {
          const def = DEF[kind];
          // nightstands beside the head
          const along = e === 'n' || e === 's' ? bed.x - b.minX : bed.y - b.minY;
          tryPlace(ctx, 'nightstand', e, along - def.w / 2 - 0.25, { clearance: 0 });
          if (double) tryPlace(ctx, 'nightstand', e, along + def.w / 2 + 0.25, { clearance: 0 });
          break;
        }
      }
      for (const e of rankEdges(ctx, true)) if (tryPlace(ctx, 'wardrobe', e, 'start', { tall: true, w: Math.min(1.8, Math.max(1.0, edgeLen(b, e) * 0.4)) })) break;
      if (!double && minDim >= 2.0) for (const e of rankEdges(ctx)) if (tryPlace(ctx, 'desk', e, 'end', { w: 1.2, d: 0.6 })) break;
      else if (area > 14) for (const e of rankEdges(ctx)) if (tryPlace(ctx, 'dresser', e, 'end')) break;
      break;
    }
    case 'living':
      livingZone(ctx, W, H, area);
      break;
    case 'kitchen':
      kitchenZone(ctx, W, H, area);
      break;
    case 'dining': {
      const len = Math.max(W, H);
      if (minDim >= 2.4 && len >= 2.8) {
        const tw = Math.min(2.2, Math.max(1.2, len - 1.8));
        free(ctx, 'dining-table', cx, cy, longIsX ? 0 : 90, tw, 0.9);
      } else if (minDim >= 2.0) free(ctx, 'dining-round', cx, cy, 0, Math.min(1.1, minDim - 1.0), Math.min(1.1, minDim - 1.0));
      free(ctx, 'plant', b.maxX - 0.3, b.minY + 0.3);
      break;
    }
    case 'bath': {
      const big = Math.max(W, H) >= 2.4 && minDim >= 1.7;
      const edges = rankEdges(ctx);
      if (big) { for (const e of edges) if (tryPlace(ctx, 'bathtub', e, 'end', { w: Math.min(1.7, edgeLen(b, e)) })) break; }
      else { for (const e of edges) if (tryPlace(ctx, 'shower', e, 'end', { w: Math.min(0.9, minDim), d: Math.min(0.9, minDim) })) break; }
      for (const e of edges) if (tryPlace(ctx, 'toilet', e, 'start')) break;
      for (const e of edges) if (tryPlace(ctx, 'vanity', e, 'center')) break;
      if (area > 6) for (const e of edges) if (tryPlace(ctx, 'washer', e, 'end')) break;
      break;
    }
    case 'toilet': {
      const edges = rankEdges(ctx);
      for (const e of edges) if (tryPlace(ctx, 'toilet', e, 'center')) break;
      for (const e of edges) if (tryPlace(ctx, 'vanity', e, 'center', { w: 0.5, d: 0.35 })) break;
      break;
    }
    case 'utility': {
      const edges = rankEdges(ctx);
      for (const e of edges) if (tryPlace(ctx, 'washer', e, 'start')) {
        tryPlace(ctx, 'dryer', e, 'start');
        if (edgeLen(b, e) > 2.2) tryPlace(ctx, 'kitchen-run', e, 'end', { w: Math.min(1.6, edgeLen(b, e) - 1.4) });
        break;
      }
      break;
    }
    case 'office': {
      const edges = rankEdges(ctx);
      for (const e of edges) if (tryPlace(ctx, 'desk', e, 'center')) break;
      for (const e of rankEdges(ctx, true)) if (tryPlace(ctx, 'bookshelf', e, 'start', { tall: true })) break;
      free(ctx, 'plant', b.maxX - 0.3, b.maxY - 0.3);
      break;
    }
    case 'entry': {
      for (const e of rankEdges(ctx, true)) if (tryPlace(ctx, minDim > 1.6 ? 'wardrobe' : 'dresser', e, 'start', { w: 1.0, d: minDim > 1.6 ? 0.6 : 0.4, tall: true })) break;
      // Danish entrance: coat hooks above a shoe rack
      for (const e of rankEdges(ctx, true)) {
        const shoes = tryPlace(ctx, 'shoe-rack', e, 'end', { clearance: 0 });
        if (shoes) {
          const hooks = commit(ctx, 'coat-hooks', shoes.x, shoes.y, 0.9, 0.25, shoes.rot);
          const back = (0.3 - 0.25) / 2;
          const a = (shoes.rot * Math.PI) / 180;
          hooks.x = +(shoes.x + Math.sin(a) * back).toFixed(3);
          hooks.y = +(shoes.y - Math.cos(a) * back).toFixed(3);
          break;
        }
      }
      free(ctx, 'plant', b.minX + 0.3, b.minY + 0.3) ?? free(ctx, 'plant', b.maxX - 0.3, b.minY + 0.3);
      break;
    }
    case 'deck': {
      if (minDim >= 1.8) {
        free(ctx, 'coffee-round', cx, cy, 0, 0.75, 0.75);
        free(ctx, 'chair', cx, cy - 0.7, 0);
        free(ctx, 'chair', cx, cy + 0.7, 180);
      }
      free(ctx, 'plant', b.minX + 0.3, b.minY + 0.3);
      break;
    }
    case 'garage': {
      // Shed / skur / bike room: bikes hung on a wall rail, gear on the wall, pump on the floor.
      if (minDim >= 2.4 && Math.max(W, H) >= 4.8) free(ctx, 'car', cx, cy, longIsX ? 90 : 0);
      else if (minDim >= 1.1 && area >= 2.5) placeBikeWall(ctx);
      break;
    }
    case 'storage': {
      if (area > 2) for (const e of rankEdges(ctx)) if (tryPlace(ctx, 'bookshelf', e, 'center', { w: Math.min(1.6, edgeLen(b, e) - 0.2), tall: false })) break;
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
  return ctx.out;
}

/** Replace furniture in the given rooms with auto-generated layouts. */
/** Up to four bikes hung vertically along the best wall, with a hook rail and gear. */
function placeBikeWall(ctx: Ctx) {
  const kinds = ['bike-city', 'bike-ebike', 'bike-road', 'bike-kids'];
  for (const e of rankEdges(ctx, false)) {
    const L = edgeLen(ctx.b, e);
    const n = Math.min(kinds.length, Math.floor((L - 0.2) / 0.45));
    if (n < 1) continue;
    const placed: Furniture[] = [];
    for (let i = 0; i < n; i++) {
      // staggered spacing of 45 cm: handlebars pass each other at different heights
      const fp = bikeFootprint(kinds[i], 'wall-vertical');
      const it = tryPlace(ctx, kinds[i], e, 0.35 + i * 0.45, { w: 0.44, d: fp.d, clearance: 0 });
      if (!it) break;
      it.w = fp.w;
      it.mount = 'wall-vertical';
      it.z = i % 2 ? 0.35 : 0.1;
      placed.push(it);
    }
    if (!placed.length) continue;
    for (const e2 of perp(e)) if (tryPlace(ctx, 'helmet-rail', e2, 'center', { clearance: 0 })) break;
    for (const e2 of perp(e)) if (tryPlace(ctx, 'floor-pump', e2, 'start', { clearance: 0 })) break;
    return;
  }
}

export function furnishFloor(f: Floor, rooms: Room[] = f.rooms) {
  const out: Furniture[] = [];
  for (const r of rooms) out.push(...furnishRoom(r, f));
  return out;
}
