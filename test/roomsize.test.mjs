// Changing the width or depth of a room, with everything in the side that moves (src/roomsize.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { measuresOf, readSizes, resizeRoom, sideInfo, sizeText, usualOptions } = await vite.ssrLoadModule('/src/roomsize.ts');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.1 });
const rect = (id, x0, y0, x1, y1, type = 'other') => ({ id, name: id, type, poly: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] });
const win = (id, wallId, from, to, L, kind = 'window') => ({ id, wallId, t: (from + to) / 2 / L, width: to - from, kind });
const piece = (id, kind, x, y, w = 0.4, d = 0.4) => ({ id, kind, x, y, w, d, rot: 0 });
/** Two rooms side by side (4 and 6 m) with a terrace on the right; the top and bottom are in two pieces. Upstairs one room over all of it. */
const plan = () => [{
  id: 'g', name: 'Ground', height: 2.6,
  walls: [wall('t1', 0, 0, 4, 0), wall('t2', 4, 0, 10, 0), wall('b1', 0, 5, 4, 5), wall('b2', 4, 5, 10, 5), wall('left', 0, 0, 0, 5), wall('mid', 4, 0, 4, 5), wall('right', 10, 0, 10, 5)],
  openings: [win('mid-of-b2', 'b2', 1, 3.5, 6), win('corner', 'b2', 3.5, 5.95, 6), win('door', 't2', 1, 1.9, 6, 'door'), win('in-right', 'right', 2, 4, 5, 'slider')],
  rooms: [rect('one', 0.05, 0.05, 3.95, 4.95), rect('two', 4.05, 0.05, 9.95, 4.95), rect('terrace', 10.05, 0, 13, 5, 'deck')],
  furniture: [piece('post', 'column', 10, 5, 0.2, 0.2), piece('stove', 'wood-stove', 9.6, 2), piece('table', 'coffee-round', 7, 2), piece('chair', 'armchair', 12, 2)],
}, { id: 'u', name: 'Upper', height: 2.6, walls: [wall('ut', 0, 0, 10, 0), wall('ub', 0, 5, 10, 5), wall('ul', 0, 0, 0, 5), wall('ur', 10, 0, 10, 5)], openings: [], rooms: [rect('up', 0.05, 0.05, 9.95, 4.95)], furniture: [] }];
const by = (f, list, id) => f[list].find((x) => x.id === id);
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.002, `${a} is not ${b}`);
const size = (f, id) => Object.fromEntries(measuresOf(by(f, 'rooms', id)).map((m) => [m.key, m.size]));
const line = (f, id) => { const w = by(f, 'walls', id); return [w.a.x, w.a.y, w.b.x, w.b.y]; };
const at = (f, id) => { const o = by(f, 'openings', id), w = by(f, 'walls', o.wallId); const c = w.a.x + (w.b.x - w.a.x) * o.t; return [c - o.width / 2, c + o.width / 2]; };
const go = (floors, id, key, to, more = {}) => {
  const r = by(floors[0], 'rooms', id), m = measuresOf(r).find((x) => x.key === key);
  return resizeRoom(floors, 0, id, key, to, { ...usualOptions(floors, 0, r, m, more.end), ...more });
};
/** Every wall end that touched another wall still does. */
const joined = (f) => f.walls.forEach((w) => ['a', 'b'].forEach((e) => assert.ok(f.walls.some((o) => o !== w && [o.a, o.b].some((p) => Math.hypot(p.x - w[e].x, p.y - w[e].y) < 1e-3)), `${w.id}.${e} is loose`)));

test('sizes as people write them', () => {
  assert.deepEqual(readSizes('6586 x 4930'), [6.586, 4.93]);
  assert.deepEqual(readSizes('6586x4930 mm'), [6.586, 4.93]);
  assert.deepEqual(readSizes('6,586'), [6.586]);
  assert.deepEqual(readSizes('658.6 cm'), [6.586]);
  assert.deepEqual(readSizes('4.5 m'), [4.5]);
  assert.equal(readSizes('wide'), null);
  assert.equal(readSizes(''), null);
  assert.equal(sizeText(6.586), '6.586');
  assert.equal(sizeText(4.9), '4.90');
});

test('the outer side moves, with the terrace, the post, the stove and the floor above', () => {
  const was = plan(), copy = structuredClone(was), res = go(was, 'two', 'w', 5.5);
  assert.ok(res.ok, res.why);
  assert.deepEqual(was, copy);
  const [f, up] = res.floors;
  close(size(f, 'two').w, 5.5); close(size(f, 'one').w, 3.9); close(size(f, 'terrace').w, 2.95);
  close(line(f, 'right')[0], 9.6); close(line(up, 'ur')[0], 9.6);
  close(by(f, 'furniture', 'post').x, 9.6); close(by(f, 'furniture', 'stove').x, 9.2); close(by(f, 'furniture', 'chair').x, 11.6); close(by(f, 'furniture', 'table').x, 7);
  joined(f); joined(up);
  // the window in the corner has no space to slide, so it gives way; the rest stays where it was
  const [a, b] = at(f, 'corner');
  close(a, 7.5); close(b, 9.55); assert.equal(res.narrowed, 1);
  close(at(f, 'mid-of-b2')[0], 5); close(at(f, 'door')[0], 5);
  // and back again
  const back = go(res.floors, 'two', 'w', 5.9);
  close(at(back.floors[0], 'corner')[1], 9.95); close(at(back.floors[0], 'corner')[0], 7.5);
});

