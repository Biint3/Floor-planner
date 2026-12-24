// Soft furnishings whose shape comes from a cloth simulation (scripts/make-cloth.py): cushions, pillows, duvets.

import * as THREE from 'three';
import { CLOTH, type ClothName } from './cloth-data';
import { merge, noise, shellGeo, surfaceGeo } from './kit';

type P3 = [number, number, number];
/** One simulated piece: its grid of points per sheet and how far it reaches along each axis. */
interface Cloth { nx: number; ny: number; pos: Float32Array; half: P3; size: [number, number] }
const read = new Map<ClothName, Cloth>();

export function cloth(name: ClothName): Cloth {
  let c = read.get(name);
  if (c) return c;
  const { n: [nx, ny, sheets], size, k, d } = CLOTH[name], raw = atob(d), len = (nx + 1) * (ny + 1) * sheets * 3, pos = new Float32Array(len), half: P3 = [0, 0, 0];
  for (let i = 0; i < len; i++) {
    const v = raw.charCodeAt(i * 2) | (raw.charCodeAt(i * 2 + 1) << 8);
    pos[i] = (v > 32767 ? v - 65536 : v) * k;
    half[i % 3] = Math.max(half[i % 3], Math.abs(pos[i]));
  }
  read.set(name, c = { nx, ny, pos, half, size: [size[0], size[1]] });
  return c;
}
/** A grid point; `sheet` 0 is the front or upper one. */
const at = (c: Cloth, i: number, j: number, sheet: number): P3 => {
  const q = (sheet * (c.ny + 1) * (c.nx + 1) + j * (c.nx + 1) + i) * 3;
  return [c.pos[q], c.pos[q + 1], c.pos[q + 2]];
};

const PILLOWS: ClothName[] = ['pillow', 'pillowB'], SQUARES: ClothName[] = ['cushion', 'cushionB'];
/** The simulated cover that suits a cushion of w × h. */
const coverFor = (w: number, h: number, seed: number): ClothName => (w >= 0.64 ? PILLOWS : w / h > 1.35 ? ['lumbar' as const] : SQUARES)[seed % (w < 0.64 && w / h > 1.35 ? 1 : 2)];

/** A filled cushion standing in the x/y plane, `t` thick, and the points of its seam. `slump` lets the filling sink, `trim` pulls the hollow edges straight (1 = a true rectangle). */
export function cushionGeo(w: number, h: number, t: number, seed = 1, slump = 0, trim = 0.45, name: ClothName = coverFor(w, h, seed)): { geo: THREE.BufferGeometry; seam: P3[] } {
  // every other one is turned upside down, so that two next to each other differ
  const c = cloth(name), s = seed & 2 ? -1 : 1, kx = (s * w) / 2 / c.half[0], ky = (s * h) / 2 / c.half[1], kz = t / 2 / c.half[2];
  const p = (i: number, j: number, sheet: number): P3 => {
    const [x, y, z] = at(c, i, j, sheet), fx = (i / c.nx - 0.5) * s * w, fy = (j / c.ny - 0.5) * s * h, v = (y * ky) / (h / 2);
    return [x * kx + (fx - x * kx) * trim, y * ky + (fy - y * ky) * trim, z * kz * (1 - slump * v)];
  };
  // the back is seldom seen: half as many points each way (the grids are even, and a cord or crease hides the join)
  const side = (sheet: number) => surfaceGeo(c.nx >> sheet, c.ny >> sheet, (u, v) => p(Math.round((sheet ? 1 - u : u) * c.nx), Math.round(v * c.ny), sheet), [w, h]);
  const seam: P3[] = [];
  for (let i = 0; i < c.nx; i += 2) seam.push(p(i, 0, 0));
  for (let j = 0; j < c.ny; j += 2) seam.push(p(c.nx, j, 0));
  for (let i = c.nx; i > 0; i -= 2) seam.push(p(i, c.ny, 0));
  for (let j = c.ny; j > 0; j -= 2) seam.push(p(0, j, 0));
  return { geo: merge([side(0), side(1)]), seam };
}

/** A duvet on a mattress w × d whose top is at y = 0, its foot at +z; and strips of cloth lying on it. */
export function duvet(w: number, d: number, double: boolean) {
  const c = cloth(double ? 'bedDouble' : 'bedSingle'), kx = w / (double ? 1.55 : 0.85), kz = d / 2;
  const p = (i: number, j: number, sheet: number): P3 => { const [x, y, z] = at(c, i, j, sheet); return [x * kx, y, z * kz]; };
  const top = surfaceGeo(c.nx, c.ny, (u, v) => p(Math.round(u * c.nx), Math.round(v * c.ny), 0), c.size);
  const under = surfaceGeo(c.nx, c.ny, (u, v) => p(Math.round((1 - u) * c.nx), Math.round(v * c.ny), 1), c.size);
  // nobody sees the part that lies on the mattress
  const ix = under.index!, q = under.getAttribute('position'), seen: number[] = [];
  const hidden = (i: number) => q.getY(i) > -0.07 && q.getZ(i) > p(c.nx >> 1, c.ny, 0)[2] + 0.1;
  for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!t.every(hidden)) seen.push(...t); }
  under.setIndex(seen);

  const n = top.getAttribute('normal');
  /** A point `off` above the upper side, at a fraction of the way across and from foot to head. */
  const above = (u: number, v: number, off: number): P3 => {
    const x = u * c.nx, y = v * c.ny, i = Math.min(c.nx - 1, Math.floor(x)), j = Math.min(c.ny - 1, Math.floor(y)), fx = x - i, fy = y - j, o: P3 = [0, 0, 0];
    for (const [a, b, k] of [[i, j, (1 - fx) * (1 - fy)], [i + 1, j, fx * (1 - fy)], [i, j + 1, (1 - fx) * fy], [i + 1, j + 1, fx * fy]]) {
      const s = p(a, b, 0), m = b * (c.nx + 1) + a;
      o[0] += k * (s[0] + n.getX(m) * off); o[1] += k * (s[1] + n.getY(m) * off); o[2] += k * (s[2] + n.getZ(m) * off);
    }
    return o;
  };
  /** Cloth of thickness t lying on the duvet between the fractions u0..u1 across and v0..v1 from foot to head. */
  const strip = (u0: number, u1: number, v0: number, v1: number, t: number, wrinkle: number, seed: number) => {
    const W = (u1 - u0) * c.size[0], D = (v1 - v0) * c.size[1];
    return shellGeo(Math.round(W / 0.035), Math.round(D / 0.035), t, (a, b) => {
      const wave = noise(a * W * 5 + seed, b * D * 9) + 0.6 * noise(a * W * 13, b * D * 17 + seed);
      const v = v0 + b * (v1 - v0) + 0.012 * noise(a * W * 3 + seed, b * 2);
      return above(u0 + a * (u1 - u0), Math.min(1, v), t / 2 + 0.004 + wrinkle * (1 + wave));
    }, [W, D]);
  };
  return { geo: merge([top, under]), strip };
}
