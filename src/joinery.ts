// What doors and windows look like: their types, designs, finishes and handles, and how each design is
// divided into frames, panels and panes. The 3D view (three-walls.ts) and the pictures in the panel
// (openingpics.ts) both build on these divisions, so they always match.

import type { Look } from './looks';
import type { HandleMetal, Opening, OpeningKind, Surface } from './model';

export type Family = 'leaf' | 'slider' | 'window' | 'gap';
export const familyOf = (k: OpeningKind): Family => (k === 'window' || k === 'slider' || k === 'gap' ? k : 'leaf');

export interface OpeningType {
  kind: OpeningKind; label: string; hint: string;
  /** Usual width, the widths offered, and the range that makes sense (m). */
  width: number; widths: number[]; min: number; max: number;
}
const DOOR_WIDTHS = [0.7, 0.8, 0.9, 1.0];
export const TYPES: OpeningType[] = [
  { kind: 'door', label: 'Hinged', hint: 'One leaf that swings', width: 0.9, widths: DOOR_WIDTHS, min: 0.5, max: 1.25 },
  { kind: 'double', label: 'Double', hint: 'Two leaves that swing apart', width: 1.4, widths: [1.2, 1.4, 1.6, 1.8], min: 1, max: 2.6 },
  { kind: 'pocket', label: 'Pocket', hint: 'Slides into the wall, no floor space needed', width: 0.9, widths: DOOR_WIDTHS, min: 0.5, max: 1.4 },
  { kind: 'barn', label: 'Barn', hint: 'Slides along the wall on a rail', width: 0.9, widths: [0.8, 0.9, 1.0, 1.2], min: 0.5, max: 1.6 },
  { kind: 'folding', label: 'Folding', hint: 'Folds up against the side', width: 0.9, widths: [0.8, 1.0, 1.6, 2.4], min: 0.6, max: 4 },
  { kind: 'slider', label: 'Glass slider', hint: 'Big sliding panes, for a terrace or balcony', width: 1.8, widths: [1.6, 1.8, 2.4, 3.0], min: 1.2, max: 6 },
  { kind: 'window', label: 'Window', hint: '', width: 1.2, widths: [0.6, 0.9, 1.2, 1.8], min: 0.3, max: 6 },
  { kind: 'gap', label: 'Open', hint: 'An opening without a door', width: 1.0, widths: [0.8, 1.0, 1.4, 2.0], min: 0.3, max: 8 },
];
export const typeOf = (k: OpeningKind) => TYPES.find((t) => t.kind === k) ?? TYPES[0];

export interface Design { id: string; label: string }
/** The first of each is what an opening has when nothing is picked. */
const DESIGNS: Record<Family, Design[]> = {
  leaf: [
    { id: 'panel', label: 'Panelled' }, { id: 'flush', label: 'Flush' }, { id: 'shaker', label: 'Shaker' }, { id: 'planks', label: 'Planks' },
    { id: 'slats', label: 'Slatted' }, { id: 'half', label: 'Half glass' }, { id: 'glazed', label: 'Full glass' }, { id: 'steel', label: 'Steel grid' },
  ],
  slider: [{ id: 'two', label: 'Two panes' }, { id: 'three', label: 'Three panes' }, { id: 'grid', label: 'Steel grid' }],
  window: [
    { id: 'casement', label: 'Casement' }, { id: 'fixed', label: 'Fixed' }, { id: 'cross', label: 'Dannebrog' },
    { id: 'bars', label: 'Cottage bars' }, { id: 'sash', label: 'Sash' }, { id: 'steel', label: 'Steel grid' },
  ],
  gap: [],
};
export const designsFor = (k: OpeningKind) => DESIGNS[familyOf(k)];
export function designOf(o: Opening): string {
  const all = designsFor(o.kind);
  return all.find((d) => d.id === o.style)?.id ?? (o.kind === 'barn' ? 'planks' : all[0]?.id ?? '');
}
/** Whether a door lets daylight through. */
export const isGlazed = (o: Opening) => o.kind === 'window' || o.kind === 'slider' || (familyOf(o.kind) === 'leaf' && ['half', 'glazed', 'steel'].includes(designOf(o)));

