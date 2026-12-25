import * as THREE from 'three';
import { elevation, PLAN, type Piece } from './piece';
import {
  accentOr, add, skin, topOf, surface, ball, bar, blackMetal, board, boxGeo, brass, ceramic, chrome, clay, disc, drum, dyed, fabric, glass, glassDark, legs, loft, marble, metal, own, paint, picture,
  plastic, rng, rod, roundRect, slab, soft, sub, surfaceGeo, tint, turned, upholstery, wf, wicker, type Mat, type Parent,
} from './kit';
import { cushionGeo } from './cloth';
import { fluted } from './shelving';
import { books, bowl, candle, fig, handle, knob, mug, pillow, screen, shadeRing, shelfPlant, stack, tableLamp, throwOver, twigs, vase } from './decor';
import { thing } from './styling';

/** The cord sewn into the seams of upholstery: a shade darker than its cover. */
export const cord = (m: Mat): Mat => (m.userData.color ? paint(tint(m.userData.color, -0.35), 0.9) : m);

/** Seam cord around the top or bottom edge of a cushion. */
export function piping(g: Parent, w: number, d: number, r: number, y: number, m: Mat, x: number, z: number) {
  const pts = roundRect(w, d, r).getPoints(6).slice(0, -1).map((p) => [p.x + x, y, p.y + z]);
  bar(g, pts, 0.0045, cord(m), { closed: true, seg: 48, round: 4 });
}

/** A seat cushion w × d with its cord, its middle at (x, z) and its underside at y. */
export function seatCushion(g: Parent, w: number, d: number, m: Mat, x: number, y: number, z: number, seed: number) {
  soft(g, w - 0.008, 0.16, d, m, x, y, z, { r: 0.045, puff: [0.002, 0.026, 0.014], wrinkle: m.name === 'leather' ? 0.007 : 0.005, scale: 6, seed, step: 0.04 });
  for (const e of [0.15, 0.012]) piping(g, w - 0.03, d - 0.016, 0.034, y + e, m, x, z);
}
/** A loose back cushion, a little slumped, standing on a seat at height y. */
export function backCushion(g: Parent, w: number, m: Mat, x: number, y: number, z: number, seed: number) {
  const b = sub(g, x, y, z); b.rotation.x = -0.2;
  // a cover filled with down: puckered at the seam, fuller below
  const { geo, seam } = cushionGeo(w - 0.004, 0.47, 0.24, seed, 0.18, 0.62, 'back');
  add(b, geo, m, 0, 0.215, 0.01);
  bar(b, seam.map((p) => [p[0], p[1] + 0.215, p[2] + 0.01]), 0.0035, cord(m), { closed: true, seg: 56, round: 4 });
}
/** Colours of the two scatter cushions on a sofa in colour `col`; the second is also its throw's. */
export function sofaAccents(col: string): [string, string] {
  const accents = ['#e4dccb', '#c98f3a', '#4d7267', '#b0563c'], c1 = accentOr(accents[(col.charCodeAt(1) + col.charCodeAt(3)) % 4]);
  return [c1, accentOr('') ? tint(c1, 0.45) : '#ddd4c4'];
}

export function sofa({ g, w, d, col }: Piece, seats?: number, bed = false) {
  const m = skin(() => upholstery(col));
  const n = seats ?? (w > 2.3 ? 3 : 2), aw = Math.min(0.17, w * 0.09), lh = 0.13;
  legs(g, w, d, lh, wf('walnut'), { r: 0.021, r1: 0.013, inset: 0.09, splay: 0.12 });
  soft(g, w - 0.03, 0.17, d - 0.05, m, 0, lh, -0.005, { r: 0.03, puff: [0, 0, 0.004] });
  for (const s of [-1, 1]) {
    soft(g, aw, 0.44, d - 0.01, m, s * (w / 2 - aw / 2), lh + 0.02, 0, { r: 0.055, puff: [0.008, 0.012, 0.008], wrinkle: 0.003, scale: 7 });
    piping(g, aw - 0.07, d - 0.08, 0.02, lh + 0.452, m, s * (w / 2 - aw / 2), 0);
  }
  soft(g, w - aw * 2 + 0.03, 0.56, 0.19, m, 0, lh + 0.05, -d / 2 + 0.1, { r: 0.06, puff: [0, 0.01, 0.012], wrinkle: 0.003 });
  const inner = w - aw * 2, cw = inner / n, sd = d - 0.2, y1 = lh + 0.16;
  for (let i = 0; i < n; i++) {
    const x = -inner / 2 + cw * (i + 0.5);
    seatCushion(g, cw, sd, m, x, y1, 0.1, i * 3 + 1);
    backCushion(g, cw, m, x, y1 + 0.155, -d / 2 + 0.265, i * 5 + 2);
  }
  if (bed) { // a pull-out front with a fabric loop
    board(g, inner - 0.02, 0.008, 0.01, paint(tint(col, -0.5), 0.9), 0, lh + 0.09, d / 2 - 0.024);
    bar(g, [[-0.05, lh + 0.05, d / 2 - 0.02], [0, lh + 0.03, d / 2 + 0.012], [0.05, lh + 0.05, d / 2 - 0.02]], 0.006, fabric(tint(col, -0.3)));
  }
  const [c1, c2] = sofaAccents(col);
  pillow(g, 0.46, 0.44, 0.17, fabric(c1), -w / 2 + aw + 0.27, y1 + 0.17, -d / 2 + 0.44, -0.36, 0.22, 2, true);
  pillow(g, 0.5, 0.32, 0.14, fabric(c2, 'knit'), w / 2 - aw - 0.3, y1 + 0.17, -d / 2 + 0.44, -0.36, -0.2, 5);
  // a throw over the right arm and seat
  throwOver(g, 0.24, d * 0.42, lh + 0.478, w / 2 - aw / 2, 0.1, fabric(c2, 'knit'), { r: 0.2, l: 0.1 }, 6);
}

