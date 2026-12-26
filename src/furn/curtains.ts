// Curtains and blinds in front of a window (types and options: ../curtains.ts). The wall is at z = -d/2, the room
// at +z. Cloth is one folded sheet with a hem; what is pulled up or aside takes the room it really takes.

import * as THREE from 'three';
import { clothRuns, closedOf, hasSheer, headingOf, isTied, onTrack, sideOfDrape, slatPlaces, tiltOf } from '../curtains';
import { PLAN, type Piece } from './piece';
import { add, bar, blackMetal, board, brass, drum, fabric, metal, merge, paint, rng, rod, skin, stalk, sub, surfaceGeo, tint, type Mat, type Parent } from './kit';

/** Thin cloth that lets the daylight through. */
const voiles = new Map<string, Mat>();
function voile(c = '#fbf9f4', opacity = 0.55): Mat {
  const key = c + opacity;
  let m = voiles.get(key);
  if (!m) { m = Object.assign(new THREE.MeshStandardMaterial({ color: tint(c, 0.1), roughness: 0.95, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }), { userData: { noShadow: true } }); voiles.set(key, m); }
  return m;
}
const isThin = (p: Piece) => p.f.kind === 'curtains-sheer' || p.f.mat === 'shade';
const cloth = (p: Piece): Mat => (isThin(p) ? voile(p.col) : skin(() => fabric(p.col, 'linen')));
/** Cloth stretched flat is plain and even, without the drift in colour of what is sat on. */
const flatCloth = (p: Piece): Mat => (p.f.mat === 'shade' ? voile(p.col, 0.72) : p.f.mat && p.f.mat !== 'linen' ? skin(() => fabric(p.col, 'cotton')) : fabric(p.col, 'cotton'));
const METAL = { black: blackMetal, brass, steel: () => metal('#c8ccd0', 0.3), white: () => paint('#f1efea', 0.4) };
const fitting = (p: Piece) => METAL[p.f.drape?.metal ?? 'black']();
const smooth = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

interface Hang {
  /** The stretch it covers, and the side it is drawn to. */
  x0: number; x1: number; outer: 1 | -1;
  y0: number; y1: number; z: number;
  /** Depth of the folds, how many there are, and how much of the depth is there at the top (0 to 1). */
  deep: number; folds: number; top: number;
  m: Mat; thin: boolean; seed: number;
  /** Height of a band that holds it to the side. */
  tie?: number;
}
/** A gathered curtain. */
function hang(g: Parent, o: Hang) {
  const w = o.x1 - o.x0, H = o.y1 - o.y0, r = rng(o.seed), ph = [r() * 6, r() * 6, r() * 6], n = o.folds, pitch = w / n;
  // held by a band, the cloth narrows towards the outer side and falls straight from there
  const span = (y: number) => (o.tie === undefined ? 1 : y > o.tie ? 0.2 + 0.8 * smooth((y - o.tie) / (o.y1 - o.tie)) ** 0.8 : 0.2 + 0.17 * smooth((o.tie - y) / 0.5));
  const at = (u: number, y: number, out = 0): [number, number, number] => {
    const drop = (o.y1 - y) / H, k = u * n * Math.PI * 2, s = span(y), open = Math.min(1, drop / 0.22);
    const a = o.deep * (o.top + (1 - o.top) * smooth(open)) * (0.88 + 0.12 * Math.sin(u * 7 + ph[0])) * (0.6 + 0.4 * s);
    // no two folds fall quite the same, and less so further down
    const own = Math.sin(u * n * 2.3 + ph[1]) * 0.5 + Math.sin(u * n * 0.9 + ph[2]) * 0.5;
    const x = (u - Math.sin(k * 2) * 0.052 / n + (own * drop * 0.16) / n) * w, z = Math.sin(k) * (a / 2) + own * drop * a * 0.1 + out;
    return [(o.outer < 0 ? o.x0 + x * s : o.x1 - (w - x) * s), y, o.z + z];
  };
  const rows = o.tie === undefined ? [0, 0.12, 0.35, 0.6, 0.8, 0.9, 0.96, 1] : [...Array(23).keys()].map((i) => i / 22), nu = Math.min(200, n * (pitch < 0.05 ? 8 : 12));
  const wide = Math.max(w, n * 0.17);
  add(g, surfaceGeo(nu, rows.length - 1, (u, v) => at(u, o.y0 + H * rows[Math.round(v * (rows.length - 1))]), [wide, H]), o.m);
  // the hem: the cloth is double there
  if (H > 0.3) for (const s of o.thin ? [1] : [1, -1]) add(g, surfaceGeo(nu, 1, (u, v) => at(u, o.y0 + 0.001 + v * (H > 1.5 ? 0.09 : 0.045), s * 0.0016), [wide, 0.09]), o.m);
  return at;
}

