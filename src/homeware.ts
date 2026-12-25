// Shelves, lights, wall pieces and accessories: what makes a furnished room look lived in. This file has their
// sizes and their symbols in the plan; the 3D models are in furn/shelving.ts, lights.ts, wallpieces.ts and
// accessories.ts. Local frame as in furniture.ts: centred, width along x, back at y = -d/2.
//
// Small pieces (`onTop`) stand on what is under them, see surfaces.ts. Ceiling pieces without a `z` sit against
// the ceiling, whatever its height.

import type { FurnitureDef } from './furniture';
import { hasSaunaBack } from './sauna';

const living = (d: Omit<FurnitureDef, 'cat'>): FurnitureDef => ({ ...d, cat: 'Living' });
const light = (d: Omit<FurnitureDef, 'cat'>): FurnitureDef => ({ ...d, cat: 'Lighting' });
const decor = (d: Omit<FurnitureDef, 'cat'>): FurnitureDef => ({ ...d, cat: 'Decor' });

export const HOMEWARE: FurnitureDef[] = [
  living({ kind: 'cube-shelf', label: 'Cube shelf', da: 'Kubereol', w: 0.77, d: 0.39, h: 1.47 }),
  living({ kind: 'shelf-system', label: 'Shelving system', da: 'Vægreol på stiger', w: 1.2, d: 0.3, h: 2.0 }),
  living({ kind: 'floating-shelf', label: 'Floating shelf', da: 'Svævehylde', w: 1.1, d: 0.26, h: 0.05, wall: true, z: 1.35 }),
  living({ kind: 'picture-ledge', label: 'Picture ledge', da: 'Billedhylde', w: 1.15, d: 0.12, h: 0.07, wall: true, z: 1.2 }),
  living({ kind: 'console-table', label: 'Console table', da: 'Konsolbord', w: 1.1, d: 0.34, h: 0.8, against: true }),
  living({ kind: 'coffee-oval', label: 'Oval pedestal table', da: 'Ovalt sofabord på søjler', w: 1.4, d: 0.8, h: 0.4 }),
  living({ kind: 'lounge-chair', label: 'Lounge chair', da: 'Loungestol i læder', w: 0.7, d: 0.78, h: 0.8 }),
  living({ kind: 'side-table', label: 'Fluted side table', da: 'Sidebord med riller', w: 0.42, d: 0.42, h: 0.5 }),
  living({ kind: 'tray-table', label: 'Tray table', da: 'Bakkebord', w: 0.45, d: 0.45, h: 0.53 }),
  living({ kind: 'trolley', label: 'Trolley', da: 'Rullebord', w: 0.45, d: 0.35, h: 0.77 }),
  living({ kind: 'pouf', label: 'Pouf', da: 'Puf', w: 0.5, d: 0.5, h: 0.38 }),

  light({ kind: 'table-lamp', label: 'Table lamp', da: 'Bordlampe', w: 0.32, d: 0.32, h: 0.5, onTop: true }),
  light({ kind: 'dome-lamp', label: 'Dome table lamp', da: 'Bordlampe med kuppel', w: 0.3, d: 0.3, h: 0.42, onTop: true }),
  light({ kind: 'reading-lamp', label: 'Reading floor lamp', da: 'Læselampe', w: 0.32, d: 0.3, h: 1.3 }),
  light({ kind: 'wall-lamp', label: 'Wall lamp', da: 'Væglampe', w: 0.16, d: 0.24, h: 0.3, wall: true, z: 1.45 }),
  light({ kind: 'pendant-globe', label: 'Globe pendant', da: 'Kuglependel', w: 0.35, d: 0.35, h: 0.35, ceiling: true, z: 1.55 }),
  light({ kind: 'pendant-woven', label: 'Woven pendant', da: 'Flettet pendel', w: 0.5, d: 0.5, h: 0.36, ceiling: true, z: 1.55 }),
  light({ kind: 'pendant-linear', label: 'Linear pendant', da: 'Aflang pendel', w: 1.2, d: 0.06, h: 0.05, ceiling: true, z: 1.5 }),
  light({ kind: 'ceiling-lamp', label: 'Ceiling lamp', da: 'Loftlampe', w: 0.4, d: 0.4, h: 0.1, ceiling: true }),
  light({ kind: 'ceiling-spot', label: 'Ceiling spot', da: 'Loftspot', w: 0.09, d: 0.09, h: 0.12, ceiling: true }),
  light({ kind: 'spot-bar', label: 'Spotlight bar', da: 'Spotskinne', w: 0.8, d: 0.1, h: 0.16, ceiling: true }),
  light({ kind: 'led-strip', label: 'LED strip', da: 'LED-bånd', w: 2.0, d: 0.02, h: 0.02, wall: true, z: 2.3 }),
  light({ kind: 'ceiling-fan', label: 'Ceiling fan', da: 'Loftventilator', w: 1.32, d: 1.32, h: 0.36, ceiling: true }),

  decor({ kind: 'wall-art', label: 'Framed picture', da: 'Billede i ramme', w: 0.5, d: 0.03, h: 0.7, wall: true, z: 1.2 }),
  decor({ kind: 'gallery-wall', label: 'Group of pictures', da: 'Billedvæg', w: 1.5, d: 0.03, h: 1.0, wall: true, z: 1.1 }),
  decor({ kind: 'mirror-round', label: 'Round mirror', da: 'Rundt spejl', w: 0.8, d: 0.04, h: 0.8, wall: true, z: 1.1 }),
  decor({ kind: 'mirror-tall', label: 'Tall mirror', da: 'Højt spejl', w: 0.6, d: 0.04, h: 1.7, wall: true, z: 0.1 }),
  decor({ kind: 'wall-clock', label: 'Wall clock', da: 'Vægur', w: 0.3, d: 0.05, h: 0.3, wall: true, z: 1.75 }),
  decor({ kind: 'slat-panel', label: 'Slatted wood panel', da: 'Lamelpanel', w: 1.2, d: 0.022, h: 2.4, wall: true, z: 0 }),
  decor({ kind: 'curtains', label: 'Curtains', da: 'Gardiner', w: 2.2, d: 0.14, h: 2.4, wall: true, z: 0 }),

  decor({ kind: 'plant-palm', label: 'Palm', da: 'Palme', w: 1.1, d: 1.1, h: 1.8 }),
  decor({ kind: 'plant-strelitzia', label: 'Bird of paradise', da: 'Strelitzia', w: 1.0, d: 1.0, h: 1.7 }),
  decor({ kind: 'plant-olive', label: 'Olive tree', da: 'Oliventræ', w: 0.75, d: 0.75, h: 1.7 }),
  decor({ kind: 'plant-small', label: 'Small plant', da: 'Lille plante', w: 0.2, d: 0.2, h: 0.33, onTop: true }),
  decor({ kind: 'floor-vase', label: 'Floor vase with grasses', da: 'Gulvvase med græs', w: 0.45, d: 0.45, h: 1.3 }),
  decor({ kind: 'vase', label: 'Vase', da: 'Vase', w: 0.16, d: 0.16, h: 0.25, onTop: true }),
  decor({ kind: 'vase-twigs', label: 'Vase with twigs', da: 'Vase med grene', w: 0.4, d: 0.4, h: 0.7, onTop: true }),
  decor({ kind: 'book-stack', label: 'Stack of books', da: 'Bogstak', w: 0.28, d: 0.21, h: 0.1, onTop: true }),
  decor({ kind: 'book-row', label: 'Row of books', da: 'Række bøger', w: 0.35, d: 0.2, h: 0.27, onTop: true }),
  decor({ kind: 'fruit-bowl', label: 'Fruit bowl', da: 'Frugtskål', w: 0.3, d: 0.3, h: 0.12, onTop: true }),
  decor({ kind: 'candles', label: 'Candlesticks', da: 'Lysestager', w: 0.26, d: 0.14, h: 0.3, onTop: true }),
  decor({ kind: 'tray', label: 'Tray with candle and cup', da: 'Bakke med lys og kop', w: 0.36, d: 0.26, h: 0.11, onTop: true }),
  decor({ kind: 'beads', label: 'Wooden beads', da: 'Træperler', w: 0.24, d: 0.16, h: 0.03, onTop: true }),
  decor({ kind: 'sculpture', label: 'Sculpture', da: 'Skulptur', w: 0.2, d: 0.08, h: 0.26, onTop: true }),
  decor({ kind: 'jars', label: 'Jars and utensils', da: 'Krukker og redskaber', w: 0.4, d: 0.15, h: 0.33, onTop: true }),
  decor({ kind: 'cutting-boards', label: 'Cutting boards', da: 'Skærebrætter', w: 0.46, d: 0.12, h: 0.42, onTop: true }),
  decor({ kind: 'cushion', label: 'Cushion', da: 'Pyntepude', w: 0.5, d: 0.2, h: 0.44, onTop: true }),
  decor({ kind: 'basket', label: 'Basket', da: 'Kurv', w: 0.42, d: 0.42, h: 0.36 }),
];

