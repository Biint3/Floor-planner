// What is selected: one thing, or several at once (Shift or Ctrl + click, or a box around them).

import { corners } from './collide';
import { dist, hiddenOpening, projectOnSegment, wallDir, wallLen, type Floor, type Pt, type Room, type Wall } from './model';
import type { Selection } from './store';
import { isStructure } from './structure';

export type RefType = 'wall' | 'opening' | 'room' | 'furniture';
export interface Ref { type: RefType; id: string }

export const itemsOf = (sel: Selection): Ref[] => (!sel ? [] : sel.type === 'many' ? sel.items : [{ type: sel.type, id: sel.id }]);
/** Nothing, the one thing, or a group. */
export const selectionOf = (items: Ref[]): Selection => (items.length > 1 ? { type: 'many', id: '', items } : items[0] ? { type: items[0].type, id: items[0].id } : null);
export const sameRef = (a: Ref, b: Ref) => a.id === b.id && a.type === b.type;
export const hasRef = (items: Ref[], r: Ref) => items.some((x) => sameRef(x, r));
export const toggled = (items: Ref[], r: Ref): Ref[] => (hasRef(items, r) ? items.filter((x) => !sameRef(x, r)) : [...items, r]);
export const listOf = (f: Floor, t: RefType): { id: string }[] => ({ wall: f.walls, opening: f.openings, room: f.rooms, furniture: f.furniture })[t];
/** Without what is no longer on the floor. */
export const stillThere = (f: Floor, items: Ref[]): Ref[] => items.filter((r) => listOf(f, r.type).some((x) => x.id === r.id));

/** Walls that run along a room's outline. */
export function wallsAround(f: Floor, r: Room): Wall[] {
  return f.walls.filter((w) => r.poly.some((p, i) => {
    const q = r.poly[(i + 1) % r.poly.length], L = dist(p, q);
    if (L < 0.05 || wallLen(w) < 0.05) return false;
    const d = wallDir(w), m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, near = w.thickness / 2 + 0.1;
    if (Math.abs(((q.x - p.x) * d.x + (q.y - p.y) * d.y) / L) < 0.98) return false;
    return projectOnSegment(m, w.a, w.b).d <= near || [w.a, w.b].some((e) => projectOnSegment(e, p, q).d <= near && dist(e, p) > near && dist(e, q) > near);
  }));
}

/** Everything that lies completely inside a box. A room only counts together with its walls, so that a box around
 *  the furniture in it doesn't take the floor along. */
export function inBox(f: Floor, a: Pt, b: Pt, furniture = true): Ref[] {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  const inside = (ps: Pt[]) => ps.every((p) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1);
  const walls = new Set(f.walls.filter((w) => inside([w.a, w.b])));
  const out: Ref[] = [];
  for (const r of f.rooms) if (r.poly.length > 2 && inside(r.poly) && wallsAround(f, r).every((w) => walls.has(w))) out.push({ type: 'room', id: r.id });
  for (const w of walls) out.push({ type: 'wall', id: w.id });
  for (const o of f.openings) {
    const w = f.walls.find((x) => x.id === o.wallId);
    if (!w || hiddenOpening(w, o)) continue;
    const d = wallDir(w), c = o.t * wallLen(w);
    if (inside([-1, 1].map((s) => ({ x: w.a.x + d.x * (c + (s * o.width) / 2), y: w.a.y + d.y * (c + (s * o.width) / 2) })))) out.push({ type: 'opening', id: o.id });
  }
  for (const fu of f.furniture) if ((furniture || isStructure(fu.kind)) && inside(corners(fu))) out.push({ type: 'furniture', id: fu.id });
  return out;
}

/** The box around a group (m). */
export function boundsOf(f: Floor, items: Ref[]): { x0: number; y0: number; x1: number; y1: number } | null {
  const ps: Pt[] = [];
  for (const r of items) {
    if (r.type === 'wall') { const w = f.walls.find((x) => x.id === r.id); if (w) ps.push(w.a, w.b); }
    if (r.type === 'room') ps.push(...(f.rooms.find((x) => x.id === r.id)?.poly ?? []));
    if (r.type === 'furniture') { const fu = f.furniture.find((x) => x.id === r.id); if (fu) ps.push(...corners(fu)); }
    if (r.type === 'opening') {
      const o = f.openings.find((x) => x.id === r.id), w = o && f.walls.find((x) => x.id === o.wallId);
      if (o && w) ps.push({ x: w.a.x + (w.b.x - w.a.x) * o.t, y: w.a.y + (w.b.y - w.a.y) * o.t });
    }
  }
  if (!ps.length) return null;
  const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
