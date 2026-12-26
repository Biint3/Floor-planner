// A washer and a dryer in one place, one on top of the other. The link is never stored: a machine whose underside is at
// the top of another one, over its middle, stands on it. Putting them there is in surfaces.ts.

import { corners, overlaps, WallStop } from './collide';
import { DEF } from './furniture';
import type { Floor, Furniture, Pt } from './model';
import { myItem } from './myitems';
import { baseKind } from './shops';

/** How far apart the middles of two machines can be for one to go on the other (m). */
const REACH = 0.22;

const kindOf = (kind: string) => myItem(kind)?.like ?? baseKind(kind);
export const isMachine = (kind: string) => { const k = kindOf(kind); return k === 'washer' || k === 'dryer'; };
export const isDryer = (kind: string) => kindOf(kind) === 'dryer';
export const machineHeight = (fu: Pick<Furniture, 'kind' | 'h'>) => fu.h ?? DEF[fu.kind]?.h ?? 0.85;

const far = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const isOn = (up: Furniture, low: Furniture) => up !== low && up.id !== low.id && isMachine(up.kind) && isMachine(low.kind) && !low.z
  && Math.abs((up.z ?? 0) - machineHeight(low)) < 0.02 && far(up, low) < REACH;

/** The machine that stands on this one. */
export const machineOver = (f: Floor, fu: Furniture): Furniture | null => (isMachine(fu.kind) ? f.furniture.find((o) => isOn(o, fu)) ?? null : null);
/** The machine this one stands on. */
export const machineUnder = (f: Floor, fu: Furniture): Furniture | null => (isMachine(fu.kind) ? f.furniture.find((o) => isOn(fu, o)) ?? null : null);

/** The machine this one would go on at a point: the nearest one on the floor that has none on it. Two is the most. */
export function machineFor(f: Floor, fu: Furniture, at: Pt = fu): Furniture | null {
  if (!isMachine(fu.kind) || machineOver(f, fu)) return null;
  const free = (o: Furniture) => { const up = machineOver(f, o); return !up || up.id === fu.id; };
  return f.furniture.filter((o) => o.id !== fu.id && isMachine(o.kind) && !o.z && far(o, at) < REACH && free(o)).sort((a, b) => far(a, at) - far(b, at))[0] ?? null;
}

/** The washer or dryer nearest to this one that it could make a pair with: the other kind, by itself on the floor. */
export function machineToPair(f: Floor, fu: Furniture, within = 4): Furniture | null {
  return f.furniture.filter((o) => isMachine(o.kind) && isDryer(o.kind) !== isDryer(fu.kind) && !o.z && !machineOver(f, o) && far(o, fu) <= within).sort((a, b) => far(a, fu) - far(b, fu))[0] ?? null;
}

/** A place on the floor for the upper one of a pair: beside the lower one or in front of it, where nothing is in the way. */
export function besideMachine(f: Floor, low: Furniture, up: Furniture): Pt {
  const a = (low.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), stop = new WallStop(f), across = (low.w + up.w) / 2 + 0.005, back = (up.d - low.d) / 2;
  const at = ([[across, back], [-across, back], [0, (low.d + up.d) / 2 + 0.05]] as const).map(([x, y]) => ({ x: +(low.x + x * c - y * s).toFixed(4), y: +(low.y + x * s + y * c).toFixed(4) }));
  const box = (p: Pt) => ({ ...p, w: up.w, d: up.d, rot: low.rot });
  const others = f.furniture.filter((o) => o !== low && o !== up && !DEF[o.kind]?.wall && !DEF[o.kind]?.ceiling && !DEF[o.kind]?.onTop && !o.kind.startsWith('rug') && !o.mount).map((o) => corners(o, 0.01));
  const clear = at.filter((p) => !stop.hits(box(p)));
  return clear.find((p) => !others.some((o) => overlaps(corners(box(p), 0.01), o))) ?? clear[0] ?? at[0];
}

/** As it is drawn: with another machine on it, nothing else lies on its top. */
export const withMachine = (f: Floor, fu: Furniture): Furniture => (machineOver(f, fu) ? { ...fu, bare: true } : fu);
