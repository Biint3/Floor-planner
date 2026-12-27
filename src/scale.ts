// Set scale: a line is given its real length, and the home grows or shrinks with it. The line is drawn in the plan
// (plan.ts) or on the home itself in the other views (scaleline.ts), where it can also go straight up: that scales heights.

import { ask } from './dialogs';
import { dist, type Floor, type Project, type Pt } from './model';
import { toast } from './plan';
import { store } from './store';
import { MAX_RAISED, raisedOf } from './terrace';

const metres = (v: string) => parseFloat(v.replace(',', '.'));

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

/** Ceilings, sloped walls and window sills go up or down with the scale; doors and windows keep their size and stay under the ceiling. */
function scaleHeights(p: Project, floors: Floor[], k: number) {
  for (const f of floors) {
    f.height = +(f.height * k).toFixed(3);
    for (const w of f.walls) if (w.slope) w.slope.knee = +(w.slope.knee * k).toFixed(3);
    for (const o of f.openings) if (o.kind === 'window') o.sill = +Math.max(0, Math.min((o.sill ?? 0.9) * k, f.height - 0.05 - (o.height ?? 1.2))).toFixed(3);
  }
  if (floors.includes(p.floors[0]) && raisedOf(p)) p.raised = +Math.min(MAX_RAISED, raisedOf(p) * k).toFixed(3);
}

/** Ask how long a line that goes straight up really is, and scale the heights to that. `after` is told how much higher the open floor came. */
export async function askHeight(measured: number, after?: (up: number) => void) {
  const { id } = store.floor, { view } = store.ui, many = store.project.floors.length > 1, whole = view === 'exterior' || (view === '3d' && store.ui.bothFloors);
  const ans = await ask({
    title: 'Set the scale of the heights',
    text: `This height measures ${measured.toFixed(2)} m now. What is it really? Ceilings and window sills${many && whole ? ' on all floors' : ''} are scaled to match. Doors, windows and furniture keep their size.`,
    label: 'Real height', unit: 'm', value: measured.toFixed(2), valid: (v) => metres(v) > 0, ok: 'Set scale',
    check: many && !whole ? { label: 'Also scale the heights of the other floors', on: true } : undefined,
  });
  const i = store.project.floors.findIndex((x) => x.id === id);
  if (!ans || i < 0 || !(measured > 0)) return;
  const k = metres(ans.value) / measured, below = () => store.project.floors.slice(0, i).reduce((n, f) => n + f.height, 0), was = below();
  store.mutate((p) => { scaleHeights(p, whole || ans.checked ? p.floors : [p.floors[i]], k); after?.(below() - was); });
  toast(`Heights scaled (×${k.toFixed(3)}).`);
  store.setUI({ tool: 'select' }, 'tool');
}