export function armchair({ g, w, d, col }: Piece) {
  // a round shell of bouclé wrapping a deep seat, on a turned oak ring of legs
  const m = skin(() => fabric(col, 'boucle')), rx = w / 2 - 0.07, rz = d / 2 - 0.07;
  legs(g, w * 0.78, d * 0.78, 0.17, wf('oak'), { r: 0.021, r1: 0.014, inset: 0.05, splay: 0.14 });
  loft(g, [{ y: 0.15, w: w - 0.16, d: d - 0.16 }, { y: 0.17, w: w - 0.1, d: d - 0.1 }, { y: 0.27, w: w - 0.08, d: d - 0.08 }, { y: 0.31, w: w - 0.16, d: d - 0.16 }], m, 0, 0, 0, { n: 2.6 });
  // back and arms in one sweep: fat at the back, lower and rounded off at the front
  const A0 = -0.62, A1 = Math.PI + 0.62, N = 44, K = 16;
  add(g, surfaceGeo(N, K, (u, v) => {
    const a = A0 + (A1 - A0) * u, back = Math.max(0, Math.sin(a)) ** 1.2, end = Math.min(1, Math.min(u, 1 - u) * 14) ** 0.5;
    const t = (0.066 + back * 0.012) * end, h = (0.19 + back * 0.2) * (0.55 + 0.45 * end), q = v * Math.PI * 2, e = 0.72;
    const ox = Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** e * t, oy = Math.sign(Math.sin(q)) * Math.abs(Math.sin(q)) ** e * h / 2;
    const r = 1 + (oy / h) * 0.1 * back;
    return [-Math.cos(a) * (rx * r + ox), 0.2 + h / 2 + oy + 0.02, -Math.sin(a) * (rz * r + ox)];
  }, [2, 0.8]), m);
  loft(g, [{ y: 0, w: w - 0.24, d: d - 0.22 }, { y: 0.02, w: w - 0.2, d: d - 0.18 }, { y: 0.09, w: w - 0.18, d: d - 0.16 }, { y: 0.135, w: w - 0.24, d: d - 0.22 }, { y: 0.152, w: w - 0.42, d: d - 0.4 }, { y: 0.158, w: 0.1, d: 0.1 }], m, 0, 0.29, 0.035, { n: 2.5 });
  pillow(g, 0.4, 0.28, 0.13, fabric(accentOr('#c0a27a')), 0.03, 0.44, -d / 2 + 0.24, -0.3, 0.12, 3, true);
}

