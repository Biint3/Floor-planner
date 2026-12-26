import { DARK_STONE, hasDarkTop, hobZones } from '../units';
import * as THREE from 'three';
import { chairSpots } from '../chairs';
import { chairGapOf } from '../furniture';
import type { Furniture } from '../model';
import { elevation, PLAN, type Piece } from './piece';
import { skin, topOf, concrete, surface,
  own,  add, ball, bar, blackMetal, board, brass, ceramic, chrome, clay, cord, disc, drum, enamel, fabric, glass, glassDark, glow, legs, leather, loft, marble, matKey, metal, paint, picture,
  plastic, rod, roundRect, slab, slabGeo, soft, steel, sub, surfaceGeo, tint, turned, wf, wood, type Mat, type Parent,
} from './kit';
import { bowl, candle, fruit, handle, shelfPlant, twigs, vase } from './decor';
import { breadBoard } from './food';
import { thing } from './styling';

/** Marks a chair of a table or desk so the 3D view can slide it in and out: `axis` points from
 *  the table outwards, `along` is the distance along it. */
export function tagChair(c: THREE.Object3D, x: number, z: number, rotY: number) {
  const ax = -Math.sin(rotY), az = -Math.cos(rotY); // the chair's back faces away from the table
  const along = x * ax + z * az;
  c.userData.chair = { ax, az, along, px: x - ax * along, pz: z - az * along };
}

/** Danish dining chair: turned legs, a woven paper-cord seat and a curved back rail. Back at -z. */
export function chairAt(g: Parent, x: number, z: number, rotY: number): THREE.Group {
  const c = sub(g, x, 0, z, rotY), m = wf('oak'), sh = 0.44, hw = 0.205, hd = 0.19;
  for (const s of [-1, 1]) {
    rod(c, [s * (hw + 0.012), 0, hd + 0.012], [s * hw, sh - 0.012, hd - 0.004], 0.0115, m, 0.0175);
    // back legs run on up to the rail, leaning back
    bar(c, [[s * (hw - 0.004), 0, -hd - 0.035], [s * (hw - 0.012), sh * 0.55, -hd - 0.002], [s * (hw - 0.014), sh, -hd], [s * (hw - 0.004), 0.68, -hd - 0.03], [s * (hw + 0.004), 0.775, -hd - 0.048]], (t) => 0.0125 + Math.sin(t * Math.PI) * 0.005, m, { seg: 18, round: 10 });
    rod(c, [s * hw, 0.2, hd], [s * (hw - 0.01), 0.2, -hd], 0.008, m); rod(c, [s * hw, 0.29, hd], [s * (hw - 0.01), 0.29, -hd], 0.008, m);
    rod(c, [s * hw, sh - 0.008, hd], [s * (hw - 0.012), sh - 0.008, -hd], 0.0135, m);
  }
  rod(c, [-hw, sh - 0.008, hd], [hw, sh - 0.008, hd], 0.0135, m); rod(c, [-hw, sh - 0.008, -hd], [hw, sh - 0.008, -hd], 0.0135, m);
  rod(c, [-hw, 0.24, hd], [hw, 0.24, hd], 0.008, m);
  // seat, dished in the middle
  add(c, surfaceGeo(16, 16, (u, v) => {
    const a = u * 2 - 1, b = v * 2 - 1, e = Math.max(Math.abs(a), Math.abs(b)), roll = Math.max(0, e - 0.9) / 0.1;
    return [a * (hw + 0.012), sh + 0.013 - (1 - a * a) * (1 - b * b) * 0.017 - roll * roll * 0.014, -b * (hd + 0.012)];
  }, [1, 1]), cord());
  // back rail: a bent, slightly dished board
  add(c, surfaceGeo(20, 14, (u, v) => {
    const a = (u * 2 - 1), q = v * Math.PI * 2, end = Math.min(1, Math.min(u, 1 - u) * 9) ** 0.5;
    const yy = Math.sign(Math.sin(q)) * Math.abs(Math.sin(q)) ** 0.6 * 0.052 * (0.62 + 0.38 * (1 - a * a)) * end, tt = Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** 0.7 * 0.0085 * end;
    return [a * 0.236, 0.755 + yy, -hd - 0.088 + a * a * 0.072 - tt - yy * 0.18];
  }, [0.2, 0.46]), m).userData = {};
  tagChair(c, x, z, rotY);
  return c;
}

/** The chairs around a table, unless they are pieces of their own. */
function chairs(g: Parent, kind: string, w: number, d: number, f: Furniture) {
  if (!f.loose) for (const s of chairSpots(kind, w, d, chairGapOf(f))) chairAt(g, s.x, s.y, (-s.rot * Math.PI) / 180);
}

/** Table laid with a few things in the middle. */
function centre(parent: Parent, y: number, long: boolean, back = 0) {
  const g = back ? sub(parent, 0, 0, -back) : parent;
  vase(g, long ? -0.13 : 0, y, 0, 0.21, ceramic('#dcd5c6'), 1.1); twigs(g, long ? -0.13 : 0, y + 0.17, 0, 0.4, 5);
  if (!long) return;
  bowl(g, 0.135, 0.075, wood('walnut'), 0.16, y, 0.02); fruit(g, 0.16, y + 0.052, 0.02, 0.1);
  candle(g, -0.33, y, 0.05, 0.16); candle(g, -0.4, y, -0.05, 0.11);
}

