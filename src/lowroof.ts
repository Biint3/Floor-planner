// A low roof on the part of a floor that reaches out beside a smaller floor above it, against the taller part of the
// house: a hip roof, or one that is flat on top and only slopes down in a band along its edges. Where it lies is worked out from the walls, never stored. The model is in
// three-lowroof.ts.

import { bboxOf, pointInPoly, type Project, type Pt } from './model';
import { footprintPolygon } from './rooms';

export type SheetColor = 'red' | 'black' | 'zinc' | 'brown';
export interface LowRoofLook { /** Degrees; of a flat one, at its eaves. */ pitch: number; color: SheetColor; /** 'flat': flat on top, with sloping edges; unset: up to a ridge. */ top?: 'flat' }
export const SHEETS: { id: SheetColor; label: string; color: string }[] = [
  { id: 'red', label: 'Red steel', color: '#823830' }, { id: 'brown', label: 'Brown steel', color: '#4b3529' },
  { id: 'black', label: 'Black steel', color: '#2d2e31' }, { id: 'zinc', label: 'Zinc', color: '#7f878d' },
];
export const LOW_PITCH = { min: 4, max: 25, usual: 10, edge: 12 };
/** How far in from the outer face of the walls the sloping edge of a flat one reaches (m): with the eaves it is a metre wide. */
const BAND = 0.1;
/** How far it reaches out over the walls (m), and its thickness. */
export const LOW_EAVES = 0.9, LOW_THICK = 0.13;
/** How far its eaves carry on along the taller part. */
const PAST = 0.35;

export interface LowRoof {
  /** The middle of its ridge line at the wall of the taller part; `u` points away from that wall, `v` across. */
  at: Pt; u: Pt; v: Pt;
  /** Length from the wall to the outer face of the far wall, and half its width. */
  len: number; half: number;
  /** Rise per metre. */
  k: number;
  /** On each side (towards -v, +v): how far the slope carries on past the wall, and how far in from the outer face it is covered there. */
  past: [{ len: number; deep: number }, { len: number; deep: number }];
  look: LowRoofLook;
  /** What of the floor it covers, as rectangles in the plan, and the parts it leaves flat. */
  flat: { x0: number; y0: number; x1: number; y1: number }[];
}

const clampPitch = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(LOW_PITCH.min, Math.min(LOW_PITCH.max, v)) : LOW_PITCH.usual);
/** Numbers that are nearly the same become one. */
const steps = (l: number[]) => [...l].sort((a, b) => a - b).reduce<number[]>((o, v) => { if (!o.length || v - o[o.length - 1] > 0.12) o.push(v); return o; }, []);

