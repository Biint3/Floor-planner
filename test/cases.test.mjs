// Which projects are one case, variant labels, and folders (src/cases.ts, src/folders.ts). Made-up data only.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const m = new Map();
globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
globalThis.dispatchEvent ??= () => true;
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { casesOf, caseOf, variantLabel, labelIn, nextLabel, freeLabel } = await vite.ssrLoadModule('/src/cases.ts');
const { fileCase, folderOf, mergeFiling, addFolder, deleteFolder, filingStored, ARCHIVE } = await vite.ssrLoadModule('/src/folders.ts');

const p = (id, name, x = {}) => ({ id, name, floors: [], updated: 1, created: 1, ...x });
const groups = (all) => casesOf(all).map((c) => c.variants.map((v) => v.id).join('+')).sort();

test('plans from before cases: each is a case, and a flat’s designs are one', () => {
  const all = [p('a', 'Cabin'), p('b', 'Cabin'), p('c', 'Testvej 1, 1. tv, 2720 Vanløse'), p('d', 'Testvej 1, 1. tv., 2720 Vanløse', { variant: 'Open kitchen', created: 2 })];
  assert.deepEqual(groups(all), ['a', 'b', 'c+d']);
  const c = caseOf(all[2], all);
  assert.deepEqual(c.variants.map((v) => variantLabel(v, c)), ['Variant 1', 'Open kitchen']);
});

test('caseId makes variants of any name, also when the first design is gone', () => {
  const all = [p('a', 'Cabin'), p('b', 'Cabin', { caseId: 'a', created: 2 }), p('c', 'Cabin', { caseId: 'a', created: 3 })];
  assert.deepEqual(groups(all), ['a+b+c']);
  assert.deepEqual(groups(all.slice(1)), ['b+c']);
  assert.equal(casesOf(all.slice(1))[0].id, 'a');
});

test('a project that links two groups makes them one, in any order', () => {
  const a = p('a', 'Testvej 1'), b = p('b', 'Cabin'), c = p('c', 'Testvej 1', { caseId: 'b' });
  for (const all of [[a, b, c], [c, a, b], [b, c, a], [a, c, b]]) assert.equal(groups(all).length, 1);
});

test('labels: what the name adds to the case’s, free numbers, and a move', () => {
  const a = p('a', 'Living room'), s = p('s', 'Living room - Studio');
  const from = caseOf(s, [a, s]), to = caseOf(a, [a, s]);
  assert.equal(labelIn(s, from, to), 'Studio');
  const c = caseOf(a, [a, { ...s, caseId: 'a' }]);
  assert.equal(variantLabel(c.variants[1], c), 'Studio');
  assert.equal(freeLabel('studio', c), 'studio 2');
  assert.equal(nextLabel(c), 'Variant 3');
  assert.equal(labelIn(p('t', 'Attic'), caseOf(p('t', 'Attic'), []), to), 'Attic');
});

test('folders: a filed case stays filed when its first design is deleted; a deleted folder lets go', () => {
  const a = p('a', 'Testvej 1'), b = p('b', 'Testvej 1', { created: 2 });
  const f = addFolder('Vanløse');
  fileCase(casesOf([a, b])[0], f);
  const where = (all) => [...folderOf(casesOf(all)).values()];
  assert.deepEqual(where([a, b]), [f]);
  assert.deepEqual(where([b]), [f]);
  deleteFolder(f);
  assert.deepEqual(where([a, b]), ['']);
});

test('folders: changes from two devices merge, the newer one per case', () => {
  const x = JSON.stringify({ folders: { f: { name: 'F', at: 1 } }, place: { a: { folder: 'f', at: 5 }, b: { folder: 'f', at: 1 } } });
  const y = JSON.stringify({ folders: { g: { name: 'G', at: 2 } }, place: { a: { folder: 'g', at: 4 }, b: { folder: ARCHIVE, at: 3 } } });
  const z = JSON.parse(mergeFiling(x, y));
  assert.deepEqual(Object.keys(z.folders), ['f', 'g']);
  assert.equal(z.place.a.folder, 'f');
  assert.equal(z.place.b.folder, ARCHIVE);
  assert.equal(mergeFiling(x, y), mergeFiling(y, x));
  assert.equal(mergeFiling(filingStored(), filingStored()), filingStored());
});

test('the home as it is today is the first variant, and does not number the others', () => {
  const flat = 'Testvej 1, 1. tv, 2720 Vanløse';
  const [c] = casesOf([p('a', flat), p('b', flat, { created: 5 }), p('now', flat, { created: 9, caseId: 'a', asIs: true })]);
  assert.deepEqual(c.variants.map((v) => v.id), ['now', 'a', 'b']);
  assert.deepEqual(c.variants.map((v) => variantLabel(v, c)), ['Current state', 'Variant 1', 'Variant 2']);
  assert.equal(c.id, 'a');
  assert.equal(nextLabel(c), 'Variant 3');
});
