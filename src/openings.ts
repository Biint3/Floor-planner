// Where doors and windows go: finding a free spot on a wall, and moving an opening along a wall and
// from one wall to another while it is dragged.

import { familyOf, typeOf } from './joinery';
import { projectOnSegment, snap, wallDir, wallLen, wallNormal, type Floor, type Opening, type OpeningKind, type Pt, type Wall } from './model';

/** Width of the frame on each side of a door (m). */
export const FRAME = 0.04;

const swings = (o: Opening) => o.kind === 'door' || o.kind === 'double';
/** Doors that open to one end and one side of the wall. */
const handed = (o: Opening) => familyOf(o.kind) === 'leaf';

/** The leaves of a door in its wall's frame: hinge position along the wall, direction to the lock side, and width. */
export function doorLeaves(w: Wall, o: Opening): { x: number; dir: 1 | -1; width: number }[] {
  if (!swings(o)) return [];
  const c = o.t * wallLen(w), a = c - o.width / 2 + FRAME, b = c + o.width / 2 - FRAME;
  if (o.kind === 'double') return [{ x: a, dir: 1, width: (b - a) / 2 }, { x: b, dir: -1, width: (b - a) / 2 }];
  return [o.hinge === 'b' ? { x: b, dir: -1, width: b - a } : { x: a, dir: 1, width: b - a }];
}

/** The pairs of leaves of a folding door between its jambs: one pair, or one from each side when it is wide. */
export function foldRuns(a: number, b: number, o: Opening): { x: number; dir: 1 | -1; width: number }[] {
  if (b - a > 1.2) return [{ x: a, dir: 1, width: (b - a) / 2 }, { x: b, dir: -1, width: (b - a) / 2 }];
  return [o.hinge === 'b' ? { x: b, dir: -1, width: b - a } : { x: a, dir: 1, width: b - a }];
}

/** How far a wall that meets this end reaches along it, so a door in the corner stays clear of it. */
function cornerClear(f: Floor, w: Wall, end: 'a' | 'b'): number {
  const q = w[end], d = wallDir(w);
  let k = 0;
  for (const o of f.walls) {
    if (o === w) continue;
    const e = wallDir(o);
    if (Math.abs(d.x * e.x + d.y * e.y) < 0.9 && projectOnSegment(q, o.a, o.b).d < 0.02) k = Math.max(k, o.thickness / 2);
  }
  return k;
}

/** The free stretches of a wall [from, to] in metres, leaving out its other openings and the corners. */
export function freeSpans(f: Floor, w: Wall, except?: Opening): [number, number][] {
  const others = f.openings.filter((x) => x.wallId === w.id && x.id !== except?.id);
  const L = wallLen(w), out: [number, number][] = [];
  let cur = cornerClear(f, w, 'a');
  const end = L - cornerClear(f, w, 'b');
  for (const [s, e] of others.map((x) => [x.t * L - x.width / 2, x.t * L + x.width / 2]).sort((p, q) => p[0] - q[0])) {
    if (s > cur) out.push([cur, Math.min(s, end)]);
    cur = Math.max(cur, e);
  }
  if (end > cur) out.push([cur, end]);
  return out;
}

/** The centre nearest to `u` (metres along the wall) where the opening fits, or null when it fits nowhere. */
export function freeSpot(f: Floor, w: Wall, o: Opening, u: number): number | null {
  let best: number | null = null;
  for (const [s, e] of freeSpans(f, w, o)) {
    if (e - s < o.width - 1e-6) continue;
    const c = Math.max(s + o.width / 2, Math.min(e - o.width / 2, u));
    if (best === null || Math.abs(c - u) < Math.abs(best - u)) best = c;
  }
  return best;
}

/** Side of the wall a point is on: 1 is the side wallNormal points to. */
export function sideOf(w: Wall, p: Pt): 1 | -1 {
  const n = wallNormal(w);
  return (p.x - w.a.x) * n.x + (p.y - w.a.y) * n.y < 0 ? -1 : 1;
}

