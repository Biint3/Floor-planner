import * as THREE from 'three';
import { bedWallParts, chairGapOf } from '../furniture';
import { PLAN, type Piece } from './piece';
import {
  accentOr, add, skin, topOf, ball, bar, blackMetal, board, boxGeo, brass, ceramic, chrome, clay, disc, dyed, drapeGeo, drum, fabric, glow, legs, metal, paint, plastic, rod, roundRect, shellGeo, slab, slabGeo, soft, sub, tint,
  matKey, turned, wf, wood, type Mat, type Parent,
} from './kit';
import { books, candle, clothesRail, folded, handle, knob, mug, pillow, print, screen, shelfPlant, stack, tableLamp, throwOver, vase } from './decor';
import { thing } from './styling';
import { tagChair } from './dining';

/** Mattress, duvet, pillows and throw on a base whose top is at y; head at -z. */
function bedding(g: Parent, w: number, d: number, y: number, col: string, double: boolean, headZ: number, rich = true) {
  const white = fabric('#f5f2eb', 'cotton'), z0 = headZ, len = d / 2 - headZ;
  soft(g, w - 0.05, 0.21, len - 0.04, fabric('#fbfaf7', 'cotton'), 0, y, z0 + len / 2 - 0.01, { r: 0.045, puff: [0.004, 0.006, 0.004] });
  const top = y + 0.212, dl = len * 0.7, zc = d / 2 - dl / 2 - 0.015;
  // duvet: a thick filled layer that falls over the sides and foot in soft folds
  add(g, drapeGeo(w - 0.015, dl - 0.01, { l: 0.2, r: 0.2, f: 0.2 }, { fold: 0.012, r: 0.07, wrinkle: 0.012, seed: 8, step: 0.045 }), white, 0, top + 0.085, zc);
  board(g, w - 0.09, 0.05, 0.04, white, 0, top + 0.005, zc - dl / 2 + 0.05, 'x', 0.018);
  // turned-back edge showing the lining
  add(g, boxGeo(w + 0.012, 0.045, 0.27, { r: 0.021, puff: [0, 0.012, 0.004], wrinkle: 0.008, scale: 5, step: 0.04, seed: 9 }), fabric(tint(col, 0.72), 'cotton'), 0, top + 0.112, zc - dl / 2 + 0.13);
  // throw in the plan colour across the foot
  const td = len * 0.27;
  throwOver(g, w + 0.045, td, top + 0.128, 0, d / 2 - td / 2 - 0.09, fabric(col, 'knit'), { l: 0.24, r: 0.24 }, 2);
  // pillows lean on the headboard, cushions in front of them
  const pw = double ? Math.min(0.72, (w - 0.12) / 2) : w - 0.2, xs = double ? [-(w / 4), w / 4] : [0];
  xs.forEach((x, i) => {
    pillow(g, pw, 0.48, 0.2, fabric('#f8f6f1', 'cotton'), x, top - 0.015, z0 + 0.19, -0.62, (i ? -1 : 1) * 0.03, i * 3 + 2);
    pillow(g, pw * 0.96, 0.44, 0.18, fabric(tint(col, 0.72), 'cotton'), x * 0.98, top - 0.005, z0 + 0.33, -0.78, (i ? 1 : -1) * 0.04, i * 5 + 4);
  });
  if (!rich) return;
  const a = accentOr(tint(col, 0.35));
  if (double) pillow(g, 0.46, 0.44, 0.17, fabric(a), 0.05, top + 0.005, z0 + 0.5, -0.8, 0.06, 7, true);
  pillow(g, Math.min(0.62, w * 0.55), 0.29, 0.14, fabric('#d9cfbd', 'boucle'), double ? -0.04 : 0, top + 0.01, z0 + (double ? 0.64 : 0.52), -0.85, -0.05, 11);
}

