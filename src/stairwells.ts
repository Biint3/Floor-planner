// Stairs join two floors: they stand on one, and come up through an opening in the floor above. The opening is not
// stored: it is worked out from the stairs, so it moves, turns, grows and goes with them.
// The model of the opening in 3D (the hole and the railing around it) is in three-stairwells.ts.

import { dist, lerp, pointInPoly, projectOnSegment, wallDir, type Floor, type Furniture, type Project, type Pt } from './model';
import { store } from './store';
import { flightWidth, isStairs, stairArrow, stairLayout } from './structure';

/** Thickness of the floor between two storeys (m). */
export const SLAB = 0.25;

/** How high stairs on this floor climb when they have no height of their own: to the floor above, or to the ceiling of the top floor. */
export const climb = (p: Project, i: number) => p.floors[i].height + (p.floors[i + 1] ? SLAB : 0);

export interface Well {
  /** The stairs, on the floor below. */
  stairs: Furniture;
  /** The floor they stand on. */
  from: Floor;
  /** Outline of the opening. */
  poly: Pt[];
  /** The same as convex shapes. */
  parts: Pt[][];
  /** Which edges of the outline (from point i to the next) you step off at. */
  exits: number[];
}

/** The openings that the stairs of the floor below make in floor `i`. */
export function wellsIn(p: Project, i: number): Well[] {
  const from = p.floors[i - 1];
  if (!from || !p.floors[i]) return [];
  // a few steps up to a platform stay under the ceiling
  return from.furniture.filter((f) => isStairs(f.kind) && (f.h ?? Infinity) > from.height - 0.3).map((stairs) => ({ stairs, from, ...outline(stairs) }));
}

/** The openings in this floor of the open project. */
export const wellsOf = (f: Floor): Well[] => wellsIn(store.project, store.project.floors.findIndex((x) => x.id === f.id));

function outline(f: Furniture): Pick<Well, 'poly' | 'parts' | 'exits'> {
  const x0 = -f.w / 2, x1 = f.w / 2, y0 = -f.d / 2, y1 = f.d / 2, P = (x: number, y: number): Pt => ({ x, y });
  let poly = [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], parts = [poly], exits = [0];
  if (f.kind === 'stairs-spiral') {
    const R = Math.min(f.w, f.d) / 2, n = 24;
    poly = Array.from({ length: n }, (_, i) => P(Math.sin((i / n) * 2 * Math.PI) * R, -Math.cos((i / n) * 2 * Math.PI) * R));
    parts = [poly];
    const { steps } = stairLayout(f), last = steps.slice(-3).flatMap((s) => [...s.l, ...s.r]);
    exits = poly.flatMap((a, i) => { const m = lerp(a, poly[(i + 1) % n], 0.5); return last.some((q) => dist(m, q) < R * 0.24) ? [i] : []; });
  } else if (f.kind === 'stairs-l') {
    const k = flightWidth(f), m = f.stairs?.turn === 'left' ? -1 : 1, q = (x: number, y: number) => P(x * m, y);
    poly = [q(x0, y0), q(x1, y0), q(x1, y0 + k), q(x0 + k, y0 + k), q(x0 + k, y1), q(x0, y1)];
    parts = [[q(x0, y0), q(x0 + k, y0), q(x0 + k, y1), q(x0, y1)], [q(x0 + k, y0), q(x1, y0), q(x1, y0 + k), q(x0 + k, y0 + k)]];
    exits = [1];
  } else if (f.kind === 'stairs-u') {
    // up on one side and back: off at the front, over the width of the second flight
    const s = f.stairs?.turn === 'left' ? -1 : 1, q = (x: number, y: number) => P(x * s, y);
    poly = [q(x0, y0), q(x1, y0), q(x1, y1), q(x1 - flightWidth(f), y1), q(x0, y1)];
    parts = [[q(x0, y0), q(x1, y0), q(x1, y1), q(x0, y1)]];
    exits = [2];
  }
  const a = (f.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const place = (l: Pt[]) => l.map((v) => P(f.x + v.x * c - v.y * s, f.y + v.x * s + v.y * c));
  return { poly: place(poly), parts: parts.map(place), exits };
}

/** The stretches of a line that lie inside one of the outlines, as fractions of it. */
export function within(a: Pt, b: Pt, polys: Pt[][]): [number, number][] {
  const cuts = [0, 1], d = { x: b.x - a.x, y: b.y - a.y };
  for (const poly of polys) poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], e = { x: q.x - p.x, y: q.y - p.y }, k = d.x * e.y - d.y * e.x;
    if (Math.abs(k) < 1e-9) return;
    const t = ((p.x - a.x) * e.y - (p.y - a.y) * e.x) / k, u = ((p.x - a.x) * d.y - (p.y - a.y) * d.x) / k;
    if (t > 0 && t < 1 && u >= -1e-6 && u <= 1 + 1e-6) cuts.push(t);
  });
  cuts.sort((x, y) => x - y);
  const out: [number, number][] = [];
  for (let i = 1; i < cuts.length; i++) {
    const m = lerp(a, b, (cuts[i - 1] + cuts[i]) / 2);
    if (cuts[i] - cuts[i - 1] < 1e-6 || !polys.some((o) => pointInPoly(m, o))) continue;
    if (out.length && cuts[i - 1] - out[out.length - 1][1] < 1e-6) out[out.length - 1][1] = cuts[i]; else out.push([cuts[i - 1], cuts[i]]);
  }
  return out;
}

