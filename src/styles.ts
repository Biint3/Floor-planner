// Interior styles for the auto-furnisher: each one is a designer's brief (palette, wood, how full
// the rooms get, which signature pieces belong) that autofurnish.ts follows when it lays out rooms.

import { sofaShape } from './sofashape';
import { UNIT_FRONTS } from './units';
import type { Furniture, Surface, WoodFinish } from './model';

export type Density = 'essential' | 'balanced' | 'layered';

export interface InteriorStyle {
  id: string;
  name: string;
  /** Danish name. */
  da: string;
  blurb: string;
  /** Colours shown on the style card, main surfaces first. */
  swatches: string[];
  finish: WoodFinish;
  sofa: string;
  armchair: string;
  /** What sofa and armchair are covered in. */
  covers: [Surface, Surface];
  rug: string;
  /** Rug under the bed and in the office too, not only in the living room. */
  rugsEverywhere?: boolean;
  roundRug?: boolean;
  /** Cushions and throws. */
  accent: string;
  /** Bed throw / headboard fabric. */
  bed: string;
  /** Kitchen fronts. */
  kitchen: string;
  /** Painted wardrobes, dressers and sideboards; unset keeps them in wood. */
  cabinet?: string;
  stool: string;
  density: Density;
  /** Round coffee and dining tables. */
  round?: boolean;
  /** A wood stove in the living room when there is a wall for it. */
  stove?: boolean;
  /** Plants per living space at "balanced" (essential gets fewer, layered more). */
  plants: number;
  /** Armchairs in the conversation area at "balanced". */
  armchairs: number;
  bookshelf: boolean;
  sideboard: boolean;
  floorLamp: boolean;
  /** Bigger sofas than the room strictly needs (Modern, Cozy). */
  generous?: boolean;
}

export const STYLES: InteriorStyle[] = [
  {
    id: 'nordic', name: 'Nordic', da: 'Nordisk', blurb: 'Light oak, soft greys and white. Calm, bright and practical.',
    swatches: ['#f4f2ee', '#d8c3a0', '#c9c6c0', '#9fb3c8', '#6f8f68'],
    finish: 'light', sofa: '#c9c6c0', armchair: '#e8e2d8', covers: ['wool', 'boucle'], rug: '#e6e0d4', accent: '#9fb3c8', bed: '#c9c6c0',
    kitchen: '#f6f5f2', stool: '#d2ad84', density: 'balanced', plants: 2, armchairs: 1,
    bookshelf: true, sideboard: true, floorLamp: true,
  },
  {
    id: 'hygge', name: 'Cozy', da: 'Hygge', blurb: 'Warm textiles, a wood stove, layered rugs, lamps and plants everywhere.',
    swatches: ['#b08d74', '#e9dfd0', '#c1603f', '#c9a98a', '#5d7f3a'],
    finish: 'oak', sofa: '#b08d74', armchair: '#e9dfd0', covers: ['wool', 'boucle'], rug: '#c9a98a', rugsEverywhere: true, accent: '#c1603f', bed: '#b5543c',
    kitchen: '#d8cbb8', cabinet: '#cfc4b2', stool: '#7b4a3a', density: 'layered', stove: true, plants: 3, armchairs: 2,
    bookshelf: true, sideboard: true, floorLamp: true, generous: true,
  },
  {
    id: 'modern', name: 'Modern', da: 'Moderne', blurb: 'Black wood, charcoal and cognac with a mustard accent. Clean lines.',
    swatches: ['#26272a', '#5b5e63', '#7b4a3a', '#d8a03a', '#f2f0eb'],
    finish: 'black', sofa: '#5b5e63', armchair: '#7d4a30', covers: ['wool', 'leather'], rug: '#8a8d92', accent: '#d8a03a', bed: '#5b5e63',
    kitchen: '#3b3d41', stool: '#26272a', density: 'balanced', plants: 1, armchairs: 1,
    bookshelf: false, sideboard: true, floorLamp: true, generous: true,
  },
  {
    id: 'minimal', name: 'Minimalist', da: 'Minimalistisk', blurb: 'Only what you need, in white and pale stone. Lots of open floor.',
    swatches: ['#ffffff', '#eeece7', '#e8e4dc', '#c9c6c0', '#8a8d92'],
    finish: 'white', sofa: '#e8e4dc', armchair: '#d9d5cc', covers: ['linen', 'linen'], rug: '#ece8e1', accent: '#c9c6c0', bed: '#e8e4dc',
    kitchen: '#f6f5f2', stool: '#e8e4dc', density: 'essential', plants: 1, armchairs: 0,
    bookshelf: false, sideboard: false, floorLamp: false,
  },
  {
    id: 'japandi', name: 'Japandi', da: 'Japandi', blurb: 'Pale oak, oat and moss green, low and round shapes. Japanese calm meets Danish craft.',
    swatches: ['#d9c3a0', '#cfc6b8', '#8f8a7c', '#5d6b55', '#f1ede6'],
    finish: 'white-oak', sofa: '#cfc6b8', armchair: '#8f8a7c', covers: ['linen', 'boucle'], rug: '#d9cfbf', accent: '#5d6b55', bed: '#cfc6b8',
    kitchen: '#cbbfae', stool: '#8f8a7c', density: 'balanced', round: true, plants: 2, armchairs: 1,
    bookshelf: false, sideboard: true, floorLamp: true,
  },
  {
    id: 'industrial', name: 'Industrial', da: 'Industriel', blurb: 'Dark walnut, black steel, cognac and rust. Open shelving and loft feel.',
    swatches: ['#2f3133', '#6e4a33', '#7b4a3a', '#b5543c', '#6f6a64'],
    finish: 'walnut', sofa: '#7d4a30', armchair: '#3b3d41', covers: ['leather', 'leather'], rug: '#6f6a64', accent: '#b5543c', bed: '#3b3d41',
    kitchen: '#2f3133', stool: '#3b3d41', density: 'balanced', plants: 1, armchairs: 1,
    bookshelf: true, sideboard: false, floorLamp: true,
  },
  {
    id: 'midcentury', name: 'Mid-century', da: 'Retro 60\'er', blurb: 'Teak-like walnut, teal and mustard, round tables. Classic Danish design.',
    swatches: ['#6e4a33', '#3f7d6e', '#d8a03a', '#c1603f', '#e6dccb'],
    finish: 'walnut', sofa: '#3f7d6e', armchair: '#d8a03a', covers: ['wool', 'velvet'], rug: '#e6dccb', accent: '#c1603f', bed: '#3f7d6e',
    kitchen: '#8ea58a', stool: '#6e4a33', density: 'balanced', round: true, plants: 2, armchairs: 2,
    bookshelf: true, sideboard: true, floorLamp: true,
  },
  {
    id: 'boho', name: 'Boho', da: 'Boho', blurb: 'Sand, terracotta and ochre, round rugs and a jungle of plants.',
    swatches: ['#d9c7a8', '#c27b54', '#b5543c', '#d8a03a', '#5d7f3a'],
    finish: 'oak', sofa: '#d9c7a8', armchair: '#b5543c', covers: ['linen', 'velvet'], rug: '#c27b54', rugsEverywhere: true, roundRug: true, accent: '#d8a03a', bed: '#c27b54',
    kitchen: '#e6d9c4', stool: '#c27b54', density: 'layered', round: true, plants: 4, armchairs: 2,
    bookshelf: true, sideboard: false, floorLamp: true,
  },
  {
    id: 'coastal', name: 'Coastal', da: 'Sommerhus', blurb: 'White-washed wood, sand and denim blue. Light like a summer house by the sea.',
    swatches: ['#f4f2ee', '#e6e2da', '#4f7aa0', '#2f3e5c', '#cfd8dc'],
    finish: 'white-oak', sofa: '#e6e2da', armchair: '#4f7aa0', covers: ['linen', 'linen'], rug: '#cfd8dc', accent: '#2f3e5c', bed: '#4f7aa0',
    kitchen: '#dfe6e8', cabinet: '#e9eef0', stool: '#d9c3a0', density: 'balanced', plants: 2, armchairs: 1,
    bookshelf: false, sideboard: true, floorLamp: true,
  },
];

