// Which piece covers which in the plan, seen from above.

import { defaultBikeZ, isBike } from './bikes';
import { DEF } from './furniture';
import type { Furniture } from './model';
import { myItem } from './myitems';
import { shopItem } from './shops';
import { isBeam, isColumn, isFloorArea, isStairs, isTerraceSteps } from './structure';
import { isBase } from './units';

/** Pieces to sit on count by their seat, not their back: they slide under a table top. */
const SEAT = new Set(['chair', 'office-chair', 'dining-bench', 'sauna-bench-low', 'armchair', 'lounge-chair', 'sofa', 'sofa-bed', 'sofa-corner', 'sofa-chaise-left', 'sofa-chaise-right']);
/** Worktops and what is built in under them stay in the order they were placed, so a dishwasher drawn on a counter shows. */
const WORKTOP = new Set(['kitchen-run', 'island', 'stove', 'dishwasher', 'vanity', 'washer', 'dryer', 'utility-counter']);
/** Things stand inside or under these: they never hide them. */
const OPEN = new Set(['bike-shelter', 'shower']);

/** Cover height of what hangs from the ceiling. */
export const OVERHEAD = 10;

/** Height (m) at which a piece covers what is below it. Rugs are 0, the floor itself is below them; higher pieces are drawn over lower ones. */
export function coverHeight(f: Furniture): number {
  const mine = myItem(f.kind), kind = mine?.like ?? shopItem(f.kind)?.like ?? f.kind;
  const def = DEF[f.kind], h = def?.h ?? 0.8, z = f.z ?? def?.z ?? 0;
  if (isFloorArea(kind)) return -1;
  if (kind.startsWith('rug')) return 0;
  if (isBeam(kind)) return 0.02; // drawn as an outline over the rest, but what stands under it is what one clicks
  if (def?.ceiling || DEF[kind]?.ceiling || f.mount === 'ceiling') return OVERHEAD;
  if (isBike(f.kind)) return (f.z ?? defaultBikeZ(f.mount ?? 'floor')) + 1;
  if (def?.onTop) return Math.max(3, z + h);
  if (OPEN.has(kind) || isStairs(kind) || isTerraceSteps(kind)) return 0.05;
  if (SEAT.has(kind)) return z + 0.45;
  if (WORKTOP.has(kind) || isBase(kind)) return z + 0.9;
  // a small item of one's own (a lamp, a printer) is more likely to stand on the table than under it
  if (mine && !mine.like && f.w * f.d < 0.3) return Math.max(3, z + h);
  return z + h;
}

/** What keeps the light of one side from the other, as a wall does: posts and stairs. Furniture never does, however tall
 *  or stacked: behind it is a wall of its own, and the narrow gaps beside it would get light from outside. */
export function likeWall(f: Furniture): boolean {
  const kind = myItem(f.kind)?.like ?? shopItem(f.kind)?.like ?? f.kind;
  return isColumn(kind) || isStairs(kind);
}

/** The pieces from the lowest to the highest; equal ones in the order they were placed. */
export function stacked(list: Furniture[]): Furniture[] {
  return list.map((f) => [f, coverHeight(f)] as const).sort((a, b) => a[1] - b[1]).map(([f]) => f);
}
