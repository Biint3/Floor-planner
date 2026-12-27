// Kitchen units line up: the back goes against the wall, the sides against the next unit or into the
// corner, and away from the walls (an island) against each other. Corner wardrobes go into corners the same
// way, and against other wardrobes; corner sofas, sauna and reading benches only go into corners and against walls.

import { isHob } from './surfaces';
import { goesInCorner, isCornerBench, isCornerSofa, isReadingBench } from './corners';
import { DEF } from './furniture';
import type { Floor, Furniture, Pt } from './model';
import { isCornerUnit, isUnit } from './units';
import { isWardrobe } from './wardrobes';

export interface Placed { x: number; y: number; rot: number }
type Item = Pick<Furniture, 'kind' | 'w' | 'd'> & { id?: string; z?: number; rot?: number };

/** Built-in pieces from before the single units that stand in the same row. */
const ROW = new Set(['fridge', 'stove', 'kitchen-tall']);
const BESIDE = new Set([...ROW, 'kitchen-run', 'utility-counter', 'dishwasher', 'washer', 'dryer']);
/** Pieces that line up by themselves when they are placed or dragged. */
export const linesUp = (kind: string) => (isUnit(kind) && !DEF[kind]?.onTop) || ROW.has(kind) || goesInCorner(kind);

const WALL_GAP = 0.005;
/** How near an end has to be to a corner or a neighbour to close the gap (m). */
const PULL = 0.12;

/** Heights a piece takes up. A complete kitchen counter has its wall cabinets with it. */
const span = (i: Item): [number, number] => { const z = i.z ?? DEF[i.kind]?.z ?? 0; return i.kind === 'kitchen-run' ? [0, 2.2] : [z, z + (DEF[i.kind]?.h ?? 0.9)]; };
const axes = (rot: number) => { const a = (rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { x: { x: c, y: s }, y: { x: -s, y: c } }; };
const at = (o: Pt, a: ReturnType<typeof axes>, u: number, v: number): Pt => ({ x: o.x + a.x.x * u + a.y.x * v, y: o.y + a.x.y * u + a.y.y * v });
const box = (o: Pt & { rot: number }, w: number, d: number): Pt[] => { const a = axes(o.rot); return [at(o, a, -w / 2, -d / 2), at(o, a, w / 2, -d / 2), at(o, a, w / 2, d / 2), at(o, a, -w / 2, d / 2)]; };

/** Extent along x of the part of a convex outline between y = lo and y = hi. */
function extent(poly: Pt[], lo: number, hi: number): [number, number] | null {
  let min = Infinity, max = -Infinity;
  const put = (x: number) => { min = Math.min(min, x); max = Math.max(max, x); };
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    if (p.y >= lo && p.y <= hi) put(p.x);
    for (const y of [lo, hi]) if ((p.y - y) * (q.y - y) < 0) put(p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y));
  });
  return min < max ? [min, max] : null;
}

