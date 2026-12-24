// Drawing helpers: where a new point lands while drawing walls (or rooms, or measuring), and the
// guide lines that explain why. A point can land on a corner, meet a wall, line up with another
// corner, or make a wall the same length as one parallel to it; otherwise it falls on the grid.

import { dist, projectOnSegment, snap, type Pt } from './model';

export interface Seg { a: Pt; b: Pt; thickness: number }

export interface SnapInput {
  p: Pt;
  /** The point the new wall starts from, if one is placed. */
  from: Pt | null;
  /** Corners a point can land on, most important group first: a group wins over the ones after it. */
  corners: Pt[][];
  /** Corners a point can line up with. */
  align: Pt[];
  /** Walls a point can land on, including the ones being drawn. */
  walls: Seg[];
  /** Offer the same length as a parallel wall. */
  sameLength: boolean;
  /** Only land on corners: any angle and length. */
  free: boolean;
  /** Metres per screen pixel. */
  px: number;
  step: number;
}

export interface SnapResult {
  pt: Pt;
  kind: 'end' | 'on' | 'mid' | 'align' | 'length' | null;
  /** Dashed lines from the corner that the point lines up with. */
  guides: { from: Pt; to: Pt }[];
  /** The wall the point lands on. */
  on: Seg | null;
  /** The wall with the same length. */
  like: Seg | null;
}

const CORNER_PX = 10, WALL_PX = 7, ALIGN_PX = 8, LENGTH_PX = 5;
const QUARTER = Math.PI / 4;
const mm = (v: number) => Math.round(v * 1000) / 1000;
const len = (w: Seg) => dist(w.a, w.b);

/** The corner whose x (or y) is nearest to the point's; of several in one line, the closest one. */
function nearestInLine(p: Pt, corners: Pt[], axis: 'x' | 'y', tol: number): Pt | null {
  let best: Pt | null = null, bd = tol;
  for (const c of corners) {
    const d = Math.abs(c[axis] - p[axis]);
    if (d < bd - 1e-6 || (best && Math.abs(d - bd) <= 1e-6 && dist(c, p) < dist(best, p))) { best = c; bd = d; }
  }
  return best;
}

/** The straight direction meant by from → p: a multiple of 45°, or along or square to a slanted wall. */
function lockAngle(ang: number, walls: Seg[]): number | null {
  const straight = Math.round(ang / QUARTER) * QUARTER;
  let best: number | null = null, bd = (8 * Math.PI) / 180;
  if (Math.abs(ang - straight) < bd) { best = straight; bd = Math.abs(ang - straight); }
  for (const w of walls) {
    if (len(w) < 0.3) continue;
    const wa = Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x);
    // nearly straight walls are covered by the 45° steps
    if (Math.abs(wa - Math.round(wa / QUARTER) * QUARTER) < Math.PI / 90) continue;
    const near = wa + Math.round((ang - wa) / (Math.PI / 2)) * (Math.PI / 2);
    const d = Math.abs(ang - near);
    if (d < (4 * Math.PI) / 180 && d < bd) { best = near; bd = d; }
  }
  return best;
}

export function snapDrawing(i: SnapInput): SnapResult {
  const { p, from, px, step } = i;
  const res = (pt: Pt, kind: SnapResult['kind'], more: Partial<SnapResult> = {}): SnapResult => ({ pt, kind, guides: [], on: null, like: null, ...more });

  for (const group of i.corners) {
    let best: Pt | null = null, bd = CORNER_PX * px;
    for (const q of group) { const d = dist(p, q); if (d < bd) { bd = d; best = q; } }
    if (best) return res({ ...best }, 'end');
  }
  if (i.free) return res({ x: mm(p.x), y: mm(p.y) }, null);

  if (from) {
    const q = lockAngle(Math.atan2(p.y - from.y, p.x - from.x), i.walls);
    if (q !== null) return alongRay(i, from, q, res);
  }

  // on a wall: its middle, in line with a corner elsewhere, or a round distance from its end
  let on: { w: Seg; t: number; d: number } | null = null;
  for (const w of i.walls) {
    const pr = projectOnSegment(p, w.a, w.b);
    if (pr.d <= w.thickness / 2 + WALL_PX * px && (!on || pr.d < on.d)) on = { w, t: pr.t, d: pr.d };
  }
  if (on) {
    const { w } = on, L = len(w);
    if (L > 0) {
      const u = { x: (w.b.x - w.a.x) / L, y: (w.b.y - w.a.y) / L };
      const at = (k: number): Pt => ({ x: mm(w.a.x + u.x * k), y: mm(w.a.y + u.y * k) });
      const k = on.t * L;
      if (Math.abs(k - L / 2) < ALIGN_PX * px) return res(at(L / 2), 'mid', { on: w });
      const c = bestCrossing(w.a, u, k, i.align, ALIGN_PX * px, L);
      if (c) return res(c.pt, 'align', { on: w, guides: [{ from: c.corner, to: c.pt }] });
      return res(at(Math.max(0, Math.min(L, snap(k, step)))), 'on', { on: w });
    }
  }

  // in the open: line up left-right and up-down with other corners, each on its own
  const cx = nearestInLine(p, i.align, 'x', ALIGN_PX * px), cy = nearestInLine(p, i.align, 'y', ALIGN_PX * px);
  const pt = { x: cx ? cx.x : mm(snap(p.x, step)), y: cy ? cy.y : mm(snap(p.y, step)) };
  const guides = [cx, cy].filter((c): c is Pt => !!c).map((c) => ({ from: c, to: pt }));
  return res(pt, guides.length ? 'align' : null, { guides });
}