export function bed({ g, w, d, col }: Piece, double: boolean) {
  const m = wf('oak'), hb = 0.085;
  legs(g, w - 0.06, d - 0.1, 0.13, m, { r: 0.026, r1: 0.019, inset: 0.08 });
  // side rails and foot
  for (const s of [-1, 1]) board(g, 0.026, 0.16, d - hb, m, s * (w / 2 - 0.013), 0.13, hb / 2, 'z', 0.005);
  board(g, w, 0.16, 0.026, m, 0, 0.13, d / 2 - 0.013, 'x', 0.005);
  board(g, w - 0.05, 0.03, d - hb - 0.03, paint('#cdbfa6', 0.9), 0, 0.2, hb / 2);
  // channelled headboard
  const hw = w + 0.01, n = Math.max(4, Math.round(hw / 0.17)), cloth = fabric('#cfc5b4'), H = 0.98;
  board(g, hw - 0.02, H - 0.03, 0.03, cloth, 0, 0.06, -d / 2 + 0.016, 'y', 0.01);
  for (let i = 0; i < n; i++) soft(g, hw / n - 0.002, H - 0.08, 0.06, cloth, -hw / 2 + (hw / n) * (i + 0.5), 0.1, -d / 2 + 0.05, { r: 0.028, puff: [0, 0.004, 0.012], step: 0.09 });
  bedding(g, w, d, 0.235, col, double, -d / 2 + hb);
}

export function bunkBed({ g, f, w, d, h, col }: Piece) {
  const m = wf('light'), P = 0.055;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) board(g, P, h, P, m, sx * (w / 2 - P / 2), 0, sz * (d / 2 - P / 2), 'y', 0.007);
  const accents = [f.mat || col === '#c8a36e' ? '#5f7f99' : col, '#c07a4f'];
  [0.2, h - 0.48].forEach((y, i) => {
    for (const s of [-1, 1]) board(g, 0.028, 0.13, d - 2 * P, m, s * (w / 2 - 0.02), y, 0, 'z', 0.004);
    for (const s of [-1, 1]) board(g, w - 2 * P, 0.13, 0.028, m, 0, y, s * (d / 2 - 0.028), 'x', 0.004);
    for (let k = 0; k < 11; k++) board(g, w - 0.06, 0.014, 0.07, m, 0, y + 0.03, -d / 2 + 0.14 + (k * (d - 0.28)) / 10);
    const iw = w - 0.09, id = d - 0.13, b = sub(g, 0, y + 0.045, 0), my = 0.13, white = fabric('#f7f4ee', 'cotton');
    soft(b, iw, my, id, fabric('#fbfaf7', 'cotton'), 0, 0, 0, { r: 0.035, puff: [0, 0.004, 0] });
    add(b, boxGeo(iw - 0.01, 0.07, id * 0.68, { r: 0.034, puff: [0, 0.022, 0], wrinkle: 0.016, scale: 4, step: 0.045, seed: i * 4 + 2 }), white, 0, my + 0.034, id * 0.15);
    soft(b, iw + 0.005, 0.03, id * 0.24, fabric(accents[i], 'knit'), 0, my + 0.07, id * 0.34, { r: 0.014, puff: [0, 0.014, 0], wrinkle: 0.008, step: 0.04 });
    pillow(b, iw - 0.12, 0.4, 0.15, white, 0, my - 0.055, -id / 2 + 0.24, -1.32, 0.04, 3 + i);
    pillow(b, 0.32, 0.3, 0.12, fabric(tint(accents[i], 0.3)), 0.12, my + 0.05, -id / 2 + 0.33, -1.0, 0.2, 6 + i, true);
  });
  // guard rails and ladder
  for (const y of [h - 0.2, h - 0.075]) {
    board(g, 0.02, 0.06, d - 2 * P, m, -w / 2 + 0.016, y, 0, 'z', 0.004);
    board(g, 0.02, 0.06, d - 2 * P - 0.45, m, w / 2 - 0.016, y, -0.225, 'z', 0.004);
    for (const s of [-1, 1]) board(g, w - 2 * P, 0.06, 0.02, m, 0, y, s * (d / 2 - 0.024), 'x', 0.004);
  }
  board(g, 0.026, 0.26, 0.05, m, w / 2 - 0.018, h - 0.27, d / 2 - 0.5, 'y');
  for (const z of [d / 2 - 0.46, d / 2 - 0.1]) board(g, 0.024, h - 0.1, 0.045, m, w / 2 + 0.014, 0, z, 'y', 0.006);
  for (let y = 0.24; y < h - 0.35; y += 0.24) rod(g, [w / 2 + 0.014, y, d / 2 - 0.46], [w / 2 + 0.014, y, d / 2 - 0.1], 0.015, m);
}

