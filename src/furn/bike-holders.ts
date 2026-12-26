// What stored bikes hang from and stand in: arms, shelves, pegs, hooks, wheel blocks, poles and hoists.
// Wall holders are built with the wall at z = 0, looking out along +z, x along the wall and y up from the floor.

import * as THREE from 'three';
import type { Holder } from '../bikes';
import { anodised, collar, satin } from './bike-parts';
import { PLAN } from './piece';
import { add, board, boxGeo, brass, clay, drum, fabric, fittings, leather, metal, paint, slabGeo, sub, tubeGeo, turned, wood, type Mat, type Parent } from './kit';

type P3 = [number, number, number];
/** Where a holder touches the frame: along the wall, the lower edge of the tube, its middle, and half its thickness. */
export interface Rest { x: number; under: number; mid: number; half: number }

const woodOf = (h: Holder) => wood(h.tone === 'walnut' ? 'walnut' : 'oak');
const metalOf = (h: Holder): Mat => fittings(() => (h.tone === 'brass' ? brass() : h.tone === 'white' ? satin('#efeeea', 0.45) : h.tone === 'steel' ? metal('#b9bdc1', 0.38) : satin('#36373a', 0.5)));
const rubber = () => paint('#2a2b2d', 0.9), tan = () => leather('#a5673a'), bolt = (h: Holder) => (h.tone === 'brass' ? brass() : h.tone === 'black' ? anodised('#4a4b4f', 0.35) : metal('#cfd2d5', 0.25));

/** A round bar bent through the points, with an even radius in every bend. */
function bent(g: Parent, pts: P3[], r: number, m: Mat, bend = 0.03) {
  const v = pts.map((p) => new THREE.Vector3(...p)), out: number[][] = [pts[0]];
  for (let i = 1; i < v.length - 1; i++) {
    const a = v[i - 1].clone().sub(v[i]), c = v[i + 1].clone().sub(v[i]), k = Math.min(bend, a.length() * 0.48, c.length() * 0.48);
    const p = v[i].clone().addScaledVector(a.normalize(), k), q = v[i].clone().addScaledVector(c.normalize(), k);
    for (let t = 0; t <= 8; t++) { const u = t / 8; out.push(p.clone().multiplyScalar((1 - u) ** 2).addScaledVector(v[i], 2 * u * (1 - u)).addScaledVector(q, u * u).toArray()); }
  }
  out.push(pts[pts.length - 1]);
  return add(g, tubeGeo(out, r, { straight: true, seg: out.length * 3, round: 16 }), m);
}
/** A sunk screw head with a hexagonal socket, on a surface facing +z. */
function screw(g: Parent, x: number, y: number, z: number, m: Mat, r = 0.0055) {
  drum(g, r, 0.0028, m, x, y, z + 0.001, 'z', 20); drum(g, r * 0.5, 0.0006, paint('#121315', 0.8), x, y, z + 0.0026, 'z', 6);
}
/** Leather wrapped round a straight bar, with its seam of stitches along the lower side. */
function wrap(g: Parent, a: P3, b: P3, r: number, m = tan()) {
  collar(g, a, b, r, m);
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), n = Math.max(3, Math.round(d.length() / 0.008)), thread = paint('#e6d8bd', 0.8);
  for (let i = 0; i < n; i++) { const p = A.clone().addScaledVector(d, (i + 0.5) / n), q = add(g, boxGeo(0.0045, 0.0012, 0.0011, { r: 0.0004 }), thread, p.x, p.y - r, p.z); q.rotation.y = 0.35; }
}
/** An outline with a rounded slot from the top, as a flat shape; `at` is the middle of the slot. */
function notched(w: number, y0: number, y1: number, at: number, half: number, floor: number, r = 0.012): THREE.Shape {
  const s = new THREE.Shape(), k = Math.min(half, 0.02);
  s.moveTo(0, y0); s.lineTo(w - r, y0); s.quadraticCurveTo(w, y0, w, y0 + r); s.lineTo(w, y1 - r); s.quadraticCurveTo(w, y1, w - r, y1);
  s.lineTo(at + half + 0.004, y1); s.quadraticCurveTo(at + half, y1, at + half, y1 - 0.004); s.lineTo(at + half, floor + k); s.quadraticCurveTo(at + half, floor, at + half - k, floor);
  s.lineTo(at - half + k, floor); s.quadraticCurveTo(at - half, floor, at - half, floor + k); s.lineTo(at - half, y1 - 0.004); s.quadraticCurveTo(at - half, y1, at - half - 0.004, y1);
  s.lineTo(0, y1); s.closePath();
  return s;
}
/** A slab with its outline standing up, its back at z. */
function stood(g: Parent, s: THREE.Shape, t: number, m: Mat, x: number, y: number, z: number, bevel = 0.003) { const k = add(g, slabGeo(s, t, Math.min(bevel, t / 4), { grain: 'x' }), m, x, y, z + t); k.rotation.x = -Math.PI / 2; return k; }
/** The same turned to stand out from the wall: the outline's x runs along +z, and x is its left side. */
function upright(g: Parent, s: THREE.Shape, t: number, m: Mat, x: number) { const k = sub(g, x); k.rotation.y = -Math.PI / 2; stood(k, s, t, m, 0, 0, -t, 0.0025); }

