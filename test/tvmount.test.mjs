// The TV on a post (src/tvmount.ts): it goes against the post, follows it, and is told apart from one on a wall.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { mountSnap, postOf, resizeTv, turnOnPost, withPost, tvWidth } = await vite.ssrLoadModule('/src/tvmount.ts');
const { carried, withRiders } = await vite.ssrLoadModule('/src/surfaces.ts');
const { DEF } = await vite.ssrLoadModule('/src/furniture.ts');

const W = 1.23, D = 0.1;
const post = (more = {}) => ({ id: 'p', kind: 'column', x: 0, y: 0, w: 0.2, d: 0.2, rot: 0, ...more });
const tv = (at) => ({ id: 't', kind: 'tv-mount', w: W, d: D, ...at });
const floor = (furniture, walls = []) => ({ id: 'f', name: '', height: 2.6, rooms: [], openings: [], walls, furniture });
const wall = (ax, ay, bx, by) => ({ id: `w${ax}${ay}${bx}${by}`, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.1 });
const is = (a, b, eps = 0.002) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

test('it hangs on the side of the post it is put near, looking away from it', () => {
  const f = floor([post()]);
  for (const [x, y, rot] of [[0, 0.5, 0], [-0.5, 0, 90], [0, -0.5, 180], [0.5, 0, 270]]) {
    const at = mountSnap(f, { x, y }, W, D);
    is(Math.hypot(at.x, at.y), 0.15); is(at.x, Math.sign(x) * 0.15); is(at.y, Math.sign(y) * 0.15);
    assert.equal(at.rot, rot);
  }
  assert.equal(mountSnap(f, { x: 0, y: 1.5 }, W, D), null);
});
test('every shape of post, turned too, holds it and knows it', () => {
  for (const kind of ['column', 'column-round', 'column-oct', 'column-steel']) for (const rot of [0, 30, 90, 200]) for (let a = 0; a < 360; a += 20) {
    const p = post({ kind, rot, x: 3, y: 2, w: 0.3 }), f = floor([p]);
    const t = tv(mountSnap(f, { x: 3 + 0.4 * Math.cos(a), y: 2 + 0.4 * Math.sin(a) }, W, D));
    f.furniture.push(t);
    assert.equal(postOf(f, t), p, `${kind} ${rot} ${a}`);
    const { on } = withPost(f, t);
    assert.equal(on.kind, kind);
    assert.ok(on.y < 0, 'the post is behind it');
  }
});
test('a wall in the way sends it to another side; the wall takes it when that is nearer', () => {
  const f = floor([post({ y: 0.15 })], [wall(-3, 0, 3, 0)]);
  assert.equal(mountSnap(f, { x: 0, y: 0.6 }, W, D).rot, 0);
  is(mountSnap(f, { x: 0, y: 0.6 }, W, D).y, 0.3);
  const far = tv(mountSnap(f, { x: 2, y: 0.3 }, W, D));
  is(far.y, 0.105); assert.equal(postOf(f, far), null);
  assert.equal(withPost(f, far), far);
});
test('it moves, turns and grows along with the post', () => {
  const p = post(), t = tv({ x: 0, y: 0.15, rot: 0 }), f = floor([p, t]);
  assert.deepEqual(carried(f, p), [t]);
  withRiders(f, p, () => { p.x = 2; p.y = 1; p.rot = 90; });
  is(t.x, 1.85); is(t.y, 1); assert.equal(t.rot, 90); assert.equal(postOf(f, t), p);
  withRiders(f, p, () => { p.w = 0.4; p.d = 0.4; });
  is(t.x, 1.75); is(t.y, 1); assert.equal(postOf(f, t), p);
});
test('another screen size keeps its middle on the post, and Turn takes it to the next side', () => {
  const p = post(), t = tv({ x: 0, y: 0.15, rot: 0 }), f = floor([p, t]);
  resizeTv(f, t, () => { t.w = tvWidth(75); t.x += 0.2; });
  is(t.x, 0); is(t.y, 0.15);
  resizeTv(f, t, () => { t.d = 0.3; });
  is(t.y, 0.25); assert.equal(postOf(f, t), p);
  assert.ok(turnOnPost(f, t, 90));
  is(t.x, -0.25); is(t.y, 0); assert.equal(t.rot, 90); assert.equal(postOf(f, t), p);
});
test('the catalogue size is a 55 inch screen', () => { is(DEF['tv-mount'].w, tvWidth(55), 0.006); });
