// Structural elements: columns, beams and stairs. Their sizes for the catalogue, how the steps of each kind of
// stairs lie, and their symbols in the plan. The 3D models (furn/structure.ts) are built on the same steps.
// Local frame as in furniture.ts: centred, width along x. Stairs start at the front (y = +d/2) and go up
// towards the back; one that turns is laid out turning right and mirrored for a left turn.

import { areaFloor, floorFill } from './floors';
import type { FurnitureDef } from './furniture';
import type { Furniture, Pt, StairOpts } from './model';

export const STRUCTURE_CAT = 'Structure';

const col = (kind: string, label: string, da: string, w = 0.2): FurnitureDef => ({ kind, label, da, w, d: w, h: 2.6, cat: STRUCTURE_CAT });
const stair = (kind: string, label: string, da: string, w: number, d: number): FurnitureDef => ({ kind, label, da, w, d, h: 2.8, cat: STRUCTURE_CAT });
export const STRUCTURE: FurnitureDef[] = [
  col('column', 'Square column', 'Søjle, firkantet'),
  col('column-round', 'Round column', 'Søjle, rund'),
  col('column-oct', 'Octagonal column', 'Søjle, ottekantet'),
  col('column-steel', 'Steel H-column', 'Stålsøjle (HEB)', 0.16),
  { kind: 'beam', label: 'Ceiling beam', da: 'Loftsbjælke', w: 3, d: 0.2, h: 0.2, cat: STRUCTURE_CAT, ceiling: true },
  { kind: 'beam-log', label: 'Log beam', da: 'Rundtømmerbjælke', w: 3, d: 0.24, h: 0.22, cat: STRUCTURE_CAT, ceiling: true },
  stair('stairs', 'Straight stairs', 'Ligeløbstrappe', 1.0, 2.8),
  stair('stairs-l', 'L-shaped stairs', 'Kvartsvingstrappe', 2.4, 2.4),
  stair('stairs-u', 'U-shaped stairs', 'U-trappe', 2.0, 2.5),
  stair('stairs-spiral', 'Spiral stairs', 'Spindeltrappe', 1.6, 1.6),
  { kind: 'terrace-steps', label: 'Terrace steps', da: 'Terrassetrappe', w: 2.4, d: 0.72, h: 0.3, cat: STRUCTURE_CAT },
  { kind: 'floor-area', label: 'Floor area', da: 'Gulvfelt', w: 2.4, d: 1.8, h: 0.01, cat: STRUCTURE_CAT },
];
export const isColumn = (kind: string) => kind === 'column' || kind.startsWith('column-');
/** Lies against the ceiling, as long as its width; its own height `h` is how far it comes down. */
export const isBeam = (kind: string) => kind === 'beam' || kind === 'beam-log';
export const isStairs = (kind: string) => kind === 'stairs' || kind.startsWith('stairs-');
/** Wide steps from a terrace down to the ground (terrace.ts): their back lies against its edge. */
export const isTerraceSteps = (kind: string) => kind === 'terrace-steps';
/** A part of a room with a floor of its own (`floor`), such as tiles around a stove. It lies flat, under everything. */
export const isFloorArea = (kind: string) => kind === 'floor-area';
/** Part of the building, not furniture: it stays when furniture is hidden, cleared or arranged again. */
export const isStructure = (kind: string) => isColumn(kind) || isBeam(kind) || isStairs(kind) || isTerraceSteps(kind) || isFloorArea(kind);
/** Short names of the kinds, for the panel that switches between them. */
export const COLUMN_TYPES: [string, string][] = [['column', 'Square'], ['column-round', 'Round'], ['column-oct', 'Octagonal'], ['column-steel', 'Steel H']];
export const STAIR_TYPES: [string, string][] = [['stairs', 'Straight'], ['stairs-l', 'L-shape'], ['stairs-u', 'U-shape'], ['stairs-spiral', 'Spiral']];

// ---------------------------------------------------------------- stairs

type Stair = Pick<Furniture, 'kind' | 'w' | 'd' | 'h' | 'stairs' | 'floor'>;
export const STEPS = { min: 3, max: 30 };
/** Height a flight climbs when nothing is known about the floor. */
const RISE = 2.6;

