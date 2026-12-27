// The corner reading bench (src/readingbench.ts): the measures it was asked for, the corner it goes into and what lies on it.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const pen = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 1 }) : /Image/.test(String(k)) ? (w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }) : () => pen), set: () => true });
const el = () => ({ style: {}, width: 1, height: 1, getContext: () => pen, addEventListener() {}, removeEventListener() {} });
globalThis.document ??= { createElement: el, createElementNS: el };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const THREE = await vite.ssrLoadModule('three');
const { buildPiece } = await vite.ssrLoadModule('/src/furn/index.ts');
const { DEF, symbol2D } = await vite.ssrLoadModule('/src/furniture.ts');
const { footprint, goesInCorner } = await vite.ssrLoadModule('/src/corners.ts');
const { readingFront } = await vite.ssrLoadModule('/src/readingbench.ts');
const { lineUp } = await vite.ssrLoadModule('/src/unitsnap.ts');
const { settle, withRiders } = await vite.ssrLoadModule('/src/surfaces.ts');
const def = DEF['reading-bench'], piece = (kind, more = {}) => ({ id: kind, kind, x: 1, y: 1, rot: 0, w: DEF[kind].w, d: DEF[kind].d, ...more });

test('it has the measures asked for: 100 along the wall, 60 at the end, 102 from the corner to the front, 35 high', () => {
  const [corner, right, rightEnd, leftEnd, left] = footprint(piece('reading-bench')), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  assert.ok(Math.abs(far(corner, right) - 1) < 1e-9 && Math.abs(far(corner, left) - 1) < 1e-9);
  assert.ok(Math.abs(far(left, leftEnd) - 0.6) < 1e-9);
  const L = far(rightEnd, leftEnd), across = Math.abs((rightEnd.x - leftEnd.x) * (leftEnd.y - corner.y) - (rightEnd.y - leftEnd.y) * (leftEnd.x - corner.x)) / L;
  assert.ok(Math.abs(across - 1.02) < 0.01, `${across}`);
  assert.ok(readingFront(1, 1).length > 0.7, 'the drawer box of 55 cm fits behind the front');
  assert.equal(def.h, 0.35);
});

test('it goes into the corner of a room', () => {
  assert.ok(goesInCorner('reading-bench'));
  const w = (id, a, b) => ({ id, a, b, thickness: 0.1 }), P = (x, y) => ({ x, y });
  const walls = [w('n', P(0, 0), P(4, 0)), w('e', P(4, 0), P(4, 4)), w('s', P(4, 4), P(0, 4)), w('w', P(0, 4), P(0, 0))];
  const to = lineUp({ walls, furniture: [], openings: [], rooms: [] }, piece('reading-bench'), P(3.6, 0.4), 0.9);
  assert.equal(to.rot, 90);
  assert.ok(Math.abs(to.x - 3.445) < 0.01 && Math.abs(to.y - 0.555) < 0.01);
});

test('cushions lie on it, and not on the floor in front of the slant', () => {
  const b = piece('reading-bench'), at = (x, y) => { const c = piece('cushion', { x, y }); settle({ furniture: [b, c] }, c); return c.z ?? 0; };
  assert.equal(at(0.8, 0.8), 0.35);
  assert.notEqual(at(1.45, 1.45), 0.35);
});

test('it has a symbol, and a model that keeps to its size at any height', () => {
  assert.ok(!/NaN|undefined/.test(symbol2D('reading-bench', 1.2, 0.8)));
  for (const more of [{}, { h: 0.45, w: 1.4, d: 1.1 }]) {
    const f = piece('reading-bench', more), b = new THREE.Box3().setFromObject(buildPiece(f, 2.6));
    assert.ok(Math.abs(b.max.y - (more.h ?? 0.35)) < 0.005 && b.min.y > -0.001, JSON.stringify(b));
    assert.ok(Math.abs(b.max.x - b.min.x - f.w) < 0.005 && Math.abs(b.max.z - b.min.z - f.d) < 0.005, JSON.stringify(b));
  }
});

test('with cushions it is higher to sit on, and what stands on it goes along', () => {
  const b = piece('reading-bench', { h: 0.5, w: 1.2, d: 1.4 }), c = piece('book-stack', { x: 0.9, y: 0.8, z: 0.5 }), f = { furniture: [b, c] };
  withRiders(f, b, () => { b.cushions = true; });
  assert.equal(c.z, 0.65);
  const box = new THREE.Box3().setFromObject(buildPiece(b, 2.6));
  assert.ok(box.min.y > -0.001 && box.min.x > -0.605 && box.min.z > -0.705 && box.max.y > 0.95 && box.max.y < 1.2, JSON.stringify(box));
  assert.ok(!/NaN|undefined/.test(symbol2D('reading-bench', 1.2, 1.4, undefined, undefined, undefined, b)));
  withRiders(f, b, () => { delete b.cushions; });
  assert.equal(c.z, 0.5);
});
