// Furniture catalogue + 2D plan symbols. Local frame: centred, width along x, depth along y,
// the "back" of each piece is at y = -d/2 (the side that goes against a wall).

import { BIKES, bikeSymbol, isBike } from './bikes';
import { dressSymbol, isDressing } from './curtains';
import { hammockSymbol } from './hammock';
import { homeSymbol, HOMEWARE, isHomeware } from './homeware';
import { isObject, objectSymbol, OBJECTS } from './objects';
import type { BikeMount, Furniture } from './model';
import { isMyItem, myItem, myItemSymbol } from './myitems';
import { isSauna, SAUNA, saunaSymbol } from './sauna';
import { secretarySymbol } from './secretary';
import { SHOP_ITEMS, shopItem } from './shops';
import { isStructure, STRUCTURE, structureSymbol } from './structure';
import { isUnit, UNITS, unitSymbol } from './units';
import { readingSymbol } from './readingbench';
import { robeSymbol } from './robeshape';
import { sofaShape, sofaSymbol } from './sofashape';

export type FurnitureCat =
  | 'Living' | 'Lighting' | 'Decor' | 'Dining' | 'Kitchen' | 'Kitchen units' | 'Bedroom' | 'Bath' | 'Entry & utility' | 'Bikes' | 'Bike storage & gear' | 'Outdoor' | 'Structure' | 'Other' | 'My items' | 'From shops';

export interface FurnitureDef {
  kind: string;
  label: string;
  /** Danish name (as used in brochures and shops). */
  da: string;
  w: number;
  d: number;
  h: number;
  cat: FurnitureCat;
  /** Hangs on a wall: placement snaps the back of the item to the nearest wall face. */
  wall?: boolean;
  /** Stands on the floor with its back to a wall: placed or dragged near one, it turns to it and goes against it. */
  against?: boolean;
  /** Hangs from the ceiling; without a `z` it sits against it. */
  ceiling?: boolean;
  /** Default height of the underside above the floor (wall items). */
  z?: number;
  /** Stands on the floor, but can also be put higher, fixed between a post and a wall. */
  lifts?: boolean;
  /** Stands on top of other furniture (a projector on a coffee table or shelf). */
  onTop?: boolean;
}

