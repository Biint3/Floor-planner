// The shopping list: what is in a plan and still has to be bought, with a price for each and a total.
//
// The pieces of every floor are put together by what you would buy: a shop's product in the size it is sold in, one of
// My items, or a kind of furniture at about that size. What you already have belongs to the home, not to one design of
// it, so it is kept in every variant of the case (shopping-ui.ts writes it to all of them) and read from all of them.
// A shop's product has the shop's own price in the chosen country; the rest has a rough range (prices.ts), or the
// price you fill in yourself.

import { caseDepth } from './secretary';
import { isBike } from './bikes';
import { chairsWith, DEF } from './furniture';
import { currentLook } from './looks';
import { allFloors, pointInPoly, type Furniture, type Project } from './model';
import { isMyItem, myItem } from './myitems';
import { roughPrice } from './prices';
import { shopItem, soldSize, type Country, type Offer } from './shops';
import { isAddress } from './flat';
import { isStructure } from './structure';
import { isUnit } from './units';

export const COUNTRIES: { id: Country; name: string }[] = [{ id: 'dk', name: 'Denmark' }, { id: 'es', name: 'Spain' }, { id: 'ee', name: 'Estonia' }];
export const countryName = (c: Country) => COUNTRIES.find((x) => x.id === c)!.name;

export interface ShoppingState {
  country?: Country;
  /** By line: how many of them you have. 0 for a part of the home that you do want to buy. */
  have?: Record<string, number>;
  /** By country and line (`dk:sofa@220x90`): your own price for one, null to go back to the estimate. */
  prices?: Record<string, number | null>;
}

export interface Line {
  key: string;
  kind: string;
  label: string;
  /** The first of the pieces, for its picture. */
  piece: Furniture;
  sizes: string[];
  finishes: string[];
  rooms: string[];
  qty: number;
  have: number;
  need: number;
  /** Part of the home as it is (a bathroom, a kitchen, anything marked Fixed): not bought unless you say so. */
  home: boolean;
  /** What `need` costs; null when nobody knows. */
  cost: { low: number; high: number } | null;
  /** What one costs. */
  each: { low: number; high: number } | null;
  /** Where the price is from: your own, the shop's, or a rough range. */
  from: 'own' | 'shop' | 'rough' | null;
  /** How many pieces come in one box, when it is more than one. */
  pack?: number;
  shop?: string;
  /** The product's page, or a search for something like it. */
  url: string;
  /** The page is of the chosen country (or a shop's page you gave yourself). */
  sold: boolean;
  offer?: Offer;
}

/** What a home usually comes with. */
const HOME = new Set(['toilet', 'vanity', 'shower', 'bathtub', 'radiator', 'wood-stove', 'sauna-heater', 'sauna-pillar', 'sauna-stove', 'kitchen-run', 'kitchen-tall', 'island', 'fridge', 'stove', 'dishwasher', 'utility-counter']);
const partOfHome = (f: Furniture) => !!f.fixed || HOME.has(f.kind) || isUnit(f.kind);
/** Never on the list: bikes and cars are not furniture, and columns and stairs are the building;
 *  what a table was only shown with (`style`, see unpack.ts) nobody asked for. */
const toBuy = (f: Furniture) => !isBike(f.kind) && f.kind !== 'car' && !isStructure(f.kind) && !f.style && !!DEF[f.kind];

const cm = (m: number) => Math.round(m * 100);
/** Pieces with the same key are the same purchase. The size is to 10 cm, so that a nudge keeps what you ticked. */
export function lineKey(f: Furniture): string {
  const shop = shopItem(f.kind);
  const size = shop ? (shop.sizes && soldSize(shop, f.w, f.d) ? `@${cm(f.w)}x${cm(f.d)}` : '') : isMyItem(f.kind) ? '' : `@${Math.round(f.w * 10) * 10}x${Math.round(f.d * 10) * 10}`;
  return `${partOfHome(f) ? 'home:' : ''}${f.kind}${size}`;
}

