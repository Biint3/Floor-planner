// JYSK VARMING, a garden lounge chair, after its product photos: an egg of steel tubes wound with rope, open at the
// front, with ropes strung across the back, four cushions and a stand of oiled acacia.
// Local frame as everywhere: origin at the floor centre, back at -z, y up.

import * as THREE from 'three';
import { add, bar, board, disc, fabric, loftGeo, paint, surfaceGeo, wood, type Mat } from './kit';
import { cushionGeo } from './cloth';

type Size = { w: number; d: number; h: number };
type P3 = [number, number, number];
const { lerp, clamp } = THREE.MathUtils;

const COVER = '#cbc3b4', SEAT = 0.435;
/** Radius of the rim, of the ribs behind it and of the ropes across them. */
const RIM = 0.016, RIB = 0.0085, ROPE = 0.0034;

/** Rope wound round a tube: a braided strand of 6 mm beside the next, drawn once and repeated by the metre (u round the tube, v along it). */
let woundRope: Mat | undefined;
function wound(): Mat {
  if (woundRope) return woundRope;
  const N = 128, turns = 8, rgb = new Uint8Array(N * N * 4), high = new Uint8Array(N * N * 4), base = new THREE.Color('#c4b7a1').convertLinearToSRGB();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const t = (j / N) * turns, across = Math.sin((t % 1) * Math.PI) ** 0.6; // 0 in the groove, 1 on top of a strand
    const plait = Math.abs(((i / N) * 8 + Math.abs((t % 1) - 0.5) * 1.6) % 1 - 0.5) * 2;
    const k = (0.5 + 0.5 * across) * (0.84 + 0.2 * plait), q = (j * N + i) * 4;
    [base.r, base.g, base.b].forEach((c, n) => { rgb[q + n] = clamp(c * k * 1.08 * 255, 0, 255); });
    high.fill(clamp(across * 200 + plait * 45, 0, 255), q, q + 3);
    rgb[q + 3] = high[q + 3] = 255;
  }
  const tex = (data: Uint8Array<ArrayBuffer>) => {
    const x = new THREE.DataTexture(data, N, N);
    x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(1 / 0.048, 1 / 0.048);
    x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 8; x.needsUpdate = true;
    return x;
  };
  const map = tex(rgb);
  map.colorSpace = THREE.SRGBColorSpace;
  return (woundRope = new THREE.MeshStandardMaterial({ map, bumpMap: tex(high), bumpScale: 1.4, roughness: 0.9 }));
}

/** The rim, read off the front view: half its width at a height, from the point at the top to the middle of its foot. It leans back as it goes up. */
const RIM_AT: [x: number, y: number][] = [[0, 1.454], [0.085, 1.415], [0.17, 1.363], [0.285, 1.27], [0.37, 1.185], [0.437, 1.09], [0.49, 1], [0.52, 0.92], [0.5355, 0.8], [0.5325, 0.7], [0.513, 0.61],
  [0.48, 0.532], [0.427, 0.455], [0.345, 0.382], [0.22, 0.32], [0.1, 0.293], [0, 0.288]];
const rimZ = (y: number) => lerp(0.38, 0.055, (y - 0.288) / (1.454 - 0.288));

/** Rings of the basket from top to bottom: height at the rim, and the height and depth of the middle of the back. */
const RINGS: [rim: number, y: number, z: number][] = [[1.402, 1.392, 0.022], [1.32, 1.31, -0.178], [1.2, 1.165, -0.29], [1.05, 0.96, -0.368], [0.87, 0.69, -0.386], [0.72, 0.54, -0.35],
  [0.58, 0.415, -0.278], [0.46, 0.325, -0.165], [0.375, 0.27, -0.03], [0.32, 0.252, 0.13], [0.291, 0.268, 0.29]];
/** A smooth line through points, by its place along it (0 to 1). */
const through = (pts: number[][], t: number) => {
  const x = clamp(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), f = x - i, P = (k: number) => pts[clamp(k, 0, pts.length - 1)];
  return pts[0].map((_, n) => { const a = P(i - 1)[n], b = P(i)[n], c = P(i + 1)[n], d = P(i + 2)[n]; return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); });
};
const WIDTHS = Array.from({ length: 400 }, (_, i) => through(RIM_AT, i / 399));
function halfWidth(y: number) {
  const i = Math.max(1, WIDTHS.findIndex((p) => p[1] <= y)), a = WIDTHS[i - 1], b = WIDTHS[i];
  return lerp(a[0], b[0], clamp((a[1] - y) / (a[1] - b[1] || 1), 0, 1));
}
/** A point of the basket: `v` from top to bottom, `a` round the back from the left side of the rim (-90°) to the right (90°). */
function basket(v: number, a: number): P3 {
  const [rim, y, z] = through(RINGS, v), k = 1 - Math.cos(a);
  return [halfWidth(rim) * Math.sin(a), lerp(y, rim, k), lerp(z, rimZ(rim), k)];
}
/** Whether a point is inside the basket: on the ring that passes through it, within its half ellipse. */
function inside(x: number, y: number, z: number) {
  let lo = 0, hi = 1;
  const at = (v: number) => { const [rim, by, bz] = through(RINGS, v), s = (z - bz) / (rimZ(rim) - bz); return { s, rim, over: y - lerp(by, rim, s) }; };
  for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (at(m).over < 0) lo = m; else hi = m; }
  const { s, rim, over } = at(lo), X = halfWidth(rim);
  return Math.abs(over) < 0.01 && s < 1 && (x / Math.max(X, 1e-3)) ** 2 + (1 - s) ** 2 < 1;
}

