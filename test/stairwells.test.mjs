// The openings that stairs make in the floor above (src/stairwells.ts, src/three-stairwells.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { hash: '', search: '' };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { climb, guardOf, wellsIn, within } = await vite.ssrLoadModule('/src/stairwells.ts');
const { cutWells } = await vite.ssrLoadModule('/src/three-stairwells.ts');
const { STRUCTURE, isStairs, stairLayout } = await vite.ssrLoadModule('/src/structure.ts');
const { polyArea, pointInPoly } = await vite.ssrLoadModule('/src/model.ts');
const THREE = await vite.ssrLoadModule('three');

const rect = (x0, y0, x1, y1) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const floor = (id, furniture = [], walls = []) => ({ id, name: id, height: 2.6, walls, openings: [], furniture, rooms: [{ id: 'r' + id, name: 'r', type: 'other', poly: rect(0, 0, 8, 8) }] });
const stairs = (o = {}) => ({ id: 's', kind: 'stairs', x: 4, y: 4, w: 1, d: 3, rot: 0, ...o });
const home = (s, walls) => ({ floors: [floor('a', [s]), floor('b', [], walls)] });
const all = STRUCTURE.filter((s) => isStairs(s.kind));
const middle = (l) => l.reduce((q, p) => ({ x: q.x + p.x / l.length, y: q.y + p.y / l.length }), { x: 0, y: 0 });
/** Area of the triangles of a flat shape. */
const areaOf = (g) => { const h = g.index ? g.toNonIndexed() : g, p = h.attributes.position; let a = 0; for (let i = 0; i < p.count; i += 3) a += Math.abs((p.getX(i + 1) - p.getX(i)) * (p.getZ(i + 2) - p.getZ(i)) - (p.getX(i + 2) - p.getX(i)) * (p.getZ(i + 1) - p.getZ(i))) / 2; return a; };
const sheet = () => new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2).translate(4, 0, 4);

test('stairs open the floor above, follow the stairs, and only when they reach it', () => {
  assert.equal(wellsIn(home(stairs()), 1).length, 1);
  assert.equal(wellsIn(home(stairs()), 0).length, 0);
  assert.equal(wellsIn(home(stairs({ h: 0.5 })), 1).length, 0);
  const moved = wellsIn(home(stairs({ x: 2, rot: 90 })), 1)[0].poly;
  assert.deepEqual([Math.min(...moved.map((p) => p.x)), Math.max(...moved.map((p) => p.x))].map((v) => +v.toFixed(3)), [0.5, 3.5]);
  assert.equal(climb(home(stairs()), 0), 2.85);
  assert.equal(climb(home(stairs()), 1), 2.6);
});
test('every step of every shape lies in the opening, and you step off at an exit', () => {
  for (const { kind, w, d } of all) for (const turn of ['left', 'right']) for (const rot of [0, 90, 215]) {
    const s = stairs({ kind, w, d, rot, stairs: { turn } }), well = wellsIn(home(s), 1)[0], what = `${kind} ${turn} ${rot}`;
    const a = (rot * Math.PI) / 180, place = (p) => ({ x: s.x + p.x * Math.cos(a) - p.y * Math.sin(a), y: s.y + p.x * Math.sin(a) + p.y * Math.cos(a) });
    const { steps } = stairLayout(s), top = place(middle(steps.at(-1).poly));
    for (const k of steps) assert.ok(pointInPoly(place(middle(k.poly)), well.poly), what);
    const away = (i) => { const m = middle([well.poly[i], well.poly[(i + 1) % well.poly.length]]); return Math.hypot(m.x - top.x, m.y - top.y); };
    assert.ok(well.exits.length && Math.min(...well.exits.map(away)) < 0.6, `${what}: ${well.exits.map(away)}`);
  }
});
test('the hole takes exactly its own area out of the floor, also at its edge', () => {
  for (const { kind, w, d } of all) for (const x of [4, w / 2]) {
    const wells = wellsIn(home(stairs({ kind, w, d, x })), 1), left = areaOf(cutWells(sheet(), wells));
    assert.ok(Math.abs(left - (64 - polyArea(wells[0].poly))) < 1e-3, `${kind} at ${x}: ${left}`);
  }
  assert.equal(areaOf(cutWells(sheet(), [])), 64);
});
test('the railing leaves the top step free, and stops at walls', () => {
  const len = (g) => g.reduce((s, [a, b]) => s + Math.hypot(a.x - b.x, a.y - b.y), 0);
  const free = guardOf(floor('b'), wellsIn(home(stairs()), 1)[0]);
  assert.equal(free.length, 3);
  assert.ok(!free.some(([a, b]) => a.y < 2.6 && b.y < 2.6));
  const wall = { id: 'w', a: { x: 3.4, y: 0 }, b: { x: 3.4, y: 8 }, thickness: 0.1 };
  assert.ok(len(guardOf(floor('b', [], [wall]), wellsIn(home(stairs()), 1)[0])) < len(free) - 2.5);
  assert.equal(guardOf(floor('b'), wellsIn(home(stairs({ stairs: { guard: false } })), 1)[0]).length, 0);
  // the top step faces a wall: the way out is beside it
  const shut = guardOf(floor('b', [], [{ id: 'w', a: { x: 0, y: 2.3 }, b: { x: 8, y: 2.3 }, thickness: 0.1 }]), wellsIn(home(stairs()), 1)[0]);
  assert.ok(len(shut) < len(free) - 1.7);
});
test('a line is cut to the part inside an outline', () => {
  assert.deepEqual(within({ x: -2, y: 4 }, { x: 6, y: 4 }, [rect(0, 0, 8, 8)]).map((s) => s.map((v) => +v.toFixed(3))), [[0.25, 1]]);
});