export function nightstand({ g, w, d, h }: Piece) {
  const m = wf('oak'), y0 = 0.15, bh = h - y0, t = 0.018;
  legs(g, w, d, y0, m, { r: 0.017, r1: 0.011, inset: 0.045, splay: 0.1 });
  slab(g, roundRect(w, d, 0.02), 0.02, m, h - 0.02, 0.005);
  board(g, w - 0.01, t, d - 0.01, m, 0, y0, 0);
  for (const s of [-1, 1]) board(g, t, bh - 0.03, d - 0.01, m, s * (w / 2 - 0.005 - t / 2), y0 + t / 2, 0, 'y');
  board(g, w - 0.04, bh - 0.04, 0.01, m, 0, y0 + 0.01, -d / 2 + 0.012);
  board(g, w - 0.05, bh * 0.42, 0.018, m, 0, h - 0.025 - bh * 0.42, d / 2 - 0.016); knob(g, 0, h - 0.025 - bh * 0.21, d / 2 - 0.007);
  board(g, w - 0.05, bh * 0.42, d - 0.05, m, 0, h - 0.025 - bh * 0.42, -0.02);
  stack(g, -0.02, y0 + t, 0.02, 2, 5, Math.min(0.22, w - 0.12), 0.16);
  tableLamp(g, -w * 0.1, h, -d * 0.12, 0.38);
  stack(g, w * 0.2, h, d * 0.24, 2, 7, 0.15, 0.11);
}

export function wardrobe({ g, w, d, h, f, floorHeight }: Piece) {
  const H = PLAN.on ? 1.72 : Math.min(h, floorHeight - 0.1), n = Math.max(1, Math.round(w / 0.5)), dw = w / n;
  const body = skin(() => (f.color ? dyed(f.color) : paint('#e6e2d9', 0.5))), front = skin(() => (f.color ? dyed(f.color) : paint('#f0ede6', 0.42))), t = 0.02;
  board(g, w - 0.02, 0.07, d - 0.08, paint('#cfc9bd', 0.6), 0, 0, -0.03);
  for (const s of [-1, 1]) board(g, t, H - 0.07, d - 0.024, body, s * (w / 2 - t / 2), 0.07, -0.012, 'y', 0.002);
  board(g, w, H - 0.07, 0.01, body, 0, 0.07, -d / 2 + 0.005); board(g, w, t, d - 0.024, body, 0, 0.07, -0.012);
  if (!PLAN.on) board(g, w, t, d - 0.024, body, 0, H - t, -0.012, 'x', 0.002);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + dw * (i + 0.5), fh = H - 0.075, y = 0.072, fw = dw - 0.004;
    // framed door around a recessed panel
    board(g, fw, fh, 0.012, front, x, y, d / 2 - 0.018, 'y', 0.0015);
    const st = Math.min(0.075, fw * 0.17), z = d / 2 - 0.006;
    for (const s of [-1, 1]) board(g, st, fh, 0.012, front, x + s * (fw / 2 - st / 2), y, z, 'y', 0.003);
    for (const yy of [y, y + fh * 0.4, y + fh - st]) board(g, fw - 2 * st + 0.004, st, 0.0118, front, x, yy, z, 'x', 0.003);
    const side = n === 1 ? 1 : i % 2 ? -1 : 1;
    if (PLAN.on) knob(g, x + side * (fw / 2 - st / 2), y + fh * 0.5, d / 2, brass(), 0.013);
    else handle(g, 0.18, x + side * (fw / 2 - st / 2), y + fh * 0.5, d / 2, 'y', brass());
  }
  if (!PLAN.on) return;
  // seen from above: clothes on the rail, and a shelf bay when it is wide
  const inner = w - 2 * t, bay = w > 1.45 ? Math.min(0.5, inner * 0.3) : 0, x0 = -inner / 2, x1 = inner / 2 - bay;
  board(g, inner, 0.02, d - 0.05, wood('light'), 0, 0.24, -0.01);
  clothesRail(g, x0, x1, H - 0.1, -0.012, 1.1, Math.round(w * 10), Math.min(0.46, d - 0.12));
  if (!bay) return;
  board(g, 0.018, H - 0.1, d - 0.04, body, x1, 0.09, -0.012, 'y');
  board(g, bay - 0.01, 0.018, d - 0.05, body, x1 + bay / 2, H - 0.42, -0.012);
  [['#e8e1d2', '#5c7288'], ['#b0563f', '#8a9a86']].forEach((r, a) => r.forEach((c, b) => folded(g, Math.min(0.24, bay * 0.46) - 0.01, d * 0.36, 0.17 - b * 0.03, fabric(c, 'knit'), x1 + bay * (a ? 0.74 : 0.27), H - 0.4, (b ? 1 : -1) * d * 0.2 - 0.02, 4)));
}

