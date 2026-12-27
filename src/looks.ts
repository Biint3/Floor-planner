// The finishes each kind of furniture comes in: a few real ones per type (fabrics and leathers for a sofa,
// woods for a table, enamel and steel for a fridge) instead of any colour on anything.

import { isBike } from './bikes';
import { DEF } from './furniture';
import type { Furniture, Surface, WoodFinish } from './model';
import { myItem } from './myitems';
import { DARK_STONE, WHITE_UNDER_DARK } from './units';

export interface Look {
  name: string;
  mat: Surface;
  /** Main colour, also the one the drawn plan uses. */
  color: string;
  /** Colour of the worktop, when its sample shows that too. */
  top?: string;
}
const L = (name: string, mat: Surface, color: string): Look => ({ name, mat, color });

const OAK = L('Oak', 'oak', '#c69a66'), WALNUT = L('Walnut', 'walnut', '#6e4a33'), PALE = L('Pale oak', 'white-oak', '#d9c3a0'), BLACK_OAK = L('Black oak', 'black-oak', '#2f2c29'), TEAK = L('Teak', 'teak', '#8a4f2b');
const WHITE = L('White', 'paint', '#f0ede6'), SAGE = L('Sage', 'paint', '#97a38c'), MIDNIGHT = L('Midnight', 'paint', '#2f3f52'), CASHMERE = L('Cashmere', 'paint', '#cdc1af');
const COGNAC = L('Cognac leather', 'leather', '#7d4a30'), BLACK_LEATHER = L('Black leather', 'leather', '#2b2927');
const OAT = L('Oat linen', 'linen', '#d6cab6'), GREY_WOOL = L('Grey wool', 'wool', '#8d8f92'), BOUCLE = L('Cream bouclé', 'boucle', '#ece5d8');
const CHROME = L('Chrome', 'chrome', '#d5d9dc'), BRASS = L('Brass', 'brass', '#b98f4e'), BLACK_METAL = L('Black steel', 'black-metal', '#2a2b2e'), STEEL = L('Brushed steel', 'steel', '#c3c7ca');
const GLOSS_WHITE = L('White', 'gloss', '#f4f3f0'), GLOSS_BLACK = L('Black', 'gloss', '#26272a');
const MARBLE = L('Marble', 'marble', '#ebe9e5');
const WOODS = [OAK, WALNUT, PALE, BLACK_OAK, L('White', 'paint', '#eeece7')], WOODS_TEAK = [...WOODS, TEAK];
const REDWOOD = L('Red-brown stain', 'stained', '#74503e');
const COLUMN = [OAK, WALNUT, REDWOOD, L('White', 'paint', '#f0ede6'), L('Black', 'paint', '#26272a'), L('Concrete', 'concrete', '#b5b3ae'), L('Sandstone', 'stone', '#c9bba6')];
const PLAIN = [L('White', 'paint', '#f4f3f0'), L('Black', 'paint', '#26272a')];
const COUCH = [COGNAC, BLACK_LEATHER, OAT, GREY_WOOL, BOUCLE, L('Forest velvet', 'velvet', '#35574a')];
const COUCH_L = [L('Light grey wool', 'wool', '#b9b7b2'), GREY_WOOL, OAT, COUCH[5], COGNAC, BLACK_LEATHER];
const BEDDING = [L('Olive knit', 'knit', '#5d7f3a'), L('Sand knit', 'knit', '#c9b797'), L('Terracotta knit', 'knit', '#b5603f'), L('Dusty blue knit', 'knit', '#6d8aa3'), L('Charcoal knit', 'knit', '#4a4c50')];
const RUGS = [L('Taupe wool', 'wool', '#a89a8a'), L('Natural wool', 'wool', '#ddd2bf'), L('Terracotta wool', 'wool', '#ad6a4c'), L('Navy wool', 'wool', '#3c4b63'), L('Jute', 'jute', '#b99a68')];
const LINENS = [L('Natural linen', 'linen', '#ddd3c1'), L('Sage linen', 'linen', '#98a28d'), L('Rust linen', 'linen', '#b0694c'), L('Grey linen', 'linen', '#8e8f8f'), L('Charcoal linen', 'linen', '#47484a')];
const ROBE = [WHITE, CASHMERE, SAGE, OAK, WALNUT];
const COUNTER = [WHITE, CASHMERE, SAGE, MIDNIGHT, OAK, BLACK_OAK];
/** Fronts with the worktop that goes with them (dining.ts). */
const KITCHEN: Look[] = COUNTER.map((l, i) => ({ ...l, name: `${l.name}, ${['marble', 'sandstone', 'oak', 'marble', 'concrete', 'marble'][i]} top` }));
KITCHEN.splice(1, 0, { ...L('White, black top', 'paint', WHITE_UNDER_DARK), top: '#3a3b3d' });
const SHADE = [L('Natural linen', 'shade', '#f1e7d5'), L('White linen', 'shade', '#faf8f3'), L('Rust linen', 'shade', '#b8694a'), L('Black linen', 'shade', '#33322f')];
const RACK = [L('Galvanised', 'galvanised', '#b4b9bd'), BLACK_METAL, L('White', 'paint', '#f0efeb')];

