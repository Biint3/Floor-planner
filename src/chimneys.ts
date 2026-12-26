// The flue of a wood stove goes on up from its ceiling: through every floor above it, and out over the roof or the
// terrace it comes up on. Like the opening for stairs it is worked out from the stove, never stored, so it moves with it.
// The model is in three-chimney.ts.

import type { Floor, Furniture, Project, Pt } from './model';
import { baseKind } from './shops';

/** Radius of the insulated pipe above the room of the stove (m). */
export const FLUE = 0.1;
export interface Chimney { stove: Furniture; from: Floor; at: Pt }

/** Stoves that burn wood; their flue stands 2 cm behind their middle. */
const BURNS = new Set(['wood-stove', 'sauna-stove']);
const flueOf = (f: Furniture): Pt => { const a = (f.rot * Math.PI) / 180; return { x: f.x + 0.02 * Math.sin(a), y: f.y - 0.02 * Math.cos(a) }; };

/** The chimneys of the stoves on floor `i` itself. */
export const startingOn = (p: Project, i: number): Chimney[] => (p.floors[i]?.furniture ?? []).filter((f) => BURNS.has(baseKind(f.kind))).map((stove) => ({ stove, from: p.floors[i], at: flueOf(stove) }));
/** The chimneys that come up through floor `i` from the floors below. */
export const chimneysIn = (p: Project, i: number): Chimney[] => p.floors.slice(0, Math.max(0, i)).flatMap((_, k) => startingOn(p, k));

/** In the plan of a floor above: the pipe, and the plate around it. */
export const chimneySvg = (c: Chimney, esc: (t: string) => string) => `<g class="chimney" transform="translate(${c.at.x} ${c.at.y})"><title>Chimney of the wood stove on ${esc(c.from.name)}</title><circle r="${FLUE + 0.06}" class="chimney-plate"/><circle r="${FLUE}" class="chimney-pipe"/><circle r="${FLUE * 0.68}" class="chimney-hole"/></g>`;
