// How the furniture panel is arranged: shelves (by room and use), each split into groups. This is only about
// finding things: an item can stand on several shelves (a washer in the bathroom and with the laundry), and
// its `cat` in furniture.ts still decides its colours and where the designer uses it.
//
// A shop product stands with the built-in piece it is `like` (shops.ts), ahead of it.
// A new item needs no entry here: it shows up on the shelf of its category (HOME). List it under a group to
// place it exactly, and add SYNONYMS when people look for it under another name.

import { CATALOG, type FurnitureCat, type FurnitureDef } from './furniture';
import { isBike } from './bikes';
import { isMyItem } from './myitems';
import { baseKind, SHOP_ITEMS, shopItem } from './shops';
import { TV_STAND } from './tvstand';
import { isStairs, isStructure, isTerraceSteps } from './structure';

export interface Shelf { id: string; label: string; icon: string; groups: [label: string, kinds: string[]][] }

export const SHELVES: Shelf[] = [
  { id: 'living', label: 'Living', icon: '🛋', groups: [
    ['Sofas & armchairs', ['sofa', 'sofa-corner', 'sofa-chaise-left', 'sofa-chaise-right', 'sofa-bed', 'armchair', 'lounge-chair', 'hammock-chair', 'reading-bench']],
    ['Coffee & side tables', ['coffee-table', 'coffee-round', 'coffee-oval', 'side-table', 'tray-table', 'console-table', 'pouf']],
    ['Shelves & storage', ['tv-unit', 'sideboard', 'bookshelf', 'cube-shelf', 'shelf-system', 'open-shelf', 'floating-shelf', 'picture-ledge', 'wall-shelf', 'trolley']],
    ['TV & music', ['tv', 'tv-mount', 'soundbar', 'speaker', 'record-player']],
    ['Projector', ['projector', 'projector-ceiling', 'projector-screen']],
    ['Heating', ['wood-stove', 'radiator']],
  ] },
  { id: 'dining', label: 'Dining', icon: '🍽', groups: [
    ['Tables', ['dining-table', 'dining-round']],
    ['Chairs & benches', ['chair', 'dining-bench']],
    ['Bar stools & high chairs', ['stool']],
  ] },
  { id: 'kitchen', label: 'Kitchen', icon: '🍳', groups: [
    ['Ready-made kitchen', ['kitchen-run', 'kitchen-tall', 'island']],
    ['Bar stools & high chairs', ['stool']],
    ['Appliances', ['fridge', 'stove', 'dishwasher', 'unit-hob', 'unit-hood', 'unit-microwave']],
    ['Base cabinets', ['unit-base', 'unit-drawers', 'unit-sink', 'unit-oven', 'unit-oven-only', 'unit-dishwasher', 'unit-fridge', 'unit-corner', 'unit-open', 'unit-worktop']],
    ['Wall cabinets', ['unit-wall', 'unit-wall-glass', 'unit-wall-open', 'unit-wall-corner']],
    ['Tall cabinets', ['unit-larder', 'unit-tall-oven', 'unit-tall-fridge']],
    ['On the counter', ['jars', 'cutting-boards', 'fruit-bowl', 'kettle', 'coffee-maker', 'toaster', 'teapot', 'mug', 'carafe', 'bottle', 'jar', 'plates', 'bowl', 'loaf', 'soap', 'plant-small']],
  ] },
  { id: 'bedroom', label: 'Bedroom', icon: '🛏', groups: [
    ['Beds', ['bed-double', 'bed-single', 'bunk-bed', 'bed-wall']],
    ['Wardrobes & drawers', ['wardrobe', 'wardrobe-corner', 'wardrobe-angled', 'dresser', 'nightstand']],
    ['Desk & chair', ['desk', 'secretary', 'office-chair']],
  ] },
  { id: 'office', label: 'Office', icon: '💻', groups: [
    ['Desks', ['desk', 'secretary']],
    ['Desk chairs', ['office-chair']],
    ['Storage', ['bookshelf', 'cube-shelf', 'shelf-system', 'open-shelf', 'floating-shelf', 'wall-shelf', 'trolley']],
    ['Desk lamps', ['desk-lamp', 'table-lamp', 'dome-lamp']],
    ['On the desk', ['monitor', 'keyboard', 'laptop', 'notebook', 'mug', 'photo-frame', 'globe']],
  ] },
  { id: 'bath', label: 'Bath', icon: '🛁', groups: [
    ['Bathroom', ['toilet', 'vanity', 'shower', 'bathtub']],
    ['Sauna', ['sauna-bench-corner', 'sauna-bench', 'sauna-bench-low', 'sauna-heater', 'sauna-pillar', 'sauna-stove', 'sauna-bucket', 'sauna-headrest', 'sauna-light', 'sauna-gauge', 'sauna-timer', 'towels']],
    ['Laundry', ['washer', 'dryer']],
    ['Towels & soap', ['soap', 'storage-basket']],
  ] },
  { id: 'utility', label: 'Entry & laundry', icon: '🧺', groups: [
    ['Entry', ['coat-hooks', 'shoe-rack', 'wardrobe', 'wardrobe-corner', 'wardrobe-angled', 'pram']],
    ['Laundry', ['washer', 'dryer', 'utility-counter', 'drying-rack']],
  ] },
  { id: 'lights', label: 'Lights', icon: '💡', groups: [
    ['Pendants', ['pendant', 'pendant-globe', 'pendant-woven', 'pendant-linear']],
    ['Table lamps', ['table-lamp', 'dome-lamp', 'desk-lamp']],
    ['Floor lamps', ['floor-lamp', 'reading-lamp']],
    ['Wall lamps', ['wall-lamp', 'led-strip']],
    ['On the ceiling', ['ceiling-lamp', 'ceiling-spot', 'spot-bar', 'ceiling-fan']],
  ] },
  { id: 'decor', label: 'Decor', icon: '🪴', groups: [
    ['Pictures & clocks', ['wall-art', 'gallery-wall', 'wall-clock']],
    ['Mirrors', ['mirror-round', 'mirror-tall']],
    ['Curtains', ['curtains', 'curtains-sheer', 'curtains-cafe']],
    ['Blinds', ['blind-roman', 'blind-roller', 'blind-venetian', 'blind-pleated', 'blind-vertical']],
    ['Wall panels', ['slat-panel']],
    ['Rugs', ['rug', 'rug-round']],
    ['Plants', ['plant', 'plant-palm', 'plant-strelitzia', 'plant-olive', 'plant-small', 'plant-trailing', 'cactus']],
    ['Vases & bowls', ['vase', 'vase-twigs', 'floor-vase', 'bowl', 'fruit-bowl']],
    ['For shelves & tables', ['book-stack', 'book-row', 'magazines', 'photo-frame', 'candle', 'candles', 'tray', 'table-clock', 'globe', 'teddy', 'beads', 'sculpture', 'jars', 'cutting-boards']],
    ['Baskets, boxes & cushions', ['storage-basket', 'storage-box', 'basket', 'cushion', 'pouf']],
  ] },
  { id: 'bikes', label: 'Bikes', icon: '🚲', groups: [
    ['Bikes', []],
    ['Racks & hooks', ['bike-rack-floor', 'bike-stand', 'bike-hook-wall', 'bike-rail-wall', 'bike-bracket-wall', 'bike-hoist', 'bike-shelter']],
    ['Tools & gear', ['repair-stand', 'pegboard', 'helmet-rail', 'wall-shelf', 'charging-station', 'floor-pump', 'gear-locker']],
  ] },
  { id: 'outdoor', label: 'Outdoor', icon: '🌳', groups: [
    ['Balcony & terrace', ['s-jysk-varming-lounge-chair-natural', 'balcony-bbq', 'hammock-chair']],
    ['Driveway', ['car', 'bike-shelter']],
  ] },
  { id: 'structure', label: 'Stairs, columns & beams', icon: '🏛', groups: [['Stairs', []], ['Columns', []], ['Beams', ['beam', 'beam-log']], ['Floor in a part of a room', ['floor-area']]] },
  { id: 'shops', label: 'From shops', icon: '🛒', groups: [] },
  { id: 'mine', label: 'My items', icon: '🏷', groups: [] },
];

