// The small things on tables and shelves as objects of their own. Two sorts share this file:
//  - what the pieces are shown with (a vase on the sideboard, the books in the bookcase): each has an operation in
//    OPS that draws it. `Furniture.style` says which, with its measures, so an object taken off a piece (unpack.ts)
//    looks exactly as it did there. Styles are stored in people's designs: keep the operations and the order
//    of their arguments.
//  - further objects from the catalogue (objects.ts), drawn by the functions below.

import * as THREE from 'three';
import * as bedroom from './bedroom';
import { bowl, books, candle, folded, fruit, mug, pot, shelfPlant, stack, tableLamp, twigs, vase } from './decor';
import * as dining from './dining';
import {
  add, ball, bar, blackMetal, board, boxGeo, brass, ceramic, clay, disc, drum, fabric, fittings, glass, leafGeo, leafMat, loft, matFrom, metal, own, paint, picture, plastic, rng, rod, roundRect, skin, slab, steel, sub, surfaceGeo,
  tint, turned, wf, wood, type Mat, type Parent,
} from './kit';
import { basket, soundbar, tray, tv } from './living';
import { elevation, type Piece } from './piece';
import type { Noted } from './styling';
import { framed } from './wallpieces';
import { OBJECTS } from '../objects';

const STD = Object.fromEntries(OBJECTS.map((o) => [o.kind, o]));

type Arg = number | string;
/** The material written down, unless the user picked another for this object. */
const pick = (key: Arg): Mat => skin(() => (own('') ? clay(own('')) : matFrom(String(key))));
const n = Number;

type Op = (g: Parent, x: number, y: number, z: number, a: Arg[]) => void;
const OPS: Record<string, Op> = {
  books: (g, x, y, z, [w, h, d, s]) => books(g, x - n(w) / 2, x + n(w) / 2, y, z, n(h), n(d), n(s)),
  stack: (g, x, y, z, [k, s, w, d]) => { stack(g, x, y, z, n(k), n(s), n(w), n(d)); },
  vase: (g, x, y, z, [h, m, k]) => { vase(g, x, y, z, n(h), pick(m), n(k)); },
  twigs: (g, x, y, z, [h, s, leafy]) => twigs(g, x, y, z, n(h), n(s), !!n(leafy)),
  bowl: (g, x, y, z, [r, h, m]) => bowl(g, n(r), n(h), pick(m), x, y, z),
  fruit: (g, x, y, z, [r]) => fruit(g, x, y, z, n(r)),
  mug: (g, x, y, z, [c, a]) => mug(g, x, y, z, own(String(c)), n(a)),
  candle: (g, x, y, z, [h]) => candle(g, x, y, z, n(h)),
  potted: (g, x, y, z, [r, s, c]) => shelfPlant(g, x, y, z, n(r), n(s), own(String(c))),
  lamp: (g, x, y, z, [h, m]) => tableLamp(g, x, y, z, n(h), pick(m)),
  tray: (g, x, y, z, [r]) => tray(g, x, y, z, n(r)),
  basket: (g, x, y, z, [w, h, d]) => basket(g, x, y, z, n(w), n(h), n(d)),
  framed: (g, x, y, z, [w, h, t, m, k, lean, deep]) => framed(sub(g, x, y, z), n(w), n(h), n(t), pick(m), n(k), n(lean), n(deep)),
  tv: (g, x, y, z, [w]) => tv(g, x, y, z, n(w)),
  soundbar: (g, x, y, z, [w]) => soundbar(g, x, y, z, n(w)),
  salver: (g, x, y, z) => bedroom.salver(g, x, y, z),
  monitor: (g, x, y, z) => bedroom.monitor(g, x, y, z),
  keyboard: (g, x, y, z) => bedroom.keyboard(g, x, y, z),
  notebook: (g, x, y, z, [m]) => bedroom.notebook(g, x, y, z, pick(m)),
  'arm-lamp': (g, x, y, z) => bedroom.lampArm(g, x, y, z),
  utensils: (g, x, y, z) => dining.utensils(g, x, y, z),
  boards: (g, x, y, z) => dining.boards(g, x, y, z),
  kettle: (g, x, y, z) => dining.kettle(g, x, y, z),
  bottle: (g, x, y, z, [r, h, m]) => dining.bottle(g, x, y, z, n(r), n(h), pick(m)),
  flacon: (g, x, y, z, [r, h, m]) => dining.flacon(g, x, y, z, n(r), n(h), pick(m)),
  loaf: (g, x, y, z, [turn]) => dining.loaf(g, x, y, z, n(turn)),
  jar: (g, x, y, z, [r, h, c]) => dining.jar(g, x, y, z, n(r), n(h), own(String(c))),
  plates: (g, x, y, z, [r, k, c]) => dining.plates(g, x, y, z, n(r), n(k), own(String(c))),
};
/** What each operation is in the catalogue. */
const KIND: Record<string, string> = {
  books: 'book-row', stack: 'book-stack', vase: 'vase', bowl: 'bowl', mug: 'mug', candle: 'candle', potted: 'plant-small', lamp: 'table-lamp', tray: 'tray', basket: 'storage-basket', framed: 'photo-frame', tv: 'tv', soundbar: 'soundbar',
  salver: 'tray', monitor: 'monitor', keyboard: 'keyboard', notebook: 'notebook', 'arm-lamp': 'desk-lamp', utensils: 'jars', boards: 'cutting-boards', kettle: 'kettle', bottle: 'bottle', flacon: 'soap', loaf: 'loaf', jar: 'jar', plates: 'plates',
  twigs: 'vase-twigs', fruit: 'fruit-bowl',
};

