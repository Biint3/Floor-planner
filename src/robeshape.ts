// The two shapes a corner wardrobe has on the market: an L (a run along each wall, doors in the inner corner) and
// an angled cabinet (one front across the corner). Their outline and their symbol in the plan.
// Local frame as in furniture.ts: centred, the corner of the room at the back left (-w/2, -d/2), so facing the
// corner `w` is the side on the right and `d` the side on the left. Which kinds have them is in wardrobes.ts.

import type { Pt } from './model';

/** Depth of a wardrobe with its doors: a clothes hanger is 45 cm wide and needs 55-60. */
export const ROBE_DEPTH = 0.6;
/** Usual width of a wardrobe door. */
const DOOR = 0.5;

/** Depth of the two runs in a w × d square. */
export const robeDepth = (w: number, d: number) => Math.max(0.05, Math.min(ROBE_DEPTH, w - 0.15, d - 0.15));
export const robeDoors = (len: number) => Math.max(1, Math.round(len / DOOR));

const P = (x: number, y: number): Pt => ({ x, y });
/** Outline of an L-shaped or angled wardrobe; the angled one has its front from the fifth point to the fourth. */
export function robeOutline(angled: boolean, w: number, d: number): Pt[] {
  const a = robeDepth(w, d), x0 = -w / 2, y0 = -d / 2;
  const back = [P(x0, y0), P(-x0, y0), P(-x0, y0 + a)], left = [P(x0 + a, -y0), P(x0, -y0)];
  return angled ? [...back, ...left] : [...back, P(x0 + a, y0 + a), ...left];
}

const n3 = (v: number) => +v.toFixed(4);
const line = (a: Pt, b: Pt) => `<line x1="${n3(a.x)}" y1="${n3(a.y)}" x2="${n3(b.x)}" y2="${n3(b.y)}"/>`;
/** Symbol in the drawn plan: the outline, the clothes rails and the doors. */
export function robeSymbol(angled: boolean, w: number, d: number): string {
  const a = robeDepth(w, d), x0 = -w / 2, y0 = -d / 2, o = robeOutline(angled, w, d);
  let s = `<path d="M${o.map((p) => `${n3(p.x)} ${n3(p.y)}`).join('L')}Z" class="m-cab"/>`;
  s += line(P(x0 + a / 2, y0 + a / 2), P(-x0 - 0.05, y0 + a / 2)) + line(P(x0 + a / 2, y0 + a / 2), P(x0 + a / 2, -y0 - 0.05));
  // where one door ends and the next begins
  const doors = (p: Pt, q: Pt) => {
    const L = Math.hypot(q.x - p.x, q.y - p.y), n = robeDoors(L), u = P((q.x - p.x) / L, (q.y - p.y) / L);
    for (let i = 1; i < n; i++) { const m = P(p.x + (u.x * L * i) / n, p.y + (u.y * L * i) / n); s += line(m, P(m.x + u.y * 0.08, m.y - u.x * 0.08)); }
  };
  if (angled) doors(o[3], o[2]);
  else { doors(o[3], o[2]); doors(o[4], o[3]); }
  return s;
}
