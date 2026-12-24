// Two people's changes to one plan (src/merge.ts), and undo beside them (src/store.ts). Made-up data only.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const m = new Map();
Object.assign(globalThis, {
  window: globalThis, dispatchEvent: () => true, addEventListener() {},
  location: { hash: '', href: 'https://app.example/', protocol: 'https:' },
  localStorage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) },
});
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { mergePlans, samePlan, thin, fat } = await vite.ssrLoadModule('/src/merge.ts');
const { planDiff, patched, isEmpty } = await vite.ssrLoadModule('/src/livepatch.ts');
const { Store } = await vite.ssrLoadModule('/src/store.ts');
const { clean } = await vite.ssrLoadModule('/src/clean.js');

const plan = () => ({
  id: 'p', name: 'Cabin', updated: 1, facade: 'white', roof: 'gable', roofPitch: 30,
  floors: [{
    id: 'f1', name: 'Ground', height: 2.6,
    walls: [{ id: 'w1', a: { x: 0, y: 0 }, b: { x: 4, y: 0 }, thickness: 0.1 }, { id: 'w2', a: { x: 4, y: 0 }, b: { x: 4, y: 3 }, thickness: 0.1 }],
    openings: [{ id: 'o1', wallId: 'w1', t: 0.5, width: 0.8, kind: 'door' }],
    rooms: [{ id: 'r1', name: 'Room', type: 'living', poly: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }] }],
    furniture: [{ id: 's', kind: 'sofa', x: 1, y: 1, w: 2, d: 1, rot: 0 }, { id: 't', kind: 'desk', x: 3, y: 2, w: 1, d: 1, rot: 0 }],
  }],
});
const edit = (p, fn) => { const q = structuredClone(p); fn(q.floors[0], q); q.updated++; return q; };
const ids = (l) => l.map((x) => x.id).join();

test('both sides’ changes are in the plan, also to the same item, whoever merges', () => {
  const base = plan();
  const a = edit(base, (f) => { f.furniture[0].x = 2; f.furniture.push({ id: 'n1', kind: 'chair', x: 0, y: 0, w: 1, d: 1, rot: 0 }); });
  const b = edit(base, (f) => { f.furniture[0].rot = 90; f.furniture = f.furniture.filter((x) => x.id !== 't'); f.furniture.push({ id: 'n2', kind: 'chair', x: 1, y: 0, w: 1, d: 1, rot: 0 }); f.rooms[0].name = 'Stue'; });
  for (const p of [mergePlans(base, a, b), mergePlans(base, b, a)]) {
    const f = p.floors[0];
    assert.deepEqual([f.furniture[0].x, f.furniture[0].rot, f.rooms[0].name], [2, 90, 'Stue']);
    assert.deepEqual(f.furniture.map((x) => x.id).sort(), ['n1', 'n2', 's']);
  }
});

test('the same value changed twice: mine stays; no change on one side gives the other', () => {
  const base = plan(), a = edit(base, (f) => { f.furniture[0].x = 2; }), b = edit(base, (f) => { f.furniture[0].x = 3; });
  assert.equal(mergePlans(base, a, b).floors[0].furniture[0].x, 2);
  assert.ok(samePlan(mergePlans(base, base, b), b));
  assert.ok(samePlan(mergePlans(base, a, base), a));
});

test('two walls of one room moved: the floor follows both', () => {
  const base = plan();
  const a = edit(base, (f) => { f.rooms[0].poly[0].x = -1; f.rooms[0].poly[3].x = -1; });
  const b = edit(base, (f) => { f.rooms[0].poly[1].x = 5; f.rooms[0].poly[2].x = 5; });
  assert.deepEqual(mergePlans(base, a, b).floors[0].rooms[0].poly.map((q) => q.x), [-1, 5, 5, -1]);
});

