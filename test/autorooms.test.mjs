// Rooms that appear when walls close a space (src/autorooms.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { roomsFromWalls } = await vite.ssrLoadModule('/src/autorooms.ts');
const { polyArea, pointInPoly, polyMiddle } = await vite.ssrLoadModule('/src/model.ts');
const { WallMove } = await vite.ssrLoadModule('/src/wallmove.ts');

let n = 0;
/** Walls along a line of points. */
const line = (t, ...pts) => pts.slice(1).map((p, i) => ({ id: `w${++n}`, a: { x: pts[i][0], y: pts[i][1] }, b: { x: p[0], y: p[1] }, thickness: t, exterior: false }));
const box = (x0, y0, x1, y1, t = 0.1) => line(t, [x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]);
const floor = (walls = [], rooms = []) => ({ id: 'f', name: '', height: 2.6, furniture: [], openings: [], walls, rooms });
const room = (id, ...pts) => ({ id, name: id, type: 'other', poly: pts.map(([x, y]) => ({ x, y })) });
const draw = (f, walls, rail) => { const before = [...f.walls]; f.walls.push(...walls); return roomsFromWalls(f, before, rail); };
const near = (a, b, e = 1e-2) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);
const areas = (f) => f.rooms.map((r) => +polyArea(r.poly).toFixed(2));

test('a closed outline becomes a room up to the faces of its walls', () => {
  const f = floor();
  assert.equal(draw(f, line(0.1, [0, 0], [4, 0], [4, 3], [0, 3])).length, 0);
  assert.equal(draw(f, line(0.1, [0, 3], [0, 0])).length, 1);
  assert.equal(f.rooms[0].name, 'Room 1');
  assert.equal(f.rooms[0].poly.length, 4);
  near(polyArea(f.rooms[0].poly), 3.9 * 2.9);
});

test('slanted walls', () => {
  const f = floor();
  draw(f, line(0.12, [1, 0], [5, 0], [4.3, 5], [0, 5], [1, 0]));
  assert.equal(f.rooms.length, 1);
  assert.equal(f.rooms[0].poly.length, 4);
  // offset inwards by 6 cm: area - perimeter * d + corners
  const per = 4 + Math.hypot(0.7, 5) + 4.3 + Math.hypot(1, 5);
  near(polyArea(f.rooms[0].poly), 20.75 - per * 0.06, 0.03);
});

test('a room against walls that were there, and the others stay as they are', () => {
  const f = floor(box(0, 0, 4, 3), [room('Stue', [0.05, 0.05], [3.95, 0.05], [3.95, 2.95], [0.05, 2.95])]);
  const was = JSON.stringify(f.rooms[0]);
  const made = draw(f, line(0.1, [4, 0], [6, 0], [6, 3], [4, 3]));
  assert.equal(made.length, 1);
  assert.equal(made[0].name, 'Room 2');
  near(polyArea(made[0].poly), 1.9 * 2.9);
  assert.equal(JSON.stringify(f.rooms[0]), was);
});

test('a wall across a room divides it: the larger part keeps its name, both keep floor and paint', () => {
  const f = floor(box(0, 0, 6, 3), [{ ...room('Stue', [0.05, 0.05], [5.95, 0.05], [5.95, 2.95], [0.05, 2.95]), floor: 'walnut', paint: '#aab59c' }]);
  f.walls[0].paint = { '+Stue': '#2f4256' };
  const made = draw(f, line(0.1, [2, 0], [2, 3]));
  assert.deepEqual(f.rooms.map((r) => r.name), ['Stue', 'Room 2']);
  assert.deepEqual(areas(f), [+(3.9 * 2.9).toFixed(2), +(1.9 * 2.9).toFixed(2)]);
  assert.equal(made[0].floor, 'walnut');
  assert.equal(made[0].paint, '#aab59c');
  assert.equal(f.walls[0].paint[`+${made[0].id}`], '#2f4256');
});

test('walls that close nothing new leave the plan alone', () => {
  // a closed space whose room was deleted, and a wall that ends in the middle of it
  const f = floor(box(0, 0, 6, 3));
  assert.equal(draw(f, line(0.1, [2, 0], [2, 2])).length, 0);
  // two walls side by side
  assert.equal(draw(f, line(0.1, [0, 3], [0, 3.3], [6, 3.3], [6, 3])).length, 0);
});