export const CATALOG: FurnitureDef[] = [
  { kind: 'sofa', label: 'Sofa', da: 'Sofa', w: 2.2, d: 0.9, h: 0.8, cat: 'Living' },
  { kind: 'sofa-bed', label: 'Sofa bed', da: 'Sovesofa', w: 2.0, d: 0.95, h: 0.85, cat: 'Living' },
  { kind: 'sofa-corner', label: 'Corner sofa', da: 'Hjørnesofa', w: 2.6, d: 2.1, h: 0.8, cat: 'Living' },
  { kind: 'sofa-chaise-left', label: 'Sofa, chaise on the left', da: 'Sofa med chaiselong, venstre', w: 2.5, d: 1.6, h: 0.8, cat: 'Living' },
  { kind: 'sofa-chaise-right', label: 'Sofa, chaise on the right', da: 'Sofa med chaiselong, højre', w: 2.5, d: 1.6, h: 0.8, cat: 'Living' },
  { kind: 'armchair', label: 'Armchair', da: 'Lænestol', w: 0.8, d: 0.8, h: 0.8, cat: 'Living' },
  { kind: 'hammock-chair', label: 'Hammock chair', da: 'Hængekøjestol', w: 0.86, d: 0.7, h: 1.07, cat: 'Living', ceiling: true, z: 0.4 },
  { kind: 'coffee-round', label: 'Round table', da: 'Sofabord, rundt', w: 0.8, d: 0.8, h: 0.42, cat: 'Living' },
  { kind: 'coffee-table', label: 'Coffee table', da: 'Sofabord', w: 1.2, d: 0.6, h: 0.42, cat: 'Living' },
  { kind: 'rug-round', label: 'Round rug', da: 'Rundt tæppe', w: 1.6, d: 1.6, h: 0.01, cat: 'Living' },
  { kind: 'rug', label: 'Rug', da: 'Tæppe', w: 2.4, d: 1.7, h: 0.01, cat: 'Living' },
  { kind: 'tv-unit', label: 'TV unit', da: 'TV-bænk', w: 1.8, d: 0.45, h: 0.5, cat: 'Living' },
  { kind: 'sideboard', label: 'Sideboard', da: 'Skænk', w: 1.6, d: 0.45, h: 0.75, cat: 'Living' },
  { kind: 'bookshelf', label: 'Bookshelf', da: 'Reol', w: 1.0, d: 0.35, h: 2.0, cat: 'Living' },
  { kind: 'wood-stove', label: 'Wood stove', da: 'Brændeovn', w: 0.5, d: 0.45, h: 1.1, cat: 'Living' },
  { kind: 'radiator', label: 'Radiator', da: 'Radiator', w: 1.0, d: 0.1, h: 0.6, cat: 'Living', wall: true, z: 0.15 },
  { kind: 'projector', label: 'Projector', da: 'Projektor', w: 0.3, d: 0.25, h: 0.11, cat: 'Living', onTop: true, z: 0.42 },
  { kind: 'projector-ceiling', label: 'Ceiling projector', da: 'Loftprojektor', w: 0.35, d: 0.3, h: 0.12, cat: 'Living', ceiling: true, z: 2.2 },
  { kind: 'tv-mount', label: 'TV on a post or wall', da: 'TV på søjle eller væg', w: 1.23, d: 0.1, h: 0.7, cat: 'Living', wall: true, z: 0.8 },
  { kind: 'projector-screen', label: 'Projector screen', da: 'Lærred', w: 2.0, d: 0.1, h: 1.3, cat: 'Living', wall: true, z: 2.25 },
  { kind: 'reading-bench', label: 'Corner reading bench', da: 'Læsehjørne med skuffe', w: 1.0, d: 1.0, h: 0.35, cat: 'Living' },
  { kind: 'floor-lamp', label: 'Floor lamp', da: 'Gulvlampe', w: 0.4, d: 0.4, h: 1.6, cat: 'Living' },
  { kind: 'plant', label: 'Plant', da: 'Plante', w: 0.5, d: 0.5, h: 1.2, cat: 'Living' },
  { kind: 'dining-table', label: 'Dining table', da: 'Spisebord', w: 1.8, d: 0.9, h: 0.75, cat: 'Dining' },
  { kind: 'dining-round', label: 'Round dining', da: 'Rundt spisebord', w: 1.1, d: 1.1, h: 0.75, cat: 'Dining' },
  { kind: 'dining-wall', label: 'Wall-facing table', da: 'Spisebord mod væg', w: 1.4, d: 0.7, h: 0.75, cat: 'Dining', against: true },
  { kind: 'chair', label: 'Chair', da: 'Stol', w: 0.45, d: 0.5, h: 0.85, cat: 'Dining' },
  { kind: 'dining-bench', label: 'Bench', da: 'Spisebænk', w: 1.4, d: 0.35, h: 0.45, cat: 'Dining' },
  { kind: 'pendant', label: 'Pendant lamp', da: 'Pendel', w: 0.5, d: 0.5, h: 0.3, cat: 'Dining', ceiling: true, z: 1.45 },
  { kind: 'kitchen-run', label: 'Kitchen counter', da: 'Køkkenbord', w: 2.4, d: 0.62, h: 0.9, cat: 'Kitchen' },
  { kind: 'kitchen-tall', label: 'Tall cabinets', da: 'Højskabe', w: 1.2, d: 0.62, h: 2.2, cat: 'Kitchen' },
  { kind: 'island', label: 'Island', da: 'Køkkenø', w: 2.0, d: 0.9, h: 0.9, cat: 'Kitchen' },
  { kind: 'fridge', label: 'Fridge', da: 'Køleskab', w: 0.6, d: 0.65, h: 1.9, cat: 'Kitchen' },
  { kind: 'stove', label: 'Cooker', da: 'Komfur', w: 0.6, d: 0.6, h: 0.9, cat: 'Kitchen' },
  { kind: 'dishwasher', label: 'Dishwasher', da: 'Opvaskemaskine', w: 0.6, d: 0.6, h: 0.85, cat: 'Kitchen' },
  { kind: 'stool', label: 'Bar stool', da: 'Barstol', w: 0.4, d: 0.4, h: 0.7, cat: 'Kitchen' },
  ...UNITS,
  ...HOMEWARE,
  ...OBJECTS,
  { kind: 'bed-double', label: 'Double bed', da: 'Dobbeltseng', w: 1.6, d: 2.0, h: 0.55, cat: 'Bedroom' },
  { kind: 'bed-single', label: 'Single bed', da: 'Enkeltseng', w: 0.9, d: 2.0, h: 0.5, cat: 'Bedroom' },
  { kind: 'bunk-bed', label: 'Bunk bed', da: 'Køjeseng', w: 0.98, d: 2.08, h: 1.6, cat: 'Bedroom' },
  { kind: 'nightstand', label: 'Nightstand', da: 'Natbord', w: 0.45, d: 0.4, h: 0.5, cat: 'Bedroom' },
  { kind: 'bed-wall', label: 'Bed with wardrobe wall', da: 'Seng med skabsvæg', w: 3.4, d: 2.6, h: 2.4, cat: 'Bedroom' },
  { kind: 'wardrobe', label: 'Wardrobe', da: 'Garderobeskab', w: 1.2, d: 0.6, h: 2.1, cat: 'Bedroom' },
  { kind: 'wardrobe-corner', label: 'Corner wardrobe', da: 'Hjørnegarderobe', w: 1.6, d: 1.1, h: 2.1, cat: 'Bedroom' },
  { kind: 'wardrobe-angled', label: 'Angled corner wardrobe', da: 'Hjørneskab, skrå front', w: 0.95, d: 0.95, h: 2.1, cat: 'Bedroom' },
  { kind: 'dresser', label: 'Dresser', da: 'Kommode', w: 1.0, d: 0.5, h: 0.85, cat: 'Bedroom' },
  { kind: 'desk', label: 'Desk', da: 'Skrivebord', w: 1.4, d: 0.7, h: 0.75, cat: 'Bedroom' },
  { kind: 'secretary', label: 'Secretary desk (sekretär)', da: 'Sekretær', w: 0.85, d: 0.45, h: 0.98, cat: 'Bedroom' },
  { kind: 'office-chair', label: 'Desk chair', da: 'Kontorstol', w: 0.6, d: 0.6, h: 1.0, cat: 'Bedroom' },
  { kind: 'toilet', label: 'Toilet', da: 'Toilet', w: 0.4, d: 0.65, h: 0.8, cat: 'Bath' },
  { kind: 'vanity', label: 'Vanity', da: 'Håndvask', w: 0.8, d: 0.5, h: 0.85, cat: 'Bath' },
  { kind: 'shower', label: 'Shower', da: 'Bruseniche', w: 0.9, d: 0.9, h: 2.0, cat: 'Bath' },
  { kind: 'bathtub', label: 'Bathtub', da: 'Badekar', w: 1.7, d: 0.75, h: 0.55, cat: 'Bath' },
  ...SAUNA,
  { kind: 'washer', label: 'Washer', da: 'Vaskemaskine', w: 0.6, d: 0.6, h: 0.85, cat: 'Entry & utility' },
  { kind: 'dryer', label: 'Dryer', da: 'Tørretumbler', w: 0.6, d: 0.6, h: 0.85, cat: 'Entry & utility' },
  { kind: 'utility-counter', label: 'Utility counter', da: 'Bryggerbord', w: 1.2, d: 0.6, h: 0.9, cat: 'Entry & utility' },
  { kind: 'drying-rack', label: 'Drying rack', da: 'Tørrestativ', w: 1.6, d: 0.55, h: 0.95, cat: 'Entry & utility' },
  { kind: 'shoe-rack', label: 'Shoe rack', da: 'Skoreol', w: 0.8, d: 0.3, h: 0.5, cat: 'Entry & utility' },
  { kind: 'coat-hooks', label: 'Coat hooks', da: 'Knagerække', w: 0.9, d: 0.25, h: 0.9, cat: 'Entry & utility', wall: true, z: 0.85 },
  { kind: 'pram', label: 'Pram', da: 'Barnevogn', w: 1.0, d: 0.6, h: 1.05, cat: 'Entry & utility' },
  ...BIKES.map((b): FurnitureDef => ({ kind: b.kind, label: b.label, da: b.da, w: b.len, d: b.bar, h: b.h, cat: 'Bikes' })),
  { kind: 'bike-rack-floor', label: 'Floor rack', da: 'Cykelstativ', w: 2.0, d: 0.45, h: 0.38, cat: 'Bike storage & gear' },
  { kind: 'bike-stand', label: 'Wheel stand', da: 'Cykelholder', w: 0.18, d: 0.5, h: 0.4, cat: 'Bike storage & gear' },
  { kind: 'bike-hook-wall', label: 'Wall hook', da: 'Cykelkrog', w: 0.12, d: 0.22, h: 0.18, cat: 'Bike storage & gear', wall: true, z: 1.9 },
  { kind: 'bike-rail-wall', label: 'Hook rail', da: 'Cykelskinne', w: 2.4, d: 0.22, h: 0.2, cat: 'Bike storage & gear', wall: true, z: 1.85 },
  { kind: 'bike-bracket-wall', label: 'Wall bracket', da: 'Vægbeslag', w: 0.5, d: 0.45, h: 0.12, cat: 'Bike storage & gear', wall: true, z: 1.55 },
  { kind: 'bike-hoist', label: 'Ceiling hoist', da: 'Cykelhejs', w: 1.6, d: 0.35, h: 0.1, cat: 'Bike storage & gear', ceiling: true },
  { kind: 'repair-stand', label: 'Repair stand', da: 'Montagestativ', w: 0.7, d: 0.7, h: 1.5, cat: 'Bike storage & gear' },
  { kind: 'pegboard', label: 'Tool wall', da: 'Værktøjstavle', w: 1.2, d: 0.08, h: 0.8, cat: 'Bike storage & gear', wall: true, z: 1.0 },
  { kind: 'helmet-rail', label: 'Helmet & gear rail', da: 'Hjelmholder', w: 0.9, d: 0.3, h: 0.35, cat: 'Bike storage & gear', wall: true, z: 1.35 },
  { kind: 'wall-shelf', label: 'Wall shelf', da: 'Væghylde', w: 1.0, d: 0.3, h: 0.25, cat: 'Bike storage & gear', wall: true, z: 1.6 },
  { kind: 'charging-station', label: 'E-bike charging', da: 'Ladestation', w: 0.5, d: 0.25, h: 0.45, cat: 'Bike storage & gear', wall: true, z: 0.9 },
  { kind: 'floor-pump', label: 'Floor pump', da: 'Standpumpe', w: 0.25, d: 0.25, h: 0.65, cat: 'Bike storage & gear' },
  { kind: 'gear-locker', label: 'Gear locker', da: 'Udstyrsskab', w: 0.8, d: 0.5, h: 1.9, cat: 'Bike storage & gear' },
  { kind: 'bike-shelter', label: 'Bike shelter', da: 'Cykeloverdækning', w: 2.6, d: 2.0, h: 2.1, cat: 'Bike storage & gear' },
  { kind: 'balcony-bbq', label: 'Balcony BBQ', da: 'Altangrill', w: 0.95, d: 0.5, h: 1.0, cat: 'Outdoor' },
  ...STRUCTURE,
  { kind: 'car', label: 'Car', da: 'Bil', w: 1.85, d: 4.5, h: 1.5, cat: 'Other' },
  ...SHOP_ITEMS,
];

