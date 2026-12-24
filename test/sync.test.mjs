// Saving and syncing of projects (src/store.ts, src/sync-core.js): two tabs, two devices. Made-up data only.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

// just enough of a browser for the store; every tab and device below brings its own storage
const listeners = new Map();
Object.assign(globalThis, {
  window: globalThis,
  addEventListener: (t, f) => listeners.set(t, [...(listeners.get(t) ?? []), f]),
  dispatchEvent: (e) => { for (const f of listeners.get(e.type) ?? []) f(e); return true; },
  location: { hash: '', href: 'https://app.example/', protocol: 'https:' },
  document: { addEventListener() {}, visibilityState: 'visible', referrer: '' },
  confirm: () => false,
});
const storage = (full = false) => {
  const m = new Map();
  return { m, full, getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k),
    setItem(k, v) { if (this.full) throw new Error('QuotaExceededError'); m.set(k, String(v)); } };
};
const use = (ls) => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: ls });
use(storage());

const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { Store } = await vite.ssrLoadModule('/src/store.ts');
const { casesOf } = await vite.ssrLoadModule('/src/cases.ts');
const { emptyProject } = await vite.ssrLoadModule('/src/model.ts');

const tick = () => new Promise((r) => setTimeout(r, 3)); // `updated` is in milliseconds
const project = (name = 'House') => ({ ...emptyProject(name), updated: 1000 });
const names = (ls) => { use(ls); return new Store().listProjects().map((p) => p.name).sort(); };
function browser(...projects) {
  const ls = storage();
  ls.setItem('fp.projects.v1', JSON.stringify(projects));
  if (projects[0]) ls.setItem('fp.current.v1', projects[0].id);
  use(ls);
  return ls;
}
const labels = (ls) => { use(ls); return new Store().listProjects().map((p) => `${p.name} / ${p.variant ?? ''}`).sort(); };
const rename = (s, name) => { s.mutate((p) => { p.name = name; }); s.save(); };

test('a tab without changes never writes over newer work', async () => {
  const ls = browser(project());
  const idle = new Store(), other = new Store();
  await tick(); rename(other, 'Newer');
  idle.save();
  assert.deepEqual(names(ls), ['Newer']);
  idle.reloadStored();
  assert.equal(idle.project.name, 'Newer');
});

test('two tabs with changes to the same project: both versions stay', async () => {
  const ls = browser(project());
  const a = new Store(), b = new Store();
  await tick(); rename(a, 'From A');
  await tick(); rename(b, 'From B');
  // the other version is a variant of the same case
  assert.deepEqual(labels(ls), ['From B / ', 'From B / Design (other version)']);
  assert.equal(casesOf(new Store().listProjects()).length, 1);
  rename(b, 'From B again');
  assert.equal(names(ls).length, 2);
});

test('opening a project does not make it newer, and opens it as stored', async () => {
  const p = project(), q = project('Other');
  browser(q, p);
  const s = new Store(), old = structuredClone(p);
  s.putProject({ ...p, name: 'Synced', updated: 2000 });
  s.open(old);
  assert.equal(s.project.name, 'Synced');
  assert.equal(s.project.updated, 2000);
  assert.equal(s.listProjects().find((x) => x.id === p.id).updated, 2000);
});

test('a project deleted elsewhere does not come back by itself, only when edited', async () => {
  const ls = browser(project());
  const s = new Store();
  s.dropProject(s.project.id);
  s.save();
  assert.deepEqual(names(ls), []);
  assert.ok(s.deletedElsewhere);
  rename(s, 'Edited');
  assert.deepEqual(names(ls), ['Edited']);
});

test('full storage is reported, and the changes are not dropped for another project', () => {
  const p = project(), q = project('Other'), ls = browser(p, q);
  const s = new Store(), seen = [];
  s.on((r) => seen.push(r));
  ls.full = true;
  rename(s, 'Unsaved');
  assert.ok(seen.includes('save-error'));
  assert.equal(s.open(q), false);
  assert.equal(s.project.name, 'Unsaved');
  assert.throws(() => s.putProject({ ...p, updated: 9e15 }));
  ls.full = false;
  s.save();
  assert.deepEqual(names(ls), ['Other', 'Unsaved']);
});

test('two devices changed one project: the newer stays, the other is kept beside it, once', () => {
  const p = project();
  browser(p);
  const s = new Store();
  const mine = { ...p, name: 'Laptop', updated: 2000 }, theirs = { ...p, name: 'Phone', updated: 3000 };
  assert.equal(s.keepBoth(mine, theirs).name, 'Phone');
  assert.equal(s.keepBoth(mine, theirs).name, 'Phone');
  assert.deepEqual(s.listProjects().map((x) => x.variant ?? x.name), ['House', 'Design (other version)']);
  assert.equal(s.keepBoth(mine, { ...mine, updated: 4000 }).updated, 4000);
  assert.equal(s.listProjects().length, 2);
});

test('a flat keeps its address as the name of the other version', () => {
  const p = project('Testvej 1, 1. tv, 2720 Vanløse');
  browser(p);
  const s = new Store();
  s.keepBoth({ ...p, updated: 2 }, { ...p, updated: 3, floors: [] });
  const copy = s.listProjects()[1];
  assert.equal(copy.name, p.name);
  assert.equal(copy.variant, 'Design (other version)');
});

test('undo gives the plan back but not an old case name or variant label', async () => {
  browser(project('Old name'));
  const s = new Store();
  s.mutate((p) => { p.roofPitch = 45; });
  s.refile([s.project.id], (p) => { p.name = 'New name'; p.variant = 'Studio'; });
  s.undo();
  assert.equal(s.project.roofPitch, 30);
  assert.equal(s.project.name, 'New name');
  assert.equal(s.project.variant, 'Studio');
});

test('refile changes the open project and the others, and marks each as changed', () => {
  const a = project('A'), b = project('A'), c = project('C');
  const ls = browser(a, b, c);
  const s = new Store();
  s.refile([a.id, b.id], (p) => { p.name = 'B'; });
  assert.deepEqual(names(ls), ['B', 'B', 'C']);
  const all = s.listProjects();
  assert.ok(all.filter((p) => p.name === 'B').every((p) => p.updated > 1000));
  assert.equal(all.find((p) => p.name === 'C').updated, 1000);
  assert.ok(!s.deletedElsewhere);
});