/** A dragged door or window: it slides along its wall, and hops to another wall when the pointer gets nearer to that one. */
export class OpeningMove {
  private readonly orig: Pick<Opening, 'wallId' | 'hinge' | 'side'>;
  /** From the pointer to the opening's centre along its first wall, so it doesn't jump when picked up. */
  private grab: number;

  constructor(private f: Floor, private o: Opening, p: Pt) {
    this.orig = { wallId: o.wallId, hinge: o.hinge, side: o.side };
    const w = f.walls.find((x) => x.id === o.wallId)!, L = wallLen(w);
    this.grab = (o.t - projectOnSegment(p, w.a, w.b).t) * L;
  }

  /** Follow the pointer. `hold` is how much nearer (m) another wall must be before the opening leaves its own. */
  to(p: Pt, hold: number, step: number) {
    const { f, o } = this;
    const from = f.walls.find((x) => x.id === o.wallId);
    let best: { w: Wall; c: number; gap: number } | null = null;
    for (const w of f.walls) {
      const L = wallLen(w);
      if (L < 1e-6 || (w.rail && o.kind === 'window')) continue;
      const pr = projectOnSegment(p, w.a, w.b), own = w === from;
      const u = snap(pr.t * L + (own ? this.grab : 0), step);
      // on its own wall it can always slide, even when a plan was imported with openings on top of each other
      const c = freeSpot(f, w, o, u) ?? (own ? Math.max(Math.min(o.width, L) / 2, Math.min(L - Math.min(o.width, L) / 2, u)) : null);
      if (c === null) continue;
      const gap = Math.max(0, pr.d - w.thickness / 2) - (own ? hold : 0);
      if (!best || gap < best.gap) best = { w, c, gap };
    }
    if (!best) return;
    if (from && best.w !== from) this.hop(from, best.w, p);
    o.t = best.c / wallLen(best.w);
  }

  private hop(from: Wall, w: Wall, p: Pt) {
    const { o, orig } = this;
    this.grab = 0;
    o.wallId = w.id;
    if (!handed(o)) return;
    if (w.id === orig.wallId) { o.hinge = orig.hinge; o.side = orig.side; return; }
    const d = wallDir(from), e = wallDir(w), side = o.side ?? 1;
    const along = d.x * e.x + d.y * e.y;
    // further along the same line the door keeps opening the same way; on any other wall it opens
    // to the side it was dragged from, into the room under the pointer
    const inLine = Math.abs(along) > 0.99 && Math.abs((w.a.x - from.a.x) * -d.y + (w.a.y - from.a.y) * d.x) < 0.1;
    const next = inLine ? (along > 0 ? side : side === 1 ? -1 : 1) : sideOf(w, p);
    // a left-hung door stays left-hung
    if (next !== side) o.hinge = o.hinge === 'b' ? 'a' : 'b';
    o.side = next;
  }
}

/** One end of a door or window being dragged along the wall to change its width; the other end stays where it is. */
export class OpeningResize {
  readonly before: number;
  private readonly w: Wall;
  private readonly L: number;
  /** The end that stays (m along the wall), and the least and most width from there. */
  private readonly fixed: number;
  private readonly min: number;
  private readonly max: number;
  /** From the pointer to the dragged end, so it doesn't jump when picked up. */
  private readonly grab: number;

  constructor(f: Floor, private o: Opening, private end: 'a' | 'b', p: Pt) {
    const w = this.w = f.walls.find((x) => x.id === o.wallId)!, L = this.L = wallLen(w), k = end === 'b' ? 1 : -1;
    const c = o.t * L, moving = c + (k * o.width) / 2, t = typeOf(o.kind);
    this.before = o.width;
    this.fixed = c - (k * o.width) / 2;
    // up to the corner or the next opening; an imported one that already reaches further keeps its width
    const span = freeSpans(f, w, o).find(([s, e]) => c >= s && c <= e);
    const free = !span ? 0 : end === 'b' ? span[1] - this.fixed : this.fixed - span[0];
    this.min = Math.min(t.min, o.width);
    this.max = Math.max(o.width, Math.min(t.max, free));
    this.grab = moving - projectOnSegment(p, w.a, w.b).t * L;
  }