export const turns = (kind: string) => isStairs(kind) && kind !== 'stairs';
export const hasCorner = (kind: string) => kind === 'stairs-l' || kind === 'stairs-u';
export const stepCount = (f: Stair, floorHeight = RISE) =>
  Math.max(STEPS.min, Math.min(STEPS.max, Math.round(f.stairs?.steps ?? (f.h ?? floorHeight) / 0.18)));
/** Width of the flights of stairs with a corner. */
export function flightWidth(f: Stair): number {
  const most = f.kind === 'stairs-u' ? Math.min(f.w / 2 - 0.02, f.d - 0.3) : Math.min(f.w, f.d) - 0.3;
  return Math.max(0.2, Math.min(most, f.stairs?.flight ?? (f.kind === 'stairs-u' ? f.w / 2 - 0.05 : 0.9)));
}
/** Side of the handrail when nothing is picked: the open side of a straight flight, the inside of a turn, the outside of a spiral. */
export const railSide = (f: Stair): NonNullable<StairOpts['rail']> =>
  f.stairs?.rail ?? (f.kind === 'stairs-spiral' ? 'both' : turns(f.kind) && f.stairs?.turn === 'left' ? 'left' : 'right');

export interface Step {
  /** Outline of the tread. */
  poly: Pt[];
  /** Its front edge, where the riser stands. */
  front: [Pt, Pt];
  /** Points of the left and right edge (going up) that a handrail passes over. */
  l: Pt[];
  r: Pt[];
  kind: 'step' | 'landing' | 'winder';
}
export interface StairLayout {
  steps: Step[];
  /** Straight runs: from the front of the first tread to the back of the last. */
  flights: { a: Pt; b: Pt; width: number; from: number; to: number }[];
  /** The line you walk, going up. */
  walk: Pt[];
  /** Depth of a tread along that line. */
  going: number;
}

const P = (x: number, y: number): Pt => ({ x, y });

