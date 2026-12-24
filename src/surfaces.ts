// What small things stand on: the heights of table tops, seats and shelf boards, and keeping what stands on a
// piece with it when that is moved or turned.

import { DEF } from './furniture';
import { footprint } from './corners';
import type { Floor, Furniture, Pt } from './model';
import { pointInPoly } from './model';
import { myItem } from './myitems';
import { baseKind, shopItem } from './shops';

/** Heights that are not the top of the piece: seats, beds, and tops with something higher on them. */
const SEAT: Record<string, number> = {
  sofa: 0.45, 'sofa-bed': 0.45, 'sofa-corner': 0.45, 'sofa-chaise-left': 0.45, 'sofa-chaise-right': 0.45, armchair: 0.44, 'lounge-chair': 0.41, 'dining-bench': 0.45, chair: 0.45, stool: 0.73,
  'bed-double': 0.55, 'bed-single': 0.5, 'bed-wall': 0.55, pouf: 0.38,
};
const TOPS = new Set(['coffee-table', 'coffee-round', 'coffee-oval', 'tv-unit', 'sideboard', 'dining-table', 'dining-round', 'dining-wall', 'kitchen-run', 'island', 'utility-counter', 'nightstand', 'dresser', 'desk', 'washer', 'dryer',
  'unit-base', 'unit-drawers', 'unit-sink', 'unit-oven', 'unit-dishwasher', 'unit-fridge', 'unit-corner', 'unit-open', 'unit-worktop', 'console-table', 'side-table', 'tray-table', 'radiator', 'dishwasher']);
/** Pieces shown with things on them, that can also be shown empty. */
const STYLED = new Set(['coffee-table', 'coffee-round', 'coffee-oval', 'tv-unit', 'sideboard', 'dining-table', 'dining-round', 'dining-wall', 'kitchen-run', 'island', 'utility-counter', 'nightstand', 'dresser', 'desk', 'bookshelf',
  'console-table', 'side-table', 'tray-table', 'wall-shelf', 'floating-shelf', 'picture-ledge', 'cube-shelf', 'shelf-system', 'trolley']);
/** Of those, the ones with room on top even when their shelves are full. */
const CASES = new Set(['bookshelf', 'cube-shelf']);

const kindOf = (kind: string) => { const like = myItem(kind)?.like; return like && DEF[like] ? like : baseKind(kind); };
export const canBeBare = (kind: string) => STYLED.has(kindOf(kind));
/** Small things that stand on something. */
export const standsOn = (kind: string) => !!DEF[kind]?.onTop;

/** Heights (m above the floor) at which things can stand on or in a piece, from the bottom up. */
export function boardsOf(f: Pick<Furniture, 'kind' | 'h' | 'z' | 'bare'>): number[] {
  const def = DEF[f.kind], kind = kindOf(f.kind), h = f.h ?? def?.h ?? 0, z = f.z ?? def?.z ?? 0, own = shopItem(f.kind)?.boards;
  const inside = f.bare || !CASES.has(kind);
  if (own) return inside ? own.map((v) => +(z + v).toFixed(3)) : [h];
  const up = (list: number[]) => list.map((v) => +v.toFixed(3));
  switch (kind) {
    case 'bookshelf': {
      const t = 0.022, rows = Math.max(2, Math.round((h - 0.1) / 0.36)), rh = (h - 0.07 - t) / rows;
      return up([...(inside ? [...Array(rows).keys()].map((i) => 0.05 + t + i * rh) : []), h]);
    }
    case 'cube-shelf': {
      const T = 0.038, rows = Math.max(1, Math.round((h - 0.04) / 0.36));
      return up([...(inside ? [...Array(rows).keys()].map((j) => T + ((h - 2 * T) / rows) * j + (j ? 0.008 : 0)) : []), h]);
    }
    case 'shelf-system': {
      const n = Math.max(2, Math.round((h - 0.6) / 0.34) + 1);
      return up([...Array(n).keys()].map((i) => 0.3 + ((h - 0.6) / (n - 1)) * i));
    }
    case 'trolley': return up([0.1, 0.1 + (h - 0.19) / 2, h - 0.09]);
    case 'floating-shelf': return up([z + h]);
    case 'picture-ledge': return up([z + 0.014]);
    case 'wall-shelf': return up([z + 0.025]);
    case 'unit-worktop': return up([z + h]);
  }
  if (kind in SEAT) return [SEAT[kind]];
  return TOPS.has(kind) ? up([z + h]) : [];
}