/** A rod with its ends and brackets, or a track against the ceiling. */
function railing(p: Piece, g: Parent, y: number, z: number, m: Mat, r = 0.011) {
  const { w, d } = p;
  rod(g, [-w / 2 + 0.012, y, z], [w / 2 - 0.012, y, z], r, m);
  for (const s of [-1, 1]) {
    drum(g, r * 1.65, 0.024, m, s * (w / 2 - 0.012), y, z, 'x', 24);
    drum(g, r * 1.25, 0.008, m, s * (w / 2 - 0.029), y, z, 'x', 20);
  }
  const n = w > 2.4 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.045 + ((w - 0.09) * i) / (n - 1);
    rod(g, [x, y - r * 1.2, z], [x, y - r * 1.2, -d / 2 + 0.004], r * 0.5, m);
    drum(g, r * 1.7, 0.007, m, x, y - r * 1.2, -d / 2 + 0.0035, 'z', 24);
    add(g, new THREE.TorusGeometry(r * 1.12, r * 0.28, 8, 20), m, x, y, z, 0, Math.PI / 2);
  }
}
/** A ring around the rod. */
const ring = (g: Parent, x: number, y: number, z: number, R: number, r: number, m: Mat, ry = Math.PI / 2) => add(g, new THREE.TorusGeometry(R, r, 4, 12), m, x, y, z, 0, ry);

