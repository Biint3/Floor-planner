// What several selected pieces of furniture have in common, and changing it on all of them at once (panel: group-ui.ts).

import { BIKE, bikeFootprint, holdersOf, isBike, isWallMount } from './bikes';
import { WallStop } from './collide';
import { goesInCorner, resizeInCorner } from './corners';
import { DEF } from './furniture';
import { currentLook, looksFor, type Look } from './looks';
import type { BikeMount, Floor, Furniture, Surface } from './model';
import { isStairs } from './structure';
import { shopItem } from './shops';
import { heightOf, isHob, Riders, withRiders } from './surfaces';
import { isTvMount, resizeTv, turnOnPost } from './tvmount';
import { putDown } from './unpack';
import { isUnit } from './units';
import { linesUp } from './unitsnap';
import { wallSnap } from './wallsnap';

/** The value all pieces share; undefined when they differ. */
export function shared<T>(list: Furniture[], of: (fu: Furniture) => T): T | undefined {
  const v = list.length ? of(list[0]) : undefined;
  return list.every((fu) => of(fu) === v) ? v : undefined;
}

// ------------------------------------------------------------------ finishes

/** One choice for pieces of several kinds: what it is called, and the finish each kind gets. */
export interface GroupLook { name: string; look: Look; per: Map<string, Look> }
/** Pieces that come in the same finishes. */
export interface LookGroup { pieces: Furniture[]; looks: GroupLook[] }

const sameLook = (a: Pick<Look, 'color' | 'mat'>, b: { color?: string; mat?: Surface }) => a.color.toLowerCase() === b.color?.toLowerCase() && a.mat === b.mat;
/** "White, marble top" of a base cabinet is "White" on a wall cabinet. */
const plainName = (l: Look) => l.name.split(',')[0].toLowerCase();
const inKind = (kind: string, l: Look) => { const all = looksFor(kind); return all.find((x) => sameLook(x, l)) ?? all.find((x) => plainName(x) === plainName(l)); };

function commonLooks(kinds: string[]): GroupLook[] {
  const out = new Map<string, GroupLook>();
  // the names of the kind with the most finishes say the most
  for (const from of [...kinds].sort((a, b) => looksFor(b).length - looksFor(a).length)) {
    for (const look of looksFor(from)) {
      const per = new Map<string, Look>();
      for (const k of kinds) { const l = inKind(k, look); if (l) per.set(k, l); }
      const key = kinds.map((k) => { const l = per.get(k); return l && `${l.color}/${l.mat}`; }).join();
      if (per.size === kinds.length && !out.has(key)) out.set(key, { name: look.name, look, per });
    }
  }
  return [...out.values()];
}

/** The pieces that share finishes, together. A kind that would leave the others little to choose from (a worktop among
 *  cabinets) stays out, and so do pieces with nobody to share with. */
export function lookGroups(list: Furniture[]): LookGroup[] {
  const count = new Map<string, number>();
  for (const fu of list) if (!shopItem(fu.kind) && looksFor(fu.kind).length) count.set(fu.kind, (count.get(fu.kind) ?? 0) + 1);
  const kinds = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)!);
  const sorted = (least: number) => {
    const groups: string[][] = [];
    for (const k of kinds) { const g = groups.find((x) => commonLooks([...x, k]).length >= least); if (g) g.push(k); else groups.push([k]); }
    return groups.map((g) => ({ pieces: list.filter((fu) => g.includes(fu.kind)), looks: commonLooks(g) })).filter((g) => g.pieces.length > 1);
  };
  const good = sorted(3);
  return good.length ? good : sorted(1);
}

export const hasLook = (fu: Furniture, l: GroupLook): boolean => { const now = currentLook(fu), its = l.per.get(fu.kind); return !!now && !!its && sameLook(its, now); };
export function setLook(pieces: Furniture[], l: GroupLook) {
  for (const fu of pieces) { const its = l.per.get(fu.kind); if (its) { fu.color = its.color; fu.mat = its.mat; } }
}

// ------------------------------------------------------------------ size and angle

