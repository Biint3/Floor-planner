// Selecting several things with a box, and moving, turning, copying and deleting them (src/selection.ts, src/groupmove.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { inBox, selectionOf, toggled } = await vite.ssrLoadModule('/src/selection.ts');
const { GroupMove, turnGroup, copyGroup, deleteGroup } = await vite.ssrLoadModule('/src/groupmove.ts');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.1, exterior: false });
const piece = (id, x, y, kind = 'nightstand') => ({ id, kind, x, y, w: 0.4, d: 0.4, rot: 0, bare: true });
/** Two rooms of 4 × 4 m side by side, with a wall between them. */
const plan = () => ({
  id: 'f', name: '', height: 2.6,
  walls: [wall('top', 0, 0, 4, 0), wall('top2', 4, 0, 8, 0), wall('mid', 4, 0, 4, 4), wall('left', 0, 0, 0, 4), wall('right', 8, 0, 8, 4), wall('bottom', 0, 4, 4, 4), wall('bottom2', 4, 4, 8, 4)],
  openings: [{ id: 'win', wallId: 'top', t: 0.25, width: 1, kind: 'window' }, { id: 'win2', wallId: 'top', t: 0.75, width: 1, kind: 'window' }],
  rooms: [['one', 0.05, 3.95], ['two', 4.05, 7.95]].map(([id, a, b]) => ({ id, name: id, type: 'other', poly: [{ x: a, y: 0.05 }, { x: b, y: 0.05 }, { x: b, y: 3.95 }, { x: a, y: 3.95 }] })),
  furniture: [piece('a', 1, 1), piece('b', 2, 1), piece('c', 6, 1)],
});
const ids = (r) => r.map((x) => x.id).sort();
const refs = (type, ...list) => list.map((id) => ({ type, id }));
const by = (f, list, id) => f[list].find((x) => x.id === id);
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.002, `${a} is not ${b}`);

test('a box takes in what is completely inside, and a floor only with its walls', () => {
  const f = plan();
  assert.deepEqual(ids(inBox(f, { x: 2.5, y: 2 }, { x: 0.5, y: 0.5 })), ['a', 'b']);
  assert.deepEqual(ids(inBox(f, { x: 0.5, y: 0.5 }, { x: 2, y: 2 })), ['a']);
  // just inside the walls: the floor is in the box, but stays out
  assert.deepEqual(ids(inBox(f, { x: 0.02, y: 0.02 }, { x: 3.98, y: 3.98 })), ['a', 'b']);
  assert.deepEqual(ids(inBox(f, { x: -1, y: -1 }, { x: 4.2, y: 5 })), ['a', 'b', 'bottom', 'left', 'mid', 'one', 'top', 'win', 'win2']);
  assert.ok(!inBox(f, { x: -1, y: -1 }, { x: 9, y: 9 }, false).some((r) => r.type === 'furniture'));
});

test('one thing left is an ordinary selection again', () => {
  const two = refs('furniture', 'a', 'b');
  assert.equal(selectionOf(two).type, 'many');
  assert.deepEqual(selectionOf(toggled(two, two[0])), two[1]);
  assert.equal(selectionOf([]), null);
});

test('furniture keeps its arrangement and stops at walls together', () => {
  const f = plan(), m = new GroupMove(f, refs('furniture', 'a', 'b'));
  assert.equal(m.to({ x: 0.5, y: 1 }), null);
  assert.deepEqual([by(f, 'furniture', 'a').x, by(f, 'furniture', 'b').x, by(f, 'furniture', 'a').y], [1.5, 2.5, 2]);
  // the wall holds b back, and a with it; both still go down along it
  assert.equal(m.to({ x: 1.85, y: 1.5 }), 'b');
  close(by(f, 'furniture', 'b').x, 3.75); close(by(f, 'furniture', 'a').x, 2.75);
  close(by(f, 'furniture', 'a').y, 2.5);
  // over the wall once both fit there
  assert.equal(m.to({ x: 4, y: 1.5 }), null);
  assert.equal(by(f, 'furniture', 'a').x, 5);
  m.to({ x: 0, y: 0 });
  assert.equal(by(f, 'furniture', 'a').x, 1);
});

