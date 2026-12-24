// Small things that make a room look lived in: books, vases, plants, lamps, throws, clothes.

import * as THREE from 'three';
import { skin,
  own,  accentOr, add, ball, bar, blackMetal, board, boxGeo, brass, ceramic, clay, drapeGeo, fabric, glass, glow, leafMat, loft, metal, paint,
  matKey, merge, noise, picture, plastic, rng, rod, shade, stalk, stoneware, sub, surfaceGeo, thrown, tint, tubeGeo, turned, turnedGeo, vesselGeo, type Mat, type Parent,
} from './kit';
import { cushionGeo } from './cloth';
import { fruitHeap } from './food';
import { thing } from './styling';

export { STYLING } from './styling';

const SPINES = ['#a8483b', '#2f4a62', '#cfa95a', '#e4dccb', '#4d6b52', '#74525f', '#c98058', '#2a2c30', '#bdb4a2', '#7f97a3', '#eeeae0', '#8f332e', '#4c5862', '#d8c8aa'];
const TITLES = ['Small Houses', 'NORTH SEA', 'A Year in Bread', 'Stoneware', 'Moss & Fern', 'The Long Shore', 'Colour', 'FORM', 'Winter Table', 'Atlas of Rain', 'Light', 'Harbours', 'ARKITEKTUR', 'Gardens'];
/** Spines, covers and page edges of all books in one picture. */
const print1024 = () => picture('books', 1024, 1024, (c) => {
  const lum = (h: string) => new THREE.Color(h).getHSL({ h: 0, s: 0, l: 0 }).l, r = rng(8);
  SPINES.forEach((col, i) => {
    const ink = lum(col) > 0.45 ? '#2b2a28' : '#efe6d2', x = i * 73, serif = i % 3 !== 1;
    // the spine: darker towards its hinges, title from top to bottom
    c.fillStyle = col; c.fillRect(x, 0, 73, 512);
    const sh = c.createLinearGradient(x, 0, x + 73, 0); sh.addColorStop(0, 'rgba(0,0,0,.28)'); sh.addColorStop(0.16, 'rgba(0,0,0,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,.07)'); sh.addColorStop(0.84, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.28)');
    c.fillStyle = sh; c.fillRect(x, 0, 73, 512);
    c.save(); c.translate(x + 36, 46 + (i % 4) * 14); c.rotate(Math.PI / 2); c.fillStyle = ink; c.textBaseline = 'middle';
    c.font = `${serif ? 'italic ' : '600 '}${34 - (TITLES[i].length > 11 ? 6 : 0)}px ${serif ? 'Georgia, serif' : 'Helvetica, Arial, sans-serif'}`; c.fillText(TITLES[i], 0, 0, 300);
    c.restore();
    c.fillStyle = ink; c.globalAlpha = 0.75; if (i % 2) { c.fillRect(x + 8, 24, 57, 2.5); c.fillRect(x + 8, 470, 57, 2.5); } c.beginPath(); c.arc(x + 36, 446, 9, 0, 7); c.fill(); c.globalAlpha = 1;
    // the front: a plain cloth or a printed jacket
    const a = (i % 7) * 146, b = 512 + Math.floor(i / 7) * 220, W = 146, H = 220;
    c.fillStyle = col; c.fillRect(a, b, W, H);
    c.save(); c.beginPath(); c.rect(a, b, W, H); c.clip();
    if (i % 3 === 0) { c.fillStyle = SPINES[(i + 5) % 14]; c.globalAlpha = 0.8; c.beginPath(); c.arc(a + 73, b + 130, 46, 0, 7); c.fill(); c.fillStyle = SPINES[(i + 9) % 14]; c.fillRect(a, b + 140, W, 80); c.globalAlpha = 1; }
    else if (i % 3 === 1) for (let k = 0; k < 7; k++) { c.strokeStyle = ink; c.globalAlpha = 0.35; c.lineWidth = 2; c.beginPath(); for (let q = 0; q <= W; q += 6) c.lineTo(a + q, b + 95 + k * 14 + Math.sin(q / 19 + k * 0.7) * 9); c.stroke(); c.globalAlpha = 1; }
    c.fillStyle = ink; c.textAlign = 'center'; c.font = `${serif ? 'italic ' : '600 '}19px ${serif ? 'Georgia, serif' : 'Helvetica, Arial, sans-serif'}`; c.fillText(TITLES[i], a + 73, b + 44, 124);
    c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(a + 5, b, 3, H); c.restore();
  });
  // the pages, seen on edge
  c.fillStyle = '#ece3cf'; c.fillRect(0, 956, 1024, 68);
  for (let q = 0; q < 1024; q += 2) { c.fillStyle = `rgba(${r() < 0.5 ? '120,100,70' : '255,250,238'},${0.12 + r() * 0.3})`; c.fillRect(q, 956, 1 + r() * 1.5, 68); }
}, { roughness: 0.62 });

