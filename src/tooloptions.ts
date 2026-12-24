// What the drawing tools make: the kind of wall, door and window picked in the bar of the tool
// (toolbar-ui.ts). The same functions make the preview under the pointer and the thing itself.

import { typeOf } from './joinery';
import { uid, type Floor, type Opening, type OpeningKind, type Pt, type Wall } from './model';
import { changeKind, newOpening, resizeOpening } from './openings';
import { newRail } from './railings';

export type WallKind = 'inner' | 'outer' | 'rail';

export const toolOptions: { wall: WallKind; door: OpeningKind; doorWidth: number | null; design: string | null; windowWidth: number;
  /** Paint: the colour (null takes paint off), and whether a click does the whole room. */
  paint: string | null; paintRoom: boolean } = {
  wall: 'inner', door: 'door', doorWidth: null, design: null, windowWidth: typeOf('window').width,
  paint: '#aab59c', paintRoom: false,
};

const RAIL_THICKNESS = 0.08;
/** Where the thickness of each kind is kept; 'fp.wallT' is also the setting in the Rooms tab. */
const KEY = { inner: 'fp.wallT', outer: 'fp.wallTOuter' };
export const WALL_THICKNESS = { inner: [0.1, 0.12, 0.15, 0.2], outer: [0.3, 0.35, 0.4, 0.45] };

export function wallThickness(kind: WallKind = toolOptions.wall): number {
  return kind === 'rail' ? RAIL_THICKNESS : Number(localStorage.getItem(KEY[kind])) || (kind === 'outer' ? 0.35 : 0.12);
}
export function setWallThickness(kind: 'inner' | 'outer', t: number) { localStorage.setItem(KEY[kind], String(t)); }

export function newWall(a: Pt, b: Pt): Wall {
  const kind = toolOptions.wall;
  return { id: uid('w'), a, b, thickness: wallThickness(), exterior: kind !== 'inner', ...(kind === 'rail' ? { rail: newRail('bars') } : {}) };
}

/** The door or window a click at `p` puts on the wall; null when there is no space. */
export function pickedOpening(f: Floor, w: Wall, p: Pt, tool: 'door' | 'window', id: string): Opening | null {
  const o = newOpening(f, w, p, tool, id);
  if (!o) return null;
  if (tool === 'window') {
    if (toolOptions.design) o.style = toolOptions.design;
    if (toolOptions.windowWidth !== o.width) resizeOpening(f, o, toolOptions.windowWidth);
    return o;
  }
  if (w.rail) return o; // a gate
  if (toolOptions.door !== o.kind) changeKind(f, o, toolOptions.door);
  const width = toolOptions.doorWidth ?? typeOf(o.kind).width;
  if (width !== o.width) resizeOpening(f, o, width);
  return o;
}