/** `front`: the table stands against a wall (its back, -z) and has chairs on the other long side only. */
export function diningTable({ g, w, d, f }: Piece, front = false) {
  const m = wf('oak'), y = 0.722;
  // solid top: soft corners and an undercut edge
  slab(g, roundRect(w, d, Math.min(0.12, d * 0.14)), 0.028, topOf(), y, 0.009, { curve: 16 });
  for (const s of [-1, 1]) { board(g, w - 0.3, 0.07, 0.022, m, 0, y - 0.072, s * (d / 2 - 0.12)); board(g, 0.022, 0.07, d - 0.26, m, s * (w / 2 - 0.14), y - 0.072, 0, 'z'); }
  legs(g, w, d, y, m, { r: 0.031, r1: 0.017, inset: 0.115, splay: 0.09 });
  chairs(g, front ? 'dining-wall' : 'dining-table', w, d, f);
  // against a wall the things stand further back, out of the way of the plates
  centre(g, 0.75, w > 1.15, front ? Math.max(0, d / 2 - 0.2) : 0);
}
export function diningRound({ g, w, f }: Piece) {
  const m = wf('oak'), R = w / 2;
  slab(g, roundRect(w, w, R), 0.028, topOf(), 0.722, 0.01, { curve: 28 });
  // three curved ribs meeting in a column
  disc(g, R * 0.42, 0.03, m, 0, 0.692, 0, 40);
  turned(g, [[0.055, 0.16], [0.046, 0.3], [0.046, 0.56], [0.07, 0.69]], m, 0, 0, 0, 32);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = R * 0.62;
    bar(g, [[c * 0.02, 0.24, s * 0.02], [c * q * 0.45, 0.13, s * q * 0.45], [c * q, 0.02, s * q]], (t) => 0.027 - t * 0.009, m, { seg: 14, round: 10 });
    disc(g, 0.02, 0.01, plastic('#2a2a2c'), c * q, 0, s * q, 16);
  }
  chairs(g, 'dining-round', w, w, f);
  centre(g, 0.75, false);
  bowl(g, 0.1, 0.055, clay('#c9bda8'), R * 0.34, 0.75, R * 0.2);
}
export function bench({ g, w, d }: Piece) {
  const m = wf('oak');
  slab(g, roundRect(w, d, 0.03), 0.03, m, 0.42, 0.007);
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) rod(g, [s * (w / 2 - 0.09), 0, z * (d / 2 - 0.035)], [s * (w / 2 - 0.14), 0.42, z * (d / 2 - 0.075)], 0.013, m, 0.019);
    rod(g, [s * (w / 2 - 0.115), 0.2, -d / 2 + 0.05], [s * (w / 2 - 0.115), 0.2, d / 2 - 0.05], 0.009, m);
  }
  rod(g, [-w / 2 + 0.115, 0.2, 0], [w / 2 - 0.115, 0.2, 0], 0.009, m);
  soft(g, w * 0.42, 0.03, d - 0.03, fabric('#a9a294', 'wool'), -w * 0.18, 0.45, 0, { r: 0.012, puff: [0, 0.006, 0], wrinkle: 0.003 });
}
export function stool({ g, w, d, col }: Piece) {
  const R = Math.min(w, d) / 2, h = 0.66, m = blackMetal();
  loft(g, [{ y: 0, w: R * 1.7, d: R * 1.7 }, { y: 0.012, w: R * 1.88, d: R * 1.88 }, { y: 0.032, w: R * 1.92, d: R * 1.92 }, { y: 0.048, w: R * 1.82, d: R * 1.82 }, { y: 0.058, w: R * 1.5, d: R * 1.5 }, { y: 0.064, w: R * 0.8, d: R * 0.8 }], skin(() => leather(tint(col, 0.04))), 0, h, 0, { n: 2, seg: 64 });
  disc(g, R * 0.82, 0.014, wf('oak'), 0, h - 0.012, 0, 40);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
    rod(g, [c * R * 0.95, 0, s * R * 0.95], [c * R * 0.6, h - 0.01, s * R * 0.6], 0.009, m);
  }
  bar(g, [...Array(24).keys()].map((i) => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * R * 0.83, 0.22, Math.sin(a) * R * 0.83]; }), 0.0075, brass(), { closed: true, seg: 48, round: 8 });
}

export function pendant({ g, w, d, f, floorHeight: H }: Piece) {
  const z0 = elevation(f), R = Math.min(w, d) / 2;
  const outer = skin(() => opal(own('#f4f1ea')));
  // three stacked shades around a glowing core
  const cap = (r0: number, r1: number, y0: number, y1: number) => add(g, new THREE.LatheGeometry([...Array(10).keys()].map((i) => { const t = i / 9; return new THREE.Vector2(r0 + (r1 - r0) * t, y1 + (y0 - y1) * (0.35 * t + 0.65 * t ** 2.6)); }), 56), outer, 0, z0, 0);
  cap(R * 0.1, R, 0.13, 0.29); cap(R * 0.2, R * 0.62, 0.07, 0.16); cap(R * 0.16, R * 0.36, 0.0, 0.08);
  ball(g, R * 0.17, glow('#ffdfa6', 1.6), 0, z0 + 0.09, 0);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; bar(g, [[Math.cos(a) * R * 0.1, z0 + 0.29, Math.sin(a) * R * 0.1], [Math.cos(a) * R * 0.3, z0 + 0.15, Math.sin(a) * R * 0.3], [Math.cos(a) * R * 0.34, z0 + 0.02, Math.sin(a) * R * 0.34]], 0.0028, brass(), { seg: 10, round: 5 }); }
  turned(g, [[0.026, 0.285], [0.03, 0.3], [0.024, 0.345], [0.006, 0.36], [0, 0.36]], brass(), 0, z0, 0, 28);
  if (PLAN.on) return;
  rod(g, [0, z0 + 0.35, 0], [0, H, 0], 0.003, paint('#e9e5db'));
  turned(g, [[0, 0], [0.055, 0.03], [0.055, 0.045], [0, 0.045]], brass(), 0, H - 0.045, 0, 28);
}
const opal = (c: string) => Object.assign(new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, side: THREE.DoubleSide, emissive: '#ffdca6', emissiveIntensity: 0.12, clearcoat: 0.5 }), { name: 'opal' });

