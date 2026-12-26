import * as THREE from 'three';
import { PLAN, type Piece } from './piece';
import { skin, wood,
  own,  add, bar, board, boxGeo, brass, ceramic, chrome, disc, drum, enamel, fabric, glass, glassDark, loft, loftGeo, metal, mirror, paint, picture, plastic, rod, roundRect, slab, sub, turned, wf,
  type Mat, type Parent, type Ring,
} from './kit';
import { basket } from './living';
import { folded, handle, shelfPlant, throwOver } from './decor';

/** A hollow ceramic basin: outside, rim and inside in one skin. */
const vessel = (g: Parent, rings: Ring[], x = 0, y = 0, z = 0, n = 2.5, seg = 56, m: Mat = skin(() => ceramic(own('#f8f8f6')))) => add(g, loftGeo(rings, { n, seg }), m, x, y, z);

export function toilet({ g, w, d }: Piece) {
  // back-to-wall pan with a soft-close seat, cistern and flush plate
  const bw = Math.min(0.37, w - 0.02), bl = d - 0.17, zc = d / 2 - bl / 2, m = skin(() => ceramic(own('#f8f8f6')));
  vessel(g, [
    { y: 0, w: bw * 0.62, d: bl * 0.72, z: -bl * 0.1 }, { y: 0.02, w: bw * 0.64, d: bl * 0.74, z: -bl * 0.1 }, { y: 0.16, w: bw * 0.66, d: bl * 0.76, z: -bl * 0.09 }, { y: 0.3, w: bw * 0.88, d: bl * 0.9, z: -bl * 0.04 },
    { y: 0.375, w: bw * 0.98, d: bl * 0.985 }, { y: 0.395, w: bw * 0.98, d: bl * 0.985 }, { y: 0.4, w: bw * 0.94, d: bl * 0.95 }, { y: 0.4, w: bw * 0.7, d: bl * 0.72, z: 0.02 }, { y: 0.36, w: bw * 0.66, d: bl * 0.66, z: 0.02 }, { y: 0.25, w: bw * 0.4, d: bl * 0.4 },
  ], 0, 0, zc, 2.3);
  // seat ring and lid; the plan shows it with the lid up
  const lift = PLAN.on, sz = zc + 0.002;
  add(g, loftGeo([{ y: 0, w: bw * 0.98, d: bl * 0.97 }, { y: 0.004, w: bw, d: bl * 0.985 }, { y: 0.014, w: bw, d: bl * 0.985 }, { y: 0.018, w: bw * 0.96, d: bl * 0.95 }, { y: 0.017, w: bw * 0.66, d: bl * 0.68, z: 0.02 }, { y: 0, w: bw * 0.64, d: bl * 0.66, z: 0.02 }, { y: -0.004, w: bw * 0.64, d: bl * 0.66, z: 0.02 }], { n: 2.3, seg: 56, top: false, bottom: false }), plastic(own('#fbfbfa')), 0, 0.402, sz);
  if (lift) {
    disc(g, bw * 0.24, 0.002, glass('#a9d3de', 0.75), 0, 0.29, zc + 0.01, 40).scale.z = 1.35;
    const l = sub(g, 0, 0.42, -d / 2 + 0.185); l.rotation.x = -1.75; add(l, loftGeo([{ y: 0, w: bw * 0.97, d: bl * 0.94 }, { y: 0.012, w: bw * 0.97, d: bl * 0.94 }, { y: 0.017, w: bw * 0.9, d: bl * 0.87 }], { n: 2.3 }), plastic(own('#fbfbfa')), 0, 0, bl * 0.46);
  } else add(g, loftGeo([{ y: 0, w: bw * 0.98, d: bl * 0.97 }, { y: 0.004, w: bw, d: bl * 0.985 }, { y: 0.012, w: bw, d: bl * 0.985 }, { y: 0.02, w: bw * 0.93, d: bl * 0.92 }, { y: 0.024, w: bw * 0.6, d: bl * 0.6 }], { n: 2.3, seg: 56 }), plastic(own('#fbfbfa')), 0, 0.421, sz);
  add(g, boxGeo(w - 0.03, 0.37, 0.155, { r: 0.022 }), m, 0, 0.4 + 0.185, -d / 2 + 0.08);
  add(g, boxGeo(w - 0.02, 0.035, 0.168, { r: 0.014 }), m, 0, 0.785, -d / 2 + 0.084);
  disc(g, 0.026, 0.007, chrome(), 0, 0.802, -d / 2 + 0.084, 32); disc(g, 0.012, 0.009, chrome(), 0, 0.802, -d / 2 + 0.084, 24);
  board(g, bw * 0.6, 0.38, 0.1, m, 0, 0.0, -d / 2 + 0.1, 'x', 0.02);
}