const PENDANTS = [L('Opal glass', 'opal', '#f4f1ea'), BRASS, BLACK_METAL, L('Sage enamel', 'gloss', '#8f9c86'), L('Terracotta enamel', 'gloss', '#b5603f')];
const FRAME = [OAK, L('Black', 'paint', '#26272a'), L('White', 'paint', '#f4f3f0'), WALNUT, BRASS], RIM = [BRASS, BLACK_METAL, OAK, WALNUT, CHROME];
const POTS = [L('Sand clay', 'clay', '#cfc2ad'), L('Terracotta', 'clay', '#b5694a'), L('White glaze', 'ceramic', '#f3f1ec'), L('Concrete', 'concrete', '#b5b3ae'), L('Basket', 'wicker', '#b48a52'), L('Black', 'clay', '#2b2b2d')];
const VASES = [L('Sand clay', 'clay', '#d8cbb6'), L('White glaze', 'ceramic', '#f3f1ec'), L('Terracotta', 'clay', '#b5694a'), L('Sage glaze', 'ceramic', '#8f9c86'), L('Black', 'clay', '#2b2b2d')];

const SAUNA_WOOD = [L('Aspen', 'light', '#d9bd95'), L('Heat-treated aspen', 'walnut', '#6e4a33'), L('Alder', 'oak', '#c69a66'), L('Cedar', 'teak', '#8a4f2b'), L('Black', 'black-oak', '#2f2c29')];

