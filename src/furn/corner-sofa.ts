// L-shaped sofas (sofashape.ts): a corner sofa with a back along both walls, or a sofa with a chaise at one end.
// Made of the same cushions, arms and legs as the straight sofa (living.ts).

import { bar, fabric, rod, skin, soft, sub, upholstery, wf, type Mat, type Parent } from './kit';
import { pillow, throwOver } from './decor';
import { backCushion, piping, seatCushion, sofaAccents } from './living';
import type { Piece } from './piece';
import { ARM, BACK, chaiseSeat, rounded, seatsIn, sofaOutline, sofaParts, type SofaShape } from '../sofashape';

const LEG = 0.13, SEAT_Y = LEG + 0.16, SEAT_TOP = SEAT_Y + 0.17;

/** An arm `long` deep, across the end of a run. */
function arm(g: Parent, wide: number, long: number, m: Mat, x: number, z: number) {
  soft(g, wide, 0.44, long - 0.01, m, x, LEG + 0.02, z, { r: 0.055, puff: [0.008, 0.012, 0.008], wrinkle: 0.003, scale: 7 });
  piping(g, wide - 0.07, long - 0.08, 0.02, LEG + 0.452, m, x, z);
}
const backrest = (g: Parent, len: number, m: Mat, x: number) => soft(g, len, 0.56, 0.19, m, x, LEG + 0.05, 0.1, { r: 0.06, puff: [0, 0.01, 0.012], wrinkle: 0.003 });
/** Seats with their back cushions from x0 to x1, in a frame with the back of the sofa at z = 0. */
function seats(g: Parent, x0: number, x1: number, deep: number, m: Mat, seed: number) {
  const n = seatsIn(x1 - x0), cw = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + cw * (i + 0.5);
    seatCushion(g, cw, deep - BACK, m, x, SEAT_Y, (deep + BACK) / 2, seed + i * 3);
    backCushion(g, cw, m, x, SEAT_Y + 0.155, 0.265, seed + i * 5 + 1);
  }
}