function basinTap(g: Parent, x: number, y: number, z: number, m: Mat = chrome()) {
  disc(g, 0.023, 0.005, m, x, y, z, 28); disc(g, 0.017, 0.12, m, x, y + 0.004, z, 28);
  bar(g, [[x, y + 0.1, z], [x, y + 0.112, z + 0.05], [x, y + 0.108, z + 0.12]], 0.0095, m, { seg: 14, round: 12 });
  rod(g, [x, y + 0.124, z], [x, y + 0.148, z - 0.035], 0.0055, m); disc(g, 0.0172, 0.008, m, x, y + 0.124, z, 24);
}
export function vanity({ g, w, d }: Piece) {
  const m = wf('oak'), y0 = 0.28, top = 0.83, bw = Math.min(w - 0.1, 0.56), bd = d * 0.6;
  board(g, w - 0.01, top - y0 - 0.15, d - 0.03, m, 0, y0, -0.012, 'x', 0.003); for (const s of [-1, 1]) board(g, 0.018, 0.13, d - 0.03, m, s * (w / 2 - 0.014), top - 0.16, -0.012, 'z');
  for (let i = 0; i < 2; i++) { const fh = (top - y0 - 0.03) / 2; board(g, w - 0.012, fh - 0.005, 0.019, m, 0, y0 + 0.002 + i * fh, d / 2 - 0.018, 'x', 0.003); handle(g, Math.min(0.3, w * 0.4), 0, y0 + fh * (i + 1) - 0.045, d / 2 - 0.009, 'x', brass()); }
  const s = roundRect(w, d, 0.012);
  s.holes.push(roundRect(bw, bd, Math.min(bd * 0.42, 0.12), 0, 0.035, new THREE.Path()));
  slab(g, s, 0.035, ceramic(), top - 0.03, 0.006, { curve: 18 });
  // the bowl below the opening, seen from inside
  const b = loftGeo([{ y: 0, w: bw + 0.004, d: bd + 0.004 }, { y: -0.03, w: bw * 0.98, d: bd * 0.97 }, { y: -0.085, w: bw * 0.8, d: bd * 0.76 }, { y: -0.1, w: bw * 0.4, d: bd * 0.4 }, { y: -0.103, w: 0.05, d: 0.05 }], { n: 3.4, seg: 60, bottom: false });
  add(g, b, ceramic(), 0, top - 0.002, 0.035);
  disc(g, 0.022, 0.004, chrome(), 0, top - 0.104, 0.035, 28);
  basinTap(g, 0, top + 0.005, -d / 2 + 0.06);
  if (w > 0.55) {
    const x = w / 2 - 0.075;
    turned(g, [[0, 0], [0.027, 0], [0.029, 0.005], [0.029, 0.1], [0.012, 0.112], [0.01, 0.13], [0, 0.13]], paint('#7a4a22', 0.15), x, top + 0.005, -d / 2 + 0.08, 28);
    bar(g, [[x, top + 0.13, -d / 2 + 0.08], [x, top + 0.155, -d / 2 + 0.08], [x, top + 0.155, -d / 2 + 0.115]], 0.004, blackMetal2(), { straight: true });
    folded(g, 0.12, 0.17, 0.045, fabric('#d8cdb9', 'boucle'), -w / 2 + 0.085, top + 0.005, 0, 2);
  }
  if (PLAN.on) return;
  const R = Math.min(0.36, w * 0.45);
  drum(g, R + 0.008, 0.02, brass(), 0, 1.5, -d / 2 + 0.012, 'z', 72); drum(g, R, 0.022, mirror(), 0, 1.5, -d / 2 + 0.014, 'z', 72);
}
const blackMetal2 = () => metal('#2a2b2e', 0.4);

