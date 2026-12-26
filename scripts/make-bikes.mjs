// Sculpts the smooth parts of the three detailed bikes (frames, forks, handlebar hoods, cranks, derailleurs) and writes
// them to src/furn/bike-data.ts. Each part is a few rounded tubes that melt into each other, traced from the side of
// the bike; the surface is worked out on a fine grid and then thinned to as few triangles as its shape needs.
//
//   npm install --no-save meshoptimizer && node scripts/make-bikes.mjs
//
// Points are [x, y] in the pixels of the picture the bike was traced from, with y down; `view` turns them into metres
// (x from the middle between the axles, y from the floor). Sideways measures (z, and half the width b) are in mm.
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { MeshoptSimplifier } from 'meshoptimizer';

await MeshoptSimplifier.ready;

const VIEWS = {
  felt: { s: 0.988 / 919, cx: 999.5, cy: 720, R: 0.339 },
  scott: { s: 1.045 / 760, cx: 639.5, cy: 469, R: 0.356 },
  planetx: { s: 1.007 / 607, cx: 537.5, cy: 485, R: 0.344 },
  mm: { s: 0.001, cx: 0, cy: 0, R: 0, up: 1 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------------ shapes, as distances to their surface

/** A tube through stations [x, y, half height across the tube (px), z, half width (mm)]; n = 2 is an ellipse, 4 nearly a box. */
function tube(view, st, n = 2.2, flat = true) {
  const P = st.map(([x, y, a, z = 0, b]) => [(x - view.cx) * view.s, view.up ? y * view.s : view.R + (view.cy - y) * view.s, z / 1000, a * view.s, (b ?? a * view.s * 1000) / 1000]);
  const at = (i) => P[clamp(i, 0, P.length - 1)], S = [];
  const N = P.length > 2 ? 7 : 1, pts = [];
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < N; j++) {
    const t = j / N, t2 = t * t, t3 = t2 * t, [p, q, r, u] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    pts.push(q.map((_, k) => 0.5 * (2 * q[k] + (r[k] - p[k]) * t + (2 * p[k] - 5 * q[k] + 4 * r[k] - u[k]) * t2 + (3 * q[k] - p[k] - 3 * r[k] + u[k]) * t3)));
  }
  pts.push(P[P.length - 1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i], B = pts[i + 1], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d) || 1e-9, D = d.map((x) => x / L), h = Math.hypot(D[0], D[1]) || 1e-9;
    const U = [-D[1] / h, D[0] / h, 0], V = [D[1] * U[2] - D[2] * U[1], D[2] * U[0] - D[0] * U[2], D[0] * U[1] - D[1] * U[0]];
    S.push({ mx: (A[0] + B[0]) / 2, my: (A[1] + B[1]) / 2, mz: (A[2] + B[2]) / 2, rad: L / 2 + Math.max(A[3], A[4], B[3], B[4]) * 1.42, A, B, D, L, U, V });
  }
  const box = [0, 1, 2].map((k) => [Math.min(...pts.map((p) => p[k] - Math.max(p[3], p[4]))), Math.max(...pts.map((p) => p[k] + Math.max(p[3], p[4])))]);
  const f = (x, y, z) => {
    let best = 1e9;
    for (const s of S) {
      if (Math.hypot(x - s.mx, y - s.my, z - s.mz) - s.rad > best) continue;
      const px = x - s.A[0], py = y - s.A[1], pz = z - s.A[2], w = px * s.D[0] + py * s.D[1] + pz * s.D[2], t = clamp(w / s.L, 0, 1);
      const qx = px - s.D[0] * t * s.L, qy = py - s.D[1] * t * s.L, qz = pz - s.D[2] * t * s.L;
      const u = qx * s.U[0] + qy * s.U[1], v = qx * s.V[0] + qy * s.V[1] + qz * s.V[2], over = Math.max(0, -w, w - s.L);
      const a = s.A[3] + (s.B[3] - s.A[3]) * t, b = s.A[4] + (s.B[4] - s.A[4]) * t, len = Math.hypot(u, v);
      // past the end of a piece the section closes like a ball, so that bends stay full
      const r = (Math.abs(u / a) ** n + Math.abs(v / b) ** n + (over / a) ** n) ** (1 / n), far = Math.hypot(len, over);
      const d = far < 1e-7 ? -Math.min(a, b) : Math.max(((r - 1) * far) / r, -Math.min(a, b));
      if (d < best) best = d;
    }
    if (flat) {
      // cut straight at both ends, with a rounded edge
      const p = S[0], q = S[S.length - 1], rd = Math.min(0.002, p.A[3] * 0.4, p.A[4] * 0.4, q.B[3] * 0.4, q.B[4] * 0.4);
      const e = Math.max((p.A[0] - x) * p.D[0] + (p.A[1] - y) * p.D[1] + (p.A[2] - z) * p.D[2], (x - q.B[0]) * q.D[0] + (y - q.B[1]) * q.D[1] + (z - q.B[2]) * q.D[2]) + rd, o = best + rd;
      best = Math.min(Math.max(o, e), 0) + Math.hypot(Math.max(o, 0), Math.max(e, 0)) - rd;
    }
    return best;
  };
  return { f, box };
}
/** A round boss across the bike, from z0 to z1 mm. */
function boss(view, x, y, r, z0, z1, soft = 1.5) {
  const X = (x - view.cx) * view.s, Y = view.up ? y * view.s : view.R + (view.cy - y) * view.s, Rr = r * view.s, c = (z0 + z1) / 2000, h = (z1 - z0) / 2000, e = soft / 1000;
  return { f: (x, y, z) => { const a = Math.hypot(x - X, y - Y) - Rr + e, b = Math.abs(z - c) - h + e; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - e; }, box: [[X - Rr, X + Rr], [Y - Rr, Y + Rr], [c - h, c + h]] };
}
const cut = (shape, k = 0.8) => ({ ...shape, cut: k });

