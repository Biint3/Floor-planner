// Corner wardrobes (src/wardrobes.ts) and how they go into a corner (src/unitsnap.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { lineUp } = await vite.ssrLoadModule('/src/unitsnap.ts');
const { DEF, symbol2D } = await vite.ssrLoadModule('/src/furniture.ts');
const { isCornerWardrobe } = await vite.ssrLoadModule('/src/wardrobes.ts');
const { footprint, placeReach, resizeInCorner } = await vite.ssrLoadModule('/src/corners.ts');
const { guessLike } = await vite.ssrLoadModule('/src/myitems.ts');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.2 });
/** A 5 × 4 m room (between wall faces 0.1 and 4.9 / 3.9). */
const room = (...furniture) => ({ height: 2.5, openings: [], rooms: [], furniture, walls: [wall('n', 0, 0, 5, 0), wall('e', 5, 0, 5, 4), wall('s', 5, 4, 0, 4), wall('w', 0, 4, 0, 0)] });
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.002, `${msg ?? ''} ${a} ≈ ${b}`);
/** Where a point of the piece's own frame is in the room. */
const at = (p, u, v) => { const a = (p.rot * Math.PI) / 180; return [p.x + u * Math.cos(a) - v * Math.sin(a), p.y + u * Math.sin(a) + v * Math.cos(a)]; };
const KINDS = Object.keys(DEF).filter(isCornerWardrobe);

test('a click in any corner of the room puts each of them in it', () => {
  assert.equal(KINDS.length, 4);
  for (const kind of KINDS) for (const [x, y, rot] of [[0.1, 0.1, 0], [4.9, 0.1, 90], [4.9, 3.9, 180], [0.1, 3.9, 270]]) {
    const d = DEF[kind], p = lineUp(room(), d, { x, y }, placeReach(d)), msg = `${kind} at ${x},${y}`;
    assert.equal(p?.rot, rot, msg);
    const [cx, cy] = at(p, -d.w / 2, -d.d / 2);
    assert.ok(Math.abs(cx - x) < 0.007 && Math.abs(cy - y) < 0.007, msg);
  }
});
test('other sides leave it in its corner', () => {
  for (const rot of [0, 90, 180, 270]) {
    const f = { x: 2, y: 2, w: 1.6, d: 1.1, rot }, was = at(f, -0.8, -0.55);
    resizeInCorner(f, f.d, f.w);
    assert.deepEqual([f.w, f.d], [1.1, 1.6]);
    at(f, -0.55, -0.8).forEach((v, i) => near(v, was[i], `${rot}`));
  }
});
test('it closes up to a wardrobe, and ignores kitchen units', () => {
  const next = (kind) => lineUp(room({ id: 'a', kind, x: 1, y: 0.405, w: 1.2, d: 0.6, rot: 0 }), DEF['wardrobe-angled'], { x: 2.12, y: 0.6 }, 0.3);
  near(next('wardrobe').x, 1.6 + 0.475); near(next('unit-base').x, 2.12);
});
test('the floor inside the L is free, and every symbol can be drawn', () => {
  assert.equal(footprint({ kind: 'wardrobe', w: 1.2, d: 0.6 }), null);
  assert.deepEqual(footprint({ kind: 'wardrobe-corner', w: 1.6, d: 1.1 }).length, 6);
  assert.deepEqual(footprint({ kind: 'wardrobe-angled', w: 0.95, d: 0.95 }).length, 5);
  for (const kind of KINDS) for (const [w, d] of [[1.6, 1.1], [0.95, 2.6], [0.1, 0.1]]) assert.doesNotMatch(symbol2D(kind, w, d), /NaN|Infinity/);
});
test('a corner wardrobe from a shop link is drawn as one', () => assert.equal(guessLike('PAX hjørnegarderobe, hvid'), 'wardrobe-corner'));