/** The first one is how the piece looks when nothing is picked. */
const LOOKS: Record<string, Look[]> = {
  bowl: [L('Sand', 'clay', '#c9bda8'), ...VASES.slice(1, 5), BRASS], candle: [], mug: [L('Cream', 'ceramic', '#e9e4da'), L('Sage', 'ceramic', '#8f9c86'), L('Terracotta', 'ceramic', '#b5694a'), L('Blue', 'ceramic', '#5c7288'), L('Black', 'ceramic', '#2b2b2d')],
  'photo-frame': [OAK, L('Black', 'paint', '#26272a'), L('White', 'paint', '#f4f3f0'), WALNUT, BRASS], 'storage-basket': [], 'storage-box': [L('Natural linen', 'linen', '#c9bda8'), GREY_WOOL, L('Sage linen', 'linen', '#97a38c'), L('Charcoal linen', 'linen', '#3f4145')],
  magazines: [], 'table-clock': [WALNUT, OAK, L('White', 'paint', '#f0ede6'), BRASS, BLACK_METAL], globe: [BRASS, CHROME, BLACK_METAL], teddy: [L('Honey', 'boucle', '#b98a5c'), L('Cream', 'boucle', '#ece5d8'), L('Grey', 'boucle', '#8d8f92'), L('Dark brown', 'boucle', '#5a3d2a')],
  cactus: [L('Terracotta', 'clay', '#b5694a'), L('Sand clay', 'clay', '#cfc2ad'), L('White glaze', 'ceramic', '#f3f1ec'), L('Black', 'clay', '#2b2b2d')], 'plant-trailing': [L('Cream glaze', 'ceramic', '#ece6da'), L('Terracotta', 'clay', '#b5694a'), L('Concrete', 'concrete', '#b5b3ae'), L('Black', 'clay', '#2b2b2d')],
  towels: [L('Sand', 'boucle', '#d8cdb9'), L('White', 'boucle', '#f4f2ec'), L('Sage', 'boucle', '#97a38c'), L('Dusty blue', 'boucle', '#7f97a8'), L('Terracotta', 'boucle', '#b5603f')],
  'desk-lamp': [], tv: [], 'tv-mount': [], soundbar: [], keyboard: [], monitor: [], kettle: [], carafe: [], jar: [], loaf: [],
  speaker: [WALNUT, OAK, L('Black', 'paint', '#26272a'), L('White', 'paint', '#f0ede6')], 'record-player': [WALNUT, OAK, L('Black', 'paint', '#26272a'), L('White', 'paint', '#f0ede6')], laptop: [L('Silver', 'steel', '#c3c6ca'), L('Space grey', 'steel', '#6b6e72')],
  notebook: [L('Dark green', 'paint', '#33413d'), L('Terracotta', 'paint', '#b5603f'), L('Navy', 'paint', '#2f3f52'), COGNAC], 'coffee-maker': [L('Black', 'paint', '#232427'), STEEL, L('Cream', 'gloss', '#eadfc3')],
  toaster: [STEEL, L('Black', 'gloss', '#26272a'), L('Cream', 'gloss', '#eadfc3'), L('Sage', 'gloss', '#8f9c86')], teapot: [L('Blue glaze', 'ceramic', '#4d6670'), L('White glaze', 'ceramic', '#f3f1ec'), L('Black', 'clay', '#2b2b2d'), L('Terracotta', 'clay', '#b5694a')],
  bottle: [L('Green glass', 'glass', '#46603f'), L('Clear glass', 'glass', '#dcebee'), L('Amber glass', 'glass', '#7a4a22')], soap: [L('Amber glass', 'glass', '#7a4a22'), L('White', 'ceramic', '#f3f1ec'), L('Black', 'paint', '#26272a')],
  plates: [L('White', 'ceramic', '#f3f1ea'), L('Sage', 'ceramic', '#8f9c86'), L('Blue', 'ceramic', '#6f8b92'), L('Sand', 'ceramic', '#d8cbb6')],
  sofa: COUCH,
  'sofa-bed': [L('Blue-grey wool', 'wool', '#6f7f8f'), OAT, GREY_WOOL, L('Forest velvet', 'velvet', '#35574a'), COGNAC],
  'sofa-corner': COUCH_L, 'sofa-chaise-left': COUCH_L, 'sofa-chaise-right': COUCH_L,
  armchair: [BOUCLE, OAT, GREY_WOOL, L('Rust velvet', 'velvet', '#a3522f'), COGNAC],
  'hammock-chair': [L('Natural cotton', 'linen', '#e3d8c3'), L('Grey cotton', 'linen', '#8e8f8f'), L('Rust cotton', 'linen', '#b0694c'), L('Sage cotton', 'linen', '#98a28d'), L('Navy cotton', 'linen', '#3b4a5a')],
  'lounge-chair': [COGNAC, BLACK_LEATHER, OAT, GREY_WOOL, BOUCLE],
  'office-chair': [L('Charcoal wool', 'wool', '#3b3d41'), GREY_WOOL, OAT, BLACK_LEATHER, COGNAC],
  stool: [L('Black leather', 'leather', '#3b3d41'), COGNAC, GREY_WOOL, OAK, BLACK_OAK],
  rug: RUGS, 'rug-round': [L('Sand wool', 'wool', '#c7b9a3'), RUGS[1], L('Grey wool', 'wool', '#9a9b9c'), RUGS[2], RUGS[4]],
  'bed-double': BEDDING, 'bed-single': [BEDDING[3], BEDDING[0], BEDDING[1], BEDDING[2], BEDDING[4]], 'bed-wall': [BEDDING[1], BEDDING[0], BEDDING[2], BEDDING[3], BEDDING[4]],
  'bunk-bed': [L('Light ash', 'light', '#d9bd95'), OAK, WHITE, L('Dusty blue', 'paint', '#7f97a8')],
  'coffee-table': [...WOODS.slice(0, 4), TEAK, MARBLE], 'coffee-oval': [WALNUT, TEAK, OAK, BLACK_OAK, MARBLE], 'coffee-round': [...WOODS.slice(0, 4), TEAK, MARBLE], 'dining-table': [...WOODS, MARBLE], 'dining-round': [...WOODS, MARBLE], 'dining-wall': [...WOODS, MARBLE],
  desk: [L('Light ash', 'light', '#d9bd95'), OAK, WALNUT, WHITE, BLACK_OAK, L('Green linoleum', 'linoleum', '#66705a')],
  secretary: [WALNUT, TEAK, OAK, PALE, BLACK_OAK, WHITE],
  column: COLUMN, beam: [OAK, WALNUT, PALE, REDWOOD, BLACK_OAK, L('White', 'paint', '#f0ede6')], 'column-round': COLUMN, 'column-oct': COLUMN, 'column-steel': [BLACK_METAL, L('Galvanised', 'galvanised', '#b4b9bd'), L('White', 'paint', '#f0efeb'), L('Oxide red', 'paint', '#7d3b2e')],
  'beam-log': [L('Honey pine', 'log', '#d5bb98'), L('Pale pine', 'log', '#ddd0bb'), L('Red-brown stain', 'log', '#7d553f'), L('Weathered grey', 'log', '#9b958b')],
  'terrace-steps': [L('Red-brown boards', 'stained', '#96543a'), L('Pine boards', 'stained', '#a98a66'), L('Weathered boards', 'stained', '#8e8a84')],
  'stairs-l': WOODS_TEAK, 'stairs-u': WOODS_TEAK, 'stairs-spiral': [...WOODS, BLACK_METAL],
  chair: WOODS_TEAK, 'dining-bench': WOODS.slice(0, 4), 'reading-bench': [L('Honey oak', 'oak', '#b68d5c'), ...WOODS_TEAK.slice(1)], nightstand: WOODS_TEAK, bookshelf: WOODS_TEAK, 'shoe-rack': WOODS_TEAK, 'coat-hooks': WOODS_TEAK, stairs: WOODS_TEAK,
  'tv-unit': [WALNUT, OAK, PALE, BLACK_OAK, WHITE, TEAK], sideboard: [WALNUT, OAK, PALE, BLACK_OAK, SAGE, TEAK],
  dresser: [OAK, WALNUT, PALE, WHITE, SAGE], wardrobe: ROBE, 'wardrobe-corner': ROBE, 'wardrobe-angled': ROBE, vanity: [OAK, WALNUT, BLACK_OAK, WHITE, SAGE],
  'kitchen-run': KITCHEN, 'kitchen-tall': COUNTER, island: KITCHEN, 'utility-counter': COUNTER,
  'unit-base': KITCHEN, 'unit-drawers': KITCHEN, 'unit-sink': KITCHEN, 'unit-oven': KITCHEN, 'unit-oven-only': KITCHEN, 'unit-dishwasher': KITCHEN, 'unit-fridge': KITCHEN, 'unit-corner': KITCHEN, 'unit-open': KITCHEN,
  'unit-wall': COUNTER, 'unit-wall-glass': COUNTER, 'unit-wall-open': COUNTER, 'unit-wall-corner': COUNTER, 'unit-larder': COUNTER, 'unit-tall-oven': COUNTER, 'unit-tall-fridge': COUNTER,
  'unit-worktop': [MARBLE, L('Sandstone', 'stone', '#c9bba6'), OAK, L('Concrete', 'concrete', '#b5b3ae'), WALNUT, L('Black stone', 'stone', DARK_STONE)], 'unit-hood': [STEEL, BLACK_METAL, L('White', 'paint', '#f0efeb')], 'unit-microwave': [STEEL, GLOSS_BLACK, GLOSS_WHITE],
  fridge: [STEEL, GLOSS_WHITE, GLOSS_BLACK, L('Cream enamel', 'gloss', '#eadfc3')], stove: [GLOSS_WHITE, STEEL, GLOSS_BLACK], dishwasher: [STEEL, GLOSS_WHITE, GLOSS_BLACK],
  washer: [GLOSS_WHITE, L('Graphite', 'gloss', '#5a5d61')], dryer: [GLOSS_WHITE, L('Graphite', 'gloss', '#5a5d61')],
  toilet: [L('White porcelain', 'ceramic', '#f8f8f6'), L('Matt black', 'paint', '#2a2a2b')], bathtub: [L('White enamel', 'ceramic', '#f8f8f6'), L('Matt black', 'paint', '#2a2a2b'), L('Sand', 'paint', '#cfc3b0')],
  ...Object.fromEntries(['sauna-bench', 'sauna-bench-corner', 'sauna-bench-low', 'sauna-heater', 'sauna-pillar', 'sauna-bucket', 'sauna-headrest', 'sauna-light', 'sauna-gauge', 'sauna-timer'].map((k) => [k, SAUNA_WOOD])),
  'sauna-stove': [L('Cast iron', 'iron', '#26272a'), L('Grey soapstone', 'stone', '#8b8c89')],
  shower: [BLACK_METAL, CHROME, BRASS],
  pendant: [L('Opal glass', 'opal', '#f4f1ea'), BRASS, L('Black', 'black-metal', '#2a2b2e'), L('Sage enamel', 'gloss', '#8f9c86')], 'floor-lamp': SHADE,
  radiator: [L('White', 'paint', '#f6f5f2'), L('Anthracite', 'paint', '#3c3f43'), L('Sand', 'paint', '#cdbfa9')], 'wood-stove': [L('Cast iron', 'iron', '#26272a'), L('Grey soapstone', 'stone', '#8b8c89'), L('White', 'gloss', '#efede8')],
  plant: [L('Sand clay', 'clay', '#c9b9a2'), L('Terracotta', 'clay', '#b5694a'), L('White glaze', 'ceramic', '#f3f1ec'), L('Concrete', 'concrete', '#b5b3ae'), L('Basket', 'wicker', '#b48a52')],
  'cube-shelf': [WHITE, OAK, WALNUT, PALE, BLACK_OAK], 'shelf-system': WOODS_TEAK, 'open-shelf': [OAK, WALNUT, PALE, REDWOOD, BLACK_OAK, WHITE], 'floating-shelf': WOODS_TEAK, 'picture-ledge': [L('White', 'paint', '#f3f2ee'), L('Black', 'paint', '#26272a'), OAK, WALNUT],
  'console-table': WOODS_TEAK, 'side-table': WOODS_TEAK, 'tray-table': [L('Dark green', 'paint', '#2c4438'), L('White', 'paint', '#f4f3f0'), L('Black', 'paint', '#26272a'), BRASS], trolley: [L('White', 'paint', '#f1f0ec'), L('Black', 'paint', '#26272a'), L('Sage', 'paint', '#97a38c')],
  pouf: [BOUCLE, OAT, GREY_WOOL, L('Rust velvet', 'velvet', '#a3522f'), COGNAC],
  'table-lamp': [L('Cream ceramic', 'ceramic', '#e4dccb'), L('Terracotta', 'clay', '#b5694a'), L('Sage glaze', 'ceramic', '#8f9c86'), L('Black', 'clay', '#2b2b2d'), BRASS], 'dome-lamp': PENDANTS, 'reading-lamp': [BLACK_METAL, BRASS, L('White', 'paint', '#f1f0ec')],
  'wall-lamp': [BRASS, BLACK_METAL, CHROME], 'pendant-globe': PENDANTS, 'pendant-woven': [L('Natural', 'wicker', '#b48a52'), L('Black', 'paint', '#2a2724'), L('White', 'paint', '#efece4')], 'pendant-linear': [BLACK_METAL, BRASS, L('White', 'paint', '#f1f0ec')],
  'ceiling-lamp': [BRASS, L('White', 'paint', '#f1f0ec'), BLACK_METAL, OAK], 'ceiling-spot': [L('White', 'paint', '#f1f0ec'), BLACK_METAL, BRASS], 'spot-bar': [BLACK_METAL, L('White', 'paint', '#f1f0ec'), BRASS],
  'led-strip': [L('White', 'paint', '#e9e8e4'), BLACK_METAL], 'ceiling-fan': [OAK, WALNUT, BLACK_OAK, L('White', 'paint', '#f1f0ec')],
  'wall-art': FRAME, 'gallery-wall': FRAME, 'mirror-round': RIM, 'mirror-tall': RIM, 'wall-clock': [L('White', 'paint', '#f2f0ea'), OAK, BRASS, BLACK_METAL],
  'slat-panel': WOODS_TEAK, curtains: [...LINENS, L('White sheer', 'shade', '#faf8f3'), L('Forest velvet', 'velvet', '#35574a'), L('Midnight velvet', 'velvet', '#2f3f52')],
  'curtains-sheer': [L('White', 'shade', '#faf8f3'), L('Cream', 'shade', '#efe4cd'), L('Sand', 'shade', '#cdb798'), L('Sage', 'shade', '#a3b096'), L('Blush', 'shade', '#dcb4a3'), L('Smoke', 'shade', '#85888c')],
  'curtains-cafe': [L('White linen', 'linen', '#f1ece1'), ...LINENS.slice(0, 3), L('Dusty blue linen', 'linen', '#7d95a8'), L('White sheer', 'shade', '#faf8f3')],
  'blind-roman': [LINENS[0], L('White linen', 'linen', '#f1ece1'), LINENS[1], LINENS[3], LINENS[4], L('Woven bamboo', 'wicker', '#b48a52')],
  'blind-roller': [L('White', 'linen', '#f0ede6'), L('Light-filtering white', 'shade', '#f6f3ec'), L('Sand', 'linen', '#d3c4aa'), L('Sage', 'linen', '#98a28d'), LINENS[3], L('Charcoal, blackout', 'linen', '#3d3e41')],
  'blind-venetian': [WHITE, OAK, WALNUT, BLACK_OAK, L('Aluminium', 'metal', '#c9ccce'), L('Black', 'paint', '#26272a')],
  'blind-pleated': [L('White', 'linen', '#f0ede6'), L('Light-filtering white', 'shade', '#f6f3ec'), L('Sand', 'linen', '#d3c4aa'), L('Sage', 'linen', '#98a28d'), LINENS[3], LINENS[4]],
  'blind-vertical': [L('White', 'linen', '#f0ede6'), L('Light-filtering white', 'shade', '#f6f3ec'), L('Sand', 'linen', '#d3c4aa'), LINENS[3], LINENS[4]],
  'plant-palm': POTS, 'plant-strelitzia': POTS, 'plant-olive': POTS, 'plant-small': POTS, 'floor-vase': VASES, vase: VASES, 'vase-twigs': VASES,
  'fruit-bowl': [WALNUT, OAK, L('White', 'ceramic', '#f3f1ec'), MARBLE], candles: [BRASS, BLACK_METAL, CHROME], tray: [WALNUT, OAK, BLACK_OAK, MARBLE], beads: [L('Light wood', 'light', '#d9bd95'), WALNUT, L('White', 'paint', '#eeebe4')],
  sculpture: [L('Sandstone', 'clay', '#e2dacb'), L('Terracotta', 'clay', '#b5694a'), L('Black', 'clay', '#2b2b2d'), BRASS], jars: VASES, 'cutting-boards': [OAK, WALNUT, PALE],
  cushion: [OAT, L('Rust linen', 'linen', '#b0694c'), L('Sage linen', 'linen', '#98a28d'), BOUCLE, L('Forest velvet', 'velvet', '#35574a'), COGNAC], basket: [L('Rattan', 'wicker', '#b48a52'), L('Jute', 'jute', '#cbb48c'), L('Grey', 'wool', '#8d8f92')],
  projector: PLAIN, 'projector-ceiling': PLAIN, 'projector-screen': PLAIN,
  'drying-rack': [L('Steel', 'metal', '#dcdcdc'), ...PLAIN],
  pram: [L('Navy canvas', 'linen', '#3b4a5a'), L('Grey canvas', 'linen', '#85888b'), L('Sand canvas', 'linen', '#c8b99f'), L('Olive canvas', 'linen', '#67704e')],
  'balcony-bbq': [L('Black enamel', 'gloss', '#2c2d30'), STEEL, L('Red enamel', 'gloss', '#8f2a22'), L('Green enamel', 'gloss', '#3b5243')],
  car: [L('Blue', 'gloss', '#3f6c9a'), L('White', 'gloss', '#f1f1ef'), L('Silver', 'gloss', '#a9adb1'), L('Black', 'gloss', '#202124'), L('Red', 'gloss', '#9c2a25')],
  'bike-rack-floor': RACK, 'bike-rail-wall': RACK, 'bike-stand': [], 'bike-hook-wall': [], 'bike-bracket-wall': [],
  'gear-locker': [L('Slate', 'gloss', '#5f6b7a'), GLOSS_BLACK, L('Sage', 'gloss', '#8f9c86'), GLOSS_WHITE],
  'wall-shelf': WOODS.slice(0, 4), pegboard: [L('Light ash', 'light', '#d9bd95'), OAK, WALNUT, BLACK_OAK],
};
/** Beds: the wood of the frame is chosen apart from the bedding. */
export const FRAMES: [WoodFinish, string, string][] = [['oak', 'Oak', '#c69a66'], ['walnut', 'Walnut', '#6e4a33'], ['white-oak', 'Pale oak', '#d9c3a0'], ['black', 'Black', '#2b2a29'], ['white', 'White', '#eeece7']];
export const hasFrame = (kind: string) => { const k = baseKind(kind); return k === 'bed-double' || k === 'bed-single' || k === 'bed-wall'; };