/** Joins shapes with a fillet of about k mm. */
function sculpt(shapes, k) {
  k /= 1000;
  return (x, y, z) => {
    let d = 1e9;
    for (const s of shapes) {
      const [bx, by, bz] = s.box, near = Math.hypot(Math.max(bx[0] - x, x - bx[1], 0), Math.max(by[0] - y, y - by[1], 0), Math.max(bz[0] - z, z - bz[1], 0));
      if (near > (s.cut ? s.cut / 1000 - d : d + (s.k ?? k * 1000) / 1000) && d < 1e8) continue;
      const e = s.f(x, y, z);
      if (s.cut) { const q = s.cut / 1000, h = Math.max(q - Math.abs(d + e), 0) / q; d = Math.max(d, -e) + h * h * q * 0.25; continue; }
      const kk = s.k === undefined ? k : s.k / 1000, h = Math.max(kk - Math.abs(d - e), 0) / (kk || 1);
      d = Math.min(d, e) - h * h * kk * 0.25;
    }
    return d;
  };
}

// ------------------------------------------------------------------ surface

function mesh(name, shapes, { k = 4, h = 2.5, err = 0.8, both = false, tris = 1500 } = {}) {
  const t0 = Date.now(), raw = sculpt(shapes, k), f = both ? (x, y, z) => raw(x, y, Math.abs(z)) : raw;
  h /= 1000;
  const lo = [0, 1, 2].map((i) => Math.min(...shapes.filter((s) => !s.cut).map((s) => s.box[i][0])) - 3 * h), hi = [0, 1, 2].map((i) => Math.max(...shapes.filter((s) => !s.cut).map((s) => s.box[i][1])) + 3 * h);
  if (both) lo[2] = -hi[2];
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n, G = new Float32Array(nx * ny * nz), id = (i, j, l) => (l * ny + j) * nx + i;
  const B = 4;
  for (let l = 0; l < nz; l += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (l + B / 2) * h), far = Math.abs(c) > B * h * 1.15;
    for (let c2 = l; c2 < Math.min(nz, l + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) G[id(a, b, c2)] = far ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h);
  }
  const cell = new Map(), pos = [], idx = [];
  const grad = (x, y, z, e = 0.00025) => { const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], L = Math.hypot(...g) || 1; return g.map((v) => v / L); };
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const v = [];
    for (let q = 0; q < 8; q++) { const g = G[id(i + (q & 1), j + ((q >> 1) & 1), l + (q >> 2))]; v.push(g); if (g < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let c = [0, 0, 0], k2 = 0;
    for (let a = 0; a < 8; a++) for (let o = 0; o < 3; o++) { const b = a | (1 << o); if (b === a || (v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); for (let r = 0; r < 3; r++) c[r] += ((a >> r) & 1) + (r === o ? t : 0); k2++; }
    let p = [lo[0] + (i + c[0] / k2) * h, lo[1] + (j + c[1] / k2) * h, lo[2] + (l + c[2] / k2) * h];
    for (let r = 0; r < 3; r++) { const d = clamp(f(...p), -h / 2, h / 2), g = grad(...p); p = p.map((x, q) => x - g[q] * d * 0.9); }
    cell.set(id(i, j, l), pos.length / 3); pos.push(...p);
  }
  const quad = (a, b, c, d, flip) => { const [p, q, r, s] = [a, b, c, d].map((x) => cell.get(x)); if (flip) idx.push(p, r, q, p, s, r); else idx.push(p, q, r, p, r, s); };
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const g = G[id(i, j, l)] < 0;
    if (g !== G[id(i + 1, j, l)] < 0) quad(id(i, j - 1, l - 1), id(i, j, l - 1), id(i, j, l), id(i, j - 1, l), !g);
    if (g !== G[id(i, j + 1, l)] < 0) quad(id(i - 1, j, l - 1), id(i - 1, j, l), id(i, j, l), id(i, j, l - 1), !g);
    if (g !== G[id(i, j, l + 1)] < 0) quad(id(i - 1, j - 1, l), id(i, j - 1, l), id(i, j, l), id(i - 1, j, l), !g);
  }
  const P = new Float32Array(pos), Nn = new Float32Array(pos.length);
  for (let i = 0; i < P.length; i += 3) Nn.set(grad(P[i], P[i + 1], P[i + 2]), i);
  const [out] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(idx), P, 3, Nn, 3, [0.0003, 0.0003, 0.0003], null, tris * 3, err / 1000, ['ErrorAbsolute']);
  // number the points in the order they are used, so that the triangles take little room
  const map = new Map(), pts = [], bytes = [], step = 5e-5;
  const put = (v) => { while (v > 127) { bytes.push((v & 127) | 128); v >>= 7; } bytes.push(v); }, sig = (v) => put(v < 0 ? -v * 2 - 1 : v * 2);
  let top = 0; const tri = [];
  for (const i of out) { let q = map.get(i); if (q === undefined) { q = map.size; map.set(i, q); pts.push(i); } tri.push(top - q); if (q === top) top++; }
  let last = [0, 0, 0];
  for (const i of pts) {
    const p = [0, 1, 2].map((q) => Math.round(P[i * 3 + q] / step)), m = [Nn[i * 3], Nn[i * 3 + 1], Nn[i * 3 + 2]], s = Math.abs(m[0]) + Math.abs(m[1]) + Math.abs(m[2]);
    p.forEach((v, q) => sig(v - last[q])); last = p;
    let a = m[0] / s, b = m[1] / s; if (m[2] < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)];
    bytes.push(Math.round((a + 1) * 127), Math.round((b + 1) * 127));
  }
  tri.forEach(put);
  console.log(name.padEnd(18), `${idx.length / 3} -> ${out.length / 3} triangles, ${pts.length} points, ${bytes.length} bytes, ${Date.now() - t0} ms`);
  return { v: pts.length, t: out.length / 3, d: Buffer.from(bytes).toString('base64') };
}

