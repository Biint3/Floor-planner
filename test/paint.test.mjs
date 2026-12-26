// Paint on walls, by side and room (src/paint.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { facesOf, faceNear, openRuns, paintFace, paintOf, paintRoom, paintSvg, wholeFace } = await vite.ssrLoadModule('/src/paint.ts');
const { splitWall } = await vite.ssrLoadModule('/src/model.ts');

const wall = (id, ax, ay, bx, by, exterior = true, thickness = 0.2) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness, exterior });
const room = (id, x0, y0, x1, y1, type = 'living') => ({ id, name: id, type, poly: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x, y })) });
/** 8 × 4 m, with a wall at x = 5 between a living room and a bedroom. */
const house = () => ({
  id: 'f', name: '', height: 2.6, furniture: [], openings: [],
  rooms: [room('living', 0.1, 0.1, 4.9, 3.9), room('bed', 5.1, 0.1, 7.9, 3.9, 'bedroom')],
  walls: [wall('top', 0, 0, 8, 0), wall('right', 8, 0, 8, 4), wall('bottom', 8, 4, 0, 4), wall('left', 0, 4, 0, 0), wall('mid', 5, 0, 5, 4, false)],
});
const W = (f, id) => f.walls.find((w) => w.id === id);
const face = (f, id, r) => facesOf(f, W(f, id)).find((x) => x.room?.id === r);
const colors = (f) => Object.fromEntries(f.walls.flatMap((w) => facesOf(f, w)).filter(paintOf).map((x) => [`${x.w.id}/${x.room?.id ?? ''}`, paintOf(x)]));

test('a long wall has a face for each room, meeting behind the wall between them, and the outside is facade', () => {
  const f = house(), all = facesOf(f, W(f, 'top'));
  const inside = all.filter((x) => !x.outside);
  assert.deepEqual(inside.map((x) => x.room.id), ['living', 'bed']);
  assert.ok(Math.abs(inside[0].s1 - 5) < 1e-6 && inside[1].s1 === 8);
  assert.equal(all.filter((x) => x.outside).length, 1);
  assert.deepEqual(facesOf(f, W(f, 'mid')).map((x) => [x.room.id, x.outside]).sort(), [['bed', false], ['living', false]]);
});

test('a wall drawn as an inner one is facade on the side where the home ends', () => {
  const f = house();
  W(f, 'right').exterior = false;
  assert.deepEqual(facesOf(f, W(f, 'right')).map((x) => [x.room?.id, x.outside]).sort(), [['bed', false], [undefined, true]].sort());
  f.walls.push(wall('free', 12, 0, 12, 3, false));
  assert.ok(facesOf(f, W(f, 'free')).every((x) => !x.outside));
});

test('painting one side leaves the other side and the next room alone', () => {
  const f = house();
  paintFace(f, face(f, 'top', 'living'), '#aa0000');
  paintFace(f, face(f, 'mid', 'bed'), '#00aa00');
  assert.deepEqual(colors(f), { 'top/living': '#aa0000', 'mid/bed': '#00aa00' });
  paintFace(f, face(f, 'top', 'living'), null);
  assert.equal(W(f, 'top').paint, undefined);
});

test('a room colour covers all its walls; one wall can differ or stay white', () => {
  const f = house(), r = f.rooms[0];
  paintFace(f, face(f, 'left', 'living'), '#0000aa');
  paintRoom(f, r, '#aabbcc');
  assert.deepEqual(colors(f), { 'top/living': '#aabbcc', 'bottom/living': '#aabbcc', 'left/living': '#aabbcc', 'mid/living': '#aabbcc' });
  paintFace(f, face(f, 'left', 'living'), null);
  assert.equal(paintOf(face(f, 'left', 'living')), null);
  paintFace(f, face(f, 'left', 'living'), '#aabbcc');
  assert.equal(W(f, 'left').paint, undefined, 'the same as the room again');
  paintRoom(f, r, null);
  assert.deepEqual(colors(f), {});
});

test('a wall that was cut in two is painted as one, and keeps its paint when it is cut', () => {
  const f = house();
  splitWall(f, W(f, 'bottom'), 0.7);
  assert.equal(wholeFace(f, face(f, 'bottom', 'living')).length, 2);
  paintFace(f, face(f, 'bottom', 'living'), '#123456');
  assert.equal(Object.keys(colors(f)).length, 2);
  splitWall(f, W(f, 'left'), 0.5);
  paintFace(f, face(f, 'left', 'living'), '#654321');
  splitWall(f, W(f, 'left'), 0.5);
  assert.equal(Object.values(colors(f)).filter((c) => c === '#654321').length, 3);
});

test('walls without rooms can be painted on the inside', () => {
  const f = { ...house(), rooms: [] };
  assert.deepEqual(facesOf(f, W(f, 'top')).map((x) => x.outside).sort(), [false, true]);
  paintFace(f, faceNear(f, { x: 2, y: 0.3 }, 0.5), '#aa0000');
  assert.deepEqual(colors(f), { 'top/': '#aa0000' });
});

test('a click takes the side it is on', () => {
  const f = house();
  assert.equal(faceNear(f, { x: 4.8, y: 2 }, 0.3).room.id, 'living');
  assert.equal(faceNear(f, { x: 5.2, y: 2 }, 0.3).room.id, 'bed');
  assert.equal(faceNear(f, { x: 2.5, y: 2 }, 0.3), null);
  assert.equal(faceNear(f, { x: 2, y: -0.2 }, 0.3).outside, true);
});

test('the band in the plan stops at other walls and openings', () => {
  const f = house();
  f.openings.push({ id: 'd', wallId: 'top', t: 0.25, width: 1, kind: 'door' });
  const runs = openRuns(f, face(f, 'top', 'living')).map((r) => r.map((v) => +v.toFixed(2)));
  assert.deepEqual(runs, [[0.1, 1.5], [2.5, 4.9]]);
});

test('only real colours are drawn', () => {
  const f = house();
  f.rooms[0].paint = '"/><script>';
  W(f, 'mid').paint = { '+living': 'url(x)' };
  assert.deepEqual(colors(f), {});
  assert.ok(!paintSvg(f).includes('script'));
});

test('a wall can have a finish instead of a colour', () => {
  const f = house();
  paintRoom(f, f.rooms[0], 'metro');
  assert.equal(paintOf(face(f, 'left', 'living')), 'metro');
  assert.match(paintSvg(f), /fill="#eeeeec"/);
  f.rooms[0].paint = 'no-such-finish';
  assert.doesNotMatch(paintSvg(f), /polygon/);
});

test('a ceiling takes a colour or boards, and nothing else', async () => {
  const { ceilingOf } = await vite.ssrLoadModule('/src/paint.ts'), r = house().rooms[0];
  assert.equal(ceilingOf(r), null);
  for (const c of ['panel', 'panel-dark', 'panel-white', 'panel-pure', '#aabbcc']) assert.equal(ceilingOf({ ...r, ceiling: c }), c);
  assert.equal(ceilingOf({ ...r, ceiling: 'logs' }), null, 'only for walls');
  for (const c of ['brick', 'none', 'red', 3]) assert.equal(ceilingOf({ ...r, ceiling: c }), null);
});
