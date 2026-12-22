import * as THREE from 'three';
import { elevation, PLAN, type Piece } from './piece';
import { skin,
  own,  add, ball, bar, blackMetal, board, boxGeo, brass, chrome, disc, drum, enamel, fabric, glass, glow, leather, loft, metal, noise, paint, picture, plastic, rng, rod, roundRect,
  rubber, slab, steel, sub, surfaceGeo, tint, turned, wf, wood, type Mat, type Parent, type Ring,
} from './kit';
import { folded, garment, shoe } from './decor';

export function dryingRack({ g, w, d }: Piece) {
  const m = skin(() => (own('') ? paint(own(''), 0.35) : metal('#e6e8ea', 0.32))), y = 0.92, hw = w / 2 - 0.03, hd = d / 2 - 0.02;
  for (const s of [-1, 1]) {
    // crossed legs at both ends
    for (const k of [-1, 1]) { rod(g, [s * (hw - 0.12), 0.01, k * (hd - 0.02)], [s * (hw - 0.12), y, -k * hd * 0.55], 0.0085, m); disc(g, 0.012, 0.02, plastic('#3a3c3f'), s * (hw - 0.12), 0, k * (hd - 0.02), 14); }
    rod(g, [s * hw, y, -hd], [s * hw, y, hd], 0.0075, m);
  }
  for (const k of [-1, 1]) { rod(g, [-hw, y, k * hd], [hw, y, k * hd], 0.0075, m); rod(g, [-hw + 0.12, 0.12, k * (hd - 0.09)], [hw - 0.12, 0.12, k * (hd - 0.09)], 0.006, m); }
  const n = Math.max(4, Math.round((2 * hd) / 0.055)), zs: number[] = [];
  for (let i = 1; i < n; i++) { const z = -hd + (2 * hd * i) / n; zs.push(z); rod(g, [-hw, y, z], [hw, y, z], 0.0028, m); }
  // washing hung over the wires
  const hang = (x: number, z: number, cw: number, l: number, c: string, seed: number, weave: 'cotton' | 'boucle' = 'cotton') => add(g, surfaceGeo(16, 20, (u, v) => {
    const s = (v * 2 - 1) * l, a = Math.min(1, Math.abs(s) / 0.03), h = Math.max(0, Math.abs(s) - 0.012);
    return [x + (u - 0.5) * cw * (1 + 0.02 * Math.sin(v * 9)), y + 0.005 - h, z + Math.sign(s) * a * (0.009 + Math.abs(noise(u * 4 + seed, v * 2)) * 0.02 * Math.min(1, h * 6)) + Math.sin(u * 15 + seed) * 0.006 * Math.min(1, h * 5)];
  }, [cw, l * 2]), fabric(c, weave));
  hang(-w * 0.27, zs[1], w * 0.32, 0.34, '#e8e1d2', 1, 'boucle'); hang(w * 0.12, zs[Math.min(3, zs.length - 1)], w * 0.26, 0.3, '#5f7d94', 4); hang(-w * 0.18, zs[Math.min(5, zs.length - 1)], w * 0.3, 0.26, '#d9a48a', 7); hang(w * 0.31, zs[Math.min(2, zs.length - 1)], w * 0.16, 0.22, '#f6f3ec', 9);
}