const baseKind = (kind: string) => { const like = myItem(kind)?.like; return like && DEF[like] ? like : kind; };
export const looksFor = (kind: string): Look[] => (isBike(kind) ? [] : LOOKS[baseKind(kind)] ?? []);

const byFinish: Record<WoodFinish, Surface> = { oak: 'oak', light: 'light', walnut: 'walnut', 'white-oak': 'white-oak', black: 'black-oak', white: 'paint' };
const WOODY = new Set<Surface>(['oak', 'light', 'walnut', 'white-oak', 'black-oak', 'teak', 'stained', 'log']);
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The finish an item has now; null for a colour of its own, from an older design or an interior style. */
export function currentLook(f: Furniture): Look | null {
  if (f.style && !f.color) return null; // in the colours it had on the piece it came from
  const all = looksFor(f.kind);
  // cognac was leather on sofas before finishes had a material
  if (f.color && !f.mat && same(f.color, '#7b4a3a') && /^sofa/.test(baseKind(f.kind))) return COGNAC;
  if (f.color) return all.find((l) => same(l.color, f.color!) && l.mat === f.mat) ?? null;
  if (myItem(f.kind)) return null;
  // tables and frames a style gave its wood
  if (f.finish && all[0] && WOODY.has(all[0].mat)) return all.find((l) => l.mat === byFinish[f.finish!]) ?? null;
  return all[0] ?? null;
}