/** Where items of a category go when no group lists them. */
const HOME: Record<FurnitureCat, [shelf: string, group: string]> = {
  Living: ['living', 'More'], Lighting: ['lights', 'More'], Decor: ['decor', 'More'], Dining: ['dining', 'Tables'], Kitchen: ['kitchen', 'Appliances'], 'Kitchen units': ['kitchen', 'Base cabinets'],
  Bedroom: ['bedroom', 'More'], Bath: ['bath', 'Bathroom'], 'Entry & utility': ['utility', 'More'], Bikes: ['bikes', 'Bikes'],
  'Bike storage & gear': ['bikes', 'Tools & gear'], Outdoor: ['outdoor', 'Balcony & terrace'], Structure: ['structure', 'Columns'],
  Other: ['outdoor', 'More'], 'My items': ['mine', ''], 'From shops': ['shops', ''],
};

/** Other words people look for an item with, next to its English and Danish name. */
const SYNONYMS: Record<string, string> = {
  [TV_STAND]: 'floor standing mount tripod easel wooden legs gulvstativ gulvstander træben stativ golvstativ soporte pie trípode patas madera põrandastatiiv puitjalad',
  's-jysk-varming-lounge-chair-natural': 'egg chair garden terrace outdoor rope wicker basket cocoon havestol ægstol terrasse sillón huevo jardín terraza puhketool aiatool munatool',
  tv: 'television screen telly', 'tv-mount': 'television screen telly column pillar pole mounted hanging bracket vægbeslag ophæng fjernsyn pilar columna televisor post teler', soundbar: 'speaker audio music', speaker: 'audio music hifi stereo', 'record-player': 'turntable vinyl music hifi grammofon', monitor: 'computer screen display pc', keyboard: 'computer pc mouse', laptop: 'computer notebook macbook pc', notebook: 'diary journal pad',
  'desk-lamp': 'light table arkitektlampe', 'photo-frame': 'picture portrait billede', 'storage-basket': 'shelf wicker', 'storage-box': 'shelf archive kasse', magazines: 'journals papers blade', 'table-clock': 'alarm vækkeur', globe: 'world earth jordklode', teddy: 'toy kids bear legetøj',
  cactus: 'plant succulent', 'plant-trailing': 'pothos ivy hanging', towels: 'bath linen', candle: 'candlestick light lysestage', mug: 'cup coffee tea kop', bowl: 'dish', kettle: 'boiler tea', 'coffee-maker': 'coffee machine', toaster: 'bread', teapot: 'tea', carafe: 'water jug decanter glasses drinks kande', bottle: 'wine vin', plates: 'dishes crockery service', jar: 'glass container pantry', loaf: 'food', soap: 'dispenser hand lotion',
  'reading-bench': 'nook window seat daybed platform podium storage drawer oak low sofa læsekrog læsehjørne siddeplads bænk rincón de lectura banco esquina lugemisnurk nurgapink hoiukast pink',
  stool: 'high chair barstool counter stool breakfast bar kitchen island seat højstol taburete alto barra silla alta baaritool baaripukk',
  sofa: 'couch settee', 'sofa-bed': 'couch futon', 'sofa-corner': 'couch settee l-shaped l sofa sectional', 'sofa-chaise-left': 'couch l-shaped l sofa sectional chaise longue lounge', 'sofa-chaise-right': 'couch l-shaped l sofa sectional chaise longue lounge', armchair: 'lounge easy chair', 'hammock-chair': 'hammoc hanging swing chair brazilian hængestol hængekøje hamaca silla colgante võrkkiik rippkiik beam', 'coffee-round': 'coffee table side table', 'coffee-table': 'side table',
  'floor-area': 'tiles wood carpet flooring stove hearth part room fliser gulv suelo',
  'terrace-steps': 'deck stairs porch garden outdoor wide steps trin terrasse escalones terraza', beam: 'rafter joist timber post ceiling bjælke loft viga', 'beam-log': 'round rafter joist timber cabin ceiling bjælke loft viga palk', rug: 'carpet', 'rug-round': 'carpet', 'tv-unit': 'television media bench cabinet', sideboard: 'cabinet cupboard buffet', bookshelf: 'bookcase shelves shelving',
  'wall-shelf': 'shelves', 'wood-stove': 'fireplace fire', radiator: 'heater heating', 'projector-screen': 'tv television', 'floor-lamp': 'light', pendant: 'light ceiling',
  'dining-round': 'table', 'kitchen-tall': 'cupboard', fridge: 'refrigerator freezer', stove: 'oven hob range', 'unit-hob': 'cooktop stove cooker kogeplade inducción placa vitrocerámica pliidiplaat', 'unit-hood': 'extractor fan', 'unit-oven-only': 'built-in oven only without hob black indbygningsovn horno ahi',
  'unit-larder': 'pantry cupboard', 'unit-base': 'cupboard', 'unit-wall': 'cupboard', 'unit-worktop': 'countertop', 'unit-tall-fridge': 'refrigerator', 'unit-fridge': 'refrigerator mini fridge undercounter',
  'bunk-bed': 'kids', nightstand: 'bedside table', wardrobe: 'closet cupboard', 'wardrobe-corner': 'closet cupboard hjørneskab garderobeskab l-shaped walk-in', 'wardrobe-angled': 'closet cupboard hjørnegarderobe garderobeskab diagonal', dresser: 'chest of drawers', desk: 'writing table work', secretary: 'sekretär sekretar sekretær bureau writing table cabinet slant front fold-down chatol kirjutuslaud kirjutuskapp escritorio secreter', 'office-chair': 'office chair',
  toilet: 'wc', vanity: 'sink basin washbasin', bathtub: 'bath tub', washer: 'washing machine laundry', dryer: 'tumble laundry', 'drying-rack': 'clothes airer laundry',
  'sauna-bench': 'seat tier steam aspen', 'sauna-bench-corner': 'seat tier steam l-shaped aspen', 'sauna-bench-low': 'stool step seat', 'sauna-heater': 'oven stove stones electric kiuas saunaovn', 'sauna-pillar': 'oven stove stones electric tower kiuas saunaovn', 'sauna-stove': 'oven heater stones fire kiuas saunaovn',
  'sauna-bucket': 'pail water løyly', 'sauna-headrest': 'pillow neck', 'sauna-light': 'light wall lamp', 'sauna-gauge': 'hygrometer temperature humidity', 'sauna-timer': 'hourglass clock',
  'coat-hooks': 'coat rack hanger',
  'cube-shelf': 'bookcase kallax shelving room divider rumdeler', 'shelf-system': 'bookcase string ladder shelving wall unit reolsystem', 'open-shelf': 'open bookcase shelving transparent no back room divider between post column rumdeler estantería abierta', 'floating-shelf': 'wall shelf væghylde lack', 'picture-ledge': 'photo shelf', 'console-table': 'hallway table entry sidebord',
  'coffee-oval': 'fluted drum ellipse sofabord', 'lounge-chair': 'armchair easy chair leather lænestol hvilestol',
  'side-table': 'drum round table bedside sofabord', 'tray-table': 'round side table sofabord', trolley: 'cart bar', pouf: 'ottoman footstool stool skammel',
  'table-lamp': 'light bedside desk sengelampe', 'dome-lamp': 'light mushroom desk svampelampe', 'reading-lamp': 'light floor lamp gulvlampe', 'wall-lamp': 'light sconce', 'pendant-globe': 'light ceiling lamp ball glass loftlampe', 'pendant-woven': 'light ceiling lamp rattan bamboo wicker loftlampe', 'pendant-linear': 'light ceiling lamp bar dining led loftlampe',
  'ceiling-lamp': 'light flush plafond', 'ceiling-spot': 'light spotlight downlight', 'spot-bar': 'light spotlight track rail', 'led-strip': 'light cove', 'ceiling-fan': 'light ventilator',
  'wall-art': 'picture print poster painting frame plakat ramme', 'gallery-wall': 'pictures prints posters paintings frames plakater', 'mirror-round': 'mirror', 'mirror-tall': 'mirror full length arch', 'wall-clock': 'clock ur', 'slat-panel': 'acoustic panel slats lamella akustikpanel trælameller',
  curtains: 'drapes window cortinas kardinad gardin mørklægning blackout', 'curtains-sheer': 'drapes net voile window cortinas visillos kardinad gardin', 'curtains-cafe': 'drapes short half kitchen window cortinas kardinad gardin',
  'blind-roman': 'blinds shade window estor persiana rulood gardin', 'blind-roller': 'blinds shade window blackout estor persiana rulood gardin mørklægning', 'blind-venetian': 'blinds slats shutters window persiana ribakardin gardin træpersienne', 'blind-pleated': 'blinds shade honeycomb cellular duette window plisse estor rulood gardin', 'blind-vertical': 'blinds slats window persiana lamellid gardin', 'plant-palm': 'plant kentia areca', 'plant-strelitzia': 'plant banana', 'plant-olive': 'plant tree', 'plant-small': 'plant herb potteplante', 'floor-vase': 'pampas dried', 'vase-twigs': 'branches flowers', vase: 'flowers', 'book-stack': 'coffee table books', 'book-row': 'books',
  'fruit-bowl': 'bowl', candles: 'candle holder', tray: 'decor', beads: 'decor garland', sculpture: 'art figure ornament figur', jars: 'kitchen utensils containers', 'cutting-boards': 'chopping board kitchen skærebræt', cushion: 'pillow throw pillow', basket: 'storage laundry vasketøjskurv', pram: 'stroller baby', 'balcony-bbq': 'grill barbecue',
};