const SHOES = ['#f0eee8', '#6b452c', '#2f3338', '#b9a88e', '#7d8b78', '#a8553c'];
export function shoeRack({ g, w, d, h }: Piece) {
  const m = wf('oak'), t = 0.018, levels = Math.max(2, Math.round(h / 0.22));
  for (const s of [-1, 1]) board(g, t, h - 0.02, d, m, s * (w / 2 - t / 2), 0, 0, 'y');
  slab(g, roundRect(w, d, 0.012), 0.02, m, h - 0.02, 0.004);
  const r = rng(5), lv = levels - 1;
  for (let i = 0; i < lv; i++) {
    const y = 0.05 + (i * (h - 0.06)) / lv;
    for (let k = 0; k < 5; k++) board(g, w - 2 * t, 0.012, 0.03, m, 0, y, -d / 2 + 0.03 + (k * (d - 0.06)) / 4);
    pairs(g, w - 2 * t - 0.02, y + 0.012, 0, i * 3, d);
  }
  if (h < 0.8) { pairs(g, w - 0.2, h, 0, 2, d); void r; }
}
function pairs(g: Parent, w: number, y: number, z: number, seed: number, d: number) {
  const n = Math.max(1, Math.floor(w / 0.235)), k = Math.min(1, (d - 0.01) / 0.285);
  for (let i = 0; i < n; i++) { const x = -w / 2 + (w / n) * (i + 0.5), c = SHOES[(i * 2 + seed) % SHOES.length]; for (const s of [-1, 1]) shoe(g, x + s * 0.051, y, z, c, s, s * 0.04, k); }
}
export function coatHooks({ g, w, d, f }: Piece) {
  const z0 = elevation(f), m = wf('oak'), zb = -d / 2, top = z0 + 0.8;
  board(g, w, 0.1, 0.02, m, 0, top, zb + 0.01, 'x', 0.005);
  const n = Math.max(2, Math.round(w / 0.18)), cols = ['#5b4a3c', '#33465c', '#a8906c', '#7d8a72'];
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w / n) * (i + 0.5);
    bar(g, [[x, top + 0.03, zb + 0.02], [x, top + 0.024, zb + 0.06], [x, top + 0.055, zb + 0.082]], 0.0062, brass(), { seg: 12 }); ball(g, 0.0095, brass(), x, top + 0.056, zb + 0.082); drum(g, 0.014, 0.006, brass(), x, top + 0.035, zb + 0.022, 'z', 20);
    // coats hang from every other hook, facing out from the wall
    if (i % 2 === 0) { const c = sub(g, x, 0, zb + 0.115, Math.PI / 2); coat(c, top + 0.03, Math.min(0.78, top - 0.1), cols[(i / 2) % 4], i, Math.min(0.36, (w / n) * 2)); }
    else if (i === 1) { bar(g, [[x - 0.05, top - 0.24, zb + 0.09], [x - 0.035, top - 0.02, zb + 0.08], [x, top + 0.035, zb + 0.066], [x + 0.035, top - 0.02, zb + 0.08], [x + 0.05, top - 0.24, zb + 0.09]], 0.006, leather('#7a4f35'), { seg: 24 }); loft(g, [{ y: 0, w: 0.2, d: 0.07 }, { y: 0.01, w: 0.22, d: 0.085 }, { y: 0.2, w: 0.2, d: 0.06 }, { y: 0.21, w: 0.19, d: 0.04 }], leather('#7a4f35'), x, top - 0.44, zb + 0.09, { n: 4.5 }); }
  }
  board(g, w, 0.018, Math.min(0.2, d), m, 0, top + 0.12, zb + Math.min(0.2, d) / 2, 'x', 0.004);
  if (w > 0.6) { loft(g, [{ y: 0, w: 0.3, d: 0.2 }, { y: 0.008, w: 0.3, d: 0.2 }, { y: 0.012, w: 0.17, d: 0.14 }, { y: 0.09, w: 0.15, d: 0.125 }, { y: 0.1, w: 0.12, d: 0.1 }], fabric('#8a7456', 'wool'), -w * 0.24, top + 0.138, zb + 0.105, { n: 2.1 }); folded(g, 0.2, 0.15, 0.07, fabric('#b0563f', 'knit'), w * 0.2, top + 0.138, zb + 0.1, 3); }
}
/** A coat on a hook: garment shape with collar and sleeves. */
function coat(g: Parent, y: number, len: number, col: string, seed: number, wide: number) {
  garment(g, 0, y + 0.03, 0, len, col, wide, 0.11, seed, 'wool');
  for (const s of [-1, 1]) add(g, boxGeo(0.085, Math.min(0.58, len * 0.78), 0.075, { r: 0.034, wrinkle: 0.009, puff: [0, 0, 0], step: 0.05, seed: seed + s + 5 }), fabric(col, 'wool'), 0.012, y - 0.13 - Math.min(0.58, len * 0.78) / 2, s * (wide / 2 - 0.004), 0, 0, 0).rotation.x = s * -0.07;
  add(g, boxGeo(0.1, 0.055, 0.17, { r: 0.022, wrinkle: 0.006, step: 0.04 }), fabric(tint(col, -0.12), 'wool'), 0.0, y - 0.045, 0);
  for (let i = 0; i < 4; i++) drum(g, 0.0095, 0.005, paint('#2b2118', 0.4), 0.066, y - 0.22 - i * 0.11, 0.012, 'x', 16);
}

