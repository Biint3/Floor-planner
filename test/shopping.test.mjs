// The shopping list (src/shopping.ts) and its rough prices (src/prices.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { CATALOG, DEF, chairsWith, symbol2D } = await vite.ssrLoadModule('/src/furniture.ts');
const { countryOf, lineKey, listText, range, shoppingList, shoppingState, haveInRoom, NO_ROOM } = await vite.ssrLoadModule('/src/shopping.ts');
const { roughPrice } = await vite.ssrLoadModule('/src/prices.ts');
const { SHOP_ITEMS } = await vite.ssrLoadModule('/src/shops.ts');
const { parseProductPage } = await vite.ssrLoadModule('/src/myitems.ts');

const DESK = 's-ikea-mittzon-desk-120x60-oak-white', PAX = 's-ikea-pax-corner-grimo-white';
let n = 0;
const piece = (kind, o = {}) => ({ id: `f${n++}`, kind, x: 1, y: 1, w: DEF[kind].w, d: DEF[kind].d, rot: 0, ...o });
const plan = (furniture, o = {}) => ({ id: 'p', name: 'Home', floors: [{ furniture, rooms: [{ name: 'Stue', poly: [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }, { x: 0, y: 9 }] }] }], ...o });
/** Everything to buy, whichever room it is for. */
const buy = (l) => l.rooms.flatMap((r) => r.buy);
const line = (l, kind) => [...buy(l), ...l.have, ...l.home].find((x) => x.kind === kind);

