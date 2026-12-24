// Kitchen units line up along walls, in corners and next to each other (src/unitsnap.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { lineUp, nextTo, setWidth } = await vite.ssrLoadModule('/src/unitsnap.ts');
const { DEF } = await vite.ssrLoadModule('/src/furniture.ts');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.2 });
/** A 4 × 3 m room (between wall faces 0.1 and 3.9 / 2.9). */
const room = (...furniture) => ({ height: 2.5, openings: [], rooms: [], furniture, walls: [wall('n', 0, 0, 4, 0), wall('e', 4, 0, 4, 3), wall('s', 4, 3, 0, 3), wall('w', 0, 3, 0, 0)] });
const unit = (kind, x, y, rot = 0, more = {}) => ({ id: `${kind}${x}`, kind, x, y, rot, w: DEF[kind].w, d: DEF[kind].d, ...more });
const put = (f, kind, x, y, reach = 0.9) => lineUp(f, DEF[kind], { x, y }, reach);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.002, `${msg ?? ''} ${a} ≈ ${b}`);

test('the back goes against each wall, facing the room', () => {
  for (const [x, y, rot, ax, v] of [[2, 0.6, 0, 'y', 0.415], [2, 2.4, 180, 'y', 2.585], [0.6, 1.5, 270, 'x', 0.415], [3.4, 1.5, 90, 'x', 3.585]]) {
    const p = put(room(), 'unit-base', x, y);
    assert.equal(p.rot, rot); near(p[ax], v);
  }
  assert.equal(put(room(), 'unit-base', 2, 1.5, 0.3), null, 'free in the middle of the room');
});
test('a unit closes up to the corner and to its neighbour', () => {
  const first = put(room(), 'unit-base', 0.5, 0.45);
  near(first.x, 0.105 + 0.3);
  const f = room(unit('unit-base', first.x, first.y));
  near(put(f, 'unit-drawers', 1.08, 0.4).x, first.x + 0.6);
  near(put(f, 'unit-drawers', 0.75, 0.4).x, first.x + 0.6, 'pushed off its neighbour');
});
test('wall units hang over base units, not beside them', () => {
  const f = room(unit('unit-base', 2, 0.415));
  near(put(f, 'unit-wall', 2, 0.3).x, 2);
  const t = room(unit('unit-larder', 2, 0.415));
  near(put(t, 'unit-wall', 2.4, 0.3).x, 2.6, 'a tall unit is in the way');
});
test('a hood centres over the hob', () => near(put(room(unit('unit-oven', 2, 0.415)), 'unit-hood', 2.07, 0.3).x, 2));
test('an under-counter fridge closes the row, with a wall cabinet over it', () => {
  const f = room(unit('unit-oven', 2, 0.415), unit('unit-wall', 2.6, 0.28));
  const p = put(f, 'unit-fridge', 2.66, 0.4); near(p.x, 2.6); near(p.y, 0.415);
});
test('nothing is put behind the wall when the row is full', () => {
  const f = room(unit('unit-larder', 1.4, 0.415), unit('unit-larder', 2.3, 0.415));
  const p = put(f, 'unit-wall', 1.85, 0.3); assert.ok(!p || p.y > 0.1, JSON.stringify(p));
});
test('a worktop goes over a dishwasher', () => near(put(room(unit('dishwasher', 2, 0.405)), 'unit-worktop', 2, 0.4).x, 2));
test('a corner unit fits each corner of the room', () => {
  for (const [x, y, rot] of [[0.6, 0.6, 0], [3.4, 0.6, 90], [3.4, 2.4, 180], [0.6, 2.4, 270]]) {
    const p = put(room(), 'unit-corner', x, y);
    assert.equal(p.rot, rot, `${x},${y}`);
    near(Math.abs(p.x - 2), 1.895 - 0.475); near(Math.abs(p.y - 1.5), 1.395 - 0.475);
  }
});
test('units on an island stand side by side and back to back', () => {
  const f = room(unit('unit-base', 2, 1.4));
  let p = put(f, 'unit-base', 2.7, 1.45, 0.3); near(p.x, 2.6); near(p.y, 1.4); assert.equal(p.rot, 0);
  p = put(f, 'unit-base', 2.05, 0.95, 0.3) ; assert.equal(p.rot, 180); near(p.y, 0.78);
});
test('a copy goes to the right, or to the left when that is taken', () => {
  const a = unit('unit-base', 2, 0.415), b = unit('unit-base', 2.6, 0.415);
  near(nextTo(room(a), a).x, 2.6); near(nextTo(room(a, b), a).x, 1.4);
  assert.equal(nextTo(room(a), unit('sofa', 1, 1)), null);
});
test('a new width leaves the left side in place, clear of the neighbours', () => {
  const a = unit('unit-base', 2, 0.415), b = unit('unit-base', 2.6, 0.415), f = room(a, b);
  setWidth(f, a, 0.4); near(a.x - 0.2, 1.7, 'left side stays');
  setWidth(f, a, 0.8); near(a.x + 0.4, 2.3, 'pushed off its neighbour');
  setWidth(f, b, 0.8); near(b.x - 0.4, 2.3); near(b.y, 0.415);
});