// ---------------------------------------------------------------- kitchen

/** Carcass of units in a picked colour, so the sides match the fronts. */
let COLORED: Mat | undefined;
export const withColor = (f: { color?: string }, make: () => void) => { COLORED = f.color ? skin(() => paint(f.color!, 0.5)) : undefined; try { make(); } finally { COLORED = undefined; } };

/** Base or wall units: carcass, fronts with shadow gaps and slim handles. */
export function units(g: Parent, w: number, d: number, h: number, y: number, front: Mat, z0: number, o: { drawers?: number[]; skip?: number[]; low?: boolean; pull?: 'top' | 'bottom' | 'side'; open?: boolean; drop?: number; n?: number } = {}) {
  const n = o.n ?? Math.max(1, Math.round(w / 0.6)), u = w / n, body = COLORED ?? paint('#dcd8cf', 0.7), zf = z0 + d / 2;
  if (o.open) {
    board(g, w, 0.018, d - 0.02, body, 0, y, z0 - 0.01); board(g, w, h, 0.01, body, 0, y, z0 - d / 2 + 0.005);
    for (let i = 0; i <= n; i++) board(g, 0.018, h, d - 0.02, body, Math.min(w / 2 - 0.009, Math.max(-w / 2 + 0.009, -w / 2 + u * i)), y, z0 - 0.01, 'y');
  } else {
    // `drop` leaves room under the counter for a sink
    board(g, w, h - (o.drop ?? 0), d - 0.021, body, 0, y, z0 - 0.0105);
    if (o.drop) { for (const s of [-1, 1]) board(g, 0.018, o.drop, d - 0.021, body, s * (w / 2 - 0.009), y + h - o.drop, z0 - 0.0105, 'z'); board(g, w, o.drop, 0.012, body, 0, y + h - o.drop, z0 - d / 2 + 0.006); }
  }
  for (let i = 0; i < n; i++) {
    if (o.skip?.includes(i)) continue;
    const x = -w / 2 + u * (i + 0.5), fw = u - 0.004;
    if (o.drawers?.includes(i)) {
      let yy = y;
      for (const k of [0.4, 0.38, 0.22]) { const fh = h * k; board(g, fw, fh - 0.004, 0.019, front, x, yy + 0.002, zf - 0.0095, 'x', 0.0018); handle(g, Math.min(0.26, fw * 0.5), x, yy + fh - 0.045, zf, 'x'); yy += fh; }
    } else {
      board(g, fw, h - 0.004, 0.019, front, x, y + 0.002, zf - 0.0095, 'y', 0.0018);
      const side = i % 2 ? -1 : 1;
      if (o.pull === 'side') handle(g, 0.34, x + side * (fw / 2 - 0.045), y + h * 0.46, zf, 'y');
      else if (o.pull === 'bottom') handle(g, 0.14, x + side * (fw / 2 - 0.045), y + 0.11, zf, 'y');
      else handle(g, 0.14, x + side * (fw / 2 - 0.045), y + h - 0.12, zf, 'y');
    }
  }
}
/** Mixer tap with a high spout towards +z. */
export function tap(g: Parent, x: number, y: number, z: number, h = 0.3, reach = 0.19, m: Mat = steel()) {
  disc(g, 0.026, 0.008, m, x, y, z, 28); disc(g, 0.019, 0.07, m, x, y + 0.008, z, 28);
  bar(g, [[x, y + 0.06, z], [x, y + h * 0.75, z], [x, y + h * 0.95, z + reach * 0.2], [x, y + h, z + reach * 0.55], [x, y + h * 0.9, z + reach * 0.93], [x, y + h * 0.76, z + reach]], 0.0105, m, { seg: 30, round: 12 });
  rod(g, [x + 0.018, y + 0.05, z], [x + 0.075, y + 0.075, z + 0.005], 0.0055, m);
}
/** Counter with a real hole for the sink. */
export function counter(g: Parent, w: number, d: number, y: number, m: Mat, sink: { x: number; z: number; w: number; d: number } | null, x0 = 0, st: Mat = steel('#b4b8bc')) {
  const s = roundRect(w, d, 0.004, x0);
  if (sink) s.holes.push(roundRect(sink.w, sink.d, 0.035, sink.x, sink.z, new THREE.Path()));
  slab(g, s, 0.03, m, y, 0.0025);
  if (!sink) return;
  loft(g, [{ y: -0.17, w: 0.05, d: 0.05 }, { y: -0.172, w: sink.w * 0.88, d: sink.d * 0.86 }, { y: -0.155, w: sink.w * 0.97, d: sink.d * 0.965 }, { y: 0.004, w: sink.w + 0.006, d: sink.d + 0.006 }], st, sink.x, y, sink.z, { n: 9, seg: 64, top: false }).scale.x = 1;
  // inside faces: the same bowl turned inside out
  const inner = g.children[g.children.length - 1] as THREE.Mesh; const ix = inner.geometry.index!.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  const n = inner.geometry.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  disc(g, 0.04, 0.004, chrome(), sink.x, y - 0.17, sink.z, 32); disc(g, 0.018, 0.006, metal('#55595d', 0.4), sink.x, y - 0.17, sink.z, 24);
}
/** Sink and tap that go with the worktop: black ones in a dark top. */
export const sinkOf = (f: { mat?: string; color?: string }): Mat | undefined => (hasDarkTop(f) ? paint('#2b2c2f', 0.5) : undefined);
export const tapOf = (f: { mat?: string; color?: string }): Mat | undefined => (hasDarkTop(f) ? blackMetal() : undefined);
const zones = () => picture('hob', 512, 440, (c) => {
  c.fillStyle = '#0b0c0e'; c.fillRect(0, 0, 512, 440);
  c.strokeStyle = 'rgba(214,218,224,.62)'; c.lineWidth = 2.4;
  for (const [x, y, r] of [[136, 122, 82], [376, 122, 66], [136, 300, 66], [376, 300, 82]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x + 9, y); c.moveTo(x, y - 9); c.lineTo(x, y + 9); c.stroke(); }
  c.fillStyle = 'rgba(214,218,224,.7)'; for (let i = 0; i < 9; i++) c.fillRect(166 + i * 21, 408, i % 4 === 0 ? 10 : 4, 4);
}, { roughness: 0.07 });
export function hob(g: Parent, x: number, y: number, z: number, w = 0.59, d = 0.51) {
  board(g, w, 0.006, d, glassDark(), x, y, z, 'x', 0.002);
  const p = add(g, new THREE.PlaneGeometry(w - 0.01, d - 0.01), zones(), x, y + 0.0064, z, -Math.PI / 2); p.castShadow = false;
}
/** What is printed on the glass of an induction hob: corners and a cross for each zone, and a slider with touch keys. */
const printed = (w: number, d: number) => {
  const K = 1700, W = Math.round(w * K), H = Math.round(d * K);
  return picture(`induction${W}x${H}`, W, H, (c) => {
    c.fillStyle = '#08090b'; c.fillRect(0, 0, W, H);
    c.translate(W / 2, H / 2); c.lineCap = c.lineJoin = 'round';
    const line = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i] * K, p[i + 1] * K); c.stroke(); };
    const arc = (x: number, y: number, r: number, a = 0, b = Math.PI * 2) => { c.beginPath(); c.arc(x * K, y * K, r * K, a, b); c.stroke(); };
    c.strokeStyle = 'rgba(206,211,218,.8)'; c.lineWidth = 0.0017 * K;
    const zs = hobZones(w, d);
    for (const z of zs) {
      const h = z.size / 2;
      line(z.x - 0.011, z.y, z.x + 0.011, z.y); line(z.x, z.y - 0.011, z.x, z.y + 0.011);
      if (z.round) for (let i = 0; i < 4; i++) arc(z.x, z.y, h, (i * Math.PI) / 2 + 0.13, ((i + 1) * Math.PI) / 2 - 0.13);
      else for (const sx of [-1, 1]) for (const sy of [-1, 1]) line(z.x + sx * (h - 0.034), z.y + sy * h, z.x + sx * h, z.y + sy * h, z.x + sx * h, z.y + sy * (h - 0.034));
    }
    // the two square zones on a side can be used as one
    const sq = zs.filter((z) => !z.round);
    for (let i = 0; i + 1 < sq.length; i += 2) { const m = (sq[i].y + sq[i + 1].y) / 2; for (const k of [-0.012, 0, 0.012]) line(sq[i].x + k, m - 0.0015, sq[i].x + k, m + 0.0015); }
    // controls at the front
    const y = d / 2 - 0.036;
    c.strokeStyle = c.fillStyle = 'rgba(222,226,232,.92)'; c.lineWidth = 0.0013 * K;
    arc(-0.19, y, 0.0062, -1.05, Math.PI + 1.05); line(-0.19, y - 0.0085, -0.19, y - 0.001);
    line(-0.128, y, -0.116, y); line(0.116, y, 0.128, y); line(0.122, y - 0.006, 0.122, y + 0.006);
    for (let i = 0; i <= 18; i++) { const t = i % 6 ? 0.0028 : 0.006; line(-0.099 + i * 0.011, y - t, -0.099 + i * 0.011, y + t); }
    c.strokeRect(0.1845 * K, (y - 0.001) * K, 0.011 * K, 0.008 * K); arc(0.19, y - 0.0015, 0.0036, Math.PI, Math.PI * 2);
  }, { roughness: 0.07 });
};
/** Induction hob let into a worktop: black glass with a fine steel edge, the controls towards +z. */
export function induction(g: Parent, x: number, y: number, z: number, w: number, d: number) {
  const s = sub(g, x, y, z);
  slab(s, roundRect(w, d, 0.01), 0.0032, steel(), 0, 0.0008);
  slab(s, roundRect(w - 0.005, d - 0.005, 0.0085), 0.0052, glassDark(), 0, 0.0012);
  const p = add(s, new THREE.PlaneGeometry(w - 0.016, d - 0.016), printed(w - 0.016, d - 0.016), 0, 0.0056, 0, -Math.PI / 2); p.castShadow = false;
}
/** Built-in oven front. */
export function oven(g: Parent, x: number, y: number, zf: number, w = 0.595, h = 0.59) {
  board(g, w, h, 0.02, glassDark(), x, y, zf - 0.008, 'x', 0.003);
  board(g, w, 0.1, 0.004, steel(), x, y + h - 0.1, zf + 0.002);
  for (const s of [-1, 1]) { drum(g, 0.019, 0.024, steel(), x + s * w * 0.32, y + h - 0.05, zf + 0.014); board(g, 0.003, 0.014, 0.003, paint('#222'), x + s * w * 0.32, y + h - 0.047, zf + 0.026); }
  board(g, 0.12, 0.034, 0.002, picture('clock', 96, 28, (c) => { c.fillStyle = '#07080a'; c.fillRect(0, 0, 96, 28); c.fillStyle = '#dfeffc'; c.font = '600 20px sans-serif'; c.textAlign = 'center'; c.fillText('18:30', 48, 21); }, { emissive: '#ffffff', emissiveIntensity: 0.7, roughness: 0.1 }), x, y + h - 0.067, zf + 0.0045);
  handle(g, w * 0.82, x, y + h - 0.14, zf + 0.004, 'x', steel());
  board(g, w * 0.76, h * 0.5, 0.001, paint('#1f1712', 0.15), x, y + 0.1, zf + 0.0025);
}
export function utensils(g: Parent, x: number, y: number, z: number) {
  if (!thing(g, 'utensils', x, y, z)) return;
  turned(g, [[0, 0], [0.05, 0], [0.054, 0.01], [0.052, 0.15], [0.047, 0.15], [0.047, 0.02], [0, 0.02]], ceramic('#e4ddd0'), x, y, z);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3, e = [x + Math.cos(a) * 0.055, y + 0.27 + (i % 3) * 0.025, z + Math.sin(a) * 0.055];
    rod(g, [x + Math.cos(a) * 0.012, y + 0.03, z + Math.sin(a) * 0.012], e, 0.0045, i % 2 ? wood('light') : steel());
    const s = ball(g, 0.022, i % 2 ? wood('light') : steel(), e[0], e[1], e[2]); s.scale.set(0.9, 1.4, 0.3); s.rotation.y = a;
  }
}
export function boards(g: Parent, x: number, y: number, z: number) {
  if (!thing(g, 'boards', x, y, z)) return;
  const a = sub(g, x, y, z); a.rotation.x = -0.12;
  add(a, slabGeo(roundRect(0.24, 0.34, 0.03), 0.018, 0.005), wood('walnut'), 0, 0.17, 0.018, Math.PI / 2);
  add(a, slabGeo(roundRect(0.3, 0.22, 0.03), 0.016, 0.005), wood('light'), 0.05, 0.11, 0.04, Math.PI / 2);
}
export function kettle(g: Parent, x: number, y: number, z: number) {
  if (!thing(g, 'kettle', x, y, z)) return;
  turned(g, [[0, 0], [0.078, 0], [0.08, 0.02], [0.076, 0.08], [0.058, 0.15], [0.048, 0.165], [0, 0.17]], steel(), x, y, z, 40);
  ball(g, 0.012, plastic('#1b1c1f'), x, y + 0.178, z);
  bar(g, [[x + 0.055, y + 0.15, z], [x + 0.115, y + 0.16, z], [x + 0.12, y + 0.09, z], [x + 0.078, y + 0.04, z]], 0.008, plastic('#1b1c1f'), { seg: 16 });
  bar(g, [[x - 0.065, y + 0.06, z], [x - 0.1, y + 0.1, z], [x - 0.125, y + 0.15, z]], (t) => 0.013 - t * 0.006, steel(), { seg: 10 });
}

