// The furniture panel's shelves (src/shelves.ts): everything can be found, by browsing and by searching.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { stocked, SHELVES, matches, searchText, placeWords } = await vite.ssrLoadModule('/src/shelves.ts');
const { CATALOG, DEF } = await vite.ssrLoadModule('/src/furniture.ts');

const kindsOn = (id) => stocked().find((s) => s.shelf.id === id).groups.flatMap((g) => g.items.map((i) => i.kind));
const find = (q) => new Set(stocked().flatMap(({ shelf, groups }) => groups.flatMap((g) => g.items.filter((i) => matches(q, searchText(i), placeWords(shelf, g.label))).map((i) => i.kind))));

test('every item is on a shelf, and no shelf lists one that does not exist', () => {
  const all = new Set(stocked().flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => i.kind))));
  assert.deepEqual(CATALOG.filter((d) => !all.has(d.kind)).map((d) => d.kind), []);
  for (const s of SHELVES) for (const [, kinds] of s.groups) for (const k of kinds) assert.ok(DEF[k], k);
});
test('an item is on a shelf once', () => {
  for (const s of SHELVES) { const k = kindsOn(s.id); assert.equal(new Set(k).size, k.length, s.id); }
});
test('shop products stand with the pieces they are like', () => {
  assert.ok(kindsOn('office').includes('s-ikea-mittzon-desk-120x60-oak-white'));
  assert.ok(kindsOn('shops').includes('s-ikea-mittzon-desk-120x60-oak-white'));
});
test('search: English, Danish, other words, without accents, and whole shelves', () => {
  assert.ok(find('couch').has('sofa'));
  assert.ok(find('laenestol').has('armchair') && find('Lænestol').has('armchair'));
  assert.ok(find('koleskab').has('fridge'));
  assert.ok(find('closet').has('wardrobe'));
  assert.ok(find('kitchen').has('unit-drawers'));
  assert.ok(!find('bed').has('wardrobe'), '"bed" is not the whole bedroom');
  assert.equal(find('zzz').size, 0);
});