/** Clear of the edge of the opening. */
const OFF = 0.03;
/** A wall or railing this near an edge guards it (m from its face). */
const NEAR = 0.3;

/** Where a railing stands around an opening: on every side with floor next to it, except where a wall or a railing
 *  stands already and where you step off. */
export function guardOf(f: Floor, w: Well): [Pt, Pt][] {
  if (w.stairs.stairs?.guard === false) return [];
  const n = w.poly.length, area = w.poly.reduce((s, p, i) => { const q = w.poly[(i + 1) % n]; return s + p.x * q.y - q.x * p.y; }, 0), side = area > 0 ? 1 : -1;
  const rooms = f.rooms.map((r) => r.poly).filter((p) => p.length > 2);
  const lines = w.poly.map((a, i) => {
    const b = w.poly[(i + 1) % n], L = dist(a, b) || 1, u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L }, out = { x: u.y * side, y: -u.x * side };
    const at = (k: number, off: number): Pt => ({ x: a.x + u.x * k + out.x * off, y: a.y + u.y * k + out.y * off });
    const taken = (k: number, off = OFF, near = NEAR) => f.walls.some((x) => { const d = wallDir(x); return Math.abs(d.x * u.y - d.y * u.x) < 0.2 && projectOnSegment(at(k, off), x.a, x.b).d < x.thickness / 2 + near; });
    return { L, at, taken };
  });
  // a wall right behind the top step: you turn off beside it, so the railing leaves a gap there
  const shut = w.exits.length === 1 && [0.3, 0.5, 0.7].every((k) => { const e = lines[w.exits[0]]; return !rooms.some((r) => pointInPoly(e.at(e.L * k, 0.45), r)) || [0.15, 0.4].some((off) => e.taken(e.L * k, off, 0.15)); });
  const out: [Pt, Pt][] = [];
  lines.forEach((e, i) => {
    if (w.exits.includes(i)) return;
    const from = shut && w.exits[0] === (i + n - 1) % n ? 0.9 : 0, to = shut && w.exits[0] === (i + 1) % n ? 0.9 : 0;
    // the ends meet the railing on the next side, just outside the corner
    const reach = (j: number) => (w.poly.length > 8 || w.exits.includes((j + n) % n) ? 0 : OFF);
    const lo = from || -reach(i - 1), hi = e.L - (to || -reach(i + 1));
    const k = Math.max(1, Math.round((hi - lo) / 0.05));
    let start: number | null = null;
    for (let j = 0; j <= k; j++) {
      const s = lo + ((hi - lo) * j) / k, m = Math.max(0, Math.min(e.L, s)), free = !e.taken(m) && [0.05, 0.35].some((k) => rooms.some((r) => pointInPoly(e.at(m, k), r))); // there may be a gap between two rooms
      if (free) start ??= s;
      if (start !== null && (!free || j === k)) { const end = free ? s : s - (hi - lo) / k; if (end - start > 0.04) out.push([e.at(start, OFF), e.at(end, OFF)]); start = null; }
    }
  });
  return out;
}

const n3 = (v: number) => +v.toFixed(3);

/** An opening in the plan of the floor above, over the drawing of the stairs in it (`pic`, in their own frame): the way
 *  down, and the railing. */
export function wellSvg(f: Floor, w: Well, pic: string): string {
  const s = w.stairs, pts = w.poly.map((p) => `${n3(p.x)},${n3(p.y)}`).join(' '), at = `transform="translate(${s.x} ${s.y}) rotate(${s.rot})"`;
  // darker the further down
  const steps = stairLayout(s).steps, deep = steps.map((k, i) => `<polygon class="well-step" points="${k.poly.map((p) => `${n3(p.x)},${n3(p.y)}`).join(' ')}" fill-opacity="${n3(0.6 * (1 - (i + 1) / steps.length))}"/>`).join('');
  return `<g class="well" data-well="${s.id}"><title>Stairs from ${esc(w.from.name)}. Double-click to go to them.</title><polygon class="well-hole" points="${pts}"/><g class="well-pic" ${at}>${pic}</g><g ${at}>${deep}</g><polygon class="well-edge" points="${pts}"/><g class="fu" ${at}>${stairArrow(s, true)}</g>${guardOf(f, w).map(([a, b]) => `<line class="well-guard" x1="${n3(a.x)}" y1="${n3(a.y)}" x2="${n3(b.x)}" y2="${n3(b.y)}"/>`).join('')}</g>`;
}
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