export function pram({ g, w, d, col }: Piece) {
  // carrycot on an aluminium frame, hood at the back (-x), handle at the front (+x)
  const al = metal('#c9ccd0', 0.24), blk = plastic('#1d1e20'), cloth = fabric(col), x0 = -w / 2, x1 = w / 2;
  const R = 0.13, xr = x0 + 0.2, xf = x1 - 0.33;
  for (const [x, r] of [[xr, R], [xf, R]] as const) for (const s of [-1, 1]) {
    const z = s * (d / 2 - 0.03);
    add(g, new THREE.TorusGeometry(r - 0.016, 0.016, 12, 48), rubber(), x, r, z); add(g, new THREE.TorusGeometry(r - 0.034, 0.005, 8, 40), al, x, r, z); drum(g, 0.02, 0.05, blk, x, r, z, 'z', 20);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; rod(g, [x, r, z], [x + Math.cos(a) * (r - 0.034), r + Math.sin(a) * (r - 0.034), z], 0.0035, al); }
  }
  for (const x of [xr, xf]) rod(g, [x, R, -d / 2 + 0.03], [x, R, d / 2 - 0.03], 0.008, al);
  for (const s of [-1, 1]) {
    const z = s * (d / 2 - 0.07);
    rod(g, [xr, R, z], [xf + 0.02, 0.46, z], 0.011, al); rod(g, [xf, R, z], [xr + 0.06, 0.46, z], 0.011, al);
    bar(g, [[xr + 0.1, 0.44, z], [xf + 0.05, 0.62, z], [x1 - 0.08, 0.93, z], [x1 - 0.03, 1.0, z * 0.96]], 0.011, al, { seg: 24 });
  }
  bar(g, [[x1 - 0.03, 1.0, -d / 2 + 0.085], [x1 - 0.012, 1.02, -d / 4], [x1 - 0.01, 1.02, d / 4], [x1 - 0.03, 1.0, d / 2 - 0.085]], 0.016, leather('#7a4f35'), { seg: 24 });
  // basket under the frame
  loft(g, [{ y: 0.17, w: w * 0.36, d: d * 0.52 }, { y: 0.2, w: w * 0.4, d: d * 0.6 }, { y: 0.28, w: w * 0.42, d: d * 0.64 }], fabric('#2a2c30'), (xr + xf) / 2, 0, 0, { n: 5 });
  const L = w * 0.68, cx = x0 + 0.03 + L / 2, cd = d - 0.17;
  loft(g, [{ y: 0.44, w: L * 0.72, d: cd * 0.7 }, { y: 0.455, w: L * 0.84, d: cd * 0.84 }, { y: 0.56, w: L * 0.96, d: cd * 0.96 }, { y: 0.68, w: L, d: cd }, { y: 0.7, w: L, d: cd }, { y: 0.7, w: L - 0.04, d: cd - 0.04 }, { y: 0.6, w: L - 0.05, d: cd - 0.05 }], cloth, cx, 0, 0, { n: 3.2, seg: 56 });
  // padded cover over the foot half and a little pillow and blanket
  add(g, boxGeo(L * 0.52, 0.07, cd + 0.01, { r: 0.033, puff: [0, 0.03, 0], wrinkle: 0.006, step: 0.04, seed: 3 }), cloth, cx + L * 0.23, 0.7, 0);
  add(g, boxGeo(L * 0.4, 0.05, cd - 0.07, { r: 0.024, puff: [0, 0.012, 0], wrinkle: 0.004, step: 0.05 }), fabric('#f4f0e8', 'cotton'), cx - L * 0.22, 0.63, 0);
  // folding hood with ribs
  const hx = cx - L / 2 + 0.23, HR = cd / 2 + 0.012;
  add(g, surfaceGeo(28, 14, (u, v) => { const a = Math.PI * u, b = Math.PI * (0.52 + 0.5 * v), pleat = 1 + Math.abs(Math.sin(v * Math.PI * 3.5)) * 0.028; return [hx + Math.cos(b) * Math.sin(a) * 0.27 * pleat - 0.0 + Math.cos(b) * 0.0, 0.69 + Math.sin(b) * Math.sin(a) * 0.33 * pleat, Math.cos(a) * HR]; }, [0.9, 0.5]), cloth);
}

