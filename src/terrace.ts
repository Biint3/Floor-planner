// A home that stands above the ground, with terraces around it: how high it stands, the open sides of its terraces
// (where boards close the space below) and the wide steps down from them. The 3D models are in three-terrace.ts.

import { floorOf } from './floors';
import { isBike } from './bikes';
import { DEF } from './furniture';
import { placeOf } from './locations';
import { dist, lerp, pointInPoly, projectOnSegment, type Floor, type Furniture, type Project, type Pt, type Room } from './model';
import { isBeam, isStairs, isTerraceSteps, treadCount } from './structure';
import { hostOf } from './surfaces';

/** How far the ground lies below the floor when nothing is set: a doorstep. */
export const DOORSTEP = 0.16;
export const MAX_RAISED = 1.5;

/** How high the ground floor stands above the ground (m), or 0 for the usual doorstep. A flat in a block stands on the floor below it. */
export function raisedOf(p: Project): number {
  const v = p.raised;
  if (typeof v !== 'number' || !Number.isFinite(v) || placeOf(p) === 'block') return 0;
  const up = Math.min(MAX_RAISED, v);
  return up > DOORSTEP + 0.005 ? up : 0;
}

export interface OpenSide { a: Pt; b: Pt; /** Points away from the terrace. */ out: Pt; room: Room }

const turned = (p: Pt, deg: number): Pt => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }; };

/** The stretches along the edge of the terraces with neither the house nor another terrace behind them. */
export function openSides(f: Floor): OpenSide[] {
  const taken = (p: Pt) => f.rooms.some((r) => pointInPoly(p, r.poly)) || f.walls.some((w) => !w.rail && projectOnSegment(p, w.a, w.b).d < w.thickness / 2 + 0.01);
  const sides: OpenSide[] = [];
  for (const room of f.rooms) {
    if (room.type !== 'deck' || room.poly.length < 3) continue;
    const n = room.poly.length, area = room.poly.reduce((s, p, i) => { const q = room.poly[(i + 1) % n]; return s + p.x * q.y - q.x * p.y; }, 0);
    room.poly.forEach((a, i) => {
      const b = room.poly[(i + 1) % n], len = dist(a, b);
      if (len < 0.05) return;
      const k = Math.sign(area) / len, out = { x: (b.y - a.y) * k, y: (a.x - b.x) * k }, parts = Math.max(1, Math.round(len / 0.05));
      let from = -1;
      for (let j = 0; j <= parts; j++) {
        const m = lerp(a, b, (j + 0.5) / parts), open = j < parts && !taken({ x: m.x + out.x * 0.06, y: m.y + out.y * 0.06 });
        if (open && from < 0) from = j;
        if (!open && from >= 0) { if ((j - from) * (len / parts) > 0.08) sides.push({ a: lerp(a, b, from / parts), b: lerp(a, b, j / parts), out, room }); from = -1; }
      }
    });
  }
  return sides;
}

/** Where steps go near the edge of a terrace: with their back against it, going down away from it. */
export function stepsSnap(f: Floor, p: Pt, w: number, d: number, reach = 0.6): { x: number; y: number; rot: number } | null {
  let best: { s: OpenSide; t: number; gap: number } | null = null;
  for (const s of openSides(f)) {
    const pr = projectOnSegment(p, s.a, s.b);
    if (pr.d <= reach + d / 2 && (!best || pr.d < best.gap)) best = { s, t: pr.t, gap: pr.d };
  }
  if (!best) return null;
  const { a, b, out } = best.s, len = dist(a, b), t = len > w ? Math.max(w / 2, Math.min(len - w / 2, best.t * len)) / len : 0.5, at = lerp(a, b, t);
  return { x: +(at.x + (out.x * d) / 2).toFixed(3), y: +(at.y + (out.y * d) / 2).toFixed(3), rot: (Math.round((Math.atan2(-out.x, out.y) * 1800) / Math.PI) / 10 + 360) % 360 };
}

/** How far below the terrace one stands on its steps at a spot, or null beside them. `up`: how high the terrace is. */
export function stepsAt(list: Furniture[], p: Pt, up: number): number | null {
  for (const fu of list) {
    if (!isTerraceSteps(fu.kind)) continue;
    const q = turned({ x: p.x - fu.x, y: p.y - fu.y }, -fu.rot);
    if (Math.abs(q.x) > fu.w / 2 || Math.abs(q.y) > fu.d / 2) continue;
    const n = treadCount(fu.d);
    return -((Math.min(n - 1, Math.floor((q.y / fu.d + 0.5) * n)) + 1) * up) / (n + 1);
  }
  return null;
}

/** Whether a piece of the ground floor stands outside, on the ground: away from the house and its terraces. What hangs on
 *  a wall or from a ceiling keeps to the house, and so do stairs. `foot`: the outline of the house. */
export function standsOutside(f: Floor, fu: Furniture, foot: () => Pt[] | null): boolean {
  const def = DEF[fu.kind];
  if (def?.wall || def?.ceiling || isTerraceSteps(fu.kind) || isStairs(fu.kind) || isBeam(fu.kind) || (isBike(fu.kind) && fu.mount && fu.mount !== 'floor')) return false;
  const at = hostOf(f, fu) ?? fu;
  if (f.rooms.some((r) => r.poly.length > 2 && pointInPoly(at, r.poly))) return false;
  const out = foot();
  return out ? !pointInPoly(at, out) : f.rooms.length > 0;
}

/** The colour of the boards of a terrace, for the boards along its edge. */
export const boardsOf = (r: Room): 'deck' | 'hardwood-deck' | 'grey-deck' | null => { const k = floorOf(r); return k === 'deck' || k === 'hardwood-deck' || k === 'grey-deck' ? k : null; };