/** Where a piece held at `p` lines up, or null when nothing is within `reach` metres. */
export function lineUp(f: Floor, it: Item, p: Pt, reach: number): Placed | null {
  const [z0, z1] = span(it), { w, d } = it;
  const alone = isCornerSofa(it.kind) || isCornerBench(it.kind) || isReadingBench(it.kind), cornered = goesInCorner(it.kind);
  const row = f.furniture.filter((o) => o.id !== it.id && (alone ? false : cornered ? isWardrobe(o.kind) : BESIDE.has(o.kind) || (isUnit(o.kind) && !DEF[o.kind]?.onTop)));
  const beside = (o: Furniture) => { const [a, b] = span(o); return a < z1 - 0.01 && b > z0 + 0.01; };
  const near = row.filter(beside), stack = row.filter((o) => !beside(o)).map((o) => box(o, o.w, o.d));
  const others = near.map((o) => box(o, o.w, o.d));
  const walls = f.walls.map((k) => {
    const L = Math.hypot(k.b.x - k.a.x, k.b.y - k.a.y) || 1, t = { x: (k.b.x - k.a.x) / L, y: (k.b.y - k.a.y) / L }, h = k.thickness / 2;
    return { k, L, t, poly: [[k.a, 1], [k.b, 1], [k.b, -1], [k.a, -1]].map(([q, s]) => ({ x: (q as Pt).x - t.y * h * (s as number), y: (q as Pt).y + t.x * h * (s as number) })) };
  });

  let best: { to: Placed; score: number } | null = null;
  const offer = (to: Placed, extra = 0) => {
    const far = Math.hypot(to.x - p.x, to.y - p.y);
    if (far > reach) return;
    // at a corner, keep the way it is turned
    const turned = Math.abs(((to.rot - (it.rot ?? 0) + 540) % 360) - 180) > 1 ? 0.12 : 0;
    if (!best || far + turned + extra < best.score - 1e-6) best = { to, score: far + turned + extra };
  };

  for (const { k, L, t } of walls) {
    // n points from the wall to the piece, `right` is the piece's right-hand side
    const side = (p.x - k.a.x) * -t.y + (p.y - k.a.y) * t.x < 0 ? -1 : 1, n = { x: -t.y * side, y: t.x * side }, right = { x: n.y, y: -n.x };
    const o = right.x * t.x + right.y * t.y > 0 ? k.a : k.b, h = k.thickness / 2;
    const local = (q: Pt): Pt => ({ x: (q.x - o.x) * right.x + (q.y - o.y) * right.y, y: (q.x - o.x) * n.x + (q.y - o.y) * n.y - h });
    const taken: { a: number; b: number; wall: boolean }[] = [];
    for (const v of walls) { const e = v.k !== k && extent(v.poly.map(local), 0.02, d - 0.02); if (e) taken.push({ a: e[0] - WALL_GAP, b: e[1] + WALL_GAP, wall: true }); }
    for (const q of others) { const e = extent(q.map(local), 0.02, d - 0.02); if (e) taken.push({ a: e[0], b: e[1], wall: false }); }
    taken.sort((a, b) => a.a - b.a);
    const want = local(p).x;
    // in line with what is above or below: a hood over the hob, a wall cabinet over its base cabinet
    const lines = stack.flatMap((q) => { const e = extent(q.map(local), 0.02, d - 0.02); return e ? [(e[0] + e[1]) / 2, e[0] + w / 2, e[1] - w / 2] : []; });
    let lo = -Infinity, loWall = false;
    for (const next of [...taken, { a: Infinity, b: Infinity, wall: false }]) {
      const hi = next.a;
      if (hi - lo >= w - 0.002) {
        const first = lo + w / 2, last = Math.max(first, hi - w / 2);
        let s = Math.max(first, Math.min(last, want));
        const dl = s - first, dr = last - s;
        if (Math.min(dl, dr) < PULL) s = dl <= dr ? first : last;
        else s = lines.filter((v) => v >= first && v <= last && Math.abs(v - s) < PULL).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0] ?? s;
        // a corner unit has its long side on the left
        const corner = (cornered || isCornerUnit(it.kind)) && !(loWall && s - first < 1e-6) ? 0.7 : 0;
        if (s > -0.001 && s < L + 0.001) {
          const v = h + d / 2 + WALL_GAP;
          offer({ x: o.x + right.x * s + n.x * v, y: o.y + right.y * s + n.y * v, rot: (Math.atan2(-n.x, n.y) * 180) / Math.PI }, corner);
        }
      }
      if (next.b > lo) { lo = next.b; loWall = next.wall; }
    }
  }
  if (!best) for (const o of near) {
    const a = axes(o.rot), back = (d - o.d) / 2;
    const tries: [number, number, number][] = [[-(o.w + w) / 2, back, 0], [(o.w + w) / 2, back, 0], [0, -(o.d + d) / 2, 180], [(o.w - w) / 2, -(o.d + d) / 2, 180], [(w - o.w) / 2, -(o.d + d) / 2, 180]];
    for (const [u, v, turn] of tries) {
      const to = { ...at(o, a, u, v), rot: o.rot + turn }, mine = box(to, w - 0.01, d - 0.01);
      if (![...others, ...walls.map((q) => q.poly)].some((q) => overlap(mine, q))) offer(to);
    }
  }
  const found = best as { to: Placed } | null;
  return found && { x: +found.to.x.toFixed(4), y: +found.to.y.toFixed(4), rot: ((+found.to.rot.toFixed(1) % 360) + 360) % 360 };
}

function overlap(a: Pt[], b: Pt[]): boolean {
  for (const poly of [a, b]) for (let i = 0; i < 4; i++) {
    const p = poly[i], q = poly[(i + 1) % 4], nx = q.y - p.y, ny = p.x - q.x;
    const A = a.map((r) => r.x * nx + r.y * ny), B = b.map((r) => r.x * nx + r.y * ny);
    if (Math.max(...A) <= Math.min(...B) || Math.max(...B) <= Math.min(...A)) return false;
  }
  return true;
}

/** Where a copy goes: next to the original, on its right or else its left. */
export function nextTo(f: Floor, fu: Furniture): Placed | null {
  if (!linesUp(fu.kind)) return null;
  const a = axes(fu.rot), copy = { ...fu, id: undefined };
  for (const s of [1, -1]) {
    const to = lineUp(f, copy, at(fu, a, s * fu.w, 0), 0.15);
    if (to) return to;
  }
  return null;
}

/** Changes the width with the left side staying where it is, then closes up to the neighbours. */
export function setWidth(f: Floor, fu: Furniture, w: number) {
  // a hob has nothing beside it to stay against: it grows to both sides
  const p = at(fu, axes(fu.rot), isHob(fu.kind) ? 0 : (w - fu.w) / 2, 0);
  fu.w = w;
  Object.assign(fu, (linesUp(fu.kind) && lineUp(f, fu, p, 0.45)) || p);
}