/** Default main colour (upholstery, paint, blanket…) per item; `--c` in the plan symbols. */
const KIND_COLOR: Record<string, string> = {
  curtains: '#ddd3c1', 'curtains-sheer': '#faf8f3', 'curtains-cafe': '#f1ece1', 'blind-roman': '#ddd3c1', 'blind-roller': '#f0ede6', 'blind-venetian': '#f0ede6', 'blind-pleated': '#f0ede6', 'blind-vertical': '#f0ede6',
  sofa: '#7b4a3a', 'sofa-bed': '#6f7f8f', 'sofa-corner': '#b9b7b2', 'sofa-chaise-left': '#b9b7b2', 'sofa-chaise-right': '#b9b7b2', armchair: '#e8e2d8', 'lounge-chair': '#7b4a3a', rug: '#a89a8a', 'rug-round': '#c7b9a3',
  'bed-double': '#5d7f3a', 'bed-wall': '#b9a58a', 'bed-single': '#4f7aa0', 'bunk-bed': '#c8a36e', stool: '#3b3d41', 'office-chair': '#3b3d41',
  car: '#3f6c9a', pram: '#3b4a5a', 'dining-bench': '#c89a64', 'gear-locker': '#5f6b7a', 'drying-rack': '#dcdcdc',
  'balcony-bbq': '#2c2d30', ...Object.fromEntries(SAUNA.map((s) => [s.kind, s.kind === 'sauna-stove' ? '#26272a' : '#d9bd95'])), 'unit-hood': '#c3c7ca', 'unit-microwave': '#c3c7ca', 'unit-hob': '#2c2e32', 'column-steel': '#2a2b2e',
};
const CAT_COLOR: Record<FurnitureCat, string> = {
  Living: '#e7dccd', Lighting: '#f1e7d5', Decor: '#d9cdb8', Dining: '#c89a64', Kitchen: '#f1efea', 'Kitchen units': '#f1efea', Bedroom: '#e9e0d1', Bath: '#ffffff',
  'Entry & utility': '#e8e6e1', Bikes: '#2f6fed', 'Bike storage & gear': '#d4d6da', Outdoor: '#cfd6c8', Structure: '#c69a66', Other: '#e3ddd3', 'My items': '#d9cbb5', 'From shops': '#e7dccd',
};
/** Colour presets offered in the properties panel. */
export const FURNITURE_COLORS: [string, string][] = [
  ['#7b4a3a', 'Cognac'], ['#b5543c', 'Terracotta'], ['#d8a03a', 'Mustard'], ['#5d7f3a', 'Olive'], ['#3f7d6e', 'Teal'],
  ['#4f7aa0', 'Denim'], ['#2f3e5c', 'Navy'], ['#7a5a8c', 'Plum'], ['#c98a9a', 'Rose'], ['#e8e2d8', 'Linen'],
  ['#a89a8a', 'Taupe'], ['#8a8d92', 'Grey'], ['#3b3d41', 'Charcoal'], ['#ffffff', 'White'],
];
/** Layout of the bed-wall unit across its width: side wardrobes, shelf niches and the bed between. */
export function bedWallParts(w: number) {
  const nw = 0.3;
  const sw = Math.max(0.4, Math.min(0.9, (w - 1.6 - 2 * nw) / 2));
  return { sw, nw, bw: Math.max(0.8, w - 2 * sw - 2 * nw) };
}
export function defaultColor(kind: string): string {
  if (isMyItem(kind)) return myItem(kind)?.color ?? '#d9cbb5';
  const shop = shopItem(kind);
  if (shop) return shop.color;
  const d = DEF[kind];
  return KIND_COLOR[kind] ?? (d ? CAT_COLOR[d.cat] : '#e7e2da');
}

