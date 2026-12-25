// The secretary desk (sekretær): a small case on legs with a slanted front that folds down into a writing surface. Its
// measures, and what it covers closed and open; the 3D model is in furn/secretary.ts.
// Local frame as in furniture.ts: centred, back at y = -d/2. `down` says that the writing surface is folded down; `d`
// is then the whole depth, with the leaf.

import type { Furniture } from './model';

export const SECRETARY = {
  /** Height of the writing surface, and of the underside of the case, with a drawer between them. */
  desk: 0.74, under: 0.58,
  /** How far the slanted front runs back between the writing surface and the top. */
  run: 0.23,
  /** How far the leaf reaches out in front of the case when it is down. */
  leaf: 0.32,
  /** Thickness of the sides. */
  side: 0.018,
};
type Sized = Pick<Furniture, 'd' | 'down'>;
/** Depth of the case without the leaf. */
export const caseDepth = (f: Sized) => (f.down ? Math.max(0.2, f.d - SECRETARY.leaf) : f.d);
/** Depth of the narrow top, behind the slanted front. */
export const topDepth = (f: Sized) => { const c = caseDepth(f); return Math.max(c * 0.4, c - SECRETARY.run); };

/** Opens or closes it (in place): its back stays where it is. */
export function foldSecretary(f: Furniture, down: boolean) {
  if (!!f.down === down) return;
  const by = down ? SECRETARY.leaf : caseDepth(f) - f.d, a = (f.rot * Math.PI) / 180;
  f.x = +(f.x - (Math.sin(a) * by) / 2).toFixed(4);
  f.y = +(f.y + (Math.cos(a) * by) / 2).toFixed(4);
  f.d = +(f.d + by).toFixed(4);
  if (down) f.down = true; else delete f.down;
}

/** The plan drawing: the top with the slanted front before it, or with the desk open, its compartments, desk and leaf. */
export function secretarySymbol(w: number, d: number, down?: boolean): string {
  const f = { d, down }, c = caseDepth(f), t = topDepth(f), x = -w / 2, y = -d / 2, s = SECRETARY.side;
  const rect = (x0: number, y0: number, a: number, b: number, cls: string) => `<rect x="${x0}" y="${y0}" width="${a}" height="${b}" class="${cls}"/>`;
  return (down ? rect(x + s, y + c, w - 2 * s, d - c, 'm-wood-l') : '') + rect(x, y, w, c, 'm-wood') + (down ? rect(x + s, y + t, w - 2 * s, c - t, 'm-wood-l') : '') +
    `<line x1="${x}" y1="${y + t}" x2="${-x}" y2="${y + t}"/>` + (down ? '' : `<circle cx="0" cy="${y + t + 0.05}" r="0.012" class="m-steel-d"/>`);
}
