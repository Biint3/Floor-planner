// Sizes of the shop products (src/shops.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { shopItem, soldSize } = await vite.ssrLoadModule('/src/shops.ts');
const { screenOn, setScreen } = await vite.ssrLoadModule('/src/tvstand.ts');
const { surfacesOf } = await vite.ssrLoadModule('/src/surfaces.ts');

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

test('the LUND desk is 100 x 45 cm, sold in Estonia, and counts as a desk', () => {
  const desk = shopItem('s-foreverhome-lund-desk-100-oak-white');
  assert.deepEqual([desk.w, desk.d, desk.h, desk.like], [1, 0.45, 0.75, 'desk']);
  assert.deepEqual(Object.keys(desk.buy), ['ee']);
  assert.equal(soldSize(desk, 1, 0.45).url, desk.url);
});

test('the fold-out desk is 25 cm deep folded and 54 open, with room for a laptop only when open', () => {
  const kind = 's-kodustaar-fold-desk-70-green', desk = shopItem(kind);
  assert.deepEqual(desk.positions.map((p) => [p.w, p.d]), [[0.7, 0.25], [0.7, 0.54]]);
  const [folded, open] = desk.positions.map((p) => surfacesOf({ kind, w: p.w, d: p.d }).filter((b) => b.z === 0.75));
  assert.ok(folded.every((b) => b.room < 0.1));
  assert.ok(open.some((b) => b.room === Infinity && Math.abs(b.y1 - b.y0 - 0.34) < 1e-6));
});

test('the GULLABERG desk folds out from 41 to 91 cm, and BRYTNING has a shelf over its desk top', () => {
  const kind = 's-ikea-gullaberg-folding-desk-white', desk = shopItem(kind);
  assert.deepEqual(desk.positions.map((p) => [p.w, p.d]), [[0.84, 0.41], [0.84, 0.91]]);
  const free = desk.positions.map((p) => surfacesOf({ kind, w: p.w, d: p.d }).filter((b) => b.z === 0.75 && b.room === Infinity));
  assert.deepEqual(free.map((l) => l.length), [0, 1]);
  assert.ok(Math.abs(free[1][0].y1 - free[1][0].y0 - 0.5) < 1e-6);
  const b = shopItem('s-ikea-brytning-desk-unit-green');
  assert.deepEqual([...new Set(surfacesOf({ kind: b.kind, w: b.w, d: b.d }).map((t) => t.z))], [0.75, 0.885]);
});

test('the OSKARSHAMN wing chair is 82 x 86 cm, 99 high, and is sat on like an armchair', () => {
  const kind = 's-ikea-oskarshamn-wing-chair-grey', chair = shopItem(kind);
  assert.deepEqual([chair.w, chair.d, chair.h, chair.like], [0.82, 0.86, 0.99, 'armchair']);
  assert.deepEqual(Object.keys(chair.buy), ['dk', 'es', 'ee']);
  assert.deepEqual([...new Set(surfacesOf({ kind, w: chair.w, d: chair.d }).map((t) => t.z))], [0.44]);
});

test('the VARMING lounge chair is 110 x 80 cm, 147 high, sat on at 47 cm, and stands with the armchairs and outdoors', () => {
  const kind = 's-jysk-varming-lounge-chair-natural', chair = shopItem(kind);
  assert.deepEqual([chair.w, chair.d, chair.h, chair.like], [1.1, 0.8, 1.47, 'lounge-chair']);
  assert.deepEqual(surfacesOf({ kind, w: chair.w, d: chair.d }).map((t) => t.z), [0.47]);
});

test('bar stools: found as bar stools and high chairs, sat on at the height the shop gives', () => {
  const seats = { 's-sklum-jolie-stool-75-wheat': 0.75, 's-sklum-jolie-stool-65-wheat': 0.65, 's-ikea-syntorp-stool-white': 0.66, 's-ikea-bergmund-stool-oak-beige': 0.63, 's-ikea-skogsta-stool-black': 0.62 };
  for (const [kind, z] of Object.entries(seats)) {
    const s = shopItem(kind);
    assert.equal(s.like, 'stool', kind);
    assert.ok(s.buy.es.price > 0, kind);
    assert.deepEqual([...new Set(surfacesOf({ kind, w: s.w, d: s.d }).map((t) => t.z))], [z], kind);
  }
});

test('the Fero TV stand slides from 180 to 280 cm, with a lower top and an open middle once it is out', () => {
  const kind = 's-homary-fero-tv-stand-walnut', tv = shopItem(kind);
  assert.deepEqual(tv.positions.map((p) => [p.w, p.d]), [[1.8, 0.4], [2.3, 0.4], [2.8, 0.4]]);
  assert.equal(soldSize(tv, 2.47, 0.4).url, tv.url);
  for (const [w, d] of [[1.7, 0.4], [2.9, 0.4], [2.3, 0.5]]) assert.equal(soldSize(tv, w, d), undefined);
  const at = (w) => surfacesOf({ kind, w, d: 0.4 });
  assert.deepEqual(at(1.8).map((t) => t.z), [0.4]);
  assert.deepEqual(at(2.8).map((t) => t.z), [0.03, 0.295, 0.4]);
  for (const p of tv.positions) for (const t of at(p.w)) assert.ok(t.x0 >= -p.w / 2 - 1e-9 && t.x1 <= p.w / 2 + 1e-9 && t.x1 > t.x0);
});

test('the Fero coffee table is 120 x 60 cm, 35 high', () => {
  const kind = 's-homary-fero-coffee-table-120-walnut', t = shopItem(kind);
  assert.deepEqual([t.w, t.d, t.h, t.like], [1.2, 0.6, 0.35, 'coffee-table']);
  assert.deepEqual(surfacesOf({ kind, w: t.w, d: t.d }).map((b) => b.z), [0.35]);
});

test('the Champion TV stand is 85.5 x 46.5 cm, 137 high, holds nothing on top, and shows the TV that was picked', () => {
  const kind = 's-champion-tv-stand-wooden-legs', s = shopItem(kind);
  assert.deepEqual([s.w, s.d, s.h, s.like], [0.855, 0.465, 1.37, 'tv-mount']);
  assert.deepEqual(surfacesOf({ kind, w: s.w, d: s.d }), []);
  const f = { kind };
  assert.equal(screenOn(f), 55);
  setScreen(f, 0);
  assert.equal(screenOn(f), 0);
  assert.doesNotMatch(s.symbol(s.w, s.d, f), /m-screen/);
  assert.match(s.symbol(s.w, s.d), /m-screen/);
  setScreen(f, 55);
  assert.ok(!('screen' in f));
});