/** The seat cushion fills the bottom of the basket up to its rim, and is domed on top. */
function seatCushion(g: THREE.Group, m: Mat) {
  const cz = 0.06, NU = 80, down = [0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1], up = [0.985, 0.95, 0.88, 0.75, 0.5, 0.25, 0];
  /** How far it reaches from its middle in a direction. */
  const reach = (a: number, tilt: number) => {
    const dx = Math.cos(a) * Math.cos(tilt), dz = Math.sin(a) * Math.cos(tilt), dy = -Math.sin(tilt);
    let lo = 0, hi = 0.7;
    for (let i = 0; i < 12; i++) { const r = (lo + hi) / 2; if (inside(dx * r, SEAT + dy * r, cz + dz * r)) lo = r; else hi = r; }
    return lo - 0.006;
  };
  const rows: P3[][] = [];
  // the filling does not go into the corners where the basket meets its rim: rounded off, both round it and downwards
  let far = down.map((t) => Array.from({ length: NU }, (_, i) => reach((i / NU) * Math.PI * 2, (Math.min(t, 0.999) * Math.PI) / 2)));
  for (let n = 0; n < 3; n++) far = far.map((row, j) => row.map((r, i) => {
    const up = far[Math.max(0, j - 1)][i], low = far[Math.min(down.length - 1, j + 1)][i];
    return Math.min(r + 0.004, r * 0.4 + (row[(i + 1) % NU] + row[(i + NU - 1) % NU]) * 0.2 + (up + low) * 0.1);
  }));
  const pole = far[down.length - 1].reduce((a, r) => a + r, 0) / NU, edge = far[0];
  for (const k of [...up].reverse()) rows.push(edge.map((r, i) => { const a = (i / NU) * Math.PI * 2; return [Math.cos(a) * r * k, SEAT + 0.05 * (1 - k ** 5) ** 0.5, cz + Math.sin(a) * r * k]; }));
  down.forEach((t, j) => rows.push(far[j].map((own, i) => { const a = (i / NU) * Math.PI * 2, q = (t * Math.PI) / 2, r = t === 1 ? pole : own; return [Math.cos(a) * Math.cos(q) * r, SEAT - Math.sin(q) * r, cz + Math.sin(a) * Math.cos(q) * r]; })));
  const geo = surfaceGeo(NU, rows.length - 1, (u, v) => rows[Math.round(v * (rows.length - 1))][Math.round(u * NU) % NU]);
  // the weave at its real size, laid flat from above
  const uv = geo.getAttribute('uv'), p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const low = Math.max(0, SEAT - p.getY(i)), l = Math.hypot(p.getX(i), p.getZ(i) - cz) || 1, k = 1 + low / l; uv.setXY(i, p.getX(i) * k, (p.getZ(i) - cz) * k); }
  add(g, geo, m);
}

/** A cushion with full corners and a seam round it, its underside at y: `lean` tips it backwards. */
function cushion(g: THREE.Group, w: number, h: number, t: number, m: Mat, [x, y, z]: P3, lean: number, turn: number, seed: number) {
  const p = new THREE.Group(), { geo, seam } = cushionGeo(w, h, t, seed, 0.1, 0.78);
  p.position.set(x, y + h / 2, z); p.rotation.set(lean, turn, 0, 'YXZ');
  g.add(p);
  add(p, geo, m);
  bar(p, seam, 0.0045, m, { closed: true, seg: 64, round: 5 });
}