/** Holds a bike flat along the wall by its top tube. `out` is how far the middle of the frame is from the wall, H the ceiling. */
export function wallHolder(g: Parent, h: Holder, rests: [Rest, Rest], out: number, H: number) {
  const [a, b] = rests, mx = (a.x + b.x) / 2, m = metalOf(h);
  if (h.shape === 'pole') {
    const y = Math.min(a.under, b.under) - 0.05;
    pole(g, mx, 0.055, H, m, y);
    collar(g, [mx, y - 0.045, 0.055], [mx, y + 0.045, 0.055], 0.029, m); drum(g, 0.011, 0.02, rubber(), mx, y, 0.093, 'z', 20);
    add(g, boxGeo(b.x - a.x + 0.05, 0.032, 0.026, { r: 0.006 }), m, mx, y, 0.112);
    for (const r of rests) arm(g, h, m, r, 0.112, out, y);
    return;
  }
  if (h.shape === 'shelf') return shelf(g, h, rests, out);
  if (h.shape === 'pegs') {
    const y = (a.under + b.under) / 2 - 0.018, w = b.x - a.x + 0.13, wd = woodOf(h), th = Math.max(0.1, Math.abs(a.under - b.under) + 0.075);
    const s = new THREE.Shape(), k = Math.min(0.05, th / 2);
    s.moveTo(-w / 2 + k, -th / 2); s.lineTo(w / 2 - k, -th / 2); s.absarc(w / 2 - k, -th / 2 + k, k, -Math.PI / 2, 0, false); s.lineTo(w / 2, th / 2 - k); s.absarc(w / 2 - k, th / 2 - k, k, 0, Math.PI / 2, false);
    s.lineTo(-w / 2 + k, th / 2); s.absarc(-w / 2 + k, th / 2 - k, k, Math.PI / 2, Math.PI, false); s.lineTo(-w / 2, -th / 2 + k); s.absarc(-w / 2 + k, -th / 2 + k, k, Math.PI, Math.PI * 1.5, false);
    stood(g, s, 0.024, wd, mx, y, 0);
    for (const sx of [-1, 1]) screw(g, mx + sx * (w / 2 - 0.028), y, 0.024, brass(), 0.0048);
    for (const r of rests) {
      const py = r.under - 0.0205, L = out + r.half + 0.05;
      const p = turned(g, [[0, 0], [0.0165, 0], [0.0165, L - 0.03], [0.0165, L - 0.026], [0.023, L - 0.018], [0.0245, L - 0.008], [0.021, L - 0.001], [0, L]], wd, r.x, py, 0.022, 36); p.rotation.x = Math.PI / 2;
      wrap(g, [r.x, py, out - r.half - 0.028], [r.x, py, out + r.half + 0.012], 0.0195);
    }
    return;
  }
  if (h.shape === 'loop') {
    const y = Math.min(a.under, b.under), front = out + Math.max(a.half, b.half) + 0.055, r = 0.0068;
    bent(g, [[a.x, a.under - 0.0125, 0.004], [a.x, a.under - 0.0125, front - 0.03], [a.x, y + 0.012, front], [b.x, y + 0.012, front], [b.x, b.under - 0.0125, front - 0.03], [b.x, b.under - 0.0125, 0.004]], r, m, 0.022);
    for (const q of rests) {
      const py = q.under - 0.0125;
      turnedOut(g, [[0, 0], [0.031, 0], [0.031, 0.0045], [0.029, 0.0065], [0.012, 0.0075], [0.0105, 0.018], [0.0095, 0.02], [0, 0.02]], m, q.x, py);
      for (const s of [-1, 1]) screw(g, q.x + s * 0.0215, py, 0.0066, brass(), 0.0036);
      wrap(g, [q.x, py, out - q.half - 0.035], [q.x, py, out + q.half + 0.018], 0.0122);
    }
    return;
  }
  for (const r of rests) {
    const py = r.under - 0.018;
    add(g, boxGeo(0.052, 0.17, 0.005, { r: 0.0022 }), m, r.x, py - 0.03, 0.0025);
    for (const dy of [0.036, -0.096]) screw(g, r.x, py + dy, 0.005, bolt(h), 0.0065);
    // two ears and the pin on which the arm folds up
    for (const s of [-1, 1]) add(g, boxGeo(0.005, 0.044, 0.036, { r: 0.002 }), m, r.x + s * 0.0155, py - 0.004, 0.021);
    drum(g, 0.0062, 0.042, bolt(h), r.x, py, 0.026, 'x', 20);
    arm(g, h, m, r, 0.018, out);
  }
}
/** A turned shape whose axis points out from the wall. */
const turnedOut = (g: Parent, pts: [number, number][], m: Mat, x: number, y: number, z = 0, seg = 36) => { const k = turned(g, pts, m, x, y, z, seg); k.rotation.x = Math.PI / 2; return k; };

