// Pieces in the shape of an L or for a corner: which ones stand in a corner of the room, the floor they cover and
// how they keep to their corner. Their shapes are in robeshape.ts, sofashape.ts and readingbench.ts.

import type { Furniture, Pt } from './model';
import { myItem } from './myitems';
import { readingOutline } from './readingbench';
import { robeOutline } from './robeshape';
import { benchOutline, isSaunaCorner } from './sauna';
import { baseKind } from './shops';
import { sofaOutline, sofaShape } from './sofashape';
import { isAngled, isCornerWardrobe } from './wardrobes';

/** The shape of an L-shaped sofa, also of one of the user's own; undefined for any other piece. */
export const sofaShapeOf = (kind: string) => sofaShape(myItem(kind)?.like || baseKind(kind));
export const isCornerSofa = (kind: string) => sofaShapeOf(kind) === 'corner';
/** A sauna bench along two walls, also one of the user's own. */
export const isCornerBench = (kind: string) => isSaunaCorner(myItem(kind)?.like || baseKind(kind));
/** The low reading bench with its slanted front, also one of the user's own. */
export const isReadingBench = (kind: string) => (myItem(kind)?.like || baseKind(kind)) === 'reading-bench';
/** Stands with its back left corner in a corner of the room, a side along each wall. */
export const goesInCorner = (kind: string) => isCornerWardrobe(kind) || isCornerSofa(kind) || isCornerBench(kind) || isReadingBench(kind);

/** The floor a piece covers when that is not its whole w × d box, in its own frame. */
export function footprint({ kind, w, d, mirrored }: Pick<Furniture, 'kind' | 'w' | 'd' | 'mirrored'>): Pt[] | null {
  const shape = outline(kind, w, d);
  return shape && mirrored ? shape.map((p) => ({ x: -p.x, y: p.y })).reverse() : shape;
}
function outline(kind: string, w: number, d: number): Pt[] | null {
  if (isCornerWardrobe(kind)) return robeOutline(isAngled(kind), w, d);
  if (isCornerBench(kind)) return benchOutline(w, d);
  if (isReadingBench(kind)) return readingOutline(w, d);
  const sofa = sofaShapeOf(kind);
  return sofa ? sofaOutline(sofa, w, d) : null;
}

/** Gives a piece in a corner other sides, with its back corner staying where it is. */
export function resizeInCorner(fu: Pick<Furniture, 'x' | 'y' | 'w' | 'd' | 'rot'>, w: number, d: number) {
  const a = (fu.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), u = (w - fu.w) / 2, v = (d - fu.d) / 2;
  fu.x = +(fu.x + u * c - v * s).toFixed(4); fu.y = +(fu.y + u * s + v * c).toFixed(4);
  fu.w = w; fu.d = d;
}

/** How far from the pointer a piece that is being placed may line up: a click in the corner itself has to do for one that goes there. */
export const placeReach = (d: { kind: string; w: number; d: number }) => (goesInCorner(d.kind) ? Math.max(0.9, Math.hypot(d.w, d.d) / 2 + 0.15) : 0.9);