// ---------------------------------------------------------------- outdoor and large

export function bbq({ g, w, d, h, col }: Piece) {
  const fw = Math.min(w, Math.max(0.35, w * 0.55)), sw = (w - fw) / 2, top = 0.78, st = steel(), dk = blackMetal(), lidM = skin(() => enamel(col, 0.42)), bd = d - 0.05;
  // cart: legs, shelf with a gas bottle, two wheels
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) board(g, 0.026, top - 0.22, 0.026, dk, sx * (fw / 2 - 0.03), sz < 0 ? 0.05 : 0.0, sz * (d / 2 - 0.06), 'y', 0.004);
  for (const sx of [-1, 1]) { drum(g, 0.062, 0.03, rubber(), sx * (fw / 2 - 0.005), 0.062, -d / 2 + 0.06, 'x', 32); drum(g, 0.03, 0.034, metal(), sx * (fw / 2 - 0.005), 0.062, -d / 2 + 0.06, 'x', 24); }
  for (let i = 0; i < 6; i++) board(g, fw - 0.06, 0.012, 0.045, wood('oak'), 0, 0.15, -d / 2 + 0.09 + (i * (d - 0.18)) / 5, 'x', 0.003);
  turned(g, [[0, 0], [0.09, 0], [0.115, 0.03], [0.115, 0.22], [0.085, 0.275], [0.03, 0.29], [0.028, 0.32], [0, 0.32]], enamel('#6f8794', 0.4), -fw * 0.1, 0.162, 0, 36); bar(g, [[-fw * 0.1 + 0.02, 0.48, 0], [fw * 0.15, 0.52, 0.04], [fw * 0.2, 0.6, 0]], 0.006, paint('#c9622f', 0.6), { seg: 16 });
  // firebox, control panel and knobs
  loft(g, [{ y: top - 0.22, w: fw * 0.7, d: bd * 0.6 }, { y: top - 0.2, w: fw * 0.82, d: bd * 0.74 }, { y: top - 0.02, w: fw, d: bd }, { y: top, w: fw, d: bd }], paint('#1f2022', 0.55), 0, 0, 0, { n: 7, seg: 48 });
  board(g, fw - 0.004, 0.085, 0.02, st, 0, top - 0.115, d / 2 - 0.018, 'x', 0.004);
  for (const kx of [-1, 0, 1]) { const x = kx * fw * 0.27; drum(g, 0.024, 0.006, chrome(), x, top - 0.072, d / 2 - 0.005, 'z', 28); drum(g, 0.019, 0.022, dk, x, top - 0.072, d / 2 + 0.008, 'z', 28); board(g, 0.003, 0.016, 0.003, paint('#eee'), x, top - 0.068, d / 2 + 0.019); }
  const lid = sub(g, 0, top, 0), lh = Math.max(0.09, Math.min(0.24, h - top - 0.02));
  const dome = (r: number, k: Mat, s = 1) => add(lid, surfaceGeo(24, 20, (u, v) => { const x = 1 - u * 2, a = Math.PI * v, e = (1 - Math.abs(x) ** 7) ** 0.3; return [x * fw / 2 * r, Math.max(0, Math.sin(a)) ** 0.62 * lh * r * (0.35 + 0.65 * e) * s, -Math.cos(a) * bd / 2 * r]; }, [fw, bd * 1.4]), k);
  if (PLAN.on) {
    // lid open at the back: grate with dinner on it
    lid.position.set(0, top + 0.02, -d / 2 + 0.02); lid.rotation.x = -1.45; dome(1, lidM).position.z = bd / 2; (lid.children[0] as THREE.Mesh).castShadow = true; lid.scale.z = 0.98;
    board(g, fw - 0.05, 0.004, bd - 0.05, paint('#120d0b', 0.9), 0, top - 0.018, 0);
    for (let i = 0; i < 9; i++) ball(g, 0.026, i % 2 ? glow('#ff5a1a', 0.8) : paint('#2a2522', 1), -fw * 0.36 + ((i * 0.37) % 1) * fw * 0.74, top - 0.012, -bd * 0.34 + ((i * 0.61) % 1) * bd * 0.68).scale.y = 0.5;
    const gm = metal('#8a8e92', 0.4); for (let i = 0; i < Math.round((fw - 0.04) / 0.024); i++) rod(g, [-fw / 2 + 0.032 + i * 0.024, top + 0.006, -bd / 2 + 0.03], [-fw / 2 + 0.032 + i * 0.024, top + 0.006, bd / 2 - 0.03], 0.0038, gm);
    for (const z of [-0.3, 0, 0.3]) rod(g, [-fw / 2 + 0.025, top + 0.002, z * bd], [fw / 2 - 0.025, top + 0.002, z * bd], 0.0038, gm);
    for (let i = 0; i < 3; i++) bar(g, [[-fw * 0.3, top + 0.024, -bd * 0.2 + i * 0.045], [-fw * 0.2, top + 0.028, -bd * 0.18 + i * 0.045], [-fw * 0.08, top + 0.024, -bd * 0.2 + i * 0.045]], 0.0155, paint('#8f3d22', 0.45), { seg: 14, round: 12 });
    for (let i = 0; i < 2; i++) loft(g, [{ y: 0, w: 0.085, d: 0.085 }, { y: 0.008, w: 0.098, d: 0.098 }, { y: 0.02, w: 0.09, d: 0.09 }], paint('#5b2f1c', 0.8), fw * 0.17, top + 0.01, -bd * 0.17 + i * 0.12, { n: 2.2 });
    for (let i = 0; i < 4; i++) { rod(g, [-fw * 0.3, top + 0.024, bd * 0.2], [-fw * 0.02, top + 0.024, bd * 0.24], 0.002, wood('light')); loft(g, [{ y: 0, w: 0.032, d: 0.032 }, { y: 0.028, w: 0.032, d: 0.032 }], paint(['#c9442f', '#e0b23a', '#5f9a3f', '#9a5a3a'][i], 0.5), -fw * 0.26 + i * 0.05, top + 0.01, bd * 0.205 + i * 0.007, { n: 4 }); }
  } else {
    dome(1, lidM); const y = lh * 0.42, z = bd / 2 + 0.028;
    rod(lid, [-fw * 0.32, y, z], [fw * 0.32, y, z], 0.011, st); for (const s of [-1, 1]) rod(lid, [s * fw * 0.28, y, z], [s * fw * 0.28, y, bd / 2 - 0.02], 0.007, st);
    const c = drum(lid, 0.034, 0.012, chrome(), 0, lh * 0.76, bd * 0.36, 'z', 32); c.rotation.x = -0.75;
    const di = drum(lid, 0.028, 0.013, paint('#f4f2ec', 0.4), 0, lh * 0.765, bd * 0.363, 'z', 32); di.rotation.x = -0.75;
  }
  if (sw > 0.03) for (const sx of [-1, 1]) {
    const x = sx * (fw / 2 + sw / 2); for (let i = 0; i < 6; i++) board(g, sw - 0.006, 0.016, (d - 0.12) / 6 - 0.006, wood('oak'), x, top - 0.034, -d / 2 + 0.06 + ((d - 0.12) / 6) * (i + 0.5), 'x', 0.003);
    for (const z of [-1, 1]) rod(g, [sx * (fw / 2 - 0.02), top - 0.17, z * (d / 2 - 0.09)], [sx * (fw / 2 + sw * 0.7), top - 0.036, z * (d / 2 - 0.09)], 0.006, dk);
    if (sx > 0 && sw > 0.12) { turned(g, [[0, 0.003], [0.05, 0], [0.085, 0.012], [0.083, 0.015], [0.05, 0.006], [0, 0.006]], plastic('#f1ede3'), x, top - 0.018, -d * 0.12, 36); rod(g, [x - 0.02, top - 0.01, d * 0.06], [x + 0.03, top - 0.01, d * 0.26], 0.0055, st); }
  }
}