// ------------------------------------------------------------------ the bikes

const { felt: F, scott: S, planetx: X, mm: M } = VIEWS, OUT = {};
const only = isMainThread ? process.argv[2] : undefined;
const jobs = [];
const part = (name, shapes, o) => { if (!only || name.startsWith(only)) jobs.push([name, shapes, o]); };

// Felt AR: deep aero tubes
part('feltFrame', [
  tube(F, [[779, 331, 26, 0, 13], [788, 370, 30, 0, 14], [803, 420, 31, 0, 14], [814, 460, 33, 0, 14], [828, 510, 33, 0, 14], [847, 560, 30, 0, 14], [866, 610, 21, 0, 15], [880, 660, 19, 0, 17], [895, 715, 20, 0, 22], [912, 768, 20, 0, 26]], 2.3),
  tube(F, [[922, 772, 25, 0, 32], [985, 708, 29, 0, 26], [1080, 608, 31, 0, 21], [1170, 515, 32, 0, 21], [1240, 440, 35, 0, 21], [1285, 385, 36, 0, 22]], 2.7),
  tube(F, [[1271, 287, 33, 0, 23], [1290, 335, 33, 0, 24], [1312, 393, 29, 0, 27]], 2.3),
  tube(F, [[785, 350, 16, 0, 14], [850, 348, 12.5, 0, 15], [1000, 336, 14, 0, 16], [1150, 323, 16, 0, 17], [1262, 317, 18, 0, 20]], 3),
  tube(F, [[785, 400, 16, 5, 9], [752, 415, 14, 15, 9], [728, 448, 11, 24, 8], [650, 552, 9, 42, 6.5], [575, 655, 9.5, 61, 6], [541, 716, 13, 67, 5]], 2.5),
  tube(F, [[540, 722, 13, 67, 5], [600, 728, 11, 63, 7], [700, 744, 16.5, 46, 8], [800, 765, 20, 31, 8], [895, 778, 20, 28, 11]], 2.8),
  boss(F, 920, 775, 25, -41, 41),
], { both: true, k: 14, h: 2.8, tris: 8000 });
part('feltFork', [
  tube(F, [[1310, 398, 29, 0, 27], [1318, 412, 28, 0, 27]], 2.3),
  tube(F, [[1318, 408, 27, 12, 16], [1345, 450, 24, 34, 10], [1373, 503, 19, 46, 9], [1420, 600, 15.5, 52, 7.5], [1455, 698, 12.5, 55, 6.5], [1460, 720, 12.5, 55, 6]], 2.4),
], { both: true, k: 12, h: 2.4, tris: 2400 });
part('feltPost', [
  tube(F, [[736, 158, 21, 0, 10], [752, 225, 23, 0, 11], [783, 345, 25, 0, 11.5]], 2.5), boss(F, 722, 152, 19, -13, 13, 3),
], { both: true, k: 8, h: 2, tris: 800 });
part('feltStem', [
  tube(F, [[1270, 291, 33, 0, 23], [1257, 245, 32, 0, 22]], 2.3),
  tube(F, [[1252, 236, 24, 0, 20], [1290, 217, 23, 0, 20], [1350, 205, 17, 0, 24]], 3.4),
], { both: true, k: 6, h: 2, tris: 900 });
part('feltHood', [
  tube(F, [[1408, 190, 12.5, 0, 15], [1436, 191, 16, 0, 16.5], [1460, 189, 23, 0, 17], [1476, 179, 24, 0, 16]], 2.4),
  tube(F, [[1468, 185, 20, 0, 16], [1482, 165, 17, 0, 15], [1489, 151, 14.5, 0, 13.5]], 2.3, false),
], { both: true, k: 14, h: 1.6 });
part('feltLever', [
  tube(F, [[1488, 160, 8, 0, 8], [1499, 172, 6, 1, 7], [1505, 200, 5, 2, 7], [1503, 240, 4.5, 5, 9], [1503, 268, 4, 8, 7.5], [1512, 285, 3, 12, 5]], 2.4, false),
  tube(F, [[1488, 195, 4, 4, 5], [1496, 220, 7, 8, 2.5], [1494, 255, 7, 12, 2.2], [1499, 268, 3, 13, 2]], 2.4, false),
], { k: 3, h: 1.1 });
// Scott Speedster Gravel: welded aluminium tubes with flats
part('scottFrame', [
  tube(S, [[462, 155, 12, 0, 17], [470, 185, 12, 0, 17], [491, 250, 12, 0, 17], [535, 400, 12, 0, 17], [560, 480, 12, 0, 18], [573, 522, 13, 0, 22]], 2),
  tube(S, [[472, 172, 8, 0, 15], [520, 168, 7.6, 0, 15], [700, 146, 9, 0, 17], [840, 135, 11.5, 0, 18], [866, 133, 12, 0, 18]], 3),
  tube(S, [[857, 105, 20.5, 0, 24], [872, 150, 19, 0, 23], [891, 207, 21, 0, 27]], 2),
  tube(S, [[578, 523, 17, 0, 24], [639, 450, 17, 0, 22], [720, 351, 17.5, 0, 21], [803, 250, 18, 0, 21], [854, 187, 20, 0, 20], [876, 158, 20, 0, 18]], 3.6),
  tube(S, [[485, 246, 7, 10, 7], [462, 268, 6.5, 22, 7], [425, 304, 6.2, 36, 6.5], [340, 375, 6, 53, 6], [270, 437, 7, 66, 5.5], [254, 466, 10, 67, 5]], 2.6),
  tube(S, [[254, 474, 13, 67, 5], [300, 483, 9.5, 62, 7], [400, 501, 11.5, 45, 8], [500, 513, 14, 31, 8], [568, 523, 14, 28, 10]], 3),
  boss(S, 575, 526, 16, -42, 42),
], { both: true, k: 7, h: 2.6, tris: 8000 });
part('scottFork', [
  tube(S, [[892, 211, 20.5, 0, 27], [896, 222, 19, 0, 26]], 2),
  tube(S, [[895, 218, 18, 12, 14], [914, 238, 18.5, 31, 10], [928, 256, 17, 40, 9], [953, 300, 13.8, 48, 8], [991, 400, 11.2, 53, 7], [1019, 471, 11, 55, 6]], 3.6),
], { both: true, k: 9, h: 2.4, tris: 2600 });
part('scottStem', [
  tube(S, [[857, 106, 20, 0, 23], [846, 76, 20, 0, 22]], 2.2),
  tube(S, [[838, 71, 14, 0, 19], [870, 62, 16, 0, 19], [900, 53, 14, 0, 20], [917, 49, 14, 0, 24]], 3.6),
], { both: true, k: 6, h: 2, tris: 900 });
part('scottHood', [
  tube(S, [[940, 51, 9.5, 0, 14.5], [965, 52, 12, 0, 16], [990, 52, 17, 0, 18], [1010, 45, 22, 0, 18.5], [1024, 36, 23, 0, 18]], 2.4),
  tube(S, [[1016, 40, 20, 0, 17], [1026, 22, 20, 0, 17], [1030, 13, 15, 0, 15]], 2.6, false),
], { both: true, k: 12, h: 1.6 });
part('scottLever', [
  tube(S, [[1034, 28, 8, 0, 8], [1045, 40, 7, 1, 8], [1047, 58, 5.5, 2, 9], [1040, 85, 6.5, 5, 11], [1035, 112, 4, 9, 9], [1040, 134, 2.6, 13, 5]], 2.4, false),
  tube(S, [[1030, 52, 4, 6, 3], [1015, 74, 7, 10, 3], [1008, 94, 8.5, 12, 3], [1014, 110, 4, 13, 2.5], [1021, 123, 2.5, 14, 2.5]], 2.4, false),
], { k: 3, h: 1.2 });
// Planet X XLS EVO: carbon, slim at the back
part('planetxFrame', [
  tube(X, [[409, 229, 8.6, 0, 16], [420, 270, 9, 0, 16], [431, 310, 9, 0, 16], [455, 400, 9, 0, 16], [475, 470, 9.5, 0, 18], [489, 520, 11, 0, 24]], 2.1),
  tube(X, [[420, 247, 8, 0, 15], [450, 247, 7, 0, 15], [520, 237, 8, 0, 17], [600, 227, 9, 0, 18], [680, 220, 9.6, 0, 18], [730, 212, 11, 0, 18]], 2.8),
  tube(X, [[724, 197, 11, 0, 21], [736, 228, 12, 0, 22], [750, 266, 13, 0, 26]], 2),
  tube(X, [[494, 524, 14, 0, 28], [534, 480, 14, 0, 24], [601, 400, 14, 0, 22], [681, 304, 14.5, 0, 21], [728, 254, 16, 0, 21], [743, 228, 13, 0, 20]], 2.8),
  tube(X, [[428, 291, 6, 9, 7], [410, 307, 5, 19, 6.5], [390, 326, 4.4, 28, 6], [305, 416, 4.2, 56, 5.5], [246, 474, 5.5, 67, 5], [234, 488, 8.5, 67, 5]], 2.3),
  tube(X, [[233, 489, 8.5, 67, 5], [265, 497, 8.3, 62, 6.5], [330, 506, 10.5, 47, 8], [420, 519, 14, 31, 8], [482, 524, 14, 28, 11]], 2.8),
  boss(X, 492, 527, 14, -41, 41),
], { both: true, k: 13, h: 2.6, tris: 8000 });
part('planetxFork', [
  tube(X, [[751, 268, 13, 0, 26], [755, 278, 13, 0, 25]], 2),
  tube(X, [[753, 276, 13, 11, 15], [763, 310, 16.5, 34, 10], [777, 346, 16, 42, 9], [801, 400, 12, 50, 7.5], [823, 448, 10.3, 54, 6.5], [841, 485, 9.6, 55, 6]], 2.5),
], { both: true, k: 10, h: 2.4, tris: 2400 });
part('planetxHood', [
  tube(X, [[772, 152, 8.5, 0, 14.5], [795, 153, 10.5, 0, 16], [815, 150, 13.5, 0, 18], [832, 142, 15, 0, 18]], 2.4),
  tube(X, [[826, 146, 13, 0, 17], [837, 126, 13, 0, 17], [839, 112, 11.5, 0, 15.5]], 2.6, false),
], { both: true, k: 12, h: 1.6 });
part('planetxLever', [
  tube(X, [[842, 132, 6, 0, 8], [850, 142, 4.5, 1, 8], [853, 160, 3.4, 2, 9], [852, 185, 3.2, 5, 9], [855, 206, 2.6, 9, 7], [860, 218, 2, 12, 5]], 2.4, false),
  tube(X, [[840, 156, 2.4, 6, 3], [846, 170, 2, 10, 3], [846, 180, 3, 12, 3], [842, 194, 5, 13, 3]], 2.6, false),
], { k: 3, h: 1.2 });

