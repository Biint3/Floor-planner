// Walking up and down stairs in the Walk view. On stairs one follows their middle line, with some room to the sides, so
// one can't fall off or get stuck on what stands beside or under them. One steps on and off at the ends, or beside
// the first and last steps where a wall stands at the end (and on a spiral, always).

import { dist, lerp, pointInPoly, projectOnSegment, wallDir, wallLen, wallSolidSpans, type Floor, type Furniture, type Project, type Pt } from './model';
import { climb, wellsIn, type Well } from './stairwells';
import { flightWidth, stairLayout } from './structure';

/** Something one can't walk through: a line with a thickness. */
export interface Bar { a: Pt; b: Pt; r: number }
/** Half the width of someone walking (m). */
export const BODY = 0.22;
/** Stepping on or off at an end happens this far before the first step or past the last one. */
const REACH = 0.3;
/** Length of stairs at an end where one steps on and off sideways. */
const SIDE = 0.45;
/** Under stairs higher than this one can walk. */
const HEAD = 1.8;

/** The parts of the walls one can't walk through: everything but doors and open passages. */
export function wallBars(f: Floor): Bar[] {
  return f.walls.flatMap((w) => {
    const d = wallDir(w), { spans, holes } = wallSolidSpans(f, w), L = wallLen(w);
    if (L < 1e-6) return [];
    const at = (k: number): Pt => ({ x: w.a.x + d.x * k, y: w.a.y + d.y * k });
    return [...spans, ...holes.filter((h) => h.o.kind === 'window').map((h): [number, number] => [h.s, h.e])].map(([s, e]) => ({ a: at(s), b: at(e), r: w.thickness / 2 }));
  });
}

/** Moves a point out of what stands in the way. */
export function pushOut(p: Pt, bars: Bar[], times = 3): Pt {
  const q = { ...p };
  for (let i = 0; i < times; i++) for (const c of bars) {
    const pr = projectOnSegment(q, c.a, c.b), min = BODY + c.r;
    if (pr.d >= min) continue;
    const ux = pr.d > 1e-6 ? (q.x - pr.pt.x) / pr.d : 1, uy = pr.d > 1e-6 ? (q.y - pr.pt.y) / pr.d : 0;
    q.x = pr.pt.x + ux * min; q.y = pr.pt.y + uy * min;
  }
  return q;
}

/** The spot nearest to `to` where one can stand, looking back along the line to `from`: in front of the sofa rather than
 *  in it, and never through a wall. Null when there is none before `from`. */
export function standNear(from: Pt, to: Pt, bars: Bar[], inside: (p: Pt) => boolean): Pt | null {
  const d = Math.hypot(to.x - from.x, to.y - from.y), n = Math.ceil(d / 0.05);
  for (let i = 0; i < n; i++) {
    const p = { x: to.x + ((from.x - to.x) * i) / n, y: to.y + ((from.y - to.y) * i) / n }, q = pushOut(p, bars);
    if (Math.hypot(q.x - p.x, q.y - p.y) < 0.06 && inside(q)) return q;
  }
  return null;
}

/** Where someone is on stairs: `s` metres along their middle line, at `p`, `y` above the floor they stand on. */
export interface OnStairs { s: number; p: Pt; y: number }
export type End = 'bottom' | 'top';

export class StairPath {
  readonly stairs: Furniture;
  /** How high they climb. */
  readonly height: number;
  readonly length: number;
  /** Half the width of a flight. */
  readonly half: number;
  /** Whether a wall (or, on a spiral, the way it turns) makes one step off sideways at that end. */
  readonly sideways: Record<End, boolean>;
  private line: Pt[];
  private cum = [0];
  /** Height every 2 cm along the line, from REACH before it. */
  private rise: number[] = [];
  private walls: Record<End, Bar[]>;

