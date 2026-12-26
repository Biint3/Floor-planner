// Changing what several selected pieces have in common (src/groupprops.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { lookGroups, setLook, hasLook, setSize, turnEach, setAngle, shared } = await vite.ssrLoadModule('/src/groupprops.ts');
const { DEF } = await vite.ssrLoadModule('/src/furniture.ts');
const { currentLook } = await vite.ssrLoadModule('/src/looks.ts');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.2 });
/** A 4 × 3 m room (between wall faces 0.1 and 3.9 / 2.9). */
const room = (...furniture) => ({ height: 2.5, openings: [], rooms: [], furniture, walls: [wall('n', 0, 0, 4, 0), wall('e', 4, 0, 4, 3), wall('s', 4, 3, 0, 3), wall('w', 0, 3, 0, 0)] });
let n = 0;
const piece = (kind, x = 1, y = 0.415, more = {}) => ({ id: `f${n++}`, kind, x, y, rot: 0, w: DEF[kind].w, d: DEF[kind].d, ...more });
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.002, `${a} is not ${b}`);
const row = (from, ...kinds) => { let x = from; return kinds.map((k) => { const p = piece(k, 0, 0.415, { w: 0.6 }); p.x = +(x + 0.3).toFixed(4); x += 0.6; return p; }); };
const closed = (list) => list.slice(1).forEach((b, i) => near(b.x - b.w / 2, list[i].x + list[i].w / 2));

test('a whole kitchen gets one finish, wall cabinets the plain version of it', () => {
  const base = piece('unit-base'), sink = piece('unit-sink'), up = piece('unit-wall'), hob = piece('unit-hob');
  const [g, ...rest] = lookGroups([base, sink, up, hob]);
  assert.equal(rest.length, 0);
  assert.deepEqual(g.pieces, [base, sink, up]);
  const black = g.looks.find((l) => l.name === 'White, black top');
  setLook(g.pieces, black);
  assert.equal(currentLook(base).name, 'White, black top');
  assert.equal(currentLook(sink).name, 'White, black top');
  assert.equal(currentLook(up).name, 'White');
  assert.ok(g.pieces.every((fu) => hasLook(fu, black)));
  assert.equal(new Set(g.looks.map((l) => l.name)).size, g.looks.length);
});
test('a worktop does not take the choice away from the cabinets, and strangers share nothing', () => {
  const g = lookGroups([piece('unit-base'), piece('unit-drawers'), piece('unit-worktop')]);
  assert.equal(g.length, 1);
  assert.equal(g[0].pieces.length, 2);
  assert.ok(g[0].looks.length >= 7);
  assert.deepEqual(lookGroups([piece('rug'), piece('toilet')]), []);
});
test('a row of cabinets stays closed when all get another width', () => {
  const list = row(0.105, 'unit-base', 'unit-sink', 'unit-drawers'), f = room(...list);
  setSize(f, list, 'w', 0.8);
  near(list[0].x - 0.4, 0.105); closed(list);
  setSize(f, list, 'w', 0.4);
  near(list[0].x - 0.2, 0.105); closed(list);
});
test('one that is not selected moves up, and a row in the right corner grows to the left', () => {
  const list = row(3.895 - 1.8, 'unit-base', 'unit-dishwasher', 'unit-drawers'), f = room(...list);
  setSize(f, [list[0], list[2]], 'w', 0.8);
  near(list[1].w, 0.6); near(list[2].x + 0.4, 3.895); closed(list);
});
test('wall cabinets over the row stay where they are', () => {
  const list = row(0.105, 'unit-base', 'unit-drawers'), up = piece('unit-wall', 1.005, 0.29), f = room(...list, up);
  setSize(f, list, 'w', 0.8);
  near(up.x, 1.005);
});
test('deeper cabinets keep their back at the wall', () => {
  const list = row(0.105, 'unit-base', 'unit-drawers'), f = room(...list), back = list[0].y - list[0].d / 2;
  setSize(f, list, 'd', 0.7);
  for (const u of list) near(u.y - u.d / 2, back);
});
test('each piece turns where it stands', () => {
  const a = piece('chair', 1, 1.5), b = piece('chair', 2, 1.5, { rot: 90 }), f = room(a, b);
  turnEach(f, [a, b], 15);
  assert.deepEqual([a.rot, b.rot, a.x, b.x], [15, 105, 1, 2]);
  assert.equal(shared([a, b], (x) => x.rot), undefined);
  setAngle(f, [a, b], -90);
  assert.equal(shared([a, b], (x) => x.rot), 270);
});