/** A book standing on its foot in the x/y plane, `t` thick, spine to +z; its underside at 0. */
function bookGeo(t: number, h: number, d: number, i: number): THREE.BufferGeometry {
  i = ((i % 14) + 14) % 14;
  const map = (g: THREE.BufferGeometry, f: (x: number, y: number, z: number, nx: number) => [number, number]) => {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) { const [a, b] = f(p.getX(k), p.getY(k), p.getZ(k), n.getX(k)); uv.setXY(k, a / 1024, 1 - b / 1024); }
    return g;
  };
  const cx = (i % 7) * 146 + 3, cy = 512 + Math.floor(i / 7) * 220 + 3, c = 0.0024, parts: THREE.BufferGeometry[] = [];
  // the block of pages, set back from the covers and hollow at the front edge
  parts.push(map(new THREE.BoxGeometry(t - 2 * c, h - 0.007, d - 0.009).translate(0, h / 2, -0.0005), (x, _y, z) => [((x / t + 0.5) * 900 + i * 40) % 1000, 960 + Math.abs(z / d) * 50]));
  for (const s of [-1, 1]) parts.push(map(new THREE.BoxGeometry(c, h, d - 0.004).translate(s * (t / 2 - c / 2), h / 2, -0.002), (_x, y, z) => [cx + (0.5 - (s * z) / d) * 140, cy + (1 - y / h) * 214]));
  // a rounded spine with a groove beside it
  const R = Math.min(0.005, t * 0.22);
  parts.push(map(surfaceGeo(6, 1, (u, v) => { const q = u * 2 - 1; return [q * (t / 2), v * h, d / 2 - 0.0042 + R * Math.sqrt(Math.max(0, 1 - q * q * 0.96)) - 0.0012 * Math.exp(-(((Math.abs(q) - 0.9) / 0.07) ** 2))]; }), (x, y) => [i * 73 + 3 + (x / t + 0.5) * 67, 4 + (1 - y / h) * 504]));
  for (const y of [0.0006, h - 0.0006]) parts.push(map(new THREE.BoxGeometry(t * 0.9, 0.001, R).translate(0, y, d / 2 - 0.004 + R * 0.3), () => [i * 73 + 20, 8]));
  return merge(parts);
}

/** One book standing with its spine to +z, underside at y. */
export function book(g: Parent, t: number, h: number, d: number, i: number, x: number, y: number, z: number, lean = 0) {
  add(g, bookGeo(t, h, d, i), print1024(), x, y, z, 0, 0, lean);
}
/** A row of books along x from x0 to x1, with a gap or a leaning one here and there. */
export function books(g: Parent, x0: number, x1: number, y: number, z: number, maxH: number, d: number, seed: number) {
  if (!thing(g, 'books', (x0 + x1) / 2, y, z, x1 - x0, maxH, d, seed)) return;
  const r = rng(seed);
  let x = x0, i = Math.floor(r() * 14);
  while (x < x1 - 0.03) {
    const t = 0.013 + r() * r() * 0.034, h = Math.min(maxH, 0.17 + r() * 0.1), bd = Math.min(d, 0.13 + r() * 0.07);
    if (x + t > x1) break;
    const lean = r() < 0.07 && x + t + 0.05 < x1 ? -0.16 : 0;
    book(g, t, h, bd, i, x + t / 2 + (lean ? 0.022 : 0), y, z + d / 2 - bd / 2 - 0.004 - r() * 0.012, lean);
    x += t + 0.0008 + (lean ? 0.045 : 0); i += 1 + Math.floor(r() * 3);
  }
}
const stackHeight = (n: number, seed: number) => { const r = rng(seed); let h = 0; for (let i = 0; i < n; i++) { h += 0.014 + r() * 0.018; r(); r(); } return h; };
/** Books lying flat, one on the other. Returns the height of the top one. */
export function stack(g: Parent, x: number, y: number, z: number, n = 3, seed = 1, w = 0.24, d = 0.17) {
  if (!thing(g, 'stack', x, y, z, n, seed, w, d)) return y + stackHeight(n, seed);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const t = 0.014 + r() * 0.018, k = 1 - i * 0.08, b = sub(g, x, y, z, (r() - 0.5) * 0.4);
    add(b, bookGeo(t, w * k, d * k, Math.floor(r() * 14)), print1024(), (w * k) / 2, t / 2, 0, 0, 0, Math.PI / 2);
    y += t;
  }
  return y;
}

