// The induction hob: a small object that is let into the worktop of an island or a counter. It goes where you cook,
// with its controls towards the cook, and what stood there makes way.

import type { Floor, Furniture, Pt } from './model';
import { baseKind } from './shops';
import { baseOf, freeSpot, hostOf, isHob, keepOn, local, near, surfacesOf, thingsOn, toRoom } from './surfaces';
import { putDown, tall, unpack } from './unpack';

/** Worktop left between the hob and the edge you stand at (m). */
const EDGE = 0.06;
/** You cook at an island from the side its cabinets open to, the back; at everything else from the front. */
const cookAtBack = (base: Furniture) => baseKind(base.kind) === 'island';
/** Drawn with a hob or a sink already. */
const HAS_ITS_OWN = new Set(['kitchen-run', 'unit-oven', 'unit-sink', 'utility-counter']);
export const wantsHob = (base: Furniture) => /^(island|unit-)/.test(baseKind(base.kind)) && !HAS_ITS_OWN.has(baseKind(base.kind)) && base.w >= 0.6 && base.d >= 0.55;

/** How much of two things on the same piece covers each other (m²), as that piece sees it. */
function overlap(base: Furniture, a: Furniture, b: Furniture): number {
  const box = (o: Furniture) => {
    const t = ((o.rot - base.rot) * Math.PI) / 180, c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t));
    return { ...local(base, o), w: o.w * c + o.d * s, d: o.w * s + o.d * c };
  };
  const p = box(a), q = box(b);
  return Math.max(0, (p.w + q.w) / 2 - Math.abs(p.x - q.x)) * Math.max(0, (p.d + q.d) / 2 - Math.abs(p.y - q.y));
}

/** Lets a hob that is on the floor plan already into a worktop: at the point it was dropped, or where it is in the way least. */
export function letIn(f: Floor, base: Furniture, hob: Furniture, at?: Pt) {
  unpack(f, base);
  const back = cookAtBack(base), top = surfacesOf(base).pop();
  if (!top) return;
  hob.rot = (base.rot + (back ? 180 : 0)) % 360;
  hob.z = top.z;
  const others = () => thingsOn(f, base).filter((o) => o !== hob && near(baseOf(o), top.z));
  const put = (p: Pt) => { Object.assign(hob, p); keepOn(base, hob); };
  if (at) put(at);
  else {
    const y = back ? top.y0 + EDGE + hob.d / 2 : top.y1 - EDGE - hob.d / 2, reach = Math.max(0, (top.x1 - top.x0 - hob.w) / 2 - EDGE), mid = (top.x0 + top.x1) / 2;
    let best: { p: Pt; cost: number } | null = null;
    for (let i = -20; i <= 20; i++) {
      const p = toRoom(base, { x: mid + (reach * i) / 20, y });
      put(p);
      const cost = others().reduce((sum, o) => sum + overlap(base, hob, o), 0) + Math.abs(i) * 1e-4;
      if (!best || cost < best.cost) best = { p, cost };
    }
    put(best!.p);
  }
  for (const o of others().filter((x) => overlap(base, hob, x) > 1e-4)) {
    const spot = freeSpot({ ...f, furniture: f.furniture.filter((x) => x !== o) }, base, { w: o.w, d: o.d, h: tall(o) }, top.z);
    if (spot) Object.assign(o, spot);
    // no room beside it: what the piece only was shown with goes, what someone put there stays
    if (o.style && overlap(base, hob, o) > 1e-4) f.furniture = f.furniture.filter((x) => x !== o);
  }
}

/** A small thing newly put in the plan at a point; a hob is let into what is there. */
export function putNew(f: Floor, fu: Furniture) {
  putDown(f, fu);
  const on = isHob(fu.kind) && hostOf(f, fu);
  if (on) letIn(f, on, fu, { x: fu.x, y: fu.y });
}