/** The worktop that goes with the fronts (looks.ts names them): it is most of what the plan shows of a kitchen. */
export const worktop = (f: { mat?: string; color?: string }): Mat => {
  if (hasDarkTop(f)) return surface('stone', DARK_STONE);
  if (f.mat === 'oak') return concrete();
  if (f.mat === 'paint' && f.color === '#97a38c') return wood('oak');
  if (f.mat === 'paint' && f.color === '#cdc1af') return surface('stone', '#c9bba6');
  return marble();
};

export const kitchenRun = (p: Piece, utility = false) => withColor(p.f, () => kitchen(p, utility));
function kitchen({ g, w, d, f, floorHeight }: Piece, utility: boolean) {
  const front = skin(() => paint(f.color ?? '#efece5', 0.42)), top = utility ? wf('oak') : worktop(f);
  const zc = -0.01, n = Math.max(1, Math.round(w / 0.6)), u = w / n;
  board(g, w, 0.1, 0.018, paint('#26272a', 0.7), 0, 0, d / 2 - 0.07);
  board(g, w - 0.01, 0.1, d - 0.1, paint('#3a3b3e'), 0, 0, -0.04);
  const cooks = !utility && w >= 1.2, wet = utility ? w >= 0.7 : cooks;
  const hx = cooks ? -w / 2 + u * (Math.min(n - 1, Math.round(n * 0.7 - 0.5)) + 0.5) : 0, hz = 0.005, sx = utility ? 0 : -w / 2 + w * 0.18 + 0.25;
  const ov = cooks ? [Math.max(0, Math.min(n - 1, Math.round((hx + w / 2) / u - 0.5)))] : [];
  units(g, w, d - 0.03, 0.77, 0.1, front, zc, { drop: wet ? 0.18 : 0, skip: ov, drawers: n > 2 ? [Math.max(0, ov[0] - 1)] : [] });
  if (cooks) { const ox = -w / 2 + u * (ov[0] + 0.5); oven(g, ox, 0.275, d / 2 - 0.028, u - 0.004); board(g, u - 0.004, 0.17, 0.019, front, ox, 0.102, d / 2 - 0.0345, 'x', 0.0018); }
  counter(g, w + 0.004, d, 0.87, top, wet ? { x: sx, z: 0.015, w: utility ? 0.44 : 0.48, d: 0.37 } : null, 0, sinkOf(f));
  if (wet) tap(g, sx, 0.9, -d / 2 + 0.075, 0.33, 0.2, tapOf(f));
  if (cooks) {
    hob(g, hx, 0.9, hz);
    const mid = (sx + hx) / 2;
    if (hx - sx > 0.85) boards(g, mid, 0.9, -d / 2 + 0.05);
    if (w / 2 - hx > 0.42) { utensils(g, w / 2 - 0.1, 0.9, -d / 2 + 0.11); }
    if (w / 2 - hx > 0.55) bottle(g, w / 2 - 0.21, 0.9, -d / 2 + 0.1, 0.034, 0.25, glass('#7d8f3a', 0.62));
    if (sx + w / 2 > 0.42) flacon(g, sx - 0.29, 0.9, -d / 2 + 0.09, 0.03, 0.16, ceramic('#c9b79c'));
    if (w > 2) kettle(g, hx - 0.14, 0.907, hz - 0.115);
  } else if (utility) {
    flacon(g, w / 2 - 0.13, 0.9, -d / 2 + 0.12, 0.041, 0.27, plastic('#5f8fb0'));
    flacon(g, w / 2 - 0.23, 0.9, -d / 2 + 0.11, 0.035, 0.22, plastic('#e9e4d6'));
  } else shelfPlant(g, 0, 0.9, -d / 2 + 0.13, 0.05, 6);
  // splashback, wall units and hood
  if (floorHeight > 2.3 && !PLAN.on && !utility) {
    board(g, w, 0.52, 0.008, marble(), 0, 0.9, -d / 2 + 0.004);
    const top = Math.min(2.2, floorHeight - 0.15);
    units(g, w, 0.34, top - 1.45, 1.45, front, -d / 2 + 0.17, { pull: 'bottom' });
    if (cooks) { board(g, 0.595, 0.035, 0.36, steel(), hx, 1.415, -d / 2 + 0.185, 'x', 0.004); board(g, 0.5, 0.004, 0.2, metal('#777b80', 0.5), hx, 1.412, -d / 2 + 0.17); }
    board(g, w - 0.06, 0.008, 0.02, glow('#ffe2ad', 1.3), 0, 1.441, -d / 2 + 0.29);
  }
}

