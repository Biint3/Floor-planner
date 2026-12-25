// The sauna (src/sauna.ts): benches on two levels, how the corner one stands, and what stands on them.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const pen = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 1 }) : /Image/.test(String(k)) ? (w, h) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) }) : () => pen), set: () => true });
const el = () => ({ style: {}, width: 1, height: 1, getContext: () => pen, addEventListener() {}, removeEventListener() {} });
globalThis.document ??= { createElement: el, createElementNS: el };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const THREE = await vite.ssrLoadModule('three');
const { SAUNA } = await vite.ssrLoadModule('/src/sauna.ts');
const { DEF, symbol2D } = await vite.ssrLoadModule('/src/furniture.ts');
const { buildPiece } = await vite.ssrLoadModule('/src/furn/index.ts');
const { lineUp } = await vite.ssrLoadModule('/src/unitsnap.ts');
const { boardsOf, settle } = await vite.ssrLoadModule('/src/surfaces.ts');
const { startingOn } = await vite.ssrLoadModule('/src/chimneys.ts');

const piece = (kind, o = {}) => ({ id: kind, kind, x: 0, y: 0, w: DEF[kind].w, d: DEF[kind].d, rot: 0, ...o });

test('every piece has a symbol, and a model that keeps to its size', () => {
  for (const { kind, w, d, h, z = 0 } of SAUNA) {
    assert.ok(!/NaN|undefined/.test(symbol2D(kind, w, d)), kind);
    const b = new THREE.Box3().setFromObject(buildPiece(piece(kind), 2.6));
    assert.ok(b.min.x > -w / 2 - 0.02 && b.max.x < w / 2 + 0.02 && b.min.z > -d / 2 - 0.02 && b.max.z < d / 2 + 0.02, `${kind}: ${JSON.stringify(b)}`);
    if (kind !== 'sauna-stove') assert.ok(Math.abs(b.max.y - z - h) < 0.06, `${kind} is ${b.max.y - z} high`);
  }
});
test('the corner bench goes into the corner of the room', () => {
  const walls = [[0, 0, 3, 0], [3, 0, 3, 3], [3, 3, 0, 3], [0, 3, 0, 0]].map(([x, y, u, v], i) => ({ id: `w${i}`, a: { x, y }, b: { x: u, y: v }, thickness: 0.1 }));
  const to = lineUp({ walls, furniture: [], openings: [], rooms: [] }, piece('sauna-bench-corner'), { x: 1.9, y: 1.9 }, 1);
  assert.deepEqual([to.x, to.y, to.rot], [1.945, 1.945, 180]);
});
test('things stand on the level they are over; a higher back rest lifts the seats', () => {
  const b = piece('sauna-bench'), on = (y) => { const t = piece('sauna-bucket', { y }); settle({ furniture: [b, t] }, t); return t.z; };
  assert.deepEqual([on(-0.2), on(0.3)], [0.9, 0.45]);
  const c = piece('sauna-bench-corner'), at = (x, y) => { const t = piece('sauna-bucket', { x, y }); settle({ furniture: [c, t] }, t); return t.z; };
  assert.deepEqual([at(-0.8, 0.8), at(-0.3, 0.8), at(0.8, -0.3), at(0.5, 0.5)], [0.9, 0.45, 0.45, undefined]);
  assert.deepEqual(boardsOf({ ...b, h: 1.7 }), [0.6, 1.2]);
});
test('the wood-burning stove has a chimney', () => {
  assert.equal(startingOn({ floors: [{ furniture: [piece('sauna-stove'), piece('sauna-heater')] }] }, 0).length, 1);
});
test('a mirrored corner bench covers the mirror image of its floor, with what stands on it', async () => {
  const { mirror, canMirror } = await vite.ssrLoadModule('/src/surfaces.ts'), { footprint } = await vite.ssrLoadModule('/src/corners.ts');
  const floor = (b) => footprint(b.kind, b.w, b.d).map((p) => { const a = (b.rot * Math.PI) / 180; return `${(b.x + p.x * Math.cos(a) - p.y * Math.sin(a) + 0).toFixed(3)} ${(b.y + p.x * Math.sin(a) + p.y * Math.cos(a) + 0).toFixed(3)}`; }).sort();
  const flip = (l) => l.map((s) => { const [x, y] = s.split(' ').map(Number); return `${(2 - x).toFixed(3)} ${y.toFixed(3)}`; }).sort();
  for (const rot of [0, 90, 180, 270]) {
    const b = piece('sauna-bench-corner', { x: 1, y: 2, w: 1.6, d: 2.4, rot }), before = floor(b), was = { ...b };
    const a = (rot * Math.PI) / 180, lx = -0.4, ly = 1.1; // on the upper seat, along the left side
    const t = piece('towels', { x: 1 + lx * Math.cos(a) - ly * Math.sin(a), y: 2 + lx * Math.sin(a) + ly * Math.cos(a), z: 0.9, rot: 30 }), at = { ...t };
    mirror({ furniture: [b, t] }, b);
    assert.deepEqual(floor(b), flip(before), `turned ${rot}`);
    assert.ok(Math.abs(t.x - (2 - at.x)) < 1e-3 && Math.abs(t.y - at.y) < 1e-3 && t.rot === 330, `towels at ${rot}: ${t.x} ${t.y} ${t.rot}`);
    mirror({ furniture: [b, t] }, b);
    assert.deepEqual(b, was);
  }
  assert.ok(!canMirror(piece('sauna-bench')));
});
