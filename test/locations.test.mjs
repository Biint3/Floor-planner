// The surroundings of a home (src/locations.ts, src/scenery-*.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { blockOf, entrances, facing, Frame, keepSide, PLACES, placeOf, storeyIn, viewSide } = await vite.ssrLoadModule('/src/locations.ts');
const { blockSite, planBlock } = await vite.ssrLoadModule('/src/scenery-block.ts');
const { siteFor } = await vite.ssrLoadModule('/src/scenery-places.ts');
const { footprintPolygon } = await vite.ssrLoadModule('/src/rooms.ts');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.3, exterior: true });
const open = (id, wallId, t, kind, width = 1.2) => ({ id, wallId, t, kind, width });
/** 9 × 7 m: windows at the top and the bottom, the front door on the right, nothing on the left. */
const floor = (openings) => ({
  id: 'f', name: '', height: 2.6, furniture: [],
  rooms: [{ id: 'r', name: 'Stue', type: 'living', poly: [[0.15, 0.15], [8.85, 0.15], [8.85, 6.85], [0.15, 6.85]].map(([x, y]) => ({ x, y })) }],
  walls: [wall('top', 0, 0, 9, 0), wall('right', 9, 0, 9, 7), wall('bottom', 9, 7, 0, 7), wall('left', 0, 7, 0, 0)],
  openings: openings ?? [open('w1', 'bottom', 0.3, 'window', 2), open('w2', 'bottom', 0.7, 'window', 2), open('w3', 'top', 0.5, 'window'), open('d', 'right', 0.5, 'door', 0.9)],
});
const project = (o = {}, floors = [floor()]) => ({ id: 'p', name: 'Home', floors, facade: 'white', roof: 'gable', roofPitch: 30, updated: 0, ...o });

test('a design without a location, or with an unknown one, stands on the lawn', () => {
  assert.equal(placeOf(project()), 'lawn');
  assert.equal(placeOf(project({ location: { place: 'moon' } })), 'lawn');
  assert.equal(placeOf(project({ location: { place: 'lake' } })), 'lake');
});

test('the floor is read from the address', () => {
  assert.equal(storeyIn('Ådalsvej 65, 2. mf, 2720 Vanløse'), 2);
  assert.equal(storeyIn('Damhus Boulevard 1, st. th., 2610 Rødovre'), 0);
  assert.equal(storeyIn('Valhøjs Alle 88, 1. 4.'), 1);
  assert.equal(storeyIn('3. sal'), 3);
  assert.equal(storeyIn('Mariel countryhome'), null);
  assert.equal(storeyIn('Vej 4, 2720 Vanløse'), null);
});

test('the block always holds the home, whatever is stored', () => {
  assert.deepEqual(blockOf(project({ name: 'Vej 1, 4. tv' })), { storey: 4, storeys: 6 });
  for (const location of [{ place: 'block', storey: 6, storeys: 2 }, { place: 'block', storey: 99 }, { place: 'block', storey: 'x', storeys: null }, { place: 'block', storey: -3 }]) {
    const b = blockOf(project({ location }, [floor(), floor()]));
    assert.ok(b.storey >= 0 && b.storeys >= b.storey + 2 && b.storeys <= 16, JSON.stringify(b));
  }
});

test('it looks out where the windows are, and neighbours join where there are none', () => {
  const f = floor(), foot = footprintPolygon(f), doors = entrances(f, foot);
  assert.equal(viewSide(f), 0);
  assert.equal(doors.length, 1);
  assert.equal(doors[0].side, 1);
  const b = planBlock(f, foot, new Frame(foot, 0), doors);
  assert.deepEqual(b.joins, [false, true, false, true]);
  assert.ok(b.gap[1] > 2 && !b.gap[3], 'a stairwell at the front door only');
  assert.equal(b.edges.reduce((n, e) => n + e.holes.length, 0), 4);
});

test('a home stays the way it stands when its windows change', () => {
  const wide = floor([open('w1', 'bottom', 0.3, 'window', 2), open('s', 'right', 0.5, 'slider', 5)]);
  assert.equal(viewSide(wide), 1);
  const p = project({ location: { place: 'pond', turn: 1 } });
  assert.equal(facing(p), 1);
  keepSide(p);
  assert.deepEqual(p.location, { place: 'pond', turn: 1, side: 0 });
  p.floors = [wide];
  keepSide(p);
  assert.equal(facing(p), 1);
  assert.equal(facing(project({ location: { place: 'pond', side: 'x', turn: 7 } })), 3);
  const lawn = project(); keepSide(lawn);
  assert.equal(lawn.location, undefined);
});

test('the frame of the surroundings goes there and back', () => {
  const foot = footprintPolygon(floor());
  for (let k = 0; k < 4; k++) { const fr = new Frame(foot, k), p = fr.out(fr.in({ x: 3, y: 1 })); assert.ok(Math.hypot(p.x - 3, p.y - 1) < 1e-9); }
});

test('every place can be made for ordinary and odd homes', () => {
  for (const f of [floor(), floor([]), floor(['top', 'right', 'bottom', 'left'].map((w) => open(w, w, 0.5, 'window')))]) {
    const foot = footprintPolygon(f), doors = entrances(f, foot);
    for (let side = 0; side < 4; side++) for (const { id } of PLACES) {
      const p = project({ location: { place: id } }, [f]), fr = new Frame(foot, side);
      const s = id === 'block' ? blockSite(p, foot, fr, doors, '#444444') : siteFor(id, fr, 4.65, 3.65, doors, []);
      for (const m of [s.solid, s.far, s.facade, s.brick, s.roof, s.glass, s.lamps]) assert.ok(m.geometry().getAttribute('position').array.every(Number.isFinite), id);
      for (const [x, z] of [[0, 0], [30, 30], [-300, 200]]) assert.ok(Number.isFinite(s.ground.height(x, z)), id);
      assert.ok(s.ground.height(0, 0) < 0, `${id}: the ground stays below the floor`);
    }
  }
});
