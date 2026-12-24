// The shapes of an L-shaped sofa: a corner sofa with a back along both walls, and a straight sofa with a chaise at
// one end. Their outline and their symbol in the plan.
// Local frame as in furniture.ts: centred, back at -d/2. A corner sofa has the corner of the room at its back left,
// so facing the corner `w` is the side on the right and `d` the side on the left, like a corner wardrobe
// (robeshape.ts). Of a sofa with a chaise, `w` is the whole width and `d` the length of the chaise.

import type { Pt } from './model';

export type SofaShape = 'corner' | 'left' | 'right';
const SHAPES: Record<string, SofaShape> = { 'sofa-corner': 'corner', 'sofa-chaise-left': 'left', 'sofa-chaise-right': 'right' };
/** The shape of a built-in L-shaped sofa; undefined for any other piece. Left and right as you face the sofa. */
export const sofaShape = (kind: string): SofaShape | undefined => SHAPES[kind];
export const CHAISE_SIDES: [string, string][] = [['sofa-chaise-left', 'On the left'], ['sofa-chaise-right', 'On the right']];

/** Depth of the seats with their back, and usual width of one seat. */
const DEPTH = 0.92, SEAT = 0.75;
/** What the back and the arms take of that. */
export const BACK = 0.2, ARM = 0.17;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Depth of the sofa along its back (`a`), and width of the part that comes forward (`b`). */
export function sofaParts(shape: SofaShape, w: number, d: number): { a: number; b: number } {
  const a = clamp(d - 0.15, 0.05, DEPTH);
  return { a, b: shape === 'corner' ? clamp(w - 0.15, 0.05, DEPTH) : clamp(w * 0.4, 0.05, 1.02) };
}
export const seatsIn = (len: number) => Math.max(1, Math.round(len / SEAT));

export function sofaOutline(shape: SofaShape, w: number, d: number): Pt[] {
  const { a, b } = sofaParts(shape, w, d), x0 = -w / 2, y0 = -d / 2, m = shape === 'right' ? -1 : 1;
  return [[x0, y0], [-x0, y0], [-x0, y0 + a], [x0 + b, y0 + a], [x0 + b, -y0], [x0, -y0]].map(([x, y]) => ({ x: m * x, y }));
}

/** An outline with its corners rounded off. */
export function rounded(pts: Pt[], r: number, steps = 4): Pt[] {
  return pts.flatMap((p, i) => {
    const towards = (q: Pt) => { const L = Math.hypot(q.x - p.x, q.y - p.y) || 1, k = Math.min(r, L / 2) / L; return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k }; };
    const s = towards(pts[(i + pts.length - 1) % pts.length]), e = towards(pts[(i + 1) % pts.length]);
    return Array.from({ length: steps + 1 }, (_, j) => { const t = j / steps, u = 1 - t; return { x: u * u * s.x + 2 * u * t * p.x + t * t * e.x, y: u * u * s.y + 2 * u * t * p.y + t * t * e.y }; });
  });
}

/** Outline of the chaise's seat, for a chaise on the left: it widens in front of the arm. */
export function chaiseSeat(w: number, d: number): Pt[] {
  const { a, b } = sofaParts('left', w, d), x0 = -w / 2, y0 = -d / 2, arm = Math.min(ARM, b / 2), top = y0 + Math.min(BACK, a / 2);
  return [[x0 + arm, top], [x0 + b, top], [x0 + b, -y0], [x0, -y0], [x0, y0 + a], [x0 + arm, y0 + a]].map(([x, y]) => ({ x, y }));
}

const n3 = (v: number) => +v.toFixed(4);
/** Symbol in the drawn plan: backs, arms and seats. */
export function sofaSymbol(shape: SofaShape, w: number, d: number): string {
  const { a, b } = sofaParts(shape, w, d), x0 = -w / 2, y0 = -d / 2, m = shape === 'right' ? -1 : 1;
  const area = (pts: Pt[], c: string, rad: number) => `<path d="M${rounded(pts, rad).map((p) => `${n3(p.x)} ${n3(p.y)}`).join('L')}Z" class="${c}"/>`;
  const rect = (xa: number, ya: number, xb: number, yb: number, c: string, rad: number) =>
    (xb - xa < 0.03 || yb - ya < 0.03 ? '' : `<rect x="${n3(m > 0 ? xa : -xb)}" y="${n3(ya)}" width="${n3(xb - xa)}" height="${n3(yb - ya)}" rx="${rad}" class="${c}"/>`);
  let s = area(sofaOutline(shape, w, d), 'm-cd', 0.1);
  s += rect(x0 + 0.03, y0 + 0.03, -x0 - 0.03, y0 + BACK, 'm-c', 0.07) + rect(-x0 - ARM, y0 + 0.06, -x0 - 0.03, y0 + a - 0.04, 'm-c', 0.07);
  // seats from the part that comes forward to the arm
  const right = -x0 - ARM - 0.02, n = seatsIn(right - x0 - b), sw = (right - x0 - b) / n;
  for (let i = 0; i < n; i++) s += rect(x0 + b + sw * i + 0.01, y0 + BACK + 0.03, x0 + b + sw * (i + 1) - 0.01, y0 + a - 0.04, 'm-cl', 0.06);
  if (shape === 'corner') {
    s += rect(x0 + 0.03, y0 + 0.03, x0 + BACK, -y0 - 0.03, 'm-c', 0.07) + rect(x0 + 0.06, -y0 - ARM, x0 + b - 0.04, -y0 - 0.03, 'm-c', 0.07);
    s += rect(x0 + BACK + 0.03, y0 + BACK + 0.03, x0 + b - 0.01, y0 + a - 0.01, 'm-cl', 0.06);
    const front = -y0 - ARM - 0.02, k = seatsIn(front - y0 - a), sd = (front - y0 - a) / k;
    for (let i = 0; i < k; i++) s += rect(x0 + BACK + 0.03, y0 + a + sd * i + 0.01, x0 + b - 0.04, y0 + a + sd * (i + 1) - 0.01, 'm-cl', 0.06);
    s += rect(x0 + BACK + 0.06, y0 + 0.2, x0 + BACK + 0.38, y0 + 0.36, 'm-pillow', 0.05);
  } else {
    s += rect(x0 + 0.03, y0 + 0.06, x0 + ARM, y0 + a - 0.02, 'm-c', 0.07);
    const inset = [[0.03, 0.03], [-0.01, 0.03], [-0.01, -0.04], [0.04, -0.04], [0.04, 0.03], [0.03, 0.03]];
    s += area(chaiseSeat(w, d).map((p, i) => ({ x: m * (p.x + inset[i][0]), y: p.y + inset[i][1] })), 'm-cl', 0.06);
    s += rect(x0 + ARM + 0.08, y0 + 0.2, x0 + ARM + 0.4, y0 + 0.36, 'm-pillow', 0.05);
  }
  return s;
}