// Cranks: lengths in mm from the middle of the axle, the arm along +x
const ray = (deg, r) => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r];
const spoke = (deg, r0, r1, a0, a1, z0, z1, b, n = 2.6) => tube(M, [[...ray(deg, r0), a0, z0, b], [...ray(deg, (r0 + r1) / 2), (a0 + a1) / 2 - 0.5, (z0 + z1) / 2, b], [...ray(deg, r1), a1, z1, b]], n);
const arm = (a, b = 8) => [tube(M, [[-6, 0, a + 2, 63, b + 2], [30, 0, a, 67, b + 1], [80, 0, a - 2.5, 72, b], [140, 0, a - 4.5, 76, b - 1.5], [172, 0, a - 4, 78, b - 2]], 3), boss(M, 172, 0, a - 2.5, 71, 84, 1.5)];
part('ultegraCrank', [
  ...arm(18, 9), boss(M, 0, 0, 24, 52, 70, 3), ...[48, 132, 232, 308].map((d) => spoke(d, 8, 74, 17, 15, 61, 57, 5.5)),
  { ...tube(M, [...Array(25).keys()].map((i) => [...ray(i * 15, 82), 15, 55, 4]), 2.6, false), k: 12 },
  cut(boss(M, 172, 0, 7, 60, 95)), cut(boss(M, 0, 0, 11, 67, 95)),
], { k: 10, h: 1.8, tris: 4200 });
part('grxCrank', [
  ...arm(18, 9), boss(M, 0, 0, 22, 52, 70, 3), ...[35, 125, 215, 305].map((d) => spoke(d, 8, 55, 14, 9, 60, 55, 5)), ...[35, 125, 215, 305].map((d) => boss(M, ...ray(d, 55), 9, 49, 60)),
  cut(boss(M, 172, 0, 7, 60, 95)), cut(boss(M, 0, 0, 13, 66, 95)),
], { k: 9, h: 1.6, tris: 2600 });
part('forceCrank', [
  ...arm(18, 9), boss(M, 0, 0, 21, 52, 70, 3), ...[36, 108, 180, 252, 324].map((d) => spoke(d, 8, 56, 12, 9, 60, 55, 5)), ...[36, 108, 180, 252, 324].map((d) => boss(M, ...ray(d, 55), 9, 49, 59)),
  cut(boss(M, 172, 0, 7, 60, 95)), cut(boss(M, 0, 0, 13, 66, 95)),
], { k: 9, h: 1.6, tris: 2600 });
part('leftCrank', [...arm(17), cut(boss(M, 172, 0, 7, 60, 95)), cut(boss(M, 0, 0, 11, 69, 95))], { k: 8, h: 1.8, tris: 600 });

