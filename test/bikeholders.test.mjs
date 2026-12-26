// What holds a stored bike (HOLDERS in src/bikes.ts): which ones are offered, and where they touch the bike.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) }; // the wood and leather textures are not loaded here
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { BIKES, HOLDER_KIND, HOLDERS, bikeFootprint, holderOf, holdersOf } = await vite.ssrLoadModule('/src/bikes.ts');
const { setHolder } = await vite.ssrLoadModule('/src/groupprops.ts');
const { mountBike } = await vite.ssrLoadModule('/src/three-bikes.ts');
const { pieceKey } = await vite.ssrLoadModule('/src/three-furniture.ts');
const THREE = await import('three');

const bike = (mount, more = {}) => ({ id: 'b', kind: 'bike-mtb', x: 0, y: 0, rot: 0, ...bikeFootprint('bike-mtb', mount), mount, ...more });
/** A stand-in bike: two wheels and a top tube at 0.8 m, nothing else a holder could take hold of. */
function simple() {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial();
  for (const x of [-0.59, 0.59]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.341, 0.029, 8, 48), m); w.position.set(x, 0.37, 0); g.add(w); }
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.03), m); t.name = 'tube'; t.position.set(0, 0.8, 0); g.add(t);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.76), m); bar.position.set(0.4, 1.05, 0); g.add(bar);
  return g;
}

test('each way of storing has several holders, with ids and names of their own', () => {
  for (const [mount, all] of Object.entries(HOLDERS)) {
    assert.ok(all.length >= 4, mount);
    assert.equal(new Set(all.map((h) => h.id)).size, all.length); assert.equal(new Set(all.map((h) => h.label)).size, all.length);
  }
  for (const [kind, mount] of Object.entries(HOLDER_KIND)) assert.equal(holdersOf(kind), HOLDERS[mount]);
  assert.deepEqual(holdersOf('sofa'), []);
});
test('a holder that is not made for this way of storing gives the usual one', () => {
  assert.equal(holderOf(bike('wall-vertical', { holder: 'shelf-oak' })).id, 'hook');
  assert.equal(holderOf(bike('wall-horizontal', { holder: 'shelf-oak' })).id, 'shelf-oak');
  for (const b of BIKES) assert.equal(holderOf({ kind: b.kind }).id, 'kickstand');
});
test('picking the usual holder leaves nothing in the design, and another one is another model', () => {
  const b = bike('ceiling', { color: '#123456' }), before = pieceKey(b, 2.5);
  setHolder(b, 'beam-oak'); assert.equal(b.holder, 'beam-oak'); assert.equal(b.color, '#123456'); assert.notEqual(pieceKey(b, 2.5), before);
  setHolder(b, 'hoist'); assert.ok(!('holder' in b));
});
test('on the wall, every holder comes up to the underside of the top tube and not through it', () => {
  for (const h of HOLDERS['wall-horizontal']) {
    const inner = simple(), g = mountBike(bike('wall-horizontal', { holder: h.id }), inner, 2.5); g.updateMatrixWorld(true);
    const tube = new THREE.Box3().setFromObject(inner.getObjectByName('tube')), z = (tube.min.z + tube.max.z) / 2;
    inner.visible = false; inner.parent.removeFromParent();
    // straight down from above the middle of the tube: the first thing met is what it rests on
    const tops = []; for (let x = -0.13; x <= 0.13; x += 0.005) { const hit = new THREE.Raycaster(new THREE.Vector3(x, tube.max.y + 0.2, z), new THREE.Vector3(0, -1, 0), 0, 0.4).intersectObject(g, true)[0]; if (hit) tops.push(hit.point.y); }
    const top = Math.max(...tops);
    assert.ok(Math.abs(top - tube.min.y) < 0.006, `${h.id}: ${top} under ${tube.min.y}`);
  }
});
test('hung by the wheel, the hook goes inside the rim', () => {
  for (const h of HOLDERS['wall-vertical']) {
    const inner = simple(), g = mountBike(bike('wall-vertical', { holder: h.id }), inner, 2.5); g.updateMatrixWorld(true);
    const wheel = new THREE.Box3().setFromObject(inner.children[1]).getCenter(new THREE.Vector3());
    inner.parent.removeFromParent();
    const dist = []; for (let a = 0.6; a < 2.6; a += 0.02) { const d = new THREE.Vector3(0, Math.sin(a), Math.cos(a)); const hit = new THREE.Raycaster(wheel, d, 0, 0.345).intersectObject(g, true)[0]; if (hit) dist.push(hit.distance); }
    assert.ok(dist.length, `${h.id} passes through the wheel`);
    assert.ok(Math.min(...dist) > 0.25 && Math.min(...dist) < 0.312, `${h.id}: ${Math.min(...dist)}`);
  }
});
