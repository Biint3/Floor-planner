// Railings around balconies (src/railings.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { setRailing, railingOf } = await vite.ssrLoadModule('/src/railings.ts');
const { polyArea, wallSolidSpans } = await vite.ssrLoadModule('/src/model.ts');
const { footprintPolygon, detectRooms } = await vite.ssrLoadModule('/src/rooms.ts');

const wall = (id, ax, ay, bx, by, thickness = 0.2) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness, exterior: true });
const deck = (...pts) => ({ id: 'deck', name: 'Balcony', type: 'deck', poly: pts.map(([x, y]) => ({ x, y })) });
const RAIL = { style: 'bars', height: 1.1 };
/** A 5 × 4 m room with its top wall at y = 0; the balcony goes above it. */
const house = (rooms = [], extra = []) => ({
  id: 'f', name: '', height: 2.6, furniture: [], openings: [], rooms: [{ id: 'in', name: 'Living', type: 'living', poly: [[0.1, 0.1], [4.9, 0.1], [4.9, 3.9], [0.1, 3.9]].map(([x, y]) => ({ x, y })) }, ...rooms],
  walls: [wall('top', 0, 0, 5, 0), wall('right', 5, 0, 5, 4), wall('bottom', 5, 4, 0, 4), wall('left', 0, 4, 0, 0), ...extra],
});
const rails = (f) => f.walls.filter((w) => w.rail).map((w) => w.id).sort();
const walled = () => house([deck([0.06, -1.24], [4.94, -1.24], [4.94, -0.1], [0.06, -0.1])], [wall('bl', 0, 0, 0, -1.3, 0.12), wall('bt', 0, -1.3, 5, -1.3, 0.12), wall('br', 5, -1.3, 5, 0, 0.12)]);

test('the three outer walls become railings and the house wall stays; and back', () => {
  const f = walled(), before = JSON.stringify(f);
  assert.equal(railingOf(f, f.rooms[1]), 'wall');
  assert.equal(setRailing(f, f.rooms[1], RAIL), 3);
  assert.deepEqual(rails(f), ['bl', 'br', 'bt']);
  assert.deepEqual(railingOf(f, f.rooms[1]), RAIL);
  setRailing(f, f.rooms[1], null);
  assert.equal(JSON.stringify(f), before);
});

test('a balcony behind a railing is outside the building but still a closed room', () => {
  const f = walled(), whole = polyArea(footprintPolygon(f));
  setRailing(f, f.rooms[1], RAIL);
  assert.ok(whole - polyArea(footprintPolygon(f)) > 5);
  assert.ok(Math.abs(polyArea(footprintPolygon(f, true)) - whole) < 0.01);
  assert.equal(detectRooms(f).length, 2);
});

test('the house wall stays when the room behind it was never drawn', () => {
  const f = walled();
  f.rooms.shift();
  setRailing(f, f.rooms[0], RAIL);
  assert.deepEqual(rails(f), ['bl', 'br', 'bt']);
});

test('a side wall that carries on along the house is split at the house', () => {
  const f = walled();
  f.walls = f.walls.filter((w) => !['left', 'bl'].includes(w.id));
  f.walls.push(wall('long', 0, 4, 0, -1.3, 0.12));
  f.openings.push({ id: 'win', wallId: 'long', t: 2 / 5.3, width: 1, kind: 'window' });
  setRailing(f, f.rooms[1], RAIL);
  const left = f.walls.filter((w) => w.a.x === 0 && w.b.x === 0);
  assert.equal(left.length, 2);
  assert.deepEqual(left.filter((w) => w.rail).map((w) => [w.a.y, w.b.y].map((v) => +v.toFixed(3)).sort()), [[-1.3, 0].sort()]);
  const home = f.walls.find((w) => w.id === f.openings[0].wallId);
  assert.ok(!home.rail && Math.abs(home.a.y + (home.b.y - home.a.y) * f.openings[0].t - 2) < 1e-6);
});

test('a balcony without walls gets a railing on its three open sides, joined to the house', () => {
  const f = house([deck([1, -0.1], [3, -0.1], [3, -1.3], [1, -1.3])]);
  assert.equal(railingOf(f, f.rooms[1]), 'open');
  assert.equal(setRailing(f, f.rooms[1], RAIL), 3);
  const made = f.walls.filter((w) => w.rail), ends = made.flatMap((w) => [w.a, w.b]).map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).sort();
  assert.deepEqual(ends, ['0.95,-1.35', '0.95,-1.35', '0.95,0.00', '3.05,-1.35', '3.05,-1.35', '3.05,0.00'].sort());
  assert.deepEqual(railingOf(f, f.rooms[1]), RAIL);
  assert.equal(setRailing(f, f.rooms[1], { ...RAIL, style: 'glass' }), 3);
  assert.equal(f.walls.length, 7);
});

test('a window in a wall shown as a railing is out of sight, a door is a gate', () => {
  const f = walled(), w = f.walls.find((x) => x.id === 'bt');
  f.openings.push({ id: 'a', wallId: 'bt', t: 0.3, width: 1, kind: 'window' }, { id: 'b', wallId: 'bt', t: 0.7, width: 0.8, kind: 'door' });
  assert.equal(wallSolidSpans(f, w).holes.length, 2);
  w.rail = { ...RAIL };
  assert.deepEqual(wallSolidSpans(f, w).holes.map((h) => h.o.id), ['b']);
});