// Rear derailleurs: hanger to motor or cable arm to the upper jockey wheel
part('di2Rear', [
  tube(F, [[528, 742, 7, 72, 5], [498, 745, 8, 76, 7]], 2.4), boss(F, 498, 745, 9.5, 66, 86, 2), boss(F, 522, 741, 8, 68, 80, 1.5),
  tube(F, [[478, 765, 9, 80, 9], [484, 778, 13, 80, 11], [505, 788, 12, 82, 9], [530, 798, 13, 82, 8], [552, 803, 13, 80, 8]], 2.8), tube(F, [[498, 748, 8, 78, 6], [492, 768, 9, 80, 8]], 2.4),
  tube(F, [[515, 790, 9, 70, 5], [535, 808, 8, 68, 5]], 2.4),
], { k: 5, h: 1.6, tris: 1800 });
part('grxRear', [
  boss(S, 225, 500, 8, 66, 84, 2), tube(S, [[254, 492, 6, 72, 4], [238, 495, 6, 74, 5], [225, 500, 7, 76, 6]], 2.4),
  tube(S, [[222, 503, 6, 78, 6], [230, 518, 6, 80, 5], [250, 528, 7, 80, 5], [270, 524, 9, 80, 7]], 2.4), tube(S, [[258, 515, 6, 84, 4], [285, 517, 11, 84, 9], [292, 526, 10, 84, 9]], 3), tube(S, [[222, 488, 4, 74, 4], [207, 494, 5, 76, 4]], 2.4),
], { k: 4, h: 1.5, tris: 1800 });
part('forceRear', [
  boss(X, 225, 512, 7, 66, 84, 2), tube(X, [[233, 502, 6, 72, 4], [225, 512, 6.5, 76, 6]], 2.4),
  tube(X, [[214, 512, 5, 78, 6], [222, 521, 6, 80, 7], [238, 526, 6, 82, 7], [252, 536, 9, 82, 8], [257, 548, 8, 80, 7]], 2.6), tube(X, [[228, 530, 4, 74, 4], [248, 545, 5, 74, 4]], 2.4), tube(X, [[213, 512, 3.5, 78, 4], [197, 524, 4, 78, 4]], 2.4),
], { k: 4, h: 1.5, tris: 1800 });
// Front derailleur, around the seat tube, in mm from the top of the big chain ring
part('frontMech', [
  tube(M, [[-14, 44, 9, 30, 10], [-6, 34, 12, 34, 11], [-2, 18, 7, 38, 7]], 3), tube(M, [[-14, 42, 7, 38, 6], [-26, 44, 6, 40, 6]], 3), tube(M, [[4, 38, 5, 18, 8], [2, 32, 5, 28, 6]], 2.6),
], { k: 3, h: 1.6 });
// Brake caliper on the left, in mm from the wheel axle towards the disc's edge (x) with its mount along y
part('caliper', [
  tube(M, [[-26, 0, 13, -66, 7], [0, 2, 14, -66, 8], [22, 0, 13, -66, 7]], 3), tube(M, [[-20, 0, 13, -46, 6], [18, 0, 13, -46, 6]], 3), tube(M, [[-14, 9, 6, -56, 12], [14, 9, 6, -56, 12]], 3),
  boss(M, 0, 0, 11, -78, -44, 2), boss(M, -31, -2, 6.5, -72, -54), boss(M, 31, -2, 6.5, -72, -54), tube(M, [[18, 6, 4, -68, 4], [26, 16, 3.5, -68, 3.5]], 2, false),
], { k: 3, h: 1.6 });