export function stairs({ g, w, d, floorHeight: H }: Piece) {
  const n = Math.max(3, Math.round(H / 0.18)), run = d / n, rise = H / n, tread = wf('oak'), white = paint('#f1eee8', 0.5), top = PLAN.on ? n : n;
  for (let i = 0; i < top; i++) {
    const z = d / 2 - run * (i + 0.5), y = rise * (i + 1);
    board(g, w - 0.05, 0.034, run + 0.03, tread, 0, y - 0.034, z + 0.012, 'x', 0.007);
    board(g, w - 0.06, rise - 0.03, 0.014, white, 0, y - rise, z + run / 2 - 0.012);
    board(g, w * 0.62, 0.007, run - 0.02, fabric('#8f8a7f', 'wool'), 0, y, z + 0.012, 'x', 0.003);
  }
  // strings on both sides, balusters and handrail on the open side
  const ang = Math.atan2(H, d), L = Math.hypot(H, d);
  for (const s of [-1, 1]) add(g, boxGeo(0.028, 0.3, L, { r: 0.004, grain: 'z' }), white, s * (w / 2 - 0.014), H / 2 + 0.0, 0, ang);
  const x = w / 2 - 0.02, post = Math.max(1, Math.floor(n / 1)), pm = blackMetal();
  for (let i = 0; i < post; i++) { const z = d / 2 - run * (i + 0.5), y = rise * (i + 1); rod(g, [x, y, z], [x, y + 0.86, z], 0.0075, pm); }
  const y0 = rise + 0.87, y1 = H + 0.87;
  bar(g, [[x, y0, d / 2 - run / 2 + 0.05], [x, (y0 + y1) / 2, 0], [x, y1, -d / 2 + run / 2]], 0.022, tread, { seg: 4, round: 12, straight: true });
}

