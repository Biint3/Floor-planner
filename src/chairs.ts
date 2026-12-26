// The chairs a table or desk comes with. They are drawn along with it, all alike, until someone wants to turn or move
// one by itself. Then they become pieces of their own, in the same places, and the table is drawn without (`loose`).

import { chairGapOf, DEF, hasChairs } from './furniture';
import type { Floor, Furniture } from './model';
import { uid } from './model';
import { toRoom } from './surfaces';

/** A table or desk that is drawn with its chairs. */
export const chairsAlong = (f: Pick<Furniture, 'kind' | 'loose'>) => hasChairs(f.kind) && !f.loose;

/** Where the chairs of a table or desk stand, around its middle: the middle of each seat, and how far it is turned
 *  (degrees, clockwise in plan; 0 is with its back to the top). The front ones come first. */
export function chairSpots(kind: string, w: number, d: number, gap: number): { x: number; y: number; rot: number }[] {
  if (kind === 'desk') return [{ x: 0, y: d / 2 + gap, rot: 180 }];
  if (kind === 'dining-round') {
    const n = w > 1.3 ? 6 : 4, r = w / 2 + gap;
    return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + Math.PI / 4; return { x: Math.cos(a) * r, y: Math.sin(a) * r, rot: (a * 180) / Math.PI + 90 }; });
  }
  const n = Math.max(1, Math.round((w - 0.2) / 0.6)), xs = Array.from({ length: n }, (_, i) => -w / 2 + (w / n) * (i + 0.5));
  const front = xs.map((x) => ({ x, y: d / 2 + gap, rot: 180 }));
  if (kind === 'dining-wall') return front;
  return [...front, ...xs.map((x) => ({ x, y: -d / 2 - gap, rot: 0 })), ...(w > 1.5 ? [{ x: -w / 2 - gap, y: 0, rot: 270 }, { x: w / 2 + gap, y: 0, rot: 90 }] : [])];
}

const idOf = (table: Furniture, i: number) => `${table.id}~c${i}`;
const isFrom = (table: Furniture, id: string) => id.startsWith(`${table.id}~c`);

/** The chairs that were made loose from this table and are still there. */
export const looseChairs = (f: Floor, table: Furniture) => f.furniture.filter((x) => isFrom(table, x.id));

/** Turns the chairs of a table into pieces of their own. To be called inside a change (store.mutate). */
export function loosen(f: Floor, table: Furniture): Furniture[] {
  if (!chairsAlong(table)) return [];
  const kind = table.kind === 'desk' ? 'office-chair' : 'chair', { w, d } = DEF[kind], m = table.mirrored ? -1 : 1;
  // dining chairs are made of the same wood as their table; the desk chair has its own colours
  const look: Partial<Furniture> = {};
  if (kind === 'chair') for (const k of ['color', 'mat', 'finish'] as const) if (table[k] !== undefined) Object.assign(look, { [k]: table[k] });
  const made = chairSpots(table.kind, table.w, table.d, chairGapOf(table)).map((s, i): Furniture => {
    const p = toRoom(table, { x: m * s.x, y: s.y });
    // named after the table: two people who do this at the same moment in a shared case get the same chairs, not twice as many
    const id = f.furniture.some((x) => x.id === idOf(table, i)) ? uid('f') : idOf(table, i);
    return { id, kind, x: +p.x.toFixed(4), y: +p.y.toFixed(4), w, d, rot: +((((table.rot + m * s.rot) % 360) + 360) % 360).toFixed(2), ...look };
  });
  f.furniture.push(...made);
  table.loose = true;
  return made;
}

/** The chairs belong to the table again, back in their places around it. */
export function gather(f: Floor, table: Furniture) {
  f.furniture = f.furniture.filter((x) => !isFrom(table, x.id));
  delete table.loose;
}
