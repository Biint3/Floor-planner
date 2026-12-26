// Walking up and down stairs (src/stairwalk.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { hash: '', search: '' };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { pathsFrom, pushOut, wallBars } = await vite.ssrLoadModule('/src/stairwalk.ts');
const { STRUCTURE, isStairs } = await vite.ssrLoadModule('/src/structure.ts');
const { pointInPoly } = await vite.ssrLoadModule('/src/model.ts');

const rect = (x0, y0, x1, y1) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const floor = (id, furniture = [], walls = []) => ({ id, name: id, height: 2.6, walls, openings: [], furniture, rooms: [{ id: 'r' + id, name: 'r', type: 'other', poly: rect(0, 0, 10, 10) }] });
const home = (s, low = [], up = []) => ({ floors: [floor('a', [s], low), floor('b', [], up)] });
const kinds = STRUCTURE.filter((s) => isStairs(s.kind));
const STEP = 0.05;
/** Someone who keeps heading for the next bit of the line (going up or down) until they are off the stairs. */
function go(p, up) {
  const path = pathsFrom(p, 0)[0], end = up ? 'bottom' : 'top', L = path.length, ys = [], bars = up ? [...wallBars(p.floors[0]), ...path.under()] : [...wallBars(p.floors[1]), ...path.edges()];
  const first = up ? 0.1 : L - 0.1, c = path.at(first);
  // starts beside or before the end of the stairs, clear of what is there
  let at;
  if (path.sideways[end]) {
    for (let a = 0; a < 16 && !at; a++) {
      const q = { x: c.x + Math.cos((a * Math.PI) / 8) * (path.half + 0.6), y: c.y + Math.sin((a * Math.PI) / 8) * (path.half + 0.6) }, r = pushOut(q, bars);
      if (Math.hypot(q.x - r.x, q.y - r.y) < 1e-6 && !pointInPoly(q, path.well.poly) && !(up === false && p.floors[1].walls.some((w) => (w.a.y - c.y) * (q.y - w.a.y) > 0))) at = q;
    }
  } else at = path.at(up ? -0.8 : L + 0.8);
  assert.ok(at, 'a place to start');
  let on = null;
  const toward = (q) => { const d = Math.hypot(q.x - at.x, q.y - at.y) || 1; return { x: at.x + ((q.x - at.x) / d) * STEP, y: at.y + ((q.y - at.y) / d) * STEP }; };
  for (let i = 0; i < 60 && !on; i++) { const to = toward(c); on = path.enter(end, at, to); if (!on) at = pushOut(to, bars); }
  assert.ok(on, `steps on at the ${end}`);
  const far = up ? L : 0, exit = up ? 'top' : 'bottom';
  for (let i = 0; i < 600; i++) {
    at = on.p; ys.push(on.y);
    const near = Math.abs(on.s - far) < 0.2;
    let aim = path.at(on.s + (up ? 0.2 : -0.2));
    if (near && path.sideways[exit]) { const away = 1.5; aim = path.stairs.kind === 'stairs-spiral' ? { x: path.stairs.x + (at.x - path.stairs.x) * 3, y: path.stairs.y + (at.y - path.stairs.y) * 3 } : { x: at.x + away, y: at.y }; }
    const r = path.move(on, toward(aim));
    if (r.off) return { off: r.off, ys, path, p: r.p, y: r.y };
    on = r;
  }
  assert.fail(`stuck at ${on.s.toFixed(2)} of ${L.toFixed(2)}`);
}