export const sofaL = (shape: SofaShape) => ({ g, w: w0, d: d0, col }: Piece) => {
  // drawn at no less than a size that has room for its cushions, then made to fit
  const w = Math.max(w0, 1.5), d = Math.max(d0, shape === 'corner' ? 1.5 : 1.15);
  if (w !== w0 || d !== d0) { g = sub(g); g.scale.set(w0 / w, 1, d0 / d); }
  const m = skin(() => (col.toLowerCase() === '#7b4a3a' ? upholstery(col) : fabric(col, 'wool'))), { a, b } = sofaParts(shape, w, d), x0 = -w / 2, z0 = -d / 2;
  const k = shape === 'right' ? -1 : 1; // built with the chaise on the left; k puts it on the right
  // legs in every corner, a little in from the outline
  for (const [i, p] of sofaOutline(shape, w, d).entries()) {
    const x = p.x + k * (i % 5 ? -0.09 : 0.09), z = p.y + (i < 2 ? 0.09 : -0.09);
    rod(g, [x, 0, z], [x, LEG, z], 0.013, wf('walnut'), 0.021);
  }
  soft(g, w - 0.03, 0.17, a - 0.05, m, 0, LEG, z0 + a / 2 - 0.005, { r: 0.03, puff: [0, 0, 0.004] });
  soft(g, b - 0.034, 0.168, d - 0.052, m, k * (x0 + b / 2), LEG + 0.001, -0.005, { r: 0.03, puff: [0, 0, 0.004] });
  const back = sub(g, 0, 0, z0), end = -x0 - ARM;
  backrest(back, w - ARM + 0.015 - (shape === 'corner' ? 0 : ARM - 0.015), m, shape === 'corner' ? -(ARM - 0.015) / 2 : 0);
  arm(g, ARM, a, m, k * (-x0 - ARM / 2), z0 + a / 2);
  if (k > 0) seats(back, x0 + b, end, a, m, 1); else seats(back, -end, -x0 - b, a, m, 1);
  const [c1, c2] = sofaAccents(col), z1 = z0 + 0.44;

  if (shape === 'corner') {
    // the side along the other wall: x runs from its front to the corner
    const side = sub(g, x0, 0, 0, Math.PI / 2);
    backrest(side, d - ARM + 0.015, m, (ARM - 0.015) / 2);
    arm(side, ARM, b, m, z0 + ARM / 2, b / 2);
    seats(side, z0 + ARM, -z0 - a, b, m, 20);
    seatCushion(g, b - BACK, a - BACK, m, x0 + (b + BACK) / 2, SEAT_Y, z0 + (a + BACK) / 2, 40);
    backCushion(back, b - BACK, m, x0 + (b + BACK) / 2, SEAT_Y + 0.155, 0.265, 41);
    const cw = a - BACK - 0.17;
    backCushion(side, cw, m, -z0 - a + cw / 2, SEAT_Y + 0.155, 0.265, 45);
    pillow(g, 0.48, 0.46, 0.17, fabric(c1), x0 + 0.53, SEAT_TOP, z0 + 0.53, -0.36, Math.PI / 4, 2, true);
    pillow(g, 0.5, 0.32, 0.14, fabric(c2, 'knit'), end - 0.3, SEAT_TOP, z1, -0.36, -0.2, 5);
    pillow(side, 0.44, 0.42, 0.16, fabric(c2), z0 + ARM + 0.27, SEAT_TOP, 0.44, -0.36, 0.22, 8, true);
    throwOver(g, 0.24, a * 0.42, LEG + 0.478, -x0 - ARM / 2, z0 + a / 2 + 0.1, fabric(c2, 'knit'), { r: 0.2, l: 0.1 }, 6);
    return;
  }
  arm(g, ARM, a, m, k * (x0 + ARM / 2), z0 + a / 2);
  // one long cushion, that widens in front of the arm
  const cw = b - ARM, len = d - BACK, zc = BACK / 2, armEnd = z0 + a - zc;
  soft(g, cw - 0.008, 0.16, len, m, k * (x0 + ARM + cw / 2), SEAT_Y, zc, {
    r: 0.045, puff: [0.002, 0.026, 0.014], wrinkle: m.name === 'leather' ? 0.007 : 0.005, scale: 6, seed: 40, step: 0.04,
    warp: (p) => { const t = Math.max(0, Math.min(1, (p.z - armEnd) / 0.05)); p.x -= k * ARM * t * Math.max(0, Math.min(1, 0.5 - (k * p.x) / cw)); },
  });
  bar(g, rounded(chaiseSeat(w, d).map((p, i) => {
    // the cord lies a little in from the edge
    const inX = i === 1 || i === 2 ? -1 : 1, inZ = i < 2 ? 1 : i < 4 ? -1 : 1;
    return { x: p.x + inX * 0.025, y: p.y + inZ * (i >= 4 ? 0.035 : 0.0225) };
  }), 0.03).map((p) => [k * p.x, SEAT_Y + 0.151, p.y]), 0.0035, m, { closed: true, seg: 110, round: 5 });
  backCushion(back, cw, m, k * (x0 + ARM + cw / 2), SEAT_Y + 0.155, 0.265, 41);
  pillow(g, 0.46, 0.44, 0.17, fabric(c1), k * (x0 + ARM + 0.27), SEAT_TOP, z1, -0.36, k * 0.22, 2, true);
  pillow(g, 0.5, 0.32, 0.14, fabric(c2, 'knit'), k * (end - 0.3), SEAT_TOP, z1, -0.36, -k * 0.2, 5);
  // a throw over the foot of the chaise
  throwOver(g, b * 0.55, 0.42, SEAT_TOP + 0.024, k * (x0 + b * 0.48), -z0 - 0.188, fabric(c2, 'knit'), { f: 0.22 }, 6);
};