export function shower({ g, w, d }: Piece) {
  const tileM = picture('mosaic', 512, 512, (c) => {
    c.fillStyle = '#b9bdbd'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { const v = 214 + ((i * 7 + j * 13) % 9) * 2.4; c.fillStyle = `rgb(${v},${v + 1},${v - 3})`; c.fillRect(i * 32 + 1.5, j * 32 + 1.5, 29, 29); }
  }, { roughness: 0.35 });
  const t = board(g, w, 0.03, d, paint('#e7e6e2', 0.4), 0, 0, 0, 'x', 0.004); void t;
  const p = add(g, new THREE.PlaneGeometry(w - 0.05, d - 0.05), tileM, 0, 0.0306, 0, -Math.PI / 2);
  const uv = p.geometry.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i), uv.getY(i));
  // linear drain along the back wall
  board(g, Math.min(0.7, w - 0.14), 0.004, 0.07, metal('#c9ccd0', 0.25), 0, 0.03, -d / 2 + 0.09, 'x', 0.001);
  for (let i = 0; i < 24; i++) board(g, 0.004, 0.002, 0.045, paint('#3a3c3f'), -Math.min(0.33, w / 2 - 0.09) + (i * 2 * Math.min(0.33, w / 2 - 0.09)) / 23, 0.0335, -d / 2 + 0.09, 'x', 0.0005);
  // glass on the open sides, held in a slim frame
  const H = 2.0, gl = glass('#d6ebee', 0.16), fr = skin(() => (own('') ? paint(own(''), 0.4) : metal('#2a2b2e', 0.4)));
  board(g, 0.008, H - 0.03, d - 0.01, gl, -w / 2 + 0.006, 0.03, 0); board(g, w * 0.52, H - 0.03, 0.008, gl, -w * 0.24, 0.03, d / 2 - 0.006);
  for (const [x, z] of [[-w / 2 + 0.008, d / 2 - 0.008], [-w / 2 + 0.008, -d / 2 + 0.008], [w * 0.02, d / 2 - 0.008]]) board(g, 0.016, H - 0.02, 0.016, fr, x, 0.03, z, 'y');
  board(g, 0.018, 0.014, d, fr, -w / 2 + 0.009, H, 0); board(g, w * 0.53, 0.014, 0.018, fr, -w * 0.235, H, d / 2 - 0.009);
  // thermostat, riser and rain head
  const x = w * 0.18, zb = -d / 2 + 0.05, c = chrome();
  drum(g, 0.021, 0.27, c, x, 1.08, zb + 0.02, 'x'); for (const s of [-1, 1]) drum(g, 0.024, 0.05, c, x + s * 0.13, 1.08, zb + 0.02, 'x', 24);
  bar(g, [[x, 1.1, zb], [x, 1.98, zb], [x, 2.06, zb + 0.06], [x, 2.07, zb + 0.18], [x, 2.05, zb + 0.32]], 0.01, c, { seg: 40, round: 12 });
  disc(g, 0.115, 0.01, c, x, 2.02, zb + 0.33, 48);
  bar(g, [[x + 0.06, 1.06, zb + 0.03], [x + 0.16, 0.72, zb + 0.06], [x + 0.13, 1.1, zb + 0.05], [x + 0.06, 1.5, zb + 0.05]], 0.0065, metal('#c5c9cd', 0.35), { seg: 40, round: 8 });
  drum(g, 0.045, 0.02, c, x + 0.05, 1.56, zb + 0.07, 'z', 32);
  // a niche shelf with bottles
  board(g, 0.26, 0.01, 0.1, c, -w * 0.2, 1.05, zb + 0.005, 'x', 0.003);
  [['#d9cbb1', 0.17], ['#5c7a74', 0.2], ['#f1eee7', 0.14]].forEach(([k, h], i) => turned(g, [[0, 0], [0.027, 0], [0.028, (h as number) * 0.8], [0.012, (h as number) * 0.88], [0.012, h as number], [0, h as number]], plastic(k as string), -w * 0.2 - 0.075 + i * 0.075, 1.06, zb + 0.005, 24));
}