const F = (name: string, mat: Surface, color: string): Look => ({ name, mat, color });
const WHITE = F('White', 'paint', '#f3f1ec'), BLACK = F('Black', 'paint', '#2a2b2d'), OAK = F('Oak', 'oak', '#c69a66'), WALNUT = F('Walnut', 'walnut', '#6e4a33');
const GREEN = F('Bottle green', 'gloss', '#2f3d3a'), GRAPHITE = F('Graphite', 'paint', '#34373a');
/** Wood in a mustard-orange stain; the lining of the opening and a door's frame are made of it too. */
const STAINED = F('Mustard orange wood', 'stained', '#cb9440');
const FINISHES: Record<Family, Look[]> = {
  leaf: [WHITE, F('Cashmere', 'paint', '#cdc1af'), F('Sage', 'paint', '#97a38c'), F('Midnight', 'paint', '#2f3f52'), GREEN, BLACK, OAK, WALNUT, STAINED],
  slider: [GRAPHITE, WHITE, BLACK, OAK, STAINED],
  window: [WHITE, GRAPHITE, GREEN, OAK, STAINED],
  gap: [],
};
export const finishesFor = (k: OpeningKind) => FINISHES[familyOf(k)];
export function finishOf(o: Opening, exterior: boolean): Look {
  const all = finishesFor(o.kind);
  if (o.color) return all.find((l) => l.color === o.color && l.mat === o.mat) ?? { name: 'Own colour', mat: o.mat ?? 'paint', color: o.color };
  if (exterior && (o.kind === 'door' || o.kind === 'double')) return GREEN; // a front door
  return designOf(o) === 'steel' ? BLACK : all[0] ?? WHITE;
}

export const HANDLES: { id: HandleMetal; label: string; color: string; mat: Surface }[] = [
  { id: 'chrome', label: 'Chrome', color: '#d5d9dc', mat: 'chrome' }, { id: 'black', label: 'Black', color: '#2a2b2e', mat: 'black-metal' }, { id: 'brass', label: 'Brass', color: '#b98f4e', mat: 'brass' },
];
export const handleOf = (o: Opening) => HANDLES.find((h) => h.id === o.handle) ?? HANDLES[0];

/** Bottom and top of an opening in a wall of height H. */
export function openingSpan(o: Opening, H: number): [number, number] {
  if (o.kind === 'window') { const sill = o.sill ?? 0.9; return [sill, Math.min(H - 0.05, sill + (o.height ?? 1.2))]; }
  // (a height under 1.8 m on a door was left behind when it was changed from a window)
  const h = o.height && o.height >= 1.8 ? o.height : o.kind === 'gap' ? 2.2 : 2.1;
  return [0, Math.min(h, H - (o.kind === 'gap' ? 0 : 0.05))];
}

/** Part of a leaf, seen from the front: x from its hinge side, y up from its bottom (m). */
export interface Part { x: number; y: number; w: number; h: number; as: 'frame' | 'field' | 'raised' | 'bar' | 'glass' }

/** How a door leaf of a design is made up. */
export function leafParts(design: string, w: number, h: number): Part[] {
  const out: Part[] = [];
  const add = (as: Part['as'], x: number, y: number, pw: number, ph: number) => { if (pw > 0.004 && ph > 0.004) out.push({ as, x, y, w: pw, h: ph }); };
  if (design === 'flush') { add('frame', 0, 0, w, h); return out; }
  if (design === 'planks' || design === 'slats') {
    add('field', 0.004, 0.004, w - 0.008, h - 0.008);
    const n = Math.max(2, Math.round(w / (design === 'planks' ? 0.13 : 0.045))), u = w / n, gap = design === 'planks' ? 0.005 : 0.014;
    for (let i = 0; i < n; i++) add('frame', i * u + gap / 2, 0, u - gap, h);
    return out;
  }
  const steel = design === 'steel', st = steel ? 0.04 : Math.min(0.11, w * 0.18), top = steel ? 0.04 : 0.11, foot = steel ? 0.06 : 0.2;
  for (const x of [0, w - st]) add('frame', x, 0, st, h);
  const iw = w - 2 * st;
  add('frame', st, 0, iw, foot); add('frame', st, h - top, iw, top);
  const pane = (y0: number, y1: number, cols: number, rows: number, k: number) => {
    add('glass', st, y0, iw, y1 - y0);
    for (let i = 1; i < cols; i++) add('bar', st + (iw * i) / cols - k / 2, y0, k, y1 - y0);
    for (let i = 1; i < rows; i++) add('bar', st, y0 + ((y1 - y0) * i) / rows - k / 2, iw, k);
  };
  if (design === 'glazed') { pane(foot, h - top, 1, 1, 0); return out; }
  if (steel) { pane(foot, h - top, w > 0.55 ? 2 : 1, 5, 0.022); return out; }
  const mid = h * 0.44, rail = 0.13, panel = (y0: number, y1: number, raised: boolean) => {
    add('field', st, y0, iw, y1 - y0);
    if (raised) add('raised', st + 0.035, y0 + 0.035, iw - 0.07, y1 - y0 - 0.07);
  };
  add('frame', st, mid, iw, rail);
  panel(foot, mid, design !== 'shaker');
  if (design === 'half') pane(mid + rail, h - top, w > 0.55 ? 2 : 1, 3, 0.024);
  else panel(mid + rail, h - top, design !== 'shaker');
  return out;
}