/** Pieces in the middle of a row of kitchen units keep the row closed. */
const inRow = (fu: Furniture) => linesUp(fu.kind) && !goesInCorner(fu.kind);
const backStays = (fu: Furniture) => linesUp(fu.kind) || !!DEF[fu.kind]?.against || !!DEF[fu.kind]?.wall;
const axis = (rot: number) => { const a = (rot * Math.PI) / 180; return { c: Math.cos(a), s: Math.sin(a) }; };

/** Gives kitchen units a width. A row stays closed: what stands further along moves up or makes room, away from the end
 *  that is kept in place, which is the left one unless a wall or another piece is in the way there. */
function rowWidths(f: Floor, units: Set<Furniture>, w: number) {
  const row = f.furniture.filter(inRow), z0 = (fu: Furniture) => fu.z ?? DEF[fu.kind]?.z ?? 0;
  const turned = (a: Furniture, b: Furniture) => Math.abs(((((a.rot - b.rot) % 360) + 540) % 360) - 180);
  /** `b` stands against the right side of `a`. */
  const beside = (a: Furniture, b: Furniture) => {
    if (a === b || turned(a, b) > 0.5 || z0(a) >= z0(b) + heightOf(b) || z0(b) >= z0(a) + heightOf(a)) return false;
    const { c, s } = axis(a.rot), dx = b.x - a.x, dy = b.y - a.y;
    return Math.abs(dx * c + dy * s - (a.w + b.w) / 2) < 0.015 && Math.abs(-dx * s + dy * c) < (a.d + b.d) / 2 - 0.05;
  };
  const right = new Map(row.map((a) => [a, row.filter((b) => beside(a, b))])), left = new Map(row.map((b) => [b, row.filter((a) => right.get(a)!.includes(b))]));
  const grow = (fu: Furniture) => (units.has(fu) ? w - fu.w : 0);
  const stop = new WallStop(f), seen = new Set<Furniture>();
  for (const start of units) {
    if (seen.has(start)) continue;
    const run: Furniture[] = [start];
    seen.add(start);
    for (const x of run) for (const y of [...(left.get(x) ?? []), ...(right.get(x) ?? [])]) if (!seen.has(y)) { seen.add(y); run.push(y); }
    /** Where each of the row goes; `way` 1 keeps the left end, -1 the right one. */
    const laid = (way: 1 | -1) => {
      const by = new Map<Furniture, number>(), before = way > 0 ? left : right;
      const push = (x: Furniture): number => {
        if (!by.has(x)) { const n = before.get(x) ?? []; by.set(x, n.length ? Math.max(...n.map((y) => push(y) + grow(y))) : 0); }
        return by.get(x)!;
      };
      return run.map((x) => { const k = way * (push(x) + grow(x) / 2), { c, s } = axis(x.rot); return { fu: x, w: x.w + grow(x), x: +(x.x + k * c).toFixed(4), y: +(x.y + k * s).toFixed(4) }; });
    };
    const others = f.furniture.filter((x) => linesUp(x.kind) && !run.includes(x));
    const over = (a: Furniture) => others.some((b) => {
      if (z0(a) >= z0(b) + heightOf(b) || z0(b) >= z0(a) + heightOf(a)) return false;
      const { c, s } = axis(a.rot), t = axis(b.rot - a.rot), dx = b.x - a.x, dy = b.y - a.y;
      const bw = Math.abs(b.w * t.c) + Math.abs(b.d * t.s), bd = Math.abs(b.w * t.s) + Math.abs(b.d * t.c);
      return Math.abs(dx * c + dy * s) < (a.w + bw) / 2 - 0.01 && Math.abs(-dx * s + dy * c) < (a.d + bd) / 2 - 0.01;
    });
    const free = (list: ReturnType<typeof laid>) => list.every((p) => { const at = { ...p.fu, w: p.w, x: p.x, y: p.y }; return !stop.hits(at, 0.004) && !over(at); });
    const a = laid(1), b = laid(-1);
    for (const p of free(a) || !free(b) ? a : b) Object.assign(p.fu, { w: p.w, x: p.x, y: p.y });
  }
}