/** Long curtains: heavy or sheer, with one of four headings, on a rod or a ceiling track, drawn, open or tied back. */
export function curtains(p: Piece) {
  const { w, d, f } = p, base = f.z ?? 0, track = onTrack(f), head = headingOf(f), h = f.h ?? p.floorHeight - base - (track ? 0.002 : 0.05), g = sub(p.g, 0, base, 0);
  const m = cloth(p), thin = isThin(p), rail = fitting(p), sheer = hasSheer(f), zs = -d / 2 + 0.052, zf = sheer ? zs + 0.051 : 0.016, y0 = base > 0.05 ? 0 : 0.012;
  const yr = h - 0.022, deep = Math.min(0.094, Math.max(0.03, d / 2 - zf) * 1.9); // clear of the sill of the window, which stands 3.5 cm out
  // where the cloth starts: under a track, around the rod for eyelets and tabs, on small rings otherwise
  const top = track ? h - 0.014 : head === 'eyelet' ? yr + 0.035 : head === 'tabs' ? yr - 0.05 : yr - 0.024;
  if (track) for (const z of sheer ? [zf, zs] : [zf]) board(g, w, 0.013, 0.018, paint('#f3f1ec', 0.45), 0, h - 0.013, z, 'x', 0.002);
  else { railing(p, g, yr, zf, rail); if (sheer) rod(g, [-w / 2 + 0.05, yr - 0.006, zs], [w / 2 - 0.05, yr - 0.006, zs], 0.006, rail); }
  if (PLAN.on && sheer) rod(g, [-w / 2, h - 0.03, zs], [w / 2, h - 0.03, zs], 0.006, rail);
  const tied = isTied(f), tie = tied ? Math.max(0.25, Math.min(1.0 - base, h * 0.5)) : undefined;
  clothRuns(f, w).forEach((r, i) => {
    const folds = Math.max(3, Math.round(r.full / (head === 'eyelet' ? 0.15 : head === 'tabs' ? 0.17 : thin ? 0.115 : 0.14))), wide = r.x1 - r.x0;
    const at = hang(g, { ...r, y0, y1: top, z: zf, deep, folds, top: head === 'pleat' ? 0.28 : head === 'tabs' ? 0.35 : 0.9, m, thin, seed: 3 + i * 2, tie });
    const each = (k: number, fn: (x: number, z: number) => void) => { for (let j = 0; j < folds * k; j++) { const [x, , z] = at((j + 0.25 * k) / (folds * k), top); fn(x, z); } };
    if (head === 'eyelet') {
      // the rod goes through the cloth twice in every fold
      for (let j = 0; j < folds * 2; j++) { const [x] = at((j + 0.001) / (folds * 2), yr); if (x > r.x0 + 0.012) ring(g, x, yr, zf, 0.021, 0.0035, rail, Math.PI / 2 + (j % 2 ? 0.5 : -0.5)); }
    } else if (head === 'tabs') {
      each(1, (x, z) => add(g, tabGeo(Math.min(0.045, (wide / folds) * 0.7), 0.014, top - yr - 0.012, z - zf), m, x, yr, zf));
    } else if (!track) each(1, (x) => { ring(g, x, yr, zf, 0.017, 0.0016, rail); stalk(g, [[x, yr - 0.017, zf], [x, top - 0.004, zf]], 0.0012, rail, 1); });
    if (head === 'pleat') {
      // three small folds sewn together at the top of each fold
      const pw = Math.min(0.03, (wide / folds) * 0.6);
      each(1, (x, z) => { for (const s of [-1, 0, 1]) add(g, pinchGeo(pw / 3, 0.1, 0.016 - Math.abs(s) * 0.003), m, x + (s * pw) / 3, top, z - 0.002, 0, s * 0.28); });
    }
    if (tie !== undefined) {
      const out = r.outer < 0 ? r.x0 : r.x1, bw = wide * 0.2, x = out - (r.outer * bw) / 2, a = bw / 2 + 0.012, b = deep * 0.42;
      const band = (y: number, k: number) => [...Array(21).keys()].map((i) => { const q = (i / 20) * Math.PI * 2; return [x + Math.cos(q) * a * k, y + Math.cos(q) * r.outer * 0.02, zf + Math.sin(q) * b * k]; });
      const lo = band(tie - 0.024, 1), hi = band(tie + 0.024, 1);
      add(g, surfaceGeo(20, 2, (u, v) => { const j = Math.round(u * 20), q = v === 0 ? lo[j] : v === 1 ? hi[j] : band(tie, 1.05)[j]; return [q[0], q[1], q[2]]; }, [a * 5, 0.05]), thin ? fabric(p.col, 'cotton') : m);
      const hook = out + r.outer * 0.008;
      drum(g, 0.012, 0.006, rail, hook, tie + 0.03, -d / 2 + 0.003, 'z', 20);
      bar(g, [[hook, tie + 0.03, -d / 2], [hook, tie + 0.03, -d * 0.1], [hook, tie + 0.045, -d * 0.02]], 0.0035, rail, { seg: 10, round: 6 });
    }
  });
  if (sheer) {
    const n = Math.max(4, Math.round(w / 0.11));
    hang(g, { x0: -w / 2 + 0.05, x1: w / 2 - 0.05, outer: -1, y0: y0 + 0.006, y1: track ? h - 0.014 : yr - 0.012, z: zs, deep: 0.026, folds: n, top: 0.7, m: voile(), thin: true, seed: 8 });
  }
}
/** A strip of cloth that goes over the rod, with both ends sewn to the curtain at `y`, `z`. */
function tabGeo(w: number, R: number, y: number, z: number) {
  const pts: [number, number][] = [[y, z + 0.003], [0, R]];
  for (let i = 1; i < 8; i++) pts.push([Math.sin((i / 8) * Math.PI) * R, Math.cos((i / 8) * Math.PI) * R]);
  pts.push([0, -R], [y, z - 0.003]);
  return surfaceGeo(1, pts.length - 1, (u, v) => { const [py, pz] = pts[Math.round(v * (pts.length - 1))]; return [(u - 0.5) * w, py, pz]; }, [w, 0.12]);
}
/** One finger of a pinch pleat: round at the front, open below. */
const pinchGeo = (w: number, h: number, deep: number) => surfaceGeo(6, 3, (u, v) => {
  const a = (u - 0.5) * Math.PI, k = v > 0.5 ? 1 : 0.75 + 0.5 * v;
  return [Math.sin(a) * w * 0.5 * (1.5 - 0.5 * k), -h * (1 - v), Math.cos(a) * deep * k];
}, [0.05, h]);

