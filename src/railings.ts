// Railings (barandillas): a wall can be shown as a railing instead of going up to the ceiling. For a balcony or
// terrace they are set in one go: every outer side of the room gets the railing, the walls of the house stay.

import { roomTypeFromName } from './danish';
import { dist, pointInPoly, polyArea, projectOnSegment, splitWall, uid, wallDir, wallLen, wallNormal, type Floor, type Pt, type Rail, type RailColor, type RailStyle, type Room, type Wall } from './model';
import { detectRooms } from './rooms';

export const RAIL_STYLES: { id: RailStyle; label: string }[] = [
  { id: 'bars', label: 'Bars' }, { id: 'glass', label: 'Glass' }, { id: 'rails', label: 'Rails' },
  { id: 'wood', label: 'Wood' }, { id: 'parapet', label: 'Low wall' },
];
export const RAIL_COLORS: { id: RailColor; label: string; css: string }[] = [
  { id: 'black', label: 'Black', css: '#2a2b2e' }, { id: 'white', label: 'White', css: '#f3f1ec' }, { id: 'steel', label: 'Steel', css: '#b9bdc1' },
];
export const RAIL_HEIGHT = 1.1;
/** Thickness of the strip a railing stands on when it is made without a wall. */
const STRIP = 0.1;

export const newRail = (style: RailStyle, like?: Rail | null): Rail => ({ height: RAIL_HEIGHT, ...like, style });

const cross = (a: Pt, b: Pt) => a.x * b.y - a.y * b.x;
const along = (p: Pt, d: Pt, k: number): Pt => ({ x: p.x + d.x * k, y: p.y + d.y * k });

/** Where the lines p + s·d and q + t·e cross, or null when they run (almost) parallel. */
function meet(p: Pt, d: Pt, q: Pt, e: Pt): Pt | null {
  const k = cross(d, e);
  return Math.abs(k) < 0.1 ? null : along(p, d, cross({ x: q.x - p.x, y: q.y - p.y }, e) / k);
}

interface Edge {
  a: Pt; dir: Pt; out: Pt; len: number;
  /** Walls standing along this edge, with the stretch they cover (m from a). */
  walls: { w: Wall; from: number; to: number; outer: boolean }[];
  /** Stretches without a wall, open to the outside. */
  open: [number, number][];
}

function edgesOf(f: Floor, r: Room): Edge[] {
  const area = r.poly.reduce((s, p, i) => s + cross(p, r.poly[(i + 1) % r.poly.length]), 0);
  // what lies beyond an edge is indoors when it is another room, drawn or merely closed in by walls
  const others = [...f.rooms.filter((o) => o !== r).map((o) => o.poly), ...detectRooms(f).filter((p) => !sameSpace(p, r.poly))];
  const indoors = (p: Pt) => others.some((o) => pointInPoly(p, o));
  return r.poly.map((a, i) => {
    const b = r.poly[(i + 1) % r.poly.length], len = dist(a, b) || 1e-9;
    const dir = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    const out = area > 0 ? { x: dir.y, y: -dir.x } : { x: -dir.y, y: dir.x };
    const e: Edge = { a, dir, out, len, walls: [], open: [] };
    if (len < 0.05) return e;
    for (const w of f.walls) {
      if (wallLen(w) < 0.05 || Math.abs(cross(wallDir(w), dir)) > 0.1) continue;
      const at = (p: Pt) => (p.x - a.x) * dir.x + (p.y - a.y) * dir.y, off = (p: Pt) => (p.x - a.x) * out.x + (p.y - a.y) * out.y;
      const m = (off(w.a) + off(w.b)) / 2;
      if (Math.abs(m) > w.thickness / 2 + 0.2) continue;
      const from = Math.max(0, Math.min(at(w.a), at(w.b))), to = Math.min(len, Math.max(at(w.a), at(w.b)));
      if (to - from < Math.min(0.1, len / 2)) continue;
      const beyond = (k: number) => along(along(a, dir, from + (to - from) * k), out, m + w.thickness / 2 + 0.2);
      e.walls.push({ w, from, to, outer: ![0.2, 0.5, 0.8].some((k) => indoors(beyond(k))) });
    }
    let cur = 0;
    const gap = (to: number) => {
      if (to - cur > 0.3 && !indoors(along(along(a, dir, (cur + to) / 2), out, 0.3))) e.open.push([cur, to]);
    };
    for (const c of [...e.walls].sort((p, q) => p.from - q.from)) { gap(c.from); cur = Math.max(cur, c.to); }
    gap(len);
    return e;
  });
}

/** Whether a detected outline is the room itself (drawn outlines differ a little from detected ones). */
function sameSpace(p: Pt[], q: Pt[]): boolean {
  const c = (o: Pt[]) => o.reduce((s, v) => ({ x: s.x + v.x / o.length, y: s.y + v.y / o.length }), { x: 0, y: 0 });
  return (pointInPoly(c(p), q) || pointInPoly(c(q), p)) && polyArea(p) < polyArea(q) * 1.6;
}

/** What stands along the outer sides of a balcony: its railing, 'wall' for full walls, 'open' for nothing, or 'mixed'. */
export function railingOf(f: Floor, r: Room): Rail | 'wall' | 'open' | 'mixed' {
  const edges = edgesOf(f, r), outer = edges.flatMap((e) => e.walls.filter((c) => c.outer).map((c) => c.w));
  if (!outer.length) return 'open';
  const key = (w: Wall) => (w.rail ? JSON.stringify([w.rail.style, w.rail.height, w.rail.color ?? 'black']) : 'wall');
  if (outer.some((w) => key(w) !== key(outer[0])) || edges.some((e) => e.open.length)) return 'mixed';
  return outer[0].rail ?? 'wall';
}