test('the same product is one line, with the price of the country', () => {
  const p = plan([piece(DESK), piece(DESK), piece(DESK, { w: 1.2, d: 0.6 })]);
  const dk = shoppingList(p, {}, 'dk'), ee = shoppingList(p, {}, 'ee');
  assert.deepEqual(buy(dk).map((l) => [l.need, l.cost.low, l.from]), [[2, 3600, 'shop'], [1, 1450, 'shop']]);
  assert.deepEqual([dk.low, dk.high, dk.known, dk.rough], [5050, 5050, 5050, false]);
  assert.equal(ee.low, 680);
  assert.match(buy(ee)[0].url, /\/ee\//);
  assert.deepEqual(buy(dk)[0].rooms, ['Stue']);
});

test('a product that is not sold in the country gets a rough price, and says so', () => {
  const l = buy(shoppingList(plan([piece(DESK)]), {}, 'es'))[0];
  assert.equal(l.sold, false);
  assert.equal(l.from, 'rough');
  assert.ok(l.cost.low > 0 && l.cost.high > l.cost.low);
});

test('what you have is not bought, also in another variant, and never counts for more than there is', () => {
  const chairs = [piece('chair'), piece('chair'), piece('chair')], key = lineKey(chairs[0]);
  const p = plan(chairs), other = { ...p, id: 'q', shopping: { have: { [key]: 2 }, country: 'es' } };
  const st = shoppingState(p, [p, other]);
  assert.equal(st.country, 'es');
  const l = shoppingList(p, st, 'dk');
  assert.deepEqual([buy(l)[0].need, buy(l)[0].have, l.pieces], [1, 2, 1]);
  assert.equal(buy(shoppingList(p, { have: { [key]: 9 } }, 'dk')).length, 0);
  // the open one has the last word
  assert.equal(shoppingState({ ...p, shopping: { have: { [key]: 0 } } }, [other]).have[key], 0);
});

test('a nudge in size keeps what was ticked; another size does not', () => {
  assert.equal(lineKey(piece('sofa', { w: 2.2 })), lineKey(piece('sofa', { w: 2.22 })));
  assert.notEqual(lineKey(piece('sofa', { w: 2.2 })), lineKey(piece('sofa', { w: 1.8 })));
  const lewis = 's-nimara-lewis-table-round-100-oak';
  assert.equal(lineKey(piece(lewis)), lineKey(piece(lewis, { w: 1.8 })), 'an extendable table is one product');
});

test('kitchen, bathroom and fixed pieces come with the home until you say otherwise; bikes, cars and stairs are left out', () => {
  const p = plan([piece('toilet'), piece('unit-base'), piece('wardrobe', { fixed: true }), piece('car'), piece('bike-city'), piece('stairs')]);
  const l = shoppingList(p, {}, 'dk');
  assert.equal(buy(l).length, 0);
  assert.deepEqual(l.home.map((x) => x.kind).sort(), ['toilet', 'unit-base', 'wardrobe']);
  const key = line(l, 'toilet').key;
  assert.deepEqual(buy(shoppingList(p, { have: { [key]: 0 } }, 'dk')).map((x) => x.kind), ['toilet']);
});

test('tables and desks bring the chairs they are drawn with', () => {
  for (const kind of ['dining-table', 'dining-round', 'dining-wall', 'desk']) for (const w of [1.0, 1.2, 1.4, 1.5, 1.6, 1.8, 2.4]) {
    const drawn = symbol2D(kind, w, 0.9).match(/class="m-chair"/g).length;
    assert.equal(chairsWith(kind, w).n, drawn, `${kind} ${w}`);
  }
  const l = shoppingList(plan([piece('dining-table'), piece('chair')]), {}, 'dk');
  assert.equal(line(l, 'chair').need, chairsWith('dining-table', 1.8).n + 1);
});

test('your own price goes before every other, per country, and can be taken back', () => {
  const f = piece(PAX), key = lineKey(f), p = plan([f]);
  assert.deepEqual([shoppingList(p, { prices: { [`dk:${key}`]: 100 } }, 'dk').low, shoppingList(p, { prices: { [`dk:${key}`]: 100 } }, 'es').low], [100, 343]);
  assert.equal(shoppingList(p, { prices: { [`dk:${key}`]: null } }, 'dk').low, 3790);
});

test('a box of several is bought whole', () => {
  const item = SHOP_ITEMS.find((s) => s.kind === PAX);
  item.pack = 2;
  try { assert.equal(shoppingList(plan([piece(PAX), piece(PAX), piece(PAX)]), {}, 'dk').low, 7580); } finally { delete item.pack; }
});

test('shop prices say when they were read and lead to the shop of that country', () => {
  for (const s of SHOP_ITEMS) for (const at of [s, ...(s.sizes ?? [])]) for (const [c, o] of Object.entries(at.buy ?? {})) {
    assert.ok(['dk', 'es', 'ee'].includes(c) && o.price > 0, s.kind);
    assert.match(o.read, /^20\d\d-\d\d-\d\d$/);
    if (c !== 'dk') assert.ok(o.url, `${s.kind} needs its page for ${c}`);
  }
});

test('every piece you can buy has a rough price, dearer when it is bigger', () => {
  const missing = CATALOG.filter((d) => !['Bikes', 'Structure', 'From shops'].includes(d.cat) && d.kind !== 'car' && !roughPrice(d.kind, d, d, 'dk')).map((d) => d.kind);
  assert.deepEqual(missing, []);
  const rug = DEF.rug;
  assert.ok(roughPrice('rug', { w: 3, d: 2.5 }, rug, 'dk').high > roughPrice('rug', rug, rug, 'dk').high);
  assert.ok(roughPrice('rug', rug, rug, 'es').high < 1000);
});

test('the country: the chosen one, Denmark for a Danish address, else the last one', () => {
  assert.equal(countryOf(plan([]), {}, 'ee'), 'ee');
  assert.equal(countryOf(plan([], { name: 'Testvej 12, 2. tv, 2720 Vanløse' }), {}, 'ee'), 'dk');
  assert.equal(countryOf(plan([]), { country: 'es' }, 'ee'), 'es');
  assert.equal(countryOf(plan([]), {}, null), 'dk');
});

test('the list as text has every line, the link and the total', () => {
  const t = listText('Home', shoppingList(plan([piece(DESK), piece('sofa')]), {}, 'dk'));
  assert.match(t, /1 × IKEA MITTZON desk/);
  assert.match(t, /ikea\.com\/dk/);
  assert.match(t, /Total: about /);
  assert.equal(range({ low: 1500, high: 9000 }, 'dk'), '1.500–9.000 kr');
});

test('the price on a product page is read in the money of its country', () => {
  const page = (price, money) => `<script type="application/ld+json">{"@type":"Product","offers":{"price":"${price}","priceCurrency":"${money}"}}</script>`;
  assert.equal(parseProductPage(page('1500', 'DKK'), 'https://www.ikea.com/dk/da/p/x/').buy.dk.price, 1500);
  assert.equal(parseProductPage(page('99.50', 'EUR'), 'https://shop.es/x').buy.es.price, 99.5);
  assert.equal(parseProductPage(page('99', 'SEK'), 'https://www.ikea.com/se/sv/p/x/').buy, undefined);
  assert.equal(parseProductPage(page('99', 'DKK'), 'https://www.ikea.com/es/es/p/x/').buy, undefined);
});

/** Two floors: kitchen and living room below, two bedrooms above. */
const box = (id, name, x) => ({ id, name, poly: [{ x, y: 0 }, { x: x + 4, y: 0 }, { x: x + 4, y: 4 }, { x, y: 4 }] });
const house = (below, above = []) => ({ id: 'h', name: 'House', floors: [
  { name: 'Ground', rooms: [box('k', 'Kitchen', 0), box('l', 'Living room', 5)], furniture: below },
  { name: 'First', rooms: [box('a', 'Bedroom', 0), box('b', 'Bedroom', 5)], furniture: above }] });

test('the list is by room, in the order of the plan, and the subtotals add up to the total', () => {
  const p = house([piece('sofa', { x: 7 }), piece('chair'), piece('chair', { x: 7 }), piece('plant', { x: 20 })], [piece('bed-double', { x: 7 }), piece('bed-double')]);
  const l = shoppingList(p, {}, 'dk');
  assert.deepEqual(l.rooms.map((r) => [r.name, r.pieces]), [['Kitchen', 1], ['Living room', 2], ['Bedroom', 1], ['Bedroom 2', 1], [NO_ROOM, 1]]);
  for (const k of ['low', 'high', 'pieces']) assert.equal(l.rooms.reduce((s, r) => s + r[k], 0), l[k]);
  assert.match(listText('House', l), /Kitchen: about .*\n- 1 × Chair[^]*Living room: about /);
});

test('what you have is ticked in its own room, and in a variant with other rooms it still counts', () => {
  const p = house([piece('chair'), piece('chair'), piece('chair', { x: 7 }), piece('chair', { x: 7 })]);
  const key = lineKey(p.floors[0].furniture[0]), st = {};
  haveInRoom(st, shoppingList(p, st, 'dk'), key, 'Living room', 2);
  let l = shoppingList(p, st, 'dk');
  assert.deepEqual([l.rooms.map((r) => r.name), l.have.map((x) => [x.room, x.have]), st.have[key]], [['Kitchen'], [['Living room', 2]], 2]);
  haveInRoom(st, l, key, 'Kitchen', 1);
  l = shoppingList(p, st, 'dk');
  assert.deepEqual(l.have.map((x) => [x.room, x.have]), [['Kitchen', 1], ['Living room', 2]]);
  assert.deepEqual([l.pieces, st.have[key]], [1, 3]);
  const other = plan([piece('chair'), piece('chair'), piece('chair'), piece('chair')]);
  assert.equal(shoppingList(other, st, 'dk').pieces, 1);
  // ticked before the list was by room
  assert.equal(shoppingList(p, { have: { [key]: 3 } }, 'dk').pieces, 1);
});

test('rooms share the boxes that are bought for the whole home', () => {
  const item = SHOP_ITEMS.find((s) => s.kind === PAX);
  item.pack = 4;
  try {
    const l = shoppingList(house([piece(PAX), piece(PAX, { x: 7 }), piece(PAX, { x: 7 })]), {}, 'dk');
    assert.deepEqual([l.low, l.rooms.map((r) => r.low)], [3790, [1263, 2527]]);
  } finally { delete item.pack; }
});

test('the TV stand is bought without its TV, which is a line of its own', () => {
  const kind = 's-champion-tv-stand-wooden-legs', dk = shoppingList(plan([piece(kind)]), {}, 'dk');
  assert.equal(line(dk, kind).offer.price, 739);
  assert.equal(line(dk, 'tv').qty, 1);
  assert.equal(line(shoppingList(plan([piece(kind, { screen: 0 })]), {}, 'dk'), 'tv'), undefined);
  // no price read in Spain: a rough one of a stand, not of a television
  assert.ok(line(shoppingList(plan([piece(kind)]), {}, 'es'), kind).cost.high < 300);
});
