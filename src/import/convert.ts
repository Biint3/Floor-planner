import { roomTypeFromName } from '../danish';
import {
  cleanupWalls, dist, projectOnSegment, ROOM_TYPES, uid, wallLen, wallNormal,
  type Furniture, type Opening, type OpeningKind, type Pt, type Room, type Wall,
} from '../model';
import type { AiPlan } from './ai';
import type { TraceResult } from './trace';

export interface Geometry { walls: Wall[]; openings: Opening[]; rooms: Room[]; furniture: Furniture[] }

function attachOpening(walls: Wall[], a: Pt, b: Pt, kind: OpeningKind, swing?: Pt, hingePt?: Pt): Opening | null {
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  let best: { w: Wall; t: number; d: number } | null = null;
  for (const w of walls) {
    const pr = projectOnSegment(mid, w.a, w.b);
    if (pr.d < w.thickness + 0.25 && (!best || pr.d < best.d)) best = { w, t: pr.t, d: pr.d };
  }
  if (!best) return null;
  const L = wallLen(best.w);
  const width = Math.min(Math.max(0.4, dist(a, b)), L - 0.05);
  const half = width / 2 / L;
  const t = Math.max(half, Math.min(1 - half, best.t));
  const o: Opening = { id: uid('o'), wallId: best.w.id, t, width: +width.toFixed(2), kind };
  if (kind === 'window') { o.sill = width > 2 ? 0.3 : 0.9; o.height = width > 2 ? 1.8 : 1.2; }
  if (kind === 'door' || kind === 'double') {
    o.hinge = 'a';
    o.side = 1;
    if (swing && (swing.x || swing.y)) {
      const n = wallNormal(best.w);
      const c = { x: best.w.a.x + (best.w.b.x - best.w.a.x) * t, y: best.w.a.y + (best.w.b.y - best.w.a.y) * t };
      o.side = (swing.x - c.x) * n.x + (swing.y - c.y) * n.y >= 0 ? 1 : -1;
    }
    if (hingePt && kind === 'door') o.hinge = projectOnSegment(hingePt, best.w.a, best.w.b).t < t ? 'a' : 'b';
  }
  return o;
}

/** Convert Claude's pixel-space plan into metres. `k` maps API px → source px, `mpp` is metres per source px. */
export function geometryFromAi(plan: AiPlan, k: number, mpp: number): Geometry {
  const P = (x: number, y: number): Pt => ({ x: x * k * mpp, y: y * k * mpp });
  let walls: Wall[] = plan.walls
    .filter((w) => Number.isFinite(w.x1 + w.y1 + w.x2 + w.y2))
    .map((w) => {
      const tM = w.thickness_px * k * mpp;
      const thickness = Math.min(0.6, Math.max(0.08, Number.isFinite(tM) && tM > 0 ? tM : w.exterior ? 0.35 : 0.12));
      return { id: uid('w'), a: P(w.x1, w.y1), b: P(w.x2, w.y2), thickness: +thickness.toFixed(2), exterior: w.exterior };
    });
  walls = cleanupWalls(walls);
  const openings: Opening[] = [];
  for (const o of plan.openings) {
    const op = attachOpening(walls, P(o.x1, o.y1), P(o.x2, o.y2), o.kind, P(o.swing_x, o.swing_y));
    if (op) openings.push(op);
  }
  const rooms: Room[] = plan.rooms
    .filter((r) => r.polygon.length >= 3)
    .map((r) => ({
      id: uid('r'),
      name: r.name || 'Room',
      type: ROOM_TYPES.includes(r.type) && r.type !== 'other' ? r.type : roomTypeFromName(r.name),
      poly: r.polygon.map((p) => { const q = P(p.x, p.y); return { x: +q.x.toFixed(3), y: +q.y.toFixed(3) }; }),
      listedArea: r.area_m2 > 0 ? r.area_m2 : undefined,
    }));
  const furniture: Furniture[] = plan.stairs.map((s) => {
    const a = P(s.x, s.y), b = P(s.x + s.w, s.y + s.h);
    const w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
    const vertical = h >= w;
    return {
      id: uid('f'), kind: 'stairs', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
      w: +(vertical ? w : h).toFixed(2), d: +(vertical ? h : w).toFixed(2), rot: vertical ? 0 : 90,
    };
  });
  // fittings drawn on the plan: kept by the designer
  const ROT = { n: 0, e: 90, s: 180, w: -90 } as const;
  for (const fx of plan.fixtures ?? []) {
    const a = P(fx.x, fx.y), b = P(fx.x + fx.w, fx.y + fx.h);
    const bw = Math.abs(b.x - a.x), bh = Math.abs(b.y - a.y);
    if (!(bw > 0.1 && bh > 0.1) || bw > 8 || bh > 8) continue;
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    const side = fx.wall === 'none' ? null : fx.wall;
    // w runs along the wall it backs onto, d away from it
    const along = side ? (side === 'n' || side === 's' ? bw : bh) : Math.max(bw, bh);
    const deep = side ? (side === 'n' || side === 's' ? bh : bw) : Math.min(bw, bh);
    const rot = side ? ROT[side] : bw >= bh ? 0 : 90;
    furniture.push({ id: uid('f'), kind: fx.kind, x: +x.toFixed(3), y: +y.toFixed(3), w: +along.toFixed(2), d: +deep.toFixed(2), rot, fixed: true });
  }
  return { walls, openings, rooms, furniture };
}

/** Convert auto-traced pixel walls into metres. */
export function geometryFromTrace(tr: TraceResult, mpp: number, interiorT = 0.12, exteriorT = 0.35): Geometry {
  // Thickness classes: the thickest group is treated as exterior
  const ts = tr.walls.map((w) => w.t).sort((a, b) => a - b);
  const median = ts.length ? ts[Math.floor(ts.length / 2)] : 1;
  let walls: Wall[] = tr.walls.map((w) => {
    const exterior = w.t > median * 1.45;
    const measured = w.t * mpp;
    const thickness = Math.min(0.6, Math.max(0.08, measured || (exterior ? exteriorT : interiorT)));
    return { id: uid('w'), a: { x: w.x1 * mpp, y: w.y1 * mpp }, b: { x: w.x2 * mpp, y: w.y2 * mpp }, thickness: +thickness.toFixed(2), exterior };
  });
  const byIndex = walls.slice();
  walls = cleanupWalls(walls);
  const openings: Opening[] = [];
  for (const o of tr.openings) {
    const src = byIndex[o.wall];
    if (!src) continue;
    const horiz = Math.abs(src.a.y - src.b.y) < Math.abs(src.a.x - src.b.x);
    const c = { x: o.x * mpp, y: o.y * mpp };
    const half = (o.width * mpp) / 2;
    const a = horiz ? { x: c.x - half, y: c.y } : { x: c.x, y: c.y - half };
    const b = horiz ? { x: c.x + half, y: c.y } : { x: c.x, y: c.y + half };
    const swing = o.sx !== undefined ? { x: o.sx * mpp, y: o.sy! * mpp } : undefined;
    const hinge = o.hx !== undefined ? { x: o.hx * mpp, y: o.hy! * mpp } : undefined;
    const op = attachOpening(walls, a, b, o.kind, swing, hinge);
    if (op) openings.push(op);
  }
  // Mark the outermost walls as exterior when thickness didn't separate them
  return { walls, openings, rooms: [], furniture: [] };
}
