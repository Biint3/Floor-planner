// Names of rooms never cover each other (src/roomtags.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { overlaps, placeTags } = await vite.ssrLoadModule('/src/roomtags.ts');

const room = (id, x, y, w, h) => ({ id, name: `Room ${id}`, area: `${(w * h).toFixed(1)} m²`, middle: { x: x + w / 2, y: y + h / 2 }, poly: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }] });
const width = (t, _w, size) => t.length * size * 0.55;
const rooms = [room(1, 0, 0, 1.5, 1), room(2, 1.5, 0, 2, 1), room(3, 0, 1, 1.8, 2), room(4, 1.8, 1, 1.7, 2), room(5, 3.5, 0, 6, 5)];
const apart = (tags) => tags.every((a, i) => tags.slice(i + 1).every((b) => !overlaps(a.box, b.box)));

test('zoomed in, every room has its name and area in its middle', () => {
  const tags = placeTags(rooms, 1 / 100, width);
  assert.equal(tags.length, rooms.length);
  for (const t of tags) { assert.ok(t.area); assert.deepEqual(t.at, rooms.find((r) => r.id === t.id).middle); }
});

test('at any zoom no name covers another, and the largest room keeps its name', () => {
  for (const s of [5, 10, 16, 20, 30, 45, 70]) {
    const tags = placeTags(rooms, 1 / s, width);
    assert.ok(apart(tags), `overlap at ${s}`);
    assert.ok(tags.some((t) => t.id === 5));
  }
});

test('names keep clear of what is there, and the selected room comes first', () => {
  const box = { x: 5.5, y: 2, w: 2, h: 1 };
  assert.ok(placeTags(rooms, 1 / 40, width, [box]).every((t) => !overlaps(t.box, box)));
  assert.equal(placeTags(rooms.map((r) => ({ ...r, first: r.id === 1 })), 1 / 8, width)[0].id, 1);
});
