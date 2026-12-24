// Pieces on the wall: pictures, mirrors, a clock, slatted panels and curtains. The back is at z = -d/2, the
// front faces +z.

import * as THREE from 'three';
import { elevation, PLAN, type Piece } from './piece';
import { add, bar, blackMetal, board, boxGeo, brass, drum, fabric, matKey, mirror, own, paint, picture, rng, rod, skin, slabGeo, sub, surfaceGeo, tint, wf, type Mat, type Parent } from './kit';
import { thing } from './styling';

// ---------------------------------------------------------------- pictures

type Draw = (c: CanvasRenderingContext2D, W: number, H: number) => void;
const PAPER = '#f1eadd';
const DRAW: Draw[] = [
  (c, W, H) => { // hills
    c.fillStyle = '#efe3d0'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#d9824f'; c.beginPath(); c.arc(W * 0.66, H * 0.27, W * 0.11, 0, 7); c.fill();
    [['#d3bfa3', 0.46], ['#a69c84', 0.58], ['#6d785f', 0.7], ['#3c4c45', 0.82]].forEach(([col, y], i) => {
      c.fillStyle = col as string; c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) c.lineTo(x, H * (y as number) + Math.sin((x / W) * 6.5 + i * 2.1) * H * 0.045 + Math.sin((x / W) * 17 + i * 4) * H * 0.012);
      c.lineTo(W, H); c.fill();
    });
  },
  (c, W, H) => { // shapes
    c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
    for (const [x, y, rx, ry, a, col] of [[0.38, 0.34, 0.27, 0.2, 0.4, '#33505a'], [0.64, 0.56, 0.22, 0.19, -0.3, '#c96f45'], [0.36, 0.74, 0.17, 0.12, 0.2, '#d9b36a'], [0.7, 0.23, 0.09, 0.07, 0, '#8d9b80']] as const) { c.globalAlpha = 0.93; c.fillStyle = col; c.beginPath(); c.ellipse(W * x, H * y, W * rx, H * ry, a, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.strokeStyle = '#24292b'; c.lineWidth = W * 0.008; c.beginPath(); c.moveTo(W * 0.16, H * 0.88); c.bezierCurveTo(W * 0.4, H * 0.12, W * 0.6, H, W * 0.86, H * 0.14); c.stroke();
  },
  (c, W, H) => { // leaf
    c.fillStyle = '#f3eee3'; c.fillRect(0, 0, W, H);
    const at = (t: number) => [W * (0.4 + 0.18 * t + 0.05 * Math.sin(t * 3)), H * (0.92 - 0.8 * t)];
    c.strokeStyle = '#4d5f45'; c.lineWidth = W * 0.009; c.beginPath(); for (let i = 0; i <= 30; i++) { const [x, y] = at(i / 30); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke();
    for (let i = 2; i < 13; i++) for (const s of [-1, 1]) {
      const [x, y] = at(i / 13), L = W * (0.34 - 0.017 * i), a = -Math.PI / 2 + s * (1.05 - i * 0.045);
      c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = (i + s) % 3 ? '#5f7455' : '#7d9070'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.5, -L * 0.24, L, 0); c.quadraticCurveTo(L * 0.5, L * 0.24, 0, 0); c.fill(); c.restore();
    }
  },
  (c, W, H) => { // sea
    const sky = c.createLinearGradient(0, 0, 0, H * 0.55); sky.addColorStop(0, '#9db4c0'); sky.addColorStop(0.75, '#e4ddcf'); sky.addColorStop(1, '#efd7bb'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    const sea = c.createLinearGradient(0, H * 0.54, 0, H); sea.addColorStop(0, '#6f8d9a'); sea.addColorStop(0.7, '#3b5c6b'); sea.addColorStop(1, '#cdbb9d'); c.fillStyle = sea; c.fillRect(0, H * 0.54, W, H);
    const r = rng(9); c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 130; i++) { const y = H * (0.55 + r() * 0.36), k = (y / H - 0.5) * 2; c.fillRect(r() * W, y, W * (0.02 + r() * 0.1) * k, 1 + k * 2.4); }
  },
  (c, W, H) => { // arches
    c.fillStyle = '#f0e6d8'; c.fillRect(0, 0, W, H);
    ['#b5603f', '#d39a72', '#e3c3a0', '#8a5a48'].forEach((col, i) => { const q = W * (0.36 - i * 0.082); c.fillStyle = col; c.beginPath(); c.arc(W / 2, H * 0.48, q, Math.PI, 0); c.lineTo(W / 2 + q, H * 0.86); c.lineTo(W / 2 - q, H * 0.86); c.fill(); });
  },
  (c, W, H) => { // brush
    c.fillStyle = '#f4f0e7'; c.fillRect(0, 0, W, H); const r = rng(23);
    c.lineCap = 'round'; for (const [x0, y0, x1, y1, w] of [[0.24, 0.24, 0.72, 0.4, 0.13], [0.7, 0.3, 0.34, 0.78, 0.11], [0.3, 0.62, 0.8, 0.74, 0.08]]) for (let i = 0; i < 60; i++) {
      const o = (r() - 0.5) * w * W; c.strokeStyle = `rgba(32,33,36,${0.14 + r() * 0.5})`; c.lineWidth = 1 + r() * W * 0.008; c.beginPath(); c.moveTo(W * x0 + o * 0.4 + r() * 14, H * y0 + o); c.quadraticCurveTo(W * 0.5 + o, H * 0.5 + o * 0.6, W * x1 + o * 0.5 - r() * 20, H * y1 + o); c.stroke(); }
  },
  (c, W, H) => { // lines
    c.fillStyle = '#e9e0d0'; c.fillRect(0, 0, W, H); c.strokeStyle = '#3c3a36'; c.lineWidth = Math.max(1.4, W * 0.0045);
    for (let i = 0; i < 34; i++) { c.beginPath(); for (let x = W * 0.12; x <= W * 0.88; x += 4) { const u = x / W - 0.5, y = H * (0.14 + i * 0.0218) - Math.exp(-(u * u) / 0.03) * H * 0.085 * Math.sin(i * 0.19); if (x === W * 0.12) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke(); }
  },
  (c, W, H) => { // sun
    c.fillStyle = '#e8d3b4'; c.fillRect(0, 0, W, H); c.fillStyle = '#c4532f'; c.beginPath(); c.arc(W / 2, H * 0.4, W * 0.27, 0, 7); c.fill();
    c.fillStyle = '#e8d3b4'; for (let i = 0; i < 6; i++) c.fillRect(0, H * (0.42 + i * 0.03), W, H * (0.004 + i * 0.0028)); c.fillStyle = '#2f4550'; c.fillRect(0, H * 0.68, W, H * 0.32); c.fillStyle = '#4c6672'; c.fillRect(0, H * 0.68, W, H * 0.035);
  },
];
/** A drawn picture as a material, in the shape it hangs in (three shapes, so they are shared). */
function art(k: number, w: number, h: number): Mat {
  const a = w / h, [name, W, H] = a > 1.2 ? ['wide', 512, 368] as const : a < 0.84 ? ['high', 368, 512] as const : ['square', 440, 440] as const;
  const i = ((k % DRAW.length) + DRAW.length) % DRAW.length;
  return picture(`home-art-${i}-${name}`, W, H, (c) => DRAW[i](c, W, H));
}
/** A framed picture standing at the origin with its back at z = 0; `lean` tips it against a wall. */
export function framed(g: Parent, w: number, h: number, t: number, frame: Mat, k: number, lean = 0, deep = 0.018) {
  if (!thing(g, 'framed', 0, 0, 0, w, h, t, matKey(frame), k, lean, deep)) return;
  const c = sub(g); c.rotation.x = -lean;
  for (const s of [-1, 1]) { board(c, t, h, deep, frame, s * (w / 2 - t / 2), 0, deep / 2, 'y', 0.0015); board(c, w - 2 * t, t, deep, frame, 0, s > 0 ? h - t : 0, deep / 2, 'x', 0.0015); }
  const mat = Math.min(w, h) > 0.26 ? Math.min(0.075, Math.min(w, h) * 0.12) : 0;
  board(c, w - t, h - t, 0.005, paint('#f7f4ed', 0.95), 0, t / 2, deep * 0.45, 'x', 0.0005);
  add(c, new THREE.PlaneGeometry(w - 2 * t - 2 * mat, h - 2 * t - 2 * mat), art(k, w, h), 0, h / 2, deep * 0.45 + 0.0032).castShadow = false;
}
export function wallArt(p: Piece) {
  const { w, d, h, f } = p; framed(sub(p.g, 0, elevation(f), -d / 2), w, h, Math.min(0.022, w * 0.05), skin(() => wf('oak')), f.motif ?? 0, 0, d);
}
/** Six pictures of different sizes that together fill w x h. */
export function galleryWall(p: Piece) {
  const { w, d, h, f } = p, g = sub(p.g, -w / 2, elevation(f), -d / 2), m = skin(() => wf('oak')), k = f.motif ?? 0, s = 0.022;
  // x, y, width and height as parts of the whole
  const spots: [number, number, number, number][] = [[0, 0.42, 0.3, 0.58], [0, 0, 0.3, 0.38], [0.33, 0, 0.36, 0.68], [0.33, 0.72, 0.36, 0.28], [0.72, 0.5, 0.28, 0.5], [0.72, 0, 0.28, 0.46]];
  spots.forEach(([x, y, a, b], i) => framed(sub(g, (x + a / 2) * w, y * h, 0), a * w - s / 2, b * h - s / 2, 0.015, i % 3 === 1 ? blackMetal() : m, k + [0, 5, 1, 3, 2, 6][i], 0, d * (i % 2 ? 1 : 0.8)));
}

// ---------------------------------------------------------------- mirrors and a clock

export function mirrorRound(p: Piece) {
  const { w, h, d, f } = p; roundMirror(sub(p.g, 0, elevation(f) + h / 2, -d / 2), w / 2, h / 2, d, skin(() => brass()));
}
export function roundMirror(g: Parent, rx: number, ry: number, d: number, m: Mat, rim = 0.014) {
  const c = sub(g); c.scale.set(1, ry / rx, 1);
  add(c, new THREE.CircleGeometry(rx - rim * 0.5, 64), mirror(), 0, 0, d * 0.62);
  add(c, new THREE.TorusGeometry(rx - rim / 2, rim / 2, 10, 72), m, 0, 0, d - rim / 2);
  drum(c, rx - rim * 0.2, d * 0.55, m, 0, 0, d * 0.275, 'z', 64);
}
/** Outline of a mirror standing on y = 0, with a round or a flat top. */
function outline(w: number, h: number, r: number, arch: boolean) {
  const s = new THREE.Shape(), a = w / 2;
  s.moveTo(-a + r, 0); s.lineTo(a - r, 0); s.absarc(a - r, r, r, -Math.PI / 2, 0, false);
  if (arch) s.absarc(0, h - a, a, 0, Math.PI, false); else { s.absarc(a - r, h - r, r, 0, Math.PI / 2, false); s.absarc(-a + r, h - r, r, Math.PI / 2, Math.PI, false); }
  s.absarc(-a + r, r, r, Math.PI, Math.PI * 1.5, false); s.closePath();
  return s;
}
export function mirrorTall(p: Piece) { const { w, h, d, f } = p; tallMirror(sub(p.g, 0, elevation(f), -d / 2), w, h, d, skin(() => brass()), true); }
export function tallMirror(g: Parent, w: number, h: number, d: number, m: Mat, arch: boolean) {
  const t = 0.012, pts = outline(w - t, h - t, 0.03, arch).getPoints(20).slice(0, -1);
  const back = slabGeo(outline(w - 0.006, h - 0.006, 0.03, arch), d * 0.7, 0.001, { curve: 24 }); back.rotateX(-Math.PI / 2); back.rotateY(Math.PI); // lying to standing
  back.computeBoundingBox(); const b = back.boundingBox!;
  back.translate(0, 0.003 - b.min.y, -b.min.z);
  add(g, back, paint('#3c3936', 0.8));
  add(g, new THREE.ShapeGeometry(outline(w - 2 * t, h - 2 * t, 0.024, arch), 24), mirror(), 0, t, d * 0.72);
  bar(g, pts.map((q) => [q.x, q.y + t / 2, d - t / 2]), t / 2, m, { closed: true, seg: 160, round: 8 });
}
export function wallClock(p: Piece) {
  const { w, h, d, f } = p; clock(sub(p.g, 0, elevation(f) + h / 2, -d / 2), Math.min(w, h) / 2, d, skin(() => paint(own('#f2f0ea'), 0.45)));
}
export function clock(g: Parent, R: number, d: number, rim: Mat, face = '#f8f6f0', ink = '#26272a', marks: 'lines' | 'blocks' | 'numbers' = 'lines') {
  drum(g, R, d * 0.86, rim, 0, 0, d * 0.43, 'z', 64);
  drum(g, R * 0.93, d * 0.1, paint(face, 0.6), 0, 0, d * 0.87, 'z', 64);
  const z = d * 0.925, m = paint(ink, 0.5);
  add(g, new THREE.CircleGeometry(R * 0.93, 48), picture(`dial-${face}-${ink}-${marks}`, 256, 256, (c) => {
    c.fillStyle = face; c.fillRect(0, 0, 256, 256); c.translate(128, 128); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 27px sans-serif';
    for (let i = 0; i < (marks === 'lines' ? 60 : 12); i++) {
      if (marks === 'numbers') { const a = ((i + 1) / 12) * Math.PI * 2; c.fillText(String(i + 1), Math.sin(a) * 96, -Math.cos(a) * 96); continue; }
      c.save(); c.rotate((i / (marks === 'lines' ? 60 : 12)) * Math.PI * 2); const big = marks === 'blocks' || i % 5 === 0; c.fillRect(big ? -3 : -0.8, -118, big ? 6 : 1.6, marks === 'blocks' ? 26 : big ? 20 : 9); c.restore();
    }
  }), 0, 0, z);
  // ten past ten
  for (const [a, len, wd] of [[-Math.PI / 3 + 0.09, 0.5, 0.05], [Math.PI / 3, 0.76, 0.034]]) { const k = sub(g, 0, 0, z); k.rotation.z = -a; board(k, R * wd, R * len, 0.002, m, 0, -R * 0.08, 0.002, 'y', 0.0005); }
  drum(g, R * 0.045, 0.005, m, 0, 0, z + 0.003, 'z', 20);
}

// ---------------------------------------------------------------- panels and curtains

/** Oak slats on black felt, 4 cm apart. */
export function slatPanel(p: Piece) {
  const { w, d, f } = p, h = f.h ?? p.floorHeight - (f.z ?? 0), g = sub(p.g, 0, elevation(f), 0), m = skin(() => wf('oak'));
  board(g, w, h, d * 0.4, paint('#1d1d1e', 0.98), 0, 0, -d * 0.3);
  const n = Math.max(1, Math.round(w / 0.04)), s = w / n;
  for (let i = 0; i < n; i++) add(g, boxGeo(s * 0.675, h, d * 0.6, { r: 0.0012, grain: 'y' }), m, -w / 2 + s * (i + 0.5), h / 2, d * 0.2);
}

/** Hanging cloth from x0 to x1, gathered in folds: `full` is how much wider the cloth is than the space it takes. */
function hanging(g: Parent, x0: number, x1: number, y0: number, y1: number, z: number, deep: number, m: Mat, seed: number, pitch = 0.1) {
  const w = x1 - x0, n = Math.max(2, Math.round(w / pitch)), r = rng(seed), ph = [r() * 6, r() * 6];
  add(g, surfaceGeo(n * 10, 7, (u, v) => {
    const k = u * n * Math.PI * 2, drop = 1 - v, a = deep * (0.62 + 0.38 * drop) * (0.85 + 0.15 * Math.sin(u * 7 + ph[0]));
    const flow = drop * 0.012 * Math.sin(u * 5 + ph[1]);
    return [x0 + u * w + Math.sin(k * 2) * pitch * 0.09 * (0.6 + 0.4 * drop) + flow, y0 + (y1 - y0) * v, z + Math.sin(k) * a / 2 + Math.sin(k * 0.5 + ph[0]) * a * 0.12];
  }, [w * 1.8, y1 - y0]), m);
}
/** Curtains on a rod, floor to ceiling: heavy ones at the sides with a sheer between them, or drawn across. */
export function curtains(p: Piece) {
  const { w, d, f, col } = p, y0 = f.z ?? 0, h = f.h ?? p.floorHeight - y0 - 0.06, g = sub(p.g, 0, y0, 0);
  const m = skin(() => fabric(col, 'linen')), rail = blackMetal(), top = h - 0.03, zr = d * 0.12, sheer = voile();
  rod(g, [-w / 2, h - 0.015, zr], [w / 2, h - 0.015, zr], 0.01, rail);
  for (const s of [-1, 1]) { drum(g, 0.016, 0.02, rail, s * (w / 2 - 0.01), h - 0.015, zr, 'x', 20); rod(g, [s * (w / 2 - 0.06), h - 0.015, zr], [s * (w / 2 - 0.06), h - 0.015, -d / 2], 0.006, rail); }
  if (PLAN.on) rod(g, [-w / 2, h - 0.03, -d * 0.2], [w / 2, h - 0.03, -d * 0.2], 0.006, rail);
  const cloth = f.mat === 'shade' ? voile(f.color) : m;
  if (f.down === true) { hanging(g, -w / 2 + 0.02, -0.004, 0.012, top, zr, d * 0.62, cloth, 3); hanging(g, 0.004, w / 2 - 0.02, 0.012, top, zr, d * 0.62, cloth, 5); return; }
  const side = Math.min(0.5, w * 0.17);
  hanging(g, -w / 2 + 0.02, -w / 2 + side, 0.012, top, zr, d * 0.7, cloth, 3, 0.075); hanging(g, w / 2 - side, w / 2 - 0.02, 0.012, top, zr, d * 0.7, cloth, 5, 0.075);
  if (f.mat !== 'shade') hanging(g, -w / 2 + 0.05, w / 2 - 0.05, 0.02, top - 0.01, -d * 0.26, d * 0.3, sheer, 8, 0.12);
}
/** Thin cloth that lets the daylight through. */
const voiles = new Map<string, Mat>();
function voile(c = '#fbf9f4'): Mat {
  let m = voiles.get(c);
  if (!m) { m = Object.assign(new THREE.MeshStandardMaterial({ color: tint(c, 0.1), roughness: 0.95, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), { userData: { noShadow: true } }); voiles.set(c, m); }
  return m;
}