/** A round leg of the stand with a domed top, on a black glide. */
function leg(g: THREE.Group, from: P3, to: P3, m: Mat) {
  const at = (y: number, r: number) => { const t = (y - to[1]) / (from[1] - to[1]); return { y, w: r * 2, d: r * 2, x: lerp(to[0], from[0], t), z: lerp(to[2], from[2], t) }; };
  const top = from[1], R = 0.021;
  add(g, loftGeo([at(0.014, 0.0165), at(0.017, 0.0185), at(top / 2, R), at(top - 0.018, R), at(top - 0.009, R * 0.88), at(top - 0.003, R * 0.6), at(top, R * 0.25)], { seg: 24 }), m);
  disc(g, 0.006, 0.01, paint('#2a2a2a', 0.6), to[0], 0.006, to[2], 12);
  disc(g, 0.0145, 0.007, paint('#1c1c1c', 0.8), to[0], 0, to[2], 20);
}

export function varming(g: THREE.Group, { w, d, h }: Size) {
  const rope = wound(), cover = fabric(COVER), acacia = wood('light');
  const at = (v: number, deg: number) => basket(v, THREE.MathUtils.degToRad(deg));

  // the rim, pointed at the top
  const side = Array.from({ length: 41 }, (_, i) => through(RIM_AT, i / 40)), half = (s: number): P3[] => side.map(([x, y]) => [s * x, y, rimZ(y)]);
  bar(g, [...half(-1), ...half(1).reverse().slice(1)], RIM, rope, { seg: 150, round: 14 });
  // the little arch under the point, that the ribs hang from
  bar(g, [-90, -60, -30, 0, 30, 60, 90].map((a) => at(0, a)), 0.0105, rope, { seg: 20, round: 10 });
  const RIBS = [-68, -48.5, -29, -9.5, 9.5, 29, 48.5, 68];
  for (const a of RIBS) bar(g, Array.from({ length: 29 }, (_, i) => at(i / 28, a)), RIB, rope, { seg: 60, round: 8 });
  // the two halves of the basket meet in a double band
  const BAND = 0.4;
  for (const dv of [-0.0085, 0.0085]) bar(g, Array.from({ length: 19 }, (_, i) => at(BAND + dv, -90 + i * 10)), 0.0118, rope, { seg: 60, round: 10 });
  // the ropes, straight from rib to rib and once round each of them
  const rows = [...Array.from({ length: 11 }, (_, i) => 0.035 + (i * (BAND - 0.07)) / 10.3), ...Array.from({ length: 10 }, (_, i) => BAND + 0.045 + i * 0.053)];
  for (const v of rows) {
    const pts = [-90, ...RIBS, 90].map((a) => at(v, a));
    bar(g, pts, ROPE, rope, { straight: true, seg: 36, round: 5 });
    pts.slice(1, -1).forEach((p, i) => {
      const q = at(v + 0.012, RIBS[i]), o = new THREE.Object3D();
      o.position.set(...p); o.lookAt(...q);
      const loop = add(g, new THREE.TorusGeometry(RIB + 0.0012, ROPE * 0.8, 4, 9), rope, ...p);
      loop.quaternion.copy(o.quaternion);
    });
  }

  // cushions: the seat, one behind the back and a small one on each side
  seatCushion(g, cover);
  cushion(g, 0.54, 0.5, 0.19, cover, [0, 0.45, -0.175], -0.3, 0, 1);
  for (const s of [-1, 1]) cushion(g, 0.38, 0.26, 0.15, cover, [s * 0.325, 0.455, 0.09], -0.42, -s * 1.12, s < 0 ? 2 : 5);

  // the stand
  const F = { top: [0.3, 0.325, 0.315] as P3, foot: [0.368, 0, 0.352] as P3 }, B = { top: [0.275, 0.33, -0.125] as P3, foot: [0.32, 0, -0.19] as P3 };
  const on = (l: typeof F, y: number, s: number): P3 => { const t = y / l.top[1]; return [s * lerp(l.foot[0], l.top[0], t), y, lerp(l.foot[2], l.top[2], t)]; };
  for (const s of [-1, 1]) {
    for (const l of [F, B]) leg(g, [s * l.top[0], l.top[1], l.top[2]], [s * l.foot[0], 0, l.foot[2]], acacia);
    bar(g, [on(F, 0.185, s), on(B, 0.19, s)], 0.0105, acacia, { straight: true, round: 14 });
  }
  const [fx, , fz] = on(F, 0.225, 1), [bx, , bz] = on(B, 0.225, 1);
  board(g, fx * 2 - 0.02, 0.055, 0.022, acacia, 0, 0.19, fz, 'x', 0.004);
  board(g, bx * 2 - 0.02, 0.055, 0.022, acacia, 0, 0.19, bz, 'x', 0.004);
  // two bearers between them carry the basket
  for (const s of [-1, 1]) board(g, 0.022, 0.05, fz - bz - 0.02, acacia, s * 0.17, 0.195, (fz + bz) / 2, 'z', 0.003);
  g.scale.set(w / 1.1, h / 1.47, d / 0.8);
}
