// The secretary desk (src/secretary.ts): what it covers closed and open, and what stands on it when it is folded.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { DEF, symbol2D } = await vite.ssrLoadModule('/src/furniture.ts');
const { hostOf, setSecretary, surfacesOf, toRoom } = await vite.ssrLoadModule('/src/surfaces.ts');

const desk = (more = {}) => ({ id: 'd', kind: 'secretary', x: 3, y: 2, rot: 0, w: 0.85, d: 0.45, ...more });

test('it is 85 x 45 cm and 98 high, and has a desk to put things on only when it is open', () => {
  const { w, d, h } = DEF.secretary;
  assert.deepEqual([w, d, h], [0.85, 0.45, 0.98]);
  assert.deepEqual(surfacesOf(desk()).map((b) => b.z), [0.98]);
  assert.deepEqual(surfacesOf(desk({ d: 0.77, down: true })).map((b) => b.z), [0.74, 0.98]);
  for (const f of [desk(), desk({ d: 0.77, down: true })]) assert.doesNotMatch(symbol2D(f.kind, f.w, f.d, undefined, undefined, undefined, f), /NaN|undefined/);
});

test('folding it down leaves its back where it is, whichever way it is turned, and closing it undoes that', () => {
  for (const rot of [0, 90, 180, 270, 30]) {
    const fu = desk({ rot }), f = { furniture: [fu] }, back = toRoom(fu, { x: 0, y: -fu.d / 2 });
    setSecretary(f, fu, true);
    const now = toRoom(fu, { x: 0, y: -fu.d / 2 });
    assert.equal(fu.d, 0.77);
    assert.ok(Math.hypot(now.x - back.x, now.y - back.y) < 2e-4, `${rot}`);
    setSecretary(f, fu, false);
    assert.equal(fu.d, 0.45);
    assert.ok(!('down' in fu) && Math.hypot(fu.x - 3, fu.y - 2) < 3e-4);
  }
});

test('what stands on the top stays there, and what stands on the desk goes on the top when it is closed', () => {
  const fu = desk(), vase = { id: 'v', kind: 'vase', x: 2.8, y: 1.86, rot: 0, w: 0.12, d: 0.12, z: 0.98 }, f = { furniture: [fu, vase] };
  setSecretary(f, fu, true);
  assert.deepEqual([vase.x, vase.y, vase.z], [2.8, 1.86, 0.98]);
  const mug = { id: 'm', kind: 'mug', x: 3.1, y: 2.3, rot: 0, w: 0.1, d: 0.1, z: 0.74 };
  f.furniture.push(mug);
  assert.equal(hostOf(f, mug), fu);
  setSecretary(f, fu, false);
  assert.equal(mug.z, 0.98);
  assert.equal(hostOf(f, mug), fu);
  assert.ok(Math.hypot(mug.x - vase.x, mug.y - vase.y) > 0.1);
});
