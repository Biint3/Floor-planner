// The furniture panel's shelves (src/shelves.ts): everything can be found, by browsing and by searching.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { stocked, SHELVES, matches, searchText, placeWords } = await vite.ssrLoadModule('/src/shelves.ts');
const { SHOP_ITEMS } = await vite.ssrLoadModule('/src/shops.ts');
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
  for (const d of SHOP_ITEMS) {
    assert.ok(kindsOn('shops').includes(d.kind), d.kind);
    const groups = stocked().filter((s) => s.shelf.id !== 'shops').flatMap((s) => s.groups).filter((g) => g.items.some((i) => i.kind === d.like));
    assert.ok(groups.length, `${d.like} is on a shelf`);
    for (const g of groups) {
      const at = (k) => g.items.findIndex((i) => i.kind === k);
      assert.ok(at(d.kind) >= 0 && at(d.kind) < at(d.like), `${d.kind} is ahead of ${d.like} in ${g.label}`);
    }
  }
});
test('search: English, Danish, other words, without accents, and whole shelves', () => {
  assert.ok(find('couch').has('sofa'));
  assert.ok(find('laenestol').has('armchair') && find('Lænestol').has('armchair'));
  assert.ok(find('koleskab').has('fridge'));
  assert.ok(find('closet').has('wardrobe'));
  for (const q of ['bar stool', 'high chair', 'barstol', 'taburete']) for (const k of ['stool', 's-sklum-jolie-stool-75-wheat', 's-ikea-skogsta-stool-black']) assert.ok(find(q).has(k), `${q}: ${k}`);
  assert.ok(find('kitchen').has('unit-drawers'));
  assert.ok(!find('bed').has('wardrobe'), '"bed" is not the whole bedroom');
  assert.equal(find('zzz').size, 0);
});