/** A steel arm under the frame, with a ribbed rubber sleeve and its end turned up. */
function arm(g: Parent, h: Holder, m: Mat, r: Rest, from: number, out: number, rise?: number) {
  const py = r.under - 0.018, end = out + r.half + 0.022, pts: P3[] = [[r.x, py, from], [r.x, py, end], [r.x, py + 0.05, end + 0.014]];
  if (rise !== undefined) pts.unshift([r.x, rise, from]), pts[1] = [r.x, rise + (py - rise) * 0.05, from + 0.04], pts.splice(2, 0, [r.x, py, out - r.half - 0.045]);
  bent(g, pts, 0.0095, m, 0.018);
  const z0 = out - r.half - 0.03, z1 = end - 0.014, soft = h.tone === 'white' ? paint('#9a9b9c', 0.9) : rubber();
  collar(g, [r.x, py, z0], [r.x, py, z1], 0.0165, soft);
  for (let z = z0 + 0.008; z < z1 - 0.004; z += 0.0085) add(g, new THREE.TorusGeometry(0.0165, 0.0014, 6, 24), soft, r.x, py, z);
  const cap = turned(g, [[0, 0], [0.0125, 0], [0.0128, 0.022], [0.0105, 0.028], [0, 0.0295]], soft, r.x, py + 0.026, end + 0.0075, 24); cap.rotation.x = 0.27;
}