/** Small oval brass tray. */
export function salver(g: Parent, x: number, y: number, z: number) {
  if (thing(g, 'salver', x, y, z)) add(g, slabGeo(roundRect(0.26, 0.16, 0.08), 0.012, 0.004), brass(), x, y, z);
}
export function dresser({ g, w, d, h, f }: Piece) {
  const m = skin(() => (f.color ? dyed(f.color) : wf('oak'))), y0 = 0.14, bh = h - y0, rows = Math.max(2, Math.round(bh / 0.24)), cols = w > 0.95 ? 2 : 1;
  legs(g, w, d, y0, wf(f.color ? 'oak' : 'oak'), { r: 0.02, r1: 0.013, inset: 0.07, splay: 0.1 });
  slab(g, roundRect(w, d, 0.012), 0.022, m, h - 0.022, 0.005);
  board(g, w - 0.012, bh - 0.022, d - 0.03, m, 0, y0, -0.012, 'x', 0.003);
  const iw = w - 0.03, rh = (bh - 0.03) / rows;
  for (let r = 0; r < rows; r++) {
    const c = r === rows - 1 ? cols : 1;
    for (let i = 0; i < c; i++) {
      const fw = iw / c - 0.005, x = -iw / 2 + (iw / c) * (i + 0.5), y = y0 + 0.006 + r * rh;
      board(g, fw, rh - 0.006, 0.019, m, x, y, d / 2 - 0.018, 'x', 0.003);
      const ks = c === 1 && fw > 0.6 ? [-fw * 0.27, fw * 0.27] : [0];
      for (const k of ks) knob(g, x + k, y + rh / 2, d / 2 - 0.009);
    }
  }
  tableLamp(g, -w * 0.32, h, -d * 0.05, 0.36, clay('#c08a68'));
  salver(g, w * 0.16, h, d * 0.12);
  candle(g, w * 0.11, h + 0.012, d * 0.12, 0.07); vase(g, w * 0.21, h + 0.012, d * 0.1, 0.13, ceramic('#51666f'), 0.8);
  shelfPlant(g, w * 0.36, h, -d * 0.1, 0.06, 9);
  stack(g, -w * 0.02, h, -d * 0.12, 2, 14, 0.22, 0.16);
}

