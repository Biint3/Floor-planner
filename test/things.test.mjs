// Small things on furniture: the boards they stand on (src/surfaces.ts) and moving them in 3D (src/arrange.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { boardsOf, freeSpot, hostOf, Riders, settle, surfacesOf, thingsOn, withRiders } = await vite.ssrLoadModule('/src/surfaces.ts');
const { aimAt } = await vite.ssrLoadModule('/src/arrange.ts');
const { setLift } = await vite.ssrLoadModule('/src/groupprops.ts');
const { DEF } = await vite.ssrLoadModule('/src/furniture.ts');
const { letIn, putNew, wantsHob } = await vite.ssrLoadModule('/src/hob.ts');
const { local } = await vite.ssrLoadModule('/src/surfaces.ts');
const { putDown } = await vite.ssrLoadModule('/src/unpack.ts');
const { OBJECTS } = await vite.ssrLoadModule('/src/objects.ts');

const item = (kind, more = {}) => ({ id: kind, kind, x: 0, y: 0, rot: 0, w: DEF[kind].w, d: DEF[kind].d, ...more });
const floor = (...furniture) => ({ id: 'f', name: '', height: 2.6, walls: [], openings: [], furniture, rooms: [{ id: 'r', name: '', type: 'living', poly: [{ x: -4, y: -4 }, { x: 4, y: -4 }, { x: 4, y: 4 }, { x: -4, y: 4 }] }] });
/** Looking from a point at another one. */
const look = (from, to) => ({ x: from[0], y: from[1], up: from[2], dx: to[0] - from[0], dy: to[1] - from[1], du: to[2] - from[2] });
const middle = { x: 0, y: 0, up: 0 };