  to(p: Pt, step: number) {
    const { o, L, fixed } = this, k = this.end === 'b' ? 1 : -1;
    const d = wallDir(this.w), u = (p.x - this.w.a.x) * d.x + (p.y - this.w.a.y) * d.y + this.grab;
    o.width = +Math.max(this.min, Math.min(this.max, snap((u - fixed) * k, step))).toFixed(3);
    o.t = (fixed + (k * o.width) / 2) / L;
  }
}

/** A new door or window on a wall at a point, narrower when the wall is short; null when there is no space. */
export function newOpening(f: Floor, w: Wall, p: Pt, kind: 'door' | 'window', id: string): Opening | null {
  const L = wallLen(w), u = projectOnSegment(p, w.a, w.b).t * L;
  const o: Opening = kind === 'door'
    ? { id, wallId: w.id, t: 0, width: 0.9, kind, hinge: 'a', side: sideOf(w, p) }
    : { id, wallId: w.id, t: 0, width: 1.2, kind, sill: 0.9, height: 1.2 };
  const most = Math.max(0, ...freeSpans(f, w).map(([s, e]) => e - s));
  if (most < 0.5) return null;
  o.width = Math.min(o.width, Math.floor(most * 100 + 1e-6) / 100);
  const c = freeSpot(f, w, o, u);
  if (c === null) return null;
  o.t = c / L;
  return o;
}

/** Change the width, keeping the opening on its wall and clear of the others where it can. */
export function resizeOpening(f: Floor, o: Opening, width: number) {
  const w = f.walls.find((x) => x.id === o.wallId);
  if (!w) return;
  const L = wallLen(w), most = Math.max(0, ...freeSpans(f, w, o).map(([s, e]) => e - s));
  o.width = +Math.max(0.3, Math.min(width, most >= 0.3 ? Math.floor(most * 100 + 1e-6) / 100 : L)).toFixed(3);
  const c = freeSpot(f, w, o, o.t * L);
  if (c !== null) o.t = c / L;
}

/** Free wall beside an opening towards one end, for a door that slides there (m). */
export function slideSpace(f: Floor, o: Opening, end: 'a' | 'b'): number {
  const w = f.walls.find((x) => x.id === o.wallId);
  if (!w) return 0;
  const L = wallLen(w), c = o.t * L;
  const span = freeSpans(f, w, o).find(([s, e]) => c >= s && c <= e);
  return span ? Math.max(0, end === 'a' ? c - o.width / 2 - span[0] : span[1] - c - o.width / 2) : 0;
}

/** Change the type. Doors keep their design and finish among each other; anything else starts as usual for its type. */
export function changeKind(f: Floor, o: Opening, kind: OpeningKind) {
  const from = familyOf(o.kind), to = familyOf(kind), t = typeOf(kind);
  o.kind = kind;
  if (from !== to) {
    delete o.style; delete o.mat; delete o.color; delete o.sill; delete o.height;
    if (to === 'window') { o.sill = 0.9; o.height = 1.2; }
  }
  if (to === 'leaf') { o.hinge ??= 'a'; o.side ??= 1; }
  if (o.width < t.min || o.width > t.max) resizeOpening(f, o, t.width);
  // a sliding door goes to the end where the wall has space for it
  if (kind === 'pocket' || kind === 'barn') {
    const now = o.hinge ?? 'a', other = now === 'a' ? 'b' : 'a';
    if (slideSpace(f, o, now) < o.width && slideSpace(f, o, other) > slideSpace(f, o, now)) o.hinge = other;
  }
}