/** One thing of a style: an operation at a place, with its arguments. */
export interface Part { op: string; x: number; y: number; z: number; args: Arg[] }
const r4 = (v: Arg) => (typeof v === 'number' ? +v.toFixed(4) : v);
export const writeStyle = (parts: Part[]) => parts.map((p) => [p.op, p.x, p.y, p.z, ...p.args].map(r4).join(' ')).join('; ');
const readStyle = (style: string): Part[] => style.split(';').map((s) => { const [op, x, y, z, ...args] = s.trim().split(/\s+/); return { op, x: n(x) || 0, y: n(y) || 0, z: n(z) || 0, args }; });
/** What an object made of these parts is called in the catalogue: twigs make a vase one with twigs. */
export const kindOfParts = (parts: Part[]) => (parts.some((p) => p.op === 'twigs') ? 'vase-twigs' : parts.some((p) => p.op === 'fruit') ? 'fruit-bowl' : KIND[parts[0].op]);

function drawParts(parts: Part[]): THREE.Group {
  const g = new THREE.Group();
  for (const p of parts) OPS[p.op]?.(g, p.x, p.y, p.z, p.args);
  return g;
}
const sizes = new Map<string, { w: number; d: number; h: number }>();
/** Width, depth and height of a style as it is drawn, around its own middle. */
export function styleSize(style: string, drawn?: THREE.Object3D): { w: number; d: number; h: number } {
  let s = sizes.get(style);
  if (!s) {
    const g = drawn ?? drawParts(readStyle(style)), b = new THREE.Box3().setFromObject(g);
    s = b.isEmpty() ? { w: 0.1, d: 0.1, h: 0.1 } : { w: 2 * Math.max(-b.min.x, b.max.x), d: 2 * Math.max(-b.min.z, b.max.z), h: b.max.y };
    sizes.set(style, s);
    if (!drawn) g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  }
  return s;
}
const close = (a: number, b: number) => Math.abs(a / b - 1) < 0.01;
/** An object in the style noted with it, stretched when it was given another size. */
export function styled({ g, f, w, d }: Piece) {
  const parts = readStyle(f.style!), size = styleSize(f.style!);
  const kx = close(w, size.w) ? 1 : w / size.w, kz = close(d, size.d) ? 1 : d / size.d;
  // a longer row of books has more books, not thicker ones
  const row = parts.length === 1 && parts[0].op === 'books';
  if (row) parts[0].args[0] = n(parts[0].args[0]) * kx;
  const c = drawParts(parts);
  c.position.y = elevation(f);
  c.scale.set(row ? 1 : kx, row ? 1 : Math.sqrt(kx * kz), kz);
  g.add(c);
}

