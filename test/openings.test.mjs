// Dragging doors and windows along and between walls (src/openings.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { OpeningResize, OpeningMove, newOpening, changeKind, resizeOpening } = await vite.ssrLoadModule('/src/openings.ts');

const { TYPES, designsFor, leafParts, sashes, isGlazed, openingSpan } = await vite.ssrLoadModule('/src/joinery.ts');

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

test('changing type keeps a door\'s look, and drops a window\'s sizes', () => {
  const f = plan(), o = f.openings[0];
  o.style = 'shaker'; o.mat = 'oak'; o.color = '#c69a66';
  changeKind(f, o, 'double'); assert.equal(o.style, 'shaker'); near(o.width, 1.4);
  changeKind(f, o, 'window'); assert.equal(o.color, undefined); assert.deepEqual(openingSpan(o, 2.6), [0.9, 2.1]);
  changeKind(f, o, 'door'); assert.equal(o.height, undefined); assert.deepEqual(openingSpan(o, 2.6), [0, 2.1]); near(o.width, 0.9);
});

test('a sliding door goes to the end of the wall that has space', () => {
  const f = plan(), o = f.openings[0];
  o.t = 0.15; changeKind(f, o, 'barn'); assert.equal(o.hinge, 'b');
});

test('a wider opening stays on its wall', () => {
  const f = plan(), o = f.openings[0];
  o.t = 0.8; resizeOpening(f, o, 2); near(o.width, 2); near(o.t * 4 + 1, 3.95);
  resizeOpening(f, o, 9); near(o.width, 3.9);
});

test('every design fits inside its door or window', () => {
  for (const { kind, width } of TYPES) for (const { id } of designsFor(kind)) {
    const parts = kind === 'window' || kind === 'slider' ? sashes(kind, id, width, 1.2) : leafParts(id, width, 2.05);
    const h = kind === 'window' || kind === 'slider' ? 1.2 : 2.05;
    assert.ok(parts.length, `${kind} ${id}`);
    for (const p of parts) assert.ok(p.x > -1e-6 && p.y > -1e-6 && p.x + p.w < width + 1e-6 && p.y + p.h < h + 1e-6, `${kind} ${id} ${JSON.stringify(p)}`);
  }
  assert.ok(isGlazed({ kind: 'door', style: 'glazed' })); assert.ok(!isGlazed({ kind: 'door' }));
});

test('dragging an end changes the width and leaves the other end in place', () => {
  const f = plan(), o = f.openings[0]; // from 1.55 to 2.45 on a 4 m wall
  const b = new OpeningResize(f, o, 'b', { x: 2.47, y: 0 });
  b.to({ x: 2.68, y: 0.5 }, 0.05); near(o.width, 1.1); near(o.t * 4 - o.width / 2, 1.55);
  b.to({ x: 9, y: 0 }, 0.05); near(o.width, 1.25); // the widest a hinged door gets
  b.to({ x: 0, y: 0 }, 0.05); near(o.width, 0.5); near(o.t * 4 - o.width / 2, 1.55);
});

test('an end stops at the corner and at the next opening', () => {
  const f = plan(), o = f.openings[0]; o.kind = 'window';
  f.openings.push({ id: 'win', wallId: 'top', t: 0.75, width: 1, kind: 'window' });
  new OpeningResize(f, o, 'b', { x: 2.45, y: 0 }).to({ x: 3.5, y: 0 }, 0.05); near(o.t * 4 + o.width / 2, 2.5);
  new OpeningResize(f, o, 'a', { x: 1.55, y: 0 }).to({ x: -1, y: 0 }, 0.05); near(o.t * 4 - o.width / 2, 0.05); near(o.t * 4 + o.width / 2, 2.5);
});