/** Short curtains over the lower half of a window, on rings that slide along a thin rod. */
export function cafe(p: Piece) {
  const { w, d, f, h } = p, g = sub(p.g, 0, f.z ?? 0.85, 0), m = cloth(p), rail = fitting(p), yr = h - 0.012, top = yr - 0.028;
  railing(p, g, yr, 0, rail, 0.007);
  clothRuns(f, w).forEach((r, i) => {
    const folds = Math.max(3, Math.round(r.full / 0.12)), at = hang(g, { ...r, y0: 0, y1: top, z: 0, deep: d * 0.62, folds, top: 0.45, m, thin: isThin(p), seed: 4 + i * 3 });
    for (let j = 0; j < folds; j++) {
      const [x, , z] = at((j + 0.25) / folds, top);
      ring(g, x, yr - 0.004, 0, 0.0125, 0.0014, rail);
      board(g, 0.007, 0.018, 0.005, rail, x, top - 0.008, z * 0.7, 'y', 0.001); // the clip
    }
  });
}

/** A profile (z out into the room, y up) drawn out over a width; it sags a little in the middle where `sag` says so. */
const sheet = (w: number, pts: [z: number, y: number, sag?: number][], nx = 1) => {
  let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return surfaceGeo(nx, pts.length - 1, (u, v) => { const [z, y, sag = 0] = pts[Math.round(v * (pts.length - 1))]; return [(u - 0.5) * w, y - sag * Math.sin(u * Math.PI), z]; }, [w, L]);
};
/** The bead chain or cord at the side that works a blind. */
function chain(g: Parent, x: number, y: number, z: number, len: number) {
  const m = paint('#e6e3dc', 0.5);
  for (const s of [-1, 1]) rod(g, [x, y, z + s * 0.006], [x, y - len, z + s * 0.006], 0.0014, m);
  add(g, new THREE.TorusGeometry(0.006, 0.0014, 5, 10, Math.PI), m, x, y - len, z, Math.PI, Math.PI / 2);
}

/** Roman blind: flat when it is down, soft folds over each other where it is pulled up. */
export function romanBlind(p: Piece) {
  const { w, d, f, h } = p, g = sub(p.g, 0, f.z ?? 0.84, 0), m = flatCloth(p), zb = -d / 2, fold = 0.2;
  board(g, w, 0.032, 0.026, m, 0, h - 0.032, zb + 0.013, 'x', 0.003);
  const all = Math.max(1, Math.round(h / fold)), up = Math.min(all, Math.round((1 - closedOf(f)) * all * 0.86)), z0 = zb + 0.029;
  const tier = 0.045, low = Math.max(0, h * (1 - (all - up) / all) - up * tier - fold * 0.5 * Math.min(1, up)); // bottom of the lowest fold
  const flat = low + up * tier + (up ? fold * 0.5 : 0), pts: [number, number, number?][] = [[z0, h]];
  // the flat part, with a seam where each rod is sewn in
  const seams = Math.max(1, Math.round((h - flat) / fold));
  for (let i = 0; i < seams; i++) {
    const a = h - ((h - flat) * i) / seams, b = h - ((h - flat) * (i + 1)) / seams;
    pts.push([z0 + 0.004, a - (a - b) * 0.35], [z0 + 0.005, a - (a - b) * 0.75], [z0 + 0.0015, b + 0.004], [z0 - 0.001, b]);
  }
  const most = d - 0.034;
  for (let i = 0; i < up; i++) {
    // each fold hangs out over the one below it
    const b = low + (up - 1 - i) * tier, out = z0 + most * (0.5 + (0.5 * (up - i)) / up), sag = 0.01;
    pts.push([out * 0.4 + z0 * 0.6, b + fold * 0.42, sag * 0.3], [out, b + fold * 0.24, sag * 0.7], [out + 0.001, b + 0.02, sag], [out - 0.006, b + 0.004, sag], [out - 0.014, b, sag], [z0 + 0.004, b + 0.03, sag * 0.6]);
  }
  add(g, sheet(w - 0.004, pts, 12), m);
  if (!up) board(g, w - 0.004, 0.03, 0.008, m, 0, 0, z0 + 0.003, 'x', 0.003);
  chain(g, w / 2 - 0.02, h - 0.03, zb + 0.034, Math.min(0.9, h * 0.65));
}

