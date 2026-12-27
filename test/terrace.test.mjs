// A home above the ground, its terraces and the steps down (src/terrace.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { openSides, raisedOf, standsOutside, stepsAt, stepsSnap } = await vite.ssrLoadModule('/src/terrace.ts');
const { aimAt } = await vite.ssrLoadModule('/src/arrange.ts');
const { surfacesOf } = await vite.ssrLoadModule('/src/surfaces.ts');

const pts = (l) => l.map(([x, y]) => ({ x, y }));
const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.2, exterior: true });
const house = (...decks) => ({
  id: 'f', name: '', height: 2.6, furniture: [], openings: [],
  walls: [wall('t', 0, 0, 5, 0), wall('r', 5, 0, 5, 4), wall('b', 5, 4, 0, 4), wall('l', 0, 4, 0, 0)],
  rooms: [{ id: 'in', name: 'Living', type: 'living', poly: pts([[0.1, 0.1], [4.9, 0.1], [4.9, 3.9], [0.1, 3.9]]) }, ...decks.map((d, i) => ({ id: `d${i}`, name: 'Terrace', type: 'deck', poly: pts(d) }))],
});
const len = (l) => l.reduce((s, e) => s + Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y), 0);
const near = (a, b, d = 0.12) => assert.ok(Math.abs(a - b) <= d, `${a} is not about ${b}`);

test('the height above the ground: unset, within limits, and never in a block', () => {
  const at = (raised, place = 'lawn') => raisedOf({ raised, location: { place }, floors: [] });
  assert.deepEqual([at(undefined), at(0.45), at(0.1), at(9), at('x'), at(0.45, 'block')], [0, 0.45, 0, 1.5, 0, 0]);
});

test('a terrace is open where neither the house nor another terrace is', () => {
  const right = [[5.1, 0], [8, 0], [8, 4], [5.1, 4]];
  near(len(openSides(house(right))), 2.9 * 2 + 4);
  near(len(openSides(house(right, [[8, 0], [10, 0], [10, 4], [8, 4]]))), 4.9 * 2 + 4, 0.2);
});

test('a terrace all around, with its ends against each other, is open only on the outside', () => {
  const ring = [[-0.1, -0.1], [-0.1, 4.1], [5.1, 4.1], [5.1, -0.1], [-0.1, -0.1], [-0.1, -2], [7, -2], [7, 6], [-2, 6], [-2, -2], [-0.1, -2]];
  for (const r of [ring, [...ring].reverse()]) {
    const s = openSides(house(r));
    near(len(s), 2 * (9 + 8), 0.2);
    for (const e of s) assert.ok(e.out.x * ((e.a.x + e.b.x) / 2 - 2.5) + e.out.y * ((e.a.y + e.b.y) / 2 - 2) > 0, 'points outwards');
  }
});

test('steps turn to the edge, stay within it, and go down away from it', () => {
  const f = house([[5.1, 0], [8, 0], [8, 4], [5.1, 4]]), at = stepsSnap(f, { x: 8.4, y: 3.6 }, 2, 0.72);
  assert.deepEqual(at, { x: 8.36, y: 3, rot: 270 });
  assert.equal(stepsSnap(f, { x: 12, y: 2 }, 2, 0.72), null);
  const steps = [{ kind: 'terrace-steps', w: 2, d: 0.72, ...at }], y = (x) => stepsAt(steps, { x, y: 3 }, 0.45);
  near(y(8.1), -0.15, 1e-9); near(y(8.6), -0.3, 1e-9);
  assert.equal(y(9), null);
});

test('what stands away from the house and its terraces stands on the ground', () => {
  const f = house([[5.1, 0], [8, 0], [8, 4], [5.1, 4]]), foot = () => pts([[-0.1, -0.1], [5.1, -0.1], [5.1, 4.1], [-0.1, 4.1]]);
  const put = (kind, x, y, more) => { const fu = { id: `${kind}${x}`, kind, x, y, w: 1, d: 1, rot: 0, ...more }; f.furniture.push(fu); return standsOutside(f, fu, foot); };
  assert.deepEqual([put('car', 2, 8), put('chair', 2, 2), put('chair', 7, 2), put('column', 5, 2)], [true, false, false, false]);
  assert.deepEqual([put('dining-table', -3, 2), put('vase', -3, 2, { w: 0.1, d: 0.1, z: 0.74 })], [true, true], 'a table in the garden, and what is on it');
  assert.deepEqual([put('radiator', 2, -0.3), put('pendant', 2, -3), put('terrace-steps', 8.5, 2), put('beam', 2, 6)], [false, false, false, false], 'part of the house');
});

test('aiming at a table on the ground, from a floor above it', () => {
  const f = house(), table = { id: 't', kind: 'dining-table', x: -3, y: 2, w: 1.6, d: 0.9, rot: 0 }, vase = { id: 'v', kind: 'vase', x: 0, y: 0, w: 0.1, d: 0.1, rot: 0 };
  f.furniture.push(table);
  const top = surfacesOf(table)[0].z, sight = { x: -3, y: 2, up: 5, dx: 0.0001, dy: 0, du: -1 };
  const slant = { x: -7, y: 2, up: 4 + top - 0.45, dx: 1, dy: 0, du: -1 }; // meets the table's middle when it stands 45 cm lower
  assert.equal(aimAt(f, vase, sight, { x: 0, y: 0, up: 0 }, 0.3).on.id, 't');
  near(aimAt(f, vase, { ...slant, low: () => -0.45 }, { x: 0, y: 0, up: 0 }, 0.3).x, -3, 0.02);
});
