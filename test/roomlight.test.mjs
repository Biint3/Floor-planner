// The light in the rooms: it comes in by the window, spreads, keeps to its side of a wall, and takes on colour.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { Tracer, facing } = await vite.ssrLoadModule('/src/roomlight-trace.ts');
after(() => vite.close());

const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], S = 0.03, W = 6, D = 4, H = 2.5, MID = 3;
/** Two rooms side by side; the left one has a window in the wall at x = 0 when `hole`. */
function flat({ hole = true, lamps = [], floor = [0.7, 0.7, 0.7], sun = [0, 0, 0], rooms = true } = {}) {
  const walls = [], ground = [];
  for (let x = 0; x <= W; x += S) for (let z = 0; z <= D; z += S) { ground.push(x, 0, z); walls.push(x, H, z); }
  for (let y = 0; y <= H; y += S) {
    for (let x = 0; x <= W; x += S) walls.push(x, y, 0, x, y, D);
    for (let z = 0; z <= D; z += S) {
      if (!(hole && z > 1 && z < 3 && y > 0.8 && y < 2.1)) walls.push(0, y, z);
      walls.push(W, y, z, MID - 0.05, y, z, MID + 0.05, y, z);
    }
  }
  const box = (a, b) => [[a, 0], [b, 0], [b, D], [a, D]];
  return {
    id: 1, min: [-0.1, -0.02, -0.1], max: [W + 0.1, H + 0.02, D + 0.1], res: [18, 7, 12], rays: 60, adapt: 0, lamps,
    clouds: [{ pts: new Float32Array(walls), m: ID, rgb: [0.7, 0.7, 0.7] }, { pts: new Float32Array(ground), m: ID, rgb: floor }],
    sun: { dir: [-0.8, 0.6, 0], rgb: sun }, sky: { up: [1, 1, 1], horizon: [1, 1, 1], ground: [0.3, 0.3, 0.3] },
    rooms: rooms ? [box(0, MID - 0.05), box(MID + 0.05, W)] : null,
  };
}
/** Light on a surface at (x, y, z) facing n. */
function light(job, at, n) {
  const t = new Tracer(job); let grids = 0, done = false;
  t.run((_, d) => { grids++; done = d; });
  assert.ok(grids && done);
  const out = [0, 0, 0]; t.at(...at, ...n, out);
  return out;
}

test('daylight falls off from the window into the room', () => {
  const job = flat(), near = light(job, [0.6, 0.05, 2], [0, 1, 0])[1], far = light(job, [2.6, 0.05, 2], [0, 1, 0])[1];
  assert.ok(near > far * 1.5 && far > 0.01, `${near} ${far}`);
});

test('light stays on its side of a wall', () => {
  const lit = light(flat(), [MID - 0.06, 1.5, 2], [-1, 0, 0])[1], dark = light(flat(), [MID + 0.06, 1.5, 2], [1, 0, 0])[1];
  assert.ok(lit > 0.05 && dark < lit * 0.02, `${lit} ${dark}`);
  const above = light(flat(), [MID + 0.08, H - 0.01, 2], [0, -1, 0])[1];
  assert.ok(above < lit * 0.05, `ceiling along the wall ${above}`);
});

test('a lamp lights its own room', () => {
  const lamps = [{ at: [4.5, 1.8, 2], rgb: [1, 0.7, 0.42], r: 0.15 }], job = flat({ hole: false, lamps });
  assert.ok(light(job, [4.5, 0.05, 2], [0, 1, 0])[0] > 0.2);
  assert.ok(light(job, [1.5, 0.05, 2], [0, 1, 0])[0] < 0.01);
});

test('a red floor in the sun warms the ceiling', () => {
  const c = light(flat({ floor: [0.8, 0.1, 0.1], sun: [6, 6, 6] }), [1.5, H - 0.01, 2], [0, -1, 0]);
  assert.ok(c[0] > c[2] * 1.2, String(c));
});

test('even light gives the same on every side', () => {
  const o = []; facing(0, 1, 0, o);
  assert.ok(Math.abs(o[0] * 0.282095 * 4 * Math.PI - Math.PI) < 0.01);
});

test('bikes and other loose things are never taken for a wall, however they fill the space in front of one', () => {
  const away = (loose) => {
    const job = flat(), pts = [];
    for (let y = 0; y <= H; y += S) for (let b = -0.09; b <= 0.09; b += S) pts.push(MID - 0.2, y, 2 + b);
    job.clouds.push({ pts: new Float32Array(pts), m: ID, rgb: [0.2, 0.2, 0.2], loose });
    return [...new Tracer(job).away];
  };
  const bare = [...new Tracer(flat()).away];
  assert.deepEqual(away(true), bare);
  assert.notDeepEqual(away(false), bare, 'a column there does count');
});