/** A vase; one of glass is filled with water. */
export function vase(g: Parent, x: number, y: number, z: number, h: number, m: Mat = ceramic(), k = 1) {
  if (!thing(g, 'vase', x, y, z, h, matKey(m), k)) return;
  const side: [number, number][] = [[0.034 * k, 0], [0.047 * k, h * 0.08], [0.061 * k, h * 0.3], [0.056 * k, h * 0.52], [0.036 * k, h * 0.72], [0.0235 * k, h * 0.86], [0.0245 * k, h * 0.94], [0.0315 * k, h]], clear = m.transparent;
  add(g, vesselGeo(side, clear ? 0.0022 : 0.004, { seg: 36, floor: clear ? 0.009 : undefined }), thrown(m), x, y, z);
  if (!clear) return;
  const inside = new THREE.SplineCurve(side.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(30).filter((p) => p.y > 0.012 && p.y < h * 0.56).map((p): [number, number] => [p.x - 0.003, p.y]);
  add(g, turnedGeo([[0, 0.01], ...inside, [0, inside[inside.length - 1][1]]], 36), glass('#cfe3e0', 0.16), x, y, z);
}

/** Leaves of a sprig: rounder ones and slimmer ones, a little folded along the middle. */
const sprigLeaf = (len: number, wid: number, arch: number) => surfaceGeo(2, 5, (u, v) => {
  const s = (u * 2 - 1) * Math.sin(Math.min(1, v * 0.97 + 0.03) * Math.PI) ** 0.62 * (1.08 - 0.3 * v) * wid / 2, a = arch * v;
  return [s, (Math.sin(a) / arch) * len, ((1 - Math.cos(a)) / arch) * len + Math.abs(s) * 0.35];
});
/** Bare or leafy twigs out of a vase: some stems branch, and leaves sit in pairs that get smaller towards the tip. */
export function twigs(g: Parent, x: number, y: number, z: number, h: number, seed = 5, leafy = true) {
  if (!thing(g, 'twigs', x, y, z, h, seed, leafy ? 1 : 0)) return;
  const r = rng(seed), stem = paint('#6d5a3c', 0.85), green = paint('#7c8a55', 0.7), round = seed % 2 === 1;
  const branch = (from: number[], to: number[], thick: number, leaves: number, side: number) => {
    const bend = [(r() - 0.5) * 0.05 * h, 0.06 * h, (r() - 0.5) * 0.05 * h];
    const p = (t: number): number[] => from.map((v, i) => v + (to[i] - v) * (i === 1 ? t : t * t * 0.75 + t * 0.25) + bend[i] * Math.sin(t * Math.PI));
    stalk(g, [p(0), p(0.3), p(0.6)], thick * 0.8, leafy ? green : stem, 6); stalk(g, [p(0.58), p(0.85), p(1)], thick * 0.45, leafy ? green : stem, 4);
    if (!leafy) return p;
    for (let k = 0; k < leaves; k++) {
      const t = side ? 0.2 + (k / leaves) * 0.8 : 0.36 + (k / leaves) * 0.64, q = p(Math.min(1, t)), at = Math.atan2(to[0] - from[0], to[2] - from[2]) + k * 2.4;
      const len = (round ? 0.034 : 0.05) * (1.25 - 0.6 * t) * (0.85 + r() * 0.3) * Math.min(1.25, h / 0.38);
      for (const s of [0, Math.PI]) {
        const l = add(g, sprigLeaf(len, len * (round ? 0.82 : 0.42), 0.5 + r() * 0.6), leafMat(round ? 2 : r() < 0.6 ? 0 : 1), q[0], q[1], q[2]);
        l.rotation.set(0.95 + (r() - 0.5) * 0.7 - 0.45 * t, at + s + (r() - 0.5) * 0.5, (r() - 0.5) * 0.4, 'YXZ');
      }
    }
    return p;
  };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.7, s = h * (0.2 + r() * 0.34), hh = h * (0.62 + r() * 0.38);
    const o = [x - Math.cos(a) * 0.008, y, z - Math.sin(a) * 0.008], p = branch(o, [x + Math.cos(a) * s, y + hh, z + Math.sin(a) * s], 0.0026, 8, 0);
    if (i % 2) continue;
    const f = p(0.5), b = a + (r() < 0.5 ? 0.9 : -0.9);
    branch(f, [f[0] + Math.cos(b) * h * 0.2, f[1] + h * 0.24, f[2] + Math.sin(b) * h * 0.2], 0.0016, 5, 1);
  }
}

export function bowl(g: Parent, r: number, h: number, m: Mat, x: number, y: number, z: number) {
  if (!thing(g, 'bowl', x, y, z, r, h, matKey(m))) return;
  const o = vesselGeo([[r * 0.38, 0], [r * 0.41, h * 0.05], [r * 0.6, h * 0.17], [r * 0.82, h * 0.46], [r * 0.94, h * 0.76], [r, h]], Math.min(0.007, r * 0.045), { seg: 36 });
  // turned from one block: the grain runs straight through it
  const p = o.getAttribute('position'), uv = o.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + p.getY(i) * 0.5, p.getZ(i));
  add(g, o, thrown(m), x, y, z);
}
export function fruit(g: Parent, x: number, y: number, z: number, r = 0.09) { if (thing(g, 'fruit', x, y, z, r)) fruitHeap(g, x, y, z, r); }
export function mug(g: Parent, x: number, y: number, z: number, col = '#e9e4da', a = 0.6) {
  if (!thing(g, 'mug', x, y, z, col, a)) return;
  const m = stoneware(col, 0.5), c = Math.cos(a), s = Math.sin(a);
  add(g, vesselGeo([[0.027, 0], [0.034, 0.005], [0.0395, 0.018], [0.0405, 0.05], [0.0395, 0.087]], 0.0036, { seg: 30 }), m, x, y, z);
  // coffee, paler where it touches the cup
  const top = add(g, surfaceGeo(28, 3, (u, v) => { const q = u * Math.PI * 2, R = 0.0362 * v; return [Math.cos(q) * R, v > 0.99 ? 0.0012 : 0, Math.sin(q) * R]; }), paint('#2e1a0f', 0.12), x, y + 0.071, z); top.castShadow = false;
  bar(g, [...Array(20).keys()].map((i) => { const q = (i / 20) * Math.PI * 2; return [x + Math.cos(q) * 0.0355, y + 0.0716, z + Math.sin(q) * 0.0355]; }), 0.0009, paint('#a9713a', 0.4), { closed: true, seg: 28, round: 4 });
  const h = tubeGeo([[0.037, 0.073], [0.052, 0.077], [0.066, 0.066], [0.0665, 0.045], [0.055, 0.027], [0.036, 0.022]].map(([q, k]) => [q, k, 0]), (t) => 0.0042 + 0.0016 * Math.abs(t - 0.5) * 2, { seg: 22, round: 8 });
  h.scale(1, 1, 1.5); // a flat strap, as pulled by hand
  add(g, h, m, x, y, z, 0, -Math.atan2(s, c));
}
export function candle(g: Parent, x: number, y: number, z: number, h = 0.12) {
  if (!thing(g, 'candle', x, y, z, h)) return;
  turned(g, [[0, 0], [0.041, 0], [0.043, 0.0015], [0.043, 0.004], [0.041, 0.0055], [0.03, 0.0062], [0.014, 0.0085], [0.0085, 0.013], [0.0075, 0.019], [0.0105, 0.0225], [0.0075, 0.026], [0.0095, 0.031], [0.0165, 0.034], [0.017, 0.0365], [0.0155, 0.038], [0.0125, 0.0372], [0, 0.0372]], brass(), x, y, z, 36);
  const r = rng(Math.round(h * 997) + 3), b = y + 0.034, wax = cachedWax();
  // a dipped taper, burnt down a little: a hollow top and a run of wax
  turned(g, [[0, 0], [0.0108, 0], [0.0106, h * 0.4], [0.0094, h * 0.86], [0.0086, h - 0.004], [0.0078, h - 0.0005], [0.0062, h], [0.004, h - 0.003], [0, h - 0.0035]], wax, x, b, z, 24);
  const a = r() * 6.28; bar(g, [0, 0.35, 0.8, 1].map((t) => [x + Math.cos(a) * (0.0082 + t * 0.0012), b + h - 0.002 - t * 0.03, z + Math.sin(a) * (0.0082 + t * 0.0012)]), (t) => 0.0011 + 0.0011 * t, wax, { seg: 8, round: 6 });
  bar(g, [[x, b + h - 0.004, z], [x + 0.0004, b + h + 0.004, z], [x + 0.0026, b + h + 0.0085, z + 0.0008]], 0.0007, paint('#26211d', 0.95), { seg: 5, round: 5 });
}
const cachedWax = () => paint('#f1e9d8', 0.42);

