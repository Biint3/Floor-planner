// How light spreads through the rooms: daylight through the windows and the light of the lamps, thrown on from
// floor to ceiling to wall, each time taking on some of their colour. The home is turned into small cubes (voxels),
// from a grid of points in the air rays go out to see what is around, and the light arriving at each point is stored
// as spherical harmonics, in the layout three.js's light probe grids are read in. Runs in a worker (roomlight-worker.ts).

export type V3 = [number, number, number];
/** Points on the surface of something, in its own frame, and where it stands. */
export interface Cloud { pts: Float32Array; m: ArrayLike<number>; rgb: V3; /** A lamp: rays pass it by, as its light is counted by `Lamp`. */ lamp?: boolean }
export interface Lamp { at: V3; /** Brightness: light arriving at 1 m. */ rgb: V3; /** Its size; nothing this near blocks it. */ r: number }
export interface TraceJob {
  id: number;
  min: V3; max: V3; res: V3;
  clouds: Cloud[]; lamps: Lamp[];
  /** Towards the sun, and its light on a surface facing it. */
  sun: { dir: V3; rgb: V3 };
  /** What rays that leave the home see: straight up, at the horizon and below it. */
  sky: { up: V3; horizon: V3; ground: V3 };
  /** Outlines of the rooms (x, z), when the walls close them in: points outside have no say in the light inside. */
  rooms: [number, number][][] | null;
  /** Sloped ceilings, as planes y = c + a · x + b · z: what is above one is not in the rooms. */
  slopes?: { a: number; b: number; c: number }[];
  /** Brings the rooms to the brightness of a good photograph (0: leave as it is). */
  adapt: number;
  /** Light on a white wall to bring them to; less in the evening. */
  target?: number;
  rays?: number; bounces?: number;
}

export const VOXEL = 0.05;
/** Light arriving on a white wall in a well exposed picture. */
const TARGET = 3;
const HALF = [1, 1, 1];

/** Rays over the sphere, evenly spread, in order from top to bottom. */
function directions(n: number): Float32Array {
  const d = new Float32Array(n * 3), g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * g; d[i * 3] = Math.cos(a) * r; d[i * 3 + 1] = y; d[i * 3 + 2] = Math.sin(a) * r; }
  return d;
}

const inside = (poly: [number, number][], x: number, z: number) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
const edge = (poly: [number, number][], x: number, z: number) => {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], dx = poly[i][0] - ax, dz = poly[i][1] - az, l = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};

/** The nine spherical harmonics in direction (x, y, z), as three.js orders them. */
function basis(x: number, y: number, z: number, o: Float32Array | number[]) {
  o[0] = 0.282095; o[1] = 0.488603 * y; o[2] = 0.488603 * z; o[3] = 0.488603 * x;
  o[4] = 1.092548 * x * y; o[5] = 1.092548 * y * z; o[6] = 0.315392 * (3 * z * z - 1); o[7] = 1.092548 * x * z; o[8] = 0.546274 * (x * x - y * y);
}
/** How much each of them adds to the light on a surface facing (x, y, z). */
export function facing(x: number, y: number, z: number, o: Float32Array | number[]) {
  o[0] = 0.886227; o[1] = 1.023328 * y; o[2] = 1.023328 * z; o[3] = 1.023328 * x;
  o[4] = 0.858086 * x * y; o[5] = 0.858086 * y * z; o[6] = 0.743125 * z * z - 0.247708; o[7] = 0.858086 * x * z; o[8] = 0.429043 * (x * x - y * y);
}

export class Tracer {
  private n: V3; private o: V3;
  /** Per voxel: 0 for air, else 1 + its place in `rgb`; lamps are -1. */
  private solid: Int32Array;
  private rgb: number[] = [];
  readonly sh: Float32Array;
  private count: number;
  private ok: Uint8Array;
  private pos: Float32Array;
  /** How far to step away from the walls before reading the light, over the floor (x, z): two numbers per cell. */
  readonly away: Float32Array;
  readonly across: [number, number];