export function car({ g, w, d, h, col }: Piece) {
  // front towards +z; body lofted from cross-sections along its length
  const body = enamel(col, 0.3), gl = glass0(), L = d, k = L / 4.5, H = h, X = w / 2;
  const S = 34, M = 60, sil: [number, number, number][] = [ // z (0..1 back to front), hood/boot line, half width
    [0, 0.62, 0.8], [0.02, 0.8, 0.88], [0.06, 0.93, 0.94], [0.16, 0.97, 0.985], [0.35, 0.98, 1], [0.6, 0.97, 1], [0.72, 0.93, 0.99], [0.86, 0.84, 0.96], [0.95, 0.72, 0.9], [0.985, 0.62, 0.83], [1, 0.5, 0.76]];
  const lerpS = (t: number, c: 1 | 2) => { let i = 1; while (i < sil.length - 1 && sil[i][0] < t) i++; const a = sil[i - 1], b = sil[i], q = (t - a[0]) / (b[0] - a[0]), s = q * q * (3 - 2 * q); return a[c] + (b[c] - a[c]) * s; };
  add(g, surfaceGeo(S, M, (u, v) => {
    const top = lerpS(v, 1) * (H / 1.5), hw = lerpS(v, 2) * X * 0.985, a = u * 2 - 1, q = Math.abs(a), bot = 0.24 + 0.05 * (Math.abs(v - 0.5) > 0.42 ? 1 : 0);
    // up the side, over a shoulder, across the top
    let x: number, y: number; const f = 0.42;
    if (q > 1 - f) { const t = (q - (1 - f)) / f; y = top - 0.1 - (top - 0.1 - bot) * t; x = hw * (1 + 0.012 * Math.sin(t * Math.PI) - 0.06 * t * t); } else { const t = q / (1 - f), e = Math.max(0, (t - 0.72) / 0.28); x = hw * (t - 0.0 * e); y = top + 0.025 * (1 - t * t) - 0.1 * e * e; }
    return [-Math.sign(a || 1) * x, y, -L / 2 + 0.01 + v * (L - 0.02)];
  }, [w, L]), body);
  for (const [v, s] of [[0, -1], [1, 1]] as const) board(g, X * 1.5, 0.34, 0.05, body, 0, 0.27, s * (L / 2 - 0.035), 'x', 0.02);
  board(g, w - 0.12, 0.12, L - 0.3, paint('#17181a', 0.8), 0, 0.17, 0, 'x', 0.02);
  // glasshouse with a painted roof
  const cab = (z: number, s: number) => -L / 2 + z * L + s;
  const rg = (y: number, zb: number, zf: number, ww: number): Ring => ({ y, w: ww, d: (zf - zb) * L, z: cab((zf + zb) / 2, 0) });
  const base = 0.93 * (H / 1.5);
  loft(g, [rg(base, 0.1, 0.735, w * 0.9), rg(base + 0.06, 0.115, 0.715, w * 0.875), rg(H - 0.16, 0.2, 0.585, w * 0.77), rg(H - 0.08, 0.225, 0.555, w * 0.735)], gl, 0, 0, 0, { n: 5, seg: 72 });
  loft(g, [rg(H - 0.12, 0.208, 0.572, w * 0.762), rg(H - 0.06, 0.222, 0.555, w * 0.74), rg(H - 0.02, 0.25, 0.52, w * 0.66), rg(H, 0.31, 0.46, w * 0.4)], body, 0, 0, 0, { n: 4.6, seg: 72 });
  const pil = (z0: number, z1: number) => { for (const s of [-1, 1]) rod(g, [s * w * 0.435, base + 0.02, cab(z0, 0)], [s * w * 0.374, H - 0.11, cab(z1, 0)], 0.022, body); };
  pil(0.43, 0.41);
  // lights, grille, plates, mirrors, door lines
  for (const s of [-1, 1]) {
    loft(g, [{ y: 0, w: 0.34, d: 0.17 }, { y: 0.05, w: 0.36, d: 0.19 }, { y: 0.09, w: 0.3, d: 0.15 }], glass('#eef4f8', 0.85), s * X * 0.62, 0.58, L / 2 - 0.17, { n: 3 }).rotation.y = s * 0.5; ball(g, 0.05, chrome(), s * X * 0.62, 0.62, L / 2 - 0.13);
    loft(g, [{ y: 0, w: 0.3, d: 0.12 }, { y: 0.12, w: 0.3, d: 0.12 }], paint('#a3201c', 0.15), s * X * 0.62, 0.68, -L / 2 + 0.085, { n: 4 }).rotation.y = s * 0.3;
    const mr = add(g, boxGeo(0.2, 0.12, 0.1, { r: 0.045 }), body, s * (X * 0.985), base + 0.06, cab(0.665, 0)); void mr;
    for (const z of [0.67, 0.42, 0.2]) board(g, 0.004, 0.46, 0.005, paint('#111'), s * X * 0.992, 0.38, cab(z, 0)); for (const z of [0.46, 0.24]) board(g, 0.02, 0.022, 0.16, chrome(), s * X * 0.996, 0.76, cab(z, 0), 'x', 0.006);
  }
  board(g, X * 1.05, 0.12, 0.03, paint('#121315', 0.5), 0, 0.36, L / 2 - 0.012, 'x', 0.01); for (const s of [-1, 1]) board(g, 0.5, 0.105, 0.012, picture('plate', 260, 56, (c) => { c.fillStyle = '#f4f4f1'; c.fillRect(0, 0, 260, 56); c.fillStyle = '#274b9c'; c.fillRect(0, 0, 26, 56); c.fillStyle = '#1b1c1e'; c.font = '700 42px sans-serif'; c.fillText('AB 12 345', 40, 43); }), 0, 0.45, s * (L / 2 + 0.004), 'x', 0.003);
  for (const s of [-1, 1]) for (const z of [0.175, 0.81]) wheel(g, s * (X - 0.095), 0.325 * Math.min(1, k * 1.05), cab(z, 0), s, 0.325 * Math.min(1, k * 1.05));
}
const glass0 = () => paint('#0f1316', 0.07);
function wheel(g: Parent, x: number, y: number, z: number, s: number, R: number) {
  const arch = add(g, new THREE.TorusGeometry(R + 0.035, 0.03, 8, 32, Math.PI), paint('#141517', 0.8), x + s * 0.065, y, z, 0, Math.PI / 2); void arch;
  const t = turned(g, [[R * 0.66, -0.1], [R * 0.93, -0.1], [R, -0.075], [R, 0.075], [R * 0.93, 0.1], [R * 0.66, 0.1]], rubber(), x, y, z, 48); t.rotation.z = Math.PI / 2;
  drum(g, R * 0.67, 0.13, paint('#2b2d30', 0.5), x, y, z, 'x', 40);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const p = add(g, boxGeo(0.022, R * 0.5, 0.045, { r: 0.008 }), metal('#c4c8cc', 0.25), x + s * 0.085, y + Math.sin(a) * R * 0.38, z + Math.cos(a) * R * 0.38); p.rotation.x = Math.PI / 2 - a; }
  drum(g, R * 0.17, 0.03, metal('#c4c8cc', 0.25), x + s * 0.09, y, z, 'x', 28); add(g, new THREE.TorusGeometry(R * 0.655, 0.012, 8, 48), metal('#c4c8cc', 0.25), x + s * 0.092, y, z, 0, Math.PI / 2);
}
