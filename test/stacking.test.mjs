// Which piece covers which in the plan (src/stacking.ts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
after(() => vite.close());
const { likeWall, stacked } = await vite.ssrLoadModule('/src/stacking.ts');

const item = (kind, more = {}) => ({ id: kind, kind, x: 0, y: 0, rot: 0, w: 1, d: 1, ...more });
/** Below is drawn under above, whichever was placed first. */
const under = (below, above) => {
  for (const list of [[below, above], [above, below]]) assert.deepEqual(stacked(list).map((f) => f.id), [below.id, above.id], `${below.id} under ${above.id}`);
};

test('seats go under tables, desks and islands', () => {
  for (const table of ['desk', 'dining-table', 'dining-round', 'dining-wall', 's-ikea-mittzon-desk-120x60-oak-white']) {
    for (const seat of ['chair', 'office-chair', 'dining-bench', 'armchair', 's-ikea-langfjall-chair-beige-white']) under(item(seat), item(table));
  }
  under(item('stool'), item('island'));
});
test('rugs lie under everything, and an armchair covers a coffee table', () => {
  for (const k of ['chair', 'sofa', 'coffee-table', 'stairs']) under(item('rug'), item(k));
  under(item('coffee-table'), item('armchair'));
});
test('things on, over and hung above furniture cover it', () => {
  under(item('sideboard'), item('projector'));
  under(item('dining-table'), item('pendant'));
  under(item('dresser'), item('bike-road', { mount: 'wall-horizontal' }));
  under(item('wardrobe'), item('bike-road', { mount: 'ceiling' }));
  under(item('desk'), item('wall-shelf'));
});
test('stairs and shelters do not hide what stands under them', () => {
  under(item('bike-shelter'), item('bike-road'));
  under(item('stairs'), item('shoe-rack'));
});
test('a built-in dishwasher keeps its order on the counter', () => {
  assert.deepEqual(stacked([item('kitchen-run'), item('dishwasher')]).map((f) => f.id), ['kitchen-run', 'dishwasher']);
});
test('only posts and stairs keep light back as a wall does', () => {
  for (const k of ['column', 'stairs']) assert.ok(likeWall(item(k)), k);
  for (const k of ['wardrobe', 'bookshelf', 'fridge', 's-ikea-pax-corner-gullaberg-white', 'bike-hoist', 'curtains', 'pendant', 'beam', 'plant', 'shower']) assert.ok(!likeWall(item(k)), k);
  for (const mount of ['wall-vertical', 'wall-horizontal', 'ceiling', 'rack']) assert.ok(!likeWall(item('bike-gravel', { mount, h: 2.2 })), mount);
});