export function stairLayout(f: Stair, floorHeight?: number): StairLayout {
  const n = stepCount(f, floorHeight), { w, d } = f, x0 = -w / 2, y0 = -d / 2;
  const steps: Step[] = [], flights: StairLayout['flights'] = [];
  let walk: Pt[] = [], going = d / n;
  /** `k` treads from a to b (centre line), `wd` wide. */
  const run = (a: Pt, b: Pt, wd: number, k: number) => {
    const L = Math.hypot(b.x - a.x, b.y - a.y) || 1, u = P((b.x - a.x) / L, (b.y - a.y) / L), q = P(-u.y, u.x); // q points right
    const at = (s: number, v: number) => P(a.x + u.x * s + q.x * v, a.y + u.y * s + q.y * v), g = L / k, h = wd / 2;
    for (let i = 0; i < k; i++) steps.push({ poly: [at(i * g, -h), at(i * g, h), at((i + 1) * g, h), at((i + 1) * g, -h)], front: [at(i * g, -h), at(i * g, h)], l: [at((i + 0.5) * g, -h)], r: [at((i + 0.5) * g, h)], kind: 'step' });
    flights.push({ a, b, width: wd, from: steps.length - k, to: steps.length - 1 });
    going = g;
  };
  /** `k` wedges around a pivot, turning right through the box from angle a0 (0 = left of the pivot, clockwise). */
  const winders = (c: Pt, box: { l: number; r: number; t: number; b: number }, a0: number, a1: number, k: number) => {
    const ray = (a: number): Pt => {
      const dx = -Math.cos(a), dy = -Math.sin(a);
      const t = Math.min(dx < -1e-9 ? (box.l - c.x) / dx : dx > 1e-9 ? (box.r - c.x) / dx : Infinity, dy < -1e-9 ? (box.t - c.y) / dy : dy > 1e-9 ? (box.b - c.y) / dy : Infinity);
      return P(c.x + dx * t, c.y + dy * t);
    };
    const corner = [P(box.l, box.t), P(box.r, box.t)].map((p) => ({ p, a: Math.atan2(c.y - p.y, c.x - p.x) }));
    for (let i = 0; i < k; i++) {
      const s = a0 + ((a1 - a0) * i) / k, e = a0 + ((a1 - a0) * (i + 1)) / k, m = (s + e) / 2;
      const cs = corner.filter((q) => q.a > s + 1e-6 && q.a < e - 1e-6).map((q) => q.p);
      steps.push({ poly: [c, ray(s), ...cs, ray(e)], front: [ray(s), c], l: cs.length ? cs : [ray(m)], r: i === (k >> 1) ? [c] : [], kind: 'winder' });
    }
  };

  if (f.kind === 'stairs-spiral') {
    const R = Math.min(w, d) / 2, ri = Math.min(0.06, R / 4), sweep = Math.min(Math.PI * 1.9, (n * 26 * Math.PI) / 180);
    const at = (a: number, r: number) => P(-Math.sin(a) * r, Math.cos(a) * r); // from the front, clockwise
    for (let i = 0; i < n; i++) {
      const s = (sweep * i) / n, e = (sweep * (i + 1)) / n, arc = [0, 1, 2, 3, 4].map((j) => at(s + ((e - s) * j) / 4, R));
      steps.push({ poly: [at(s, ri), ...arc, at(e, ri)], front: [at(s, R), at(s, ri)], l: [at((s + e) / 2, R - 0.03)], r: [], kind: 'winder' });
    }
    walk = Array.from({ length: 33 }, (_, i) => at((sweep * (i + 0.6)) / 33.2, R * 0.62));
    going = (sweep * R * 0.62) / n;
  } else if (hasCorner(f.kind)) {
    const fw = flightWidth(f), xl = x0 + fw / 2, yc = y0 + fw, u = f.kind === 'stairs-u';
    const wind = f.stairs?.corner === 'winders', k = Math.min(n - 2, wind ? (u ? 6 : 3) : 1), left = n - k;
    const L1 = d - fw, L2 = u ? d - fw : w - fw, n1 = Math.max(1, Math.min(left - 1, Math.round((left * L1) / (L1 + L2))));
    run(P(xl, d / 2), P(xl, yc), fw, n1);
    const x1 = u ? w / 2 : x0 + fw, inner = P(x0 + fw, yc);
    if (wind) winders(u ? P(0, yc) : inner, { l: x0, r: x1, t: y0, b: yc }, 0, u ? Math.PI : Math.PI / 2, k);
    else steps.push({
      poly: [P(x0, yc), P(x0, y0), P(x1, y0), P(x1, yc)], front: [P(x0, yc), inner], kind: 'landing',
      l: u ? [P(x0, y0), P(x1, y0)] : [P(x0, y0)], r: u ? [inner, P(w / 2 - fw, yc)] : [inner],
    });
    if (u) run(P(w / 2 - fw / 2, yc), P(w / 2 - fw / 2, d / 2), fw, left - n1);
    else run(P(x0 + fw, y0 + fw / 2), P(w / 2, y0 + fw / 2), fw, left - n1);
    going = (L1 + L2) / left;
    walk = u ? [P(xl, d / 2 - 0.12), P(xl, y0 + fw / 2), P(w / 2 - fw / 2, y0 + fw / 2), P(w / 2 - fw / 2, d / 2 - 0.12)] : [P(xl, d / 2 - 0.12), P(xl, y0 + fw / 2), P(w / 2 - 0.12, y0 + fw / 2)];
  } else {
    run(P(0, d / 2), P(0, y0), w, n);
    walk = [P(0, d / 2 - 0.12), P(0, y0 + 0.12)];
  }

  if (turns(f.kind) && f.stairs?.turn === 'left') {
    const m = (p: Pt) => P(-p.x, p.y);
    for (const s of steps) { s.poly = s.poly.map(m).reverse(); s.front = [m(s.front[1]), m(s.front[0])]; [s.l, s.r] = [s.r.map(m), s.l.map(m)]; }
    for (const q of flights) { q.a = m(q.a); q.b = m(q.b); }
    walk = walk.map(m);
  }
  return { steps, flights, walk, going };
}

/** What the stairs are like to walk: the rise and depth of a step, and how steep that is. */
export function stairFacts(f: Stair, floorHeight: number): { steps: number; rise: number; going: number; angle: number; words: string } {
  const steps = stepCount(f, floorHeight), rise = (f.h ?? floorHeight) / steps, going = stairLayout(f, floorHeight).going;
  const angle = (Math.atan2(rise, going) * 180) / Math.PI;
  return { steps, rise, going, angle, words: angle < 38 ? 'comfortable' : angle < 46 ? 'steep' : angle < 60 ? 'very steep, like loft stairs' : 'as steep as a ladder' };
}