/** An open wooden armchair with a loose leather seat and back. */
export function loungeChair({ g, w, d, h, col }: Piece) {
  const m = skin(() => upholstery(col)), oak = wf('walnut'), X = w / 2 - 0.028, iw = w - 0.13, armY = 0.55;
  for (const s of [-1, 1]) {
    // front leg straight, back leg raked; both thickest where the rail meets them
    bar(g, [[s * X, 0, d / 2 - 0.05], [s * X, 0.3, d / 2 - 0.075], [s * X, armY + 0.004, d / 2 - 0.085]], (t) => 0.013 + 0.009 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5), oak, { seg: 14, round: 12 });
    bar(g, [[s * X, 0, -d / 2 + 0.035], [s * X, 0.27, -d / 2 + 0.125], [s * X, armY - 0.03, -d / 2 + 0.17]], (t) => 0.013 + 0.009 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5), oak, { seg: 14, round: 12 });
    // the arm: broad in front, narrowing and dipping to the back
    add(g, boxGeo(0.06, 0.024, d - 0.14, { r: 0.011, grain: 'z', step: 0.04, warp: (p) => { const t = p.z / (d - 0.14) + 0.5; p.x *= 0.72 + 0.42 * t; p.y += -0.03 * (1 - t) ** 1.5 + 0.006 * Math.sin(t * Math.PI); } }), oak, s * X, armY + 0.008, 0.03);
    add(g, boxGeo(0.022, 0.05, d - 0.26, { r: 0.007, grain: 'z' }), oak, s * (X - 0.004), 0.285, 0.012, -0.09);
  }
  board(g, iw + 0.07, 0.05, 0.022, oak, 0, 0.29, d / 2 - 0.074, 'x', 0.007);
  board(g, iw + 0.07, 0.045, 0.022, oak, 0, 0.235, -d / 2 + 0.122, 'x', 0.007);
  // seat, sloping to the back
  const seat = sub(g, 0, 0.305, 0.045); seat.rotation.x = -0.1;
  board(seat, iw, 0.012, d - 0.2, oak, 0, 0, 0);
  soft(seat, iw, 0.095, d - 0.17, m, 0, 0.012, 0.01, { r: 0.034, puff: [0.002, 0.016, 0.006], wrinkle: 0.004, scale: 7, seed: 3, step: 0.035 });
  for (const y of [0.1, 0.02]) piping(seat, iw - 0.018, d - 0.186, 0.03, y, m, 0, 0.01);
  // back: a frame with slats behind a leather cushion, its top rail showing
  const bh = h - 0.33, back = sub(g, 0, 0.33, -d / 2 + 0.165); back.rotation.x = -0.3;
  for (const s of [-1, 1]) bar(back, [[s * (iw / 2 - 0.012), -0.05, -0.03], [s * (iw / 2 - 0.012), bh * 0.6, -0.034], [s * (iw / 2 - 0.02), bh, -0.045]], (t) => 0.014 - 0.003 * t, oak, { seg: 12, round: 10 });
  for (let i = 0; i < 3; i++) add(back, boxGeo(iw - 0.02, 0.036, 0.012, { r: 0.005, grain: 'x' }), oak, 0, bh * (0.2 + i * 0.26), -0.034);
  add(back, boxGeo(iw + 0.05, 0.055, 0.024, { r: 0.01, grain: 'x', step: 0.04, warp: (p) => { p.z -= 0.022 * (1 - (p.x / (iw / 2)) ** 2); p.y += 0.008 * (1 - (p.x / (iw / 2)) ** 2); } }), oak, 0, bh, -0.032);
  add(back, boxGeo(iw - 0.03, bh - 0.03, 0.085, { r: 0.036, puff: [0, 0.004, 0.018], wrinkle: 0.005, scale: 7, seed: 8, step: 0.035, warp: (p) => { p.z += Math.max(0, -p.y) * 0.06; } }), m, 0, bh / 2 + 0.005, 0.02);
}

export function tray(g: Parent, x: number, y: number, z: number, r: number) {
  if (!thing(g, 'tray', x, y, z, r)) return;
  turned(g, [[0, 0], [r, 0], [r + 0.003, 0.004], [r + 0.003, 0.018], [r - 0.002, 0.018], [r - 0.003, 0.006], [0, 0.006]], blackMetal(), x, y, z, 48);
  candle(g, x - r * 0.35, y + 0.006, z - r * 0.2, 0.09);
  candle(g, x - r * 0.05, y + 0.006, z - r * 0.5, 0.14);
  mug(g, x + r * 0.4, y + 0.006, z + r * 0.3, '#d8cdb9', 0.4);
}

export function coffeeTable({ g, w, d }: Piece) {
  slab(g, roundRect(w, d, Math.min(0.09, d * 0.16)), 0.026, topOf(), 0.394, 0.007);
  slab(g, roundRect(w - 0.12, d - 0.12, 0.06), 0.016, wf('oak'), 0.15, 0.004);
  legs(g, w, d, 0.395, wf('oak'), { r: 0.02, r1: 0.013, inset: 0.075, splay: 0.07 });
  stack(g, -w * 0.24, 0.42, -d * 0.05, 3, 4, 0.27, 0.2);
  tray(g, w * 0.2, 0.42, 0, Math.min(0.15, d * 0.27));
  stack(g, w * 0.12, 0.166, 0, 2, 9, 0.28, 0.21);
}
/** An oval top with a soft rim on two fluted drums. */
export function coffeeOval({ g, w, d, h, f }: Piece) {
  const m = wf('walnut'), t = 0.045, R = Math.min(d * 0.25, w * 0.17), oval = new THREE.Shape();
  oval.absellipse(0, 0, w / 2, d / 2, 0, Math.PI * 2, false, 0);
  slab(g, oval, t, topOf('walnut'), h - t, 0.016, { curve: 48 });
  for (const s of [-1, 1]) fluted(g, R, h - t, m, s * w * 0.21, 0, 0, Math.round(R * 190));
  if (f.bare) return;
  const pile = stack(g, -w * 0.2, h, d * 0.06, 2, 14, 0.27, 0.2); bowl(g, 0.065, 0.045, brass(), -w * 0.2, pile, d * 0.06);
  vase(g, w * 0.13, h, -d * 0.12, 0.2, clay('#d8cbb6'), 1.5); twigs(g, w * 0.13, h + 0.16, -d * 0.12, 0.34, 6);
}
export function coffeeRound({ g, w, d }: Piece) {
  const R = Math.min(w, d) / 2;
  slab(g, roundRect(R * 2, R * 2, R), 0.026, topOf(), 0.394, 0.009, { curve: 24 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    rod(g, [Math.cos(a) * R * 0.8, 0, Math.sin(a) * R * 0.8], [Math.cos(a) * R * 0.5, 0.395, Math.sin(a) * R * 0.5], 0.013, wf('oak'), 0.021);
  }
  bar(g, [0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return [Math.cos(a) * R * 0.56, 0.31, Math.sin(a) * R * 0.56]; }), 0.008, wf('oak'), { closed: true, seg: 48 });
  bowl(g, R * 0.32, 0.07, clay('#d9cdb8'), -R * 0.25, 0.42, R * 0.12);
  stack(g, R * 0.36, 0.42, -R * 0.1, 2, 3, 0.2, 0.15);
  vase(g, R * 0.05, 0.42, -R * 0.52, 0.17, ceramic('#b06a4c'));
  twigs(g, R * 0.05, 0.56, -R * 0.52, 0.2, 3);
}