/** Slim bottle of oil or wine. */
export function bottle(g: Parent, x: number, y: number, z: number, r: number, h: number, m: Mat) {
  if (thing(g, 'bottle', x, y, z, r, h, matKey(m))) turned(g, [[0, 0], [r, 0], [r, h * 0.6], [r * 0.35, h * 0.76], [r * 0.35, h * 0.94], [r * 0.44, h * 0.94], [r * 0.44, h], [0, h]], m, x, y, z, 24);
}
/** Bottle of soap or detergent. */
export function flacon(g: Parent, x: number, y: number, z: number, r: number, h: number, m: Mat) {
  if (thing(g, 'flacon', x, y, z, r, h, matKey(m))) turned(g, [[0, 0], [r * 0.97, 0], [r, h * 0.74], [r * 0.4, h * 0.87], [r * 0.4, h], [0, h]], m, x, y, z, 24);
}

export const jar = (g: Parent, x: number, y: number, z: number, r: number, h: number, fill: string) => {
  if (!thing(g, 'jar', x, y, z, r, h, fill)) return;
  turned(g, [[0, 0.003], [r - 0.004, 0.003], [r - 0.004, h * 0.72], [0, h * 0.74]], paint(fill, 0.9), x, y, z, 24);
  turned(g, [[0, 0], [r, 0], [r, h * 0.9], [r * 0.9, h * 0.93]], glass(), x, y, z, 24); disc(g, r * 0.95, h * 0.09, wood('light'), x, y + h * 0.92, z, 24);
};
export const plates = (g: Parent, x: number, y: number, z: number, r: number, n: number, c: string) => { if (thing(g, 'plates', x, y, z, r, n, c)) for (let i = 0; i < n; i++) turned(g, [[0, 0.004], [r * 0.55, 0], [r, 0.014], [r - 0.002, 0.018], [r * 0.6, 0.007], [0, 0.007]], ceramic(c), x, y + i * 0.0085, z, 40); };