/** Cushion standing against a back: `lean` tips it backwards. */
export function pillow(g: Parent, w: number, h: number, t: number, m: Mat, x: number, y: number, z: number, lean = -0.25, turn = 0, seed = 1, piping = false) {
  const p = sub(g, x, y + h / 2, z); p.rotation.set(lean, turn, 0, 'YXZ');
  const { geo, seam } = cushionGeo(w, h, t, seed, 0.12);
  add(p, geo, m);
  if (piping) bar(p, seam, 0.0035, m, { closed: true, seg: 56, round: 4 });
  return p;
}

/** Terracotta or glazed pot with a saucer and soil; returns the height of the soil. */
export function pot(g: Parent, r: number, h: number, m: Mat) {
  const skinned = thrown(m), lip = Math.max(0.004, r * 0.055);
  add(g, vesselGeo([[r * 0.68, 0.004], [r * 0.74, h * 0.06], [r * 0.86, h * 0.5], [r * 0.95, h * 0.88], [r, h]], lip, { seg: 36, floor: h * 0.8 }), skinned);
  add(g, vesselGeo([[r * 0.78, 0], [r * 0.9, h * 0.02], [r * 0.97, h * 0.075]], lip * 0.7, { seg: 36 }), skinned);
  // crumbly soil, a little higher in the middle
  add(g, surfaceGeo(20, 5, (u, v) => { const a = u * Math.PI * 2, q = (r * 0.98 - lip) * v, x = Math.cos(a) * q, z = Math.sin(a) * q, k = 0.09 * r; return [x, h * 0.86 + (1 - v * v) * k + (noise((x / r) * 9, (z / r) * 9) + 0.6 * noise((x / r) * 21, (z / r) * 21)) * k * 0.6, z]; }, [1, 1]), paint('#35261b', 1));
  return h * 0.87;
}

/** A fiddle-leaf fig's leaf: broad above, narrow at the waist, wavy along the edge and bent over by its weight. */
const fiddleLeaf = (len: number, arch: number, seed: number) => surfaceGeo(4, 7, (u, v) => {
  const e = u * 2 - 1, half = len * 0.33 * Math.sin(Math.min(1, v * 0.985 + 0.015) * Math.PI) ** 0.55 * (0.62 + 0.62 * v - 0.16 * Math.sin(v * Math.PI));
  const s = e * half, a = arch * v ** 1.4, lift = Math.abs(e) ** 1.6 * half * 0.32 + Math.sin(v * 13 + seed + (e > 0 ? 1.4 : 0)) * e * e * len * 0.022;
  const y = ((arch > 0.01 ? Math.sin(a) / arch : v) * len), z = ((1 - Math.cos(a)) / Math.max(0.01, arch)) * len;
  return [s, y + Math.sin(a) * lift * 0.5, z - Math.cos(a) * lift];
});