const TEX: Partial<Record<Surface, string>> = {
  oak: 'veneer-oak', light: 'veneer-light', walnut: 'veneer-walnut', 'white-oak': 'veneer-white-oak', 'black-oak': 'veneer-walnut', teak: 'veneer-teak', stained: 'spruce', log: 'log', leather: 'leather', linen: 'linen', shade: 'linen', wool: 'wool', boucle: 'boucle',
  knit: 'knit', jute: 'wicker', marble: 'marble', steel: 'steel', concrete: 'concrete', wicker: 'wicker',
};
const SHINY = new Set<Surface>(['chrome', 'brass', 'steel', 'galvanised', 'metal', 'velvet', 'gloss', 'ceramic', 'glass', 'black-metal']);
/** CSS background of a sample of the finish. */
export function sampleCss(l: { mat?: Surface; color: string; top?: string }): string {
  if (l.top) return `background:linear-gradient(${l.top} 42%, ${l.color} 42%)`;
  const layers: string[] = [], blend: string[] = [];
  if (l.mat && SHINY.has(l.mat)) { layers.push('linear-gradient(135deg, rgba(255,255,255,.55), rgba(255,255,255,0) 45%, rgba(0,0,0,.22))'); blend.push('normal'); }
  const t = l.mat && TEX[l.mat];
  if (t) { layers.push(`url(${import.meta.env.BASE_URL}tex/${t}_c.webp) center / ${l.mat === 'marble' ? 160 : 96}px`); blend.push(l.mat === 'marble' ? 'normal' : l.mat && WOODY.has(l.mat) ? 'soft-light' : 'multiply'); }
  return `background:${[...layers, 'none'].join(',')};background-color:${l.color};background-blend-mode:${[...blend, 'normal'].join(',')}`;
}
