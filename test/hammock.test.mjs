// The hammock chair (src/hammock.ts): it hangs from the beam over it, or else from the ceiling, and its cloth is as large as the shop says.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { hookDrop, withHook, SUNSET_ARC, HAMMOCK_CHAIR } = await vite.ssrLoadModule('/src/hammock.ts');
const { shopItem } = await vite.ssrLoadModule('/src/shops.ts');
const { DEF } = await vite.ssrLoadModule('/src/furniture.ts');

const beam = (o) => ({ id: 'b', kind: 'beam', x: 5, y: 1, w: 4, d: 0.2, rot: 0, ...o });
const floor = (...furniture) => ({ furniture });
const hammock = { id: 'h', kind: SUNSET_ARC, x: 6, y: 1.05, w: 0.86, d: 0.7, rot: 30 };

test('it hangs from the deepest beam right over its middle', () => {
  assert.equal(hookDrop(floor(beam({ h: 0.22 })), hammock), 0.22);
  assert.equal(hookDrop(floor(beam({})), hammock), DEF.beam.h);
  assert.equal(hookDrop(floor(beam({ kind: 'beam-log' })), hammock), DEF['beam-log'].h);
  assert.equal(hookDrop(floor(beam({ h: 0.1 }), beam({ h: 0.3, x: 6, rot: 90 })), hammock), 0.3);
});
test('beside a beam it hangs from the ceiling', () => {
  assert.equal(hookDrop(floor(beam({ y: 1.2 })), hammock), 0);
  assert.equal(hookDrop(floor(beam({ x: 3 })), hammock), 0);
  assert.equal(hookDrop(floor(beam({ rot: 90 })), hammock), 0);
});
test('the hook is only for drawing, and only for hammocks', () => {
  const f = floor(beam({ h: 0.22 })), chair = { ...hammock, kind: 'armchair' };
  assert.equal(withHook(f, hammock).hook, 0.22); assert.equal(hammock.hook, undefined);
  assert.equal(withHook(f, chair), chair);
});
test('the Sunset Arc is 107 cm high and 70 cm deep, and hangs', () => {
  const s = shopItem(SUNSET_ARC);
  assert.deepEqual([s.h, s.d, s.like, s.ceiling], [1.07, 0.7, HAMMOCK_CHAIR, true]);
});
