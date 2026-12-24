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
import { isStairs, isStructure } from './structure';

export interface Shelf { id: string; label: string; icon: string; groups: [label: string, kinds: string[]][] }

export const SHELVES: Shelf[] = [
  { id: 'living', label: 'Living', icon: '🛋', groups: [
    ['Sofas & armchairs', ['sofa', 'sofa-corner', 'sofa-chaise-left', 'sofa-chaise-right', 'sofa-bed', 'armchair']],
    ['Coffee tables', ['coffee-table', 'coffee-round']],
    ['Shelves & storage', ['tv-unit', 'sideboard', 'bookshelf', 'wall-shelf']],
    ['Projector', ['projector', 'projector-ceiling', 'projector-screen']],
    ['Heating', ['wood-stove', 'radiator']],
  ] },
  { id: 'dining', label: 'Dining', icon: '🍽', groups: [
    ['Tables', ['dining-table', 'dining-round']],
    ['Chairs & benches', ['chair', 'dining-bench', 'stool']],
  ] },
  { id: 'kitchen', label: 'Kitchen', icon: '🍳', groups: [
    ['Ready-made kitchen', ['kitchen-run', 'kitchen-tall', 'island', 'stool']],
    ['Appliances', ['fridge', 'stove', 'dishwasher', 'unit-hob', 'unit-hood', 'unit-microwave']],
    ['Base cabinets', ['unit-base', 'unit-drawers', 'unit-sink', 'unit-oven', 'unit-dishwasher', 'unit-fridge', 'unit-corner', 'unit-open', 'unit-worktop']],
    ['Wall cabinets', ['unit-wall', 'unit-wall-glass', 'unit-wall-open', 'unit-wall-corner']],
    ['Tall cabinets', ['unit-larder', 'unit-tall-oven', 'unit-tall-fridge']],
  ] },
  { id: 'bedroom', label: 'Bedroom', icon: '🛏', groups: [
    ['Beds', ['bed-double', 'bed-single', 'bunk-bed', 'bed-wall']],
    ['Wardrobes & drawers', ['wardrobe', 'wardrobe-corner', 'wardrobe-angled', 'dresser', 'nightstand']],
    ['Desk & chair', ['desk', 'office-chair']],
  ] },
  { id: 'office', label: 'Office', icon: '💻', groups: [
    ['Desks', ['desk']],
    ['Desk chairs', ['office-chair']],
    ['Storage', ['bookshelf', 'wall-shelf']],
  ] },
  { id: 'bath', label: 'Bath', icon: '🛁', groups: [
    ['Bathroom', ['toilet', 'vanity', 'shower', 'bathtub']],
    ['Laundry', ['washer', 'dryer']],
  ] },
  { id: 'utility', label: 'Entry & laundry', icon: '🧺', groups: [
    ['Entry', ['coat-hooks', 'shoe-rack', 'wardrobe', 'wardrobe-corner', 'wardrobe-angled', 'pram']],
    ['Laundry', ['washer', 'dryer', 'utility-counter', 'drying-rack']],
  ] },
  { id: 'decor', label: 'Lamps & decor', icon: '💡', groups: [
    ['Lamps', ['floor-lamp', 'pendant']],
    ['Rugs', ['rug', 'rug-round']],
    ['Plants', ['plant']],
  ] },
  { id: 'bikes', label: 'Bikes', icon: '🚲', groups: [
    ['Bikes', []],
    ['Racks & hooks', ['bike-rack-floor', 'bike-stand', 'bike-hook-wall', 'bike-rail-wall', 'bike-bracket-wall', 'bike-hoist', 'bike-shelter']],
    ['Tools & gear', ['repair-stand', 'pegboard', 'helmet-rail', 'wall-shelf', 'charging-station', 'floor-pump', 'gear-locker']],
  ] },
  { id: 'outdoor', label: 'Outdoor', icon: '🌳', groups: [
    ['Balcony & terrace', ['balcony-bbq']],
    ['Driveway', ['car', 'bike-shelter']],
  ] },
  { id: 'structure', label: 'Stairs & columns', icon: '🏛', groups: [['Stairs', []], ['Columns', []]] },
  { id: 'shops', label: 'From shops', icon: '🛒', groups: [] },
  { id: 'mine', label: 'My items', icon: '★', groups: [] },
];

/** Where items of a category go when no group lists them. */
const HOME: Record<FurnitureCat, [shelf: string, group: string]> = {
  Living: ['living', 'More'], Dining: ['dining', 'Tables'], Kitchen: ['kitchen', 'Appliances'], 'Kitchen units': ['kitchen', 'Base cabinets'],
  Bedroom: ['bedroom', 'More'], Bath: ['bath', 'Bathroom'], 'Entry & utility': ['utility', 'More'], Bikes: ['bikes', 'Bikes'],
  'Bike storage & gear': ['bikes', 'Tools & gear'], Outdoor: ['outdoor', 'Balcony & terrace'], Structure: ['structure', 'Columns'],
  Other: ['outdoor', 'More'], 'My items': ['mine', ''], 'From shops': ['shops', ''],
};

/** Other words people look for an item with, next to its English and Danish name. */
const SYNONYMS: Record<string, string> = {
  sofa: 'couch settee', 'sofa-bed': 'couch futon', 'sofa-corner': 'couch settee l-shaped l sofa sectional', 'sofa-chaise-left': 'couch l-shaped l sofa sectional chaise longue lounge', 'sofa-chaise-right': 'couch l-shaped l sofa sectional chaise longue lounge', armchair: 'lounge easy chair', 'coffee-round': 'coffee table side table', 'coffee-table': 'side table',
  rug: 'carpet', 'rug-round': 'carpet', 'tv-unit': 'television media bench cabinet', sideboard: 'cabinet cupboard buffet', bookshelf: 'bookcase shelves shelving',
  'wall-shelf': 'shelves', 'wood-stove': 'fireplace fire', radiator: 'heater heating', 'projector-screen': 'tv television', 'floor-lamp': 'light', pendant: 'light ceiling',
  'dining-round': 'table', 'kitchen-tall': 'cupboard', fridge: 'refrigerator freezer', stove: 'oven hob range', 'unit-hob': 'cooktop stove', 'unit-hood': 'extractor fan',
  'unit-larder': 'pantry cupboard', 'unit-base': 'cupboard', 'unit-wall': 'cupboard', 'unit-worktop': 'countertop', 'unit-tall-fridge': 'refrigerator', 'unit-fridge': 'refrigerator mini fridge undercounter',
  'bunk-bed': 'kids', nightstand: 'bedside table', wardrobe: 'closet cupboard', 'wardrobe-corner': 'closet cupboard hjørneskab garderobeskab l-shaped walk-in', 'wardrobe-angled': 'closet cupboard hjørnegarderobe garderobeskab diagonal', dresser: 'chest of drawers', desk: 'writing table work', 'office-chair': 'office chair',
  toilet: 'wc', vanity: 'sink basin washbasin', bathtub: 'bath tub', washer: 'washing machine laundry', dryer: 'tumble laundry', 'drying-rack': 'clothes airer laundry',
  'coat-hooks': 'coat rack hanger', pram: 'stroller baby', 'balcony-bbq': 'grill barbecue',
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
    if (isStructure(d.kind)) put('structure', isStairs(d.kind) ? 'Stairs' : 'Columns', d);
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
  fold(`${d.label} ${d.da} ${more} ${SYNONYMS[baseKind(d.kind)] ?? ''}`);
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