const n3 = (v: number) => +v.toFixed(3);
const pts = (p: Pt[]) => p.map((q) => `${n3(q.x)},${n3(q.y)}`).join(' ');

/** The line up the stairs, with an arrow at the top end; `down`: as seen from the floor above. */
export function stairArrow(f: Stair, down = false): string {
  const l = stairLayout(f).walk, w = down ? [...l].reverse() : l, e = w[w.length - 1], b = w[w.length - 2], a = Math.atan2(e.y - b.y, e.x - b.x), k = Math.min(0.13, Math.min(f.w, f.d) * 0.16);
  const tip = (s: number) => P(e.x - Math.cos(a + s) * k, e.y - Math.sin(a + s) * k);
  return `<polyline points="${pts(w)}" class="arrow"/><polyline points="${pts([tip(0.55), e, tip(-0.55)])}" class="arrow"/><circle cx="${n3(w[0].x)}" cy="${n3(w[0].y)}" r="0.03" class="arrow"/>`;
}

/** Depth of a step that is comfortable outdoors. */
const TREAD = 0.36;
/** How many steps there are between the terrace and the ground. */
export const treadCount = (d: number) => Math.max(1, Math.round(d / TREAD));

/** Down from the terrace. */
const stepsArrow = (d: number) => { const e = d / 2 - 0.1, k = Math.min(0.1, d * 0.2); return `<polyline points="0,${n3(0.08 - d / 2)} 0,${n3(e)}" class="arrow"/><polyline points="${n3(-k)},${n3(e - k)} 0,${n3(e)} ${n3(k)},${n3(e - k)}" class="arrow"/>`; };

export function structureSymbol(f: Stair): string {
  const { kind, w, d } = f, x0 = -w / 2, y0 = -d / 2;
  if (isStairs(kind)) return stairLayout(f).steps.map((s) => `<polygon points="${pts(s.poly)}" class="m-wood-l"/>`).join('') + stairArrow(f);
  if (isTerraceSteps(kind)) {
    const n = treadCount(d);
    return Array.from({ length: n }, (_, i) => `<rect x="${x0}" y="${n3(y0 + (d * i) / n)}" width="${w}" height="${n3(d / n)}" class="m-wood-l"/>`).join('') + stepsArrow(d);
  }
  if (isBeam(kind)) return `<rect x="${x0}" y="${y0}" width="${w}" height="${d}" class="m-beam"/>`;
  // the first tile starts in the corner, as in 3D
  if (isFloorArea(kind)) return `<g transform="translate(${n3(x0)} ${n3(y0)})"><rect width="${w}" height="${d}" class="m-floor" style="fill:${floorFill(areaFloor(f))}"/></g>`;
  if (kind === 'column-round') return `<ellipse rx="${w / 2}" ry="${d / 2}" class="m-c"/>`;
  if (kind === 'column-oct') return `<polygon points="${pts(octagon(w, d))}" class="m-c"/>`;
  if (kind === 'column-steel') return `<polygon points="${pts(hSection(w, d))}" class="m-c"/>`;
  return `<rect x="${x0}" y="${y0}" width="${w}" height="${d}" class="m-c"/>`;
}

// ---------------------------------------------------------------- columns

export function octagon(w: number, d: number): Pt[] {
  const a = w / 2, b = d / 2, k = Math.SQRT2 - 1;
  return [P(a, b * k), P(a * k, b), P(-a * k, b), P(-a, b * k), P(-a, -b * k), P(-a * k, -b), P(a * k, -b), P(a, -b * k)];
}
/** Section of a wide-flange steel column: flanges along x, the web between them. */
export function hSection(w: number, d: number): Pt[] {
  const a = w / 2, b = d / 2, t = Math.max(0.008, d * 0.08), s = Math.max(0.005, w * 0.05) / 2;
  return [P(a, b), P(-a, b), P(-a, b - t), P(-s, b - t), P(-s, -b + t), P(-a, -b + t), P(-a, -b), P(a, -b), P(a, -b + t), P(s, -b + t), P(s, b - t), P(a, b - t)];
}