/** A solid wooden box on the wall whose sides have a leather-lined slot for the frame; things can lie on top. */
function shelf(g: Parent, h: Holder, [a, b]: [Rest, Rest], out: number) {
  const wd = woodOf(h), t = 0.02, hi = Math.max(a.mid, b.mid) + 0.004, lo = Math.min(a.under, b.under) - 0.055, deep = out + Math.max(a.half, b.half) + 0.055, half = Math.max(a.half, b.half) + 0.007;
  const x0 = a.x - t / 2, x1 = b.x + t / 2, w = x1 - x0, mx = (x0 + x1) / 2;
  for (const r of [a, b]) {
    upright(g, notched(deep, lo, hi, out, half, r.under - 0.003), t, wd, r.x - t / 2);
    // leather in the slot
    const line = new THREE.Shape(), k = 0.012, y = r.under - 0.003, up = hi - 0.002, q = 0.003;
    line.moveTo(out - half, up); line.lineTo(out - half, y + k); line.quadraticCurveTo(out - half, y, out - half + k, y); line.lineTo(out + half - k, y); line.quadraticCurveTo(out + half, y, out + half, y + k); line.lineTo(out + half, up);
    line.lineTo(out + half - q, up); line.lineTo(out + half - q, y + k); line.quadraticCurveTo(out + half - q, y + q, out + half - k, y + q); line.lineTo(out - half + k, y + q); line.quadraticCurveTo(out - half + q, y + q, out - half + q, y + k); line.lineTo(out - half + q, up); line.closePath();
    upright(g, line, t + 0.004, tan(), r.x - t / 2 - 0.002);
  }
  const inner = w - 2 * t, back = out - half - 0.006, front = deep - out - half - 0.006;
  board(g, inner, t, back, wd, mx, hi - t, back / 2, 'x', 0.0025);
  board(g, inner, t, front, wd, mx, hi - t, deep - front / 2, 'x', 0.0025);
  board(g, inner, hi - lo - t, 0.016, wd, mx, lo, deep - 0.012, 'x', 0.0025);
  board(g, inner, t, deep - 0.02, wd, mx, lo, (deep - 0.02) / 2, 'x', 0.0025);
  board(g, inner, hi - lo - t, 0.014, wd, mx, lo, 0.007, 'x', 0.002);
}

/** A steel pole held between the floor and the ceiling by a spring, on rubber feet. Pictures show only the part round `y`. */
function pole(g: Parent, x: number, z: number, H: number, m: Mat, y: number) {
  if (PLAN.on) { collar(g, [x, y - 0.2, z], [x, y + 0.2, z], 0.019, m); return; }
  const foot: [number, number][] = [[0, 0], [0.047, 0], [0.049, 0.004], [0.048, 0.011], [0.026, 0.02], [0.022, 0.032], [0, 0.032]];
  turned(g, foot.map(([r, y]) => [r + (r ? 0.001 : 0), y * 0.3]), rubber(), x, 0, z, 40); turned(g, foot, m, x, 0.004, z, 40);
  const top = turned(g, foot, m, x, H - 0.004, z, 40); top.rotation.x = Math.PI; const pad = turned(g, foot.map(([r, y]) => [r + (r ? 0.001 : 0), y * 0.3]), rubber(), x, H, z, 40); pad.rotation.x = Math.PI;
  collar(g, [x, 0.03, z], [x, H - 0.3, z], 0.019, m); collar(g, [x, H - 0.3, z], [x, H - 0.03, z], 0.0155, metal('#b9bdc1', 0.3));
  collar(g, [x, H - 0.33, z], [x, H - 0.285, z], 0.024, m); for (let i = 0; i < 4; i++) add(g, new THREE.TorusGeometry(0.0242, 0.0012, 6, 28), rubber(), x, H - 0.323 + i * 0.01, z, Math.PI / 2);
}

