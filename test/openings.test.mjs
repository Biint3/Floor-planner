// Dragging doors and windows along and between walls (src/openings.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { OpeningMove, newOpening } = await vite.ssrLoadModule('/src/openings.ts');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.1, exterior: false });
/** A 4 × 3 m room; the top wall runs on to the right in a second piece, and a 0.6 m stub stands beyond it. */
const plan = () => ({
  id: 'f', name: '', height: 2.6, furniture: [], rooms: [],
  walls: [wall('top', 0, 0, 4, 0), wall('right', 4, 0, 4, 3), wall('bottom', 0, 3, 4, 3), wall('left', 0, 0, 0, 3), wall('top2', 8, 0, 4, 0), wall('stub', 6, 2, 6.6, 2)],
  openings: [{ id: 'door', wallId: 'top', t: 0.5, width: 0.9, kind: 'door', hinge: 'a', side: 1 }],
});
const start = (f) => { const o = f.openings[0]; const m = new OpeningMove(f, o, { x: 2.1, y: 0 }); return { o, to: (x, y) => m.to({ x, y }, 0.2, 0.05) }; };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≈ ${b}`);

test('slides along its own wall from where it was grabbed', () => {
  const { o, to } = start(plan());
  to(2.6, 0.1); assert.equal(o.wallId, 'top'); near(o.t * 4, 2.5);
});

test('hops to the wall the pointer is nearest to, opening into the room, and back as it was', () => {
  const f = plan(), { o, to } = start(f);
  to(3.8, 1.5); assert.equal(o.wallId, 'right'); near(o.t * 3, 1.5);
  assert.equal(o.side, 1); assert.equal(o.hinge, 'a');
  to(2, 2.9); assert.equal(o.wallId, 'bottom'); near(o.t * 4, 2);
  assert.equal(o.side, -1); assert.equal(o.hinge, 'b');
  to(2, 0); assert.equal(o.wallId, 'top'); assert.equal(o.side, 1); assert.equal(o.hinge, 'a');
});

test('keeps opening the same way on the next piece of the same line', () => {
  const { o, to } = start(plan());
  to(6, 0.02); assert.equal(o.wallId, 'top2');
  // this piece is drawn the other way round
  assert.equal(o.side, -1); assert.equal(o.hinge, 'b');
});

test('stays clear of corners and other openings, and skips walls that are too short', () => {
  const f = plan(), { o, to } = start(f);
  f.openings.push({ id: 'win', wallId: 'right', t: 0.5, width: 1, kind: 'window' });
  to(4, 1.7); assert.equal(o.wallId, 'right'); near(o.t * 3, 2.45); // past the window (2.0), before the corner (2.95)
  to(6.3, 2); assert.notEqual(o.wallId, 'stub');
});

test('a new door opens towards the click and narrows to fit, or is refused', () => {
  const f = plan(), w = (id) => f.walls.find((x) => x.id === id);
  assert.equal(newOpening(f, w('bottom'), { x: 1, y: 2.98 }, 'door', 'n').side, -1);
  assert.equal(newOpening(f, w('stub'), { x: 6.3, y: 2 }, 'door', 'n').width, 0.6);
  f.openings.push({ id: 'x', wallId: 'stub', t: 0.5, width: 0.4, kind: 'gap' });
  assert.equal(newOpening(f, w('stub'), { x: 6.3, y: 2 }, 'door', 'n'), null);
});
