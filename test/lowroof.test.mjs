// The low roof beside a taller part of the house (src/lowroof.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { lowRoofAt, lowRoofOf, lowRoofPlace, LOW_THICK } = await vite.ssrLoadModule('/src/lowroof.ts');

/** A floor with walls 20 cm thick around an outline of its outer faces. */
const floor = (pts, rooms = []) => ({
  id: 'f', name: '', height: 2.6, furniture: [], openings: [], rooms,
  walls: pts.map(([x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return { id: `w${i}`, a: { x, y }, b: { x: u, y: v }, thickness: 0.2, exterior: true }; }),
});
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const home = (low, high, rooms) => ({ lowRoof: { pitch: 10, color: 'red' }, floors: [floor(low), floor(high, rooms)] });
const near = (a, b, d = 0.12) => assert.ok(Math.abs(a - b) <= d, `${a} is not about ${b}`);

test('it lies on the part without a floor above, its ridge against the taller part', () => {
  const r = lowRoofOf(home(box(0, 0, 11, 5), box(0, 0, 4, 5)), 0);
  assert.deepEqual(r.u, { x: 1, y: 0 });
  near(r.at.x, 4.1); near(r.at.y, 2.5); near(r.len, 7); near(r.half, 2.6);
  assert.equal(r.flat.length, 0);
  near(lowRoofAt(r, { x: 5, y: 2.5 }), 2.6 * r.k + LOW_THICK, 0.03);
  assert.ok(lowRoofAt(r, { x: 5, y: 0.5 }) < lowRoofAt(r, { x: 5, y: 2 }));
  assert.equal(lowRoofAt(r, { x: 2, y: 2.5 }), null);
});

test('a flat one is level on top and only goes down along its edges', () => {
  const p = home(box(0, 0, 11, 5), box(0, 0, 4, 5)); p.lowRoof = { pitch: 18, color: 'red', top: 'flat' };
  const r = lowRoofOf(p, 0), at = (x, y) => lowRoofAt(r, { x, y });
  assert.equal(at(6, 2.5), at(9, 1.5));
  assert.equal(at(6, 0.2), at(6, 1.5));
  near(at(6, 1.5) - at(6, -0.9), 0.9 * r.k, 0.05);
  assert.ok(at(6, -0.9) < at(6, -0.4) && at(11.9, 2.5) < at(11.4, 2.5), 'down on every open side');
});

test('it can lean the other way, and over a bay in line with it', () => {
  assert.deepEqual(lowRoofOf(home(box(0, 0, 11, 5), box(7, 0, 11, 5)), 0).u, { x: -1, y: 0 });
  const r = lowRoofOf(home([[0, 1], [3, 1], [3, 0], [11, 0], [11, 5], [0, 5]], box(0, 1, 4, 5)), 0);
  assert.equal(r.flat.length, 0);
  assert.equal(r.past.filter((s) => s.deep > 0.8).length, 1);
});

test('no low roof under a terrace, without a lower part, or when none is asked for', () => {
  const deck = [{ id: 'd', name: 'Terrace', type: 'deck', poly: box(4.1, 0.1, 10.9, 4.9).map(([x, y]) => ({ x, y })) }];
  assert.equal(lowRoofPlace(home(box(0, 0, 11, 5), box(0, 0, 4, 5), deck), 0), null);
  assert.equal(lowRoofPlace(home(box(0, 0, 11, 5), box(0, 0, 11, 5)), 0), null);
  const p = home(box(0, 0, 11, 5), box(0, 0, 4, 5)); delete p.lowRoof;
  assert.equal(lowRoofOf(p, 0), null);
  assert.ok(lowRoofPlace(p, 0));
});
