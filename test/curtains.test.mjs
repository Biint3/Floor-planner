// Curtains and blinds (src/curtains.ts) and how they find and fit a window (src/windowfit.ts).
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
const { closedOf, clothRuns, DRESSINGS, HEADINGS, setDrape } = await vite.ssrLoadModule('/src/curtains.ts');
const { changeDressing, dressAt, dressingsOf, DressMove, windowsBeside } = await vite.ssrLoadModule('/src/windowfit.ts');
const { buildPiece } = await vite.ssrLoadModule('/src/furn/index.ts');
const { looksFor } = await vite.ssrLoadModule('/src/looks.ts');
const THREE = await import('three');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.2, exterior: true });
const win = (id, wallId, t, width, o = {}) => ({ id, wallId, t, width, kind: 'window', sill: 0.9, height: 1.2, ...o });
/** A room of 6 x 4 m with two windows in the top wall, one near the corner, and one on the right. */
const floor = () => ({
  id: 'f', name: '', height: 2.6, furniture: [],
  walls: [wall('t', 0, 0, 6, 0), wall('r', 6, 0, 6, 4), wall('b', 6, 4, 0, 4), wall('l', 0, 4, 0, 0)],
  openings: [win('w1', 't', 0.13, 1.2), win('w2', 't', 0.6, 1.6), win('w3', 'r', 0.5, 1)],
  rooms: [{ id: 'k', name: '', type: 'living', poly: [[0.1, 0.1], [5.9, 0.1], [5.9, 3.9], [0.1, 3.9]].map(([x, y]) => ({ x, y })) }],
});
const piece = (kind, o = {}) => ({ id: kind, kind, x: 0, y: 0, w: DEF[kind].w, d: DEF[kind].d, rot: 0, ...o });
const near = (a, b, by = 0.011) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

test('a curtain goes to the middle of the window, reaches past it, and stays inside the room', () => {
  const f = floor(), a = dressAt(f, piece('curtains'), { x: 3.4, y: 0.5 });
  near(a.x, 3.6); near(a.y, 0.1 + 0.07 + 0.005); near(a.rot, 0); near(a.w, 2.1); assert.equal(a.h, undefined);
  // dropped on the wall or outside, it still hangs inside
  near(dressAt(f, piece('curtains'), { x: 3.4, y: -0.3 }).y, a.y);
  // beside a corner it stops at the other wall
  const c = dressAt(f, piece('curtains'), { x: 0.8, y: 0.5 });
  assert.ok(c.x - c.w / 2 >= 0.1 && c.w >= 1.2, JSON.stringify(c));
  const r = dressAt(f, piece('curtains'), { x: 5.5, y: 2 });
  near(r.rot, 90); near(r.x, 5.9 - 0.075); near(r.y, 2);
});
test('a blind covers the window with a little over', () => {
  const b = dressAt(floor(), piece('blind-roller'), { x: 3.4, y: 0.5 });
  near(b.w, 1.72); near(b.z, 0.903); near(b.z + b.h, 2.19);
});
test('away from a window it hangs on the wall as it is', () => {
  const a = dressAt(floor(), piece('blind-roller'), { x: 2, y: 3.8 });
  near(a.y, 3.9 - 0.04); assert.equal(a.w, undefined);
  assert.equal(dressAt(floor(), piece('curtains'), { x: 2.2, y: 2 }), null);
});
test('dragged to another window it takes that size, and has its own again when it comes back', () => {
  const f = floor(), fu = piece('curtains'); Object.assign(fu, dressAt(f, fu, { x: 3.6, y: 0.5 }), { w: 3 }); f.furniture.push(fu);
  const m = new DressMove(f, fu);
  assert.ok(m.to({ x: 0.8, y: 0.4 }).w < 2);
  assert.equal(m.to({ x: 3.6, y: 0.4 }).w, 3);
});
test('the other windows of the room, and what hangs on them', () => {
  const f = floor(), fu = piece('blind-roman'); Object.assign(fu, dressAt(f, fu, { x: 3.6, y: 0.5 })); f.furniture.push(fu);
  assert.deepEqual(windowsBeside(f, fu).map((w) => w.o.id), ['w1', 'w3']);
  assert.deepEqual(dressingsOf(f, f.openings[1]), [fu]);
  assert.equal(dressingsOf(f, f.openings[0]).length, 0);
  changeDressing(f, fu, 'curtains', () => true);
  assert.equal(fu.kind, 'curtains'); near(fu.w, 2.1); assert.equal(fu.h, undefined);
});
test('older curtains keep their two positions', () => {
  assert.equal(closedOf({ kind: 'curtains' }), 0);
  assert.equal(closedOf({ kind: 'curtains', down: true }), 1);
  const fu = piece('curtains', { down: true }); setDrape(fu, { closed: 0.4 });
  assert.equal(closedOf(fu), 0.4); assert.ok(!('down' in fu));
});
test('cloth stays between the ends, and covers more the further it is closed', () => {
  for (const side of ['left', 'both', 'right']) {
    const cover = (closed) => clothRuns({ kind: 'curtains', drape: { side, closed } }, 2).reduce((s, r) => { assert.ok(r.x0 >= -1 && r.x1 <= 1); return s + r.x1 - r.x0; }, 0);
    assert.ok(cover(0) < cover(0.5) && cover(0.5) < cover(1) && cover(1) > 1.9, side);
  }
});
test('every type is built in all its positions, inside the size it has', () => {
  for (const { kind } of DRESSINGS) for (const closed of [0, 0.5, 1]) for (const w of [0.5, 1.3, 4]) for (const look of [{}, ...looksFor(kind).slice(1, 2).map((l) => ({ mat: l.mat, color: l.color }))]) {
    const g = buildPiece(piece(kind, { w, drape: { closed }, ...look }), 2.6), b = new THREE.Box3().setFromObject(g), at = `${kind} ${closed} ${w} ${JSON.stringify(b)}`;
    assert.ok(b.min.x > -w / 2 - 0.03 && b.max.x < w / 2 + 0.03, at);
    assert.ok(b.min.z > -DEF[kind].d / 2 - 0.012 && b.max.z < DEF[kind].d / 2 + 0.025, at);
    assert.ok(b.min.y > (DEF[kind].z ?? 0) - 0.03 && b.max.y < 2.61, at);
    assert.ok(!/NaN|undefined/.test(symbol2D(kind, w, 0.1, undefined, undefined, undefined, piece(kind, { drape: { closed } }))));
  }
  for (const [heading] of HEADINGS) for (const rail of ['rod', 'track']) for (const tied of [false, true]) {
    const b = new THREE.Box3().setFromObject(buildPiece(piece('curtains', { drape: { heading, rail, tied } }), 2.6));
    assert.ok(b.max.y < 2.605 && b.min.y > -0.001, `${heading} ${rail} ${b.min.y} ${b.max.y}`);
  }
});