/** Roller blind: the cloth on its tube, a weighted bar below, a chain at the side. */
export function rollerBlind(p: Piece) {
  const { w, d, f, h } = p, g = sub(p.g, 0, f.z ?? 0.84, 0), m = flatCloth(p), c = closedOf(f), white = paint('#efede8', 0.4), alu = metal('#cfd2d4', 0.35);
  const R = Math.min(d * 0.42, 0.016 + 0.007 * Math.sqrt((1 - c) * h)), y = h - d * 0.45, z = -d / 2 + d * 0.47, bottom = Math.max(0.012, (y - 0.1) * (1 - c));
  for (const s of [-1, 1]) { board(g, 0.004, d * 0.88, d * 0.9, white, s * (w / 2 - 0.002), h - d * 0.88, -d / 2 + d * 0.45, 'y', 0.0015); drum(g, 0.017, 0.012, white, s * (w / 2 - 0.01), y, z, 'x', 24); }
  drum(g, R, w - 0.034, m, 0, y, z, 'x', 28);
  drum(g, 0.0125, w - 0.026, alu, 0, y, z, 'x', 20);
  // it comes off the back of the roll, close to the window
  add(g, sheet(w - 0.036, [[z - R, y], [z - R - 0.0005, (y + bottom) / 2], [z - R, bottom]]), m);
  board(g, w - 0.036, 0.024, 0.009, alu, 0, bottom - 0.012, z - R, 'x', 0.004);
  for (const s of [-1, 1]) board(g, 0.003, 0.025, 0.01, white, s * (w / 2 - 0.0175), bottom - 0.0125, z - R, 'y', 0.001);
  chain(g, w / 2 - 0.01, y, z + 0.016, Math.min(0.9, h * 0.65));
}

/** A slat with soft edges, along x: `chord` wide, `t` thick, bowed up by `bow`. */
function slatGeo(len: number, chord: number, t: number, bow: number) {
  const n = 4, top: [number, number][] = [], a = chord / 2;
  for (let i = 0; i <= n; i++) { const q = -1 + (2 * i) / n; top.push([q * a, bow * (1 - q * q) + (Math.abs(q) === 1 ? 0 : t / 2)]); }
  const ringed = [...top, ...top.slice(1, -1).reverse().map(([z, y]): [number, number] => [z, y - t]), top[0]];
  return surfaceGeo(1, ringed.length - 1, (u, v) => { const [z, y] = ringed[Math.round(v * (ringed.length - 1))]; return [(u - 0.5) * len, y, z]; }, [0.1, chord * 2]);
}
/** Slats need the grain along their length: texture coordinates in metres, V along x. */
function grained(geo: THREE.BufferGeometry, seed: number) {
  const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getZ(i) + seed * 0.137, pos.getX(i) + seed * 0.71);
  return geo;
}
/** Venetian blind: slats on ladders of cord, tilted, and stacked at the bottom when it is pulled up. */
export function venetianBlind(p: Piece) {
  const { w, d, f, h } = p, g = sub(p.g, 0, f.z ?? 0.84, 0), m = skin(() => paint('#f0ede6', 0.42)), wood = f.mat === 'oak' || f.mat === 'walnut' || f.mat === 'black-oak' || f.mat === 'white-oak';
  const chord = Math.min(0.05, d - 0.016), pitch = chord * 0.86, z = -d / 2 + d * 0.5, head = 0.045, n = Math.max(3, Math.floor((h - head - 0.03) / pitch));
  board(g, w, head, Math.min(d - 0.004, 0.056), m, 0, h - head, z, 'x', 0.002);
  const c = closedOf(f), hung = Math.round(n * c), stackT = wood ? 0.0042 : 0.0026, bottom = (h - head - 0.03 - n * pitch * c - (n - hung) * stackT), yb = Math.max(0, bottom);
  board(g, w - 0.01, 0.016, chord, m, 0, yb, z, 'x', 0.004);
  const t = wood ? 0.003 : 0.0011, bow = wood ? 0 : 0.0035, a = tiltOf(f), parts: THREE.BufferGeometry[] = [];
  const slat = (y: number, tilt: number, i: number) => { const s = grained(slatGeo(w - 0.01, chord, t, bow), i); s.rotateX(tilt); s.translate(0, y, z); parts.push(s); };
  for (let i = 0; i < n - hung; i++) slat(yb + 0.018 + i * stackT, 0, i);
  const from = yb + 0.018 + (n - hung) * stackT, to = h - head - 0.012;
  for (let i = 0; i < hung; i++) slat(to - ((to - from) * i) / Math.max(1, hung) - pitch * 0.3, a, i + 31);
  add(g, merge(parts), m);
  // the ladders, the cords and the wand that turns the slats
  const cord = wood && f.mat !== 'white-oak' ? paint('#6b5c4c', 0.9) : paint('#e9e6df', 0.9), k = Math.max(2, Math.round(w / 0.55));
  for (let i = 0; i < k; i++) { const x = -w / 2 + 0.13 + ((w - 0.26) * i) / (k - 1); for (const s of [-1, 1]) board(g, 0.003, h - head - yb, 0.0012, cord, x, yb, z + s * (Math.cos(a) * chord / 2 + 0.0025), 'y', 0.0004); }
  rod(g, [-w / 2 + 0.05, h - head, d / 2 - 0.006], [-w / 2 + 0.05, h - head - Math.min(0.7, h * 0.5), d / 2 - 0.004], 0.003, m);
  for (const s of [0, 0.008]) rod(g, [w / 2 - 0.05 + s, h - head, d / 2 - 0.005], [w / 2 - 0.05 + s, h - head - Math.min(0.8, h * 0.6) - s * 4, d / 2 - 0.004], 0.0011, cord);
}