/** Holds a bike by the front wheel, nose up. The rim's inner edge passes over (y, z); `rear` is the height at which the back tyre touches the wall. */
export function wheelHook(g: Parent, h: Holder, x: number, y: number, z: number, tyre: number, front: number, rear: number | null, H: number) {
  const m = metalOf(h), r = h.tone === 'brass' ? 0.0062 : 0.0068, soft = h.tone === 'brass' ? tan() : h.tone === 'white' ? paint('#9a9b9c', 0.9) : rubber(), cy = y - r - 0.0045, side = Math.max(0.05, tyre / 2 + 0.026);
  let face = 0;
  if (h.shape === 'plank') {
    const top = Math.max(y + 0.14, front + 0.1), low = rear === null ? y - 0.2 : rear - 0.13;
    face = 0.022; add(g, boxGeo(0.156, top - low, face, { r: 0.004, grain: 'y' }), woodOf(h), x, (top + low) / 2, face / 2);
    for (const yy of [top - 0.03, low + 0.03]) screw(g, x, yy, face, brass(), 0.0052);
  }
  if (h.shape === 'pole') {
    face = 0.05; pole(g, x, 0.03, H, m, cy);
    collar(g, [x, cy - 0.03, 0.03], [x, cy + 0.03, 0.03], 0.0275, m);
  }
  // where the tyres lean on the wall: a dished pad
  for (const at of rear === null ? [] : [front, rear]) {
    const w = tyre + 0.03, pad = h.tone === 'black' || h.tone === 'white' ? soft : tan();
    if (h.shape === 'hook' && h.tone === 'brass') { turnedOut(g, [[0, 0], [0.047, 0], [0.047, 0.003], [0.0455, 0.0042], [0, 0.0042]], pad, x, at); add(g, new THREE.TorusGeometry(0.0415, 0.0006, 5, 60), paint('#e6d8bd', 0.8), x, at, 0.0043); }
    else if (h.shape === 'plank') add(g, boxGeo(w, 0.15, 0.003, { r: 0.0012, grain: 'y' }), tan(), x, at, face + 0.0012);
    else { add(g, boxGeo(w + 0.012, 0.12, 0.004, { r: 0.0018 }), h.shape === 'pole' ? m : metalOf(h), x, at, face + 0.002); add(g, boxGeo(w, 0.105, 0.006, { r: 0.0025 }), soft, x, at, face + 0.005); for (const s of [-1, 1]) add(g, boxGeo(0.005, 0.105, 0.02, { r: 0.002 }), soft, x + s * (w / 2 - 0.0025), at, face + 0.011); }
  }
  // out beside the wheel, across between the spokes and up again
  const bx = x - side;
  if (h.tone === 'brass') { turnedOut(g, [[0, 0], [0.03, 0], [0.03, 0.0045], [0.028, 0.0065], [0.012, 0.0075], [0.01, 0.018], [0, 0.0185]], m, bx, cy); for (const s of [-1, 1]) screw(g, bx, cy + s * 0.0205, 0.0066, brass(), 0.0036); }
  else if (h.shape === 'hook') { add(g, boxGeo(0.046, 0.13, 0.005, { r: 0.0022 }), m, bx, cy - 0.005, 0.0025); for (const s of [-1, 1]) screw(g, bx, cy - 0.005 + s * 0.047, 0.005, bolt(h), 0.0062); }
  else if (h.shape === 'plank') { drum(g, 0.015, 0.005, m, x - 0.055, cy, face + 0.0025, 'z', 28); }
  const start = h.shape === 'plank' ? x - 0.055 : h.shape === 'pole' ? x - 0.02 : bx;
  const pts: P3[] = [[start, cy, h.shape === 'pole' ? 0.03 : face], [bx, cy, Math.max(face + 0.03, z * 0.45)], [bx, cy, z], [x + side - 0.008, cy, z], [x + side + 0.004, cy + 0.045, z]];
  bent(g, pts, r, m, 0.02);
  if (h.tone === 'brass') wrap(g, [bx + 0.02, cy, z], [x + side - 0.026, cy, z], r + 0.0042);
  else collar(g, [bx + 0.02, cy, z], [x + side - 0.026, cy, z], r + 0.0042, soft);
  const tip = turned(g, [[0, 0], [r + 0.003, 0], [r + 0.0033, 0.02], [r + 0.001, 0.0255], [0, 0.0265]], soft, x + side - 0.0035, cy + 0.0225, z, 20); tip.rotation.z = -0.26;
}

