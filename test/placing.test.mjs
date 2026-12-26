// Putting new pieces where the pointer aims in 3D (src/placing.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const pen = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 1 }) : /Image/.test(String(k)) ? (w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }) : () => pen), set: () => true });
const el = () => ({ style: {}, width: 1, height: 1, getContext: () => pen, addEventListener() {}, removeEventListener() {} });
globalThis.document ??= { createElement: el, createElementNS: el };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { DEF, symbol2D } = await vite.ssrLoadModule('/src/furniture.ts');
const { addPiece, holdPoint, newPiece, pieceAt } = await vite.ssrLoadModule('/src/placing.ts');
const { WallStop } = await vite.ssrLoadModule('/src/collide.ts');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.2, exterior: true });
/** A room of 6 x 4 m with a window in the top wall. */
const floor = () => ({
  id: 'f', name: '', height: 2.6, furniture: [],
  walls: [wall('t', 0, 0, 6, 0), wall('r', 6, 0, 6, 4), wall('b', 6, 4, 0, 4), wall('l', 0, 4, 0, 0)],
  openings: [{ id: 'w1', wallId: 't', t: 0.6, width: 1.6, kind: 'window', sill: 0.9, height: 1.2 }],
  rooms: [{ id: 'k', name: '', type: 'living', poly: [[0.1, 0.1], [5.9, 0.1], [5.9, 3.9], [0.1, 3.9]].map(([x, y]) => ({ x, y })) }],
});
/** From the eye at (3, 3) to a point. */
const to = (x, y, up) => ({ x: 3, y: 3, up: 1.45, dx: x - 3, dy: y - 3, du: up - 1.45 });
const top = (x, t) => ({ t, p: { x, y: 0.1 }, n: { x: 0, y: 1 } });
const near = (a, b, by = 0.03) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

test('a free-standing piece goes where the floor is aimed at, its front to the eye', () => {
  const a = pieceAt(floor(), 'coffee-table', undefined, to(3, 1.5, 0), null);
  near(a.x, 3); near(a.y, 1.5); assert.equal(a.rot, 0);
  assert.equal(pieceAt(floor(), 'coffee-table', undefined, { ...to(3, 1.5, 0), y: 0.5, dy: 1 }, null).rot, 180);
});

test('aimed at a wall it stands in front of it, not in it', () => {
  const f = floor(), a = pieceAt(f, 'dining-table', undefined, to(3, 0.1, 1.2), top(3, 1));
  assert.ok(!new WallStop(f).hits(a));
  near(a.y, 0.1 + a.d / 2, 0.06); near(a.x, 3);
});

test('what belongs on a wall hangs on the one aimed at', () => {
  const a = pieceAt(floor(), 'wall-art', undefined, to(1, 0.1, 1.6), top(1, 1));
  near(a.x, 1); near(a.y, 0.1 + a.d / 2); assert.equal(a.rot, 0);
});

test('a curtain takes the size of the window aimed at', () => {
  const a = pieceAt(floor(), 'curtains', undefined, to(3.6, 0.1, 1.5), top(3.6, 1));
  near(a.x, 3.6); assert.ok(a.w >= 1.6);
});

test('a small thing goes on the table aimed at, and stays there', () => {
  const f = floor(), table = newPiece(f, 'dining-table', undefined, { x: 3, y: 1.5 });
  addPiece(f, table);
  const h = table.h ?? DEF['dining-table'].h, a = pieceAt(f, 'cactus', undefined, to(3, 1.5, h), null);
  near(a.z, h); near(a.x, 3);
  addPiece(f, a);
  near(f.furniture.at(-1).z, h);
});

test('a lamp is aimed at the ceiling; nothing goes outside the rooms, unless that is allowed', () => {
  const a = pieceAt(floor(), 'pendant', undefined, to(4, 2, 2.6), null);
  near(a.x, 4); near(a.y, 2);
  assert.equal(pieceAt(floor(), 'coffee-table', undefined, to(3, -3, 0), null), null);
  assert.ok(pieceAt(floor(), 'coffee-table', undefined, to(3, -3, 0), null, true));
  assert.equal(pieceAt(floor(), 'coffee-table', undefined, to(3, 0, 2.5), null), null);
});

test('a dryer goes on the washer whose top is aimed at', () => {
  const f = floor(), washer = newPiece(f, 'washer', undefined, { x: 3, y: 1.5 });
  addPiece(f, washer);
  const h = DEF.washer.h, a = pieceAt(f, 'dryer', undefined, to(washer.x, washer.y, h), null);
  near(a.z, h); near(a.x, washer.x); near(a.y, washer.y);
  addPiece(f, a);
  near(f.furniture.at(-1).z, h);
});

test('a piece is held by a spot one looks down on, however high it is taken', () => {
  const eye = { x: 0, y: 1.45, z: 0 }, down = (p) => (eye.y - p.y) / Math.hypot(p.x, p.z);
  // the top of a wardrobe and a bike on the wall, both above the eye: the spot is right under, where the pointer can go over it
  for (const y of [1.44, 1.9, 2.4]) {
    const p = holdPoint(eye, { x: 2, y, z: 1 }, 0);
    assert.deepEqual([p.x, p.z], [2, 1]);
    assert.ok(down(p) > 0.3, `${y}: ${down(p)}`);
  }
  // low things are held where they are taken, and nothing below the floor
  assert.equal(holdPoint(eye, { x: 2, y: 0.4, z: 0 }, 0).y, 0.4);
  assert.equal(holdPoint(eye, { x: 9, y: 2, z: 0 }, 0).y, 0);
  // what is right before the eye still follows
  assert.equal(holdPoint(eye, { x: 0.1, y: 1.4, z: 0 }, 0).x, 1);
});