/** Pleated blind: small sharp folds between two slim rails. */
export function pleatedBlind(p: Piece) {
  const { w, d, f, h } = p, g = sub(p.g, 0, f.z ?? 0.84, 0), m = flatCloth(p), rail = paint('#f3f1ec', 0.4), z = 0, deep = Math.min(0.026, d * 0.5);
  const n = Math.max(6, Math.round(h / 0.032)), c = closedOf(f), body = Math.max(n * 0.0028, (h - 0.044) * c), bottom = h - 0.022 - body - 0.02;
  board(g, w, 0.022, 0.034, rail, 0, h - 0.022, z, 'x', 0.003);
  board(g, w - 0.004, 0.02, 0.03, rail, 0, bottom, z, 'x', 0.005);
  board(g, 0.07, 0.007, 0.012, rail, 0, bottom + 0.004, z + 0.02, 'x', 0.002);
  // every face of a fold has its own shade
  const y0 = bottom + 0.02, faces: THREE.BufferGeometry[] = [], wd = w - 0.012;
  for (let i = 0; i < n * 2; i++) faces.push(sheet(wd, [[(i % 2 ? 1 : -1) * deep / 2, y0 + (body * (i + 1)) / (n * 2)], [(i % 2 ? -1 : 1) * deep / 2, y0 + (body * i) / (n * 2)]]));
  add(g, merge(faces), m);
  for (const s of [-1, 1]) { rod(g, [s * (w / 2 - 0.12), h, z], [s * (w / 2 - 0.12), 0, z], 0.0009, rail); board(g, 0.03, h - 0.02, 0.004, rail, s * (w / 2 - 0.006), 0, -d / 2 + 0.002, 'y', 0.001); }
}

/** Vertical blind: hanging strips that turn, with a weight and a fine chain at the foot. */
export function verticalBlind(p: Piece) {
  const { w, d, f, h } = p, g = sub(p.g, 0, f.z ?? 0.02, 0), m = flatCloth(p), white = paint('#f0eee9', 0.42), chord = Math.min(0.089, d * 0.88), a = tiltOf(f), top = h - 0.055;
  board(g, w, 0.032, 0.04, white, 0, h - 0.032, 0, 'x', 0.003);
  const xs = slatPlaces(f, w), strips: THREE.BufferGeometry[] = [], foot = (x: number, s: number): [number, number, number] => [x + s * Math.sin(a) * chord * 0.45, 0.035, s * Math.cos(a) * chord * 0.45];
  for (const x of xs) {
    const bowed = surfaceGeo(4, 1, (u, v) => [0.005 * (1 - (2 * u - 1) ** 2), v * top, (u - 0.5) * chord], [chord, top]);
    bowed.rotateY(a); bowed.translate(x, 0, 0); strips.push(bowed);
    const lead = board(g, 0.003, 0.03, chord * 0.94, white, x, 0.004, 0, 'z', 0.001); lead.rotation.y = a;
    board(g, 0.004, 0.026, 0.014, white, x, top - 0.003, 0, 'y', 0.001).rotation.y = a;
  }
  add(g, merge(strips), m);
  for (const s of [-1, 1]) for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] < 0.2) {
    const [x0, y, z0] = foot(xs[i - 1], s), [x1] = foot(xs[i], s);
    add(g, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0, y, z0), new THREE.Vector3((x0 + x1) / 2, y - 0.02, z0), new THREE.Vector3(x1, y, z0)), 4, 0.0009, 3), white);
  }
  const x = sideOfDrape(f) === 'right' ? w / 2 - 0.03 : -w / 2 + 0.03;
  chain(g, x, h - 0.03, d / 2 - 0.012, Math.min(1.3, h * 0.6));
}