test('every shape of stairs can be walked up and down, evenly', () => {
  for (const { kind, w, d } of kinds) for (const turn of ['left', 'right']) for (const corner of ['landing', 'winders']) for (const rot of [0, 90, 215]) {
    const p = home({ id: 's', kind, x: 5, y: 5, w, d, rot, stairs: { turn, corner } }), what = `${kind} ${turn} ${corner} ${rot}`;
    for (const up of [true, false]) {
      let r;
      try { r = go(p, up); } catch (e) { throw new Error(`${what} ${up ? 'up' : 'down'}: ${e.message}`); }
      assert.equal(r.off, up ? 'top' : 'bottom', what);
      assert.ok(Math.abs(r.y - (up ? 2.85 : 0)) < 1e-6, what);
      // no jump between two steps of 5 cm, except at the edge of a side way off, where one steps up or down
      const jumps = r.ys.slice(1).map((y, i) => Math.abs(y - r.ys[i]));
      if (!r.path.sideways.top && !r.path.sideways.bottom) assert.ok(Math.max(...jumps) < 0.13, `${what}: ${Math.max(...jumps)}`);
      assert.ok(!pointInPoly(r.p, r.path.well.poly), `${what} ends clear of the opening`);
    }
  }
});
test('a landing is flat', () => {
  const path = pathsFrom(home({ id: 's', kind: 'stairs-u', x: 5, y: 5, w: 2, d: 2.5, rot: 0 }), 0)[0], m = path.length / 2;
  assert.ok(Math.abs(path.yAt(m - 0.15) - path.yAt(m + 0.15)) < 0.02);
});
test('narrow stairs over a kitchen counter, along a wall, can be walked', () => {
  // as in a real plan: 67 cm wide, against the wall on the right side going up
  const wall = (id) => ({ id, a: { x: 0.075, y: 0 }, b: { x: 0.075, y: 8 }, thickness: 0.15 });
  const p = home({ id: 's', kind: 'stairs', x: 0.485, y: 2.98, w: 0.67, d: 2, rot: 180 }, [wall('w')], [wall('v')]);
  p.floors[0].furniture.push({ id: 'k', kind: 'unit-drawers', x: 0.465, y: 2.97, w: 0.978, d: 0.62, rot: 270 });
  assert.equal(go(p, true).off, 'top');
  assert.equal(go(p, false).off, 'bottom');
});
test('with a wall behind the last step one steps off beside it, and never through the wall', () => {
  const p = home({ id: 's', kind: 'stairs', x: 5, y: 5, w: 1, d: 3, rot: 0 }, [], [{ id: 'w', a: { x: 0, y: 3.4 }, b: { x: 10, y: 3.4 }, thickness: 0.1 }]);
  const r = go(p, true);
  assert.ok(r.path.sideways.top && !r.path.sideways.bottom);
  assert.equal(r.off, 'top');
  assert.ok(r.p.y > 3.6);
  assert.equal(go(p, false).off, 'bottom');
});
test('one stays on the stairs, whatever the direction, and can turn around on them', () => {
  const path = pathsFrom(home({ id: 's', kind: 'stairs', x: 5, y: 5, w: 1, d: 3, rot: 0 }), 0)[0];
  let on = path.enter('bottom', path.at(-0.32), path.at(-0.27));
  while (on.s < 1.5) on = path.move(on, path.at(on.s + 0.05));
  for (let i = 0; i < 40; i++) on = path.move(on, { x: on.p.x + 0.05, y: on.p.y });
  assert.ok(!on.off && Math.abs(on.p.x - 5) < 0.5 && Math.abs(on.s - 1.5) < 0.1);
  while (!on.off) on = path.move(on, { x: on.p.x, y: on.p.y + 0.05 });
  assert.equal(on.off, 'bottom');
});

test('a spot to stand is in front of what is in the way, never behind it', async () => {
  const { standNear } = await vite.ssrLoadModule('/src/stairwalk.ts');
  const sofa = { a: { x: -1, y: 3 }, b: { x: 1, y: 3 }, r: 0.4 }, any = () => true, from = { x: 0, y: 0 };
  assert.deepEqual(standNear(from, { x: 0, y: 1.5 }, [sofa], any), { x: 0, y: 1.5 });
  const q = standNear(from, { x: 0, y: 3.2 }, [sofa], any);
  assert.ok(q.y > 1.5 && q.y < 2.6, `stands at ${q.y}`);
  assert.equal(standNear(from, { x: 0, y: 1.5 }, [], () => false), null);
});