/** An object found in a piece: where its middle stands (y = up, turn in radians about it), its size and its style. */
export interface Thing { kind: string; style: string; x: number; y: number; z: number; turn: number; w: number; d: number; h: number }
/** What was noted while a piece was built, as objects. What stands in or on another one is part of that: twigs in a vase. */
export function asThings(notes: Noted[]): Thing[] {
  const at = notes.map((q) => {
    let top: THREE.Object3D = q.g as THREE.Object3D; while (top.parent) top = top.parent;
    top.updateMatrixWorld(true);
    const m = (q.g as THREE.Object3D).matrixWorld, e = m.elements, p = new THREE.Vector3(q.x, q.y, q.z).applyMatrix4(m), turn = Math.atan2(-e[2], e[0]);
    const part: Part = { op: q.op, x: 0, y: 0, z: 0, args: q.args }, b = new THREE.Box3().setFromObject(drawParts([part]));
    return { p, turn, part, b };
  }).filter((q) => !q.b.isEmpty()).sort((a, b) => a.p.y - b.p.y);
  const made: { p: THREE.Vector3; turn: number; b: THREE.Box3; parts: Part[] }[] = [];
  for (const q of at) {
    const local = (o: (typeof made)[0]) => q.p.clone().sub(o.p).applyAxisAngle(new THREE.Vector3(0, 1, 0), -o.turn);
    const host = made.find((o) => {
      const l = local(o), rise = l.y;
      if (rise < 0.004 || rise > o.b.max.y + 0.02) return false;
      return l.x > o.b.min.x && l.x < o.b.max.x && l.z > o.b.min.z && l.z < o.b.max.z;
    });
    if (!host) { made.push({ p: q.p, turn: q.turn, b: q.b.clone(), parts: [q.part] }); continue; }
    const l = local(host);
    host.parts.push({ ...q.part, x: l.x, y: l.y, z: l.z });
    host.b.union(q.b.clone().translate(l));
  }
  return made.map(({ p, turn, b, parts }) => {
    // the middle of what is seen is the middle of the object
    const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, c = new THREE.Vector3(cx, 0, cz).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(p);
    const style = writeStyle(parts.map((q) => ({ ...q, x: q.x - cx, z: q.z - cz })));
    return { kind: kindOfParts(parts), style, x: c.x, y: c.y, z: c.z, turn, w: b.max.x - b.min.x, d: b.max.z - b.min.z, h: b.max.y };
  });
}

// ---------------------------------------------------------------- objects from the catalogue

const at = (p: Piece) => sub(p.g, 0, elevation(p.f), 0);
/** The size of the piece over its catalogue size, for things made to fixed measures. */
const fit = (p: Piece, w: number, d: number) => { const g = at(p), k = p.w / w, q = p.d / d; g.scale.set(k, Math.sqrt(k * q), q); return g; };

