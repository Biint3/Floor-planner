// Shelves, lamps and accessories (src/homeware.ts), the shop products among them (src/shop-home.ts), and what small
// things stand on (src/surfaces.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

// enough of a page to build the models: nothing is drawn
const pen = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 1 }) : /Image/.test(String(k)) ? (w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }) : () => pen), set: () => true });
const el = () => ({ style: {}, width: 1, height: 1, getContext: () => pen, addEventListener() {}, removeEventListener() {} });
globalThis.document ??= { createElement: el, createElementNS: el };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { DEF, symbol2D } = await vite.ssrLoadModule('/src/furniture.ts');
const { HOMEWARE } = await vite.ssrLoadModule('/src/homeware.ts');
const { SHOP_HOME } = await vite.ssrLoadModule('/src/shop-home.ts');
const { buildShopHome } = await vite.ssrLoadModule('/src/three-shop-home.ts');
const { boardsOf, hostOf, placesFor, Riders, settle, withRiders } = await vite.ssrLoadModule('/src/surfaces.ts');
const { canBeBare } = await vite.ssrLoadModule('/src/surfaces.ts');
const { putDown, shownOn, unpack } = await vite.ssrLoadModule('/src/unpack.ts');
const { matFrom, matKey } = await vite.ssrLoadModule('/src/furn/kit.ts');
const { stocked } = await vite.ssrLoadModule('/src/shelves.ts');

let n = 0;
const piece = (kind, o = {}) => ({ id: `f${n++}`, kind, x: 2, y: 2, w: DEF[kind].w, d: DEF[kind].d, rot: 0, ...o });
const floor = (...furniture) => ({ furniture, height: 2.6 });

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
  assert.equal(table.bare, true);
  assert.ok(f.furniture.filter((o) => o.style && hostOf(f, o) === table).length >= 3, 'the things it was shown with are still there, as objects');
  vase.x = 8; settle(f, vase);
  assert.equal(vase.z, undefined);
});

test('a thing put on a bookshelf goes to a free board, and stays on the one it is on', () => {
  const shelf = piece('bookshelf'), vase = piece('vase'), f = floor(shelf, vase);
  putDown(f, vase);
  const [on] = placesFor(f, vase).filter((p) => p.z === vase.z);
  assert.ok(on);
  for (const o of f.furniture) if (o.style && Math.abs(o.z - vase.z) < 0.02) assert.ok(Math.hypot(o.x - vase.x, o.y - vase.y) > (Math.min(o.w, o.d) + vase.w) / 2 - 0.02, o.kind);
  vase.z = boardsOf(shelf)[1];
  settle(f, vase);
  assert.equal(vase.z, boardsOf(shelf)[1]);
});

test('what a piece is shown with becomes objects in the same places, once', () => {
  for (const kind of Object.keys(DEF).filter((k) => canBeBare(k))) {
    const base = piece(kind, { rot: 90 }), f = floor(base), shown = shownOn(base, 2.6) ?? [], made = unpack(f, base);
    assert.equal(made.length, shown.length, kind);
    for (const o of made) {
      assert.ok(DEF[o.kind]?.onTop, `${kind}: ${o.kind}`);
      assert.equal(hostOf(f, o), base, `${kind}: ${o.kind} at ${o.z} stands on it`);
      for (const w of o.style.split(/[ ;]+/)) if (/^[a-z]+#[0-9a-f]{6}/i.test(w)) assert.equal(matKey(matFrom(w)), w, `${kind}: ${o.kind} keeps its material`);
    }
    assert.equal(unpack(f, base).length, 0);
  }
});

test('things follow the piece they stand on', () => {
  const table = piece('dining-table'), lamp = piece('table-lamp', { x: 2.5 }), other = piece('vase', { x: 6 }), f = floor(table, lamp, other);
  putDown(f, lamp);
  withRiders(f, table, () => { table.x = 4; table.rot = 90; });
  assert.deepEqual([lamp.x, lamp.y, lamp.rot], [4, 2.5, 90]);
  assert.equal(other.x, 6);
  const r = new Riders(f, table); f.furniture = f.furniture.filter((o) => o !== table); r.drop(f);
  assert.equal(lamp.z, undefined);
  assert.ok(!f.furniture.some((o) => o.style), 'what the table was shown with went with it');
});
test('a see-through bookshelf can be put higher, with its boards and what stands on them', () => {
  const low = boardsOf(piece('open-shelf')), high = boardsOf(piece('open-shelf', { z: 0.7, h: 1.6 }));
  assert.ok(low[0] > 0.05 && low.at(-1) === DEF['open-shelf'].h);
  assert.ok(high[0] > 0.7 && high[0] < 0.73 && Math.abs(high.at(-1) - 2.3) < 1e-6);
});
