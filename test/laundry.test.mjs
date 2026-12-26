// A washer and a dryer on top of each other (src/laundry.ts, placed by src/surfaces.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { Riders, settle, stackMachines, unstackMachines, withRiders, placesFor } = await vite.ssrLoadModule('/src/surfaces.ts');
const { machineOver, machineUnder } = await vite.ssrLoadModule('/src/laundry.ts');
const { putDown } = await vite.ssrLoadModule('/src/unpack.ts');
const { copyGroup, GroupMove } = await vite.ssrLoadModule('/src/groupmove.ts');
const { mirror } = await vite.ssrLoadModule('/src/mirror.ts');
const { stacked } = await vite.ssrLoadModule('/src/stacking.ts');
const { corners, overlaps } = await vite.ssrLoadModule('/src/collide.ts');

const it = (id, kind, x, y, more = {}) => ({ id, kind, x, y, w: 0.6, d: 0.6, rot: 0, ...more });
const floor = (...furniture) => ({ id: 'f', name: '', height: 2.6, rooms: [], openings: [], walls: [], furniture });
const pair = () => { const w = it('w', 'washer', 1, 1, { rot: 90 }), d = it('d', 'dryer', 1, 1, { rot: 90, z: 0.85 }); return { f: floor(w, d), w, d }; };

test('a dryer dropped on a washer stands on it, in line with it', () => {
  const w = it('w', 'washer', 1, 1, { rot: 90 }), d = it('d', 'dryer', 1.1, 0.95), f = floor(w, d);
  putDown(f, d);
  assert.deepEqual([d.x, d.y, d.rot, d.z], [1, 1, 90, 0.85]);
  assert.equal(machineUnder(f, d), w); assert.equal(machineOver(f, w), d);
  assert.deepEqual(stacked(f.furniture).map((x) => x.id), ['w', 'd']);
});
test('side by side they stay on the floor', () => {
  const d = it('d', 'dryer', 1.6, 1), f = floor(it('w', 'washer', 1, 1), d);
  putDown(f, d);
  assert.equal(d.z, undefined); assert.equal(d.x, 1.6);
});
test('a washer dropped on a dryer goes under it', () => {
  const d = it('d', 'dryer', 1, 1), w = it('w', 'washer', 1.05, 1), f = floor(d, w);
  putDown(f, w);
  assert.equal(w.z, undefined); assert.equal(d.z, 0.85); assert.equal(machineOver(f, w), d);
});
test('a third machine does not go on the pair', () => {
  const { f } = pair(), x = it('x', 'dryer', 1.05, 1);
  f.furniture.push(x); putDown(f, x);
  assert.equal(x.z, undefined);
});
test('the dryer goes along with the washer, and comes down when dragged away or when the washer goes', () => {
  const { f, w, d } = pair();
  withRiders(f, w, () => { w.x = 3; w.rot = 180; });
  assert.deepEqual([d.x, d.y, d.rot, d.z], [3, 1, 180, 0.85]);
  d.x = 4; settle(f, d);
  assert.equal(d.z, undefined);
  const p = pair(), r = new Riders(p.f, p.w);
  p.f.furniture = [p.d]; r.drop(p.f);
  assert.equal(p.d.z, undefined);
});
test('what stood on the washer goes up on the dryer, and down with it', () => {
  const v = it('v', 'vase', 1.1, 1, { w: 0.16, d: 0.16, z: 0.85 }), w = it('w', 'washer', 1, 1), d = it('d', 'dryer', 1.05, 1), f = floor(w, d, v);
  putDown(f, d);
  assert.equal(v.z, 1.7);
  assert.deepEqual(placesFor(f, v).map((p) => p.on.id), ['d']);
  unstackMachines(f, w);
  assert.equal(d.z, undefined); assert.equal(v.z, 0.85); assert.ok(Math.abs(v.x - d.x) < 0.2);
});
test('the buttons make a pair of either one and put them side by side again', () => {
  for (const [a, b] of [['washer', 'dryer'], ['dryer', 'washer']]) {
    const one = it('a', a, 1, 1), two = it('b', b, 3, 2, { rot: 90 }), f = floor(one, two);
    stackMachines(f, one, two);
    const w = f.furniture.find((x) => x.kind === 'washer'), d = f.furniture.find((x) => x.kind === 'dryer');
    assert.equal(machineOver(f, w), d); assert.equal(d.x, 1); assert.equal(two.rot, 0);
    unstackMachines(f, two);
    assert.equal(d.z, undefined); assert.ok(!overlaps(corners(w, 0.001), corners(d, 0.001)));
  }
});
test('side by side: on the side where there is no wall', () => {
  const { f, w, d } = pair(); w.rot = d.rot = 0;
  f.walls.push({ id: 'k', a: { x: 1.36, y: 0 }, b: { x: 1.36, y: 3 }, thickness: 0.1 });
  unstackMachines(f, d);
  assert.ok(d.x < 0.5);
});
test('groups: copied, moved and mirrored as a pair; the dryer alone comes down', () => {
  const { f, w, d } = pair();
  copyGroup(f, [{ type: 'furniture', id: 'w' }]);
  assert.equal(f.furniture.length, 4);
  assert.equal(f.furniture.filter((x) => machineUnder(f, x)).length, 2);
  mirror(f, w); assert.equal(machineOver(f, w), d);
  const m = new GroupMove(f, [{ type: 'furniture', id: 'd' }]);
  m.to({ x: 0, y: 5 }); m.drop();
  assert.equal(d.z, undefined);
});
