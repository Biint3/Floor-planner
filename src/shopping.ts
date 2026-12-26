// The shopping list: what is in a plan and still has to be bought, with a price for each and a total.
//
// The pieces of every floor are put together by what you would buy: a shop's product in the size it is sold in, one of
// My items, or a kind of furniture at about that size. What you already have belongs to the home, not to one design of
// it, so it is kept in every variant of the case (shopping-ui.ts writes it to all of them) and read from all of them.
// A shop's product has the shop's own price in the chosen country; the rest has a rough range (prices.ts), or the
// price you fill in yourself.
//
// The list is shown by room, each with its own subtotal. A line is then split over the rooms its pieces stand in.

import { caseDepth } from './secretary';
import { isBike } from './bikes';
import { chairsWith, DEF } from './furniture';
import { currentLook } from './looks';
import { pointInPoly, type Furniture, type Project } from './model';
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
  /** By line and room (`chair@50x50|Kitchen`): in which rooms those are. `have` says how many there are in all: in a
   *  variant with other rooms they count just the same. */
  haveIn?: Record<string, number>;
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

/** The part of a line that stands in one room: its numbers, sizes and cost are of that room only. */
export interface RoomLine extends Line { room: string }

export interface RoomGroup {
  /** The room's name, told apart from others of the same name; NO_ROOM for what stands in none. */
  name: string;
  floor: string;
  /** What is still to be bought for it. */
  buy: RoomLine[];
  pieces: number;
  low: number;
  high: number;
  rough: boolean;
}
export const NO_ROOM = 'Not in a room';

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
  return { country: all.reduce<Country | undefined>((c, s) => s.country ?? c, undefined), have: Object.assign({}, ...all.map((s) => s.have)), haveIn: Object.assign({}, ...all.map((s) => s.haveIn)), prices: Object.assign({}, ...all.map((s) => s.prices)) };
}

/** The country a case's prices are for: the chosen one, Denmark for a Danish address, else what was chosen last. */
export const countryOf = (p: Project, st: ShoppingState, last?: string | null): Country => st.country ?? (isAddress(p.name) ? 'dk' : COUNTRIES.find((c) => c.id === last)?.id ?? 'dk');

const IKEA: Record<Country, string> = { dk: 'dk/da', es: 'es/en', ee: 'ee/en' };
/** A search for pieces like it, in a shop that is in all three countries. */
const searchUrl = (kind: string, c: Country) => `https://www.ikea.com/${IKEA[c]}/search/?q=${encodeURIComponent((c === 'dk' ? DEF[kind].da : DEF[kind].label).replace(/,.*/, '').toLowerCase())}`;

const add = <T>(list: T[], x: T | undefined) => { if (x !== undefined && !list.includes(x)) list.push(x); };

/** The rooms of a plan by id, each with a name of its own: "Bedroom" and "Bedroom 2", or "Hall (1st floor)". */
function roomNames(p: Project): Map<string, string> {
  const out = new Map<string, string>(), used = new Set([NO_ROOM]);
  const all = p.floors.flatMap((f) => f.rooms.map((r) => ({ r, f })));
  for (const { r, f } of all) {
    const name = r.name.trim() || 'Room', elsewhere = all.some((o) => o.f !== f && (o.r.name.trim() || 'Room') === name);
    const base = elsewhere ? `${name} (${f.name})` : name;
    let label = base;
    for (let n = 2; used.has(label); n++) label = `${base} ${n}`;
    used.add(label);
    out.set(r.id, label);
  }
  return out;
}

type Cost = { low: number; high: number };
/** The pieces of a line in one room, with a rough price for each. */
interface Share { room: string; qty: number; have: number; sizes: string[]; finishes: string[]; piece: Furniture; costs: (Cost | null)[] }

