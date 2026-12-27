// Moving a small thing in 3D with the pointer: along the board it stands on, to another shelf, onto another piece of
// furniture or down to the floor, wherever the pointer aims.

import { footprint } from './corners';
import type { Floor, Furniture, Pt } from './model';
import { pointInPoly } from './model';
import { baseKind } from './shops';
import { machineOver } from './laundry';
import { baseOf, hostOf, local, near, standsOn, surfacesOf, toRoom, type Board } from './surfaces';

/** The pointer's line of sight: from a point, in a direction (x and y as in the plan, `up` from the floor). */
export interface Sight { x: number; y: number; up: number; dx: number; dy: number; du: number; /** How much lower than the floor a piece stands: one outside, on the ground (terrace.ts). */ low?: (fu: Furniture) => number }
export interface Spot { x: number; y: number; z: number; rot: number; on: Furniture | null }

/** Round and oval tops. */
const ROUND = new Set(['dining-round', 'coffee-round', 'coffee-oval', 'side-table', 'tray-table', 'pouf']);
/** How far beside a thing at the edge of a board (m) the pointer may aim and still mean it, before the floor is meant. */
const REACH = 0.1;

/** Keeps a thing on its board: all of it where there is room for that. */
function within(b: Board, host: Furniture, q: Pt, ex: number, ey: number): Pt | null {
  const fit = (v: number, a: number, z: number, half: number) => { const m = Math.min(half, (z - a) / 2); return Math.max(a + m, Math.min(z - m, v)); };
  let p = { x: fit(q.x, b.x0, b.x1, ex / 2), y: fit(q.y, b.y0, b.y1, ey / 2) };
  if (ROUND.has(baseKind(host.kind))) {
    const k = 1 / Math.max(1, Math.hypot(q.x / Math.max(0.01, (host.w - ex) / 2), q.y / Math.max(0.01, (host.d - ey) / 2)));
    p = { x: q.x * k, y: q.y * k };
  }
  const shape = footprint(host);
  return shape && !pointInPoly(p, shape) ? null : p;
}

/**
 * Where the thing goes for a line of sight. `grab` is where it was taken hold of: that much above its underside, and
 * that far from its middle. `height` is how high it is. Null when the pointer aims at nothing it could stand on.
 */
export function aimAt(f: Floor, fu: Furniture, sight: Sight, grab: { x: number; y: number; up: number }, height: number): Spot | null {
  const from = hostOf(f, fu), z0 = baseOf(fu), L = Math.hypot(sight.dx, sight.dy, sight.du) || 1;
  /** Where the line of sight comes to a height; for a level one a point far along it. */
  const at = (up: number) => {
    const t = Math.abs(sight.du) < 1e-4 * L ? 1e4 / L : (up - sight.up) / sight.du;
    const k = t > 0 ? Math.min(t, 1e4 / L) : 1e4 / L; // behind the eye: it never comes there, so as far as can be seen
    return { x: sight.x + sight.dx * k, y: sight.y + sight.dy * k };
  };
  const off = (x: number, y: number, up: number) => {
    const vx = x - sight.x, vy = y - sight.y, vu = up - sight.up, t = Math.max(0, (vx * sight.dx + vy * sight.dy + vu * sight.du) / (L * L));
    return { d: Math.hypot(vx - sight.dx * t, vy - sight.dy * t, vu - sight.du * t), t };
  };
  let best: (Spot & { score: number; t: number }) | null = null;
  for (const host of f.furniture) {
    if (host === fu || host.id === fu.id || standsOn(host.kind) || machineOver(f, host)) continue;
    const boards = surfacesOf(host);
    if (!boards.length) continue;
    const low = sight.low?.(host) ?? 0;
    // the way it faces goes with the piece it stands on
    const rot = from && from.id !== host.id ? (((fu.rot + host.rot - from.rot) % 360) + 360) % 360 : fu.rot, a = ((rot - host.rot) * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    for (const b of boards) {
      const here = from?.id === host.id && near(b.z, z0);
      if (!here && b.room < height - 0.01) continue;
      const g = at(b.z + low + grab.up), q = within(b, host, local(host, { x: g.x - grab.x, y: g.y - grab.y }), fu.w * c + fu.d * s, fu.w * s + fu.d * c);
      if (!q) continue;
      const p = toRoom(host, { x: Math.round(q.x * 200) / 200, y: Math.round(q.y * 200) / 200 }), m = off(p.x + grab.x, p.y + grab.y, b.z + low + grab.up);
      if (m.d > REACH + Math.min(fu.w, fu.d) / 2) continue;
      // the board it is on holds it a little, so it does not flicker between two
      const score = Math.max(0, m.d - 0.006) - (here ? 0.02 : 0);
      if (!best || score < best.score - 1e-6 || (Math.abs(score - best.score) < 1e-6 && m.t < best.t)) best = { x: +p.x.toFixed(4), y: +p.y.toFixed(4), z: b.z, rot, on: host, score, t: m.t };
    }
  }
  if (best) { const { x, y, z, rot, on } = best; return { x, y, z, rot, on }; }
  if (sight.du > -1e-4 * L) return null;
  const g = at(grab.up), p = { x: Math.round((g.x - grab.x) * 100) / 100, y: Math.round((g.y - grab.y) * 100) / 100 };
  return f.rooms.some((r) => r.poly.length > 2 && pointInPoly(p, r.poly)) ? { ...p, z: 0, rot: fu.rot, on: null } : null;
}
