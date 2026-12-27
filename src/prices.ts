// Rough prices for the furniture that is not one shop's product, so that the shopping list (shopping.ts) can add up a
// whole home. In DKK, VAT included, for the piece at its catalogue size: from what an ordinary one costs at a large
// chain to what a good one costs in the middle of the market. Checked against IKEA Denmark's own ranges on
// 2026-12-24. Orders of magnitude, not quotes. A kind that is not here has no price until someone fills it in.

import type { Country } from './shops';

/** DKK for one euro, the rate the krone is held at. Only ever used for these rough prices, never for a shop's. */
const KR_PER_EURO = 7.46;

/** What makes a bigger one dearer: its width (a wardrobe, a sofa) or its area (a rug). */
type Grows = 'w' | 'area';
const PRICES: Record<string, [low: number, high: number, grows?: Grows]> = {
  sofa: [3000, 9000, 'w'], 'sofa-bed': [2700, 8000, 'w'], 'sofa-corner': [6000, 16000, 'w'], 'sofa-chaise-left': [4500, 13000, 'w'], 'sofa-chaise-right': [4500, 13000, 'w'],
  armchair: [1300, 4500], 'hammock-chair': [200, 1000], 'coffee-table': [500, 2500], 'coffee-round': [500, 2500], 'coffee-oval': [1200, 6000], 'lounge-chair': [2000, 9000], rug: [1000, 3500, 'area'], 'rug-round': [600, 2200, 'area'],
  'tv-unit': [900, 3000, 'w'], sideboard: [1300, 5000, 'w'], bookshelf: [500, 2000, 'w'], 'floor-lamp': [250, 1200], pendant: [250, 1500], plant: [200, 800],
  projector: [3000, 9000], 'projector-ceiling': [3000, 9000], 'projector-screen': [800, 3000], 'wood-stove': [8000, 20000], radiator: [1000, 3000, 'w'],
  'dining-table': [2000, 6000, 'w'], 'dining-round': [1500, 5000, 'w'], 'dining-wall': [1000, 3500, 'w'], chair: [350, 1200], 'dining-bench': [500, 1800, 'w'], 'reading-bench': [1500, 5000, 'w'], stool: [400, 1200],
  'kitchen-run': [10000, 25000, 'w'], 'kitchen-tall': [5000, 12000, 'w'], island: [8000, 22000, 'w'], fridge: [3500, 8000], stove: [3500, 8000], dishwasher: [3000, 6500],
  'unit-base': [900, 2500, 'w'], 'unit-drawers': [1500, 4000, 'w'], 'unit-sink': [2000, 5500, 'w'], 'unit-oven': [6000, 14000], 'unit-oven-only': [4000, 10000], 'unit-dishwasher': [3500, 7500], 'unit-fridge': [3500, 7000],
  'unit-corner': [1800, 4500], 'unit-open': [700, 2000, 'w'], 'unit-worktop': [700, 3500, 'w'], 'unit-wall': [600, 1800, 'w'], 'unit-wall-glass': [800, 2300, 'w'], 'unit-wall-open': [400, 1300, 'w'],
  'unit-wall-corner': [1000, 2500], 'unit-hood': [1000, 5000], 'unit-larder': [2500, 6000, 'w'], 'unit-tall-oven': [6500, 15000], 'unit-tall-fridge': [6000, 13000], 'unit-hob': [2000, 6000], 'unit-microwave': [800, 3000],
  'bed-double': [4500, 13000, 'w'], 'bed-single': [2000, 6000, 'w'], 'bunk-bed': [2000, 5500], 'bed-wall': [15000, 40000, 'w'], nightstand: [250, 1000],
  wardrobe: [1500, 5000, 'w'], 'wardrobe-corner': [3500, 9000, 'w'], 'wardrobe-angled': [2500, 6000], dresser: [900, 3000, 'w'], desk: [800, 2500, 'w'], secretary: [1000, 5000, 'w'], 'office-chair': [600, 2500],
  toilet: [1500, 4500], vanity: [1800, 5500, 'w'], shower: [2500, 8000], bathtub: [3000, 9000],
  'sauna-bench': [3000, 9000, 'w'], 'sauna-bench-corner': [6000, 18000, 'w'], 'sauna-bench-low': [600, 2000, 'w'], 'sauna-heater': [2500, 8000], 'sauna-pillar': [5000, 13000], 'sauna-stove': [5000, 14000],
  'sauna-bucket': [200, 900], 'sauna-headrest': [150, 500], 'sauna-light': [150, 700], 'sauna-gauge': [150, 600], 'sauna-timer': [80, 300],
  washer: [3000, 6500], dryer: [3500, 7000], 'utility-counter': [4000, 9000, 'w'], 'drying-rack': [50, 300], 'shoe-rack': [200, 900, 'w'], 'coat-hooks': [100, 500], pram: [3000, 9000],
  'bike-rack-floor': [500, 1500], 'bike-stand': [100, 300], 'bike-hook-wall': [50, 200], 'bike-rail-wall': [300, 900], 'bike-bracket-wall': [200, 700], 'bike-hoist': [200, 700], 'repair-stand': [600, 2000],
  pegboard: [300, 900, 'w'], 'helmet-rail': [150, 500], 'wall-shelf': [100, 500, 'w'], 'charging-station': [500, 1500], 'floor-pump': [200, 600], 'gear-locker': [1000, 3000, 'w'], 'bike-shelter': [5000, 15000],
  'balcony-bbq': [1500, 6000],
  'cube-shelf': [400, 1800, 'w'], 'shelf-system': [1500, 9000, 'w'], 'open-shelf': [700, 3500, 'w'], 'floating-shelf': [80, 500, 'w'], 'picture-ledge': [70, 350, 'w'], 'console-table': [500, 2500, 'w'], 'side-table': [300, 1800], 'tray-table': [100, 600], trolley: [200, 1200], pouf: [300, 1500],
  'table-lamp': [150, 1200], 'dome-lamp': [150, 2500], 'reading-lamp': [250, 1500], 'wall-lamp': [150, 1000], 'pendant-globe': [200, 1500], 'pendant-woven': [250, 1500], 'pendant-linear': [600, 4000, 'w'],
  'ceiling-lamp': [150, 1000], 'ceiling-spot': [100, 400], 'spot-bar': [250, 1200, 'w'], 'led-strip': [150, 600, 'w'], 'ceiling-fan': [800, 3000],
  'wall-art': [100, 800, 'w'], 'gallery-wall': [500, 3000, 'w'], 'mirror-round': [300, 1500, 'w'], 'mirror-tall': [400, 2000, 'w'], 'wall-clock': [80, 700], 'slat-panel': [500, 1500, 'w'], curtains: [300, 2000, 'w'], 'curtains-sheer': [150, 1000, 'w'], 'curtains-cafe': [80, 400, 'w'],
  'blind-roman': [250, 1500, 'w'], 'blind-roller': [100, 900, 'w'], 'blind-venetian': [150, 1500, 'w'], 'blind-pleated': [150, 1300, 'w'], 'blind-vertical': [400, 2000, 'w'],
  'plant-palm': [250, 900], 'plant-strelitzia': [250, 900], 'plant-olive': [300, 1200], 'plant-small': [30, 200], 'floor-vase': [250, 1200], vase: [50, 500], 'vase-twigs': [100, 600],
  'book-stack': [150, 600], 'book-row': [500, 2000, 'w'], 'fruit-bowl': [80, 500], candles: [80, 600], tray: [80, 400], beads: [50, 200], sculpture: [80, 600], jars: [150, 700], 'cutting-boards': [100, 600], cushion: [70, 500], basket: [100, 500],
  bowl: [50, 400], candle: [40, 300], mug: [20, 150], 'photo-frame': [30, 250], 'storage-basket': [50, 300], 'storage-box': [40, 200], magazines: [100, 400], 'table-clock': [80, 600], globe: [150, 700], teddy: [80, 300], cactus: [30, 150], 'plant-trailing': [50, 200], towels: [100, 500],
  'desk-lamp': [100, 1200], tv: [3000, 9000, 'w'], 'tv-mount': [3400, 10500, 'w'], 's-champion-tv-stand-wooden-legs': [600, 1500], soundbar: [800, 4000], speaker: [500, 3000], 'record-player': [800, 4000], monitor: [900, 3000], keyboard: [200, 1000], laptop: [4000, 12000], notebook: [30, 150],
  kettle: [200, 1000], 'coffee-maker': [300, 1800], toaster: [200, 900], teapot: [100, 600], carafe: [100, 500], bottle: [60, 200], plates: [150, 800], jar: [30, 150], loaf: [30, 60], soap: [30, 200],
};

/** To a round number a person would say: 50s up to a thousand kroner, then hundreds; fives and tens for euros. */
const round = (v: number, country: Country) => {
  const step = country === 'dk' ? (v < 1000 ? 50 : 100) : v < 100 ? 5 : 10;
  return Math.max(step, Math.round(v / step) * step);
};

export const hasRoughPrice = (kind: string) => kind in PRICES;
/** Roughly what one costs, in the country's money; `std` is the size the table is for. */
export function roughPrice(kind: string, size: { w: number; d: number }, std: { w: number; d: number }, country: Country): { low: number; high: number } | null {
  const p = PRICES[kind];
  if (!p) return null;
  const by = p[2] === 'w' ? size.w / std.w : p[2] === 'area' ? (size.w * size.d) / (std.w * std.d) : 1;
  const k = Math.max(0.4, Math.min(3, by || 1)) / (country === 'dk' ? 1 : KR_PER_EURO);
  return { low: round(p[0] * k, country), high: round(p[1] * k, country) };
}