test('every small object stands on something and fits in the hand', () => {
  for (const o of OBJECTS) assert.ok(DEF[o.kind].onTop && o.w > 0 && o.d > 0 && o.h > 0, o.kind);
});
test('the boards of a piece are its heights, and lie inside it', () => {
  for (const kind of ['bookshelf', 'cube-shelf', 'shelf-system', 'open-shelf', 'sideboard', 'bed-wall', 'nightstand', 'unit-open', 'unit-wall-open', 'floating-shelf']) {
    const f = item(kind), b = surfacesOf(f);
    assert.deepEqual([...new Set(b.map((x) => x.z))].sort((p, q) => p - q), [...boardsOf(f)].sort((p, q) => p - q), kind);
    for (const s of b) assert.ok(s.x0 >= -f.w / 2 - 1e-6 && s.x1 <= f.w / 2 + 1e-6 && s.y0 >= -f.d / 2 - 1e-6 && s.y1 <= f.d / 2 + 1e-6 && s.room > 0.05, kind);
  }
});
test('a new thing goes to a free place, and not to a shelf that is too low for it', () => {
  const base = item('bookshelf', { x: 1, y: 1, rot: 90 }), f = floor(base);
  for (let i = 0; i < 8; i++) {
    const v = item('vase', { id: `v${i}` }), at = freeSpot(f, base, { w: v.w, d: v.d, h: DEF.vase.h });
    Object.assign(v, at);
    f.furniture.push(v);
    assert.equal(hostOf(f, v), base);
    for (const o of f.furniture) if (o !== v && o.kind === 'vase' && o.z === v.z) assert.ok(Math.hypot(o.x - v.x, o.y - v.y) > DEF.vase.w * 0.9);
  }
  assert.equal(freeSpot(f, base, { w: 0.2, d: 0.2, h: 0.9 }).z, DEF.bookshelf.h);
});
test('things go with the piece they stand on, also from its shelves', () => {
  const base = item('bookshelf'), low = item('bowl', { id: 'low', x: 0.2, z: boardsOf(base)[1] }), top = item('vase', { id: 'top', x: -0.2, z: DEF.bookshelf.h }), other = item('mug', { id: 'other', z: 0 }), f = floor(base, low, top, other);
  assert.deepEqual(thingsOn(f, base).map((x) => x.id), ['low', 'top']);
  const r = new Riders(f, base);
  Object.assign(base, { x: 2, y: 1, rot: 90 }); r.follow();
  assert.deepEqual([low.x, low.y, low.rot, low.z], [2, 1.2, 90, boardsOf(base)[1]]);
  assert.equal(settle(f, top), base);
});
test('dragging: along the top, to another shelf, to another piece and to the floor', () => {
  const shelf = item('bookshelf', { y: -3 }), table = item('dining-table', { x: 2, y: 1, rot: 90 }), zs = boardsOf(shelf), bowl = item('bowl', { y: -3, z: zs[2] }), f = floor(shelf, table, bowl);
  const go = (to, from = [0, 3, 1.6]) => aimAt(f, bowl, look(from, to), middle, 0.08);
  const same = go([0.2, -3, zs[2]]);
  assert.ok(same.on === shelf && same.z === zs[2] && Math.abs(same.x - 0.2) < 0.01, 'along its shelf');
  for (const z of [zs[1], zs[3], zs[4]]) { const p = go([0.1, -3, z]); assert.ok(p.on === shelf && p.z === z, `to the shelf at ${z}`); }
  const t = go([2, 1.3, 0.75]);
  assert.ok(t.on === table && t.z === 0.75 && Math.abs(t.y - 1.3) < 0.01 && t.rot === 90, 'to the table, turned with it');
  const g = go([-1, 1, 0]);
  assert.ok(g.on === null && g.z === 0 && Math.abs(g.x + 1) < 0.01, 'to the floor');
  assert.equal(go([0, 30, 0], [0, 3, 1.6]), null, 'not out of the house');
});
test('dragging past the edge keeps a thing on its board', () => {
  const table = item('sideboard'), bowl = item('bowl', { z: 0.75 }), f = floor(table, bowl);
  const p = aimAt(f, bowl, look([0, 3, 1.8], [table.w / 2 + 0.05, 0, 0.75]), middle, 0.08);
  assert.ok(p.on === table && p.x <= table.w / 2 - bowl.w / 2 + 0.006);
});
const inside = (base, h) => { const q = local(base, h), b = [base.w - h.w, base.d - h.d].map((v) => v / 2 + 1e-3); return Math.abs(q.x) <= b[0] && Math.abs(q.y) <= b[1]; };
test('an induction hob goes into an island: at the cooking side, nothing under it, and along with it', () => {
  for (const rot of [0, 90]) {
    const base = item('island', { x: 1, y: 1, rot, bare: true }), vase = item('vase', { x: 1, y: 1, z: 0.9 }), hob = item('unit-hob'), f = floor(base, vase, hob);
    assert.ok(wantsHob(base));
    letIn(f, base, hob);
    assert.ok(hostOf(f, hob) === base && hob.rot === rot + 180 && inside(base, hob));
    assert.ok(local(base, hob).y < 0, 'where the cabinets open');
    const v = local(base, vase), h = local(base, hob);
    assert.ok(hostOf(f, vase) === base && (Math.abs(v.x - h.x) >= (vase.w + hob.w) / 2 || Math.abs(v.y - h.y) >= (vase.d + hob.d) / 2), 'the vase is beside it');
    const r = new Riders(f, base);
    Object.assign(base, { x: 2, rot: 180 }); r.follow();
    assert.ok(hostOf(f, hob) === base && inside(base, hob));
  }
});
test('a hob dropped or moved over the edge of a worktop stays in it', () => {
  const base = item('island', { bare: true }), hob = item('unit-hob', { x: 0.95, y: 0.4 }), f = floor(base, hob);
  putNew(f, hob);
  assert.ok(hostOf(f, hob) === base && hob.rot === 180 && inside(base, hob));
  hob.x = -0.98; putDown(f, hob);
  assert.ok(hob.z === 0.9 && inside(base, hob));
});
test('a hob in a counter faces the front, and is not offered where there is one', () => {
  const base = item('unit-drawers', { rot: 90 }), hob = item('unit-hob'), f = floor(base, hob);
  letIn(f, base, hob);
  assert.ok(hob.rot === 90 && inside(base, hob));
  assert.ok(wantsHob(item('unit-oven-only')), 'an oven without a hob can get one');
  assert.ok(!wantsHob(item('unit-oven')) && !wantsHob(item('kitchen-run')) && !wantsHob(item('coffee-table')));
});
test('things go up and down with the piece they stand on', () => {
  const shelf = item('floating-shelf', { x: 1, y: 1, rot: 90, z: 1.2 }), books = item('book-stack', { x: 1, y: 1.1, z: boardsOf(shelf)[0] }), below = item('vase', { x: 1, y: 1, z: 0 }), f = floor(shelf, books, below);
  withRiders(f, shelf, () => { shelf.z = 1.75; });
  assert.deepEqual([books.x, books.y, books.z, below.z], [1, 1.1, boardsOf(shelf)[0], 0]);
  assert.equal(hostOf(f, books), shelf);
  setLift(f, [shelf, books], 0.9);
  assert.deepEqual([shelf.z, books.z], [0.9, boardsOf(shelf)[0]]);
});
test('things keep their board when a piece gets another height', () => {
  const table = item('dining-table'), vase = item('vase', { z: DEF['dining-table'].h }), f = floor(table, vase);
  withRiders(f, table, () => { table.h = 0.95; });
  assert.equal(vase.z, 0.95);
  const shelf = item('bookshelf'), zs = boardsOf(shelf), low = item('bowl', { id: 'low', x: 0.2, z: zs[1] }), high = item('mug', { id: 'high', x: 0.2, z: zs.at(-2) }), top = item('vase', { x: -0.2, z: zs.at(-1) }), g = floor(shelf, low, high, top);
  withRiders(g, shelf, () => { shelf.h = 0.9; });
  const now = boardsOf(shelf);
  assert.ok(now.length < zs.length);
  assert.deepEqual([low.z, top.z], [now[1], now.at(-1)]);
  assert.equal(hostOf(g, high), shelf);
  assert.ok(high.z !== low.z || Math.hypot(high.x - low.x, high.y - low.y) > 0.1);
});
test('a dryer on a washer goes up with it, and so does what stands on the dryer', () => {
  const low = item('washer'), up = item('dryer', { z: DEF.washer.h }), box = item('storage-basket', { z: +(DEF.washer.h + DEF.dryer.h).toFixed(3) }), f = floor(low, up, box);
  withRiders(f, low, () => { low.h = 0.95; });
  assert.deepEqual([up.z, box.z], [0.95, +(0.95 + DEF.dryer.h).toFixed(3)]);
});
