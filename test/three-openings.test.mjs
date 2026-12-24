// Doors and windows picked and dragged in the 3D views (src/three-openings.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= new URL('http://localhost/');
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const THREE = await import('three');
const { OpeningEdit } = await vite.ssrLoadModule('/src/three-openings.ts');
const { store } = await vite.ssrLoadModule('/src/store.ts');

const wall = (id, ax, ay, bx, by) => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness: 0.1, exterior: false });
/** A room of 6 × 4 m, seen from its middle. */
function setup() {
  const f = store.floor;
  Object.assign(f, {
    height: 2.6, furniture: [], rooms: [],
    walls: [wall('n', 0, 0, 6, 0), wall('e', 6, 0, 6, 4), wall('s', 6, 4, 0, 4), wall('w', 0, 4, 0, 0)],
    openings: [{ id: 'win', wallId: 'n', t: 0.5, width: 1.2, kind: 'window', sill: 0.9, height: 1.2 }, { id: 'door', wallId: 's', t: 0.5, width: 0.9, kind: 'door', hinge: 'a', side: 1 }],
  });
  // the sides of the walls, as three-view.ts hands them over
  const faces = f.walls.map((w) => {
    const L = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y), m = new THREE.Mesh(new THREE.BoxGeometry(L, 2.6, 0.1));
    m.position.set((w.a.x + w.b.x) / 2, 1.3, (w.a.y + w.b.y) / 2); m.rotation.y = -Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x);
    m.userData.face = { wall: w.id, side: 1 }; m.updateMatrixWorld();
    return m;
  });
  const edit = new OpeningEdit();
  edit.build(f, 0, faces);
  return { f, edit, win: () => f.openings.find((o) => o.id === 'win') };
}
const eye = new THREE.Vector3(3, 1.5, 2);
const to = (x, y, z) => new THREE.Raycaster(eye, new THREE.Vector3(x, y, z).sub(eye).normalize());
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.002, `${a} is not ${b}`);

test('the nearest is picked, and furniture through a doorway first', () => {
  const { edit } = setup();
  assert.equal(edit.pick(to(3, 1.5, 0), Infinity), 'win');
  assert.equal(edit.pick(to(3, 1.5, 0), 1), null);
  assert.equal(edit.pick(to(5, 1.5, 0), Infinity), null);
  assert.equal(edit.pick(to(3, 1, 4), Infinity), 'door');
  assert.equal(edit.pick(to(3, 1, 4), 5), null);
});

test('it slides along its wall, keeps its height until pulled further, and goes to another wall', () => {
  const { edit, win } = setup();
  let started = 0;
  edit.show('win');
  assert.ok(edit.start(to(3, 1.5, 0), 'win', 'move'));
  edit.to(to(4, 1.6, 0), 0.05, () => started++);
  close(win().t * 6, 4); assert.equal(win().sill, 0.9);
  edit.to(to(4, 1.8, 0), 0.05, () => started++);
  close(win().sill, 1.2);
  edit.to(to(6, 1.9, 2), 0.05, () => started++);
  assert.equal(win().wallId, 'e'); close(win().t * 4, 2); assert.equal(win().sill, 0.9);
  assert.equal(started, 1);
  assert.ok(edit.cancel());
  assert.deepEqual([win().wallId, win().t, win().sill], ['n', 0.5, 0.9]);
});

test('its handles change the width, height and sill, the other side stays', () => {
  const { edit, win } = setup();
  const pull = (part, from, dest) => { edit.show('win'); assert.equal(edit.handle(to(...from)), part); edit.start(to(...from), 'win', part); edit.to(to(...dest), 0.05, () => {}); assert.ok(edit.end()); };
  pull('b', [3.62, 1.5, 0], [4.02, 1.5, 0]);
  close(win().width, 1.6); close(win().t * 6 - win().width / 2, 2.4);
  pull('top', [3.2, 2.12, 0], [3.2, 9, 0]);
  close(win().sill + win().height, 2.55); assert.equal(win().sill, 0.9);
  pull('bottom', [3.2, 0.88, 0], [3.2, 0.38, 0]);
  close(win().sill, 0.4); close(win().sill + win().height, 2.55);
});