/** Fiddle-leaf fig: a few gently bent trunks with big leaves all the way up. */
export function fig(g: Parent, w: number, h: number, seed = 7) {
  const R = Math.min(w, 0.62) / 2, r = rng(seed), bark = paint('#7c6a52', 0.95), petiole = paint('#8c9a55', 0.7);
  const ph = Math.min(0.34, h * 0.28), pr = Math.min(0.19, R * 0.72), y0 = pot(g, pr, ph, skin(() => clay(own('#c9b9a2'))));
  const n = 3, top = h - y0;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.5, hh = top * (k ? 0.62 + r() * 0.2 : 0.86), s = R * (k ? 0.46 : 0.12), ph1 = r() * 6;
    const p = (t: number) => new THREE.Vector3(Math.cos(a) * (0.022 + s * t ** 1.3) + Math.sin(t * 4 + ph1) * 0.014, y0 - 0.01 + hh * t, Math.sin(a) * (0.022 + s * t ** 1.3) + Math.cos(t * 5 + ph1) * 0.012);
    bar(g, [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => p(t).toArray()), (t) => 0.0115 - t * 0.0065 + (Math.sin(t * 60) > 0.8 ? 0.0008 : 0), bark, { seg: 26, round: 8 });
    const m = Math.round(9 + hh * 13);
    for (let i = 0; i < m; i++) {
      const t = 0.22 + (i / (m - 1)) * 0.78, q = p(t), dir = i * 2.4 + k * 1.3 + (r() - 0.5) * 0.5, young = Math.max(0, (t - 0.86) / 0.14);
      const len = (0.17 + r() * 0.075) * (1 - 0.45 * young) * Math.min(1.12, R / 0.24), up = (1.25 - t * 0.62 - young * 0.4 + (r() - 0.5) * 0.35);
      const l = sub(g, q.x, q.y, q.z); l.rotation.set(up, dir, (r() - 0.5) * 0.5, 'YXZ');
      stalk(l, [[0, 0, 0], [0, 0.03, 0]], 0.0022, petiole, 1);
      add(l, fiddleLeaf(len, 0.55 + r() * 0.75 - young * 0.4, i), leafMat(young > 0.4 ? 1 : r() < 0.75 ? 0 : 2), 0, 0.027, 0);
    }
  }
}
/** Small plant in a pot of radius r; `seed` picks the kind: round leaves on thin stalks, a bush, or upright blades. */
export function shelfPlant(g: Parent, x: number, y: number, z: number, r = 0.055, seed = 3, col = '#e6dfd2') {
  if (!thing(g, 'potted', x, y, z, r, seed, col)) return;
  const c = sub(g, x, y, z), q = rng(seed), y0 = pot(c, r, r * 1.7, clay(col)) - r * 0.04, kind = seed % 3;
  if (kind === 0) {
    for (let i = 0; i < 30; i++) {
      const t = i / 30, a = i * 2.4, out = r * (0.35 + 1.75 * t ** 0.7) * (0.85 + q() * 0.3), high = r * (2.5 - 1.7 * t) * (0.85 + q() * 0.3), size = r * (0.32 + 0.34 * t) * (0.85 + q() * 0.3);
      const p = [Math.cos(a) * out, y0 + high, Math.sin(a) * out], f = [Math.cos(a) * r * 0.15, y0, Math.sin(a) * r * 0.15];
      stalk(c, [f, [p[0] * 0.55, y0 + high * 0.72, p[2] * 0.55], p], 0.0009, paint('#8a6f4c', 0.7));
      const l = add(c, surfaceGeo(10, 2, (u, v) => { const b = u * Math.PI * 2, R = size * v; return [Math.cos(b) * R, v * v * size * -0.16 + (v < 0.01 ? size * 0.03 : 0), Math.sin(b) * R + size * 0.35]; }), leafMat(i % 4 ? 0 : 1), p[0], p[1], p[2]);
      const uv = l.geometry.getAttribute('uv') as THREE.BufferAttribute; for (let k = 0; k < uv.count; k++) { const b = uv.getX(k) * Math.PI * 2, v = uv.getY(k); uv.setXY(k, 0.5 + Math.cos(b) * v * 0.42, 0.45 + Math.sin(b) * v * 0.32); }
      l.rotation.set(0.5 + 0.55 * t + (q() - 0.5) * 0.4, Math.PI / 2 - a, 0, 'YXZ');
    }
  } else if (kind === 2) {
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, len = r * (2.4 + q() * 2.4) * (1 - i * 0.025), wid = r * (0.42 + q() * 0.16), tw = (q() - 0.5) * 1.2, R = r * 0.5 * Math.sqrt(i / 13);
      const l = add(c, surfaceGeo(4, 10, (u, v) => { const s = (u * 2 - 1) * wid / 2 * Math.min(1, (0.55 + v * 1.4)) * Math.max(0, 1 - v ** 5) ** 0.7, b = tw * v; return [Math.cos(b) * s, v * len, Math.sin(b) * s + Math.abs(u * 2 - 1) * wid * 0.22 + v * v * len * 0.1]; }), leafMat(i % 3 === 0 ? 1 : 2), Math.cos(a) * R, y0 - 0.004, Math.sin(a) * R);
      l.rotation.set(0.05 + R / r * 0.35, Math.PI / 2 - a, 0, 'YXZ');
    }
  } else for (let i = 0; i < 44; i++) {
    const t = i / 44, a = i * 2.4, len = r * (0.95 + q() * 0.55) * (0.75 + 0.5 * t), out = r * 0.5 * t, high = r * (1.5 * (1 - t)) * (0.6 + q() * 0.6);
    stalk(c, [[Math.cos(a) * out * 0.4, y0, Math.sin(a) * out * 0.4], [Math.cos(a) * out, y0 + high, Math.sin(a) * out]], 0.001, paint('#7f9150', 0.7), 1);
    const l = add(c, sprigLeaf(len, len * 0.6, 0.9 + q() * 0.7), leafMat(i % 4 === 0 ? 1 : i % 3 ? 0 : 2), Math.cos(a) * out, y0 + high, Math.sin(a) * out);
    l.rotation.set(0.35 + t * 1.0 + (q() - 0.5) * 0.3, Math.PI / 2 - a + (q() - 0.5) * 0.5, (q() - 0.5) * 0.4, 'YXZ');
  }
}