export const DENSITY: { id: Density; name: string; hint: string }[] = [
  { id: 'essential', name: 'Essentials', hint: 'The pieces you need, lots of open floor' },
  { id: 'balanced', name: 'Balanced', hint: 'A complete, lived-in home' },
  { id: 'layered', name: 'Layered', hint: 'Extra seating, lamps, rugs and plants' },
];

export const styleById = (id?: string) => STYLES.find((s) => s.id === id) ?? STYLES[0];

/** Pieces whose tables, legs or frames take the style's wood. */
const WOODEN = new Set(['coffee-table', 'coffee-round', 'coffee-oval', 'reading-bench', 'dining-table', 'dining-round', 'dining-wall', 'nightstand', 'desk', 'secretary', 'tv-unit', 'sideboard',
  'dresser', 'wardrobe', 'wardrobe-corner', 'wardrobe-angled', 'bed-double', 'bed-single', 'vanity', 'sofa', 'sofa-bed', 'sofa-corner', 'sofa-chaise-left', 'sofa-chaise-right', 'armchair', 'lounge-chair', 'chair']);

/** Colours and wood of a piece in the given style (in place). Bikes, appliances and fixtures keep theirs. */
export function dress(fu: Furniture, s: InteriorStyle): Furniture {
  const k = fu.kind;
  const wear = (color: string | undefined, mat: Surface) => { fu.color = color; fu.mat = color ? mat : undefined; };
  if (k === 'sofa' || k === 'sofa-bed' || sofaShape(k)) { wear(s.sofa, s.covers[0]); fu.accent = s.accent; }
  else if (k === 'armchair') wear(s.armchair, s.covers[1]);
  else if (k === 'rug' || k === 'rug-round') wear(s.rug, 'wool');
  else if (k === 'bed-double' || k === 'bed-single' || k === 'bed-wall') { wear(s.bed, 'knit'); fu.accent = s.accent; }
  else if (k === 'stool') wear(s.stool, 'leather');
  else if (k === 'kitchen-run' || k === 'kitchen-tall' || k === 'island' || k === 'utility-counter' || UNIT_FRONTS.has(k)) wear(s.kitchen, 'paint');
  else if (k === 'wardrobe' || k === 'wardrobe-corner' || k === 'wardrobe-angled' || k === 'dresser' || k === 'sideboard') wear(s.cabinet, 'paint');
  else if (k === 'office-chair') wear(s.finish === 'black' || s.id === 'industrial' ? '#3b3d41' : s.armchair, 'wool');
  // the style's wood takes over from a finish picked by hand
  else if (WOODEN.has(k)) wear(undefined, 'paint');
  if (WOODEN.has(k)) fu.finish = s.finish;
  if (fu.color === undefined) delete fu.color;
  if (fu.mat === undefined) delete fu.mat;
  return fu;
}