  constructor(private job: TraceJob) {
    const { min, max, res } = job, pad = 2;
    this.o = [min[0] - pad * VOXEL, min[1] - 0.15 - pad * VOXEL, min[2] - pad * VOXEL];
    this.n = [0, 1, 2].map((k) => Math.ceil((max[k] + (k === 1 ? 0.15 : 0) - this.o[k]) / VOXEL) + pad) as V3;
    this.solid = new Int32Array(this.n[0] * this.n[1] * this.n[2]);
    for (const c of job.clouds) this.fill(c);
    this.count = res[0] * res[1] * res[2];
    this.sh = new Float32Array(this.count * 27);
    this.pos = new Float32Array(this.count * 3);
    this.ok = new Uint8Array(this.count);
    for (let k = 0, i = 0; k < res[2]; k++) for (let j = 0; j < res[1]; j++) for (let l = 0; l < res[0]; l++, i++) {
      const p = [l, j, k].map((v, a) => min[a] + ((v + 0.5) * (max[a] - min[a])) / res[a]);
      this.pos.set(p, i * 3);
      const free = !this.solid[this.cell(p[0], p[1], p[2])];
      const home = !job.rooms || job.rooms.some((r) => inside(r, p[0], p[2])) || job.rooms.every((r) => edge(r, p[0], p[2]) > 0.45);
      this.ok[i] = free && home && p[1] < this.ceiling(p[0], p[2]) - 0.06 ? 1 : 0;
    }
    this.across = [Math.max(1, Math.ceil((max[0] - min[0]) / VOXEL)), Math.max(1, Math.ceil((max[2] - min[2]) / VOXEL))];
    this.away = this.keepOff();
  }

  private ceiling(x: number, z: number) { return Math.min(Infinity, ...(this.job.slopes ?? []).map((s) => s.c + s.a * x + s.b * z)); }

  /** Solid nearly all the way from the skirting board to 1.9 m: a wall or a cupboard, not things that hang above each other. */
  private unbroken(x: number, z: number): boolean {
    let full = 0, n = 0;
    for (let y = 0.35; y <= Math.min(1.9, this.ceiling(x, z) - this.job.min[1] - 0.45); y += VOXEL, n++) { const c = this.cell(x, this.job.min[1] + y, z); if (c >= 0 && this.solid[c] > 0) full++; }
    return full > n * 0.8;
  }

