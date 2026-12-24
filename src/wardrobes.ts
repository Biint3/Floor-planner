// Which pieces are corner wardrobes (their shape: robeshape.ts; how they stand in a corner: corners.ts).

import { myItem } from './myitems';
import { baseKind } from './shops';

const kindOf = (kind: string) => myItem(kind)?.like || baseKind(kind);
export const isAngled = (kind: string) => kindOf(kind) === 'wardrobe-angled';
export const isCornerWardrobe = (kind: string) => kindOf(kind) === 'wardrobe-corner' || isAngled(kind);
/** Any wardrobe: the pieces a corner wardrobe closes up to. */
export const isWardrobe = (kind: string) => kindOf(kind) === 'wardrobe' || isCornerWardrobe(kind);
