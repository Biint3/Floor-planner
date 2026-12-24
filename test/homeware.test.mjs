// Shelves, lamps and accessories (src/homeware.ts), the shop products among them (src/shop-home.ts), and what small
// things stand on (src/surfaces.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { DEF, symbol2D } = await vite.ssrLoadModule('/src/furniture.ts');
const { HOMEWARE } = await vite.ssrLoadModule('/src/homeware.ts');
const { SHOP_HOME } = await vite.ssrLoadModule('/src/shop-home.ts');
const { buildShopHome } = await vite.ssrLoadModule('/src/three-shop-home.ts');
const { boardsOf, placesFor, putDown, Riders, settle, withRiders } = await vite.ssrLoadModule('/src/surfaces.ts');
const { stocked } = await vite.ssrLoadModule('/src/shelves.ts');

let n = 0;
const piece = (kind, o = {}) => ({ id: `f${n++}`, kind, x: 2, y: 2, w: DEF[kind].w, d: DEF[kind].d, rot: 0, ...o });
const floor = (...furniture) => ({ furniture });

test('every new kind is in the catalogue, on a shelf and has a symbol', () => {
  const shown = new Set(stocked().flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => i.kind))));
  for (const k of [...HOMEWARE.map((d) => d.kind), ...SHOP_HOME.map((s) => s.kind)]) {
    assert.ok(DEF[k], k);
    assert.ok(shown.has(k), `${k} is on no shelf`);
    const svg = symbol2D(k, DEF[k].w, DEF[k].d);
    assert.ok(svg.length > 20 && !/NaN|undefined/.test(svg), `${k}: ${svg.slice(0, 80)}`);
  }
});

test('every product has a model, and its links belong to the right country', () => {
  for (const s of SHOP_HOME) {
    assert.equal(typeof buildShopHome(s.kind), 'function', s.kind);
    assert.match(s.url, /^https:\/\//);
    if (/ikea/.test(s.url)) for (const [c, o] of Object.entries(s.buy ?? {})) if (o.url) assert.match(o.url, new RegExp(`/${c}/`), s.kind);
  }
});

test('a small thing goes onto the table it is put on, and back to the floor', () => {
  const table = piece('dining-table'), vase = piece('vase'), f = floor(table, vase);
  putDown(f, vase);
  assert.equal(vase.z, DEF['dining-table'].h);
  assert.equal(table.bare, true, 'the drawn things make room');
  vase.x = 8; settle(f, vase);
  assert.equal(vase.z, undefined);
});

test('an empty bookshelf offers its boards, a full one only its top', () => {
  const shelf = piece('bookshelf'), vase = piece('vase'), f = floor(shelf, vase);
  assert.equal(placesFor(f, vase).length, 1);
  shelf.bare = true;
  assert.ok(placesFor(f, vase).length >= 4);
  vase.z = boardsOf(shelf)[1];
  settle(f, vase);
  assert.equal(vase.z, boardsOf(shelf)[1], 'it stays on the board it is on');
});

test('things follow the piece they stand on', () => {
  const table = piece('dining-table'), lamp = piece('table-lamp', { x: 2.5 }), other = piece('vase', { x: 6 }), f = floor(table, lamp, other);
  putDown(f, lamp);
  withRiders(f, table, () => { table.x = 4; table.rot = 90; });
  assert.deepEqual([lamp.x, lamp.y, lamp.rot], [4, 2.5, 90]);
  assert.equal(other.x, 6);
  const r = new Riders(f, table); f.furniture = [lamp, other]; r.drop(f);
  assert.equal(lamp.z, undefined);
});