/** What is kept in the variants of a case, as one; the open design has the last word. */
export function shoppingState(open: Project, variants: Project[] = []): ShoppingState {
  const all = [...variants.filter((v) => v.id !== open.id), open].map((p) => p.shopping ?? {});
  return { country: all.reduce<Country | undefined>((c, s) => s.country ?? c, undefined), have: Object.assign({}, ...all.map((s) => s.have)), prices: Object.assign({}, ...all.map((s) => s.prices)) };
}

/** The country a case's prices are for: the chosen one, Denmark for a Danish address, else what was chosen last. */
export const countryOf = (p: Project, st: ShoppingState, last?: string | null): Country => st.country ?? (isAddress(p.name) ? 'dk' : COUNTRIES.find((c) => c.id === last)?.id ?? 'dk');

const IKEA: Record<Country, string> = { dk: 'dk/da', es: 'es/en', ee: 'ee/en' };
/** A search for pieces like it, in a shop that is in all three countries. */
const searchUrl = (kind: string, c: Country) => `https://www.ikea.com/${IKEA[c]}/search/?q=${encodeURIComponent((c === 'dk' ? DEF[kind].da : DEF[kind].label).replace(/,.*/, '').toLowerCase())}`;

const add = <T>(list: T[], x: T | undefined) => { if (x !== undefined && !list.includes(x)) list.push(x); };

export function shoppingList(p: Project, st: ShoppingState, country: Country) {
  const lines = new Map<string, Line>();
  const costs = new Map<string, ({ low: number; high: number } | null)[]>();
  const put = (f: Furniture, room: string | undefined, n = 1) => {
    const key = lineKey(f), shop = shopItem(f.kind), mine = myItem(f.kind), def = DEF[f.kind];
    let l = lines.get(key);
    if (!l) {
      const sold = shop && soldSize(shop, f.w, f.d);
      const offer = shop ? (sold ?? shop).buy?.[country] : mine?.buy?.[country];
      l = {
        key, kind: f.kind, label: def.label, piece: f, sizes: [], finishes: [], rooms: [], qty: 0, have: 0, need: 0, home: partOfHome(f), cost: null, each: null, from: null, offer,
        shop: offer?.shop ?? shop?.shop ?? (mine ? mine.source : undefined),
        url: offer?.url ?? sold?.url ?? shop?.url ?? mine?.url ?? searchUrl(mine?.like && DEF[mine.like] ? mine.like : f.kind, country),
        sold: !!offer || !!mine?.url,
        ...(shop?.pack && shop.pack > 1 ? { pack: shop.pack } : {}),
      };
      lines.set(key, l);
      costs.set(key, []);
    }
    l.qty += n;
    add(l.rooms, room);
    // an extendable table is one product in every position it stands in
    const s = shop?.positions ? shop : f.kind === 'secretary' ? { w: f.w, d: caseDepth(f) } : f;
    add(l.sizes, `${cm(s.w)} × ${cm(s.d)} cm`);
    add(l.finishes, shop ? shop.finish : currentLook(f)?.name);
    const like = shop?.like ?? (mine?.like && DEF[mine.like] ? mine.like : f.kind);
    for (let i = 0; i < n; i++) costs.get(key)!.push(DEF[like] ? roughPrice(like, s, DEF[like], country) : null);
  };
  for (const f of allFloors(p)) for (const fu of f.furniture) {
    if (!toBuy(fu)) continue;
    const room = f.rooms.find((r) => r.poly.length > 2 && pointInPoly(fu, r.poly))?.name;
    put(fu, room);
    // a table and a desk are drawn with their chairs, and those are bought apart
    const c = fu.loose ? null : chairsWith(fu.kind, fu.w);
    if (c) put({ id: `${fu.id}-chairs`, kind: c.kind, x: fu.x, y: fu.y, rot: 0, w: DEF[c.kind].w, d: DEF[c.kind].d }, room, c.n);
  }
  for (const l of lines.values()) {
    l.have = Math.min(l.qty, Math.max(0, st.have?.[l.key] ?? (l.home ? l.qty : 0)));
    l.need = l.qty - l.have;
    const own = st.prices?.[`${country}:${l.key}`];
    if (own != null) { l.from = 'own'; l.each = { low: own, high: own }; l.cost = { low: own * l.need, high: own * l.need }; }
    else if (l.offer) {
      const n = Math.ceil(l.need / (l.pack ?? 1)) * l.offer.price;
      l.from = 'shop'; l.each = { low: l.offer.price, high: l.offer.price }; l.cost = { low: n, high: n };
    } else {
      // the dearest are the ones you still need: better a little high than too low
      const all = costs.get(l.key)!.filter((x) => x !== null).sort((a, b) => b.high - a.high);
      if (all.length) {
        const need = all.slice(0, l.need);
        l.from = 'rough'; l.each = { low: Math.min(...all.map((x) => x.low)), high: all[0].high };
        l.cost = { low: need.reduce((s, x) => s + x.low, 0), high: need.reduce((s, x) => s + x.high, 0) };
      }
    }
  }
  const all = [...lines.values()], need = all.filter((l) => l.need > 0);
  const sum = (ls: Line[], k: 'low' | 'high') => ls.reduce((s, l) => s + (l.cost?.[k] ?? 0), 0);
  const known = need.filter((l) => l.from === 'shop' || l.from === 'own');
  const dear = (a: Line, b: Line) => (b.cost?.high ?? 0) - (a.cost?.high ?? 0) || a.label.localeCompare(b.label);
  return {
    country,
    /** Real products first, as they are ready to order; then what is still to be chosen. */
    buy: need.sort((a, b) => Number(!!b.shop) - Number(!!a.shop) || dear(a, b)),
    have: all.filter((l) => l.have > 0 && !l.home),
    home: all.filter((l) => l.have > 0 && l.home),
    pieces: need.reduce((s, l) => s + l.need, 0),
    low: sum(need, 'low'), high: sum(need, 'high'),
    /** The part of the total that is a real price. */
    known: sum(known, 'low'),
    rough: need.some((l) => l.from === 'rough'),
    unpriced: need.filter((l) => !l.cost),
  };
}
export type ShoppingList = ReturnType<typeof shoppingList>;