export const kitchenTall = (p: Piece) => withColor(p.f, () => tall(p));
export function tall({ g, w, d, h, f, floorHeight }: Piece) {
  const H = PLAN.on ? 1.35 : Math.min(h, floorHeight - 0.1), front = skin(() => paint(f.color ?? '#efece5', 0.42));
  board(g, w - 0.01, 0.1, d - 0.1, paint('#26272a', 0.7), 0, 0, -0.04);
  units(g, w, d, H - 0.1, 0.1, front, 0, { pull: 'side', open: PLAN.on });
  if (!PLAN.on) return;
  // the shelf you look down on: plates, jars and glasses
  const n = Math.max(1, Math.round(w / 0.6)), u = w / n, y = 1.0;
  board(g, w - 0.03, 0.018, d - 0.04, paint('#f0ede6', 0.6), 0, y, -0.01);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + u * (i + 0.5), yy = y + 0.018;
    if (i % 2 === 0) { plates(g, x - u * 0.17, yy, -d * 0.16, Math.min(0.13, u * 0.24), 8, '#f3f1ea'); plates(g, x + u * 0.23, yy, -d * 0.2, Math.min(0.09, u * 0.18), 6, '#6f8b92'); for (let k = 0; k < 4; k++) turned(g, [[0, 0], [0.028, 0], [0.034, 0.1], [0.031, 0.1], [0.026, 0.008], [0, 0.008]], glass('#dcebee', 0.45), x - u * 0.3 + k * Math.min(0.09, u * 0.2), yy, d * 0.26, 20); }
    else { const c = ['#d9b98a', '#7a4a2a', '#f0e6cf', '#b5523a', '#c9c08a', '#e8dcc0']; for (let k = 0; k < 6; k++) jar(g, x + ((k % 3) - 1) * u * 0.28, yy, -d * 0.24 + Math.floor(k / 3) * d * 0.4, Math.min(0.06, u * 0.12), 0.17, c[k]); }
  }
}