if (!isMainThread) {
  for (const i of workerData) { const [name, shapes, o] = jobs[i]; parentPort.postMessage([name, mesh(name, shapes, o)]); }
  process.exit();
}
if (only) for (const [name, shapes, o] of jobs) OUT[name] = mesh(name, shapes, o);
else {
  const n = Math.max(1, cpus().length), made = {};
  await Promise.all([...Array(n).keys()].map((w) => new Promise((done, fail) => {
    new Worker(new URL(import.meta.url), { workerData: jobs.map((_, i) => i).filter((i) => i % n === w) }).on('message', ([k, p]) => { made[k] = p; }).on('error', fail).on('exit', done);
  })));
  for (const [name] of jobs) OUT[name] = made[name];
}
if (only) { console.log('(nothing written: only some parts were made)'); process.exit(); }
const total = Object.values(OUT).reduce((a, p) => a + p.d.length, 0);
writeFileSync(new URL('../src/furn/bike-data.ts', import.meta.url), `// Made by scripts/make-bikes.mjs. Do not edit by hand.

/** Points and triangles of a sculpted bike part, packed: see bikeGeo in bike-parts.ts. */
export interface SculptData { v: number; t: number; d: string }

export const SCULPT = {
${Object.entries(OUT).map(([k, p]) => `  ${k}: { v: ${p.v}, t: ${p.t}, d: '${p.d}' },`).join('\n')}
} satisfies Record<string, SculptData>;
export type SculptName = keyof typeof SCULPT;
`);
console.log(`${Object.values(OUT).reduce((a, p) => a + p.t, 0)} triangles, ${(total / 1024).toFixed(0)} KB`);