/** Table lamp: turned base and a linen shade with its bulb. */
export function tableLamp(g: Parent, x: number, y: number, z: number, h = 0.4, base: Mat = ceramic('#d9d2c4')) {
  if (!thing(g, 'lamp', x, y, z, h, matKey(base))) return;
  const bh = h * 0.55, R = h * 0.3;
  add(g, vesselGeo([[0.05, 0], [0.058, 0.006], [0.069, bh * 0.22], [0.066, bh * 0.45], [0.042, bh * 0.72], [0.018, bh * 0.9], [0.014, bh * 0.97]], 0.004, { seg: 36, floor: bh * 0.9 }), thrown(base), x, y, z);
  turned(g, [[0, 0], [0.017, 0], [0.017, 0.006], [0.009, 0.009], [0.009, 0.026], [0.012, 0.028], [0.012, 0.034], [0, 0.034]], brass(), x, y + bh * 0.97, z, 24);
  rod(g, [x, y + bh, z], [x, y + h * 0.72, z], 0.005, brass());
  shadeRing(g, x, y + h * 0.52, z, R * 0.78, R, h * 0.44);
}
/** Open drum shade with rims and a glowing bulb inside. */
export function shadeRing(g: Parent, x: number, y: number, z: number, rt: number, rb: number, h: number, color = '#f1e7d5') {
  add(g, new THREE.CylinderGeometry(rt, rb, h, 48, 1, true), shade(color), x, y + h / 2, z);
  for (const [r, yy] of [[rt, h], [rb, 0]]) add(g, new THREE.TorusGeometry(r, 0.0022, 5, 48), paint('#d8cbb3', 0.8), x, y + yy, z, Math.PI / 2);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; rod(g, [x, y + h * 0.8, z], [x + Math.cos(a) * rt, y + h, z + Math.sin(a) * rt], 0.0015, brass()); }
  ball(g, Math.min(0.032, rt * 0.4), glow('#ffe0a8', 1.5), x, y + h * 0.55, z);
}

/** A framed print, flat against the wall (front to +z). */
export function print(g: Parent, w: number, h: number, x: number, y: number, z: number, frame: Mat, which = 0) {
  const t = 0.018;
  for (const s of [-1, 1]) { board(g, t, h, 0.024, frame, x + s * (w / 2 - t / 2), y, z, 'y', 0.002); board(g, w - 2 * t, t, 0.024, frame, x, y + (s > 0 ? h - t : 0), z, 'x', 0.002); }
  board(g, w - 0.02, h - 0.02, 0.006, paint('#f6f3ec', 0.95), x, y + 0.01, z - 0.004);
  add(g, new THREE.PlaneGeometry(w - 0.12, h - 0.12), art(which), x, y + h / 2, z);
}
const art = (k: number) => picture('art' + k, 384, 384, (c) => {
  c.fillStyle = '#efe6d6'; c.fillRect(0, 0, 384, 384);
  if (k === 0) {
    const hill = (y: number, a: number, col: string) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 384); for (let x = 0; x <= 384; x += 6) c.lineTo(x, y + Math.sin(x / 60 + a) * 24 + Math.sin(x / 21 + a * 2) * 6); c.lineTo(384, 384); c.fill(); };
    c.fillStyle = '#d9824f'; c.beginPath(); c.arc(250, 110, 44, 0, 7); c.fill();
    hill(190, 1, '#c9b49a'); hill(238, 3, '#96907a'); hill(286, 5, '#5f6b58'); hill(330, 2, '#33443f');
  } else {
    for (const [x, y, r, col] of [[150, 150, 96, '#2f4a56'], [238, 214, 84, '#c96f45'], [128, 268, 58, '#d9b36a']] as const) { c.globalAlpha = 0.9; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r, r * 0.8, 0.5, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.strokeStyle = '#22292b'; c.lineWidth = 3; c.beginPath(); c.moveTo(70, 330); c.bezierCurveTo(150, 60, 230, 380, 320, 70); c.stroke();
  }
});