export function shoppingList(p: Project, st: ShoppingState, country: Country) {
  const lines = new Map<string, { line: Line; shares: Map<string, Share> }>();
  const put = (f: Furniture, room: string, n = 1) => {
    const key = lineKey(f), shop = shopItem(f.kind), mine = myItem(f.kind), def = DEF[f.kind];
    let at = lines.get(key);
    if (!at) {
      const sold = shop && soldSize(shop, f.w, f.d);
      const offer = shop ? (sold ?? shop).buy?.[country] : mine?.buy?.[country];
      at = { shares: new Map(), line: {
        key, kind: f.kind, label: def.label, piece: f, sizes: [], finishes: [], rooms: [], qty: 0, have: 0, need: 0, home: partOfHome(f), cost: null, each: null, from: null, offer,
        shop: offer?.shop ?? shop?.shop ?? (mine ? mine.source : undefined),
        url: offer?.url ?? sold?.url ?? shop?.url ?? mine?.url ?? searchUrl(mine?.like && DEF[mine.like] ? mine.like : f.kind, country),
        sold: !!offer || !!mine?.url,
        ...(shop?.pack && shop.pack > 1 ? { pack: shop.pack } : {}),
      } };
      lines.set(key, at);
    }
    const l = at.line;
    let share = at.shares.get(room);
    if (!share) at.shares.set(room, share = { room, qty: 0, have: 0, sizes: [], finishes: [], piece: f, costs: [] });
    l.qty += n;
    share.qty += n;
    if (room !== NO_ROOM) add(l.rooms, room);
    // an extendable table is one product in every position it stands in
    const s = shop?.positions ? shop : f.kind === 'secretary' ? { w: f.w, d: caseDepth(f) } : f;
    for (const x of [l, share]) { add(x.sizes, `${cm(s.w)} × ${cm(s.d)} cm`); add(x.finishes, shop ? shop.finish : currentLook(f)?.name); }
    const like = shop?.like ?? (mine?.like && DEF[mine.like] ? mine.like : f.kind);
    for (let i = 0; i < n; i++) share.costs.push(DEF[like] ? roughPrice(like, s, DEF[like], country) : null);
  };
  const names = roomNames(p);
  for (const f of p.floors) for (const fu of f.furniture) {
    if (!toBuy(fu)) continue;
    const r = f.rooms.find((r) => r.poly.length > 2 && pointInPoly(fu, r.poly)), room = (r && names.get(r.id)) ?? NO_ROOM;
    put(fu, room);
    // a table and a desk are drawn with their chairs, and those are bought apart
    const c = fu.loose ? null : chairsWith(fu.kind, fu.w);
    if (c) put({ id: `${fu.id}-chairs`, kind: c.kind, x: fu.x, y: fu.y, rot: 0, w: DEF[c.kind].w, d: DEF[c.kind].d }, room, c.n);
  }
  const split: RoomLine[] = [];
  const sum = (ls: { cost: Cost | null }[], k: 'low' | 'high') => ls.reduce((s, l) => s + (l.cost?.[k] ?? 0), 0);
  for (const { line: l, shares: by } of lines.values()) {
    const shares = [...by.values()];
    l.have = Math.min(l.qty, Math.max(0, st.have?.[l.key] ?? (l.home ? l.qty : 0)));
    l.need = l.qty - l.have;
    // the ones you have are in the rooms you ticked them in, and any others in the first rooms with a place for them
    let left = l.have;
    for (const s of shares) { s.have = Math.min(s.qty, left, Math.max(0, st.haveIn?.[`${l.key}|${s.room}`] ?? 0)); left -= s.have; }
    for (const s of shares) { const more = Math.min(s.qty - s.have, left); s.have += more; left -= more; }

    const own = st.prices?.[`${country}:${l.key}`], fixed = own ?? l.offer?.price;
    const rough = shares.flatMap((s) => s.costs).filter((x) => x !== null);
    if (fixed != null) { l.from = own != null ? 'own' : 'shop'; l.each = { low: fixed, high: fixed }; }
    else if (rough.length) { l.from = 'rough'; l.each = { low: Math.min(...rough.map((x) => x.low)), high: Math.max(...rough.map((x) => x.high)) }; }
    // boxes of several are bought for the home as a whole: the rooms share what they cost, in whole amounts
    const boxes = l.from === 'shop' && l.pack ? Math.ceil(l.need / l.pack) * fixed! : null;
    let before = 0;
    const parts = shares.map((s): RoomLine => {
      const need = s.qty - s.have;
      let cost: Cost | null = null;
      if (boxes != null) {
        const upTo = (n: number) => (n === l.need ? boxes : Math.round((boxes * n) / l.need));
        const v = need ? upTo(before + need) - upTo(before) : 0;
        cost = { low: v, high: v };
      } else if (fixed != null) cost = { low: fixed * need, high: fixed * need };
      else if (rough.length) {
        // the dearest are the ones you still need: better a little high than too low
        const c = s.costs.filter((x) => x !== null).sort((a, b) => b.high - a.high).slice(0, need).map((x) => ({ cost: x }));
        cost = { low: sum(c, 'low'), high: sum(c, 'high') };
      }
      before += need;
      return { ...l, room: s.room, rooms: s.room === NO_ROOM ? [] : [s.room], qty: s.qty, have: s.have, need, sizes: s.sizes, finishes: s.finishes, piece: s.piece, cost };
    });
    if (l.from) l.cost = { low: sum(parts, 'low'), high: sum(parts, 'high') };
    split.push(...parts);
  }
  const dear = (a: Line, b: Line) => (b.cost?.high ?? 0) - (a.cost?.high ?? 0) || a.label.localeCompare(b.label);
  // real products first, as they are ready to order; then what is still to be chosen
  const need = split.filter((l) => l.need > 0).sort((a, b) => Number(!!b.shop) - Number(!!a.shop) || dear(a, b));
  const places = [...p.floors.flatMap((f) => f.rooms.map((r) => ({ name: names.get(r.id)!, floor: f.name }))), { name: NO_ROOM, floor: '' }];
  const order = new Map(places.map((r, i) => [r.name, i]));
  const byRoom = (a: RoomLine, b: RoomLine) => order.get(a.room)! - order.get(b.room)!;
  const known = need.filter((l) => l.from === 'shop' || l.from === 'own');
  return {
    country,
    /** Every line once, whichever rooms it is in. */
    lines: [...lines.values()].map((x) => x.line),
    /** What to buy, room by room in the order of the plan; rooms that need nothing are left out. */
    rooms: places.flatMap(({ name, floor }): RoomGroup[] => {
      const buy = need.filter((l) => l.room === name);
      return buy.length ? [{ name, floor, buy, pieces: buy.reduce((s, l) => s + l.need, 0), low: sum(buy, 'low'), high: sum(buy, 'high'), rough: buy.some((l) => l.from === 'rough') }] : [];
    }),
    have: split.filter((l) => l.have > 0 && !l.home).sort(byRoom),
    home: split.filter((l) => l.have > 0 && l.home).sort(byRoom),
    pieces: need.reduce((s, l) => s + l.need, 0),
    low: sum(need, 'low'), high: sum(need, 'high'),
    /** The part of the total that is a real price. */
    known: sum(known, 'low'),
    rough: need.some((l) => l.from === 'rough'),
    unpriced: [...lines.values()].map((x) => x.line).filter((l) => l.need > 0 && !l.cost),
  };
}