const local = (b: Furniture, p: Pt): Pt => {
  const a = (-b.rot * Math.PI) / 180, dx = p.x - b.x, dy = p.y - b.y;
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
};
function under(b: Furniture, p: Pt): boolean {
  const q = local(b, p), shape = footprint(b.kind, b.w, b.d);
  return Math.abs(q.x) <= b.w / 2 + 0.001 && Math.abs(q.y) <= b.d / 2 + 0.001 && (!shape || pointInPoly(q, shape));
}
const near = (a: number, b: number) => Math.abs(a - b) < 0.012;

export interface Place { z: number; on: Furniture }
/** Where a small piece can stand at the point it is at: every board under or over that point, from low to high. */
export function placesFor(f: Floor, fu: Furniture): Place[] {
  return f.furniture.filter((b) => b !== fu && b.id !== fu.id && !standsOn(b.kind) && under(b, fu))
    .flatMap((b) => boardsOf(b).map((z) => ({ z, on: b }))).sort((a, b) => a.z - b.z);
}
/** The one it goes to by itself: where it is when that is one of them, else the highest up to chest height. */
function placeFor(f: Floor, fu: Furniture): Place | null {
  const all = placesFor(f, fu), z = fu.z ?? DEF[fu.kind]?.z ?? 0;
  return all.find((p) => near(p.z, z)) ?? all.filter((p) => p.z <= 1.3).pop() ?? all[0] ?? null;
}
/** Puts a small piece on what is under it, or on the floor. Returns what it stands on. */
export function settle(f: Floor, fu: Furniture): Furniture | null {
  if (!standsOn(fu.kind)) return null;
  const p = placeFor(f, fu);
  if (p) fu.z = p.z; else delete fu.z;
  return p?.on ?? null;
}
/** The same once it is let go there: a table shown with things of its own is cleared for it. */
export function putDown(f: Floor, fu: Furniture) {
  const on = settle(f, fu);
  if (on && on.bare === undefined && fu.kind !== 'projector' && canBeBare(on.kind) && !CASES.has(kindOf(on.kind))) on.bare = true;
}

/** The small pieces that stand on another one: they keep their place on it while that moves and turns. */
export class Riders {
  private list: { fu: Furniture; at: Pt; turn: number }[];
  constructor(f: Floor, private base: Furniture) {
    const zs = standsOn(base.kind) ? [] : boardsOf(base);
    this.list = f.furniture.filter((x) => x !== base && standsOn(x.kind) && zs.some((z) => near(z, x.z ?? DEF[x.kind].z ?? 0)) && under(base, x))
      .map((fu) => ({ fu, at: local(base, fu), turn: fu.rot - base.rot }));
  }
  get ids() { return this.list.map((r) => r.fu.id); }
  /** Their places when the piece they are on is at `b`. */
  places(b: Pick<Furniture, 'x' | 'y' | 'rot'> = this.base) {
    const a = (b.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    return this.list.map((r) => ({ id: r.fu.id, x: +(b.x + r.at.x * c - r.at.y * s).toFixed(4), y: +(b.y + r.at.x * s + r.at.y * c).toFixed(4), rot: (((b.rot + r.turn) % 360) + 360) % 360 }));
  }
  follow() { this.places().forEach((p, i) => { const { fu } = this.list[i]; fu.x = p.x; fu.y = p.y; fu.rot = p.rot; }); }
  /** What it stood on is gone: down to whatever is there now. */
  drop(f: Floor) { for (const r of this.list) settle(f, r.fu); }
}
/** Moves or turns a piece together with what stands on it. */
export function withRiders(f: Floor, fu: Furniture, change: () => void) {
  const r = new Riders(f, fu);
  change();
  r.follow();
}