/** A loosely folded blanket or towel, `n` layers: one cloth going back and forth, its folds at the front and back. */
export function folded(g: Parent, w: number, d: number, h: number, m: Mat, x: number, y: number, z: number, n = 3) {
  const t = h / n, line: [number, number][] = [], half = d / 2 - t / 2, S = 7;
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, yy = t * (i + 0.5), in_ = i === n - 1 ? 0.012 : 0;
    for (let k = 0; k <= S; k++) line.push([-s * half + (s * (2 * half - in_) * k) / S, yy + noise(k * 0.8, i * 3.1) * t * 0.1 + (i ? 0.02 * t * Math.sin((k / S) * Math.PI) : 0)]);
    if (i < n - 1) for (let k = 1; k < 5; k++) { const a = (k / 5) * Math.PI; line.push([s * (half + Math.sin(a) * t * 0.5), yy + t / 2 - (Math.cos(a) * t) / 2]); }
  }
  // the cloth has two faces and is rounded off at both of its ends
  const N = line.length, dir = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(N - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  const o = t * 0.47, face = (s: number) => line.map(([p, q], i): [number, number] => [p - dir[i][1] * o * s, q + dir[i][0] * o * s]);
  const cap = (i: number, s: number) => [-0.5, 0, 0.5].map((a): [number, number] => { const c = Math.cos(a * 2) * s, k = Math.sin(a * 2) * s; return [line[i][0] + (dir[i][0] * c - dir[i][1] * -k) * o * 0.9, line[i][1] + (dir[i][1] * c + dir[i][0] * -k) * o * 0.9]; });
  const ring = [...face(1), ...cap(N - 1, 1), ...face(-1).reverse(), ...cap(0, -1)]; ring.push(ring[0]);
  const M = 9, len = ring.map((p, i) => (i ? Math.hypot(p[0] - ring[i - 1][0], p[1] - ring[i - 1][1]) : 0)); for (let i = 1; i < len.length; i++) len[i] += len[i - 1];
  const at = (i: number, v: number): [number, number, number] => { const [p, q] = ring[i], e = v * 2 - 1, wob = noise(p * 9 + 3, q * 40, e * 2) * 0.006 * Math.abs(e); return [e * (w / 2) + wob, Math.max(0.0006, q + noise(p * 8, e * 2.2, q * 30) * t * 0.07), p + noise(q * 60, e * 1.6) * 0.0025]; };
  const L = len[len.length - 1], body = surfaceGeo(ring.length - 1, M, (u, v) => at(Math.round(u * (ring.length - 1)), v)), uv = body.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * w, len[Math.round(uv.getX(i) * (ring.length - 1))] || uv.getX(i) * L);
  const a = face(1), b = face(-1), ends = [0, 1].map((v) => surfaceGeo(N - 1, 2, (u, k) => { const i = Math.round(u * (N - 1)), p = at(i, v), r2 = at(ring.length - 1 - 3 - 1 - i, v), out = Math.sin(k * Math.PI) * o * 0.5 * (v ? 1 : -1); void a; void b; return [p[0] + (r2[0] - p[0]) * k + out, p[1] + (r2[1] - p[1]) * k, p[2] + (r2[2] - p[2]) * k]; }, [d * n, t]));
  add(g, merge([body, ...ends]), m, x, y, z);
}
/** A throw laid over something of w × d at height y, with tassels on the hanging ends. */
export function throwOver(g: Parent, w: number, d: number, y: number, x: number, z: number, m: Mat, drop: { l?: number; r?: number; f?: number; b?: number }, seed = 4) {
  const geo = drapeGeo(w, d, drop, { fold: 0.008, r: 0.045, wrinkle: 0.003, seed, lift: 0.006, step: 0.04 }), p = geo.getAttribute('position'), r = rng(seed);
  add(g, geo, m, x, y, z);
  // tassels, knotted into every hanging end, bending a little as they fall
  const row = (geo.userData.nu as number) + 1, rows = p.count / row;
  const ends: [number | undefined, (t: number) => number][] = [[drop.l, (t) => t * (rows - 1) * row], [drop.r, (t) => t * (rows - 1) * row + row - 1], [drop.f, (t) => (rows - 1) * row + t * (row - 1)], [drop.b, (t) => t * (row - 1)]];
  ends.forEach(([hang, at], e) => {
    if (!hang || hang < 0.15) return;
    const n = Math.round((e < 2 ? d : w) / 0.014), step = e < 2 ? row : 1, count = e < 2 ? rows : row;
    for (let k = 0; k <= n; k++) {
      const t = Math.min(count - 1.001, (k / n) * (count - 1)), i = at(0) + Math.floor(t) * step, f = t % 1, c = [0, 1, 2].map((q) => p.getComponent(i, q) * (1 - f) + p.getComponent(i + step, q) * f);
      const len = 0.045 + r() * 0.015, dx = (r() - 0.5) * 0.014, dz = (r() - 0.5) * 0.014;
      stalk(g, [[x + c[0], y + c[1] + 0.003, z + c[2]], [x + c[0] + dx * 0.3, y + c[1] - len * 0.5, z + c[2] + dz * 0.3], [x + c[0] + dx, y + c[1] - len, z + c[2] + dz]], 0.0018, m, 2);
    }
  });
}

/** A shirt, dress or coat on a hanger; faces along x, hook at the origin's height y. */
export function garment(g: Parent, x: number, y: number, z: number, len: number, col: string, wide = 0.42, thick = 0.045, seed = 1, weave: 'cotton' | 'linen' | 'wool' = 'cotton', turn = 0) {
  const c = sub(g, x, y, z, turn);
  bar(c, [[0, -0.05, 0], [0, -0.01, 0], [0, 0.012, 0.012], [0, 0.004, 0.026]], 0.0016, metal(), { seg: 12, round: 5 });
  bar(c, [[0, -0.12, -wide / 2 + 0.03], [0, -0.055, -0.03], [0, -0.05, 0], [0, -0.055, 0.03], [0, -0.12, wide / 2 - 0.03]], 0.006, paint('#a8794a', 0.6), { seg: 16, round: 6 });
  // the cloth: narrow at the neck, sloping shoulders, folds towards the hem
  const N = 26, M = 12;
  const at = (a: number, v: number): [number, number, number] => {
    const sh = Math.min(1, 0.22 + Math.sqrt(Math.min(1, v * 6)) * 0.78), half = (wide / 2) * sh * (1 - 0.06 * v);
    const t = (thick / 2) * (0.35 + Math.min(1, v * 4) * 0.65);
    const cx = Math.cos(a), sz = Math.sin(a);
    const f = 1 + Math.sin(a * 9 + seed + v * 2) * 0.28 * v;
    return [cx * t * f, -0.055 - 0.07 * Math.min(1, v * 6) * Math.abs(sz) - v * len, Math.sign(sz) * Math.abs(sz) ** 0.8 * half];
  };
  add(c, surfaceGeo(N, M, (u, v) => at(-u * Math.PI * 2, v), [wide * 2, len]), fabric(col, weave));
}
export const WARDROBE_COLORS = ['#f1ede4', '#2f3e52', '#8a9a86', '#c7a27c', '#3b3b3e', '#b0563f', '#d9d2c5', '#5c7288', '#e7d9c0', '#7a5a52', '#4a5a48', '#cfd5d8'];
/** Clothes along a rail from x0 to x1. */
export function clothesRail(g: Parent, x0: number, x1: number, y: number, z: number, len: number, seed: number, wide = 0.42) {
  rod(g, [x0, y, z], [x1, y, z], 0.0125, metal('#b9bdc1', 0.25));
  const r = rng(seed);
  for (let x = x0 + 0.05, i = Math.floor(r() * 9); x < x1 - 0.04; x += 0.05 + r() * 0.045, i++) {
    const coat = r() < 0.3;
    garment(g, x, y + 0.008, z, len * (0.62 + r() * 0.38), WARDROBE_COLORS[(i * 5 + seed) % WARDROBE_COLORS.length], wide, coat ? 0.07 : 0.045, i, coat ? 'wool' : 'cotton', (r() - 0.5) * 0.12);
  }
}

