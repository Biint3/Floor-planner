// The finishes offered per kind of furniture (src/looks.ts) and what older designs get.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { looksFor, currentLook } = await vite.ssrLoadModule('/src/looks.ts');
const { CATALOG } = await vite.ssrLoadModule('/src/furniture.ts');
const { STYLES, dress } = await vite.ssrLoadModule('/src/styles.ts');

const item = (kind, more = {}) => ({ id: 'x', kind, x: 0, y: 0, rot: 0, w: 1, d: 1, ...more });

test('every piece has a short set of finishes, each told apart by name and by looks', () => {
  for (const { kind } of CATALOG) {
    const l = looksFor(kind);
    assert.ok(l.length <= (kind === 'curtains' ? 8 : kind.startsWith('column') || l.some((x) => x.top) ? 7 : 6), kind); // columns are of wood, stone and concrete, kitchens are fronts with a worktop, curtains of linen, voile and velvet
    assert.equal(new Set(l.map((x) => x.name)).size, l.length, kind);
    assert.equal(new Set(l.map((x) => x.mat + x.color)).size, l.length, kind);
    for (const x of l) assert.equal(currentLook(item(kind, { color: x.color, mat: x.mat }))?.name, x.name, kind);
  }
});
test('nothing picked shows the first finish; an older colour stays as it is', () => {
  assert.equal(currentLook(item('sofa')).name, 'Cognac leather');
  assert.equal(currentLook(item('sofa', { color: '#7b4a3a' })).name, 'Cognac leather');
  assert.equal(currentLook(item('sofa', { color: '#3f7d6e' })), null);
  assert.equal(currentLook(item('desk', { finish: 'walnut' })).name, 'Walnut');
});
test('an interior style brings its own finish and drops one picked by hand', () => {
  for (const s of STYLES) {
    const t = dress(item('dining-table', { color: '#ebe9e5', mat: 'marble' }), s);
    assert.ok(!('color' in t) && !('mat' in t) && t.finish === s.finish, s.id);
    assert.equal(dress(item('sofa'), s).mat, s.covers[0]);
  }
});
