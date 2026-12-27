// Mirroring furniture: one piece where it stands, or a group as a whole.
// Most pieces only get `mirrored`, which draws the same model the other way round. A corner piece, a sofa with a chaise
// and stairs have a left and a right version of their own, so that everything that knows their shape keeps working.

import { goesInCorner } from './corners';
import { isDressing, setDrape, sideOfDrape } from './curtains';
import type { Floor, Furniture } from './model';
import { boundsOf, type Ref } from './selection';
import { railSide, isBeam, isColumn, isFloorArea, isStairs, isTerraceSteps, turns } from './structure';
import { allOn, local, Riders, toRoom } from './surfaces';
import { TV_STAND } from './tvstand';

/** The same from both sides, so there is nothing to mirror; and a clock would run backwards. */
const EVEN = new Set(['rug', 'rug-round', 'coffee-round', 'pouf', 'stool', 'ceiling-lamp', 'ceiling-spot', 'pendant-globe', 'led-strip', 'projector-screen', 'tv-mount', TV_STAND, 'mirror-round', 'mirror-tall', 'wall-clock', 'table-clock']);
export const canMirror = (fu: Pick<Furniture, 'kind'>) => !EVEN.has(fu.kind) && !isDressing(fu.kind) && !isColumn(fu.kind) && !isBeam(fu.kind) && !isTerraceSteps(fu.kind) && !isFloorArea(fu.kind);

const CHAISE: Record<string, string> = { 'sofa-chaise-left': 'sofa-chaise-right', 'sofa-chaise-right': 'sofa-chaise-left' };
const OTHER = { left: 'right', right: 'left', both: 'both', none: 'none' } as const;
const deg = (a: number) => ((a % 360) + 360) % 360;

/** Left becomes right, in the piece's own frame. Not for corner pieces: those also turn. */
function swapSides(fu: Furniture) {
  if (isDressing(fu.kind)) { if (sideOfDrape(fu) !== 'both') setDrape(fu, { side: OTHER[sideOfDrape(fu)] as 'left' | 'right' }); return; }
  if (!canMirror(fu)) return;
  if (CHAISE[fu.kind]) fu.kind = CHAISE[fu.kind];
  else if (isStairs(fu.kind)) {
    const s = { ...fu.stairs };
    if (s.rail || !turns(fu.kind)) s.rail = OTHER[railSide(fu)]; // the usual rail of stairs that turn follows the turn
    if (turns(fu.kind)) s.turn = s.turn === 'left' ? 'right' : 'left';
    fu.stairs = s;
  } else if (fu.mirrored) delete fu.mirrored;
  else fu.mirrored = true;
}

/** The mirror image of a piece in a line through `at` that runs along `at.rot` (0: up and down the plan). */
function reflect(fu: Furniture, at: { x: number; y: number; rot: number }) {
  const q = local(at, fu), p = toRoom(at, { x: -q.x, y: q.y }), cornered = goesInCorner(fu.kind);
  fu.x = +p.x.toFixed(4); fu.y = +p.y.toFixed(4);
  // the mirror image of an L is the same L turned a quarter, with its two sides swapped
  fu.rot = deg(2 * at.rot - fu.rot + (cornered ? 90 : 0));
  if (cornered) [fu.w, fu.d] = [fu.d, fu.w]; else swapSides(fu);
}

/** Mirrors a piece where it stands, with what is on it: its back stays where it is. A corner piece is mirrored left to
 *  right as the plan shows it, on the floor it already covers. */
export function mirror(f: Floor, fu: Furniture) {
  const lying = goesInCorner(fu.kind) && Math.abs(Math.sin((fu.rot * Math.PI) / 180)) > 0.7072;
  const at = { x: fu.x, y: fu.y, rot: fu.rot + (lying ? 90 : 0) };
  for (const o of [...allOn(f, fu), fu]) reflect(o, at);
}

/** Mirrors the furniture of a group as a whole, left to right in the plan, around its middle, with what stands on it. */
export function mirrorGroup(f: Floor, items: Ref[]) {
  const own = items.filter((r) => r.type === 'furniture'), b = boundsOf(f, own), ids = new Set(own.map((r) => r.id));
  if (!b) return;
  for (const fu of f.furniture.filter((x) => ids.has(x.id))) for (const id of new Riders(f, fu).ids) ids.add(id);
  const at = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, rot: 0 };
  for (const fu of f.furniture) if (ids.has(fu.id)) reflect(fu, at);
}
