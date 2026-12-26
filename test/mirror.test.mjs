// Mirroring furniture (src/mirror.ts): the piece, what stands on it, and groups.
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
const { DEF, symbol2D } = await vite.ssrLoadModule('/src/furniture.ts');
const { canMirror, mirror, mirrorGroup } = await vite.ssrLoadModule('/src/mirror.ts');
const { footprint } = await vite.ssrLoadModule('/src/corners.ts');
const { surfacesOf, settle, toRoom } = await vite.ssrLoadModule('/src/surfaces.ts');
const { buildModel } = await vite.ssrLoadModule('/src/three-furniture.ts');
const { shownOn } = await vite.ssrLoadModule('/src/unpack.ts');
const { stairLayout } = await vite.ssrLoadModule('/src/structure.ts');

const piece = (kind, o = {}) => ({ id: kind, kind, x: 0, y: 0, w: DEF[kind].w, d: DEF[kind].d, rot: 0, ...o });
const floor = (...furniture) => ({ height: 2.6, walls: [], openings: [], rooms: [], furniture });
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-3, `${msg ?? ''} ${a} ≈ ${b}`);
const box = (f) => { const g = buildModel(f, 2.6); g.updateMatrixWorld(true); return new THREE.Box3().setFromObject(g); };

test('a mirrored piece stays in its place with its back where it was, and mirroring twice undoes it', () => {
  for (const rot of [0, 90, 180, 270]) for (const kind of ['desk', 'pram', 'bike-cargo-trike', 'unit-corner', 's-ikea-mittzon-desk-120x60-oak-white']) {
    const f = piece(kind, { x: 1, y: 2, rot }), was = { ...f };
    mirror(floor(f), f);
    assert.deepEqual(f, { ...was, mirrored: true });
    mirror(floor(f), f);
    assert.deepEqual(f, was);
  }
});
test('the model and the symbol are the other way round', () => {
  for (const kind of ['pram', 'plant-strelitzia', 'bathtub']) {
    const a = box(piece(kind)), b = box(piece(kind, { mirrored: true }));
    near(b.min.x, -a.max.x, kind); near(b.max.x, -a.min.x, kind); near(b.min.z, a.min.z, kind); near(b.max.y, a.max.y, kind);
  }
  assert.match(symbol2D('fridge', 0.6, 0.6, undefined, undefined, undefined, piece('fridge', { mirrored: true })), /^<g transform="scale\(-1 1\)">.*<text transform="scale\(-1 1\)" x="0"/);
});
test('what stands on a piece goes to the other side of it', () => {
  for (const rot of [0, 90, 210]) {
    const base = piece('sideboard', { x: 3, y: 1, rot }), at = toRoom(base, { x: 0.5, y: 0.05 }), t = piece('vase', { ...at, rot: rot + 20 }), f = floor(base, t);
    settle(f, t);
    const z = t.z;
    mirror(f, base);
    const to = toRoom(base, { x: -0.5, y: 0.05 });
    near(t.x, to.x); near(t.y, to.y); assert.equal(t.z, z); near(t.rot, (rot + 340) % 360);
  }
});
test('the things a piece is shown with come off where they were drawn', () => {
  const a = shownOn(piece('sideboard'), 2.6), b = shownOn(piece('sideboard', { mirrored: true }), 2.6);
  assert.ok(a.length && a.some((o) => Math.abs(o.x) > 0.05));
  a.forEach((o, i) => { near(b[i].x, -o.x); near(b[i].y, o.y); near((b[i].rot + o.rot) % 360, 0); assert.ok(b[i].mirrored); });
});
test('pieces with a left and a right version change to the other one', () => {
  const s = piece('sofa-chaise-left'); mirror(floor(s), s);
  assert.equal(s.kind, 'sofa-chaise-right'); assert.ok(!s.mirrored);
  const l = piece('stairs-l', { stairs: { rail: 'left' } }), steps = stairLayout(l).walk; mirror(floor(l), l);
  assert.deepEqual(l.stairs, { rail: 'right', turn: 'left' });
  stairLayout(l).walk.forEach((p, i) => near(p.x, -steps[i].x));
  const i = piece('stairs'); mirror(floor(i), i); assert.equal(i.stairs.rail, 'left');
});
test('shelves and the floor under a mirrored piece are mirrored too', () => {
  const own = surfacesOf(piece('s-ikea-brytning-desk-unit-green')), other = surfacesOf(piece('s-ikea-brytning-desk-unit-green', { mirrored: true }));
  own.forEach((b, i) => { near(other[i].x0, -b.x1); near(other[i].x1, -b.x0); });
  const L = piece('sofa-chaise-left');
  assert.deepEqual(footprint({ ...L, mirrored: true }).map((p) => p.x).sort(), footprint({ ...L, kind: 'sofa-chaise-right' }).map((p) => p.x).sort());
});
test('a group is mirrored as a whole, left to right in the plan', () => {
  const bed = piece('bed-double', { x: 1, y: 1, w: 1.8, d: 2 }), chair = piece('armchair', { x: 3, y: 2, w: 0.8, d: 0.8, rot: 90 }), lamp = piece('table-lamp', { x: 1.2, y: 1 }), f = floor(bed, chair, lamp);
  settle(f, lamp);
  mirrorGroup(f, [{ type: 'furniture', id: 'bed-double' }, { type: 'furniture', id: 'armchair' }]);
  // together they reach from 0.1 to 3.4
  near(bed.x, 2.5); near(chair.x, 0.5); near(lamp.x, 2.3); near(chair.y, 2);
  assert.deepEqual([bed.rot, chair.rot], [0, 270]);
});
test('things without sides have no Mirror', () => {
  assert.deepEqual(['rug', 'column', 'stool', 'wall-clock'].map((kind) => canMirror({ kind })), [false, false, false, false]);
  assert.ok(['chair', 'dresser', 'desk', 'tv', 'stairs', 'car'].every((kind) => canMirror({ kind })));
});