test('a door in a wall the other one took down goes too; there is always a floor', () => {
  const base = plan();
  const a = edit(base, (f) => { f.openings.push({ id: 'o2', wallId: 'w2', t: 0.5, width: 0.8, kind: 'door' }); });
  const b = edit(base, (f) => { f.walls.pop(); });
  assert.equal(ids(mergePlans(base, a, b).floors[0].openings), 'o1');
  const two = structuredClone(base); two.floors.push({ ...structuredClone(base.floors[0]), id: 'f2' });
  assert.ok(mergePlans(two, { ...two, floors: [two.floors[0]] }, { ...two, floors: [two.floors[1]] }).floors.length > 0);
});

test('order: new entries stay after the one they followed, and a new order is kept', () => {
  const base = plan();
  const a = edit(base, (f) => { f.furniture.reverse(); });
  const b = edit(base, (f) => { f.furniture.splice(1, 0, { id: 'n', kind: 'chair' }); });
  assert.equal(ids(mergePlans(base, a, b).floors[0].furniture), 't,s,n');
  assert.equal(ids(mergePlans(base, b, a).floors[0].furniture), 't,s,n');
});

test('plan pictures are left out of the kept version and come back', () => {
  const p = plan(), src = 'data:image/png;base64,' + 'A'.repeat(5000);
  p.floors[0].underlay = { src, x: 0 };
  const base = JSON.parse(JSON.stringify(thin(p)));
  assert.ok(JSON.stringify(base).length < 3000);
  assert.deepEqual(fat(base), p);
  const b = edit(p, (f) => { f.underlay.x = 3; });
  assert.deepEqual(mergePlans(base, edit(p, (f) => { f.height = 3; }), b).floors[0].underlay, { src, x: 3 });
});

test('undo takes back what was done here and keeps what the other one did', async () => {
  const p = plan();
  m.set('fp.projects.v1', JSON.stringify([p])); m.set('fp.current.v1', p.id);
  const s = new Store();
  s.mutate((q) => { q.floors[0].furniture[0].x = 2; }); s.save();
  s.ui.selection = { type: 'furniture', id: 's' };
  const theirs = structuredClone(s.project); theirs.floors[0].furniture[1].x = 9; theirs.updated += 5;
  s.putProject(theirs);
  assert.deepEqual(s.ui.selection, { type: 'furniture', id: 's' });
  const at = () => s.floor.furniture.map((x) => x.x);
  s.undo(); assert.deepEqual(at(), [1, 9]);
  s.redo(); assert.deepEqual(at(), [2, 9]);
});

test('plans from others can’t carry markup or script', () => {
  const p = plan();
  p.name = '<img src=x onerror=alert(1)>Anna\'s "cabin"';
  p.floors[0].furniture[0].color = 'red"><script>x</script>';
  p.own = { items: [{ kind: 'c-1', url: 'javascript:alert(1)', image: 'data:image/png;base64,AAAA' }], bikes: [] };
  const q = clean(p);
  assert.equal(q.name, 'img src=x onerror=alert(1)Anna\'s "cabin"');
  assert.doesNotMatch(q.floors[0].furniture[0].color, /[<>"]/);
  assert.equal(q.own.items[0].url, '');
  assert.equal(q.own.items[0].image, 'data:image/png;base64,AAAA');
  assert.deepEqual(clean(plan()), plan());
});

test('live: the difference drawn over the plan gives the other one’s plan, except what I am changing', () => {
  const base = plan();
  assert.ok(isEmpty(planDiff(base, base)));
  const b = edit(base, (f) => {
    f.furniture[0].x = 2; delete f.furniture[0].rot; f.furniture.splice(1, 1); f.furniture.push({ id: 'n', kind: 'chair', x: 0 });
    f.walls[1].b.y = 4; f.rooms[0].poly[2].y = 4;
  });
  const d = JSON.parse(JSON.stringify(planDiff(base, b)));
  assert.ok(samePlan(patched(base, d, new Set()), b));
  assert.deepEqual(base, plan());
  const mine = patched(base, d, new Set(['s']));
  assert.equal(mine.floors[0].furniture[0].x, 1);
  assert.equal(patched(base, d, new Set(), () => false).floors[0].furniture.length, 1);
  const noWall = JSON.parse(JSON.stringify(planDiff(base, edit(base, (f) => { f.walls.shift(); f.openings = []; }))));
  assert.equal(patched(base, noWall, new Set()).floors[0].openings.length, 0);
});