test('only the terrace changes when it has to stay where it ends', () => {
  const { floors: [f, up] } = go(plan(), 'two', 'w', 5.5, { push: false, floors: false });
  close(size(f, 'terrace').w, 3.35); close(by(f, 'furniture', 'chair').x, 12); close(line(up, 'ur')[0], 10);
});

test('a wall between two rooms: the neighbour gives the space, or moves along', () => {
  const take = go(plan(), 'one', 'w', 4.4, { end: 'hi' });
  close(size(take.floors[0], 'two').w, 5.4); close(line(take.floors[0], 'right')[0], 10); joined(take.floors[0]);
  assert.deepEqual(take.rooms, ['two']);
  const push = go(plan(), 'one', 'w', 4.4, { end: 'hi', push: true });
  close(size(push.floors[0], 'two').w, 5.9); close(line(push.floors[0], 'right')[0], 10.5); close(by(push.floors[0], 'rooms', 'terrace').poly[1].x, 13.5);
  close(at(push.floors[0], 'corner')[1], 10.45);
});

test('a wall that goes on past the room stays straight, or only moves here', () => {
  const all = go(plan(), 'two', 'd', 5.4);
  close(size(all.floors[0], 'one').d, 5.4); close(line(all.floors[0], 'b1')[1], 5.5); joined(all.floors[0]);
  for (const to of [5.9, 4.4]) {
    const res = go(plan(), 'two', 'd', to, { whole: false, floors: false }), f = res.floors[0];
    close(size(f, 'two').d, to); close(size(f, 'one').d, 4.9);
    close(line(f, 'b1')[1], 5); close(line(f, 'b1')[3], 5); close(line(f, 'b2')[1], to + 0.1);
    // the wall between them reaches as far as the longer of the two
    close(line(f, 'mid')[3], Math.max(5, to + 0.1));
  }
});

test('one long wall is cut where the room ends', () => {
  const floors = [plan()[1]];
  floors[0].walls.push(wall('mid', 4, 0, 4, 5));
  floors[0].rooms = [rect('one', 0.05, 0.05, 3.95, 4.95), rect('two', 4.05, 0.05, 9.95, 4.95)];
  const { floors: [f] } = go(floors, 'two', 'd', 5.9, { whole: false });
  close(size(f, 'one').d, 4.9); close(size(f, 'two').d, 5.9); assert.equal(f.walls.length, 6);
});

test('the sides of an L-shaped room', () => {
  const L = [[0, 0], [6, 0], [6, 3], [3, 3], [3, 5], [0, 5]], ps = (o) => L.map(([x, y]) => ({ x, y }));
  const f = { id: 'f', name: 'F', height: 2.6, walls: L.map(([x, y], i) => wall(`w${i}`, x, y, ...L[(i + 1) % 6])), openings: [], rooms: [{ id: 'l', name: 'l', type: 'other', poly: ps() }], furniture: [] };
  const all = measuresOf(f.rooms[0]);
  assert.deepEqual(all.map((m) => +m.size.toFixed(2)).sort(), [2, 3, 3, 3, 5, 6].sort());
  const step = all.find((m) => m.size === 2);
  const res = go([f], 'l', step.key, 1.5, { end: 'hi' });
  assert.ok(res.ok, res.why);
  close(line(res.floors[0], 'w4')[1], 4.5); close(line(res.floors[0], 'w2')[1], 3); joined(res.floors[0]);
});

test('what can’t be done says why and changes nothing', () => {
  const was = plan(), copy = structuredClone(was);
  assert.match(go(was, 'one', 'w', 9.8, { end: 'hi' }).why, /another wall/);
  assert.match(go(was, 'two', 'w', 0.2).why, /at least/);
  assert.match(go(was, 'two', 'w', 2).why, /doors and windows/);
  assert.deepEqual(was, copy);
});

test('what there is to choose', () => {
  const floors = plan(), r = by(floors[0], 'rooms', 'two'), [w] = measuresOf(r);
  assert.deepEqual(usualOptions(floors, 0, r, w), { end: 'hi', push: true, whole: true, floors: true });
  assert.deepEqual(sideInfo(floors, 0, r, w.hi), { label: 'Right wall', behind: ['terrace'], indoors: false, goesOn: false, floors: ['Upper'] });
  assert.equal(usualOptions(floors, 0, r, w, 'lo').push, false);
});
