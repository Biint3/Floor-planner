// Set scale: a line is given its real length, and the home grows or shrinks with it. The line is drawn in the plan
// (plan.ts) or on the home itself in the other views (scaleline.ts).

import { ask } from './dialogs';
import { dist, type Floor, type Pt } from './model';
import { toast } from './plan';
import { store } from './store';

/** Everything on a floor moves away from (or towards) `about`; doors, windows and furniture keep their size. */
function scaleFloor(f: Floor, about: Pt, k: number, geometry: boolean) {
  const sp = (p: Pt) => ({ x: about.x + (p.x - about.x) * k, y: about.y + (p.y - about.y) * k });
  if (f.underlay) {
    const tl = sp({ x: f.underlay.x, y: f.underlay.y });
    f.underlay.x = tl.x; f.underlay.y = tl.y; f.underlay.mpp *= k;
  }
  if (!geometry) return;
  for (const w of f.walls) { w.a = sp(w.a); w.b = sp(w.b); }
  for (const r of f.rooms) r.poly = r.poly.map(sp);
  for (const fu of f.furniture) { const q = sp(fu); fu.x = q.x; fu.y = q.y; }
}

/** Ask how long the line from a to b really is, and scale to that. `before` is told by how much, just before it happens. */
export async function askScale(a: Pt, b: Pt, before?: (about: Pt, k: number) => void) {
  const { id } = store.floor, { view } = store.ui, many = store.project.floors.length > 1;
  const inPlan = view === 'plan', whole = view === 'exterior' || (view === '3d' && store.ui.bothFloors);
  const measured = dist(a, b);
  const metres = (v: string) => parseFloat(v.replace(',', '.'));
  const ans = await ask({
    title: 'Set the scale',
    text: `The line measures ${measured.toFixed(inPlan ? 3 : 2)} m now. How long is it really${inPlan ? ', for example by a dimension printed on the plan' : ''}?${inPlan ? '' : ` ${whole && many ? 'All floors are' : 'The home is'} scaled to match. Doors, windows, furniture and ceiling heights keep their size.`}`,
    label: 'Real length', unit: 'm', value: measured.toFixed(2), valid: (v) => metres(v) > 0, ok: 'Set scale',
    check: inPlan ? (store.floor.walls.length ? { label: 'Also scale the walls, rooms and furniture positions', on: true } : undefined)
      : many && !whole ? { label: 'Also scale the other floors, so they stay above each other', on: true } : undefined,
  });
  const f = store.project.floors.find((x) => x.id === id);
  if (!ans || !f || !(measured > 0)) return;
  const k = metres(ans.value) / measured;
  store.mutate((p) => {
    before?.(a, k);
    if (inPlan) scaleFloor(f, a, k, ans.checked);
    else for (const x of whole || ans.checked ? p.floors : [f]) scaleFloor(x, a, k, true);
  });
  toast(`Scale set (×${k.toFixed(3)}).`);
  store.setUI({ tool: 'select' }, 'tool');
}
