// Corner wardrobes (robeshape.ts): an L with a run along each wall, or one cabinet with its front across the corner.
// Laid out like the corner sets in the shops: the longer run goes on into the corner and has the clothes rail,
// the shorter one starts beside it with shelves.

import * as THREE from 'three';
import { fabric, board, brass, dyed, paint, skin, slab, steel, sub, wood, type Mat, type Parent } from './kit';
import { clothesRail, folded, handle, knob } from './decor';
import { PLAN, type Piece } from './piece';
import { robeDepth, robeDoors, robeOutline } from '../robeshape';
import type { Pt } from '../model';

export interface RobeLook { body: Mat; front: Mat; grip: Mat; /** A rail across the door, as well as around it. */ mid: boolean }
const T = 0.02, FOOT = 0.07;

function shape(pts: Pt[]): THREE.Shape {
  const s = new THREE.Shape();
  pts.forEach((p, i) => (i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y)));
  s.closePath();
  return s;
}

/** Doors along x from 0 to len, their outside at z = 0. `corner`: the end that is in the inner corner. */
function doors(g: Parent, len: number, H: number, k: RobeLook, corner: 0 | 1 | null) {
  const n = robeDoors(len), dw = len / n, y = FOOT + 0.002, h = H - FOOT - 0.005;
  for (let i = 0; i < n; i++) {
    const x = dw * (i + 0.5), fw = dw - 0.004, st = Math.min(0.075, fw * 0.17);
    board(g, fw, h, 0.012, k.front, x, y, -0.014, 'y', 0.0015);
    for (const s of [-1, 1]) board(g, st, h, 0.012, k.front, x + s * (fw / 2 - st / 2), y, -0.006, 'y', 0.003);
    for (const yy of [y, ...(k.mid ? [y + h * 0.4] : []), y + h - st]) board(g, fw - 2 * st + 0.004, st, 0.0118, k.front, x, yy, -0.006, 'x', 0.003);
    // the door in the corner opens away from it, the others in pairs
    const from = corner === 1 ? n - 1 - i : i, side = (from % 2 ? -1 : 1) * (corner === 1 ? -1 : 1), gx = x + side * (fw / 2 - st / 2);
    if (PLAN.on) knob(g, gx, y + h * 0.5, 0, k.grip, 0.013);
    else handle(g, 0.18, gx, y + h * 0.5, 0, 'y', k.grip);
  }
}

export function cornerRobe(g: Parent, w: number, d: number, height: number, angled: boolean, k: RobeLook) {
  const H = PLAN.on ? 1.72 : height, a = robeDepth(w, d), x0 = -w / 2, z0 = -d / 2, deep = a - T;
  const L = Math.hypot(w - a, d - a), out = robeOutline(angled, w, d);
  // the cabinet stops behind its doors
  const body = angled
    ? [out[0], out[1], { x: -x0, y: z0 + a - (T * L) / (w - a) }, { x: x0 + a - (T * L) / (d - a), y: -z0 }, out[4]]
    : [out[0], out[1], { x: -x0, y: z0 + deep }, { x: x0 + deep, y: z0 + deep }, { x: x0 + deep, y: -z0 }, out[5]];
  // plinth, a little back from the front
  const foot = paint('#cfc9bd', 0.6), m = Math.max(0.05, a - 0.08);
  board(g, w - 0.02, FOOT, m, foot, 0, 0, z0 + m / 2); board(g, m, FOOT, d - 0.02, foot, x0 + m / 2, 0, 0);
  if (angled) doors(sub(g, x0 + a, 0, -z0, Math.atan2(d - a, w - a)), L, H, k, null);
  else {
    doors(sub(g, x0 + a, 0, z0 + a), w - a, H, k, 0);
    doors(sub(g, x0 + a, 0, -z0, Math.PI / 2), d - a, H, k, 1);
  }
  if (!PLAN.on) { slab(g, shape(body), H - FOOT, k.body, FOOT, 0.002); return; }

  // seen from above, open at the top: backs, ends and floor, with the clothes in it
  slab(g, shape(body), 0.02, wood('light'), 0.24, 0);
  const up = H - FOOT;
  board(g, w, up, 0.012, k.body, 0, FOOT, z0 + 0.006, 'y'); board(g, 0.012, up, d, k.body, x0 + 0.006, FOOT, 0, 'y');
  board(g, T, up, deep, k.body, -x0 - T / 2, FOOT, z0 + deep / 2, 'y'); board(g, deep, up, T, k.body, x0 + deep / 2, FOOT, -z0 - T / 2, 'y');
  // each run in a frame of its own; s is the distance from the corner of the room
  const longLeft = d > w + 0.001, runs = {
    back: { g: sub(g, 0, 0, z0 + deep / 2), at: (s: number) => x0 + s, len: w },
    left: { g: sub(g, x0 + deep / 2, 0, 0, Math.PI / 2), at: (s: number) => -z0 - s, len: d },
  };
  const through = longLeft ? runs.left : runs.back, short = longLeft ? runs.back : runs.left;
  type Run = typeof through;
  const wide = Math.min(0.46, deep - 0.1);
  const rail = (r: Run, s0: number, s1: number) => {
    const [p, q] = [r.at(s0), r.at(s1)].sort((i, j) => i - j);
    if (q - p > 0.12) clothesRail(r.g, p, q, H - 0.1, 0, 1.1, Math.round(r.len * 10), wide);
  };
  const wall = (r: Run, s: number) => board(r.g, 0.018, up - 0.03, deep, k.body, r.at(s), FOOT, 0, 'y');
  const end = short.len - T, shelves = end - a > 0.75 ? a + DOOR_BAY : end;
  rail(through, 0.1, through.len - T);
  if (!angled) wall(short, a);
  const mid = (a + shelves) / 2, bay = shelves - a;
  board(short.g, bay, 0.018, deep - 0.02, k.body, short.at(mid), H - 0.42, 0);
  const two = bay > 0.3, fw = Math.min(0.24, (two ? bay / 2 : bay) - 0.02);
  if (fw > 0.08) for (const [i, u] of (two ? [-1, 1] : [0]).entries()) [['#e8e1d2', '#5c7288'], ['#b0563f', '#8a9a86']][i].forEach((c, j) =>
    folded(short.g, fw, deep * 0.38, 0.17 - j * 0.03, fabric(c, 'knit'), short.at(mid) + (u * bay) / 4, H - 0.4, (j ? 1 : -1) * deep * 0.22, 4));
  if (shelves < end) { wall(short, shelves); rail(short, shelves, end); }
}
/** Width of the shelves beside the corner when there is room for a rail after them. */
const DOOR_BAY = 0.5;

const make = (angled: boolean) => ({ g, w, d, h, f, floorHeight }: Piece) => cornerRobe(g, w, d, Math.min(h, floorHeight - 0.1), angled, {
  body: skin(() => (f.color ? dyed(f.color) : paint('#e6e2d9', 0.5))), front: skin(() => (f.color ? dyed(f.color) : paint('#f0ede6', 0.42))), grip: brass(), mid: true,
});
export const cornerWardrobe = make(false), angledWardrobe = make(true);
/** IKEA PAX: white frames and doors, with handles bought apart. */
export const paxCorner = (mid: boolean) => (g: Parent, { w, d, h }: { w: number; d: number; h: number }) =>
  cornerRobe(g, w, d, h, false, { body: paint('#f1f1ef', 0.5), front: paint('#f6f6f4', 0.4), grip: steel(), mid });