/** Where the line o + u·k comes level with a corner (same x or same y), nearest to k. */
function bestCrossing(o: Pt, u: Pt, k: number, corners: Pt[], tol: number, max = Infinity): { pt: Pt; corner: Pt; k: number; d: number } | null {
  let best: { pt: Pt; corner: Pt; k: number; d: number } | null = null;
  for (const c of corners) for (const axis of ['x', 'y'] as const) {
    if (Math.abs(u[axis]) < 0.1) continue;
    const kc = (c[axis] - o[axis]) / u[axis], d = Math.abs(kc - k);
    if (kc < 0.05 || kc > max || d >= tol) continue;
    const pt = { x: mm(o.x + u.x * kc), y: mm(o.y + u.y * kc) };
    pt[axis] = c[axis];
    if (dist(pt, c) < 1e-3) continue;
    if (!best || d < best.d - 1e-6 || (Math.abs(d - best.d) <= 1e-6 && dist(pt, c) < dist(best.pt, best.corner))) best = { pt, corner: c, k: kc, d };
  }
  return best;
}

/** Drawing in a straight direction: how far to go. */
function alongRay(i: SnapInput, from: Pt, ang: number, res: (pt: Pt, kind: SnapResult['kind'], more?: Partial<SnapResult>) => SnapResult): SnapResult {
  const { p, px, step } = i;
  const clean = (v: number) => (Math.abs(v) < 1e-9 ? 0 : v);
  const u = { x: clean(Math.cos(ang)), y: clean(Math.sin(ang)) };
  const k = (p.x - from.x) * u.x + (p.y - from.y) * u.y;
  const at = (d: number): Pt => ({ x: u.x ? mm(from.x + u.x * d) : from.x, y: u.y ? mm(from.y + u.y * d) : from.y });

  // meets a wall
  let hit: { w: Seg; k: number; d: number } | null = null;
  for (const w of i.walls) {
    const vx = w.b.x - w.a.x, vy = w.b.y - w.a.y, den = u.x * vy - u.y * vx;
    if (Math.abs(den) < 0.05 * len(w) || !den) continue;
    const ox = w.a.x - from.x, oy = w.a.y - from.y;
    const kw = (ox * vy - oy * vx) / den, t = (ox * u.y - oy * u.x) / den;
    const d = Math.abs(kw - k);
    if (kw > 0.05 && t >= -1e-6 && t <= 1 + 1e-6 && d <= w.thickness / 2 + WALL_PX * px && (!hit || d < hit.d)) hit = { w, k: kw, d };
  }
  const line = bestCrossing(from, u, k, i.align, ALIGN_PX * px);
  if (hit) {
    const pt = at(hit.k);
    return res(pt, 'on', { on: hit.w, guides: line && Math.abs(line.k - hit.k) < 2e-3 ? [{ from: line.corner, to: pt }] : [] });
  }

  // as long as a wall that runs the same way
  let like: Seg | null = null, ld = LENGTH_PX * px;
  const want = line ? line.k : k;
  if (i.sameLength) for (const w of i.walls) {
    const L = len(w);
    if (L < 0.3 || Math.abs(u.x * (w.b.y - w.a.y) - u.y * (w.b.x - w.a.x)) > 0.01 * L) continue;
    const d = Math.abs(L - want);
    if (line ? d < 2e-3 : d < ld) { like = w; ld = d; }
  }
  if (line) return res(line.pt, 'align', { guides: [{ from: line.corner, to: line.pt }], like });
  if (like) return res(at(len(like)), 'length', { like });
  return res(at(snap(k, step)), null);
}