/** You have `n` of a line in one room: the rest of what you have stays where it is. */
export function haveInRoom(s: ShoppingState, list: ShoppingList, key: string, room: string, n: number) {
  const parts = new Map([...list.rooms.flatMap((r) => r.buy), ...list.have, ...list.home].filter((l) => l.key === key).map((l) => [l.room, l.have]));
  parts.set(room, n);
  s.have = { ...s.have, [key]: [...parts.values()].reduce((a, b) => a + b, 0) };
  s.haveIn = { ...s.haveIn, ...Object.fromEntries([...parts].map(([r, v]) => [`${key}|${r}`, v])) };
}
export type ShoppingList = ReturnType<typeof shoppingList>;

/** An amount in the country's money. */
export const money = (n: number, c: Country) => `${n.toLocaleString('da-DK', { maximumFractionDigits: 2, minimumFractionDigits: n % 1 ? 2 : 0 })} ${c === 'dk' ? 'kr' : '€'}`;
export function range(r: { low: number; high: number }, c: Country): string {
  return r.low === r.high ? money(r.low, c) : `${money(r.low, c).replace(/\s\S+$/, '')}–${money(r.high, c)}`;
}

/** The total; with estimates in it, no more exact than they are. */
export function totalText(l: { low: number; high: number; rough: boolean }, c: Country): string {
  const step = l.rough ? (c === 'dk' ? 100 : 10) : 0, to = (v: number) => (step ? Math.round(v / step) * step : v);
  return `${l.rough ? 'about ' : ''}${range({ low: to(l.low), high: to(l.high) }, c)}`;
}

/** The list as plain text, to send or to have on the phone in the shop. */
export function listText(title: string, l: ShoppingList): string {
  const c = l.country;
  const row = (x: Line) => `- ${x.need} × ${x.shop && !x.label.startsWith(x.shop) ? `${x.shop} ` : ''}${x.label}, ${x.sizes.join(' / ')}${x.finishes.length ? `, ${x.finishes.join(' / ')}` : ''}: ${x.cost ? `${x.from === 'rough' ? 'about ' : ''}${range(x.cost, c)}` : 'no price yet'}${x.shop && x.url ? `\n  ${x.url}` : ''}`;
  return [`Shopping list: ${title}`, `Prices for ${countryName(c)}, without delivery`, '',
    ...l.rooms.flatMap((r) => [`${r.name}${r.high ? `: ${totalText(r, c)}` : ''}`, ...r.buy.map(row), '']),
    `Total: ${totalText(l, c)}${l.unpriced.length ? ` (${l.unpriced.length} without a price)` : ''}`].join('\n');
}
