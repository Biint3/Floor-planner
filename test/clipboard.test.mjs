// Copying what is selected and pasting it somewhere else (src/clipboard.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { clipOf, pasteClip } = await vite.ssrLoadModule('/src/clipboard.ts');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.1, exterior: false });
const piece = (id, x, y, kind = 'nightstand', o = {}) => ({ id, kind, x, y, w: 0.4, d: 0.4, rot: 0, bare: true, ...o });
const plan = () => ({
  id: 'f', name: '', height: 2.6,
  walls: [{ ...wall('top', 0, 0, 4, 0), paint: { '+one': '#aabbcc', '-': '#ddeeff', '-gone': '#111111' } }, wall('right', 4, 0, 4, 4), wall('left', 0, 0, 0, 4), wall('bottom', 0, 4, 4, 4)],
  openings: [{ id: 'win', wallId: 'top', t: 0.25, width: 1, kind: 'window' }],
  rooms: [{ id: 'one', name: 'one', type: 'other', poly: [{ x: 0.05, y: 0.05 }, { x: 3.95, y: 0.05 }, { x: 3.95, y: 3.95 }, { x: 0.05, y: 3.95 }] }],
  furniture: [piece('a', 1, 2), piece('b', 2, 2), piece('v', 1, 2, 'vase', { w: 0.12, d: 0.12, z: 0.5 })],
});
const empty = () => ({ id: 'g', name: '', height: 2.6, walls: [], openings: [], rooms: [], furniture: [] });
const refs = (type, ...list) => list.map((id) => ({ type, id }));
const everything = [...refs('wall', 'top', 'right', 'left', 'bottom'), ...refs('room', 'one'), ...refs('furniture', 'a', 'b')];
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.002, `${a} is not ${b}`);

test('a room with its walls, window, paint and furniture comes along to another floor', () => {
  const g = empty(), done = pasteClip(g, clipOf(plan(), everything, 'p/f', ''), null);
  assert.deepEqual([g.walls.length, g.openings.length, g.rooms.length], [4, 1, 1]);
  assert.equal(done.items.filter((r) => r.type === 'wall').length, 4);
  const top = g.walls.find((w) => w.id === g.openings[0].wallId), room = g.rooms[0];
  assert.notEqual(top.id, 'top');
  assert.deepEqual(top.paint, { [`+${room.id}`]: '#aabbcc', '-': '#ddeeff' });
  close(g.furniture[0].x, 1);
});

test('pasted in the same place, what is there already is left out', () => {
  const f = plan(), done = pasteClip(f, clipOf(f, everything, 'p/f', ''), null);
  assert.equal(done.items.length, 0);
  assert.ok(done.there > 0);
  const p = plan();
  assert.deepEqual([f.walls.length, f.openings.length, f.rooms.length, f.furniture.length], [p.walls.length, p.openings.length, p.rooms.length, p.furniture.length]);
});

test('pasted at a point, the middle goes there and the arrangement stays', () => {
  const f = plan(), done = pasteClip(f, clipOf(f, refs('furniture', 'a', 'b'), 'p/f', ''), { x: 2.5, y: 3 });
  const [a, b] = done.items.map((r) => f.furniture.find((x) => x.id === r.id));
  close(a.x, 2); close(b.x, 3); close(a.y, 3);
});

test('a copy never lies right on top of the first one', () => {
  const f = plan(), c = clipOf(f, refs('furniture', 'b'), 'p/f', '');
  for (let i = 0; i < 3; i++) pasteClip(f, c, { x: 2, y: 2 });
  const at = f.furniture.filter((x) => x.kind === 'nightstand').map((x) => `${x.x.toFixed(1)},${x.y.toFixed(1)}`);
  assert.equal(new Set(at).size, at.length);
});

test('what stands on a piece is copied with it', () => {
  const f = plan(), c = clipOf(f, refs('furniture', 'a'), 'p/f', '');
  assert.deepEqual(c.riders.map((x) => x.id), ['v']);
  const g = empty();
  pasteClip(g, c, { x: 7, y: 7 });
  const v = g.furniture.find((x) => x.kind === 'vase');
  close(v.x, 7); close(v.y, 7); close(v.z, 0.5);
});

test('a window alone goes on the nearest wall, in a free place, and nowhere without a wall', () => {
  const f = plan(), c = clipOf(f, refs('opening', 'win'), 'p/f', '');
  pasteClip(f, c, { x: 2.1, y: 3.8 });
  assert.equal(f.openings[1].wallId, 'bottom');
  pasteClip(f, c, { x: 1, y: 0 });
  assert.equal(f.openings[2].wallId, 'top');
  assert.ok(Math.abs(f.openings[2].t - 0.25) * 4 >= 1 - 1e-6);
  assert.equal(pasteClip(f, c, { x: 2, y: 2 }).noWall, 1);
  assert.equal(f.openings.length, 3);
});

test('a floor without its walls is nothing to copy', () => assert.equal(clipOf(plan(), refs('room', 'one'), 'p/f', ''), null));

test('a pasted wall that meets others is cut there and selected whole', () => {
  const f = plan(), done = pasteClip(f, clipOf(f, refs('wall', 'left'), 'p/f', ''), { x: 2, y: 2 });
  assert.equal(f.rooms.length, 2);
  assert.equal(done.items.length, 1);
  assert.equal(f.walls.length, 7);
});