/** A pane with its own frame, inside the frame of a window or a glass slider. */
export interface Sash {
  x: number; y: number; w: number; h: number;
  /** Width of its frame, and the bars that divide its glass. */
  k: number; cols: number; rows: number;
  /** Side its handle is on (-1 start, 1 end), or 0 for none; and the track it runs in. */
  handle: -1 | 0 | 1; track: -1 | 0 | 1;
}
/** How a window or glass slider is divided, inside a frame that leaves w × h. */
export function sashes(kind: 'window' | 'slider', design: string, w: number, h: number): Sash[] {
  const row = (n: number, y: number, sh: number, o: Partial<Sash> | ((i: number) => Partial<Sash>)): Sash[] =>
    Array.from({ length: n }, (_, i) => ({ x: (w * i) / n, y, w: w / n, h: sh, k: 0.042, cols: 1, rows: 1, handle: 0, track: 0, ...(typeof o === 'function' ? o(i) : o) }));
  // casements in pairs, their handles where they meet
  const side = (i: number) => ({ handle: i % 2 ? -1 : 1 }) as const;
  if (kind === 'slider') {
    const n = design === 'three' || (design === 'grid' && w > 2.6) ? 3 : 2, lap = 0.06;
    return row(n, 0, h, (i) => ({ track: i % 2 ? 1 : -1, k: design === 'grid' ? 0.045 : 0.055, handle: i === 0 ? 1 : 0, ...(design === 'grid' ? { cols: 2, rows: 4 } : {}) }))
      .map((s, i) => ({ ...s, x: s.x - (i ? lap / 2 : 0), w: s.w + (i && i < n - 1 ? lap : lap / 2) }));
  }
  switch (design) {
    case 'fixed': return row(Math.max(1, Math.round(w / 2.2)), 0, h, { k: 0.02 });
    case 'cross': { const n = Math.max(2, 2 * Math.round(w / 1.3)), low = h * 0.64; return [...row(n, 0, low, side), ...row(n, low, h - low, {})]; }
    case 'bars': return row(Math.max(1, Math.round(w / 0.65)), 0, h, (i) => ({ ...side(i), rows: Math.max(2, Math.round(h / 0.4)) }));
    case 'sash': { const n = Math.max(1, Math.round(w / 1.1)); return [...row(n, 0, h / 2 + 0.02, { track: 1, cols: 2 }), ...row(n, h / 2 - 0.02, h / 2 + 0.02, { track: -1, cols: 2 })]; }
    case 'steel': return row(Math.max(1, Math.round(w / 1.2)), 0, h, (i) => ({ ...side(i), k: 0.03, cols: Math.max(2, Math.round(Math.min(w, 1.2) / 0.4)), rows: Math.max(2, Math.round(h / 0.42)) }));
    default: return row(Math.max(1, Math.round(w / 0.75)), 0, h, side);
  }
}
/** Width of the fixed frame around the sashes. */
export const frameOf = (o: Opening) => (o.kind === 'slider' ? 0.04 : designOf(o) === 'steel' ? 0.03 : 0.045);