export const DEF: Record<string, FurnitureDef> = Object.fromEntries(CATALOG.map((d) => [d.kind, d]));

const r = (x: number, y: number, w: number, h: number, extra = '', rx = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${extra}/>`;
const l = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const c = (x: number, y: number, rad: number, extra = '') => `<circle cx="${x}" cy="${y}" r="${rad}" ${extra}/>`;

/** Tables and desks that come with their own chairs, and how far those stand out by default. */
export const CHAIR_GAP: Record<string, number> = { 'dining-table': 0.15, 'dining-round': 0.15, 'dining-wall': 0.15, desk: 0.16 };
/** Range of the chair distance: fully tucked in to pulled well out. */
export const CHAIR_GAP_RANGE = { min: -0.15, max: 0.6 };
export const hasChairs = (kind: string) => kind in CHAIR_GAP;
export function chairGapOf(f: { kind: string; chairGap?: number }): number {
  return Math.max(CHAIR_GAP_RANGE.min, Math.min(CHAIR_GAP_RANGE.max, f.chairGap ?? CHAIR_GAP[f.kind] ?? 0.15));
}

/** The chairs a table or desk is drawn with, as many as in the drawing and the 3D model. */
export function chairsWith(kind: string, w: number): { kind: string; n: number } | null {
  if (!hasChairs(kind)) return null;
  if (kind === 'desk') return { kind: 'office-chair', n: 1 };
  if (kind === 'dining-round') return { kind: 'chair', n: w > 1.3 ? 6 : 4 };
  const long = Math.max(1, Math.round((w - 0.2) / 0.6));
  return { kind: 'chair', n: kind === 'dining-wall' ? long : long * 2 + (w > 1.5 ? 2 : 0) };
}

/** Chairs of a table: around it, or (`front`) only on the long side away from the wall. */
function chairsAround(w: number, d: number, round: boolean, gap: number, front = false): string {
  const cw = 0.42, cd = 0.4;
  let s = '';
  if (round) {
    const n = w > 1.3 ? 6 : 4;
    const R = w / 2 + gap;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / 4;
      const x = Math.cos(a) * R, y = Math.sin(a) * R;
      s += `<g transform="translate(${x} ${y}) rotate(${(a * 180) / Math.PI + 90})">${r(-cw / 2, -cd / 2, cw, cd, 'class="m-chair"', 0.08)}${r(-cw / 2 + 0.04, -cd / 2 + 0.02, cw - 0.08, 0.07, 'class="m-chair-d"', 0.03)}</g>`;
    }
    return s;
  }
  const long = Math.max(1, Math.round((w - 0.2) / 0.6));
  for (let i = 0; i < long; i++) {
    const x = -w / 2 + (w / long) * (i + 0.5);
    // seat centre `gap` beyond the edge; the back rest is the darker strip on the outside
    const yt = -d / 2 - gap - cd / 2, yb = d / 2 + gap - cd / 2;
    if (!front) s += r(x - cw / 2, yt, cw, cd, 'class="m-chair"', 0.08) + r(x - cw / 2 + 0.04, yt + 0.02, cw - 0.08, 0.07, 'class="m-chair-d"', 0.03);
    s += r(x - cw / 2, yb, cw, cd, 'class="m-chair"', 0.08) + r(x - cw / 2 + 0.04, yb + cd - 0.09, cw - 0.08, 0.07, 'class="m-chair-d"', 0.03);
  }
  if (w > 1.5 && !front) {
    s += r(-w / 2 - gap - cd / 2, -cw / 2, cd, cw, 'class="m-chair"', 0.08) + r(-w / 2 - gap - cd / 2 + 0.02, -cw / 2 + 0.04, 0.07, cw - 0.08, 'class="m-chair-d"', 0.03);
    s += r(w / 2 + gap - cd / 2, -cw / 2, cd, cw, 'class="m-chair"', 0.08) + r(w / 2 + gap + cd / 2 - 0.09, -cw / 2 + 0.04, 0.07, cw - 0.08, 'class="m-chair-d"', 0.03);
  }
  return s;
}

/** SVG markup for a furniture symbol in local coordinates (metres). */
export function symbol2D(kind: string, w: number, d: number, mount?: BikeMount, bikeId?: string, chairGap?: number, own?: Furniture): string {
  const s = symbolAsMade(kind, w, d, mount, bikeId, chairGap, own);
  return own?.mirrored ? mirroredSvg(s) : s;
}
/** A drawing the other way round; its words, all in the middle, stay readable. */
export const mirroredSvg = (s: string) => `<g transform="scale(-1 1)">${s.replace(/<text /g, '<text transform="scale(-1 1)" ')}</g>`;
function symbolAsMade(kind: string, w: number, d: number, mount?: BikeMount, bikeId?: string, chairGap?: number, own?: Furniture): string {
  const gap = chairGapOf({ kind, chairGap }), loose = !!own?.loose;
  const x0 = -w / 2, y0 = -d / 2;
  if (isBike(kind)) return bikeSymbol(kind, w, d, mount ?? 'floor', bikeId);
  const shop = shopItem(kind);
  if (shop) return shop.symbol(w, d, own);
  if (isStructure(kind)) return structureSymbol({ ...own, kind, w, d });
  if (isUnit(kind)) return unitSymbol(kind, w, d);
  if (isHomeware(kind)) return isDressing(kind) ? dressSymbol(kind, w, d, own) : homeSymbol(kind, w, d);
  if (isSauna(kind)) return saunaSymbol(kind, w, d);
  if (isObject(kind)) return objectSymbol(kind, w, d);
  if (isMyItem(kind)) {
    const like = myItem(kind)?.like;
    return like && DEF[like] && !isMyItem(like) ? symbol2D(like, w, d).replace(/\bm-(?:cab|wood-l|wood-d|wood|appl)\b/g, 'm-c') : myItemSymbol(kind, w, d);
  }
  switch (kind) {
    case 'sofa':
    case 'sofa-bed': {
      const n = w > 2.3 ? 3 : 2, aw = 0.2, sw = (w - aw * 2 - 0.04) / n;
      let s = r(x0, y0, w, d, 'class="m-cd"', 0.1) + r(x0 + 0.03, y0 + 0.03, w - 0.06, 0.22, 'class="m-c"', 0.07);
      for (let i = 0; i < n; i++) s += r(x0 + aw + 0.02 + sw * i + 0.01, y0 + 0.26, sw - 0.02, d - 0.3, 'class="m-cl"', 0.06);
      s += r(x0 + 0.03, y0 + 0.08, aw - 0.02, d - 0.12, 'class="m-c"', 0.07) + r(-x0 - aw - 0.01, y0 + 0.08, aw - 0.02, d - 0.12, 'class="m-c"', 0.07);
      s += r(x0 + aw + 0.08, y0 + 0.2, 0.32, 0.16, 'class="m-pillow"', 0.05);
      return s;
    }
    case 'sofa-corner':
    case 'sofa-chaise-left':
    case 'sofa-chaise-right':
      return sofaSymbol(sofaShape(kind)!, w, d);
    case 'armchair':
      return r(x0, y0, w, d, 'class="m-cd"', 0.14) + r(x0 + 0.04, y0 + 0.04, w - 0.08, d * 0.26, 'class="m-c"', 0.08) +
        r(x0 + 0.14, y0 + d * 0.3, w - 0.28, d * 0.62, 'class="m-cl"', 0.1);
    case 'coffee-round':
      return c(0, 0, Math.min(w, d) / 2, 'class="m-wood"') + c(0, 0, Math.min(w, d) / 2 - 0.05, 'class="m-wood-l"');
    case 'rug-round':
      return c(0, 0, Math.min(w, d) / 2, 'class="m-c"') + c(0, 0, Math.min(w, d) / 2 - 0.1, 'class="m-rug-in"');
    case 'rug':
      return r(x0, y0, w, d, 'class="m-c"', 0.03) + r(x0 + 0.1, y0 + 0.1, w - 0.2, d - 0.2, 'class="m-rug-in"', 0.02);
    case 'coffee-table':
      return r(x0, y0, w, d, 'class="m-wood"', 0.05) + r(x0 + 0.04, y0 + 0.04, w - 0.08, d - 0.08, 'class="m-wood-l"', 0.03);
    case 'tv-unit':
      return r(x0, y0, w, d, 'class="m-wood-d"') + r(-w * 0.32, y0 + 0.08, w * 0.64, 0.05, 'class="m-screen"');
    case 'bookshelf': {
      let s = r(x0, y0, w, d, 'class="m-wood"');
      const cols = ['#c0563b', '#3f6c8f', '#e0b04a', '#5b8a4f', '#7a5a8c', '#d98a5a', '#2f4858'];
      let x = x0 + 0.03, i = 0;
      while (x < -x0 - 0.06) { const bw = 0.03 + ((i * 7) % 5) * 0.008; s += r(x, y0 + 0.04, Math.min(bw, -x0 - 0.03 - x), d - 0.08, `fill="${cols[i % cols.length]}"`); x += bw + 0.006; i++; }
      return s;
    }
    case 'kitchen-tall':
      return r(x0, y0, w, d, 'class="m-cab"') + l(x0 + w / 2, y0, x0 + w / 2, -y0) + r(x0 + 0.05, -y0 - 0.05, w - 0.1, 0.025, 'class="m-steel"');
    case 'plant': {
      const R0 = Math.min(w, d) / 2;
      let s = c(0, 0, R0 * 0.55, 'class="m-pot"');
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 360 + (i % 2) * 17, rr = R0 * (i % 2 ? 0.8 : 1);
        s += `<ellipse cx="${(rr * 0.5).toFixed(3)}" cy="0" rx="${(rr * 0.5).toFixed(3)}" ry="${(rr * 0.17).toFixed(3)}" transform="rotate(${a})" class="${i % 2 ? 'm-leaf2' : 'm-leaf'}"/>`;
      }
      return s + c(0, 0, R0 * 0.12, 'class="m-leaf2"');
    }
    case 'dining-table':
    case 'dining-wall':
      return (loose ? '' : chairsAround(w, d, false, gap, kind === 'dining-wall')) + r(x0, y0, w, d, 'class="m-wood"', 0.06) + r(x0 + 0.05, y0 + 0.05, w - 0.1, d - 0.1, 'class="m-wood-l"', 0.04);
    case 'dining-round':
      return (loose ? '' : chairsAround(w, d, true, gap)) + c(0, 0, w / 2, 'class="m-wood"') + c(0, 0, w / 2 - 0.05, 'class="m-wood-l"') + c(0, 0, 0.07, 'class="m-ceramic"') + c(0, 0, 0.035, 'class="m-leaf"');
    case 'chair':
      return r(x0, y0, w, d, 'class="m-chair"', 0.08) + r(x0 + 0.04, y0 + 0.02, w - 0.08, 0.08, 'class="m-chair-d"', 0.03);
    case 'stool':
      return c(0, 0, Math.min(w, d) / 2, 'class="m-chair-d"') + c(0, 0, Math.min(w, d) / 2 - 0.04, 'class="m-c"');
    case 'utility-counter':
      // a utility room counter: a deep sink, no hob
      return r(x0, y0, w, d, 'class="m-counter"') + r(x0, -y0 - 0.03, w, 0.03, 'class="m-cab"')
        + (w >= 0.7 ? r(-0.22, y0 + 0.1, 0.44, 0.38, 'class="m-steel"', 0.05) + r(-0.18, y0 + 0.14, 0.36, 0.3, 'class="m-steel-d"', 0.04) + c(0, y0 + 0.07, 0.025, 'class="m-steel-d"') : '');
    case 'kitchen-run': {
      let s = r(x0, y0, w, d, 'class="m-counter"') + r(x0, -y0 - 0.03, w, 0.03, 'class="m-cab"');
      if (w >= 1.2) {
        const sx = x0 + w * 0.18;
        s += r(sx, y0 + 0.1, 0.5, 0.4, 'class="m-steel"', 0.05) + r(sx + 0.04, y0 + 0.14, 0.42, 0.32, 'class="m-steel-d"', 0.04) + c(sx + 0.25, y0 + 0.07, 0.025, 'class="m-steel-d"');
        const hx = -x0 - w * 0.3;
        s += r(hx - 0.3, y0 + 0.07, 0.6, 0.48, 'class="m-hob"', 0.03) +
          c(hx - 0.15, y0 + 0.2, 0.08, 'class="m-burner"') + c(hx + 0.15, y0 + 0.2, 0.08, 'class="m-burner"') + c(hx - 0.15, y0 + 0.42, 0.06, 'class="m-burner"') + c(hx + 0.15, y0 + 0.42, 0.06, 'class="m-burner"');
      }
      return s;
    }
    case 'island':
      return r(x0, y0, w, d, 'class="m-cab"', 0.03) + r(x0 + 0.02, y0 + 0.02, w - 0.04, d - 0.04, 'class="m-counter"', 0.02) + l(x0, y0 + d * 0.62, -x0, y0 + d * 0.62);
    case 'fridge':
      return r(x0, y0, w, d, 'class="m-appl"', 0.02) + r(x0, -y0 - 0.08, w, 0.08, 'class="m-appl-d"') + `<text x="0" y="0.06" font-size="0.16" text-anchor="middle" class="sym-text">REF</text>`;
    case 'bed-double':
    case 'bed-single': {
      const pw = kind === 'bed-double' ? (w - 0.3) / 2 : w - 0.24;
      let s = r(x0, y0, w, d, 'class="m-wood-l"', 0.05);
      s += r(x0 + 0.05, y0 + 0.05, w - 0.1, d - 0.1, 'class="m-linen"', 0.06);
      s += r(x0 + 0.02, y0 + d * 0.62, w - 0.04, d * 0.34, 'class="m-c"', 0.06) + r(x0 + 0.02, y0 + d * 0.62, w - 0.04, 0.07, 'class="m-cd"', 0.03);
      s += r(x0 + 0.12, y0 + 0.1, pw, 0.34, 'class="m-pillow"', 0.08);
      if (kind === 'bed-double') s += r(0.03, y0 + 0.1, pw, 0.34, 'class="m-pillow"', 0.08);
      return s;
    }
    case 'bed-wall': {
      // tall wardrobes at both ends, open shelf niches, a bridge of cabinets above the bed
      const { sw, nw, bw } = bedWallParts(w), cd = 0.6;
      let s = '';
      for (const sx of [-1, 1]) {
        const xo = sx < 0 ? x0 : -x0 - sw;
        s += r(xo, y0, sw, cd, 'class="m-wood-l"') + l(xo + sw / 2, y0, xo + sw / 2, y0 + cd) + l(xo + 0.04, y0 + cd - 0.05, xo + sw - 0.04, y0 + cd - 0.05);
        const xn = sx < 0 ? x0 + sw : -x0 - sw - nw;
        s += r(xn, y0, nw, 0.32, 'class="m-wood-l"') + r(xn + 0.03, y0 + 0.03, nw - 0.06, 0.26, 'class="m-wood"') + c(xn + nw / 2, y0 + 0.15, 0.06, 'class="m-lamp"');
      }
      s += `<rect x="${-bw / 2}" y="${y0}" width="${bw}" height="0.4" class="m-wood-l" opacity="0.45"/>`;
      const by = y0 + 0.02, bd = Math.min(2.08, d - 0.02);
      s += r(-bw / 2 + 0.04, by, bw - 0.08, bd, 'class="m-linen"', 0.06);
      s += r(-bw / 2 + 0.04, by + bd * 0.6, bw - 0.08, bd * 0.4, 'class="m-c"', 0.06) + r(-bw / 2 + 0.04, by + bd * 0.6, bw - 0.08, 0.07, 'class="m-cd"', 0.03);
      const pw = (bw - 0.4) / 2;
      s += r(-bw / 2 + 0.14, by + 0.12, pw, 0.34, 'class="m-pillow"', 0.08) + r(0.06, by + 0.12, pw, 0.34, 'class="m-pillow"', 0.08);
      return s;
    }
    case 'nightstand':
      return r(x0, y0, w, d, 'class="m-wood"', 0.03) + c(0, 0, Math.min(w, d) * 0.24, 'class="m-lamp"');
    case 'dresser':
      return r(x0, y0, w, d, 'class="m-wood"', 0.02) + l(x0, 0, -x0, 0);
    case 'wardrobe': {
      let s = r(x0, y0, w, d, 'class="m-cab"');
      const n = Math.max(1, Math.round(w / 0.5));
      for (let i = 1; i < n; i++) s += l(x0 + (w / n) * i, y0, x0 + (w / n) * i, -y0);
      s += l(x0 + 0.05, y0 + d / 2, -x0 - 0.05, y0 + d / 2);
      return s;
    }
    case 'wardrobe-corner':
    case 'wardrobe-angled':
      return robeSymbol(kind === 'wardrobe-angled', w, d);
    case 'desk':
      // desk chair drawn first, so a tucked-in chair disappears under the top
      return (loose ? '' : r(-0.22, -y0 + gap - 0.21, 0.44, 0.42, 'class="m-chair-d"', 0.08) + r(-0.17, -y0 + gap + 0.11, 0.34, 0.07, 'class="m-chair"', 0.03)) + r(x0, y0, w, d, 'class="m-wood-l"', 0.02) + r(-0.25, y0 + 0.06, 0.5, 0.05, 'class="m-screen"');
    case 'reading-bench': return readingSymbol(w, d, own?.cushions);
    case 'secretary': return secretarySymbol(w, d, own?.down);
    case 'toilet':
      return r(x0 + 0.02, y0, w - 0.04, 0.18, 'class="m-ceramic"', 0.03) +
        `<ellipse cx="0" cy="${y0 + 0.18 + (d - 0.2) / 2}" rx="${w / 2 - 0.02}" ry="${(d - 0.2) / 2}" class="m-ceramic"/>` +
        `<ellipse cx="0" cy="${y0 + 0.2 + (d - 0.2) / 2}" rx="${w / 2 - 0.08}" ry="${(d - 0.2) / 2 - 0.07}" class="m-water"/>`;
    case 'vanity':
      return r(x0, y0, w, d, 'class="m-wood"', 0.02) + `<ellipse cx="0" cy="0.02" rx="${w * 0.3}" ry="${d * 0.28}" class="m-ceramic"/>` + c(0, y0 + 0.07, 0.02, 'class="m-steel-d"');
    case 'shower':
      return r(x0, y0, w, d, 'class="m-tray"') + l(x0, y0, -x0, -y0) + l(-x0, y0, x0, -y0) + c(0, 0, 0.04, 'class="m-steel-d"');
    case 'bathtub':
      return r(x0, y0, w, d, 'class="m-ceramic"', 0.06) + r(x0 + 0.08, y0 + 0.08, w - 0.16, d - 0.16, 'class="m-water"', 0.2) + c(x0 + 0.22, 0, 0.04, 'class="m-steel-d"');
    case 'washer':
    case 'dryer':
      return r(x0, y0, w, d, 'class="m-appl"', 0.03) + c(0, 0.03, Math.min(w, d) * 0.3, 'class="m-steel"') + c(0, 0.03, Math.min(w, d) * 0.22, 'class="m-glass"');
    case 'dishwasher':
      return r(x0, y0, w, d, 'class="m-appl"', 0.02) + l(x0 + 0.06, -y0 - 0.06, -x0 - 0.06, -y0 - 0.06) + `<text x="0" y="0.04" font-size="0.14" text-anchor="middle" class="sym-text">DW</text>`;
    case 'stove':
      return r(x0, y0, w, d, 'class="m-hob"', 0.02) + c(-w * 0.22, -d * 0.2, 0.09, 'class="m-burner"') + c(w * 0.22, -d * 0.2, 0.07, 'class="m-burner"') + c(-w * 0.22, d * 0.2, 0.07, 'class="m-burner"') + c(w * 0.22, d * 0.2, 0.09, 'class="m-burner"');
    case 'sideboard':
      return r(x0, y0, w, d, 'class="m-wood"', 0.02) + l(x0 + w / 3, y0, x0 + w / 3, -y0) + l(x0 + 2 * w / 3, y0, x0 + 2 * w / 3, -y0);
    case 'wood-stove':
      return r(x0, y0, w, d, '', 0.03) + c(0, -d * 0.12, Math.min(w, d) * 0.18, 'class="dark"') + r(x0 + 0.06, -y0 - 0.06, w - 0.12, 0.03);
    case 'radiator': {
      let s = r(x0, y0, w, d);
      for (let x = x0 + 0.05; x < -x0; x += 0.05) s += l(x, y0, x, -y0);
      return s;
    }
    case 'floor-lamp':
      return c(0, 0, Math.min(w, d) / 2, 'class="soft"') + c(0, 0, 0.04, 'class="dark"');
    case 'projector':
    case 'projector-ceiling': {
      // body, lens at the front (+y) and the start of the light beam
      const lx = -w * 0.22, ceil = kind === 'projector-ceiling';
      return r(x0, y0, w, d, ceil ? 'class="soft" stroke-dasharray="4 3"' : '', 0.03) + c(lx, -y0 - 0.05, Math.min(w, d) * 0.16, 'class="dark"') +
        `<path d="M${lx - 0.04} ${-y0} L${lx - 0.22} ${-y0 + 0.45} M${lx + 0.04} ${-y0} L${lx + 0.22} ${-y0 + 0.45}" class="soft" stroke-dasharray="3 3"/>` +
        (ceil ? c(0, 0, 0.03, 'class="dark"') : '');
    }
    case 'hammock-chair': return hammockSymbol(w, d);
    case 'tv-mount':
      return r(-0.08, y0, 0.16, d * 0.6, 'class="m-steel-d"') + r(x0, y0 + d * 0.6, w, d * 0.4, 'class="m-screen"', 0.01);
    case 'projector-screen':
      // the case on the wall; pulled down, the fabric hangs just in front of it
      return r(x0, y0, w, Math.min(d, 0.1), 'class="dark"', 0.03);
    case 'pendant':
      return c(0, 0, Math.min(w, d) / 2, 'class="soft" stroke-dasharray="4 3"') + c(0, 0, Math.min(w, d) * 0.3, 'class="soft"') + c(0, 0, 0.03, 'class="dark"');
    case 'dining-bench':
      return r(x0, y0, w, d, '', 0.03) + l(x0 + 0.08, 0, -x0 - 0.08, 0);
    case 'office-chair': {
      let s = '';
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; s += l(0, 0, Math.cos(a) * w * 0.45, Math.sin(a) * d * 0.45); }
      return s + r(-w * 0.32, -d * 0.3, w * 0.64, d * 0.6, 'class="m-c"', 0.08) + r(-w * 0.3, y0 + 0.02, w * 0.6, 0.08, 'class="m-cd"', 0.04);
    }
    case 'bunk-bed':
      return r(x0, y0, w, d, '', 0.03) + r(x0 + 0.06, y0 + 0.06, w - 0.12, 0.3, '', 0.06) + l(x0, y0, -x0, -y0) + l(-x0, y0, x0, -y0) +
        r(-x0 - 0.04, -y0 - 0.7, 0.04, 0.5);
    case 'drying-rack': {
      let s = r(x0, y0, w, d, 'class="soft"');
      for (let y = y0 + 0.07; y < -y0; y += 0.07) s += l(x0, y, -x0, y);
      return s;
    }
    case 'shoe-rack':
      return r(x0, y0, w, d) + l(x0, 0, -x0, 0) + r(x0 + 0.06, y0 + 0.04, 0.1, d - 0.08, '', 0.04) + r(x0 + 0.2, y0 + 0.04, 0.1, d - 0.08, '', 0.04);
    case 'coat-hooks': {
      let s = r(x0, y0, w, 0.03);
      const n = Math.max(2, Math.round(w / 0.18));
      for (let i = 0; i < n; i++) s += c(x0 + (w / n) * (i + 0.5), y0 + 0.08, 0.025);
      return s + r(x0 + 0.08, y0 + 0.05, w * 0.35, d - 0.06, 'class="soft"', 0.06);
    }
    case 'pram':
      return r(x0 + 0.05, y0 + 0.06, w * 0.68, d - 0.12, '', 0.12) + l(-x0 - 0.25, y0 + 0.08, -x0, y0 + 0.08) + l(-x0 - 0.25, -y0 - 0.08, -x0, -y0 - 0.08) + l(-x0, y0 + 0.08, -x0, -y0 - 0.08) +
        r(x0 + 0.1, y0, 0.16, 0.05) + r(x0 + 0.1, -y0 - 0.05, 0.16, 0.05) + r(-x0 - 0.42, y0, 0.16, 0.05) + r(-x0 - 0.42, -y0 - 0.05, 0.16, 0.05);
    case 'bike-rack-floor': {
      let s = r(x0, y0, w, d, 'class="soft"');
      const n = Math.max(1, Math.round(w / 0.4));
      for (let i = 0; i < n; i++) { const x = x0 + (w / n) * (i + 0.5); s += r(x - 0.035, y0 + 0.03, 0.07, d - 0.06, '', 0.03); }
      return s;
    }
    case 'bike-stand':
      return r(x0, y0, w, d, 'class="soft"') + r(-0.035, y0 + 0.05, 0.07, d - 0.1, '', 0.03);
    case 'bike-hook-wall':
      return r(x0, y0, w, 0.03) + `<path d="M0 ${y0 + 0.03} L0 ${-y0 - 0.04} Q0 ${-y0} -0.04 ${-y0}" fill="none"/>`;
    case 'bike-rail-wall': {
      let s = r(x0, y0, w, 0.04);
      const n = Math.max(1, Math.round(w / 0.4));
      for (let i = 0; i < n; i++) { const x = x0 + (w / n) * (i + 0.5); s += l(x, y0 + 0.04, x, -y0); }
      return s;
    }
    case 'bike-bracket-wall':
      return r(x0, y0, w, 0.04) + r(x0 + 0.04, y0, 0.04, d) + r(-x0 - 0.08, y0, 0.04, d);
    case 'bike-hoist':
      return r(x0, y0, w, d, 'class="soft" stroke-dasharray="4 3"') + c(x0 + 0.2, 0, 0.07) + c(-x0 - 0.2, 0, 0.07);
    case 'repair-stand':
      return l(0, 0, x0 + 0.05, -y0 - 0.05) + l(0, 0, -x0 - 0.05, -y0 - 0.05) + l(0, 0, 0, y0 + 0.05) + c(0, 0, 0.04) + r(-0.04, -0.3, 0.08, 0.3, 'class="dark"');
    case 'pegboard': {
      let s = r(x0, y0, w, d);
      for (let x = x0 + 0.1; x < -x0; x += 0.1) s += c(x, 0, 0.006);
      return s;
    }
    case 'helmet-rail': {
      let s = r(x0, y0, w, 0.03);
      const n = Math.max(1, Math.round(w / 0.3));
      for (let i = 0; i < n; i++) s += `<ellipse cx="${x0 + (w / n) * (i + 0.5)}" cy="${y0 + d * 0.55}" rx="${Math.min(0.13, w / n / 2 - 0.01)}" ry="${d * 0.4}" class="soft"/>`;
      return s;
    }
    case 'wall-shelf':
      return r(x0, y0, w, d, 'class="soft"') + r(x0 + 0.05, y0 + 0.04, 0.25, d - 0.08) + r(x0 + 0.4, y0 + 0.04, 0.2, d - 0.1);
    case 'charging-station':
      return r(x0, y0, w, d) + r(x0 + 0.05, y0 + 0.05, 0.16, 0.1, 'class="dark"') + r(-x0 - 0.21, y0 + 0.05, 0.16, 0.1, 'class="dark"') + `<text x="0" y="${-y0 - 0.03}" font-size="0.08" text-anchor="middle" class="sym-text">⚡</text>`;
    case 'floor-pump':
      return c(0, 0.04, 0.05) + r(x0, -y0 - 0.06, w, 0.06, '', 0.02) + l(-w * 0.4, y0 + 0.02, w * 0.4, y0 + 0.02);
    case 'gear-locker':
      return r(x0, y0, w, d) + l(0, y0, 0, -y0) + l(x0 + 0.05, -y0 - 0.05, -0.05, -y0 - 0.05) + l(0.05, -y0 - 0.05, -x0 - 0.05, -y0 - 0.05);
    case 'bike-shelter': {
      let s = r(x0, y0, w, d, 'class="soft" stroke-dasharray="4 3"');
      s += r(x0, y0, 0.08, 0.08) + r(-x0 - 0.08, y0, 0.08, 0.08) + r(x0, -y0 - 0.08, 0.08, 0.08) + r(-x0 - 0.08, -y0 - 0.08, 0.08, 0.08);
      return s + l(x0, y0 + 0.02, -x0, y0 + 0.02);
    }
    case 'balcony-bbq': {
      // compact lidded grill on a cart: fold-out side shelves, grate in the middle, knobs at the front (+y)
      const fw = Math.min(w, Math.max(0.35, w * 0.55)), sw = (w - fw) / 2;
      let s = '';
      if (sw > 0.03) s += r(x0, y0 + 0.06, sw, d - 0.12, 'class="m-steel"', 0.02) + r(-x0 - sw, y0 + 0.06, sw, d - 0.12, 'class="m-steel"', 0.02);
      s += r(-fw / 2, y0, fw, d, 'class="m-c"', 0.08) + r(-fw / 2 + 0.04, y0 + 0.04, fw - 0.08, d - 0.12, 'class="m-hob"', 0.04);
      for (let x = -fw / 2 + 0.08; x < fw / 2 - 0.05; x += 0.05) s += `<line x1="${x}" y1="${y0 + 0.06}" x2="${x}" y2="${-y0 - 0.1}" stroke="#8c9096" stroke-width="0.6"/>`;
      for (const kx of [-fw * 0.25, 0, fw * 0.25]) s += c(kx, -y0 - 0.035, 0.018, 'class="m-steel"');
      return s;
    }
    case 'car':
      return r(x0, y0, w, d, 'class="m-c"', 0.35) + r(x0 + 0.15, y0 + d * 0.28, w - 0.3, d * 0.18, 'class="m-glass"', 0.08) +
        r(x0 + 0.15, y0 + d * 0.62, w - 0.3, d * 0.14, 'class="m-glass"', 0.08) + r(x0 + 0.12, y0 + d * 0.46, w - 0.24, d * 0.16, 'class="m-cd"', 0.05);
    default:
      return r(x0, y0, w, d);
  }
}
