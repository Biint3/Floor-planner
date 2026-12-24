// Sloped ceilings (skråvægge / skråloft) under a roof: a wall marked as sloped has a low knee
// wall, and the ceiling rises from it at the roof pitch until it reaches the full room height.
// The plan shades that band with height lines, and furniture that is too tall for the ceiling
// above it is flagged.

import { DEF } from './furniture';
import { isBike } from './bikes';
import { isStructure } from './structure';
import { pointInPoly, wallLen, wallNormal, type Floor, type Furniture, type Pt, type Wall } from './model';

export interface SlopeZone {
  wall: Wall;
  /** Inner face of the wall (the low edge of the slope). */
  a: Pt;
  b: Pt;
  /** Unit vector pointing into the room, away from the wall. */
  n: Pt;
  knee: number;
  /** Height gained per metre away from the wall (tan of the pitch). */
  rise: number;
  /** Horizontal distance until the ceiling reaches the full room height. */
  run: number;
  H: number;
}

export const DEFAULT_SLOPE = { knee: 1.0, pitch: 45 };

/** Which side of a wall a new slope should go on: the side with a room. */
export function defaultSlopeSide(f: Floor, w: Wall): 1 | -1 {
  const n = wallNormal(w);
  const m = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
  const off = w.thickness / 2 + 0.3;
  const inside = (s: number) => f.rooms.some((r) => r.type !== 'deck' && pointInPoly({ x: m.x + n.x * off * s, y: m.y + n.y * off * s }, r.poly));
  return inside(1) ? 1 : inside(-1) ? -1 : 1;
}

export function slopeZones(f: Floor): SlopeZone[] {
  const out: SlopeZone[] = [];
  for (const w of f.walls) {
    if (!w.slope || w.rail || wallLen(w) < 0.05) continue;
    const { side, knee, pitch } = w.slope;
    const rise = Math.tan((Math.max(5, Math.min(85, pitch)) * Math.PI) / 180);
    if (knee >= f.height - 0.01) continue;
    const n0 = wallNormal(w), n = { x: n0.x * side, y: n0.y * side };
    const o = w.thickness / 2;
    out.push({
      wall: w, n, knee, rise, run: (f.height - knee) / rise, H: f.height,
      a: { x: w.a.x + n.x * o, y: w.a.y + n.y * o }, b: { x: w.b.x + n.x * o, y: w.b.y + n.y * o },
    });
  }
  return out;
}

/** Ceiling height above a point of the floor plan. */
export function ceilingAt(f: Floor, p: Pt, zones = slopeZones(f)): number {
  let h = f.height;
  for (const z of zones) {
    const dx = z.b.x - z.a.x, dy = z.b.y - z.a.y, L2 = dx * dx + dy * dy;
    const t = ((p.x - z.a.x) * dx + (p.y - z.a.y) * dy) / L2;
    if (t < -0.001 || t > 1.001) continue;
    const d = (p.x - z.a.x) * z.n.x + (p.y - z.a.y) * z.n.y;
    if (d < -0.02 || d >= z.run) continue;
    h = Math.min(h, z.knee + Math.max(0, d) * z.rise);
  }
  return h;
}

/** Points spread over an item's footprint. */
function samples(fu: Pick<Furniture, 'x' | 'y' | 'w' | 'd' | 'rot'>): Pt[] {
  const c = Math.cos((fu.rot * Math.PI) / 180), s = Math.sin((fu.rot * Math.PI) / 180);
  const pts: Pt[] = [];
  for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0, 0.5]) {
    const lx = u * fu.w * 0.98, ly = v * fu.d * 0.98;
    pts.push({ x: fu.x + lx * c - ly * s, y: fu.y + lx * s + ly * c });
  }
  return pts;
}

/** Top of an item above the floor, or null for items the ceiling does not limit. */
export function itemTop(fu: Furniture): number | null {
  const def = DEF[fu.kind];
  if (!def || def.ceiling || fu.kind.startsWith('rug') || isBike(fu.kind) || isStructure(fu.kind)) return null;
  const z = def.wall ? fu.z ?? def.z ?? 0 : 0;
  return z + def.h;
}

export interface HeadroomIssue { top: number; ceiling: number }

/** Whether an item is too tall for the sloped ceiling above it. */
export function headroom(f: Floor, fu: Furniture, zones = slopeZones(f)): HeadroomIssue | null {
  if (!zones.length) return null;
  const top = itemTop(fu);
  if (top === null) return null;
  let ceiling = Infinity;
  for (const p of samples(fu)) ceiling = Math.min(ceiling, ceilingAt(f, p, zones));
  return top > ceiling + 0.01 ? { top, ceiling } : null;
}

/** Floor area of a room where the ceiling is lower than `limit`. */
export function lowArea(f: Floor, poly: Pt[], limit = 1.5, zones = slopeZones(f)): number {
  if (!zones.length) return 0;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of poly) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  const step = 0.05;
  let n = 0;
  for (let x = minX + step / 2; x < maxX; x += step) for (let y = minY + step / 2; y < maxY; y += step) {
    const p = { x, y };
    if (pointInPoly(p, poly) && ceilingAt(f, p, zones) < limit) n++;
  }
  return n * step * step;
}
