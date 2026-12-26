// The renovation budget (src/reno.ts), by job and by room.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { HOME, RENO_JOBS, renoBudget, setJob, setQty } = await vite.ssrLoadModule('/src/reno.ts');

const job = (id) => RENO_JOBS.find((j) => j.id === id);
const box = (x, w) => [{ x, y: 0 }, { x: x + w, y: 0 }, { x: x + w, y: 4 }, { x, y: 4 }];
/** Living room 20 m², bedroom 12 m², bathroom 6 m² and a balcony, in a row; a window in the living room and one in the bedroom. */
const plan = (reno) => ({ id: 'p', name: 'Home', reno, floors: [{
  name: 'Ground', furniture: [],
  rooms: [{ id: 'liv', name: 'Living room', type: 'living', poly: box(0, 5) }, { id: 'bed', name: 'Bedroom', type: 'bedroom', poly: box(5, 3) }, { id: 'bath', name: 'Bathroom', type: 'bath', poly: box(8, 1.5) }, { id: 'deck', name: 'Balcony', type: 'deck', poly: box(9.5, 1) }],
  walls: [{ id: 'w', a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, thickness: 0.2 }, { id: 'm', a: { x: 5, y: 0 }, b: { x: 5, y: 4 }, thickness: 0.1, remove: 'light' }],
  openings: [{ id: 'o1', wallId: 'w', t: 0.2, width: 1, kind: 'window' }, { id: 'o2', wallId: 'w', t: 0.6, width: 1, kind: 'window' }],
}] });
const room = (p, id) => renoBudget(p).rooms.find((r) => r.id === id);
const on = (p, id) => renoBudget(p).rooms.filter((r) => r.parts.some((x) => x.job.id === id && x.on)).map((r) => r.id);

test('a job for the whole home is shared out over its rooms, and the rooms add up to the total', () => {
  const p = plan({ jobs: Object.fromEntries(RENO_JOBS.map((j) => [j.id, { on: true }])), extra: [{ name: 'Lift', low: 1000, high: 500 }], buffer: 0 });
  const b = renoBudget(p), qty = Object.fromEntries(b.lines.map((l) => [l.id, l.qty]));
  assert.deepEqual(qty, { kitchen: 1, bath: 1, walls: 1, bearing: 0, sand: 32, floors: 32, paint: 38, electric: 38, windows: 2, heating: 3, x: 1 });
  for (const k of ['low', 'high']) assert.equal(b.rooms.reduce((s, r) => s + r[k], 0), b.lines.reduce((s, l) => s + l[k], 0));
  assert.deepEqual(b.rooms.map((r) => r.name), ['Living room', 'Bedroom', 'Bathroom', 'Balcony', 'Whole home']);
  assert.deepEqual(on(p, 'windows'), ['liv', 'bed']);
  assert.deepEqual(on(p, 'kitchen'), [HOME], 'the plan has no kitchen yet');
  assert.deepEqual(room(p, HOME).extra.map((x) => x.name), ['Lift']);
});

test('a job can be done in one room only', () => {
  const p = plan();
  setJob(p, job('paint'), true, 'bed');
  assert.deepEqual(on(p, 'paint'), ['bed']);
  assert.equal(renoBudget(p).lines[0].low, 12 * 350);
  setJob(p, job('paint'), true, 'liv');
  setJob(p, job('paint'), true, 'bath');
  assert.deepEqual(p.reno.jobs.paint, { on: true }, 'every room by hand is the same as the whole home');
  setJob(p, job('paint'), false, 'bed');
  assert.deepEqual(on(p, 'paint'), ['liv', 'bath']);
  setJob(p, job('paint'), false, 'liv');
  setJob(p, job('paint'), false, 'bath');
  assert.deepEqual(p.reno.jobs.paint, { on: false });
  assert.equal(renoBudget(p).high, 0);
});

test('a quantity of your own stays with its room', () => {
  const p = plan({ jobs: { floors: { on: true } } });
  setQty(p, job('floors'), 'liv', 15);
  assert.deepEqual(renoBudget(p).lines.map((l) => l.qty), [27]);
  setJob(p, job('floors'), false, 'bed');
  setJob(p, job('floors'), true);
  assert.deepEqual(renoBudget(p).lines.map((l) => l.qty), [27], 'back in every room');
  setQty(p, job('floors'), 'liv', undefined);
  assert.deepEqual(p.reno.jobs.floors, { on: true });
});

test('a quantity from before the budget went by room is kept', () => {
  const p = plan({ jobs: { floors: { on: true, qty: 16 }, windows: { on: true, qty: 3 } }, buffer: 0 });
  assert.deepEqual(renoBudget(p).lines.map((l) => l.qty), [16, 3]);
  assert.equal(room(p, 'liv').parts.find((x) => x.job.id === 'floors').qty, 10);
  setJob(p, job('floors'), false, 'bed');
  assert.equal(renoBudget(p).lines[0].qty, 10);
});

test('what was for a room that is gone does not count, but a line of your own does', () => {
  const p = plan({ jobs: { paint: { on: true, rooms: { bed: {} } } }, extra: [{ name: 'Built-in bed', low: 9000, high: 12000, room: 'bed' }], buffer: 0 });
  assert.equal(room(p, 'bed').low, 12 * 350 + 9000);
  p.floors[0].rooms.splice(1, 1);
  assert.deepEqual(renoBudget(p).lines.map((l) => l.label), ['Built-in bed']);
  assert.equal(room(p, HOME).low, 9000);
});
