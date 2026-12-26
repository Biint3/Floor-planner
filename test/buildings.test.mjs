// The other buildings on the plot of a home (src/buildings.ts). Made-up data only.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const m = new Map();
Object.assign(globalThis, {
  window: globalThis, dispatchEvent: () => true, addEventListener() {},
  location: { hash: '', href: 'https://app.example/', protocol: 'https:' },
  localStorage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) },
});
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const B = await vite.ssrLoadModule('/src/buildings.ts');
const { allFloors, standing } = await vite.ssrLoadModule('/src/model.ts');
const { mergePlans } = await vite.ssrLoadModule('/src/merge.ts');
const { planDiff, patched, isEmpty } = await vite.ssrLoadModule('/src/livepatch.ts');
const { roomNames } = await vite.ssrLoadModule('/src/roomnames.ts');
const { shoppingList } = await vite.ssrLoadModule('/src/shopping.ts');
const { Store } = await vite.ssrLoadModule('/src/store.ts');

const home = (o = {}) => {
  const c = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 6 }, { x: 0, y: 6 }];
  return {
    id: 'p', name: 'Cabin', updated: 1, facade: 'white', roof: 'gable', roofPitch: 30, location: { place: 'pond', turn: 0, side: 0 }, ...o,
    floors: [{ id: 'f1', name: 'Ground', height: 2.6, openings: [], furniture: [], walls: c.map((a, i) => ({ id: `w${i}`, a, b: c[(i + 1) % 4], thickness: 0.2, exterior: true })), rooms: [{ id: 'r1', name: 'Room', type: 'living', poly: c }] }],
  };
};
const kind = (id) => B.KINDS.find((k) => k.id === id).make();
const near = (a, b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.02, `${JSON.stringify(a)} is not ${JSON.stringify(b)}`);
const copy = (x) => JSON.parse(JSON.stringify(x));

test('a building is seen as if it were the home, and changes land in it alone', () => {
  const p = home({ north: 90 }), b = B.addBuilding(p, 'Warehouse', kind('warehouse'), { at: { x: 20, y: -5 }, turn: 30 }), v = B.seenFrom(p, b.id);
  assert.equal(v, B.seenFrom(p, b.id));
  assert.equal(B.seenFrom(p, null), p);
  assert.equal(v.floors, b.floors);
  assert.equal(v.name, 'Cabin');
  assert.equal(v.facade, 'redwood');
  v.facade = 'grey'; v.raised = 0.4; v.name = 'Lake house';
  assert.deepEqual([p.facade, b.facade, p.raised, b.raised, p.name, b.name], ['white', 'grey', undefined, 0.4, 'Lake house', 'Warehouse']);
  delete v.raised;
  assert.ok(!('raised' in b) && !('raised' in v));
  assert.equal(JSON.parse(JSON.stringify(v)).floors[0].id, b.floors[0].id);
  // north turns with the plan, and set there it is the same north
  const seen = v.north; v.north = seen;
  assert.equal(p.north, 90);
  assert.equal(allFloors(p).length, 2);
});

test('a point goes from the plan of one building to another and back', () => {
  for (const side of [0, 1, 2, 3]) {
    const p = home({ location: { place: 'pond', turn: 1, side } }), b = B.addBuilding(p, 'Shed', kind('shed'), { at: { x: 12, y: -9 }, turn: 40 });
    const q = { x: 1.2, y: 0.4 };
    near(B.fromLand(b, B.toLand(b, q)), q);
    const l = B.between(p, b.id, null)(q);
    near(B.between(p, null, b.id)(l), q);
    // the turn between the two plans is that of a line drawn in both
    const o = B.between(p, b.id, null)({ x: 0, y: 0 }), e = B.between(p, b.id, null)({ x: 1, y: 0 });
    const a = (B.turnOf(p, b) * Math.PI) / 180;
    near({ x: e.x - o.x, y: e.y - o.y }, { x: Math.cos(a), y: Math.sin(a) });
  }
});

