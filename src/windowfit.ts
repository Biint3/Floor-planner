// Curtains and blinds find their window: they go in the middle of the nearest one, on the side of the room, and take
// its size. A curtain reaches past both sides and up to the ceiling; a blind covers the window with a few centimetres over.

import { DRESSINGS, isDressing, isLong } from './curtains';
import { isGlazed, openingSpan } from './joinery';
import { hiddenOpening, pointInPoly, projectOnSegment, wallDir, wallLen, wallNormal, type Floor, type Furniture, type Opening, type Pt, type Room, type Wall } from './model';
import { ceilingAt } from './slopes';
import { wallSnap } from './wallsnap';

export interface Win { o: Opening; w: Wall; side: 1 | -1 }
type Spot = Partial<Furniture> & Pick<Furniture, 'x' | 'y' | 'rot'>;
type Fit = Pick<Furniture, 'x' | 'y' | 'rot' | 'w' | 'z' | 'h'>;

const usualDepth = (kind: string) => DRESSINGS.find((d) => d.kind === kind)!.d;
/** The point `s` metres along a wall, `off` in front of its face on a side. */
function at(w: Wall, s: number, side: number, off: number): Pt {
  const d = wallDir(w), n = wallNormal(w), k = side * (w.thickness / 2 + off);
  return { x: w.a.x + d.x * s + n.x * k, y: w.a.y + d.y * s + n.y * k };
}
const roomAt = (f: Floor, p: Pt): Room | undefined => f.rooms.find((r) => r.type !== 'deck' && r.poly.length > 2 && pointInPoly(p, r.poly));
/** The side a curtain goes on: the side of `p`, unless that is outdoors. */
function innerSide(f: Floor, w: Wall, o: Opening, p?: Pt): 1 | -1 {
  const n = wallNormal(w), mid = o.t * wallLen(w);
  const near: 1 | -1 = p && (p.x - w.a.x) * n.x + (p.y - w.a.y) * n.y < 0 ? -1 : 1, far = near === 1 ? -1 : 1;
  return !roomAt(f, at(w, mid, near, 0.2)) && roomAt(f, at(w, mid, far, 0.2)) ? far : near;
}
/** This window with the side its curtains go on. */
export function winOf(f: Floor, o: Opening): Win | null {
  const w = f.walls.find((x) => x.id === o.wallId);
  return w && isGlazed(o) && !hiddenOpening(w, o) ? { o, w, side: innerSide(f, w, o) } : null;
}

/** The window or glass door nearest to a point, when the point is in front of it. */
export function windowNear(f: Floor, p: Pt, reach = 0.9): Win | null {
  let best: Win | null = null, least = Infinity;
  for (const o of f.openings) {
    const w = f.walls.find((x) => x.id === o.wallId);
    if (!w || !isGlazed(o) || hiddenOpening(w, o)) continue;
    const pr = projectOnSegment(p, w.a, w.b), beside = Math.max(0, Math.abs(pr.t - o.t) * wallLen(w) - o.width / 2), gap = Math.max(0, pr.d - w.thickness / 2);
    if (beside > 0.3 || gap > reach || gap + beside >= least) continue;
    least = gap + beside; best = { o, w, side: innerSide(f, w, o, p) };
  }
  return best;
}

/** How far a wall is free from the window to each side (m along it), up to a wall that stands on it or halfway to the next window. */
function room(f: Floor, { o, w, side }: Win): [number, number] {
  const L = wallLen(w), c = o.t * L, d = wallDir(w), n = wallNormal(w), a = c - o.width / 2, b = c + o.width / 2;
  let lo = 0, hi = L;
  for (const x of f.walls) {
    if (x === w || x.rail) continue;
    // where the middle of the other wall crosses a line just in front of this one
    const e = wallDir(x), k = side * (w.thickness / 2 + 0.06), cross = d.x * e.y - d.y * e.x;
    if (Math.abs(cross) < 0.2) continue;
    const qx = w.a.x + n.x * k - x.a.x, qy = w.a.y + n.y * k - x.a.y;
    const t = (qx * d.y - qy * d.x) / -cross, s = (qx * e.y - qy * e.x) / -cross;
    if (t < -0.15 || t > wallLen(x) + 0.15) continue;
    const half = x.thickness / 2 / Math.abs(cross) + 0.01;
    if (s < c) lo = Math.max(lo, s + half); else hi = Math.min(hi, s - half);
  }
  for (const q of f.openings) {
    if (q === o || q.wallId !== w.id) continue;
    const m = q.t * L, h = q.width / 2;
    if (m < c) lo = Math.max(lo, (m + h + a) / 2 + 0.01); else hi = Math.min(hi, (m - h + b) / 2 - 0.01);
  }
  return [Math.min(lo, a), Math.max(hi, b)];
}

