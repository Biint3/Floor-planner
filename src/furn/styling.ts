// The small things a piece is shown with (books, a vase, a lamp) are drawn by its builder, each through `thing`.
// That gives one place to leave them out (a piece shown empty), or to note what stands where instead of drawing
// it, so that they can become objects of their own (unpack.ts).

import type { Parent } from './kit';

export interface Noted { op: string; g: Parent; x: number; y: number; z: number; args: (number | string)[] }
/** `on`: draw them. `notes`: write them down here instead. */
export const STYLING: { on: boolean; notes: Noted[] | null } = { on: true, notes: null };

/** To be asked before drawing one of the small things of things.ts at a place in `g`: whether to draw it. */
export function thing(g: Parent, op: string, x: number, y: number, z: number, ...args: (number | string)[]): boolean {
  if (!STYLING.on) return false;
  if (!STYLING.notes) return true;
  STYLING.notes.push({ op, g, x, y, z, args });
  return false;
}