/** The low roof that fits on floor `i`, whether it is wanted or not; null when there is no such part, or a terrace is on it. */
export function lowRoofPlace(p: Project, i: number): Omit<LowRoof, 'look' | 'k'> | null {
  const f = p.floors[i], up = p.floors[i + 1];
  if (!f || !up) return null;
  const low = footprintPolygon(f), high = footprintPolygon(up);
  if (!low || !high || low.length < 3 || high.length < 3) return null;
  const xs = steps([...low, ...high].map((q) => q.x)), ys = steps([...low, ...high].map((q) => q.y)), nx = xs.length - 1, ny = ys.length - 1;
  const cell = (a: number, b: number): 'high' | 'low' | null => {
    if (a < 0 || b < 0 || a >= nx || b >= ny) return null;
    const m = { x: (xs[a] + xs[a + 1]) / 2, y: (ys[b] + ys[b + 1]) / 2 };
    return pointInPoly(m, high) ? 'high' : pointInPoly(m, low) ? 'low' : null;
  };
  // the largest rectangle of the part without a floor above
  let best: [number, number, number, number] | null = null, most = 4;
  for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) for (let c = a; c < nx; c++) for (let d = b; d < ny; d++) {
    const area = (xs[c + 1] - xs[a]) * (ys[d + 1] - ys[b]);
    if (area <= most) continue;
    let all = true;
    for (let x = a; all && x <= c; x++) for (let y = b; all && y <= d; y++) all = cell(x, y) === 'low';
    if (all) { best = [a, b, c, d]; most = area; }
  }
  if (!best) return null;
  const [a, b, c, d] = best, x0 = xs[a], y0 = ys[b], x1 = xs[c + 1], y1 = ys[d + 1];
  if (up.rooms.some((r) => { if (r.type !== 'deck' || r.poly.length < 3) return false; const q = bboxOf(r.poly); return Math.min(q.maxX, x1) - Math.max(q.minX, x0) > 0.4 && Math.min(q.maxY, y1) - Math.max(q.minY, y0) > 0.4; })) return null;
  // how much of each side the taller part stands against
  const touch = (list: [number, number][], n: number[], from: number) => list.reduce((s, [q, w], j) => s + (cell(q, w) === 'high' ? n[from + j + 1] - n[from + j] : 0), 0);
  const col = (x: number) => Array.from({ length: d - b + 1 }, (_, j): [number, number] => [x, b + j]), row = (y: number) => Array.from({ length: c - a + 1 }, (_, j): [number, number] => [a + j, y]);
  const W = x1 - x0, D = y1 - y0;
  const sides = [
    { on: touch(col(a - 1), ys, b) / D, at: { x: x0, y: (y0 + y1) / 2 }, u: { x: 1, y: 0 }, len: W, half: D / 2 },
    { on: touch(col(c + 1), ys, b) / D, at: { x: x1, y: (y0 + y1) / 2 }, u: { x: -1, y: 0 }, len: W, half: D / 2 },
    { on: touch(row(b - 1), xs, a) / W, at: { x: (x0 + x1) / 2, y: y0 }, u: { x: 0, y: 1 }, len: D, half: W / 2 },
    { on: touch(row(d + 1), xs, a) / W, at: { x: (x0 + x1) / 2, y: y1 }, u: { x: 0, y: -1 }, len: D, half: W / 2 },
  ].sort((p, q) => q.on - p.on), s = sides[0];
  // it leans against one side, and is long enough for the slope at its far end
  if (s.on < 0.5 || sides[1].on > 0.1 || s.len < s.half + 0.2) return null;
  const v = { x: -s.u.y, y: s.u.x }, past: [{ len: number; deep: number }, { len: number; deep: number }] = [{ len: PAST, deep: 0 }, { len: PAST, deep: 0 }], flat: LowRoof['flat'] = [];
  for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) {
    if (cell(x, y) !== 'low' || (x >= a && x <= c && y >= b && y <= d)) continue;
    const q = [{ x: xs[x], y: ys[y] }, { x: xs[x + 1], y: ys[y + 1] }].map((m) => ({ u: (m.x - s.at.x) * s.u.x + (m.y - s.at.y) * s.u.y, v: (m.x - s.at.x) * v.x + (m.y - s.at.y) * v.y }));
    const u0 = Math.min(q[0].u, q[1].u), u1 = Math.max(q[0].u, q[1].u), v0 = Math.min(q[0].v, q[1].v), v1 = Math.max(q[0].v, q[1].v), side = v0 < 0 ? 0 : 1;
    // a bay beside the taller part, in line with the wall: the slope carries on over it
    if (Math.abs(u1) < 0.13 && Math.abs((side ? v1 : -v0) - s.half) < 0.13) past[side] = { len: -u0 + PAST, deep: Math.min(s.half - 0.1, v1 - v0) };
    else flat.push({ x0: xs[x], y0: ys[y], x1: xs[x + 1], y1: ys[y + 1] });
  }
  return { at: s.at, u: s.u, v, len: s.len, half: s.half, past, flat };
}

/** The low roof on floor `i`, when the design has one and it fits. */
export function lowRoofOf(p: Project, i: number): LowRoof | null {
  if (!p.lowRoof) return null;
  const at = lowRoofPlace(p, i), pitch = clampPitch(p.lowRoof.pitch);
  return at && { ...at, look: { pitch, color: SHEETS.find((s) => s.id === p.lowRoof!.color)?.id ?? 'red', ...(p.lowRoof.top === 'flat' ? { top: 'flat' as const } : {}) }, k: Math.tan((pitch * Math.PI) / 180) };
}

/** Height above the top of the walls, `d` metres in from their outer face (below 0: out over the eaves). */
export function lowRise(r: Pick<LowRoof, 'k' | 'look'>, d: number): number {
  return (r.look.top === 'flat' ? Math.min(d, BAND) : d) * r.k;
}
/** From the eaves to where the slope ends: at the ridge, or at the flat part. */
export const lowFolds = (r: LowRoof): number[] => [-LOW_EAVES, r.look.top === 'flat' ? BAND : r.half];

/** Height of its surface at a spot, above the top of the walls it lies on; null beside it. */
export function lowRoofAt(r: LowRoof, p: Pt): number | null {
  const u = (p.x - r.at.x) * r.u.x + (p.y - r.at.y) * r.u.y, v = Math.abs((p.x - r.at.x) * r.v.x + (p.y - r.at.y) * r.v.y);
  return u < 0 || u > r.len + LOW_EAVES || v > r.half + LOW_EAVES ? null : lowRise(r, Math.min(r.half - v, r.len - u)) + LOW_THICK;
}
