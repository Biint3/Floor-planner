// Sizes of the shop products (src/shops.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { shopItem, soldSize } = await vite.ssrLoadModule('/src/shops.ts');

test('the MITTZON desk is 140 x 80 cm as standard, and its other sizes are real too', () => {
  const desk = shopItem('s-ikea-mittzon-desk-120x60-oak-white');
  assert.deepEqual([desk.w, desk.d], [1.4, 0.8]);
  assert.equal(soldSize(desk, 1.4, 0.8).url, desk.url);
  const urls = [[1.4, 0.8], [1.4, 0.6], [1.2, 0.8], [1.2, 0.6]].map(([w, d]) => soldSize(desk, w, d).url);
  assert.equal(new Set(urls).size, 4);
  assert.equal(soldSize(desk, 1.3, 0.8), undefined);
});

test('the Lewis table stands closed, with one leaf or with two', () => {
  const table = shopItem('s-nimara-lewis-table-round-100-oak');
  assert.deepEqual([table.w, table.d], [1, 1]);
  assert.deepEqual(table.positions.map((p) => [p.w, p.d]), [[1, 1], [1.4, 1], [1.8, 1]]);
  for (const p of table.positions) assert.equal(soldSize(table, p.w, p.d).url, table.url);
  assert.equal(soldSize(table, 1.6, 1), undefined);
  // seams in the plan: one down the middle when closed, else one on each side of every leaf
  assert.deepEqual(table.positions.map((p) => table.symbol(p.w, p.d).match(/<line/g).length), [1, 2, 3]);
  for (const p of table.positions) assert.doesNotMatch(table.symbol(p.w, p.d), /NaN/);
});
