// Rooms that appear by themselves: when a wall is drawn (or pulled up to another one) and closes a space, that space
// becomes a room. A wall across a room divides it: the larger part stays the room it was, the rest is a new one.
// Only what the change closed counts, so a closed space without a room, or a room of any shape, stays as it is.

import { dist, pointInPoly, polyArea, projectOnSegment, uid, wallDir, wallLen, wallNormal, type Floor, type Pt, type Room, type Wall } from './model';
import { floorOf } from './floors';
import { isOutdoor } from './railings';
import { labelRegions, loopPolygon, rasterizeWalls, solidCells, traceLoops, type Grid } from './rooms';

/** Smaller (m²) or narrower (m, about) than this is a gap between walls, not a room. */
const MIN_AREA = 0.5, MIN_WIDTH = 0.25;

/** Add the rooms that the walls of a floor close in now and did not `before`. `rail`: it was a railing that was drawn. */
export function roomsFromWalls(f: Floor, before: Wall[], rail = false): Room[] {
  const g = rasterizeWalls(f);
  if (!g) return [];
  const { labels, count } = labelRegions(g);
  const old = labelRegions({ ...g, solid: solidCells(g, before) }).labels;

  // the closed regions, and which closed region each was (part of) before
  const size = new Int32Array(count + 1), at = new Int32Array(count + 1);
  const was = Array.from({ length: count + 1 }, () => new Map<number, number>());
  labels.forEach((l, k) => { if (l > 0) { size[l]++; at[l] = k; was[l].set(old[k], (was[l].get(old[k]) ?? 0) + 1); } });
  const cell = g.res * g.res;
  const spaces: number[] = [];
  for (let l = 1; l <= count; l++) if (size[l] * cell >= MIN_AREA && roomy(outline(g, (k) => labels[k] === l, []))) spaces.push(l);
  const from = new Map(spaces.map((l) => [l, [...was[l]].filter(([o]) => o > 0).sort((a, b) => b[1] - a[1])[0]]));
  const closed = new Set(spaces.filter((l) => {
    const o = from.get(l);
    if (!o || o[1] < size[l] * 0.1) return true; // it was open
    return spaces.some((m) => m !== l && from.get(m)?.[0] === o[0]); // it was one with another
  }));
  if (!closed.size) return [];

  const centre = (k: number): Pt => ({ x: g.ox + ((k % g.w) + 0.5) * g.res, y: g.oy + (Math.floor(k / g.w) + 0.5) * g.res });
  const islands = spaces.map((l) => ({ l, p: centre(at[l]) }));
  const shape = (mask: (k: number) => boolean) => outline(g, mask, islands.filter((x) => !mask(at[x.l])).map((x) => x.p));

  // how much of each region the rooms there cover
  const cover = f.rooms.map((r) => {
    const cells = new Uint8Array(g.w * g.h), by = new Map<number, number>();
    if (r.poly.length > 2) labels.forEach((l, k) => { if (l && pointInPoly(centre(k), r.poly)) { cells[k] = 1; by.set(l, (by.get(l) ?? 0) + 1); } });
    return { r, cells, by };
  });
  const made: Room[] = [];
  const add = (poly: Pt[], like?: Room) => {
    const outdoor = like ? isOutdoor(like) : rail;
    const r: Room = { id: uid('r'), name: freeName(f, outdoor ? 'Balcony' : 'Room'), type: outdoor ? 'deck' : 'other', poly };
    if (like) inherit(f, like, r);
    f.rooms.push(r);
    made.push(r);
  };

  for (const l of closed) {
    const covered = cover.reduce((s, c) => s + (c.by.get(l) ?? 0), 0);
    if (covered < size[l] * 0.2) add(shape((k) => labels[k] === l));
  }
  // a railing in a room stands around a stairwell or on a step: it is still one room
  if (rail) return made;
  for (const { r, cells, by } of cover) {
    if (![...closed].some((l) => by.has(l))) continue;
    const total = [...by.values()].reduce((s, n) => s + n, 0);
    const parts: { poly: Pt[]; closed: boolean }[] = [];
    for (const [l, n] of by) {
      if (l < 0) {
        // the part of the room that no walls close in, which can be in pieces
        for (const piece of pieces(g, (k) => labels[k] < 0 && cells[k] === 1)) parts.push({ poly: shape((k) => piece[k] === 1), closed: false });
        continue;
      }
      const mostly = cover.every((c) => (c.by.get(l) ?? 0) <= n);
      // the edge of a room that was drawn a bit into the next one
      if (!mostly && n < total * 0.25) continue;
      parts.push({ poly: shape(n > size[l] * 0.9 ? (k) => labels[k] === l : (k) => labels[k] === l && cells[k] === 1), closed: closed.has(l) });
    }
    const real = parts.filter((p) => polyArea(p.poly) >= MIN_AREA && roomy(p.poly)).sort((a, b) => polyArea(b.poly) - polyArea(a.poly));
    if (real.length < 2 || !real.some((p) => p.closed)) continue;
    const lines = r.poly;
    r.poly = onFaces(f, real[0].poly, lines);
    for (const p of real.slice(1)) add(onFaces(f, p.poly, lines), r);
  }
  return made;

  /** The outline of a set of cells, on the faces of the walls. `inner`: spaces that may lie inside it. */
  function outline(g: Grid, mask: (k: number) => boolean, inner: Pt[]): Pt[] {
    const [first, ...rest] = traceLoops((i, j) => mask(j * g.w + i), g.w, g.h).map((l) => loopPolygon(g, l));
    if (!first) return [];
    const holes = rest.filter((h) => h.length > 2 && inner.some((p) => pointInPoly(p, h)));
    return holes.reduce((poly, h) => cutOut(poly, onFaces(f, h)), onFaces(f, first));
  }
}

