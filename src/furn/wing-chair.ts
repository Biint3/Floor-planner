// IKEA OSKARSHAMN wing chair, after its product photos and size drawing: a tub of back and arms in one sweep that
// widens towards the top, a separate headrest with wings that stands on it and leans back, and beech legs.

import * as THREE from 'three';
import { add, bar, board, fabric, loftGeo, paint, soft, surfaceGeo, tint, wood, type Mat } from './kit';

type Size = { w: number; d: number; h: number };
type P3 = [number, number, number];

/** The cover as IKEA names it: Tibbleby beige/grey. */
export const OSKARSHAMN_GREY = '#858480';
const ARM = 0.64, LEG = 0.11;

/** An upholstered panel that stands on its edge and is bent round the sitter. */
interface Wrap {
  /** The outside in plan, from the front on the left (u = 0) round the back to the front on the right (1), at height y. */
  out: (u: number, y: number) => [x: number, z: number];
  thick: (u: number) => number;
  y0: (u: number) => number;
  y1: (u: number) => number;
  /** Roundness of its upper and lower edge, and how far its two front ends bulge. */
  top: number; bottom: number; end: number;
  /** Rounding of the corners at the front ends, seen from the side. */
  corner: [bottom: number, top: number];
  /** Pushes the inside in (m), as a seam does. */
  dent?: (u: number, y: number) => number;
}

/** Point of a panel: `v` goes up the outside (0 to 0.4), over the top, down the inside (0.5 to 0.9) and back below. */
function wrapPoint(p: Wrap, len: number, u: number, v: number): P3 {
  const s = Math.min(u, 1 - u) * len, T = p.thick(u);
  const arc = (r: number) => (s < r ? r - Math.sqrt(Math.max(0, r * r - (r - s) ** 2)) : 0);
  const y0 = p.y0(u) + arc(p.corner[0]), y1 = p.y1(u) - arc(p.corner[1]);
  const full = s < p.end ? Math.sqrt(1 - (1 - s / p.end) ** 2) : 1;
  const rt = Math.min(p.top, T / 2), rb = Math.min(p.bottom, T / 2);
  let off: number, y: number; // off: how far in from the outside
  const mix = THREE.MathUtils.lerp;
  if (v <= 0.4) { off = 0; y = mix(y0 + rb, y1 - rt, v / 0.4); }
  else if (v < 0.5) { const a = (v - 0.4) / 0.1 * Math.PI; off = T / 2 - (T / 2) * Math.cos(a); y = y1 - rt + rt * Math.sin(a) ** 0.8; }
  else if (v <= 0.9) { off = T; y = mix(y1 - rt, y0 + rb, (v - 0.5) / 0.4); }
  else { const a = (v - 0.9) / 0.1 * Math.PI; off = T / 2 + (T / 2) * Math.cos(a); y = y0 + rb - rb * Math.sin(a) ** 0.8; }
  if (v > 0.5 && v < 0.9 && p.dent) off -= p.dent(u, y);
  off = T / 2 + (off - T / 2) * full;
  const [x, z] = p.out(u, y), e = 0.004, [ax, az] = p.out(Math.max(0, u - e), y), [bx, bz] = p.out(Math.min(1, u + e), y);
  const l = Math.hypot(bx - ax, bz - az) || 1;
  // the way round is left, back, right, so the inside is on its right-hand side
  return [x - ((bz - az) / l) * off, y, z + ((bx - ax) / l) * off];
}