/** Gives every piece a width or a depth. What stands on them goes along. */
export function setSize(f: Floor, list: Furniture[], side: 'w' | 'd', v: number) {
  const on = f.furniture.map((x) => new Riders(f, x));
  const row = new Set(side === 'w' ? list.filter((fu) => isUnit(fu.kind) && !isHob(fu.kind) && inRow(fu)) : []);
  if (row.size) rowWidths(f, row, v);
  for (const fu of list) {
    if (row.has(fu)) continue;
    if (isTvMount(fu.kind)) resizeTv(f, fu, () => { fu[side] = v; });
    else if (goesInCorner(fu.kind)) resizeInCorner(fu, side === 'w' ? v : fu.w, side === 'd' ? v : fu.d);
    else if (side === 'd' && backStays(fu)) {
      const { c, s } = axis(fu.rot), by = (v - fu.d) / 2;
      fu.x = +(fu.x - s * by).toFixed(4); fu.y = +(fu.y + c * by).toFixed(4); fu.d = v;
    } else fu[side] = v;
  }
  for (const r of on) r.follow();
  for (const fu of list) if (isHob(fu.kind)) putDown(f, fu); // still all of it in the worktop
}

/** Gives every piece another height (`change`). What stands on them goes up or down along. */
export function setHeights(f: Floor, list: Furniture[], change: (fu: Furniture) => void) {
  const on = list.map((x) => new Riders(f, x));
  list.forEach(change);
  for (const r of on) r.follow();
}
/** Puts every piece at a height above the floor. What stands on another one of them stays on that. */
export const setLift = (f: Floor, list: Furniture[], z: number) => setHeights(f, bases(f, list), (fu) => { fu.z = z; });

const turned = (rot: number) => ((rot % 360) + 360) % 360;
/** The pieces that don't stand on another one of them. */
const bases = (f: Floor, list: Furniture[]) => { const on = new Set(list.flatMap((fu) => new Riders(f, fu).ids)); return list.filter((fu) => !on.has(fu.id)); };
/** Turns every piece where it stands. What stands on another one turns with that. */
export function turnEach(f: Floor, list: Furniture[], by: number) {
  for (const fu of bases(f, list)) if (!turnOnPost(f, fu, by)) withRiders(f, fu, () => { fu.rot = turned(fu.rot + by); });
}
export function setAngle(f: Floor, list: Furniture[], rot: number) {
  const first = bases(f, list);
  for (const fu of [...first, ...list.filter((x) => !first.includes(x))]) withRiders(f, fu, () => { fu.rot = turned(rot); });
}

// ------------------------------------------------------------------ bikes, columns and stairs

/** Stores a bike another way: it takes up other space, and may go to the wall. */
export function remount(f: Floor, fu: Furniture, mount: BikeMount) {
  fu.mount = mount;
  Object.assign(fu, bikeFootprint(fu.kind, mount, fu.bikeId));
  fu.z = undefined;
  if (isWallMount(mount)) { const ws = wallSnap(f, fu, fu.w, fu.d, 3); if (ws) Object.assign(fu, ws); }
}

/** Another holder for a bike, or another model of a holder; a finish that was picked for the one before does not go along. */
export function setHolder(fu: Furniture, id: string) {
  if (id === holdersOf(fu.kind, fu.mount)[0]?.id) delete fu.holder; else fu.holder = id;
  if (!BIKE[fu.kind]) { delete fu.color; delete fu.mat; }
}

/** Another kind of column or stairs. */
export function changeStructure(fu: Furniture, kind: string) {
  const from = DEF[fu.kind], to = DEF[kind];
  if (kind === fu.kind) return;
  // stairs take the usual size of their new shape, and so does a column that still had the usual one
  if (isStairs(kind) || (fu.w === from.w && fu.d === from.d)) { fu.w = to.w; fu.d = to.d; }
  if (isStairs(kind)) { const { flight: _f, steps: _s, rail, ...rest } = fu.stairs ?? {}; fu.stairs = rail === 'none' ? { ...rest, rail } : rest; }
  fu.kind = kind;
  if (fu.color && !looksFor(kind).some((l) => l.color === fu.color && l.mat === fu.mat)) { delete fu.color; delete fu.mat; }
}

export const allBikes = (list: Furniture[]) => list.every((fu) => isBike(fu.kind));