/** Wide enough to be a room. */
function roomy(poly: Pt[]): boolean {
  const round = poly.reduce((s, p, i) => s + dist(p, poly[(i + 1) % poly.length]), 0);
  return poly.length > 2 && (2 * polyArea(poly)) / round >= MIN_WIDTH;
}

function freeName(f: Floor, base: string): string {
  const taken = new Set(f.rooms.map((r) => r.name));
  if (base !== 'Room' && !taken.has(base)) return base;
  let n = base === 'Room' ? f.rooms.length + 1 : 2;
  while (taken.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

/** A part of a room that was divided keeps its floor the paint on its walls and its ceiling. */
function inherit(f: Floor, from: Room, to: Room) {
  to.floor = floorOf(from);
  if (from.paint) to.paint = from.paint;
  if (from.ceiling) to.ceiling = from.ceiling;
  for (const w of f.walls) for (const side of ['+', '-']) {
    const own = w.paint?.[side + from.id];
    if (own) w.paint = { ...w.paint, [side + to.id]: own };
  }
}

/** The connected pieces of a set of cells. */
function pieces(g: Grid, mask: (k: number) => boolean): Uint8Array[] {
  const seen = new Uint8Array(g.w * g.h), out: Uint8Array[] = [];
  for (let s = 0; s < seen.length; s++) {
    if (seen[s] || !mask(s)) continue;
    const piece = new Uint8Array(seen.length), stack = [s];
    let n = 0;
    seen[s] = 1;
    while (stack.length) {
      const k = stack.pop()!, i = k % g.w;
      piece[k] = 1; n++;
      for (const q of [i > 0 ? k - 1 : -1, i < g.w - 1 ? k + 1 : -1, k - g.w, k + g.w]) if (q >= 0 && q < seen.length && !seen[q] && mask(q)) { seen[q] = 1; stack.push(q); }
    }
    if (n * g.res * g.res >= MIN_AREA) out.push(piece);
  }
  return out;
}

/** An outline with a hole in it, as one line that goes in to the hole, around it and back. */
function cutOut(poly: Pt[], hole: Pt[]): Pt[] {
  const turn = (q: Pt[]) => Math.sign(q.reduce((s, p, i) => { const n = q[(i + 1) % q.length]; return s + p.x * n.y - n.x * p.y; }, 0));
  const h = turn(poly) === turn(hole) ? [...hole].reverse() : hole;
  let near = Infinity, a = 0, b = 0;
  poly.forEach((p, i) => h.forEach((q, j) => { const d = dist(p, q); if (d < near) { near = d; a = i; b = j; } }));
  return [...poly.slice(0, a + 1), ...h.slice(b), ...h.slice(0, b + 1), ...poly.slice(a)].map((p) => ({ ...p }));
}

interface Line { p: Pt; d: Pt }

/** Put an outline traced on the grid exactly on the faces of the walls, or on the edges of `lines` where there is no wall. */
function onFaces(f: Floor, poly: Pt[], lines: Pt[] = []): Pt[] {
  const faces: { a: Pt; b: Pt }[] = [];
  for (const w of f.walls) {
    if (wallLen(w) < 0.05) continue;
    const n = wallNormal(w), t = w.thickness / 2, d = wallDir(w);
    for (const k of [t, -t]) faces.push({ a: { x: w.a.x + n.x * k - d.x * t, y: w.a.y + n.y * k - d.y * t }, b: { x: w.b.x + n.x * k + d.x * t, y: w.b.y + n.y * k + d.y * t } });
  }
  const edges = lines.map((a, i) => ({ a, b: lines[(i + 1) % lines.length] })).filter((s) => dist(s.a, s.b) > 0.05);
  const lineOf = (p: Pt, q: Pt, among: { a: Pt; b: Pt }[]): Line | null => {
    const L = dist(p, q), u = { x: (q.x - p.x) / L, y: (q.y - p.y) / L };
    let best: Line | null = null, miss = 0.1;
    for (const { a, b } of among) {
      const l = dist(a, b), d = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
      if (Math.abs(u.x * d.y - u.y * d.x) > (L < 0.6 ? 0.3 : 0.12)) continue;
      const off = (z: Pt) => Math.abs((z.x - a.x) * d.y - (z.y - a.y) * d.x);
      const m = Math.max(off(p), off(q));
      if (m < miss && projectOnSegment({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, a, b).d < 0.12) { miss = m; best = { p: a, d }; }
    }
    return best;
  };
  const sides: { p: Pt; q: Pt; on: Line }[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], L = dist(p, q);
    if (L < 1e-6) return;
    const on = L < 0.12 ? null : lineOf(p, q, faces) ?? lineOf(p, q, edges);
    // a short bit that lies on nothing is a corner that the grid cut off
    if (on || L > 0.25) sides.push({ p, q, on: on ?? { p, d: { x: (q.x - p.x) / L, y: (q.y - p.y) / L } } });
  });
  const foot = (z: Pt, { p, d }: Line): Pt => { const s = (z.x - p.x) * d.x + (z.y - p.y) * d.y; return { x: p.x + d.x * s, y: p.y + d.y * s }; };
  const out: Pt[] = [];
  sides.forEach((s, i) => {
    const prev = sides[(i - 1 + sides.length) % sides.length], u = prev.on, v = s.on;
    const den = u.d.x * v.d.y - u.d.y * v.d.x, a = foot(prev.q, u), b = foot(s.p, v);
    if (Math.abs(den) > 0.03) {
      const k = ((v.p.x - u.p.x) * v.d.y - (v.p.y - u.p.y) * v.d.x) / den, x = { x: u.p.x + u.d.x * k, y: u.p.y + u.d.y * k };
      if (Math.min(dist(x, prev.q), dist(x, s.p)) < 0.6) { out.push(x); return; }
    } else if (dist(foot(b, u), b) < 0.02) return; // the same line goes on
    out.push(a, b);
  });
  const area = polyArea(poly), now = polyArea(out);
  if (out.length < 3 || Math.abs(now - area) > Math.max(0.3, area * 0.15)) return poly;
  return out.map((p) => ({ x: +p.x.toFixed(3), y: +p.y.toFixed(3) }));
}