/** The shelves with the items that stand on them now (the catalogue grows with my items); empty groups are left out. */
export function stocked(): { shelf: Shelf; groups: { label: string; items: FurnitureDef[] }[] }[] {
  const listed = new Set(SHELVES.flatMap((s) => s.groups.flatMap(([, kinds]) => kinds)));
  const byKind = new Map(CATALOG.map((d) => [d.kind, d]));
  const at = new Map(SHELVES.map((s) => [s.id, s.groups.map(([label, kinds]) => ({ label, items: kinds.flatMap((k) => byKind.get(k) ?? []) }))]));
  const put = (shelf: string, group: string, d: FurnitureDef) => {
    const groups = at.get(shelf)!;
    let g = groups.find((x) => x.label === group);
    if (!g) groups.push(g = { label: group, items: [] });
    g.items.push(d);
  };
  for (const d of CATALOG) {
    if (listed.has(d.kind)) continue;
    if (isStructure(d.kind)) put('structure', isStairs(d.kind) || isTerraceSteps(d.kind) ? 'Stairs' : 'Columns', d);
    else if (isMyItem(d.kind)) {
      put('mine', '', d);
      if (d.cat !== 'My items' && HOME[d.cat]) put(HOME[d.cat][0], 'My items', d);
    } else if (!shopItem(d.kind)) put(...(HOME[d.cat] ?? HOME.Other), d);
  }
  // real products stand first in every group that has the piece they are like (a shop's desk with the desks),
  // and on the shelf of their shop
  const shopFirst = (g: { items: FurnitureDef[] }, d: FurnitureDef) => {
    const n = g.items.findIndex((x) => !shopItem(x.kind));
    g.items.splice(n < 0 ? g.items.length : n, 0, d);
  };
  for (const d of SHOP_ITEMS) {
    for (const groups of at.values()) for (const g of groups) if (g.items.some((x) => x.kind === d.like)) shopFirst(g, d);
  }
  for (const d of SHOP_ITEMS) put('shops', d.shop, d);
  return SHELVES.map((shelf) => ({ shelf, groups: at.get(shelf.id)!.filter((g) => g.items.length) }));
}