test('a wall between two rooms of an open plan makes no new ones', () => {
  const f = floor(box(0, 0, 8, 4), [room('Køkken', [0.05, 0.05], [3, 0.05], [3, 3.95], [0.05, 3.95]), room('Stue', [3, 0.05], [7.95, 0.05], [7.95, 3.95], [3, 3.95])]);
  const was = JSON.stringify(f.rooms);
  assert.equal(draw(f, line(0.1, [3.5, 0], [3.5, 4])).length, 0);
  assert.equal(JSON.stringify(f.rooms), was);
});

test('a closet in one of the rooms of an open plan comes off that room only', () => {
  const f = floor(box(0, 0, 8, 4), [room('Køkken', [0.05, 0.05], [5, 0.05], [5, 3.95], [0.05, 3.95]), room('Stue', [5, 0.05], [7.95, 0.05], [7.95, 3.95], [5, 3.95])]);
  const kitchen = JSON.stringify(f.rooms[0]);
  assert.equal(draw(f, line(0.1, [6.5, 0], [6.5, 1.5], [8, 1.5])).length, 1);
  assert.equal(JSON.stringify(f.rooms[0]), kitchen);
  near(areas(f)[2], 1.4 * 1.4);
  near(areas(f)[1], 2.95 * 3.9 - 1.5 * 1.5, 0.03);
});

test('a room in the middle of another one is cut out of it, and follows its walls', () => {
  const f = floor(box(0, 0, 8, 8), [room('Loft', [0.05, 0.05], [7.95, 0.05], [7.95, 7.95], [0.05, 7.95])]);
  const [bath] = draw(f, box(3, 3, 5, 5));
  const loft = f.rooms[0];
  near(polyArea(bath.poly), 1.9 * 1.9);
  near(polyArea(loft.poly), 7.9 * 7.9 - 2.1 * 2.1);
  assert.ok(!pointInPoly({ x: 4, y: 4 }, loft.poly) && pointInPoly(polyMiddle(loft.poly), loft.poly));
  const w = f.walls.find((x) => x.a.x === 5 && x.b.x === 5);
  const ends = f.walls.flatMap((o) => ['a', 'b'].filter((k) => o[k].x === 5).map((end) => ({ w: o, end })));
  assert.ok(w);
  const move = new WallMove(f, ends);
  for (const e of ends) e.w[e.end] = { x: 6, y: e.w[e.end].y };
  move.follow();
  near(polyArea(bath.poly), 2.9 * 1.9);
  near(polyArea(loft.poly), 7.9 * 7.9 - 3.1 * 2.1);
});

test('railings close a balcony, and do not divide a room', () => {
  const f = floor(box(0, 0, 4, 3), [room('Stue', [0.05, 0.05], [3.95, 0.05], [3.95, 2.95], [0.05, 2.95])]);
  const rails = (...p) => line(0.08, ...p).map((w) => ({ ...w, rail: { style: 'bars', height: 1.1 } }));
  const [b] = draw(f, rails([0, 3], [0, 4.5], [4, 4.5], [4, 3]), true);
  assert.deepEqual([b.name, b.type], ['Balcony', 'deck']);
  assert.equal(draw(f, rails([1, 0], [1, 1.5], [3, 1.5], [3, 0]), true).length, 0);
  assert.equal(f.rooms.length, 2);
});

test('pulling the end of a wall up to another one closes a room', () => {
  const f = floor(line(0.1, [0, 0], [4, 0], [4, 3], [0, 3], [0, 0.6]));
  const before = f.walls.map((w) => ({ ...w }));
  f.walls[3].b = { x: 0, y: 0 };
  assert.equal(roomsFromWalls(f, before).length, 1);
  // moving a wall of a room makes none
  const again = f.walls.map((w) => ({ ...w }));
  const ends = f.walls.flatMap((o) => ['a', 'b'].filter((k) => o[k].x === 4).map((end) => ({ w: o, end })));
  const move = new WallMove(f, ends);
  for (const e of ends) e.w[e.end] = { x: 9, y: e.w[e.end].y };
  move.follow();
  assert.equal(roomsFromWalls(f, again).length, 0);
  assert.equal(f.rooms.length, 1);
});