test('walls take their corners, openings, floors and the furniture along', () => {
  const f = plan(), m = new GroupMove(f, [...refs('wall', 'top', 'top2'), ...refs('opening', 'win'), ...refs('furniture', 'a')]);
  m.to({ x: 0.7, y: -1 });
  assert.deepEqual(by(f, 'walls', 'top').a, { x: 0, y: -1 }); // only across: the side walls stay straight
  assert.deepEqual(by(f, 'walls', 'mid').a, { x: 4, y: -1 });
  close(by(f, 'rooms', 'one').poly[0].y, -0.95);
  close(by(f, 'openings', 'win').t, 0.25);
  assert.deepEqual([by(f, 'furniture', 'a').x, by(f, 'furniture', 'a').y], [1, 0]);
});

test('the whole floor moves as it is', () => {
  const f = plan(), was = plan(), all = inBox(f, { x: -9, y: -9 }, { x: 99, y: 99 });
  assert.equal(all.length, 14);
  new GroupMove(f, all).to({ x: 2, y: 3 });
  f.rooms.forEach((r, i) => r.poly.forEach((p, k) => { close(p.x, was.rooms[i].poly[k].x + 2); close(p.y, was.rooms[i].poly[k].y + 3); }));
  assert.deepEqual(by(f, 'walls', 'right').b, { x: 10, y: 7 });
  close(by(f, 'openings', 'win2').t, 0.75);
});

test('doors and windows slide along a wall that stays, clear of the others', () => {
  const f = plan();
  new GroupMove(f, refs('opening', 'win')).to({ x: 5, y: 1 });
  close(by(f, 'openings', 'win').t * 4, 2); // up to the other window
  const g = plan();
  new GroupMove(g, refs('opening', 'win', 'win2')).to({ x: 0.3, y: 1 });
  close(by(g, 'openings', 'win').t * 4, 1.3); close(by(g, 'openings', 'win2').t * 4, 3.3);
});

test('a floor alone stays between its walls', () => {
  assert.equal(new GroupMove(plan(), refs('room', 'one')).canMove, false);
});

test('what stands on a piece goes along, and stays when the piece is deleted', () => {
  const f = plan();
  f.furniture.push({ id: 'vase', kind: 'vase', x: 1.1, y: 1, w: 0.12, d: 0.12, rot: 0 });
  const vase = by(f, 'furniture', 'vase'), two = refs('furniture', 'a', 'b');
  new GroupMove(f, refs('furniture', 'vase')).drop();
  assert.ok(vase.z > 0.3, 'on the nightstand');
  const z = vase.z, m = new GroupMove(f, two);
  m.to({ x: 0.5, y: 1 }); m.drop();
  close(vase.x, 1.6); close(vase.y, 2); assert.equal(vase.z, z);
  turnGroup(f, two, true);
  close(vase.x - by(f, 'furniture', 'a').x, 0); close(vase.y - by(f, 'furniture', 'a').y, 0.1);
  const n = f.furniture.length, made = copyGroup(f, two), copy = f.furniture.at(-1);
  assert.equal(made.length, 2); assert.equal(f.furniture.length, n + 3); assert.equal(copy.kind, 'vase'); assert.equal(copy.z, z);
  const base = f.furniture.find((x) => x.id === made[0].id);
  close(copy.x - base.x, 0); close(copy.y - base.y, 0.1);
  deleteGroup(f, two);
  assert.ok(f.furniture.includes(vase)); assert.ok(!vase.z);
});

test('turning, copying and deleting', () => {
  const f = plan(), two = refs('furniture', 'a', 'b');
  turnGroup(f, two, true);
  assert.deepEqual([by(f, 'furniture', 'a').x, by(f, 'furniture', 'a').y, by(f, 'furniture', 'a').rot], [1.5, 0.5, 90]);
  assert.deepEqual([by(f, 'furniture', 'b').x, by(f, 'furniture', 'b').y], [1.5, 1.5]);
  turnGroup(f, two, false);
  assert.deepEqual([by(f, 'furniture', 'a').x, by(f, 'furniture', 'a').y, by(f, 'furniture', 'a').rot], [1, 1, 0]);
  const made = copyGroup(f, [...two, ...refs('wall', 'top')]);
  assert.equal(made.length, 2); assert.equal(f.furniture.length, 5);
  deleteGroup(f, [...made, ...refs('wall', 'top'), ...refs('room', 'two')]);
  assert.deepEqual([f.furniture.length, f.walls.length, f.openings.length, f.rooms.length], [3, 6, 0, 1]);
});