/** Swivel task chair: mesh back, padded seat, arm rests, five castors. Back at -z. */
export function taskChair(g: Parent, w: number, col: string, cloth: THREE.Material = fabric(col)) {
  const k = w / 0.6, m = plastic('#1f2023'), al = metal('#c9ccd0', 0.22);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, c = Math.sin(a), s = Math.cos(a), R = 0.285 * k;
    bar(g, [[c * 0.03, 0.105, s * 0.03], [c * R * 0.55, 0.09, s * R * 0.55], [c * R, 0.066, s * R]], (t) => 0.018 - t * 0.006, al, { seg: 8, round: 8 });
    for (const o of [-1, 1]) { const q = drum(g, 0.026, 0.016, m, c * R + s * o * 0.013, 0.026, s * R - c * o * 0.013, 'x', 20); q.rotation.y = a; }
  }
  disc(g, 0.03, 0.07, m, 0, 0.09, 0, 24); disc(g, 0.024, 0.16, m, 0, 0.15, 0, 24); disc(g, 0.014, 0.14, chrome(), 0, 0.28, 0, 20);
  board(g, 0.2, 0.035, 0.24, m, 0, 0.405, -0.02, 'x', 0.012);
  soft(g, 0.49 * k, 0.075, 0.47 * k, cloth, 0, 0.44, 0.02, { r: 0.034, puff: [0.012, 0.012, 0.016], step: 0.04, warp: (p) => { const z = p.z / 0.24; if (z > 0.5) p.y -= (z - 0.5) ** 2 * 0.1; p.x *= 1 - 0.09 * Math.max(0, -z); p.y += (p.x / 0.25) ** 2 * 0.012; } });
  bar(g, [[0, 0.41, -0.1], [0, 0.43, -0.27 * k], [0, 0.56, -0.315 * k], [0, 0.76, -0.3 * k]], 0.017, m, { seg: 20 });
  // curved back
  add(g, shellGeo(14, 12, 0.026, (u, v) => {
    const a = u * 2 - 1, y = 0.56 + v * 0.44, ww = 0.225 * k * (1 - 0.16 * (v * 2 - 1) ** 2 - (v > 0.85 ? (v - 0.85) ** 2 * 5 : 0));
    return [a * ww, y, -0.275 * k + a * a * 0.055 - Math.sin(v * Math.PI) * -0.022 - v * 0.035];
  }, [0.45, 0.44]), cloth);
  for (const s of [-1, 1]) {
    bar(g, [[s * 0.12, 0.42, 0], [s * 0.27 * k, 0.45, 0], [s * 0.285 * k, 0.55, -0.01], [s * 0.28 * k, 0.635, 0]], 0.0115, m, { seg: 16 });
    soft(g, 0.07, 0.026, 0.23, m, s * 0.28 * k, 0.635, 0.02, { r: 0.012, puff: [0, 0.003, 0.004] });
  }
}
export function officeChair({ g, w, col }: Piece) { taskChair(g, w, col, skin(() => fabric(col))); }

