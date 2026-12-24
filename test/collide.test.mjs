// Walls stop furniture, until it is dragged on into another room (src/collide.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { moveItem, WallStop } = await vite.ssrLoadModule('/src/collide.ts');

const wall = (id, ax, ay, bx, by, thickness) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness, exterior: thickness > 0.1 });
const rect = (id, x0, y0, x1, y1) => ({ id, name: id, type: 'other', poly: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] });
/** A 4 m room, a 0.1 m wall at x = 4 and, right of it, a room 0.7 m wide. */
const plan = () => ({
  id: 'f', name: '', height: 2.6, furniture: [], openings: [],
  walls: [wall('t', 0, 0, 4.8, 0, 0.1), wall('r', 4.8, 0, 4.8, 4, 0.1), wall('b', 4.8, 4, 0, 4, 0.1), wall('l', 0, 4, 0, 0, 0.1), wall('m', 4, 0, 4, 4, 0.1)],
  rooms: [rect('big', 0.05, 0.05, 3.95, 3.95), rect('small', 4.05, 0.05, 4.75, 3.95)],
});
const unit = (x, y = 2) => ({ id: 'u', kind: 'dresser', x, y, w: 0.6, d: 0.6, rot: 0 });
/** Drags in 5 cm steps, as the pointer does; returns the item and whether a wall holds it. */
function drag(f, fu, x) {
  const stop = new WallStop(f), dir = Math.sign(x - fu.x);
  let blocked = false;
  for (let px = fu.x; (x - px) * dir > 1e-6;) { px += 0.05 * dir; blocked = moveItem(stop, fu, { x: px, y: fu.y }); }
  return { x: fu.x, blocked };
}

test('a wall stops an item that is pushed against it', () => {
  const r = drag(plan(), unit(2), 4);
  assert.ok(r.blocked);
  assert.ok(Math.abs(r.x - 3.65) < 0.005, `${r.x}`);
});

test('dragged on, the item hops into the next room, also a tight one, and back', () => {
  const f = plan(), fu = unit(2);
  const r = drag(f, fu, 4.3);
  assert.ok(r.x >= 4.35 && r.x <= 4.45, `${r.x}`);
  assert.equal(new WallStop(f).hits(fu), false);
  assert.ok(drag(f, fu, 3.5).x < 3.65);
});

test('rooms that are only closed in by walls count too', () => {
  assert.ok(drag({ ...plan(), rooms: [] }, unit(2), 4.4).x > 4.3);
});

test('an item never hops out of the house', () => {
  const r = drag(plan(), unit(2), -3);
  assert.ok(r.blocked);
  assert.ok(Math.abs(r.x - 0.35) < 0.005, `${r.x}`);
});