/** One shoe, toe to +z. */
export function shoe(g: Parent, x: number, y: number, z: number, col: string, side = 1, ry = 0, k = 1) {
  const s = sub(g, x, y, z, ry); s.scale.setScalar(k);
  const up = col === '#6b452c' ? paint(col, 0.4) : fabric(col, 'cotton'), soleM = paint(col === '#f0eee8' ? '#e9e6df' : '#efece4', 0.7);
  loft(s, [{ y: 0, w: 0.082, d: 0.27 }, { y: 0.004, w: 0.09, d: 0.28 }, { y: 0.022, w: 0.092, d: 0.284 }, { y: 0.026, w: 0.086, d: 0.276 }], soleM, side * 0.003, 0, 0, { n: 2.5, seg: 32 });
  loft(s, [{ y: 0.024, w: 0.086, d: 0.272 }, { y: 0.045, w: 0.086, d: 0.262, z: -0.004 }, { y: 0.064, w: 0.078, d: 0.2, z: -0.034 }, { y: 0.082, w: 0.07, d: 0.142, z: -0.062 }, { y: 0.1, w: 0.068, d: 0.112, z: -0.076 }, { y: 0.099, w: 0.056, d: 0.1, z: -0.076 }, { y: 0.05, w: 0.05, d: 0.092, z: -0.074 }], up, 0, 0, 0, { n: 2.3, seg: 32 });
  for (let i = 0; i < 4; i++) rod(s, [-0.022, 0.066 + i * 0.008, 0.012 - i * 0.018], [0.022, 0.066 + i * 0.008, 0.012 - i * 0.018], 0.0022, paint('#f4f2ec', 0.8));
}

/** Flat-screen on a foot or bare; bottom at y, facing +z. */
export function screen(g: Parent, w: number, h: number, x: number, y: number, z: number, which: 'tv' | 'desk') {
  add(g, boxGeo(w, h, 0.022, { r: 0.004 }), plastic('#141517'), x, y + h / 2, z);
  board(g, w * 0.55, h * 0.45, 0.03, plastic('#1b1c1f'), x, y + h * 0.12, z - 0.022, 'x', 0.01);
  const m = which === 'desk' ? picture('desk', 512, 300, (c) => {
    const gr = c.createLinearGradient(0, 0, 512, 300); gr.addColorStop(0, '#27415c'); gr.addColorStop(0.55, '#5c7f8f'); gr.addColorStop(1, '#d9a884');
    c.fillStyle = gr; c.fillRect(0, 0, 512, 300);
    c.fillStyle = '#f7f7f5'; c.fillRect(70, 40, 250, 205); c.fillStyle = '#dcdfe3'; c.fillRect(70, 40, 250, 16);
    c.fillStyle = '#b9bfc6'; for (let i = 0; i < 9; i++) c.fillRect(88, 74 + i * 17, 120 + ((i * 53) % 90), 5);
    c.fillStyle = '#20242a'; c.fillRect(290, 90, 160, 150); c.fillStyle = '#7fc8a9'; for (let i = 0; i < 8; i++) c.fillRect(302 + (i % 3) * 8, 106 + i * 15, 40 + ((i * 37) % 80), 4);
  }, { emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.15 }) : picture('tv', 64, 36, (c) => { const gr = c.createLinearGradient(0, 0, 64, 36); gr.addColorStop(0, '#0d0e11'); gr.addColorStop(0.5, '#17191d'); gr.addColorStop(1, '#090a0c'); c.fillStyle = gr; c.fillRect(0, 0, 64, 36); }, { roughness: 0.08, metalness: 0.2 });
  add(g, new THREE.PlaneGeometry(w - 0.012, h - 0.014), m, x, y + h / 2 + 0.002, z + 0.0116);
}

/** Bar handle on a front, along x or y. */
export function handle(g: Parent, len: number, x: number, y: number, z: number, axis: 'x' | 'y', m: Mat = blackMetal()) {
  const h = len / 2, o = 0.026;
  const P = (s: number, k: number): number[] => (axis === 'x' ? [x + s, y, z + k] : [x, y + s, z + k]);
  rod(g, P(-h, o), P(h, o), 0.005, m);
  for (const s of [-h * 0.8, h * 0.8]) rod(g, P(s, 0), P(s, o), 0.0042, m);
}
export const knob = (g: Parent, x: number, y: number, z: number, m: Mat = brass(), r = 0.014) => add(g, new THREE.LatheGeometry([[0, 0], [r * 0.45, 0], [r * 0.4, r * 0.7], [r, r * 1.2], [r * 0.9, r * 1.7], [0, r * 1.9]].map(([a, b]) => new THREE.Vector2(a, b)), 20), m, x, y, z, Math.PI / 2);

export const throwColor = (col: string) => accentOr(tint(col, 0.5));
