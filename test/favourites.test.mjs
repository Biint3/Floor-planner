// Favourite furniture (src/favourites.ts): starring, and merging the stars of two devices.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, `${v}`), removeItem: (k) => kept.delete(k) };
globalThis.dispatchEvent = () => true;
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { favKey, favourites, favouritesStored, mergeFavourites, storeFavourites, toggleFavourite } = await vite.ssrLoadModule('/src/favourites.ts');
beforeEach(() => kept.clear());

test('a star is set and taken away', () => {
  assert.equal(toggleFavourite('sofa'), true);
  assert.equal(toggleFavourite(favKey('bike-city', 'b1')), true);
  assert.deepEqual(favourites().sort(), ['bike-city/b1', 'sofa']);
  assert.equal(toggleFavourite('sofa'), false);
  assert.deepEqual(favourites(), ['bike-city/b1']);
  assert.equal(toggleFavourite('sofa'), true);
});
test('two devices: every star is kept, and the last change of a piece counts', () => {
  const a = JSON.stringify({ sofa: { at: 1 }, bed: { at: 5, gone: true } }), b = JSON.stringify({ bed: { at: 2 }, desk: { at: 3 } });
  assert.equal(mergeFavourites(a, b), mergeFavourites(b, a));
  storeFavourites(mergeFavourites(a, b));
  assert.deepEqual(favourites(), ['desk', 'sofa']);
  assert.equal(mergeFavourites(favouritesStored(), a), favouritesStored());
});
test('unreadable text counts as no favourites', () => {
  for (const t of ['{', '[1]', '{"sofa":null}']) { storeFavourites(t); assert.deepEqual(favourites(), []); }
});