test('with other surroundings the buildings stay where they are beside the home', () => {
  const p = home(), b = B.addBuilding(p, 'Shed', kind('shed'), { at: { x: 12, y: -9 }, turn: 40 });
  const at = B.between(p, b.id, null)({ x: 1, y: 1 }), t = B.turnOf(p, b);
  B.keepPlaces(p, () => { p.location = { place: 'lake', side: 3, turn: 0 }; });
  near(B.between(p, b.id, null)({ x: 1, y: 1 }), at);
  assert.equal(B.degrees(B.turnOf(p, b)), B.degrees(t));
});

test('every kind has a door, rooms and a free spot, and never lands on another', () => {
  const p = home();
  for (const k of B.KINDS) {
    const plan = k.make(), s = B.spots(p, plan)[0];
    assert.ok(s && plan.floors[0].rooms.length && plan.floors[0].openings.some((o) => o.kind !== 'window'), k.id);
    const b = B.addBuilding(p, k.label, plan, s);
    assert.ok(B.isClear(p, B.cornersOf(B.boxOf(b.floors)).map((q) => B.toLand(b, q)), b.id), k.id);
  }
  assert.equal(B.isClear(p, [{ x: -1, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }]), false);
  assert.equal(B.freeName(p, 'Garage'), 'Garage 2');
});

test('a copy shares no id with the first, and its paint and doors still fit', () => {
  const p = home(), b = B.addBuilding(p, 'Guest', kind('guest'), { at: { x: 20, y: 0 }, turn: 0 }), f = b.floors[0];
  f.walls[0].paint = { [`+${f.rooms[0].id}`]: 'panel' };
  const c = B.copyOf(b), g = c.floors[0], ids = (x) => [x.id, ...x.walls, ...x.openings, ...x.rooms, ...x.furniture].map((y) => y.id ?? y);
  assert.ok(!ids(g).some((i) => ids(f).includes(i)));
  assert.ok(g.openings.every((o) => g.walls.some((w) => w.id === o.wallId)));
  assert.deepEqual(g.walls[0].paint, { [`+${g.rooms[0].id}`]: 'panel' });
});

test('two people work in different buildings at once', () => {
  const base = home(), b = B.addBuilding(base, 'Shed', kind('shed'), { at: { x: 12, y: -9 }, turn: 0 });
  const mine = copy(base), theirs = copy(base);
  mine.buildings[0].floors[0].furniture.push({ id: 'x', kind: 'plant', x: 0, y: 0, w: 0.4, d: 0.4, rot: 0 });
  theirs.floors[0].height = 3; theirs.buildings[0].at = { x: 14, y: -9 };
  const out = mergePlans(base, mine, theirs);
  assert.equal(out.floors[0].height, 3);
  assert.deepEqual(out.buildings[0].at, { x: 14, y: -9 });
  assert.equal(out.buildings[0].floors[0].furniture.length, 1);
  const d = planDiff(base, mine);
  assert.ok(!isEmpty(d));
  assert.equal(patched(copy(base), d, new Set()).buildings[0].floors[0].furniture.length, 1);
  assert.equal(b.name, 'Shed');
});

test('undoing a new building goes back to the home', () => {
  const s = new Store();
  s.open(home());
  s.checkpoint();
  const id = B.addBuilding(s.whole, 'Shed', kind('shed'), { at: { x: 12, y: -9 }, turn: 0 }).id;
  s.ui.building = id;
  assert.equal(s.floor.id, s.whole.buildings[0].floors[0].id);
  s.mutate((p) => { p.floors[0].name = 'Shed floor'; });
  assert.equal(s.whole.floors[0].name, 'Ground');
  s.undo();
  assert.equal(s.building?.id, id);
  s.undo();
  assert.equal(s.building, null);
  assert.equal(s.floor.id, 'f1');
});

test('what stands in another building is on the shopping list, under its own room', () => {
  const p = home(), b = B.addBuilding(p, 'Guest house', kind('guest'), { at: { x: 20, y: 0 }, turn: 0 });
  p.floors[0].rooms[0].name = 'Bath';
  assert.deepEqual([...roomNames(p, 'Other').values()], ['Bath', 'Guest room (Guest house)', 'Bath (Guest house)']);
  assert.ok(JSON.stringify(shoppingList(p, { have: [], prices: {} }, 'dk')).includes('Guest room (Guest house)'));
  assert.equal(b.name, 'Guest house');
});