export function rug({ g, f: item, w, d, col }: Piece) {
  const jute = item.mat === 'jute', cloth = (c: string) => (jute ? surface('jute', c) : fabric(c, 'wool'));
  // flat-woven field with a border and fringes at the short ends
  const long = w >= d, L = long ? w : d, S = long ? d : w, r = sub(g, 0, 0, 0, long ? 0 : Math.PI / 2);
  const f = Math.min(0.055, L * 0.04), body = L - 2 * f, bc = tint(col, -0.28), field = cloth(col);
  add(r, boxGeo(body, 0.011, S, { r: 0.004, warp: (p) => { p.y += p.y > 0 ? 0.0012 * Math.sin(p.x * 21) * Math.sin(p.z * 17) : 0; p.z += Math.sin(p.x * 9) * 0.0015; }, step: 0.09 }), field, 0, 0.0055, 0);
  const band = (bw: number, bd: number, x: number, z: number, m: Mat) => board(r, bw, 0.0016, bd, m, x, 0.0112, z, 'x', 0.0004);
  const b1 = cloth(bc), b2 = cloth(tint(col, 0.32));
  for (const s of [-1, 1]) {
    band(body - 0.16, 0.022, 0, s * (S / 2 - 0.1), b1); band(body - 0.26, 0.008, 0, s * (S / 2 - 0.14), b2);
    band(0.022, S - 0.178, s * (body / 2 - 0.09), 0, b1); band(0.008, S - 0.272, s * (body / 2 - 0.13), 0, b2);
  }
  // a quiet lattice of diamonds in the field
  const iw = body - 0.4, id = S - 0.4, nx = Math.max(2, Math.round(iw / 0.36)), nz = Math.max(2, Math.round(id / 0.36)), cx = iw / nx, cz = id / nz;
  if (iw > 0.4 && id > 0.4 && !jute) {
    const len = Math.hypot(cx, cz) / 2, geos: [number, number, number][] = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) geos.push([-iw / 2 + cx * (i + 0.5) + sx * cx / 4, -id / 2 + cz * (j + 0.5) + sz * cz / 4, sx * sz]);
    for (const [x, z, s] of geos) add(r, boxGeo(len + 0.006, 0.0014, 0.009, { r: 0.0004 }), b2, x, 0.0118, z, 0, s * Math.atan2(cz, cx), 0);
  }
  const q = rng(5), tuft = fabric(tint(col, 0.45), 'cotton');
  for (const s of [-1, 1]) for (let z = -S / 2 + 0.01; z < S / 2 - 0.006; z += 0.019) {
    const x = s * body / 2, k = (q() - 0.5) * 0.02;
    bar(r, [[x - s * 0.004, 0.006, z], [x + s * f * 0.5, 0.005, z + k * 0.5], [x + s * f * (0.85 + q() * 0.15), 0.003, z + k]], (t) => 0.0042 - t * 0.0014, tuft, { seg: 3, round: 4 });
  }
}
export function rugRound({ g, f, w, d, col }: Piece) {
  const cloth = (c: string) => (f.mat === 'jute' ? surface('jute', c) : fabric(c, 'wool'));
  const sx = 1, sz = d / w, r = sub(g); r.scale.set(sx, 1, sz);
  // braided rings, each a cord of its own
  const n = Math.max(6, Math.round(w / 2 / 0.05)), k = w / 2 / n, a = cloth(col), b = cloth(tint(col, 0.28)), c = cloth(tint(col, -0.25));
  for (let i = 0; i < n; i++) {
    const R = k * (i + 0.5), m = i === n - 2 || i === n - 5 ? c : i % 4 === 2 ? b : a;
    const t = new THREE.TorusGeometry(R, k * 0.56, 6, Math.max(16, Math.round(R * 90)));
    const uv = t.getAttribute('uv') as THREE.BufferAttribute;
    for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q) * Math.PI * 2 * R, uv.getY(q) * k * 3.5);
    add(r, t, m, 0, 0.004, 0, Math.PI / 2).scale.z = 0.26;
  }
  disc(r, k * 0.7, 0.008, a, 0, 0, 0, 16);
}

