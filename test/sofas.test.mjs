// L-shaped sofas (src/sofashape.ts, src/corners.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { lineUp, linesUp } = await vite.ssrLoadModule('/src/unitsnap.ts');
const { DEF, symbol2D } = await vite.ssrLoadModule('/src/furniture.ts');
const { footprint, placeReach } = await vite.ssrLoadModule('/src/corners.ts');
const { CHAISE_SIDES } = await vite.ssrLoadModule('/src/sofashape.ts');
const { guessLike } = await vite.ssrLoadModule('/src/myitems.ts');
const { pointInPoly } = await vite.ssrLoadModule('/src/model.ts');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.2 });
const room = (...furniture) => ({ height: 2.5, openings: [], rooms: [], furniture, walls: [wall('n', 0, 0, 5, 0), wall('e', 5, 0, 5, 4), wall('s', 5, 4, 0, 4), wall('w', 0, 4, 0, 0)] });
const KINDS = ['sofa-corner', ...CHAISE_SIDES.map(([k]) => k)];

test('a click in any corner of the room puts a corner sofa in it', () => {
  const d = DEF['sofa-corner'];
  for (const [x, y, rot] of [[0.1, 0.1, 0], [4.9, 0.1, 90], [4.9, 3.9, 180], [0.1, 3.9, 270]]) {
    const p = lineUp(room(), d, { x, y }, placeReach(d));
    assert.equal(p?.rot, rot);
    const a = (rot * Math.PI) / 180, u = -d.w / 2, v = -d.d / 2;
    assert.ok(Math.hypot(p.x + u * Math.cos(a) - v * Math.sin(a) - x, p.y + u * Math.sin(a) + v * Math.cos(a) - y) < 0.01);
  }
});
test('a sofa with a chaise stands free, like a straight one', () => assert.ok(!linesUp('sofa-chaise-left') && !linesUp('sofa-chaise-right')));
test('the chaise is on the side it is named after, and the floor inside the L is free', () => {
  const covers = (kind, x, y) => pointInPoly({ x, y }, footprint({ kind, w: 2.5, d: 1.6 }));
  assert.ok(covers('sofa-chaise-left', -1, 0.7) && !covers('sofa-chaise-left', 1, 0.7));
  assert.ok(covers('sofa-chaise-right', 1, 0.7) && !covers('sofa-chaise-right', -1, 0.7));
  assert.ok(covers('sofa-corner', -1, 0.7) && !covers('sofa-corner', 1, 0.7));
  assert.equal(footprint({ kind: 'sofa', w: 2.2, d: 0.9 }), null);
});
test('every symbol can be drawn in any size', () => {
  for (const k of KINDS) for (const [w, d] of [[2.6, 2.1], [4, 1], [0.1, 0.1]]) assert.doesNotMatch(symbol2D(k, w, d), /NaN|Infinity|="-0?\.?\d*" height="-/);
});
test('sofas from a shop link are drawn in their shape', () => {
  for (const [name, kind] of [['Hjørnesofa, grå', 'sofa-corner'], ['Sofa med chaiselong højrevendt', 'sofa-chaise-right'], ['3-seat sofa with chaise longue', 'sofa-chaise-left'], ['Sofa, bright grey', 'sofa'], ['Sofabord', 'coffee-table'], ['Sovesofa', 'sofa-bed']]) assert.equal(guessLike(name), kind, name);
});