const start = (...all) => { m.clear(); m.set('fp.projects.v1', JSON.stringify(all)); m.set('fp.current.v1', all[0].id); return new Store(); };
const get = (s, id) => s.listProjects().find((p) => p.id === id);
const shed = (s) => { s.mutate(() => B.addBuilding(s.whole, 'Shed', kind('shed'), { at: { x: 12, y: -9 }, turn: 0 })); s.save(); return s.whole.buildings.at(-1).id; };

test('a building is in every variant, follows what is changed in one, and stays the latest edit there', () => {
  const s = start(home(), home({ id: 'q', caseId: 'p', updated: 2 }), home({ id: 'other' })), id = shed(s);
  assert.deepEqual(['p', 'q', 'other'].map((x) => get(s, x).buildings?.length), [1, 1, undefined]);
  assert.ok(get(s, 'q').updated > 2 && get(s, 'q').updated < get(s, 'p').updated);
  // changed in the other variant
  s.open(get(s, 'q'), true);
  s.ui.building = id;
  s.mutate((p) => { p.facade = 'grey'; p.floors[0].height = 3; });
  s.ui.building = null;
  s.mutate((p) => { p.facade = 'logs'; });
  s.save();
  assert.deepEqual([get(s, 'p').facade, get(s, 'p').buildings[0].facade, get(s, 'p').buildings[0].floors[0].height], ['white', 'grey', 3]);
  // an edit of the home alone leaves the other variant as it was
  const was = get(s, 'p').updated;
  s.mutate((p) => { p.facade = 'white'; }); s.save();
  assert.equal(get(s, 'p').updated, was);
  // deleted, and brought back
  s.mutate(() => B.removeBuilding(s.whole, id)); s.save();
  assert.equal(get(s, 'p').buildings, undefined);
  s.undo(); s.save();
  assert.equal(get(s, 'p').buildings[0].facade, 'grey');
});

test('a variant leaves a building out for itself, and it keeps following along', () => {
  const s = start(home(), home({ id: 'q', caseId: 'p' })), id = shed(s);
  s.ui.building = id;
  s.mutate(() => B.setOff(s.whole, id, true)); s.save();
  assert.deepEqual([standing(s.whole).length, standing(get(s, 'q')).length], [0, 1]);
  assert.equal(get(s, 'q').buildingsOff, undefined);
  s.open(get(s, 'q'), true);
  s.mutate(() => { s.whole.buildings[0].name = 'Tool shed'; }); s.save();
  assert.equal(get(s, 'p').buildings[0].name, 'Tool shed');
  assert.equal(standing(get(s, 'p')).length, 0);
  s.open(get(s, 'p'), true);
  assert.equal(shoppingList(s.whole, { have: [], prices: {} }, 'dk').lines?.length ?? 0, 0);
  s.mutate(() => B.setOff(s.whole, id, false));
  assert.equal(s.whole.buildingsOff, undefined);
  assert.equal(standing(s.whole).length, 1);
});

test('new variants and plans moved into the case get its buildings', () => {
  const s = start(home(), home({ id: 'far' })); shed(s);
  s.open({ id: 'new', name: 'Cabin', caseId: 'p', updated: 5, floors: [{ id: 'g', name: 'Ground', height: 2.6, walls: [], openings: [], rooms: [], furniture: [] }] }); s.save();
  assert.equal(get(s, 'new').buildings.length, 1);
  assert.equal(get(s, 'new').location.place, 'pond');
  s.refile(['far'], (p) => { p.caseId = 'p'; });
  s.poolBuildings('far');
  assert.equal(get(s, 'far').buildings.length, 1);
});

test('a variant with another side to the view has the building on the same side of the home', () => {
  const s = start(home(), home({ id: 'q', caseId: 'p', location: { place: 'pond', turn: 1, side: 1 } })), id = shed(s);
  const a = s.whole, b = get(s, 'q');
  near(B.between(a, id, null)({ x: 1, y: 1 }), B.between(b, id, null)({ x: 1, y: 1 }));
  // other surroundings turn the land in this variant only: nothing moves beside the home
  s.mutate((p) => B.keepPlaces(p, () => { p.location = { place: 'lake', side: 3, turn: 0 }; })); s.save();
  assert.deepEqual(get(s, 'q').buildings, b.buildings);
});