/** Bread on a board. */
export function loaf(g: Parent, x: number, y: number, z: number, turn = 0.18) { if (thing(g, 'loaf', x, y, z, turn)) breadBoard(g, x, y, z, turn); }
export const island = (p: Piece) => withColor(p.f, () => islandUnit(p));
function islandUnit({ g, w, d, f }: Piece) {
  const front = skin(() => paint(f.color ?? '#efece5', 0.42)), bd = d - 0.3;
  board(g, w - 0.12, 0.1, bd - 0.1, paint('#26272a', 0.7), 0, 0, -0.15);
  const back = sub(g, 0, 0, -0.15, Math.PI); // doors on the kitchen side (the back)
  units(back, w - 0.05, bd, 0.77, 0.1, front, 0, { drawers: [1] });
  board(g, w - 0.05, 0.77, 0.02, f.color ? front : wf('oak'), 0, 0.1, -0.15 + bd / 2 - 0.004, 'x');
  counter(g, w, d, 0.87, worktop(f), null);
  bowl(g, 0.16, 0.085, wood('walnut'), -w * 0.26, 0.9, -0.08); fruit(g, -w * 0.26, 0.957, -0.08, 0.12);
  vase(g, w * 0.3, 0.9, -0.12, 0.24, glass('#cfe0dc', 0.4), 1.1); twigs(g, w * 0.3, 0.98, -0.12, 0.5, 12);
  loaf(g, w * 0.04, 0.9, 0.02, 0.18);
}

