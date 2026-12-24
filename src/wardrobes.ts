// Which pieces are corner wardrobes, the floor they cover and how they stand in a corner (their shape: robeshape.ts).

import type { Furniture, Pt } from './model';
import { myItem } from './myitems';
import { robeOutline } from './robeshape';
import { baseKind } from './shops';

const kindOf = (kind: string) => myItem(kind)?.like || baseKind(kind);
export const isAngled = (kind: string) => kindOf(kind) === 'wardrobe-angled';
export const isCornerWardrobe = (kind: string) => kindOf(kind) === 'wardrobe-corner' || isAngled(kind);
/** Any wardrobe: the pieces a corner wardrobe closes up to. */
export const isWardrobe = (kind: string) => kindOf(kind) === 'wardrobe' || isCornerWardrobe(kind);

/** The floor a piece covers when that is not its whole w × d box, in its own frame. */
export const footprint = (kind: string, w: number, d: number): Pt[] | null => (isCornerWardrobe(kind) ? robeOutline(isAngled(kind), w, d) : null);

/** Gives a corner wardrobe other sides, with its back corner staying where it is. */
export function resizeInCorner(fu: Pick<Furniture, 'x' | 'y' | 'w' | 'd' | 'rot'>, w: number, d: number) {
  const a = (fu.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), u = (w - fu.w) / 2, v = (d - fu.d) / 2;
  fu.x = +(fu.x + u * c - v * s).toFixed(4); fu.y = +(fu.y + u * s + v * c).toFixed(4);
  fu.w = w; fu.d = d;
}

/** How far from the pointer a piece that is being placed may line up: a click in the corner itself has to do for a corner wardrobe. */
export const placeReach = (d: { kind: string; w: number; d: number }) => (isCornerWardrobe(d.kind) ? Math.max(0.9, Math.hypot(d.w, d.d) / 2 + 0.15) : 0.9);