  /** The stairs of a well, going up from floor `i`. */
  constructor(p: Project, readonly i: number, readonly well: Well) {
    const f = this.stairs = well.stairs, { steps, walk } = stairLayout(f, climb(p, i)), spiral = f.kind === 'stairs-spiral';
    this.height = f.h ?? climb(p, i);
    this.half = spiral ? (Math.min(f.w, f.d) / 2) * 0.38 : f.kind === 'stairs' ? f.w / 2 : flightWidth(f) / 2;
    const line = walk.map((q) => ({ ...q })), n = line.length;
    // the arrow in the plan stops a little short of the ends
    const on = (from: Pt, to: Pt) => { const d = dist(from, to) || 1; return { x: to.x + ((to.x - from.x) / d) * 0.12, y: to.y + ((to.y - from.y) / d) * 0.12 }; };
    if (!spiral) { const a = on(line[1], line[0]), b = on(line[n - 2], line[n - 1]); line[0] = a; line[n - 1] = b; }
    const t = (f.rot * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
    this.line = line.map((q) => ({ x: f.x + q.x * c - q.y * s, y: f.y + q.x * s + q.y * c }));
    for (let k = 1; k < n; k++) this.cum.push(this.cum[k - 1] + dist(line[k - 1], line[k]));
    const L = this.length = this.cum[n - 1];
    // from step to step as an even slope; a landing stays flat
    const raw: number[] = [];
    let last = 0;
    for (let d = -REACH - 0.2; d <= L + REACH + 0.2; d += 0.02) {
      if (d > 0) {
        const k = this.seg(d), q = lerp(line[k], line[k + 1], (d - this.cum[k]) / (this.cum[k + 1] - this.cum[k] || 1));
        const at = steps.findIndex((x, j) => j >= last - 1 && j <= last + 2 && pointInPoly(q, x.poly));
        last = d >= L ? steps.length : Math.max(last, at + 1);
      }
      raw.push((last / steps.length) * this.height);
    }
    const w = Math.max(3, Math.round(L / steps.length / 0.04));
    this.rise = raw.map((_, k) => { const l = raw.slice(Math.max(0, k - w), k + w + 1); return l.reduce((x, y) => x + y, 0) / l.length; });
    this.walls = { bottom: wallBars(p.floors[i]), top: wallBars(p.floors[i + 1]) };
    const blocked = (end: End) => [0.05, 0.15, 0.25, 0.35].some((off) => { const q = this.at(end === 'top' ? L + off : -off); return this.walls[end].some((b) => projectOnSegment(q, b.a, b.b).d < b.r + 0.2); });
    this.sideways = { bottom: spiral || blocked('bottom'), top: spiral || blocked('top') };
  }

  private seg(s: number) { let k = 0; while (k < this.cum.length - 2 && this.cum[k + 1] < s) k++; return k; }
  /** A point of the middle line, which goes straight on past its ends. */
  at(s: number): Pt {
    const k = this.seg(s);
    return lerp(this.line[k], this.line[k + 1], (s - this.cum[k]) / (this.cum[k + 1] - this.cum[k] || 1));
  }
  private dir(s: number): Pt {
    const k = this.seg(s), a = this.line[k], b = this.line[k + 1], d = dist(a, b) || 1;
    return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
  }
  /** Height above the lower floor. */
  yAt(s: number): number {
    const k = Math.max(0, Math.min(this.rise.length - 1.001, (s + REACH + 0.2) / 0.02)), j = Math.floor(k);
    return this.rise[j] + (this.rise[j + 1] - this.rise[j]) * (k - j);
  }

  /** The nearest spot of the line between two places on it. */
  private nearest(p: Pt, lo: number, hi: number): { s: number; d: number } {
    let best = { s: lo, d: Infinity };
    for (let k = this.seg(lo); k <= this.seg(hi); k++) {
      const a = k === this.seg(lo) ? lo : this.cum[k], b = k === this.seg(hi) ? hi : this.cum[k + 1], pr = projectOnSegment(p, this.at(a + 1e-9), this.at(b - 1e-9));
      if (pr.d < best.d) best = { s: a + (b - a) * pr.t, d: pr.d };
    }
    return best;
  }
  /** Whether one can step off sideways here, and at which end. */
  private besideAt(s: number): End | null {
    return this.sideways.bottom && s < SIDE ? 'bottom' : this.sideways.top && s > this.length - SIDE ? 'top' : null;
  }
  /** How far from the middle line one can be. */
  private room(s: number): number {
    const tight = Math.max(0.06, this.half - BODY), wide = this.half + REACH, L = this.length;
    const end = (d: number, side: boolean) => (side ? (d < SIDE ? wide : tight + (wide - tight) * Math.max(0, 1 - (d - SIDE) / 0.2)) : tight + (this.half - tight) * Math.max(0, Math.min(1, -d / REACH)));
    return Math.max(end(s, this.sideways.bottom), end(L - s, this.sideways.top));
  }
  private place(p: Pt, s: number): OnStairs {
    const c = this.at(s), d = dist(p, c), most = this.room(s), beside = this.besideAt(s);
    const q = d > most ? lerp(c, p, most / d) : p;
    // beside the steps one stands on the floor
    return { s, p: q, y: beside && Math.min(d, most) > this.half ? (beside === 'top' ? this.height : 0) : this.yAt(s) };
  }

  /** Someone on one of the two floors goes from `p` to `to`: do they step onto the stairs? */
  enter(end: End, p: Pt, to: Pt): OnStairs | null {
    const L = this.length, m = { x: to.x - p.x, y: to.y - p.y }, go = Math.hypot(m.x, m.y);
    if (go < 1e-9) return null;
    if (this.sideways[end]) {
      const { s, d } = this.nearest(to, end === 'top' ? L - SIDE + 0.01 : 0, end === 'top' ? L : SIDE - 0.01), c = this.at(s);
      return d < this.half + REACH - 0.05 && (c.x - p.x) * m.x + (c.y - p.y) * m.y > 0 && dist(p, c) > d ? this.place(to, s) : null;
    }
    const { s, d } = end === 'top' ? this.nearest(to, L - REACH, L + REACH + 0.2) : this.nearest(to, -REACH - 0.2, REACH), u = this.dir(end === 'top' ? L : 0);
    const along = ((m.x * u.x + m.y * u.y) / go) * (end === 'top' ? -1 : 1);
    return d <= this.half && along > 0.2 && s > -REACH && s < L + REACH ? this.place(to, s) : null;
  }

  /** Someone on the stairs goes to `to`: where they get, and whether they are off the stairs there. */
  move(on: OnStairs, to: Pt): OnStairs & { off?: End } {
    const L = this.length, lo = this.sideways.bottom ? 0 : -REACH - 0.2, hi = this.sideways.top ? L : L + REACH + 0.2;
    let { s, d } = this.nearest(to, Math.max(lo, on.s - 0.35), Math.min(hi, on.s + 0.35)), p = to;
    const beside = this.besideAt(s);
    if (beside) {
      p = pushOut(to, this.walls[beside]);
      ({ s, d } = this.nearest(p, Math.max(lo, on.s - 0.35), Math.min(hi, on.s + 0.35)));
      // on a spiral the way off is on the outside
      const out = this.stairs.kind !== 'stairs-spiral' || dist(p, this.stairs) > Math.min(this.stairs.w, this.stairs.d) / 2;
      if (d > this.half + REACH - 0.05 && out && this.besideAt(s) === beside) return { s, p, y: beside === 'top' ? this.height : 0, off: beside };
    }
    if (s <= -REACH) return { s, p, y: 0, off: 'bottom' };
    if (s >= L + REACH) return { s, p, y: this.height, off: 'top' };
    return this.place(p, s);
  }

  /** What the stairs block on the floor they stand on: their sides, up to where one can walk under them. */
  under(): Bar[] {
    const from = this.sideways.bottom ? SIDE : 0, pts: [Pt, Pt][] = [];
    for (let s = from; s <= this.length; s += 0.12) {
      const c = this.at(s), u = this.dir(s), k = this.half - 0.02;
      pts.push([{ x: c.x - u.y * k, y: c.y + u.x * k }, { x: c.x + u.y * k, y: c.y - u.x * k }]);
      if (this.yAt(s) > HEAD) break;
    }
    const out: Bar[] = pts.slice(1).flatMap((q, j) => [0, 1].map((k) => ({ a: pts[j][k], b: q[k], r: 0.01 })));
    if (pts.length) out.push({ a: pts[pts.length - 1][0], b: pts[pts.length - 1][1], r: 0.01 });
    return out;
  }
  /** What the opening blocks on the floor above: its edges. */
  edges(): Bar[] { return this.well.poly.map((a, i, l) => ({ a, b: l[(i + 1) % l.length], r: 0.01 })); }
}

/** The stairs one can take from floor `i`, down and up. */
export const pathsFrom = (p: Project, i: number): StairPath[] =>
  [...wellsIn(p, i).map((w) => new StairPath(p, i - 1, w)), ...wellsIn(p, i + 1).map((w) => new StairPath(p, i, w))];