/** Stand for one wheel, along x with the wheel's axle over the middle; R is the wheel's radius. */
export function wheelStand(g: Parent, h: Holder, R: number, tyre: number) {
  const half = tyre / 2 + 0.006;
  if (h.shape === 'block') {
    const m: Mat = h.tone === 'concrete' ? clay('#a9a7a2') : woodOf(h), L = 0.19, top = 0.135, wall = 0.036, soft = h.tone === 'concrete' ? rubber() : tan();
    // two cheeks with a sloping, rounded outline, and between them a floor that follows the tyre
    const cheek = () => { const s = new THREE.Shape(); s.moveTo(-L, 0); s.lineTo(L, 0); s.lineTo(L, 0.028); s.quadraticCurveTo(L - 0.004, 0.05, L - 0.03, 0.062); s.quadraticCurveTo(0.075, top, 0, top); s.quadraticCurveTo(-0.075, top, -L + 0.03, 0.062); s.quadraticCurveTo(-L + 0.004, 0.05, -L, 0.028); s.closePath(); return s; };
    for (const s of [-1, 1]) stood(g, cheek(), wall, m, 0, 0, s > 0 ? half : -half - wall, 0.004);
    const bed = new THREE.Shape(), x1 = L - 0.012, lie = 0.004, Q = R + lie, y = (x: number) => R + lie - Math.sqrt(Q * Q - x * x) - lie + 0.001;
    bed.moveTo(-x1, 0.0005); bed.lineTo(x1, 0.0005); for (let i = 0; i <= 24; i++) { const x = x1 - (i / 24) * 2 * x1; bed.lineTo(x, Math.max(0.0015, Math.min(0.05, y(x)))); } bed.closePath();
    stood(g, bed, half * 2, soft, 0, 0, -half, 0.0004);
    if (h.tone !== 'concrete') for (const x of [-0.11, 0.11]) for (const s of [-1, 1]) drum(g, 0.007, 0.0016, wood(h.tone === 'walnut' ? 'oak' : 'walnut'), x, 0.034, s * (half + wall), 'z', 24);
    return;
  }
  const m = metalOf(h), r = 0.0062, w = half + r, W = 0.13, x0 = -0.22, x1 = 0.22;
  // two feet across, joined by a bar on each side; the hoops lean to the tyre at both ends
  for (const x of [x0, x1]) { bent(g, [[x, r, -W], [x, r, W]], r, m); for (const s of [-1, 1]) collar(g, [x, r, s * (W - 0.012)], [x, r, s * (W + 0.004)], r + 0.0028, rubber()); }
  for (const s of [-1, 1]) {
    bent(g, [[x0, r, s * (w + 0.012)], [x0 + 0.028, 0.3, s * w], [x0 + 0.1, 0.375, s * w], [0.1, 0.2, s * w], [x1, r, s * (w + 0.012)]], r, m, 0.055);
    bent(g, [[x0, r, s * (w + 0.012)], [x1, r, s * (w + 0.012)]], r * 0.8, m);
  }
  for (const [x, y] of [[x0 + 0.017, 0.19], [0.155, 0.112]]) bent(g, [[x, y, -w], [x, y, w]], r * 0.8, m);
}