export function bathtub({ g, w, d }: Piece) {
  const H = 0.56, m = skin(() => ceramic(own('#f8f8f6'))), r = 0.055;
  vessel(g, [
    { y: 0, w: w - 0.03, d: d - 0.03 }, { y: H - 0.05, w: w - 0.012, d: d - 0.012 }, { y: H - 0.02, w, d }, { y: H - 0.004, w: w - 0.004, d: d - 0.004 }, { y: H, w: w - 0.018, d: d - 0.018 },
    { y: H, w: w - 2 * r, d: d - 2 * r, n: 5 }, { y: H - 0.012, w: w - 2 * r - 0.02, d: d - 2 * r - 0.02, n: 4.5 }, { y: H - 0.15, w: w - 2 * r - 0.09, d: d - 2 * r - 0.05, n: 4, x: 0.012 }, { y: 0.17, w: w - 2 * r - 0.3, d: d - 2 * r - 0.13, n: 3.6, x: 0.03 }, { y: 0.13, w: w - 2 * r - 0.42, d: d - 2 * r - 0.22, n: 3.2, x: 0.035 }, { y: 0.125, w: 0.3, d: 0.15, x: 0.035 },
  ], 0, 0, 0, 9, 96, m);
  // waste, overflow, wall-side mixer
  disc(g, 0.03, 0.005, chrome(), w / 2 - 0.42, 0.127, 0, 32); drum(g, 0.03, 0.01, chrome(), w / 2 - r - 0.052, H - 0.12, 0, 'x', 32);
  const x = w / 2 - 0.05, c = chrome();
  for (const s of [-1, 1]) { disc(g, 0.022, 0.006, c, x + 0.018, H, s * 0.09, 24); disc(g, 0.016, 0.05, c, x + 0.018, H + 0.005, s * 0.09, 24); for (let i = 0; i < 2; i++) { const q = i * Math.PI / 2; rod(g, [x + 0.018 - Math.cos(q) * 0.026, H + 0.058, s * 0.09 - Math.sin(q) * 0.026], [x + 0.018 + Math.cos(q) * 0.026, H + 0.058, s * 0.09 + Math.sin(q) * 0.026], 0.005, c); } }
  bar(g, [[x + 0.018, H, 0], [x + 0.018, H + 0.13, 0], [x - 0.02, H + 0.18, 0], [x - 0.09, H + 0.17, 0], [x - 0.12, H + 0.12, 0]], 0.012, c, { seg: 26, round: 12 });
  // oak tray across the tub with a towel and soap; a towel over the end
  const tx = -w * 0.08; board(g, 0.2, 0.018, d + 0.01, wood('oak'), tx, H + 0.002, 0, 'z', 0.005);
  folded(g, 0.15, 0.24, 0.06, fabric('#c8b79c', 'boucle'), tx, H + 0.02, -d * 0.2, 3);
  board(g, 0.055, 0.022, 0.08, paint('#e9e1cf', 0.4), tx, H + 0.02, d * 0.12, 'x', 0.009);
  shelfPlant(g, tx + 0.02, H + 0.02, d * 0.29, 0.032, 7);
  throwOver(g, 0.3, 0.075, H + 0.008, -w / 2 + 0.32, d / 2 - 0.036, fabric('#eae3d5', 'boucle'), { f: 0.32, b: 0.1 }, 5);
}

