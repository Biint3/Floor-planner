// Curtains and blinds: the types, their options, and their symbols in the plan. The 3D models are in
// furn/curtains.ts, and how they find and fit a window is in windowfit.ts. Local frame as in furniture.ts:
// centred, width along x, back (the wall) at y = -d/2.

import type { FurnitureDef } from './furniture';
import type { DrapeOpts, Furniture } from './model';

const def = (d: Omit<FurnitureDef, 'cat' | 'wall'>): FurnitureDef => ({ ...d, cat: 'Decor', wall: true });

export const DRESSINGS: FurnitureDef[] = [
  def({ kind: 'curtains', label: 'Curtains', da: 'Gardiner', w: 2.2, d: 0.14, h: 2.4, z: 0 }),
  def({ kind: 'curtains-sheer', label: 'Sheer curtains', da: 'Stores', w: 2.2, d: 0.12, h: 2.4, z: 0 }),
  def({ kind: 'curtains-cafe', label: 'Café curtains', da: 'Cafégardiner', w: 1.4, d: 0.08, h: 0.75, z: 0.85 }),
  def({ kind: 'blind-roman', label: 'Roman blind', da: 'Foldegardin', w: 1.3, d: 0.08, h: 1.4, z: 0.84 }),
  def({ kind: 'blind-roller', label: 'Roller blind', da: 'Rullegardin', w: 1.3, d: 0.07, h: 1.4, z: 0.84 }),
  def({ kind: 'blind-venetian', label: 'Venetian blind', da: 'Persienne', w: 1.3, d: 0.07, h: 1.4, z: 0.84 }),
  def({ kind: 'blind-pleated', label: 'Pleated blind', da: 'Plisségardin', w: 1.3, d: 0.06, h: 1.4, z: 0.84 }),
  def({ kind: 'blind-vertical', label: 'Vertical blind', da: 'Lamelgardin', w: 2.0, d: 0.11, h: 2.3, z: 0.02 }),
];
const KINDS = new Set(DRESSINGS.map((d) => d.kind));
/** Anything that hangs in front of a window. */
export const isDressing = (kind: string) => KINDS.has(kind);
/** Curtains up to the ceiling, on a rod or a track. */
export const isLong = (kind: string) => kind === 'curtains' || kind === 'curtains-sheer';
/** They open sideways; the others go up and down. */
export const opensSideways = (kind: string) => kind.startsWith('curtains') || kind === 'blind-vertical';
export const hasSlats = (kind: string) => kind === 'blind-venetian' || kind === 'blind-vertical';

type Opts = Pick<Furniture, 'kind' | 'down' | 'drape'>;
const USUAL: Record<string, number> = { curtains: 0, 'curtains-sheer': 1, 'curtains-cafe': 1, 'blind-vertical': 0.7, 'blind-venetian': 0.75, 'blind-roman': 0.6, 'blind-roller': 0.45, 'blind-pleated': 0.55 };
/** How far it is closed: 0 open, 1 closed. */
export const closedOf = (f: Opts) => f.drape?.closed ?? (f.down === undefined ? USUAL[f.kind] ?? 0 : f.down ? 1 : 0);
export const HEADINGS: [NonNullable<DrapeOpts['heading']>, string][] = [['wave', 'Waves'], ['pleat', 'Pinch pleats'], ['eyelet', 'Eyelets'], ['tabs', 'Tabs']];
export const headingOf = (f: Opts) => f.drape?.heading ?? 'wave';
/** Eyelets and tabs go around a rod, so those have no track. */
export const onTrack = (f: Opts) => isLong(f.kind) && f.drape?.rail === 'track' && (headingOf(f) === 'wave' || headingOf(f) === 'pleat');
export const sideOfDrape = (f: Opts) => f.drape?.side ?? (f.kind === 'blind-vertical' ? 'left' : 'both');
export const hasSheer = (f: Opts & Pick<Furniture, 'mat'>) => f.kind === 'curtains' && f.mat !== 'shade' && f.drape?.sheer !== false;
export const isTied = (f: Opts) => isLong(f.kind) && !!f.drape?.tied;

/** Changes options. Always a new object: a copy of the item may share the old one. */
export function setDrape(f: Furniture, o: Partial<DrapeOpts>) {
  f.drape = { ...f.drape, ...o };
  if (o.closed !== undefined) delete f.down;
}

/** The stretches the cloth covers, from the left end: one, or one from each side. `gathered` is how little room it needs when open. */
export function clothRuns(f: Opts, w: number): { x0: number; x1: number; outer: 1 | -1; full: number }[] {
  const side = sideOfDrape(f), m = 0.02, full = side === 'both' ? w / 2 - m - 0.003 : w - 2 * m;
  const least = f.kind === 'blind-vertical' ? Math.min(full, 0.05 + full * 0.09) : Math.min(full, Math.max(0.12, Math.min(0.5, full * 0.32)));
  const now = least + (full - least) * (isTied(f) ? 1 : closedOf(f));
  const left = { x0: -w / 2 + m, x1: -w / 2 + m + now, outer: -1 as const, full }, right = { x0: w / 2 - m - now, x1: w / 2 - m, outer: 1 as const, full };
  return side === 'both' ? [left, right] : side === 'left' ? [left] : [right];
}

const n4 = (v: number) => +v.toFixed(4);
/** The plan symbol: folds for cloth, slats at their angle, a case for what rolls up. */
export function dressSymbol(kind: string, w: number, d: number, own: Omit<Opts, 'kind'> = {}): string {
  const f = { ...own, kind }, line = (y: number) => `<line x1="${n4(-w / 2)}" y1="${n4(y)}" x2="${n4(w / 2)}" y2="${n4(y)}"/>`;
  if (kind.startsWith('curtains')) {
    const folds = clothRuns(f, w).map((r) => {
      const n = 2 * Math.max(2, Math.round(r.full / 0.18)), s = (r.x1 - r.x0) / n;
      let p = `M${n4(r.x0)} 0`;
      for (let i = 0; i < n; i++) p += `q${n4(s / 2)} ${n4((i % 2 ? 1 : -1) * d * 0.7)} ${n4(s)} 0`;
      return `<path d="${p}" fill="none" class="m-c"/>`;
    }).join('');
    return line(0) + folds;
  }
  if (kind === 'blind-vertical') {
    const a = tiltOf(f), dx = (Math.sin(a) * 0.089) / 2, dy = (Math.cos(a) * 0.089) / 2;
    return line(0) + slatPlaces(f, w).map((x) => `<line x1="${n4(x - dx)}" y1="${n4(-dy)}" x2="${n4(x + dx)}" y2="${n4(dy)}" class="m-c"/>`).join('');
  }
  return `<rect x="${n4(-w / 2)}" y="${n4(-d / 2)}" width="${n4(w)}" height="${n4(d)}" rx="0.01" class="m-c"/>${line(d * 0.2)}`;
}

export const TILTS: [NonNullable<DrapeOpts['tilt']>, string][] = [['open', 'Open'], ['half', 'Half'], ['shut', 'Shut']];
/** Angle of the slats: 0 lets the light straight through. */
export const tiltOf = (f: Opts) => ({ open: 0.12, half: 0.75, shut: 1.33 })[f.drape?.tilt ?? 'half'];
/** Middles of the slats of a vertical blind, along its width. */
export function slatPlaces(f: Opts, w: number): number[] {
  return clothRuns(f, w).flatMap((r) => {
    const n = Math.max(2, Math.round(r.full / 0.079)), a = r.x0 + 0.02, b = r.x1 - 0.02;
    return [...Array(n).keys()].map((i) => a + ((b - a) * i) / (n - 1));
  });
}
