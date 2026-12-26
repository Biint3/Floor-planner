// The things a piece is shown with (the vase on the sideboard, the books in the bookcase) are drawn along with it,
// until someone wants to move or remove one. Then they become objects of their own, all at once and in the same
// places, so nothing seems to change; the piece itself is shown empty from then on (`bare`).

import { DEF } from './furniture';
import type { Floor, Furniture } from './model';
import { uid } from './model';
import { baseOf, boardsOf, canBeBare, finishStack, freeSpot, heightOf, hostOf, isHob, keepOn, local, settle, toRoom } from './surfaces';
import { styleSize } from './furn/objects';
import { thingsIn } from './three-furniture';

const round = (v: number, k = 1e4) => Math.round(v * k) / k;

/** The objects a piece is shown with, where they are in the room. Null when they are only decoration (or there are none). */
export function shownOn(fu: Furniture, floorHeight: number): Omit<Furniture, 'id'>[] | null {
  if (!canBeBare(fu.kind) || fu.bare) return null;
  const list = thingsIn(fu, floorHeight), boards = boardsOf(fu);
  if (!list.length) return null;
  return list.map((t) => {
    const z = boards.reduce((a, b) => (Math.abs(b - t.y) < Math.abs(a - t.y) ? b : a), boards[0]), m = fu.mirrored ? -1 : 1, p = toRoom(fu, { x: m * t.x, y: t.z });
    return {
      kind: t.kind, x: round(p.x), y: round(p.y), rot: round(((fu.rot - (m * t.turn * 180) / Math.PI) % 360 + 360) % 360, 100), w: round(t.w, 1e3), d: round(t.d, 1e3),
      // a millimetre or two over the board is how it was drawn
      z: Math.abs(z - t.y) < 0.02 ? z : round(t.y), style: t.style, ...(fu.mirrored ? { mirrored: true } : {}),
    };
  });
}

/** Turns what a piece is shown with into objects of their own. To be called inside a change (store.mutate). */
export function unpack(f: Floor, fu: Furniture): Furniture[] {
  // named after the piece: two people who do this at the same moment in a shared case get the same objects, not twice as many
  const made = (shownOn(fu, f.height) ?? []).map((o, i): Furniture => { const id = `${fu.id}~${i}`; return { id: f.furniture.some((x) => x.id === id) ? uid('f') : id, ...o }; });
  if (made.length) { f.furniture.push(...made); fu.bare = true; }
  return made;
}

/** How high a small thing is, as it is drawn. */
export const tall = (o: Pick<Furniture, 'kind' | 'h' | 'style'>) => (o.style ? styleSize(o.style).h : heightOf(o));

/** Which of the things a piece is drawn with is at a point (`up` from the floor; without it, seen from above): its place
 *  in the list of shownOn, or -1. */
export function shownAt(fu: Furniture, floorHeight: number, p: { x: number; y: number; up?: number }): number {
  const top = Math.max(...boardsOf(fu));
  let best = -1, size = Infinity;
  (shownOn(fu, floorHeight) ?? []).forEach((o, i) => {
    const h = tall(o), q = local(o, p), v = o.w * o.d * h;
    if (Math.abs(q.x) < o.w / 2 + 0.012 && Math.abs(q.y) < o.d / 2 + 0.012 && (p.up === undefined ? o.z! > top - 0.03 : p.up > o.z! + 0.003 && p.up < o.z! + h + 0.012) && v < size) { best = i; size = v; }
  });
  return best;
}

/** A second one of a small thing, in a free place on the same piece, or beside it. */
export function duplicateThing(f: Floor, fu: Furniture): Furniture {
  const on = hostOf(f, fu), c: Furniture = { ...fu, id: uid('f'), x: fu.x + fu.w, y: fu.y };
  if (on) unpack(f, on);
  const at = on && freeSpot(f, on, { w: fu.w, d: fu.d, h: tall(fu) }, baseOf(fu));
  if (at) Object.assign(c, at);
  f.furniture.push(c);
  if (!at) putDown(f, c);
  return c;
}

/** A small thing is let go: it stands on what is there, and what that was shown with can be moved from then on. When
 *  only the place in the plan was picked, not the shelf (`aimed`), it goes to one where nothing is in the way. */
export function putDown(f: Floor, fu: Furniture, aimed = false) {
  const chosen = aimed || !!hostOf(f, fu), on = settle(f, fu);
  finishStack(f, fu);
  if (on && isHob(fu.kind)) keepOn(on, fu);
  if (!on || !DEF[fu.kind]?.onTop || !unpack(f, on).length || chosen) return;
  delete fu.z;
  settle(f, fu);
}
