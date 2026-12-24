// Floors, attached walls and openings when a wall is moved (src/wallmove.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { WallMove, clearances } = await vite.ssrLoadModule('/src/wallmove.ts');
const { polyArea } = await vite.ssrLoadModule('/src/model.ts');

const wall = (id, ax, ay, bx, by, thickness) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness, exterior: thickness > 0.1 });
const room = (id, ...pts) => ({ id, name: id, type: 'other', poly: pts.map(([x, y]) => ({ x, y })) });
/** A living room with a toilet (2.5 × 1.2 m) in its corner. */
const plan = () => ({
  id: 'f', name: '', height: 2.6, furniture: [],
  walls: [
    wall('top', -0.1, -0.1, 5.25, -0.1, 0.2), wall('right', 5.25, -0.1, 5.25, 6, 0.2), wall('bottom', -0.1, 6, 5.25, 6, 0.2), wall('left', -0.1, -0.1, -0.1, 6, 0.2),
    wall('n', -0.1, 4.65, 2.55, 4.65, 0.1), wall('e', 2.55, 4.65, 2.55, 6, 0.1),
  ],
  openings: [{ id: 'door', wallId: 'top', t: 0.5, width: 1, kind: 'door' }],
  rooms: [
    room('living', [0, 0], [5.15, 0], [5.15, 5.9], [2.6, 5.9], [2.6, 4.6], [0, 4.6]),
    room('toilet', [0, 4.7], [2.5, 4.7], [2.5, 5.9], [0, 5.9]),
  ],
});
/** Move a wall and the corners it shares, as the plan does. */
function drag(f, id, dx, dy) {
  const w = f.walls.find((x) => x.id === id), at = [{ ...w.a }, { ...w.b }];
  const ends = f.walls.flatMap((o) => ['a', 'b'].filter((k) => at.some((p) => Math.hypot(o[k].x - p.x, o[k].y - p.y) < 1e-3)).map((end) => ({ w: o, end, orig: { ...o[end] } })));
  const move = new WallMove(f, ends);
  const to = (x, y) => { for (const e of ends) e.w[e.end] = { x: e.orig.x + x, y: e.orig.y + y }; move.follow(); };
  to(dx, dy);
  return to;
}
const area = (f, id) => +polyArea(f.rooms.find((r) => r.id === id).poly).toFixed(3);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-3, `${a} ≈ ${b}`);

test('both floors follow a wall between two rooms, and come back', () => {
  const f = plan(), before = JSON.stringify(f.rooms);
  const to = drag(f, 'e', 0.5, 0);
  near(area(f, 'toilet'), 3 * 1.2);
  near(area(f, 'living'), 5.15 * 5.9 - 3.1 * 1.3);
  assert.deepEqual(f.rooms.map((r) => r.poly.length), [6, 4]);
  to(0, 0);
  assert.equal(JSON.stringify(f.rooms), before);
});
test('walls that end against a moved wall stay attached, openings stay in place', () => {
  const f = plan();
  drag(f, 'bottom', 0, 1);
  near(f.walls.find((w) => w.id === 'e').b.y, 7);
  near(area(f, 'toilet'), 2.5 * 2.2);
  const g = plan();
  drag(g, 'left', -1, 0);
  near(g.walls.find((w) => w.id === 'n').a.x, -1.1);
  near(area(g, 'toilet'), 3.5 * 1.2);
  near(g.openings[0].t * 6.35 - 1.1, 0.5 * 5.35 - 0.1);
});
test('a floor along several pieces of one straight wall follows the piece that moves', () => {
  const f = plan();
  f.walls = f.walls.filter((w) => w.id !== 'bottom');
  f.walls.push(wall('b1', -0.1, 6, 2.55, 6, 0.2), wall('b2', 2.55, 6, 5.25, 6, 0.2));
  drag(f, 'e', 0.4, 0);
  near(area(f, 'toilet'), 2.9 * 1.2);
  near(area(f, 'living'), 5.15 * 5.9 - 3 * 1.3);
});
// the floor is then found again from the walls, to about 5 cm
test('a wall dragged past the far side leaves a valid floor', () => {
  const f = plan();
  drag(f, 'e', 3.5, 0);
  for (const r of f.rooms) assert.ok(r.poly.length >= 3 && r.poly.every((p) => Number.isFinite(p.x + p.y)));
  assert.ok(Math.abs(area(f, 'living') - 5.15 * 4.6) < 1.1, String(area(f, 'living')));
});
test('floors left behind by an earlier move go back to their wall', () => {
  for (const by of [-0.1, 0.2]) {
    const f = plan();
    f.walls.find((w) => w.id === 'n').b.x += by;
    for (const end of ['a', 'b']) f.walls.find((w) => w.id === 'e')[end].x += by;
    drag(f, 'e', 0.3, 0);
    near(area(f, 'toilet'), (2.8 + by) * 1.2);
    near(area(f, 'living'), 5.15 * 5.9 - (2.9 + by) * 1.3);
  }
});
test('free distance on both sides of a wall', () => {
  const f = plan(), c = clearances(f, f.walls.find((w) => w.id === 'e'));
  assert.deepEqual(c.map((x) => +x.d.toFixed(3)).sort(), [2.5, 2.55]);
});