/** Hangs a bike upside down from the ceiling by its rims. `at` are the places along x; y the rims' inner edge; L how long the rail is. */
export function ceilingHolder(g: Parent, h: Holder, at: number[], y: number, tyre: number, H: number, L: number) {
  const m = metalOf(h), side = tyre / 2 + 0.024, r = 0.0062, mx = (at[0] + at[at.length - 1]) / 2;
  const hang = (x: number, top: number, mm: Mat, soft: Mat) => {
    const cy = y - r - 0.0045;
    bent(g, [[x, top, -side * 0.4], [x, Math.max(cy + 0.05, top - 0.05), -side], [x, cy, -side], [x, cy, side - 0.006], [x, cy + 0.045, side + 0.006]], r, mm, 0.018);
    collar(g, [x, cy, -side + 0.018], [x, cy, side - 0.022], r + 0.004, soft);
  };
  if (h.shape === 'beam') {
    const wd = woodOf(h); add(g, boxGeo(L, 0.05, 0.09, { r: 0.005, grain: 'x' }), wd, mx, H - 0.025, 0);
    for (const s of [-1, 1]) { drum(g, 0.007, 0.0016, wd, mx + s * (L / 2 - 0.12), H - 0.025, 0.0455, 'z', 24); }
    for (const x of at) { collar(g, [x, H - 0.0535, 0], [x, H - 0.05, 0], 0.024, brass()); hang(x, H - 0.05, brass(), tan()); }
    return;
  }
  if (h.shape === 'hook') {
    for (const x of at) { const p = turned(g, [[0, 0], [0.036, 0], [0.036, 0.004], [0.033, 0.0065], [0.012, 0.008], [0.0105, 0.02], [0, 0.0205]], m, x, H, 0, 36); p.rotation.x = Math.PI; hang(x, H - 0.012, m, h.tone === 'white' ? paint('#9a9b9c', 0.9) : rubber()); }
    return;
  }
  // a steel rail with two double pulleys; the rope runs over them and to a cleat on the last one
  const rope = fabric('#e8e2d0', 'cotton'), dark = satin('#3a3b3e', 0.5), py = H - 0.075, hy = Math.min(y + 0.05, py - 0.06);
  add(g, boxGeo(L, 0.008, 0.044, { r: 0.002 }), m, mx, H - 0.004, 0); for (const s of [-1, 1]) add(g, boxGeo(L, 0.02, 0.004, { r: 0.0015 }), m, mx, H - 0.012, s * 0.02);
  for (const x of at) {
    for (const s of [-1, 1]) add(g, boxGeo(0.05, 0.085, 0.003, { r: 0.001 }), m, x, H - 0.05, s * 0.017);
    const wheel = (px: number, yy: number) => { for (const s of [-1, 1]) drum(g, 0.024, 0.003, dark, px, yy, s * 0.0065, 'z', 32); drum(g, 0.0185, 0.012, dark, px, yy, 0, 'z', 32); drum(g, 0.0045, 0.044, metal('#cfd2d5', 0.25), px, yy, 0, 'z', 16); };
    wheel(x, py); for (const s of [-1, 1]) bent(g, [[x + s * 0.0195, py, 0], [x + s * 0.012, hy + 0.012, 0]], 0.0032, rope);
    add(g, boxGeo(0.034, 0.03, 0.02, { r: 0.004 }), dark, x, hy, 0);
    hang(x, hy, m, rubber());
  }
  const [p, q] = [at[0], at[at.length - 1]]; bent(g, [[p, py + 0.0195, 0], [q, py + 0.0195, 0]], 0.0032, rope);
  // the end of the rope, tied off
  const ex = q + 0.0195, ey = PLAN.on ? y - 0.1 : Math.max(1.35, y - 0.75); bent(g, [[ex, py, 0.004], [ex + 0.012, (py + ey) / 2, 0.012], [ex + 0.004, ey + 0.05, 0.01]], 0.0032, rope, 0.2);
  add(g, new THREE.SphereGeometry(0.008, 14, 10), rope, ex + 0.004, ey + 0.05, 0.01);
}
