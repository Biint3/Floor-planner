// Steps of the stairs and what counts as part of the building (src/structure.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { STRUCTURE, isStairs, isStructure, stairLayout, stepCount } = await vite.ssrLoadModule('/src/structure.ts');
const stairs = STRUCTURE.filter((s) => isStairs(s.kind));

test('every shape of stairs has the steps it should, inside its own outline', () => {
  for (const { kind, w, d } of stairs) for (const turn of ['left', 'right']) for (const corner of ['landing', 'winders']) for (const steps of [undefined, 3, 20]) {
    const f = { kind, w, d, stairs: { turn, corner, steps } }, l = stairLayout(f, 2.6), what = `${kind} ${turn} ${corner} ${steps}`;
    assert.equal(l.steps.length, stepCount(f, 2.6), what);
    for (const s of l.steps) for (const p of [...s.poly, ...s.l, ...s.r]) assert.ok(Math.abs(p.x) <= w / 2 + 1e-6 && Math.abs(p.y) <= d / 2 + 1e-6, what);
  }
});
test('a left turn mirrors a right turn', () => {
  const at = (turn) => stairLayout({ kind: 'stairs-l', w: 2.4, d: 2.4, stairs: { turn } }).walk;
  assert.deepEqual(at('left'), at('right').map((p) => ({ x: -p.x, y: p.y })));
});
test('columns and stairs are part of the building, furniture is not', () => {
  assert.ok(STRUCTURE.every((s) => isStructure(s.kind)));
  assert.ok(!isStructure('sofa'));
});
test('a beam is part of the building, and what stands under it is what one clicks', async () => {
  const { isBeam, structureSymbol } = await vite.ssrLoadModule('/src/structure.ts'), { stacked } = await vite.ssrLoadModule('/src/stacking.ts'), { canMirror } = await vite.ssrLoadModule('/src/mirror.ts');
  const it = (kind) => ({ id: kind, kind, x: 0, y: 0, rot: 0, w: 1, d: 0.2 });
  assert.ok(isBeam('beam') && isStructure('beam') && !canMirror(it('beam')));
  assert.ok(isBeam('beam-log') && isStructure('beam-log'));
  assert.match(structureSymbol(it('beam')), /m-beam/);
  assert.deepEqual(stacked([it('column'), it('beam'), it('rug')]).map((f) => f.id), ['rug', 'beam', 'column']);
});
test('a floor area lies under everything, also rugs, and is no obstacle', async () => {
  const { structureSymbol } = await vite.ssrLoadModule('/src/structure.ts'), { stacked } = await vite.ssrLoadModule('/src/stacking.ts'), { areaFloor } = await vite.ssrLoadModule('/src/floors.ts');
  const { wallsStop } = await vite.ssrLoadModule('/src/collide.ts'), { canMirror } = await vite.ssrLoadModule('/src/mirror.ts');
  const it = (kind, more = {}) => ({ id: kind, kind, x: 0, y: 0, rot: 0, w: 1.5, d: 2.4, ...more });
  assert.ok(isStructure('floor-area') && !canMirror(it('floor-area')));
  assert.deepEqual(stacked([it('sofa'), it('rug'), it('floor-area')]).map((f) => f.id), ['floor-area', 'rug', 'sofa']);
  assert.ok(!wallsStop(it('floor-area')));
  assert.equal(areaFloor({}), 'rock-tile');
  assert.equal(areaFloor({ floor: 'no-such-floor' }), 'rock-tile');
  assert.match(structureSymbol(it('floor-area', { floor: 'terracotta' })), /fl-terracotta/);
});