/** Give the outer sides of a balcony a railing (null: full walls). Sides without a wall get one to stand on.
 *  Returns how many walls changed. */
export function setRailing(f: Floor, r: Room, rail: Rail | null): number {
  const edges = edgesOf(f, r), done = new Set<Wall>();
  // a side without a wall: the railing stands just outside the outline
  const line = (e: Edge) => along(e.a, e.out, STRIP / 2);
  if (rail) {
    const made: Wall[] = [];
    edges.forEach((e, i) => {
      const end = (at: number, next: Edge | undefined, atStart: boolean): Pt => {
        const p = along(line(e), e.dir, at);
        if (!next || (atStart ? at > 0.05 : at < e.len - 0.05)) return p;
        // to the corner with the railing on the next side, or up to the wall there
        const k = atStart ? next.len : 0;
        const c = next.walls.find((x) => Math.abs((atStart ? x.to : x.from) - k) < 0.3);
        const q = c ? meet(p, e.dir, c.w.a, wallDir(c.w)) : meet(p, e.dir, line(next), next.dir);
        return q && dist(p, q) < 0.6 ? q : p;
      };
      const n = edges.length;
      for (const [s, t] of e.open) made.push({ id: uid('w'), a: end(s, edges[(i + n - 1) % n], true), b: end(t, edges[(i + 1) % n], false), thickness: STRIP, exterior: true, rail: { ...rail } });
    });
    f.walls.push(...made);
    made.forEach((w) => done.add(w));
  }
  for (const e of edges) for (const c of e.walls) {
    if (!c.outer || (!rail && !c.w.rail)) continue;
    const w = rail ? alongside(f, c.w, e) : c.w;
    if (rail) w.rail = { ...rail }; else delete w.rail;
    done.add(w);
  }
  return done.size;
}

/** The part of a wall that runs along the balcony: a wall that carries on along the house is split where the house begins. */
function alongside(f: Floor, w: Wall, e: Edge): Wall {
  for (const at of [0, e.len]) {
    const corner = along(e.a, e.dir, at), pr = projectOnSegment(corner, w.a, w.b), L = wallLen(w);
    // split on the wall that meets it there, so the joint stays one point
    let t = pr.t, near = 0.45;
    for (const o of f.walls) {
      if (o === w || Math.abs(cross(wallDir(o), wallDir(w))) < 0.3) continue;
      const x = meet(w.a, wallDir(w), o.a, wallDir(o));
      if (!x || projectOnSegment(x, o.a, o.b).d > w.thickness || dist(x, corner) > near) continue;
      near = dist(x, corner); t = projectOnSegment(x, w.a, w.b).t;
    }
    if (t * L < 0.4 || (1 - t) * L < 0.4) continue;
    const rest = splitWall(f, w, t), mid = along(e.a, e.dir, e.len / 2);
    if (projectOnSegment(mid, rest.a, rest.b).d < projectOnSegment(mid, w.a, w.b).d - 1e-6) w = rest;
  }
  return w;
}

/** How far from the end of its line a railing stops: at the face of the wall it runs into, or 0. */
export function railInset(f: Floor, w: Wall, end: 'a' | 'b'): number {
  const p = w[end];
  let k = 0;
  for (const o of f.walls) {
    if (o === w || (o.rail && o.rail.style !== 'parapet') || (o.rail && w.rail?.style === 'parapet')) continue;
    if (projectOnSegment(p, o.a, o.b).d < 0.03) k = Math.max(k, o.thickness / 2);
  }
  return k;
}

/** Whether a railing meets another one at this end. */
export const railJoins = (f: Floor, w: Wall, end: 'a' | 'b') => f.walls.some((o) => o !== w && o.rail && projectOnSegment(w[end], o.a, o.b).d < 0.03);

/** Drawing on the plan: the strip it stands on, and the railing along its middle. */
export function railSvg(f: Floor, w: Wall, spans: [number, number][], selected: boolean): string {
  const L = wallLen(w), rail = w.rail!, d = wallDir(w), n = wallNormal(w), t = w.thickness / 2, solid = rail.style === 'parapet';
  const inA = railInset(f, w, 'a'), inB = railInset(f, w, 'b');
  const p = (u: number, k: number) => `${(w.a.x + d.x * u + n.x * k).toFixed(4)},${(w.a.y + d.y * u + n.y * k).toFixed(4)}`;
  const rect = (cls: string, u0: number, u1: number, k: number) => `<polygon class="${cls}" points="${p(u0, -k)} ${p(u1, -k)} ${p(u1, k)} ${p(u0, k)}"/>`;
  const x0 = inA || (railJoins(f, w, 'a') ? -t : 0), x1 = L - (inB || (railJoins(f, w, 'b') ? -t : 0));
  let s = rect(`wall-strip${solid ? ' solid' : ''}${selected ? ' sel' : ''}`, x0, x1, t);
  const k = Math.min(0.022, t), c = Math.min(0.036, t);
  for (const [a, b] of spans) {
    const u0 = Math.max(a, inA), u1 = Math.min(b, L - inB);
    if (u1 - u0 < 0.02) continue;
    if (solid) { s += rect('wall-parapet', a < 1e-3 ? x0 : u0, b > L - 1e-3 ? x1 : u1, t); continue; }
    s += rect(`wall-rail ${rail.style}`, u0, u1, k);
    const m = Math.max(1, Math.ceil((u1 - u0) / 1.3));
    for (let i = 0; i <= m; i++) { const u = u0 + ((u1 - u0) * i) / m; s += rect('wall-post', u - c, u + c, c); }
  }
  return `<g class="wall-railing">${s}</g>`;
}

/** Rooms that usually have a railing. */
export const isOutdoor = (r: Room) => r.type === 'deck' || roomTypeFromName(r.name) === 'deck';