export function fridge({ g, w, d, h, floorHeight }: Piece) {
  const H = PLAN.on ? 1.32 : Math.min(h, floorHeight - 0.2), s = skin(() => (own('') ? enamel(own(''), 0.35) : steel('#cfd2d5'))), dt = 0.055, bd = d - dt - 0.006;
  if (PLAN.on) {
    // open at the top: glass shelf with food, bottles in the door
    const wh = plastic('#f4f5f5'), t = 0.035, y = 1.05;
    for (const k of [-1, 1]) board(g, t, H - 0.03, bd, wh, k * (w / 2 - t / 2), 0.03, -dt / 2 - 0.003, 'y', 0.006);
    board(g, w, H - 0.03, t, wh, 0, 0.03, -d / 2 + t / 2, 'x', 0.006); board(g, w - 0.02, 0.9, bd - 0.02, wh, 0, 0.03, -dt / 2);
    board(g, w - 2 * t, 0.006, bd - t, glass('#d8ecf0', 0.5), 0, y, -dt / 2 + t / 2);
    const m = plastic('#ffffff');
    for (const [x, c] of [[-0.17, '#3f78a8'], [-0.08, '#4d8f57']] as const) { board(g, 0.07, 0.2, 0.07, m, x * w / 0.6, y, -d * 0.24, 'y', 0.004); board(g, 0.071, 0.07, 0.071, paint(c), x * w / 0.6, y + 0.05, -d * 0.24); disc(g, 0.014, 0.014, paint(c), x * w / 0.6, y + 0.2, -d * 0.24, 16); }
    fruit(g, w * 0.2, y + 0.04, -d * 0.18, 0.11);
    loft(g, [{ y: 0, w: 0.1, d: 0.1 }, { y: 0.05, w: 0.17, d: 0.16 }, { y: 0.09, w: 0.12, d: 0.12 }], paint('#6c9a3e', 0.8), -w * 0.14, y, d * 0.09, { n: 2.2 });
    board(g, 0.16, 0.055, 0.1, paint('#e5c14f', 0.6), w * 0.17, y, d * 0.1, 'x', 0.006);
    for (let i = 0; i < 4; i++) turned(g, [[0, 0], [0.032, 0], [0.032, 0.16], [0.012, 0.21], [0.012, 0.25], [0, 0.25]], glass(['#355e2c', '#7a4a22', '#b9c9cc', '#355e2c'][i], 0.75), -w * 0.33 + i * w * 0.2, y, d / 2 - dt - 0.05, 20);
  } else board(g, w, H - 0.03, bd, paint(own('#8d9195'), 0.5), 0, 0.03, -dt / 2 - 0.003, 'x', 0.006);
  board(g, w - 0.06, 0.03, d - 0.1, plastic('#1d1e20'), 0, 0, -0.03);
  const split = PLAN.on ? H : H * 0.36, zf = d / 2 - dt / 2;
  board(g, w, split - 0.034, dt, s, 0, 0.032, zf, 'y', 0.006);
  if (!PLAN.on) board(g, w, H - split - 0.004, dt, s, 0, split + 0.002, zf, 'y', 0.006);
  for (const [y0, len] of PLAN.on ? [[H - 0.5, 0.46]] : [[split - 0.42, 0.36], [split + 0.1, 0.5]]) {
    rod(g, [w / 2 - 0.045, y0, d / 2 + 0.04], [w / 2 - 0.045, y0 + len, d / 2 + 0.04], 0.0095, chrome());
    for (const k of [0.08, 0.92]) rod(g, [w / 2 - 0.045, y0 + len * k, d / 2], [w / 2 - 0.045, y0 + len * k, d / 2 + 0.04], 0.007, chrome());
  }
}
export function cooker({ g, w, d }: Piece) {
  const wh = skin(() => enamel(own('#f3f2ee'), 0.3));
  board(g, w - 0.02, 0.05, d - 0.06, plastic('#1d1e20'), 0, 0, -0.02);
  board(g, w, 0.84, d - 0.02, wh, 0, 0.045, -0.01, 'x', 0.006);
  hob(g, 0, 0.886, 0, w - 0.004, d - 0.004);
  board(g, w - 0.004, 0.1, 0.02, steel(), 0, 0.775, d / 2 - 0.006, 'x', 0.003);
  for (let i = 0; i < 5; i++) { drum(g, 0.018, 0.026, plastic('#1b1c1f'), -w * 0.36 + i * w * 0.18, 0.825, d / 2 + 0.014); board(g, 0.002, 0.012, 0.002, paint('#eee'), -w * 0.36 + i * w * 0.18, 0.83, d / 2 + 0.027); }
  board(g, w - 0.012, 0.5, 0.022, glassDark(), 0, 0.25, d / 2 - 0.006, 'x', 0.004);
  board(g, w * 0.72, 0.28, 0.001, paint('#251a12', 0.15), 0, 0.31, d / 2 + 0.006);
  handle(g, w * 0.8, 0, 0.72, d / 2 + 0.004, 'x', steel());
  board(g, w - 0.012, 0.18, 0.022, wh, 0, 0.055, d / 2 - 0.006, 'x', 0.004);
  // a pot on the back ring
  turned(g, [[0, 0], [0.088, 0], [0.092, 0.006], [0.092, 0.1], [0.095, 0.104], [0, 0.112]], enamel('#b5452f', 0.3), -w * 0.235, 0.893, -d * 0.215, 44);
  ball(g, 0.013, brass(), -w * 0.235, 1.013, -d * 0.215);
  for (const s of [-1, 1]) bar(g, [[-w * 0.235 + s * 0.09, 0.965, -d * 0.215 - 0.03], [-w * 0.235 + s * 0.118, 0.968, -d * 0.215], [-w * 0.235 + s * 0.09, 0.965, -d * 0.215 + 0.03]], 0.006, enamel('#b5452f', 0.3), { seg: 10 });
}
export function dishwasher({ g, w, d }: Piece) {
  const m = plastic(own('#f2f2f0')), st = skin(() => (own('') ? enamel(own(''), 0.35) : steel()));
  const open = PLAN.on, H = open ? 0.74 : 0.85;
  board(g, w - 0.03, 0.08, d - 0.08, plastic('#1d1e20'), 0, 0, -0.03);
  if (open) {
    for (const s of [-1, 1]) board(g, 0.022, H - 0.08, d - 0.03, st, s * (w / 2 - 0.011), 0.08, -0.012, 'y');
    board(g, w, H - 0.08, 0.022, st, 0, 0.08, -d / 2 + 0.011); board(g, w - 0.03, 0.42, d - 0.05, steel('#9fa4a8'), 0, 0.08, -0.012);
    // upper basket: plates on edge, glasses and cutlery
    const wire = metal('#dfe2e4', 0.3), y = 0.53, a = w / 2 - 0.045, b = d / 2 - 0.06;
    for (let i = 0; i <= 10; i++) rod(g, [-a + (2 * a * i) / 10, y, -b - 0.01], [-a + (2 * a * i) / 10, y, b - 0.01], 0.0018, wire);
    bar(g, [[-a, y + 0.1, -b - 0.01], [a, y + 0.1, -b - 0.01], [a, y + 0.1, b - 0.01], [-a, y + 0.1, b - 0.01]], 0.0025, wire, { closed: true, straight: false, seg: 60, round: 6 });
    for (let i = 0; i < 9; i++) { const p = turned(g, [[0, 0.004], [0.055, 0], [0.1, 0.012], [0.099, 0.016], [0.055, 0.007], [0, 0.007]], ceramic(i % 3 ? '#f5f3ec' : '#7d98a0'), -w * 0.18, y + 0.1, -d * 0.3 + i * 0.044, 36); p.rotation.x = Math.PI / 2 - 0.22; }
    for (let i = 0; i < 6; i++) turned(g, [[0.026, 0], [0.034, 0.09], [0.032, 0.09], [0.024, 0.004]], glass('#d9eaee', 0.5), w * 0.13 + (i % 2) * 0.085, y + 0.01, -d * 0.27 + Math.floor(i / 2) * 0.085, 24);
    for (let i = 0; i < 8; i++) rod(g, [w * 0.13 + (i % 2) * 0.05, y + 0.01, d * 0.17 + Math.floor(i / 2) * 0.02], [w * 0.14 + (i % 2) * 0.05, y + 0.18, d * 0.17 + Math.floor(i / 2) * 0.02], 0.004, chrome());
  } else board(g, w, H - 0.08, d - 0.03, m, 0, 0.08, -0.012, 'x', 0.005);
  board(g, w - 0.004, H - 0.205, 0.024, st, 0, 0.08, d / 2 - 0.01, 'y', 0.004);
  board(g, w - 0.004, 0.115, 0.026, plastic('#24262a'), 0, H - 0.12, d / 2 - 0.01, 'x', 0.004);
  handle(g, w * 0.78, 0, H - 0.17, d / 2, 'x', chrome());
  for (let i = 0; i < 5; i++) drum(g, 0.0055, 0.004, metal('#aeb3b8'), w * 0.1 + i * 0.03, H - 0.06, d / 2 + 0.004, 'z', 14);
}