/** Place and size of a curtain or blind on a window. */
export function fitTo(f: Floor, fu: Pick<Furniture, 'kind' | 'd'>, win: Win): Fit {
  const { o, w, side } = win, c = o.t * wallLen(w), long = isLong(fu.kind), over = long ? 0.25 : fu.kind === 'blind-vertical' ? 0.1 : 0.06;
  const [lo, hi] = room(f, win), a = Math.max(lo, c - o.width / 2 - over), b = Math.min(hi, c + o.width / 2 + over);
  const p = at(w, (a + b) / 2, side, fu.d / 2 + 0.005), n = wallNormal(w), [y0, y1] = openingSpan(o, f.height);
  const rot = (Math.atan2(-n.x * side, n.y * side) * 180) / Math.PI;
  // under a sloped ceiling it stops below it
  const top = Math.min(...[a, (a + b) / 2, b].map((s) => ceilingAt(f, at(w, s, side, fu.d)))), low = top < f.height - 0.01;
  const z = long ? 0 : Math.max(0.015, +(y0 + 0.003).toFixed(3)); // down to the sill
  const h = long ? (low ? top - 0.03 : undefined) : fu.kind === 'curtains-cafe' ? (y1 - y0) * 0.55 + 0.05 : Math.min(top - 0.02, y1 + 0.09) - z;
  return { x: +p.x.toFixed(3), y: +p.y.toFixed(3), rot: +(((rot % 360) + 360) % 360).toFixed(1) % 360, w: +(b - a).toFixed(3), z: long ? undefined : z, h: h === undefined ? undefined : +Math.max(0.2, h).toFixed(3) };
}

/** Where a curtain or blind goes when it is put down at `p`: on the window there, else on the wall. */
export function dressAt(f: Floor, fu: Pick<Furniture, 'kind' | 'w' | 'd'>, p: Pt): Spot | null {
  const win = windowNear(f, p);
  return win ? fitTo(f, fu, win) : wallSnap(f, p, fu.w, fu.d);
}

/** The window a curtain or blind hangs on. */
export const windowOf = (f: Floor, fu: Furniture): Win | null => windowNear(f, fu, 0.35);
/** What hangs on a window, on the side of its room. */
export const dressingsOf = (f: Floor, o: Opening): Furniture[] => f.furniture.filter((x) => isDressing(x.kind) && windowOf(f, x)?.o.id === o.id);

/** A curtain or blind that is dragged: on another window it takes that one's size, on its own it keeps what it had. */
export class DressMove {
  private readonly orig: Furniture;
  private readonly own: string | undefined;
  constructor(private f: Floor, fu: Furniture) { this.orig = { ...fu }; this.own = windowOf(f, fu)?.o.id; }
  to(p: Pt): Spot | null {
    const { f, orig } = this, win = windowNear(f, p), size = { w: orig.w, z: orig.z, h: orig.h };
    if (win && win.o.id !== this.own) return fitTo(f, orig, win);
    const ws = wallSnap(f, p, orig.w, orig.d);
    if (!ws) return null;
    if (win) { const m = fitTo(f, orig, win); if (Math.hypot(ws.x - m.x, ws.y - m.y) < 0.12) return { ...size, x: m.x, y: m.y, rot: m.rot }; }
    return { ...size, ...ws };
  }
}

/** Another type in the same place: its own usual depth, fitted again when it hangs on a window. */
export function changeDressing(f: Floor, fu: Furniture, kind: string, keepLook: (fu: Furniture) => boolean) {
  if (fu.kind === kind) return;
  const win = windowOf(f, fu), usual = DRESSINGS.find((d) => d.kind === kind)!;
  fu.kind = kind; fu.d = usualDepth(kind);
  delete fu.drape; delete fu.down;
  if (!keepLook(fu)) { delete fu.color; delete fu.mat; }
  if (win) { Object.assign(fu, fitTo(f, fu, win)); return; }
  fu.z = isLong(kind) ? undefined : usual.z; fu.h = isLong(kind) ? undefined : usual.h;
  Object.assign(fu, wallSnap(f, fu, fu.w, fu.d) ?? {});
}

/** The other windows of the room a curtain hangs in. */
export function windowsBeside(f: Floor, fu: Furniture): Win[] {
  const mine = windowOf(f, fu), inside = (v: Win) => roomAt(f, at(v.w, v.o.t * wallLen(v.w), v.side, 0.2)), r = mine && inside(mine);
  if (!mine || !r) return [];
  return f.openings.flatMap((o) => {
    const w = f.walls.find((x) => x.id === o.wallId);
    if (o.id === mine.o.id || !w || !isGlazed(o) || hiddenOpening(w, o)) return [];
    // a window or glass door between two rooms can face either way
    return ([1, -1] as const).map((side) => ({ o, w, side })).filter((v) => inside(v)?.id === r.id).slice(0, 1);
  });
}
