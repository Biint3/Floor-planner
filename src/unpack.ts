// The things a piece is shown with (the vase on the sideboard, the books in the bookcase) are drawn along with it,
// until someone wants to move or remove one. Then they become objects of their own, all at once and in the same
// places, so nothing seems to change; the piece itself is shown empty from then on (`bare`).

import { DEF } from './furniture';
import type { Floor, Furniture } from './model';
import { uid } from './model';
import { boardsOf, canBeBare, settle, toRoom } from './surfaces';
import { thingsIn } from './three-furniture';

const round = (v: number, k = 1e4) => Math.round(v * k) / k;

/** The objects a piece is shown with, where they are in the room. Null when they are only decoration (or there are none). */
export function shownOn(fu: Furniture, floorHeight: number): Omit<Furniture, 'id'>[] | null {
  if (!canBeBare(fu.kind) || fu.bare) return null;
  const list = thingsIn(fu, floorHeight), boards = boardsOf(fu);
  if (!list.length) return null;
  return list.map((t) => {
    const z = boards.reduce((a, b) => (Math.abs(b - t.y) < Math.abs(a - t.y) ? b : a), boards[0]), p = toRoom(fu, { x: t.x, y: t.z });
    return {
      kind: t.kind, x: round(p.x), y: round(p.y), rot: round(((fu.rot - (t.turn * 180) / Math.PI) % 360 + 360) % 360, 100), w: round(t.w, 1e3), d: round(t.d, 1e3),
      // a millimetre or two over the board is how it was drawn
      z: Math.abs(z - t.y) < 0.02 ? z : round(t.y), style: t.style,
    };
  });
}

/** Turns what a piece is shown with into objects of their own. To be called inside a change (store.mutate). */
export function unpack(f: Floor, fu: Furniture): Furniture[] {
  const made = (shownOn(fu, f.height) ?? []).map((o): Furniture => ({ id: uid('fu'), ...o }));
  if (made.length) { f.furniture.push(...made); fu.bare = true; }
  return made;
}

/** A small thing is let go: it stands on what is there, and what that was shown with can be moved from then on. */
export function putDown(f: Floor, fu: Furniture) {
  const on = settle(f, fu);
  if (on && DEF[fu.kind]?.onTop) unpack(f, on);
}