export function desk({ g, w, d, f }: Piece) {
  const m = wf('light'), y = 0.722, ml = blackMetal();
  slab(g, roundRect(w, d, 0.02), 0.026, topOf('light'), y, 0.006);
  for (const s of [-1, 1]) {
    // a bent steel frame at each end
    const x = s * (w / 2 - 0.07);
    bar(g, [[x, 0.012, -d / 2 + 0.05], [x, y - 0.012, -d / 2 + 0.05], [x, y - 0.012, d / 2 - 0.05], [x, 0.012, d / 2 - 0.05]], 0.012, ml, { straight: true, seg: 36, round: 10 });
    for (const z of [-1, 1]) ball(g, 0.0125, ml, x, y - 0.012, z * (d / 2 - 0.05));
  }
  rod(g, [-w / 2 + 0.07, y - 0.03, -d / 2 + 0.05], [w / 2 - 0.07, y - 0.03, -d / 2 + 0.05], 0.012, ml);
  if (w > 1.15) { board(g, 0.36, 0.1, d - 0.16, m, w / 2 - 0.28, y - 0.102, 0, 'x', 0.003); board(g, 0.355, 0.092, 0.016, m, w / 2 - 0.28, y - 0.098, d / 2 - 0.074); knob(g, w / 2 - 0.28, y - 0.052, d / 2 - 0.066); }
  const Y = y + 0.026, zs = -d / 2 + 0.16;
  monitor(g, 0, Y, zs);
  keyboard(g, 0.06, Y, 0.09);
  mug(g, -0.29, Y, 0.02, '#c98f6a', 2.6);
  if (w > 1.1) {
    lampArm(g, -w / 2 + 0.13, Y, -d / 2 + 0.13);
    notebook(sub(g, w / 2 - 0.16, Y, 0.06, -0.12), 0, 0, 0);
    shelfPlant(g, w / 2 - 0.13, Y, -d / 2 + 0.13, 0.05, 2);
  }
  const c = new THREE.Group(); taskChair(c, 0.6, '#3b3d41');
  c.position.z = d / 2 + chairGapOf(f); c.rotation.y = Math.PI;
  tagChair(c, 0, c.position.z, Math.PI);
  g.add(c);
}
export function monitor(g: Parent, x: number, y: number, z: number) {
  if (!thing(g, 'monitor', x, y, z)) return;
  const m = metal('#c3c6ca', 0.3);
  slab(g, roundRect(0.24, 0.17, 0.03), 0.007, m, y, 0.002).position.set(x, y, z);
  rod(g, [x, y, z - 0.03], [x, y + 0.22, z - 0.03], 0.013, m);
  screen(g, 0.62, 0.355, x, y + 0.12, z, 'desk');
}
/** Keyboard with its keys and a mouse on a felt mat. */
export function keyboard(g: Parent, x: number, y: number, z: number) {
  if (!thing(g, 'keyboard', x, y, z)) return;
  const k = x - 0.06, key = plastic('#fafafa');
  board(g, 0.72, 0.0025, 0.3, fabric('#8b8578', 'wool'), x, y, z, 'x', 0.001);
  add(g, boxGeo(0.36, 0.01, 0.115, { r: 0.004 }), metal('#d5d7da', 0.4), k, y + 0.0075, z);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) {
    if (r === 4 && c > 3 && c < 9) { if (c === 4) board(g, 0.115, 0.004, 0.017, key, k - 0.018, y + 0.012, z + 0.042, 'x', 0.001); continue; }
    board(g, 0.0205, 0.004, 0.017, key, k - 0.162 + c * 0.0249, y + 0.012, z - 0.042 + r * 0.021, 'x', 0.001);
  }
  ball(g, 0.03, key, k + 0.27, y + 0.004, z + 0.01).scale.set(0.95, 0.62, 1.75);
}
export function notebook(g: Parent, x: number, y: number, z: number, m: Mat = paint('#33413d', 0.6)) {
  if (!thing(g, 'notebook', x, y, z, matKey(m))) return;
  board(g, 0.15, 0.013, 0.21, m, x, y, z, 'x', 0.003); rod(g, [x + 0.02, y + 0.018, z - 0.07], [x + 0.035, y + 0.018, z + 0.07], 0.004, brass());
}
/** Jointed desk lamp. */
export function lampArm(g: Parent, x: number, y: number, z: number) {
  if (!thing(g, 'arm-lamp', x, y, z)) return;
  const m = blackMetal();
  disc(g, 0.07, 0.014, m, x, y, z, 36);
  rod(g, [x, y + 0.01, z], [x - 0.03, y + 0.26, z - 0.02], 0.005, m); ball(g, 0.01, brass(), x - 0.03, y + 0.26, z - 0.02);
  rod(g, [x - 0.03, y + 0.26, z - 0.02], [x + 0.12, y + 0.4, z + 0.1], 0.005, m);
  const s = sub(g, x + 0.13, y + 0.4, z + 0.11, 0.8); s.rotation.set(0.35, 0.8, 0, 'YXZ');
  turned(s, [[0.012, 0.03], [0.022, 0.028], [0.034, -0.01], [0.062, -0.055], [0.06, -0.055], [0.03, -0.008], [0.012, 0.022]], m, 0, 0, 0, 32);
  ball(s, 0.02, glow('#ffe0a8', 1.4), 0, -0.03, 0);
}

