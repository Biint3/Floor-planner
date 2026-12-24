// A wall-facing table goes with its back against the wall near it (src/wallsnap.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { backToWall } = await vite.ssrLoadModule('/src/wallsnap.ts');
const { WallStop } = await vite.ssrLoadModule('/src/collide.ts');
const { symbol2D } = await vite.ssrLoadModule('/src/furniture.ts');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.1, exterior: true });
/** A room of 4 x 4 m, measured to the middle of its walls. */
const f = { id: 'f', name: '', height: 2.6, furniture: [], openings: [], rooms: [], walls: [wall('t', 0, 0, 4, 0), wall('r', 4, 0, 4, 4), wall('b', 4, 4, 0, 4), wall('l', 0, 4, 0, 0)] };
const stop = new WallStop(f);
const table = (x, y, rot = 0) => ({ x, y, w: 1.4, d: 0.7, rot });
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.011, `${a} is not ${b}`);

test('near a wall it turns its back to it and stands against it', () => {
  for (const [at, x, y, rot] of [[table(2, 0.5), 2, 0.405, 0], [table(3.2, 2), 3.595, 2, 90], [table(2, 3.5), 2, 3.595, 180], [table(0.8, 2), 0.405, 2, 270]]) {
    const to = backToWall(f, stop, at);
    near(to.x, x); near(to.y, y); assert.equal(to.rot, rot);
  }
});
test('away from the walls it is left alone', () => {
  assert.equal(backToWall(f, stop, table(2, 2)), null);
  assert.equal(backToWall(f, stop, table(2, 0.7)), null);
});
test('in a corner it stays out of the other wall', () => {
  const to = backToWall(f, stop, table(0.5, 0.3), true);
  assert.equal(to.rot, 0);
  near(to.x, 0.75);
  assert.equal(stop.hits({ ...table(0, 0), ...to }), false);
});
test('it has chairs on one side only, however long it is', () => {
  const chairs = (kind, w) => symbol2D(kind, w, 0.7).match(/class="m-chair"/g).length;
  assert.equal(chairs('dining-table', 1.4), 4);
  assert.equal(chairs('dining-wall', 1.4), 2);
  assert.equal(chairs('dining-wall', 2), 3);
});