/** Lower case without accents, so "laenestol" and "koleskab" find Lænestol and Køleskab. */
export const fold = (s: string) => s.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** The words an item is found by. The `names` match in part; the shelf and group only as whole words, or "bed" would bring up the whole bedroom. */
export const searchText = (d: { kind: string; label: string; da: string }, more = '') =>
  fold(`${d.label} ${d.da} ${more} ${SYNONYMS[d.kind] ?? ''} ${SYNONYMS[baseKind(d.kind)] ?? ''}`);
export const placeWords = (shelf: Shelf, group: string) => fold(`${shelf.label} ${group}`).split(/[^a-z0-9]+/).filter(Boolean).join(' ');
export function matches(query: string, names: string, place: string): boolean {
  const where = place.split(' ');
  return fold(query).split(/\s+/).filter(Boolean).every((w) => names.includes(w) || where.includes(w));
}

// ---------------------------------------------------------------- recently used

const LS_RECENT = 'fp.recentItems', KEEP = 8;
export interface Recent { kind: string; bikeId?: string }
export function recentItems(): Recent[] {
  try {
    const l = JSON.parse(localStorage.getItem(LS_RECENT) ?? '[]') as Recent[];
    return Array.isArray(l) ? l.filter((r) => r && typeof r.kind === 'string') : [];
  } catch { return []; }
}
/** Remember a placed item, newest first. */
export function noteUsed(kind: string, bikeId?: string) {
  const id = isBike(kind) ? bikeId : undefined;
  const l = [{ kind, bikeId: id }, ...recentItems().filter((r) => r.kind !== kind || r.bikeId !== id)].slice(0, KEEP);
  try { localStorage.setItem(LS_RECENT, JSON.stringify(l)); } catch { /* storage full: it is only a shortcut */ }
}