  /** Light is read between points, and those on the far side of a wall must have no say. So next to a wall it is read a
   *  whole step away from it. Walls are what is solid above the doors, or nearly all the way up. */
  private keepOff(): Float32Array {
    const { min, max, res, rooms } = this.job, [w, d] = this.across, out = new Float32Array(w * d * 2);
    if (!rooms) return out;
    const sx = (max[0] - min[0]) / w, sz = (max[2] - min[2]) / d, H = max[1] - min[1], usual = [Math.min(2.25, H - 0.3), H - 0.12, 1.9, 1.2, 0.35];
    // under a slope it is the height there that counts, below the rafters
    const levels = (x: number, z: number) => { const h = this.ceiling(x, z) - min[1]; return (h < H ? [Math.min(2.25, h - 0.3), h - 0.34, Math.min(1.9, h - 0.45), Math.min(1.2, h * 0.5), 0.35] : usual).map((y) => min[1] + y); };
    const far = Math.max((max[0] - min[0]) / res[0], (max[2] - min[2]) / res[2]), n = Math.ceil(far / VOXEL) + 1;
    const wall = new Uint8Array(w * d), room = new Uint8Array(w * d);
    for (let k = 0, i = 0; k < d; k++) for (let l = 0; l < w; l++, i++) {
      const x = min[0] + (l + 0.5) * sx, z = min[2] + (k + 0.5) * sz, full = levels(x, z).map((y) => { const c = this.cell(x, y, z); return c >= 0 && this.solid[c] > 0; });
      // a wall with a window in it has gaps too, but stands between the rooms, not in one
      const within = rooms.some((p) => inside(p, x, z));
      wall[i] = (full[0] && full[1]) || (full.filter(Boolean).length > 2 && (!within || this.unbroken(x, z))) ? 1 : 0;
      room[i] = !wall[i] && within ? 1 : 0;
    }
    const near: [number, number, number][] = [];
    for (let k = -n; k <= n; k++) for (let l = -n; l <= n; l++) { const q = Math.hypot(l * sx, k * sz); if (q && q < far) near.push([l, k, q]); }
    near.sort((a, b) => a[2] - b[2]);
    const solid = (l: number, k: number) => l < 0 || k < 0 || l >= w || k >= d || !!wall[l + w * k];
    for (let k = 0, i = 0; k < d; k++) for (let l = 0; l < w; l++, i++) {
      if (!room[i]) continue;
      let x = l, z = k;
      for (let round = 0; round < 3; round++) {
        // away from the walls on every side of here: the closest one counts most
        const cl = Math.round(x), ck = Math.round(z);
        const hit = near.find(([a, b]) => solid(cl + a, ck + b));
        if (!hit) break;
        const step = Math.min(far - hit[2], far * 0.6), nx = x - ((hit[0] * sx) / hit[2]) * (step / sx), nz = z - ((hit[1] * sz) / hit[2]) * (step / sz);
        if (solid(Math.round(nx), Math.round(nz))) break;
        x = nx; z = nz;
      }
      out[i * 2] = (x - l) * sx; out[i * 2 + 1] = (z - k) * sz;
    }
    // the face of a wall belongs to the room in front of it
    for (let round = 0; round < 2; round++) {
      const was = room.slice();
      for (let k = 0, i = 0; k < d; k++) for (let l = 0; l < w; l++, i++) {
        if (was[i]) continue;
        for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) {
          const q = l + a + w * (k + b);
          if (l + a < 0 || k + b < 0 || l + a >= w || k + b >= d || !was[q]) continue;
          out[i * 2] = out[q * 2]; out[i * 2 + 1] = out[q * 2 + 1]; room[i] = 1; break;
        }
      }
    }
    return out;
  }

  private cell(x: number, y: number, z: number): number {
    const i = Math.floor((x - this.o[0]) / VOXEL), j = Math.floor((y - this.o[1]) / VOXEL), k = Math.floor((z - this.o[2]) / VOXEL);
    return i < 0 || j < 0 || k < 0 || i >= this.n[0] || j >= this.n[1] || k >= this.n[2] ? -1 : i + this.n[0] * (j + this.n[1] * k);
  }

  private fill({ pts, m, rgb, lamp }: Cloud) {
    let id = -1;
    if (!lamp) { id = this.rgb.length / 3 + 1; this.rgb.push(...rgb); }
    for (let i = 0; i < pts.length; i += 3) {
      const x = pts[i], y = pts[i + 1], z = pts[i + 2];
      const c = this.cell(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
      if (c >= 0 && this.solid[c] <= 0) this.solid[c] = id;
    }
  }

  /** Where the last ray went in: the voxel and the side (0..5: -x +x -y +y -z +z), or -1 when it left the home. */
  private hit = -1; private side = 0;
  /** Follows a ray through the voxels; true when something is in the way before `far`. */
  private march(x: number, y: number, z: number, dx: number, dy: number, dz: number, far = 1e9): boolean {
    const [nx, ny, nz] = this.n, s = this.solid;
    const gx = (x - this.o[0]) / VOXEL, gy = (y - this.o[1]) / VOXEL, gz = (z - this.o[2]) / VOXEL;
    let i = Math.floor(gx), j = Math.floor(gy), k = Math.floor(gz);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const ax = Math.abs(1 / (dx || 1e-9)), ay = Math.abs(1 / (dy || 1e-9)), az = Math.abs(1 / (dz || 1e-9));
    let tx = (dx > 0 ? i + 1 - gx : gx - i) * ax, ty = (dy > 0 ? j + 1 - gy : gy - j) * ay, tz = (dz > 0 ? k + 1 - gz : gz - k) * az;
    const end = far / VOXEL;
    for (let t = 0, side = 0; ;) {
      if (tx < ty && tx < tz) { t = tx; tx += ax; i += sx; side = sx > 0 ? 0 : 1; if (i < 0 || i >= nx) break; } else if (ty < tz) { t = ty; ty += ay; j += sy; side = sy > 0 ? 2 : 3; if (j < 0 || j >= ny) break; } else { t = tz; tz += az; k += sz; side = sz > 0 ? 4 : 5; if (k < 0 || k >= nz) break; }
      if (t > end) return false;
      const c = i + nx * (j + ny * k);
      if (s[c] > 0) { this.hit = c; this.side = side; return true; }
    }
    this.hit = -1;
    return false;
  }

  /** Light arriving on a surface at p facing n, from the points around it. */
  private at(px: number, py: number, pz: number, nx: number, ny: number, nz: number, out: Float32Array | number[], sh = this.sh) {
    const { min, max, res } = this.job, w = this.w9;
    facing(nx, ny, nz, w);
    const f = [0, 0, 0], b = [0, 0, 0], n = [nx, ny, nz], p = [px, py, pz];
    for (let a = 0; a < 3; a++) p[a] += (n[a] * (max[a] - min[a]) * 0.5) / res[a];
    const [w2, d2] = this.across, l2 = Math.floor(((p[0] - min[0]) / (max[0] - min[0])) * w2), k2 = Math.floor(((p[2] - min[2]) / (max[2] - min[2])) * d2);
    if (l2 >= 0 && k2 >= 0 && l2 < w2 && k2 < d2) { p[0] += this.away[(l2 + w2 * k2) * 2]; p[2] += this.away[(l2 + w2 * k2) * 2 + 1]; }
    for (let a = 0; a < 3; a++) {
      const h = (max[a] - min[a]) / res[a], g = Math.max(0, Math.min(res[a] - 1, (p[a] - min[a]) / h - 0.5));
      b[a] = Math.min(res[a] - 1, Math.floor(g)); f[a] = g - b[a];
    }
    out[0] = out[1] = out[2] = 0;
    for (let q = 0; q < 8; q++) {
      const i = q & 1, j = (q >> 1) & 1, k = q >> 2, wt = (i ? f[0] : 1 - f[0]) * (j ? f[1] : 1 - f[1]) * (k ? f[2] : 1 - f[2]);
      if (wt < 1e-5) continue;
      const at = (Math.min(res[0] - 1, b[0] + i) + res[0] * (Math.min(res[1] - 1, b[1] + j) + res[1] * Math.min(res[2] - 1, b[2] + k))) * 27;
      for (let l = 0; l < 9; l++) for (let c = 0; c < 3; c++) out[c] += wt * w[l] * sh[at + l * 3 + c];
    }
    for (let c = 0; c < 3; c++) if (out[c] < 0) out[c] = 0;
  }
  private w9 = new Float32Array(9);

  /** Works the light out; `show` gets the packed grid as soon as there is something to see, and again when it is finished. */
  run(show: (data: Float32Array, done: boolean) => void) {
    const N = this.job.rays ?? 160;
    if (N > 60) show(this.trace(36), false);
    show(this.trace(N), true);
  }
  private trace(N: number): Float32Array {
    const { job, count, pos, ok, sh } = this, bounces = job.bounces ?? 4, dirs = directions(N);
    const [nx, ny] = this.n, places = new Map<number, number>(), faces: number[] = [], hits = new Int32Array(count * N).fill(-1);
    // every point looks around, all in the same directions: that leaves no blotches from one to the next
    for (let i = 0; i < count; i++) {
      if (!ok[i]) continue;
      for (let r = 0; r < N; r++) {
        const x = dirs[r * 3], y = dirs[r * 3 + 1], z = dirs[r * 3 + 2];
        if (!this.march(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], x, y, z)) continue;
        // light changes little over 10 cm: neighbouring voxels share what they get
        const h = this.hit, i2 = h % nx, j2 = Math.floor(h / nx) % ny, k2 = Math.floor(h / nx / ny);
        const key = ((i2 >> 1) + nx * ((j2 >> 1) + ny * (k2 >> 1))) * 6 + this.side;
        let f = places.get(key);
        if (f === undefined) { f = faces.length; faces.push(h * 6 + this.side); places.set(key, f); }
        hits[i * N + r] = f;
      }
    }
    // the light straight from the sun and the lamps on each side that was seen
    const F = faces.length, mid = new Float32Array(F * 3), direct = new Float32Array(F * 3), glow = new Float32Array(F * 3), alb = new Float32Array(F * 3);
    const nor = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]], sun = job.sun;
    const lit = sun.rgb[0] + sun.rgb[1] + sun.rgb[2] > 0 && sun.dir[1] > 0;
    for (let f = 0; f < F; f++) {
      const v = Math.floor(faces[f] / 6), n = nor[faces[f] % 6], i = v % nx, j = Math.floor(v / nx) % ny, k = Math.floor(v / nx / ny);
      const p = [i, j, k].map((q, a) => this.o[a] + (q + 0.5 + n[a] * 0.52) * VOXEL);
      mid.set(p, f * 3);
      const c = (this.solid[v] - 1) * 3; for (let a = 0; a < 3; a++) alb[f * 3 + a] = this.rgb[c + a] / Math.PI;
      const cos = n[0] * sun.dir[0] + n[1] * sun.dir[1] + n[2] * sun.dir[2];
      if (lit && cos > 0 && !this.march(p[0], p[1], p[2], sun.dir[0], sun.dir[1], sun.dir[2])) for (let a = 0; a < 3; a++) direct[f * 3 + a] += sun.rgb[a] * cos;
      for (const l of job.lamps) {
        const d = [l.at[0] - p[0], l.at[1] - p[1], l.at[2] - p[2]], q = Math.hypot(d[0], d[1], d[2]), e = (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / q;
        if (e <= 0 || (l.rgb[0] * e) / (q * q) < 0.02 || this.march(p[0], p[1], p[2], d[0] / q, d[1] / q, d[2] / q, q - l.r)) continue;
        for (let a = 0; a < 3; a++) direct[f * 3 + a] += (l.rgb[a] * e) / Math.max(0.12, q * q);
      }
    }
    // the lamps as seen from the points themselves
    const own = new Float32Array(count * 27), b9 = new Float32Array(9);
    for (let i = 0; i < count; i++) if (ok[i]) for (const l of job.lamps) {
      const d = [l.at[0] - pos[i * 3], l.at[1] - pos[i * 3 + 1], l.at[2] - pos[i * 3 + 2]], q = Math.hypot(d[0], d[1], d[2]);
      if (q < 0.02 || l.rgb[0] / (q * q) < 0.02 || this.march(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], d[0] / q, d[1] / q, d[2] / q, q - l.r)) continue;
      basis(d[0] / q, d[1] / q, d[2] / q, b9);
      for (let m = 0; m < 9; m++) for (let a = 0; a < 3; a++) own[i * 27 + m * 3 + a] += (b9[m] * WINDOW[m] * l.rgb[a]) / Math.max(0.12, q * q);
    }
    const ray9 = new Float32Array(N * 9);
    for (let r = 0; r < N; r++) { basis(dirs[r * 3], dirs[r * 3 + 1], dirs[r * 3 + 2], b9); for (let m = 0; m < 9; m++) ray9[r * 9 + m] = b9[m] * WINDOW[m]; }
    const E = [0, 0, 0], sky = [0, 0, 0], next = new Float32Array(count * 27), k4 = (4 * Math.PI) / N;
    for (let b = 0; b <= bounces; b++) {
      for (let f = 0; f < F; f++) {
        const n = nor[faces[f] % 6];
        if (b) this.at(mid[f * 3], mid[f * 3 + 1], mid[f * 3 + 2], n[0], n[1], n[2], E);
        for (let a = 0; a < 3; a++) glow[f * 3 + a] = alb[f * 3 + a] * (direct[f * 3 + a] + E[a]);
      }
      next.set(own);
      for (let i = 0; i < count; i++) {
        if (!ok[i]) continue;
          for (let r = 0; r < N; r++) {
          const y = dirs[r * 3 + 1], f = hits[i * N + r], at = r * 9;
          if (f < 0) { const u = job.sky, t = y > 0 ? Math.sqrt(y) : Math.min(1, -y * 6), to = y > 0 ? u.up : u.ground; for (let a = 0; a < 3; a++) sky[a] = u.horizon[a] + (to[a] - u.horizon[a]) * t; }
          for (let a = 0; a < 3; a++) { const L = (f < 0 ? sky[a] : glow[f * 3 + a]) * k4; for (let m = 0; m < 9; m++) next[i * 27 + m * 3 + a] += L * ray9[at + m]; }
        }
      }
      sh.set(next);
      this.spread();
    }
    return this.pack();
  }

  /** Points inside a wall or a cupboard, or outside, take the light of the free ones next to them. */
  private spread() {
    const { res } = this.job, [rx, ry, rz] = res, has = this.ok.slice(), { sh } = this;
    for (let round = 0; round < 6; round++) {
      const now = has.slice(); let left = 0;
      for (let k = 0, i = 0; k < rz; k++) for (let j = 0; j < ry; j++) for (let l = 0; l < rx; l++, i++) {
        if (has[i]) continue;
        let w = 0; const s = new Float32Array(27);
        for (let dk = -1; dk <= 1; dk++) for (let dj = -1; dj <= 1; dj++) for (let dl = -1; dl <= 1; dl++) {
          const a = l + dl, b = j + dj, c = k + dk;
          if (a < 0 || b < 0 || c < 0 || a >= rx || b >= ry || c >= rz) continue;
          const q = a + rx * (b + ry * c);
          if (!has[q]) continue;
          const g = 1 / (dk * dk + dj * dj + dl * dl); w += g;
          for (let m = 0; m < 27; m++) s[m] += sh[q * 27 + m] * g;
        }
        if (!w) { left++; continue; }
        for (let m = 0; m < 27; m++) sh[i * 27 + m] = s[m] / w;
        now[i] = 1;
      }
      has.set(now);
      if (!left) break;
    }
  }

  /** The points as the seven stacked blocks three.js reads, brightened as a camera (and the eye) would. */
  private pack(): Float32Array {
    const { res, adapt, target = TARGET } = this.job, [rx, ry, rz] = res, { sh, ok, count } = this;
    const lum = (i: number) => (0.2126 * sh[i * 27] + 0.7152 * sh[i * 27 + 1] + 0.0722 * sh[i * 27 + 2]) * 0.886227;
    // how bright it is around each point: per column of points, then smoothed over a metre or so
    let area = new Float32Array(rx * rz), wt = new Float32Array(rx * rz);
    let tone = [0, 0, 0], all = 0;
    for (let i = 0; i < count; i++) if (ok[i]) { const c = (i % rx) + rx * Math.floor(i / (rx * ry)); area[c] += Math.log(Math.max(1e-4, lum(i))); wt[c]++; const g = 1 / Math.max(1e-4, lum(i)); for (let a = 0; a < 3; a++) tone[a] += sh[i * 27 + a] * g; all++; }
    for (let pass = 0; pass < 3; pass++) {
      const a2 = new Float32Array(rx * rz), w2 = new Float32Array(rx * rz);
      for (let k = 0; k < rz; k++) for (let l = 0; l < rx; l++) for (let dk = -1; dk <= 1; dk++) for (let dl = -1; dl <= 1; dl++) {
        const a = l + dl, c = k + dk; if (a < 0 || c < 0 || a >= rx || c >= rz) continue;
        a2[l + rx * k] += area[a + rx * c]; w2[l + rx * k] += wt[a + rx * c];
      }
      area = a2; wt = w2;
    }
    // white balance: most of the colour the light has on the whole is taken out, and a little warmth left in
    const mean = (tone[0] + tone[1] + tone[2]) / 3 || 1, WARM = [1.015, 1, 0.97];
    tone = all && adapt ? tone.map((t, a) => Math.max(0.6, Math.min(1.7, (mean / Math.max(1e-6, t)) ** 0.75)) * WARM[a]) : HALF;
    const out = new Float32Array(rx * ry * 7 * (rz + 2) * 4), q = new Float32Array(28);
    for (let k = 0, i = 0; k < rz; k++) for (let j = 0; j < ry; j++) for (let l = 0; l < rx; l++, i++) {
      const c = l + rx * k, bright = wt[c] ? Math.exp(area[c] / wt[c]) : target, gain = adapt ? Math.max(0.35, Math.min(9, (target / bright) ** adapt)) : 1;
      for (let m = 0; m < 27; m++) q[m] = sh[i * 27 + m] * gain * tone[m % 3];
      for (let t = 0; t < 7; t++) for (const z of k === 0 ? (rz === 1 ? [0, 1, 2] : [0, 1]) : k === rz - 1 ? [k + 1, k + 2] : [k + 1]) out.set(q.subarray(t * 4, t * 4 + 4), (l + rx * (j + ry * (t * (rz + 2) + z))) * 4);
    }
    return out;
  }
}
/** Softens the finer harmonics, which would ring around a small bright lamp or window. */
const WINDOW = [1, 0.93, 0.93, 0.93, 0.74, 0.74, 0.74, 0.74, 0.74];