/** An amount in the country's money. */
export const money = (n: number, c: Country) => `${n.toLocaleString('da-DK', { maximumFractionDigits: 2, minimumFractionDigits: n % 1 ? 2 : 0 })} ${c === 'dk' ? 'kr' : '€'}`;
export function range(r: { low: number; high: number }, c: Country): string {
  return r.low === r.high ? money(r.low, c) : `${money(r.low, c).replace(/\s\S+$/, '')}–${money(r.high, c)}`;
}

/** The total; with estimates in it, no more exact than they are. */
export function totalText(l: ShoppingList): string {
  const step = l.rough ? (l.country === 'dk' ? 100 : 10) : 0, to = (v: number) => (step ? Math.round(v / step) * step : v);
  return `${l.rough ? 'about ' : ''}${range({ low: to(l.low), high: to(l.high) }, l.country)}`;
}

/** The list as plain text, to send or to have on the phone in the shop. */
export function listText(title: string, l: ShoppingList): string {
  const c = l.country;
  const row = (x: Line) => `- ${x.need} × ${x.shop && !x.label.startsWith(x.shop) ? `${x.shop} ` : ''}${x.label}, ${x.sizes.join(' / ')}${x.finishes.length ? `, ${x.finishes.join(' / ')}` : ''}: ${x.cost ? `${x.from === 'rough' ? 'about ' : ''}${range(x.cost, c)}` : 'no price yet'}${x.shop && x.url ? `\n  ${x.url}` : ''}`;
  return [`Shopping list: ${title}`, `Prices for ${countryName(c)}, without delivery`, '', ...l.buy.map(row), '',
    `Total: ${totalText(l)}${l.unpriced.length ? ` (${l.unpriced.length} without a price)` : ''}`].join('\n');
}