/** Low cabinet on legs with tambour or plain sliding fronts. */
function lowboard(g: Parent, w: number, d: number, y: number, h: number, body: Mat, doors: number, slats: boolean) {
  const t = 0.02;
  board(g, w, t, d, body, 0, y + h - t, 0); board(g, w, t, d, body, 0, y, 0);
  for (const s of [-1, 1]) board(g, t, h - 2 * t, d, body, s * (w / 2 - t / 2), y + t, 0, 'y');
  board(g, w - 2 * t, h - 2 * t, 0.008, body, 0, y + t, -d / 2 + 0.006, 'x');
  const iw = w - 2 * t, dw = iw / doors;
  for (let i = 0; i < doors; i++) {
    const x = -iw / 2 + dw * (i + 0.5), z = d / 2 - 0.03 - (i % 2) * 0.004;
    if (slats && i !== Math.floor(doors / 2)) {
      const n = Math.round(dw / 0.024), sw = dw / n;
      board(g, dw - 0.004, h - 2 * t - 0.004, 0.008, body, x, y + t + 0.002, z - 0.008, 'y');
      for (let k = 0; k < n; k++) add(g, boxGeo(sw - 0.005, h - 2 * t - 0.006, 0.014, { r: 0.0055, grain: 'y' }), body, x - dw / 2 + sw * (k + 0.5), y + h / 2, z);
    } else {
      board(g, dw - 0.005, h - 2 * t - 0.006, 0.018, body, x, y + t + 0.003, z, 'x', 0.002);
      if (!slats) knob(g, x + (i % 2 ? -1 : 1) * (dw / 2 - 0.05), y + h * 0.6, z + 0.009);
      else handle(g, 0.12, x, y + h - 0.075, z + 0.009, 'x', brass());
    }
  }
}
/** Television `w` wide on its two feet. */
export function tv(g: Parent, x: number, y: number, z: number, w: number) {
  if (!thing(g, 'tv', x, y, z, w)) return;
  for (const s of [-1, 1]) { const q = x + s * w * 0.36; bar(g, [[q, y + 0.003, z + 0.12], [q, y + 0.02, z], [q, y + 0.003, z - 0.1]], 0.006, blackMetal()); rod(g, [q, y + 0.01, z], [q, y + 0.08, z], 0.007, blackMetal()); }
  screen(g, w, w * 0.565, x, y + 0.06, z, 'tv');
}
export function soundbar(g: Parent, x: number, y: number, z: number, w: number) {
  if (thing(g, 'soundbar', x, y, z, w)) board(g, w, 0.055, 0.075, fabric('#2b2c2f'), x, y, z, 'x', 0.02);
}
export function tvUnit({ g, w, d }: Piece) {
  const m = wf('walnut'), y = 0.14, h = 0.36;
  legs(g, w, d, y, blackMetal(), { r: 0.012, r1: 0.009, inset: 0.07 });
  lowboard(g, w, d, y, h, m, 3, true);
  const tw = Math.min(1.45, w * 0.78), zt = -d / 2 + 0.16;
  tv(g, 0, 0.5, zt, tw);
  soundbar(g, 0, 0.5, d / 2 - 0.1, Math.min(0.8, w * 0.42));
  if (w > 1.5) {
    stack(g, w / 2 - 0.17, 0.5, 0.02, 2, 6, 0.21, 0.15);
    if ((w - tw) / 2 > 0.12) shelfPlant(g, -w / 2 + 0.12, 0.5, 0.02, 0.05, 5);
  }
}
export function sideboard({ g, w, d, f }: Piece) {
  const m = skin(() => (f.color ? dyed(f.color) : wf('walnut')));
  legs(g, w, d, 0.18, wf('walnut'), { r: 0.018, r1: 0.011, inset: 0.09, splay: 0.12 });
  lowboard(g, w, d, 0.18, 0.57, m, Math.max(2, Math.round(w / 0.53)), false);
  tableLamp(g, -w * 0.33, 0.75, -d * 0.06, 0.42);
  vase(g, w * 0.3, 0.75, -d * 0.08, 0.27, clay('#b98a6d'), 1.15); twigs(g, w * 0.3, 0.98, -d * 0.08, 0.36, 8);
  stack(g, w * 0.04, 0.75, 0.02, 3, 12, 0.27, 0.2);
  bowl(g, 0.085, 0.05, brass(), w * 0.17, 0.75, d * 0.12);
}