/** Front-loading washer or dryer. */
export function frontLoader({ g, w, d, f }: Piece) {
  const dry = f.kind === 'dryer', H = 0.85, m = skin(() => enamel(own('#f5f5f3'), 0.3)), zf = d / 2 - 0.02;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) disc(g, 0.02, 0.018, plastic('#2a2b2d'), sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.07), 16);
  add(g, boxGeo(w, H - 0.018, d - 0.04, { r: 0.012 }), m, 0, 0.018 + (H - 0.018) / 2, -0.02 + 0.0);
  board(g, w - 0.006, 0.02, d - 0.03, plastic(own('#eeeeec')), 0, H - 0.012, -0.012, 'x', 0.006);
  // control strip: drawer, dial and display
  board(g, w - 0.01, 0.115, 0.014, plastic(own('#f3f3f1')), 0, H - 0.135, zf, 'x', 0.004);
  if (!dry) board(g, w * 0.27, 0.085, 0.01, plastic(own('#fafaf9')), -w * 0.33, H - 0.12, zf + 0.007, 'x', 0.004);
  drum(g, 0.032, 0.03, metal('#cfd2d5', 0.3), 0.01, H - 0.077, zf + 0.018, 'z', 36); board(g, 0.003, 0.02, 0.002, paint('#33363a'), 0.01, H - 0.07, zf + 0.034);
  board(g, w * 0.24, 0.05, 0.003, picture('panel' + dry, 128, 48, (c) => { c.fillStyle = '#0c0e11'; c.fillRect(0, 0, 128, 48); c.fillStyle = '#9fe0ff'; c.font = '600 28px sans-serif'; c.fillText(dry ? '1:20' : '40°', 14, 34); c.fillStyle = '#e8edf2'; c.fillRect(92, 14, 20, 4); c.fillRect(92, 24, 14, 4); }, { emissive: '#ffffff', emissiveIntensity: 0.6, roughness: 0.12 }), w * 0.29, H - 0.103, zf + 0.008);
  // porthole: chrome ring, dark glass bowl, laundry behind it
  const y = 0.41, R = Math.min(0.19, w * 0.32);
  const ring = add(g, new THREE.TorusGeometry(R, 0.024, 14, 64), dry ? plastic('#dfe1e3') : chrome(), 0, y, zf + 0.012); ring.scale.z = 0.8;
  drum(g, R + 0.03, 0.014, plastic('#e6e7e8'), 0, y, zf + 0.002, 'z', 64);
  const b = add(g, new THREE.SphereGeometry(R * 1.02, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), glassDark(), 0, y, zf + 0.008, Math.PI / 2); b.scale.y = 0.24;
  board(g, 0.022, 0.07, 0.022, plastic('#c5c9cd'), R + 0.01, y - 0.035, zf + 0.024, 'y', 0.006);
  if (f.bare || f.z) return; // one of two on each other
  if (dry) { basket(g, 0, H + 0.008, -0.03, w * 0.74, 0.16, d * 0.6); ['#e9e3d6', '#7f98a8', '#d9b48c', '#f4f1ea'].forEach((c, i) => folded(g, w * 0.3, d * 0.24, 0.1, fabric(c, 'cotton'), (i % 2 ? 1 : -1) * w * 0.16, H + 0.07 + (i > 1 ? 0.01 : 0), -0.03 + (i > 1 ? 1 : -1) * d * 0.13, 3)); }
  else {
    folded(g, w * 0.42, d * 0.42, 0.13, fabric('#efe9dc', 'boucle'), -w * 0.16, H + 0.008, -0.04, 4); folded(g, w * 0.38, d * 0.36, 0.06, fabric('#8ea3a0', 'boucle'), -w * 0.16, H + 0.138, -0.04, 2);
    const x = w * 0.27; loft(g, [{ y: 0, w: 0.12, d: 0.075 }, { y: 0.17, w: 0.12, d: 0.075 }, { y: 0.2, w: 0.07, d: 0.05 }, { y: 0.215, w: 0.045, d: 0.045 }], plastic('#3f7fa8'), x, H + 0.008, -d * 0.16, { n: 4 }); disc(g, 0.026, 0.035, plastic('#f0f0ee'), x, H + 0.222, -d * 0.16, 24);
    turned(g, [[0, 0], [0.036, 0], [0.036, 0.13], [0.03, 0.14], [0, 0.14]], plastic('#f2efe6'), x, H + 0.008, d * 0.12, 28); disc(g, 0.037, 0.02, plastic('#d28a5a'), x, H + 0.145, d * 0.12, 28);
  }
}