function storageBox(p: Piece) {
  const g = at(p), { w, d, h } = p, m = skin(() => fabric(own('#c9bda8'), 'linen'));
  board(g, w - 0.008, h * 0.74, d - 0.008, m, 0, 0, 0, 'x', 0.006); board(g, w, h * 0.3, d, m, 0, h * 0.7, 0, 'x', 0.007);
  board(g, 0.07, 0.035, 0.003, brass(), 0, h * 0.34, d / 2 - 0.003, 'x', 0.001); board(g, 0.056, 0.022, 0.001, paint('#f4efe4', 0.9), 0, h * 0.34 + 0.0065, d / 2 - 0.0006, 'x', 0.0002);
}
const COVERS = ['#d9cfbd', '#b5603f', '#5c7288', '#e9e2d2', '#33413d'];
function magazines(p: Piece) {
  const g = at(p), { w, d, h } = p, r = rng(11), k = Math.max(2, Math.round(h / 0.0075));
  for (let i = 0; i < k; i++) {
    const c = sub(g, (r() - 0.5) * 0.02, i * (h / k), (r() - 0.5) * 0.015, i === k - 1 ? 0.12 : (r() - 0.5) * 0.12);
    board(c, w * 0.74, h / k - 0.0012, d * 0.9, paint('#f1ece0', 0.8), 0, 0.0004, 0, 'x', 0.0005); board(c, w * 0.75, 0.0008, d * 0.91, paint(COVERS[i % 5], 0.35), 0, h / k - 0.001, 0, 'x', 0.0002);
    if (i === k - 1) { board(c, w * 0.5, 0.0006, d * 0.12, paint('#fbf8f1', 0.4), 0, h / k, -d * 0.31, 'x', 0.0001); disc(c, w * 0.17, 0.0006, paint('#c96f45', 0.4), w * 0.03, h / k, d * 0.1, 40); }
  }
}
function tableClock(p: Piece) {
  const g = at(p), { w, d, h } = p, R = Math.min(w, h - 0.012) / 2, y = h - R, m = skin(() => wf('walnut'));
  drum(g, R, d * 0.7, m, 0, y, 0, 'z', 64); drum(g, R * 0.86, 0.002, paint('#f6f2e8', 0.7), 0, y, d * 0.35, 'z', 56);
  for (const s of [-1, 1]) rod(g, [s * R * 0.55, 0, d * 0.12], [s * R * 0.45, y - R * 0.75, 0], 0.005, brass());
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; add(g, boxGeo(0.0022, i % 3 ? 0.005 : 0.01, 0.001, { r: 0.0003 }), paint('#2a2927'), Math.sin(a) * R * 0.73, y + Math.cos(a) * R * 0.73, d * 0.35 + 0.0015, 0, 0, -a); }
  const z = d * 0.35 + 0.003, hand = (a: number, l: number, t: number) => rod(g, [0, y, z], [Math.sin(a) * l, y + Math.cos(a) * l, z], t, paint('#2a2927'));
  hand(-1.05, R * 0.42, 0.0016); hand(1.05, R * 0.62, 0.0011); ball(g, 0.004, brass(), 0, y, z);
}
const earth = () => picture('globe', 768, 384, (c) => {
  c.fillStyle = '#7f9fae'; c.fillRect(0, 0, 768, 384);
  c.strokeStyle = 'rgba(255,255,255,.22)'; for (let i = 1; i < 12; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, 384); c.moveTo(0, i * 32); c.lineTo(768, i * 32); c.stroke(); }
  // the continents, roughly: [longitude, latitude] of their outlines
  const land: [string, [number, number][]][] = [
    ['#c9b27e', [[-165, 65], [-120, 70], [-85, 70], [-60, 52], [-75, 40], [-82, 27], [-97, 27], [-97, 17], [-83, 9], [-105, 21], [-120, 35], [-125, 49], [-150, 60]]],
    ['#a9b47c', [[-78, 8], [-60, 10], [-36, -7], [-40, -22], [-57, -36], [-68, -54], [-74, -48], [-70, -18], [-81, -5]]],
    ['#d2a56c', [[-16, 14], [-8, 34], [10, 37], [32, 31], [43, 11], [51, 11], [40, -14], [32, -29], [19, -34], [12, -16], [9, 4], [-8, 5]]],
    ['#b9b98a', [[-9, 38], [0, 50], [6, 58], [22, 70], [60, 70], [105, 77], [170, 68], [160, 60], [140, 52], [122, 38], [120, 24], [108, 12], [100, 4], [95, 18], [80, 8], [72, 20], [58, 25], [45, 13], [35, 32], [27, 38], [15, 40], [4, 43]]],
    ['#cf9d70', [[114, -22], [131, -12], [143, -12], [153, -27], [146, -39], [130, -32], [116, -34]]], ['#f0eee6', [[-180, -90], [180, -90], [180, -74], [60, -67], [-60, -72], [-180, -78]]], ['#eceae2', [[-55, 60], [-22, 71], [-30, 83], [-60, 81]]],
  ];
  for (const [col, pts] of land) { c.fillStyle = col; c.strokeStyle = 'rgba(70,55,35,.45)'; c.lineWidth = 1.5; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo']((x + 180) / 360 * 768, (90 - y) / 180 * 384)); c.closePath(); c.fill(); c.stroke(); }
}, { roughness: 0.4 });
function globe(p: Piece) {
  const g = at(p), { h } = p, R = Math.min(p.w, p.d) * 0.42, y = h - R - 0.012, m = skin(() => brass());
  turned(g, [[0, 0], [R * 0.66, 0], [R * 0.66, 0.01], [R * 0.3, 0.022], [0.008, 0.034], [0.008, y - R - 0.012], [0, y - R - 0.012]], skin(() => wf('walnut')), 0, 0, 0, 40);
  const c = sub(g, 0, y, 0); c.rotation.z = -0.41;
  add(c, new THREE.SphereGeometry(R, 48, 32), earth()).rotation.y = -1.9;
  bar(c, [...Array(13).keys()].map((i) => { const a = -Math.PI / 2 + (i / 12) * Math.PI; return [Math.cos(a) * (R + 0.009), Math.sin(a) * (R + 0.009), 0] as [number, number, number]; }), 0.0038, m, { seg: 40, round: 8 });
  for (const s of [-1, 1]) ball(c, 0.006, m, 0, s * (R + 0.008), 0);
}
function teddy(p: Piece) {
  const g = fit(p, 0.22, 0.2), m = skin(() => fabric(own('#b98a5c'), 'boucle')), pale = fabric('#e3cda8', 'boucle'), dark = paint('#241c17', 0.25);
  const blob = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, mm = m) => add(g, new THREE.SphereGeometry(r, 26, 18), mm, x, y, z).scale.set(sx, sy, sz);
  blob(0.066, 0, 0.074, -0.02, 1, 1.12, 0.92); blob(0.044, 0, 0.074, 0.013, 1, 1.15, 0.8, pale); blob(0.055, 0, 0.188, -0.012, 1.06, 0.96, 0.95);
  for (const s of [-1, 1]) {
    blob(0.021, s * 0.043, 0.234, -0.016, 1, 1, 0.55); blob(0.0135, s * 0.043, 0.234, -0.007, 1, 1, 0.5, pale);
    blob(0.028, s * 0.052, 0.029, 0.048, 0.95, 0.95, 1.55); blob(0.02, s * 0.053, 0.03, 0.084, 1, 1, 0.45, pale);
    blob(0.023, s * 0.075, 0.105, 0.01, 0.85, 1.75, 0.95); blob(0.0055, s * 0.021, 0.2, 0.038, 1, 1, 1, dark);
  }
  blob(0.024, 0, 0.176, 0.036, 1.15, 0.85, 0.8, pale); blob(0.0075, 0, 0.185, 0.055, 1.3, 0.9, 0.7, dark);
}
function cactus(p: Piece) {
  const g = at(p), { h } = p, R = Math.min(p.w, p.d) / 2, ph = h * 0.38, y0 = pot(g, R, ph, skin(() => clay(own('#b5694a')))), green = paint('#5c7f4f', 0.75), thorn = paint('#efe6cc', 0.9), ribs = 11, H = h - y0, q = R * 0.58;
  const at2 = (a: number, v: number): [number, number, number] => { const k = q * Math.sin(Math.min(1, 0.16 + v * 0.9) * Math.PI) ** 0.55 * (1 + 0.1 * Math.abs(Math.cos((a * ribs) / 2))); return [Math.cos(a) * k, y0 + v * H, Math.sin(a) * k]; };
  add(g, surfaceGeo(ribs * 8, 18, (u, v) => at2(-u * Math.PI * 2, v), [0.3, H]), green);
  for (let i = 0; i < ribs; i++) for (let j = 1; j < 9; j++) { const a = (i / ribs) * Math.PI * 2, [x, y, z] = at2(a, j / 9.5); for (const t of [-0.4, 0.4]) rod(g, [x, y, z], [x + Math.cos(a + t) * 0.007, y + 0.003, z + Math.sin(a + t) * 0.007], 0.0004, thorn); }
}
/** Pothos: long vines over the rim of the pot, hanging down in front of a shelf's edge or lying on the top. */
function trailing(p: Piece) {
  const g = at(p), { w, d, h } = p, R = Math.min(w, d) * 0.25, ph = Math.min(R * 1.7, h * 0.62), y0 = pot(g, R, ph, skin(() => ceramic(own('#ece6da')))), r = rng(23), stem = paint('#7f9a58', 0.8);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + r() * 0.4, rx = w / 2 - 0.02, rz = d / 2 - 0.02, out = 0.72 + r() * 0.28;
    const P = (t: number) => { const k = t < 0.3 ? (t / 0.3) * R * 0.9 : R * 0.9 + (t - 0.3) / 0.7 * (Math.min(rx, rz) * out - R * 0.9); return new THREE.Vector3(Math.cos(a) * k * (rx > rz ? 1 + 0.2 * t : 1), Math.max(0.012, t < 0.35 ? y0 + (h - y0) * Math.sin((t / 0.35) * 1.9) : THREE.MathUtils.lerp(y0 + (h - y0) * 0.94, 0.012, ((t - 0.35) / 0.65) ** 0.8)), Math.sin(a) * k); };
    bar(g, [0, 0.2, 0.35, 0.55, 0.75, 1].map((t) => P(t).toArray()), 0.0016, stem, { seg: 16, round: 5 });
    for (let k = 1; k < 9; k++) { const q = P(k / 8.4), len = 0.04 + r() * 0.018, l = add(g, leafGeo(len, len * 0.8, 0.7, 0.2), leafMat(k % 3 ? 2 : 3), q.x, q.y, q.z); l.rotation.set(0.8 + r() * 0.5, Math.PI / 2 - a + (k % 2 ? 0.8 : -0.8), 0, 'YXZ'); }
  }
}
function towels(p: Piece) {
  const g = at(p), { w, d, h } = p, c = own('#d8cdb9');
  folded(g, w, d, h * 0.38, skin(() => fabric(c, 'boucle')), 0, 0, 0, 2); folded(g, w * 0.97, d * 0.97, h * 0.34, fabric('#f1ece1', 'boucle'), 0, h * 0.38, 0, 2); folded(g, w * 0.92, d * 0.93, h * 0.28, fabric(tint(c, -0.22), 'boucle'), 0.004, h * 0.72, 0, 2);
}
function speaker(p: Piece) {
  const g = at(p), { w, d, h } = p, z = d / 2;
  board(g, w, h, d, skin(() => wf('walnut')), 0, 0, 0, 'y', 0.006); board(g, w - 0.014, h - 0.014, 0.006, paint('#1d1e20', 0.7), 0, 0.007, z - 0.001, 'y', 0.002);
  for (const [y, r] of [[h * 0.34, w * 0.36], [h * 0.76, w * 0.17]]) {
    drum(g, r, 0.006, metal('#6b6e72', 0.35), 0, y, z + 0.004, 'z', 48);
    const c = turned(g, [[0, 0.004], [r * 0.28, 0.003], [r * 0.34, -0.001], [r * 0.8, 0.007], [r * 0.93, 0.009]], paint('#2b2c2f', 0.6), 0, y, z + 0.001, 40); c.rotation.x = Math.PI / 2;
    ball(g, r * 0.27, paint('#17181a', 0.35), 0, y, z + 0.004).scale.z = 0.5;
  }
}
function recordPlayer(p: Piece) {
  const g = at(p), { w, d, h } = p, H = h * 0.6, R = Math.min(w * 0.36, d * 0.44), x = -w * 0.1;
  for (const s of [-1, 1]) for (const q of [-1, 1]) disc(g, 0.018, 0.018, blackMetal(), s * (w / 2 - 0.04), 0, q * (d / 2 - 0.04), 20);
  board(g, w, H - 0.016, d, skin(() => wf('walnut')), 0, 0.016, 0, 'x', 0.006);
  disc(g, R, 0.012, metal('#b9bcc0', 0.25), x, H + 0.001, 0, 64); disc(g, R * 0.97, 0.003, paint('#141416', 0.28), x, H + 0.013, 0, 64);
  for (let i = 0; i < 6; i++) add(g, new THREE.TorusGeometry(R * (0.45 + i * 0.09), 0.0006, 4, 64), paint('#2c2c30', 0.2), x, H + 0.016, 0, Math.PI / 2);
  disc(g, R * 0.33, 0.0008, paint('#c4532f', 0.6), x, H + 0.016, 0, 40); rod(g, [x, H + 0.01, 0], [x, H + 0.026, 0], 0.003, metal());
  const ax = w / 2 - 0.055, az = -d / 2 + 0.07; disc(g, 0.024, 0.02, blackMetal(), ax, H, az, 28); rod(g, [ax, H + 0.02, az], [ax, H + 0.04, az], 0.007, metal());
  bar(g, [[ax, H + 0.038, az - 0.03], [ax, H + 0.038, az + 0.1], [ax - 0.05, H + 0.03, d * 0.24]], 0.0036, metal(), { seg: 20 }); board(g, 0.018, 0.01, 0.034, blackMetal(), ax - 0.055, H + 0.019, d * 0.26, 'z', 0.002);
  for (const k of [0, 1]) disc(g, 0.011, 0.012, metal(), ax + 0.005 - k * 0.032, H, d / 2 - 0.035, 24);
}
function laptop(p: Piece) {
  const g = fit(p, 0.32, 0.3), m = skin(() => metal(own('#c3c6ca'), 0.35)), key = plastic('#232427');
  add(g, boxGeo(0.32, 0.012, 0.22, { r: 0.005 }), m, 0, 0.008, 0.035); board(g, 0.275, 0.0008, 0.1, plastic('#2f3134'), 0, 0.0138, 0.002, 'x', 0.0003); board(g, 0.1, 0.0006, 0.062, metal('#aeb2b6', 0.4), 0, 0.0138, 0.103, 'x', 0.0002);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 13; c++) if (r < 4 || c < 3 || c > 8) board(g, 0.0175, 0.0014, 0.0155, key, -0.126 + c * 0.021, 0.0144, -0.036 + r * 0.019, 'x', 0.0006);
  board(g, 0.1, 0.0014, 0.0155, key, -0.02, 0.0144, 0.04, 'x', 0.0006);
  const s = sub(g, 0, 0.012, -0.075); s.rotation.x = -0.3; add(s, boxGeo(0.32, 0.205, 0.006, { r: 0.0028 }), m, 0, 0.104, 0);
  bedroomScreen(s);
}
/** The picture on the laptop: the same one as on the desk's screen. */
function bedroomScreen(s: Parent) {
  const m = picture('laptop', 512, 320, (c) => {
    const k = c.createLinearGradient(0, 0, 512, 320); k.addColorStop(0, '#385a6b'); k.addColorStop(0.6, '#c78f6a'); k.addColorStop(1, '#e9cfa8'); c.fillStyle = k; c.fillRect(0, 0, 512, 320);
    c.fillStyle = '#f7f6f2'; c.fillRect(60, 44, 300, 216); c.fillStyle = '#dedcd5'; c.fillRect(60, 44, 300, 16); c.fillStyle = '#b9b7ae'; for (let i = 0; i < 10; i++) c.fillRect(82, 80 + i * 16, 130 + ((i * 53) % 110), 5);
  }, { emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.15 });
  board(s, 0.312, 0.196, 0.0006, plastic('#0f1012'), 0, 0.0065, 0.0032, 'x', 0.0002); add(s, new THREE.PlaneGeometry(0.3, 0.184), m, 0, 0.1055, 0.0039).castShadow = false;
}
function coffeeMaker(p: Piece) {
  const g = fit(p, 0.2, 0.3), m = skin(() => plastic(own('#232427')));
  board(g, 0.19, 0.035, 0.29, m, 0, 0, 0, 'x', 0.01); board(g, 0.19, 0.29, 0.1, m, 0, 0.035, -0.095, 'y', 0.012); board(g, 0.19, 0.095, 0.24, m, 0, 0.24, -0.025, 'x', 0.014);
  disc(g, 0.062, 0.004, metal('#7b7f84', 0.35), 0, 0.035, 0.045, 40); turned(g, [[0.03, 0], [0.052, 0.035], [0, 0.035]], blackMetal(), 0, 0.206, 0.045, 32);
  turned(g, [[0, 0], [0.056, 0], [0.066, 0.03], [0.064, 0.07], [0.046, 0.115], [0.048, 0.128]], glass('#cfd8da', 0.3), 0, 0.04, 0.045, 40); turned(g, [[0, 0.002], [0.054, 0.002], [0.0635, 0.03], [0.0625, 0.06], [0, 0.06]], paint('#2b170d', 0.2), 0, 0.04, 0.045, 36);
  disc(g, 0.049, 0.01, blackMetal(), 0, 0.165, 0.045, 36); bar(g, [[0, 0.155, 0.093], [0, 0.155, 0.128], [0, 0.085, 0.128], [0, 0.075, 0.108]], 0.0065, blackMetal(), { seg: 16 });
  board(g, 0.1, 0.03, 0.002, steel(), 0, 0.275, 0.095, 'x', 0.001); drum(g, 0.007, 0.003, brass(), 0.03, 0.29, 0.097);
}
function toaster(p: Piece) {
  const g = fit(p, 0.3, 0.17), m = skin(() => steel(own('#c6c9cc')));
  loft(g, [{ y: 0.012, w: 0.27, d: 0.15 }, { y: 0.03, w: 0.285, d: 0.165 }, { y: 0.14, w: 0.285, d: 0.165 }, { y: 0.172, w: 0.275, d: 0.15 }, { y: 0.182, w: 0.25, d: 0.12 }], m, 0, 0, 0, { n: 5 });
  board(g, 0.25, 0.014, 0.13, blackMetal(), 0, 0, 0, 'x', 0.003);
  for (const s of [-1, 1]) { board(g, 0.2, 0.003, 0.026, paint('#151516', 0.6), 0, 0.1805, s * 0.03, 'x', 0.001); board(g, 0.12, 0.022, 0.014, paint(s > 0 ? '#c08a4c' : '#b57f43', 0.95), 0, 0.168, s * 0.03, 'x', 0.005); }
  board(g, 0.02, 0.012, 0.034, blackMetal(), 0.15, 0.12, 0, 'z', 0.003); drum(g, 0.014, 0.012, blackMetal(), 0.146, 0.055, 0.035, 'x', 24);
}
function teapot(p: Piece) {
  const g = fit(p, 0.24, 0.15), m = skin(() => ceramic(own('#4d6670')));
  turned(g, [[0, 0], [0.04, 0], [0.042, 0.005], [0.066, 0.03], [0.072, 0.058], [0.062, 0.09], [0.038, 0.106], [0.036, 0.11], [0, 0.11]], m, -0.005, 0, 0, 52);
  turned(g, [[0.037, 0.11], [0.03, 0.119], [0.008, 0.124], [0.006, 0.13], [0.0125, 0.138], [0.009, 0.147], [0, 0.149]], m, -0.005, 0, 0, 36);
  bar(g, [[0.05, 0.04, 0], [0.082, 0.055, 0], [0.095, 0.085, 0], [0.114, 0.104, 0]], (t) => 0.0145 - t * 0.0075, m, { seg: 18, round: 12 });
  bar(g, [[-0.058, 0.09, 0], [-0.1, 0.098, 0], [-0.112, 0.065, 0], [-0.095, 0.035, 0], [-0.068, 0.034, 0]], 0.006, m, { seg: 26, round: 10 });
}
function carafe(p: Piece) {
  const g = fit(p, 0.28, 0.16), m = glass('#d6e6e8', 0.34), water = glass('#bcd9df', 0.4);
  turned(g, [[0, 0.004], [0.044, 0.002], [0.05, 0.012], [0.05, 0.085], [0.026, 0.15], [0.021, 0.2], [0.03, 0.25]], m, -0.07, 0, 0, 40); turned(g, [[0, 0.006], [0.0475, 0.012], [0.0475, 0.085], [0.034, 0.122], [0, 0.122]], water, -0.07, 0, 0, 36);
  for (const [x, z] of [[0.04, 0.035], [0.1, -0.025]]) { turned(g, [[0, 0.005], [0.03, 0], [0.035, 0.095]], m, x, 0, z, 32); turned(g, [[0, 0.008], [0.03, 0.008], [0.0325, 0.05], [0, 0.05]], water, x, 0, z, 28); }
}
function bottlePiece(p: Piece) { const R = Math.min(p.w, p.d) / 2, g = at(p); dining.bottle(g, 0, 0, 0, R, p.h, skin(() => glass(own('#46603f'), 0.82))); turned(g, [[R + 0.0004, p.h * 0.18], [R + 0.0004, p.h * 0.46]], paint('#efe7d6', 0.9), 0, 0, 0, 32); disc(g, R * 0.46, p.h * 0.1, fittings(() => paint('#8f2f2a', 0.4)), 0, p.h * 0.905, 0, 24); }
function soap(p: Piece) {
  const g = at(p), { h } = p, R = Math.min(p.w, p.d) / 2, b = blackMetal();
  turned(g, [[0, 0], [R * 0.95, 0], [R, 0.005], [R, h * 0.6], [R * 0.4, h * 0.7], [R * 0.36, h * 0.77], [0, h * 0.77]], skin(() => glass(own('#7a4a22'), 0.8)), 0, 0, 0, 36);
  board(g, R * 1.3, h * 0.26, 0.0008, paint('#f3eee2', 0.9), 0, h * 0.18, R + 0.0002, 'x', 0.0002); disc(g, R * 0.42, h * 0.05, b, 0, h * 0.75, 0, 24); bar(g, [[0, h * 0.78, 0], [0, h * 0.97, 0], [0, h * 0.97, R * 1.05]], 0.0035, b, { straight: true });
}