export function bedWall({ g, w, d, col, floorHeight }: Piece) {
  const { sw, nw, bw } = bedWallParts(w), H = PLAN.on ? 1.72 : Math.min(2.4, floorHeight - 0.05), cd = 0.6, nd = 0.32, z0 = -d / 2;
  const m = wf('white-oak'), back = paint('#e6dfd2', 0.8), t = 0.02;
  for (const sx of [-1, 1]) {
    // tall wardrobes at both ends
    const cx = sx * (w / 2 - sw / 2), doors = sw > 0.55 ? 2 : 1, dw = sw / doors, zc = z0 + cd / 2;
    board(g, sw - 0.01, 0.06, cd - 0.05, paint('#bfb19a', 0.7), cx, 0, zc - 0.025);
    for (const s of [-1, 1]) board(g, t, H - 0.06, cd - 0.022, m, cx + s * (sw / 2 - t / 2), 0.06, zc - 0.011, 'y');
    board(g, sw, H - 0.06, 0.01, m, cx, 0.06, z0 + 0.005, 'y'); board(g, sw, t, cd - 0.022, m, cx, 0.06, zc - 0.011);
    if (!PLAN.on) board(g, sw, t, cd - 0.022, m, cx, H - t, zc - 0.011);
    const split = PLAN.on ? H : H - 0.5;
    for (let i = 0; i < doors; i++) {
      const x = cx - sw / 2 + dw * (i + 0.5), hx = x + (doors === 2 ? (i === 0 ? 1 : -1) : -sx) * (dw / 2 - 0.035), zf = z0 + cd;
      board(g, dw - 0.004, split - 0.068, 0.02, m, x, 0.064, zf - 0.01, 'y', 0.002); handle(g, 0.4, hx, 1.0, zf, 'y', brass());
      if (!PLAN.on) { board(g, dw - 0.004, H - split - 0.004, 0.02, m, x, split + 0.002, zf - 0.01, 'y', 0.002); handle(g, 0.12, hx, split + 0.11, zf, 'y', brass()); }
    }
    if (PLAN.on) clothesRail(g, cx - sw / 2 + t, cx + sw / 2 - t, H - 0.1, zc - 0.012, 1.05, sx > 0 ? 6 : 3, 0.45);
    // lit niches with a floating nightstand
    const nx = sx * (w / 2 - sw - nw / 2);
    board(g, nw, H, 0.012, back, nx, 0, z0 + 0.006);
    for (const ex of [-1, 1]) board(g, 0.018, H - 0.5, nd, m, nx + ex * (nw / 2 - 0.009), 0.5, z0 + nd / 2, 'y');
    const shelves = PLAN.on ? [0.98] : [0.98, 1.36, 1.74];
    for (const y of shelves) { board(g, nw - 0.036, 0.02, nd - 0.02, m, nx, y, z0 + nd / 2); board(g, nw - 0.06, 0.006, 0.01, glow('#ffd79c', 1.5), nx, y - 0.006, z0 + nd - 0.05); }
    board(g, nw + 0.01, 0.2, 0.42, m, nx, 0.48, z0 + 0.21); board(g, nw - 0.004, 0.17, 0.012, m, nx, 0.495, z0 + 0.426); knob(g, nx, 0.58, z0 + 0.432);
    vase(g, nx - 0.03, 1.0, z0 + 0.16, 0.18, ceramic('#d8cfbd')); 
    if (sx < 0) books(g, nx - 0.11, nx + 0.11, 1.38, z0 + 0.14, 0.24, 0.24, 8); else shelfPlant(g, nx, 1.38, z0 + 0.15, 0.055, 4);
    if (!PLAN.on) { stack(g, nx, 1.76, z0 + 0.16, 3, 5, 0.2, 0.15); rod(g, [nx, H - 0.95, z0 + 0.42], [nx, H - 0.6, z0 + 0.42], 0.002, blackMetal()); }
    const ly = PLAN.on ? 0.95 : H - 1.02; ball(g, 0.055, glow('#ffe0a8', 1), nx, ly, z0 + 0.42); disc(g, 0.02, 0.03, brass(), nx, ly + 0.05, z0 + 0.42, 20);
    mug(g, nx + 0.05, 0.68, z0 + 0.3, '#d8cdb9');
  }
  const span = bw + 2 * nw;
  if (!PLAN.on) {
    // bridge of cabinets over the headboard
    const by = Math.max(1.75, H - 0.6), n = Math.max(2, Math.round(span / 0.55)), fw = span / n;
    board(g, span, H - by, 0.4, m, 0, by, z0 + 0.2);
    for (let i = 0; i < n; i++) { const x = -span / 2 + fw * (i + 0.5); board(g, fw - 0.004, H - by - 0.004, 0.02, m, x, by + 0.002, z0 + 0.41, 'y', 0.002); handle(g, 0.12, x + (i % 2 ? -1 : 1) * (fw / 2 - 0.035), by + 0.1, z0 + 0.42, 'y', brass()); }
    board(g, span - 0.06, 0.007, 0.012, glow('#ffd79c', 1.5), 0, by - 0.006, z0 + 0.36);
    print(g, Math.min(0.75, bw * 0.45), 0.5, 0, by - 0.68, z0 + 0.03, wf('oak'), 0);
  }
  board(g, bw, 1.7, 0.012, back, 0, 0, z0 + 0.006);
  const bd = Math.min(2.08, d - 0.02), b = new THREE.Group();
  bed({ g: b, w: bw - 0.06, d: bd, h: 0.55, col } as Piece, true);
  b.position.z = z0 + 0.02 + bd / 2; g.add(b);
}