const lengthOf = (p: Wrap, y: number) => {
  let l = 0;
  for (let i = 0; i < 60; i++) { const a = p.out(i / 60, y), b = p.out((i + 1) / 60, y); l += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  return l;
};

function wrap(g: THREE.Group, p: Wrap, m: Mat, nu = 60) {
  const len = lengthOf(p, (p.y0(0.5) + p.y1(0.5)) / 2);
  // more steps at the ends and over the edges, where it curves
  const ends = [0, 0.04, 0.15, 0.32, 0.6, 1].map((k) => (k * p.end) / len);
  const rest = [1.5, 2.2, 3].map((k) => (k * p.end) / len);
  const half = [...ends, ...rest], n = nu - 2 * half.length + 1, a = half[half.length - 1];
  const us = [...half, ...Array.from({ length: n - 1 }, (_, i) => a + ((1 - 2 * a) * (i + 1)) / n), ...half.map((k) => 1 - k).reverse()];
  const side = [...Array(11).keys()].map((i) => (i / 10) * 0.4), over = [1, 2, 3, 4, 5, 6, 7].map((i) => 0.4 + i / 80);
  const vs = [...side, ...over, ...side.map((v) => v + 0.5), ...over.map((v) => v + 0.5), 1];
  const nv = vs.length - 1, geo = surfaceGeo(us.length - 1, nv, (u, v) => wrapPoint(p, len, us[Math.round((1 - u) * (us.length - 1))], vs[Math.round(v * nv)]));
  // the weave at its real size: metres along each row, from the middle of the back, and around the panel
  const uv = geo.getAttribute('uv'), pos = geo.getAttribute('position'), N = us.length, mid = N >> 1, q = new THREE.Vector3(), o = new THREE.Vector3();
  let round = 0;
  for (let j = 0; j <= nv; j++) {
    q.fromBufferAttribute(pos, j * N + mid);
    if (j) round += q.distanceTo(o.fromBufferAttribute(pos, (j - 1) * N + mid));
    uv.setXY(j * N + mid, 0, round);
    for (const s of [-1, 1]) for (let i = mid + s, along = 0; i >= 0 && i < N; i += s) {
      along += q.fromBufferAttribute(pos, j * N + i).distanceTo(o.fromBufferAttribute(pos, j * N + i - s));
      uv.setXY(j * N + i, s * along, round);
    }
  }
  add(g, geo, m);
  return (u: number, v: number) => wrapPoint(p, len, u, v);
}

/** Half a bend round the back: a straight side, a corner of rx by rz and half of the straight back, for u from 0 to 1. */
function bend(u: number, X: number, front: number, back: number, rx: number, rz: number): [number, number] {
  const t = Math.min(u, 1 - u) * 2, s = u < 0.5 ? -1 : 1;
  const side = Math.max(0.001, front - back - rz), corner = 0.79 * (rx + rz), rear = Math.max(0.001, X - rx), at = t * (side + corner + rear);
  if (at < side) return [s * X, front - at];
  if (at < side + corner) { const a = ((at - side) / corner) * Math.PI / 2; return [s * (X - rx + rx * Math.cos(a)), back + rz - rz * Math.sin(a)]; }
  return [s * (X - rx - (at - side - corner)), back];
}

export function oskarshamn(g: THREE.Group, { w, d, h }: Size) {
  const m = fabric(OSKARSHAMN_GREY), stitch = paint(tint(OSKARSHAMN_GREY, -0.3), 0.95), beech = wood('light');
  const { smoothstep, lerp } = THREE.MathUtils, F = 0.425, B = -0.43;
  /** How far round the back a place is: 0 on the arms, 1 behind the sitter. */
  const rear = (u: number) => smoothstep(1 - Math.abs(u - 0.5) * 2, 0.45, 0.8);
  const seam = (pts: P3[]) => bar(g, pts, 0.0016, stitch, { seg: pts.length, round: 4 });
  const along = (a: number, b: number, n: number, at: (t: number) => P3) => Array.from({ length: n + 1 }, (_, i) => at(lerp(a, b, i / n)));

  // back and arms; the outside stands wider and further back at the top than at the bottom
  const tub = wrap(g, {
    out: (u, y) => {
      const t = (y - LEG) / (ARM - LEG);
      return bend(u, 0.345 + 0.055 * t, F - 0.012 * t, -0.285 - 0.085 * t ** 0.85, 0.2, 0.2);
    },
    thick: (u) => 0.092 + 0.075 * rear(u), y0: () => LEG, y1: () => ARM + 0.004,
    top: 0.034, bottom: 0.012, end: 0.016, corner: [0.004, 0.085],
  }, m);
  // the seam that runs up the front of each arm and round along their outer edge
  const f = 0.0055, up = 0.413;
  seam([...along(0.02, up, 14, (v) => tub(f, v)), ...along(0.02, 0.98, 60, (u) => tub(u, up)), ...along(up, 0.02, 14, (v) => tub(1 - f, v))]);

  // the headrest: nearly flat behind the head, its wings turned forward
  const y0 = ARM - 0.006, H = h - y0;
  const head = wrap(g, {
    out: (u, y) => {
      const t = (y - y0) / H, X = lerp(0.358, w / 2, t ** 0.8), back = lerp(-0.368, B, t);
      // the wings open outwards: narrower where they meet the back
      const [x, z] = bend(u, X, back + lerp(0.2, 0.235, t), back, 0.17, 0.15), open = smoothstep(z - back, 0, 0.22);
      return [x * lerp(0.95, 1, open), z];
    },
    thick: (u) => 0.078 + 0.024 * rear(u),
    y0: () => y0, y1: (u) => h - 0.004 * rear(u),
    top: 0.036, bottom: 0.03, end: 0.026, corner: [0.075, 0.085],
    dent: (u, y) => {
      const k = Math.abs(u - 0.5), t = (y - y0) / H;
      return 0.016 * Math.sin(Math.PI * t) * rear(u) - (0.024 * (1 - smoothstep(k, 0.13, 0.24)) + 0.002) * Math.exp(-(((t - 0.52) / 0.075) ** 2));
    },
  }, m, 64);
  seam(along(0.03, 0.97, 50, (u) => head(u, 0.695)));
  // and the one round the edge of its back
  const lo = 0.02, hi = 0.395, a = 0.02;
  seam([...along(a, 1 - a, 40, (u) => head(u, hi)), ...along(hi, lo, 10, (v) => head(1 - a, v)).slice(1), ...along(1 - a, a, 40, (u) => head(u, lo)).slice(1), ...along(lo, hi, 10, (v) => head(a, v)).slice(1)]);

  // the seat between the arms, crowned and rounded over at the front, on a narrow rail
  const flare = (k: number) => (p: THREE.Vector3) => { p.x *= 1 + k * p.y; };
  soft(g, 0.548, 0.285, 0.65, m, 0, 0.157, F - 0.012 - 0.325, { r: 0.062, puff: [0, 0.012, 0.016], wrinkle: 0.003, scale: 5, seed: 4, step: 0.045, warp: flare(0.26) });
  soft(g, 0.525, 0.046, 0.6, m, 0, LEG + 0.003, F - 0.01 - 0.3, { r: 0.012, puff: [0, 0, 0.002], warp: flare(0.1) });
  board(g, 0.5, 0.01, 0.5, paint('#2a2a2b', 0.95), 0, LEG - 0.004, 0.12);

  // the front legs stand straight, the rear ones reach out behind it
  const leg = (from: P3, to: P3, r0: number, r1: number) => {
    const at = (y: number) => { const t = (y - to[1]) / (from[1] - to[1]), r = lerp(r1, r0, t); return { y, w: r * 2, d: r * 2, x: lerp(to[0], from[0], t), z: lerp(to[2], from[2], t) }; };
    add(g, loftGeo([at(0.004), at(0.007), at(from[1] / 2), at(from[1])], { seg: 24 }), beech);
    add(g, loftGeo([{ ...at(0.004), y: 0 }, at(0.004)].map((k) => ({ ...k, w: r1 * 1.8, d: r1 * 1.8 })), { seg: 20 }), paint('#3a3a3a', 0.8));
  };
  for (const s of [-1, 1]) {
    leg([s * 0.29, 0.125, 0.365], [s * 0.292, 0, 0.367], 0.0225, 0.0185);
    leg([s * 0.235, 0.21, -0.2], [s * 0.31, 0, -0.39], 0.027, 0.0195);
  }
  g.scale.set(w / 0.82, 1, d / 0.86);
}