export function bookshelf({ g, w, d, h }: Piece) {
  const m = wf('oak'), t = 0.022, rows = Math.max(2, Math.round((h - 0.1) / 0.36)), rh = (h - 0.07 - t) / rows;
  for (const s of [-1, 1]) board(g, t, h, d, m, s * (w / 2 - t / 2), 0, 0, 'y');
  board(g, w - 2 * t, h - 0.06, 0.007, m, 0, 0.05, -d / 2 + 0.006, 'y');
  board(g, w - 2 * t, 0.05, 0.018, m, 0, 0, d / 2 - 0.03);
  const bays = Math.max(1, Math.round(w / 0.95)), iw = w - 2 * t, bw = iw / bays;
  for (let b = 1; b < bays; b++) board(g, t, h - 0.05, d - 0.01, m, -iw / 2 + bw * b, 0.05, 0, 'y');
  for (let i = 0; i <= rows; i++) {
    if (PLAN.on && i === rows) continue; // the plan looks down into the top shelf
    board(g, iw, t, d - 0.006, m, 0, 0.05 + i * rh, 0);
  }
  for (let b = 0; b < bays; b++) for (let i = 0; i < rows; i++) {
    const y = 0.05 + t + i * rh, x0 = -iw / 2 + bw * b + t, x1 = x0 + bw - 2 * t, k = (i * 2 + b) % 5, mid = (x0 + x1) / 2;
    const full = PLAN.on && i === rows - 1;
    if (full) books(g, x0, x1, y, 0.01, rh - t - 0.02, d - 0.03, 31 + b);
    else if (k === 0) { books(g, x0, mid + 0.06, y, 0.01, rh - t - 0.03, d - 0.03, 11 + i + b * 7); shelfPlant(g, x1 - 0.12, y, 0, 0.06, i + 4, '#ddd3c2'); }
    else if (k === 1) books(g, x0, x1 - 0.02, y, 0.01, rh - t - 0.03, d - 0.03, 23 + i + b * 5);
    else if (k === 2) { vase(g, x0 + 0.1, y, 0, 0.2, clay('#b98a6d')); stack(g, mid, y, 0.02, 4, i + 2, 0.22, 0.16); books(g, mid + 0.15, x1, y, 0.01, rh - t - 0.03, d - 0.03, 37 + i); }
    else if (k === 3) { books(g, x0 + 0.02, mid - 0.08, y, 0.01, rh - t - 0.03, d - 0.03, 41 + i); basket(g, x1 - 0.17, y, 0, Math.min(0.3, bw * 0.4), Math.min(0.17, rh * 0.55), d - 0.09); }
    else { books(g, x0, x0 + (x1 - x0) * 0.72, y, 0.01, rh - t - 0.03, d - 0.03, 53 + i); bowl(g, 0.075, 0.09, ceramic('#4d6670'), x1 - 0.11, y, 0); }
  }
  if (!PLAN.on && h < 2.3) { stack(g, -w * 0.25, h - 0.02 + 0.022, 0, 2, 8); vase(g, w * 0.28, h, 0, 0.2, ceramic('#e3ddd0')); }
}
export function basket(g: Parent, x: number, y: number, z: number, w: number, h: number, d: number) {
  if (!thing(g, 'basket', x, y, z, w, h, d)) return;
  loft(g, [{ y: 0.004, w: w * 0.88, d: d * 0.88 }, { y: h * 0.5, w: w * 0.97, d: d * 0.97 }, { y: h, w, d }, { y: h, w: w - 0.014, d: d - 0.014 }, { y: 0.012, w: w * 0.84, d: d * 0.84 }], wicker(), x, y, z, { n: 5, seg: 44 });
  const pts = roundRect(w - 0.006, d - 0.006, Math.min(w, d) * 0.22).getPoints(5).slice(0, -1).map((p) => [p.x + x, y + h, p.y + z]);
  bar(g, pts, 0.007, wicker(), { closed: true, seg: 60, round: 6 });
}