const BY_KIND = new Map(HOMEWARE.map((u) => [u.kind, u]));
export const isHomeware = (kind: string) => BY_KIND.has(kind);
/** Pieces whose height is set like their width: made to measure, or sold in many sizes. */
const OWN_HEIGHT = new Set(['wall-art', 'gallery-wall', 'mirror-tall', 'slat-panel', 'curtains', 'shelf-system', 'cube-shelf', 'plant-palm', 'plant-strelitzia', 'plant-olive']);
export const hasOwnHeight = (kind: string) => OWN_HEIGHT.has(kind) || hasSaunaBack(kind);
/** These reach up to the ceiling until a height is set. */
export const toCeiling = (kind: string) => kind === 'slat-panel' || kind === 'curtains';
/** Pictures to choose between (drawn in furn/wallpieces.ts). */
export const MOTIFS = ['Hills', 'Shapes', 'Leaf', 'Sea', 'Arches', 'Brush', 'Lines', 'Sun'];
export const hasMotif = (kind: string) => kind === 'wall-art' || kind === 'gallery-wall';
/** Curtains: how their two positions are called. `down` in the item, like a projector screen. */
export const isCurtain = (kind: string) => kind === 'curtains';

const n3 = (v: number) => +v.toFixed(4);
const r = (x: number, y: number, w: number, h: number, extra = '', rx = 0) => `<rect x="${n3(x)}" y="${n3(y)}" width="${n3(w)}" height="${n3(h)}" rx="${n3(rx)}" ${extra}/>`;
const l = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${n3(x1)}" y1="${n3(y1)}" x2="${n3(x2)}" y2="${n3(y2)}"/>`;
const c = (x: number, y: number, rad: number, extra = '') => `<circle cx="${n3(x)}" cy="${n3(y)}" r="${n3(rad)}" ${extra}/>`;