/** How the objects that are also drawn on furniture look when they come from the catalogue. */
const USUAL: Record<string, string> = {
  bowl: 'bowl 0 0 0 0.12 0.08 paint#c9bda80.88', candle: 'candle 0 0 0 0.12', mug: 'mug 0 0 0 #e9e4da 0', 'photo-frame': 'framed 0 0 -0.03 0.18 0.24 0.014 woodoak 3 0.16 0.018', 'storage-basket': 'basket 0 0 0 0.3 0.17 0.24',
  'desk-lamp': 'arm-lamp -0.05 0 -0.04', tv: 'tv 0 0 0 1.23', soundbar: 'soundbar 0 0 0 0.8', monitor: 'monitor 0 0 0', keyboard: 'keyboard 0 0 0', notebook: 'notebook 0 0 0 paint#33413d0.6',
  kettle: 'kettle 0 0 0', plates: 'plates 0 0 0 0.12 7 #f3f1ea', jar: 'jar 0 0 0 0.05 0.17 #d9b98a', loaf: 'loaf 0 0 0 0',
};
export const OBJECT_BUILD: Record<string, (p: Piece) => void> = {
  ...Object.fromEntries(Object.entries(USUAL).map(([kind, style]) => [kind, (p: Piece) => {
    const { w, d } = styleSize(style), std = STD[kind];
    // at the catalogue's (rounded) size it is as drawn; another size is in proportion to that
    styled({ ...p, f: { ...p.f, style }, w: (p.w / std.w) * w, d: (p.d / std.d) * d });
  }])),
  'storage-box': storageBox, magazines, 'table-clock': tableClock, globe, teddy, cactus, 'plant-trailing': trailing, towels, speaker, 'record-player': recordPlayer, laptop, 'coffee-maker': coffeeMaker, toaster, teapot, carafe, bottle: bottlePiece, soap,
};