export const fire = () => picture('fire', 256, 256, (c) => {
  const bg = c.createRadialGradient(128, 190, 10, 128, 170, 170); bg.addColorStop(0, '#ffb347'); bg.addColorStop(0.35, '#c2410c'); bg.addColorStop(0.8, '#2a0d05'); bg.addColorStop(1, '#0c0503');
  c.fillStyle = bg; c.fillRect(0, 0, 256, 256);
  c.globalCompositeOperation = 'lighter';
  const r = rng(4);
  for (let i = 0; i < 46; i++) {
    const x = 50 + r() * 156, h = 40 + r() * 120 * (1 - Math.abs(x - 128) / 130), g = c.createLinearGradient(0, 220, 0, 220 - h);
    g.addColorStop(0, 'rgba(255,190,80,.5)'); g.addColorStop(0.6, 'rgba(255,110,20,.28)'); g.addColorStop(1, 'rgba(255,60,0,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(x - 9, 220); c.quadraticCurveTo(x - 14, 220 - h * 0.5, x + (r() - 0.5) * 20, 220 - h); c.quadraticCurveTo(x + 14, 220 - h * 0.5, x + 9, 220); c.fill();
  }
  c.globalCompositeOperation = 'source-over';
  for (const [x, y, a] of [[70, 214, -0.12], [120, 224, 0.1], [96, 200, 0.3]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#1d0f08'; c.fillRect(0, 0, 110, 20); c.fillStyle = 'rgba(255,120,30,.55)'; c.fillRect(4, 0, 100, 3); c.restore(); }
}, { emissive: '#ffffff', emissiveIntensity: 1.1, roughness: 0.2 });

export function woodStove({ g, w, d, floorHeight: H }: Piece) {
  const iron = skin(() => paint(own('#26272a'), 0.62)), R = Math.min(w, d) * 0.96;
  // glass plate on the floor, reaching out in front of the door
  slab(g, roundRect(w + 0.28, d + 0.32, 0.1, 0, 0.13), 0.006, glass('#bfd0d4', 0.35), 0, 0.001);
  loft(g, [{ y: 0.006, w: R * 0.72, d: R * 0.72 }, { y: 0.03, w: R * 0.72, d: R * 0.72 }, { y: 0.34, w: R * 0.72, d: R * 0.72 }], iron, 0, 0, 0, { n: 2.2 });
  loft(g, [{ y: 0.34, w: R * 0.94, d: R * 0.94 }, { y: 0.35, w: R, d: R }, { y: 1.0, w: R, d: R }, { y: 1.012, w: R * 0.96, d: R * 0.96 }], iron, 0, 0, 0, { n: 2.6, seg: 56 });
  loft(g, [{ y: 1.012, w: R * 1.02, d: R * 1.02 }, { y: 1.018, w: R * 1.05, d: R * 1.05 }, { y: 1.034, w: R * 1.05, d: R * 1.05 }, { y: 1.04, w: R * 1.02, d: R * 1.02 }], iron, 0, 0, 0, { n: 2.6, seg: 56 });
  // curved door with a window on the fire
  const cur = (k: number, y0: number, y1: number, r: number, m: Mat) => add(g, surfaceGeo(20, 1, (u, v) => { const a = Math.PI / 2 + k * (1 - u * 2), e = 2 / 2.6; return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * r, y0 + (y1 - y0) * v, Math.abs(Math.sin(a)) ** e * r]; }, [1, 1]), m);
  cur(0.75, 0.42, 0.95, R / 2 + 0.006, paint('#1c1d1f', 0.5));
  cur(0.62, 0.48, 0.9, R / 2 + 0.009, fire());
  rod(g, [R * 0.4, 0.55, R * 0.4], [R * 0.4, 0.83, R * 0.4], 0.008, metal('#aeb2b6', 0.3));
  const top = Math.max(1.2, PLAN.on ? 1.3 : H);
  disc(g, 0.075, top - 1.04, iron, 0, 1.04, -0.02, 32);
  disc(g, 0.083, 0.03, iron, 0, 1.04, -0.02, 32);
  if (!PLAN.on) disc(g, 0.11, 0.012, paint('#f2f0eb'), 0, H - 0.012, -0.02, 32);
}

export function radiator({ g, w, d, f }: Piece) {
  const z0 = elevation(f), h = 0.6, m = skin(() => paint(own('#f6f5f2'), 0.32)), zc = 0.008, dd = Math.max(0.05, d * 0.72);
  // panel radiator: ribbed face, grille on top, valve and pipes
  for (const z of [zc + dd / 2 - 0.008, zc - dd / 2 + 0.008]) {
    const n = Math.max(3, Math.round(w / 0.038));
    add(g, surfaceGeo(n * 4, 1, (u, v) => { const k = (u * n) % 1; return [-w / 2 + 0.01 + u * (w - 0.02), 0.03 + v * (h - 0.06), (z > zc ? 1 : -1) * (Math.min(1, Math.sin(k * Math.PI) * 2.2) * 0.007)]; }, [w, h]), m, 0, z0, z).rotation.set(0, 0, 0);
    board(g, w, h, 0.004, m, 0, z0, z - 0.004 * Math.sign(z - zc), 'x', 0.0015);
  }
  for (const s of [-1, 1]) board(g, 0.004, h, dd, m, s * (w / 2 - 0.002), z0, zc, 'y', 0.0015);
  for (let i = 0; i < Math.floor((w - 0.02) / 0.022); i++) board(g, 0.006, 0.006, dd - 0.016, m, -w / 2 + 0.018 + i * 0.022, z0 + h - 0.008, zc, 'x', 0.001);
  for (const x of [-w / 2 + 0.04, -w / 2 + 0.09]) rod(g, [x, 0, zc], [x, z0 + 0.02, zc], 0.0075, chrome());
  drum(g, 0.02, 0.06, plastic('#fafaf8'), w / 2 + 0.02, z0 + h - 0.06, zc, 'x', 24);
}

export function projector({ g, w, d, h, f, floorHeight: H }: Piece) {
  const ceil = f.kind === 'projector-ceiling', z0 = elevation(f), bh = Math.min(0.12, h), y = z0 + (ceil ? 0 : 0.012), bb = bh - 0.012;
  const body = plastic(own(ceil ? '#efede8' : '#dfe0e0')), dark = plastic('#17181a');
  if (ceil) {
    if (!PLAN.on) { rod(g, [0, y + bb, 0], [0, H, 0], 0.016, paint('#e4e2dd')); disc(g, 0.065, 0.014, paint('#e4e2dd'), 0, H - 0.014, 0); }
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rod(g, [0, y + bb + 0.03, 0], [sx * w * 0.3, y + bb, sz * d * 0.3], 0.004, paint('#c9c8c4'));
  } else for (const sx of [-1, 1]) for (const sz of [-1, 1]) disc(g, 0.012, 0.012, dark, sx * (w / 2 - 0.04), z0, sz * (d / 2 - 0.04), 16);
  add(g, boxGeo(w, bb, d, { r: Math.min(0.022, bb * 0.3) }), body, 0, y + bb / 2, 0);
  const lx = -w * 0.22, ly = y + bb / 2;
  drum(g, bb * 0.44, 0.02, dark, lx, ly, d / 2 + 0.004);
  drum(g, bb * 0.36, 0.022, metal('#8f9499', 0.25), lx, ly, d / 2 + 0.006);
  const lens = add(g, new THREE.SphereGeometry(bb * 0.3, 24, 12), glassDark(), lx, ly, d / 2 + 0.012); lens.scale.z = 0.35;
  for (let i = 0; i < 9; i++) board(g, w * 0.24, 0.0025, 0.002, dark, w * 0.24, y + bb * 0.22 + i * bb * 0.07, d / 2 + 0.0005, 'x', 0.0004);
  for (let i = 0; i < 4; i++) disc(g, 0.006, 0.002, dark, w * 0.12 + i * 0.022, y + bb, d * 0.2, 14);
  drum(g, 0.018, 0.01, dark, lx, y + bb - 0.004, d * 0.28, 'x');
}
export function projectorScreen({ g, w, d, h, f }: Piece) {
  const z0 = elevation(f), cd = Math.min(d, 0.1), zc = -d / 2 + cd / 2, m = plastic(own('#f1f0ec'));
  add(g, boxGeo(w, cd, cd, { r: 0.022 }), m, 0, z0 + cd / 2, zc);
  for (const s of [-1, 1]) add(g, boxGeo(0.018, cd + 0.006, cd + 0.006, { r: 0.022 }), plastic(own('#d9d8d3')), s * (w / 2 - 0.009), z0 + cd / 2, zc);
  if (f.down === false) return;
  const drop = Math.min(h, Math.max(0.3, z0 - 0.5)), fw = w - 0.08, black = paint('#121213', 0.95), z = zc + 0.004;
  const top = Math.min(0.3, drop * 0.25);
  const cloth = (x0: number, x1: number, y0: number, y1: number, k: Mat, dz: number) => add(g, surfaceGeo(8, 6, (u, v) => { const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * v; return [x, y, z + dz + Math.sin((x / fw) * Math.PI * 3) * 0.0015]; }, [1, 1]), k);
  const white = paint('#f7f7f4', 0.96);
  cloth(-fw / 2, fw / 2, z0 - drop, z0, white, 0);
  cloth(-fw / 2, fw / 2, z0 - top, z0 + 0.01, black, 0.0012); cloth(-fw / 2, fw / 2, z0 - drop, z0 - drop + 0.04, black, 0.0012);
  for (const s of [-1, 1]) cloth(Math.min(s * fw / 2, s * (fw / 2 - 0.04)), Math.max(s * fw / 2, s * (fw / 2 - 0.04)), z0 - drop, z0, black, 0.0012);
  drum(g, 0.012, fw + 0.02, m, 0, z0 - drop, z, 'x', 20);
}

export function floorLamp({ g, w, d }: Piece) {
  const R = Math.min(w, d) / 2;
  disc(g, Math.min(0.14, R * 0.75), 0.02, marble(), 0, 0, 0, 48);
  rod(g, [0, 0.02, 0], [0, 1.4, 0], 0.0085, brass());
  disc(g, 0.018, 0.03, brass(), 0, 0.02, 0, 24);
  shadeRing(g, 0, 1.3, 0, R * 0.74, R * 0.98, 0.28, own('#f1e7d5'));
  bar(g, [[0.05, 1.34, 0], [0.05, 1.24, 0.002], [0.05, 1.18, 0]], 0.0012, brass());
  ball(g, 0.006, brass(), 0.05, 1.18, 0);
}
export function plantPiece({ g, w, d, h }: Piece) { fig(g, Math.min(w, d) * 1.18, Math.max(0.6, h)); }