function leaves(R: number, n: number, thin: number) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const rr = R * (i % 2 ? 0.78 : 1);
    s += `<ellipse cx="${n3(rr * 0.5)}" cy="0" rx="${n3(rr * 0.5)}" ry="${n3(rr * thin)}" transform="rotate(${n3((i / n) * 360 + (i % 2) * 11)})" class="${i % 2 ? 'm-leaf2' : 'm-leaf'}"/>`;
  }
  return s;
}

/** The plan symbol of a piece of homeware. */
export function homeSymbol(kind: string, w: number, d: number): string {
  const x0 = -w / 2, y0 = -d / 2, R = Math.min(w, d) / 2;
  const lamp = c(0, 0, R, 'class="m-lamp"') + c(0, 0, R * 0.35, 'class="m-steel-d"');
  switch (kind) {
    case 'cube-shelf': case 'shelf-system': {
      const n = Math.max(1, Math.round(w / (kind === 'cube-shelf' ? 0.37 : 0.6)));
      let s = r(x0, y0, w, d, 'class="m-wood-l"');
      for (let i = 1; i < n; i++) s += l(x0 + (w / n) * i, y0, x0 + (w / n) * i, -y0);
      return s;
    }
    case 'floating-shelf': case 'picture-ledge': case 'console-table': case 'cutting-boards': case 'jars':
      return r(x0, y0, w, d, 'class="m-wood-l"', Math.min(0.02, d / 4));
    case 'side-table': case 'tray-table': return c(0, 0, R, 'class="m-wood"') + c(0, 0, R * 0.88, 'class="m-wood-l"');
    case 'coffee-oval': return [['m-wood', 1], ['m-wood-l', 0.9]].map(([k, q]) => `<ellipse cx="0" cy="0" rx="${n3((w / 2) * +q)}" ry="${n3((d / 2) * +q)}" class="${k}"/>`).join('');
    case 'lounge-chair': return r(x0, y0 + d * 0.14, 0.055, d * 0.8, 'class="m-wood"', 0.02) + r(-x0 - 0.055, y0 + d * 0.14, 0.055, d * 0.8, 'class="m-wood"', 0.02) +
      r(x0 + 0.07, y0 + d * 0.2, w - 0.14, d * 0.76, 'class="m-c"', 0.04) + r(x0 + 0.07, y0, w - 0.14, d * 0.2, 'class="m-cd"', 0.04);
    case 'pouf': case 'basket': return c(0, 0, R, 'class="m-cd"') + c(0, 0, R * 0.8, 'class="m-c"');
    case 'trolley': return r(x0, y0, w, d, 'class="m-steel"', 0.04) + r(x0 + 0.03, y0 + 0.03, w - 0.06, d - 0.06, 'class="m-steel-d"', 0.03);
    case 'table-lamp': case 'dome-lamp': case 'reading-lamp': case 'pendant-globe': case 'pendant-woven': case 'ceiling-lamp': case 'ceiling-spot': return lamp;
    case 'wall-lamp': return r(-w / 4, y0, w / 2, 0.02, 'class="m-steel-d"') + c(0, d / 2 - w / 2, w / 2, 'class="m-lamp"');
    case 'pendant-linear': case 'led-strip': return r(x0, y0, w, d, 'class="m-lamp"', d / 2);
    case 'spot-bar': {
      const n = spotsOf(w);
      let s = r(x0, -0.0175, w, 0.035, 'class="m-steel-d"', 0.01);
      for (let i = 0; i < n; i++) s += c(x0 + (w / n) * (i + 0.5), 0, Math.min(0.045, d / 2), 'class="m-lamp"');
      return s;
    }
    case 'ceiling-fan': {
      let s = '';
      for (let i = 0; i < 3; i++) s += `<rect x="${n3(R * 0.12)}" y="-0.065" width="${n3(R * 0.88)}" height="0.13" rx="0.05" transform="rotate(${i * 120 - 90})" class="m-wood-l"/>`;
      return s + c(0, 0, R * 0.2, 'class="m-lamp"');
    }
    case 'wall-art': case 'gallery-wall': case 'mirror-round': case 'mirror-tall': case 'wall-clock': return r(x0, y0, w, d, 'class="m-wood-d"');
    case 'slat-panel': return r(x0, y0, w, d, 'class="m-wood"');
    case 'curtains': {
      const n = Math.max(4, Math.round(w / 0.09)), s = w / n;
      let p = `M${n3(x0)} 0`;
      for (let i = 0; i < n; i++) p += `q${n3(s / 2)} ${n3((i % 2 ? 1 : -1) * d * 0.7)} ${n3(s)} 0`;
      return `<path d="${p}" fill="none" class="m-c"/>`;
    }
    case 'plant-palm': return leaves(R, 14, 0.09) + c(0, 0, R * 0.12, 'class="m-leaf2"');
    case 'plant-strelitzia': return c(0, 0, R * 0.4, 'class="m-pot"') + leaves(R, 9, 0.2);
    case 'plant-olive': return c(0, 0, R * 0.42, 'class="m-pot"') + leaves(R * 0.95, 18, 0.12);
    case 'plant-small': return c(0, 0, R * 0.55, 'class="m-pot"') + leaves(R, 10, 0.18);
    case 'floor-vase': case 'vase-twigs': return leaves(R, 9, 0.05) + c(0, 0, R * 0.36, 'class="m-pot"');
    case 'vase': return c(0, 0, R, 'class="m-ceramic"') + c(0, 0, R * 0.4, 'class="m-steel-d"');
    case 'fruit-bowl': return c(0, 0, R, 'class="m-wood"') + c(-R * 0.3, 0, R * 0.32, 'fill="#c9442f"') + c(R * 0.3, -R * 0.2, R * 0.32, 'fill="#e0a32e"') + c(R * 0.1, R * 0.35, R * 0.32, 'fill="#7fa83c"');
    case 'candles': return [-0.34, 0, 0.34].map((k) => c(k * w, 0, Math.min(d / 2, w / 6), 'class="m-lamp"')).join('');
    case 'tray': return r(x0, y0, w, d, 'class="m-wood-d"', 0.03) + c(-w * 0.2, 0, d * 0.16, 'class="m-lamp"') + c(w * 0.2, 0, d * 0.16, 'class="m-ceramic"');
    case 'cushion': return r(x0, y0, w, d, 'class="m-pillow"', d * 0.4);
    case 'book-row': {
      const cols = ['#c0563b', '#3f6c8f', '#e0b04a', '#5b8a4f', '#7a5a8c'], n = Math.max(3, Math.round(w / 0.035));
      return [...Array(n).keys()].map((i) => r(x0 + (w / n) * i, y0, w / n - 0.003, d, `fill="${cols[i % 5]}"`)).join('');
    }
    default: return r(x0, y0, w, d, 'class="m-c"', Math.min(w, d) * 0.12);
  }
}
/** Spots on a bar of this length. */
export const spotsOf = (w: number) => Math.max(1, Math.min(8, Math.round(w / 0.24)));
