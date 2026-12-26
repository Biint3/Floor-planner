// 3D models of the single kitchen units (units.ts). Fronts, worktops, sinks and ovens are the same as in
// the ready-made kitchen counter (dining.ts), so both can stand side by side.

import * as THREE from 'three';
import type { Furniture } from '../model';
import { armOf, doorsOf } from '../units';
import { counter, fridge, hob, induction, jar, oven, plates, sinkOf, tall, tap, tapOf, units, withColor, worktop } from './dining';
import { bowl, handle } from './decor';
import { add, board, drum, enamel, glass, glassDark, glow, marble, metal, own, paint, picture, plastic, skin, slab, steel, sub, type Mat, type Parent } from './kit';
import { elevation, PLAN, type Piece } from './piece';

const frontOf = (f: Furniture) => skin(() => paint(f.color ?? '#efece5', 0.42));
const bodyOf = (f: Furniture): Mat => (f.color ? frontOf(f) : paint('#dcd8cf', 0.7));

function plinth(g: Parent, w: number, d: number) {
  board(g, w, 0.1, 0.018, paint('#26272a', 0.7), 0, 0, d / 2 - 0.07);
  board(g, w - 0.01, 0.1, d - 0.1, paint('#3a3b3e'), 0, 0, -0.04);
}
type Look = 'doors' | 'drawers' | 'sink' | 'oven' | 'oven-only' | 'dishwasher' | 'fridge' | 'open';
const base = (look: Look) => (p: Piece) => withColor(p.f, () => {
  const { g, w, d, f } = p, front = frontOf(f), zf = d / 2 - 0.025, zc = -0.01, n = look === 'doors' || look === 'sink' ? doorsOf(w) : 1;
  plinth(g, w, d);
  if (look === 'open') { shelves(g, f, w, 0.77, d - 0.03, 0.1, zc, 3); }
  else units(g, w, d - 0.03, 0.77, 0.1, front, zc, { n, drop: look === 'sink' ? 0.18 : 0, drawers: look === 'drawers' ? [0] : [], skip: look === 'oven' || look === 'oven-only' || look === 'dishwasher' || look === 'fridge' ? [0] : [] });
  if (look === 'oven') oven(g, 0, 0.275, d / 2 - 0.028, w - 0.004);
  if (look === 'oven-only') blackOven(g, 0.275, d / 2 - 0.028, w - 0.004);
  if (look === 'oven' || look === 'oven-only') board(g, w - 0.004, 0.17, 0.019, front, 0, 0.102, zf - 0.0095, 'x', 0.0018);
  if (look === 'dishwasher') { board(g, w - 0.004, 0.766, 0.019, front, 0, 0.102, zf - 0.0095, 'y', 0.0018); handle(g, w * 0.7, 0, 0.8, zf, 'x'); }
  if (look === 'fridge') {
    // one door, and the air grille in the plinth that tells it from a cupboard
    door(g, w, 0.1, 0.77, front, zf, 'top', 1);
    for (let i = 0; i < 3; i++) board(g, w * 0.72, 0.009, 0.004, steel(), 0, 0.025 + i * 0.022, d / 2 - 0.0595);
  }
  const sw = Math.min(0.48, w - 0.1);
  counter(g, w, d, 0.87, worktop(f), look === 'sink' ? { x: 0, z: 0.015, w: sw, d: 0.37 } : null, 0, sinkOf(f));
  if (look === 'sink') tap(g, 0, 0.9, -d / 2 + 0.075, 0.33, 0.2, tapOf(f));
  if (look === 'oven') hob(g, 0, 0.9, 0.005, Math.min(0.59, w - 0.01));
});

/** Built-in oven in black glass: two knobs beside a display, a thick bar handle, and racks behind the window of the door. */
function blackOven(g: Parent, y: number, zf: number, w: number, h = 0.59) {
  const satin = enamel('#17181a', 0.38), rim = metal('#6d7074', 0.28), panel = 0.112, door = h - panel - 0.004, z = zf + 0.002;
  board(g, w - 0.01, h - 0.004, 0.012, plastic('#0a0a0b'), 0, y + 0.002, zf - 0.014);
  board(g, w, door, 0.02, glassDark(), 0, y, zf - 0.008, 'x', 0.003);
  board(g, w, panel, 0.02, glassDark(), 0, y + h - panel, zf - 0.008, 'x', 0.003);
  const ky = y + h - panel / 2;
  for (const s of [-1, 1]) {
    const x = s * w * 0.34;
    drum(g, 0.0265, 0.004, rim, x, ky, z + 0.002); drum(g, 0.0225, 0.026, satin, x, ky, z + 0.015); drum(g, 0.0232, 0.002, rim, x, ky, z + 0.027);
    board(g, 0.0022, 0.013, 0.001, paint('#e9ebee', 0.4), x, ky + 0.006, z + 0.0285);
  }
  const face = add(g, new THREE.PlaneGeometry(0.17, 0.06), picture('oven-panel', 510, 180, (c) => {
    c.fillStyle = '#08090b'; c.fillRect(0, 0, 510, 180);
    c.fillStyle = '#eaf3fb'; c.font = '500 62px sans-serif'; c.textAlign = 'center'; c.fillText('18:30', 255, 82);
    c.strokeStyle = c.fillStyle = 'rgba(200,206,214,.75)'; c.lineWidth = 4;
    for (let i = 0; i < 6; i++) { const x = 90 + i * 66; c.beginPath(); if (i % 3 === 0) c.arc(x, 138, 11, 0, 7); else if (i % 3 === 1) { c.moveTo(x - 12, 138); c.lineTo(x + 12, 138); } else { c.moveTo(x - 10, 132); c.lineTo(x, 144); c.lineTo(x + 10, 132); } c.stroke(); }
  }, { emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.08 }), 0, ky, z + 0.0004);
  face.castShadow = false;
  const ww = w * 0.8, wh = door - 0.155, window = add(g, new THREE.PlaneGeometry(ww, wh), picture('oven-window', 960, 640, (c) => {
    // the smoked cavity: enamel walls that run back, with side rails and two wire racks
    const X = 960, Y = 640, bx = 150, by = 90;
    c.fillStyle = '#0c0b0a'; c.fillRect(0, 0, X, Y);
    const side = (from: string, to: string, x0: number, y0: number, x1: number, y1: number, p: number[]) => { const q = c.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, from); q.addColorStop(1, to); c.fillStyle = q; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
    side('#15120f', '#2a231d', 0, 0, bx, 0, [0, 0, bx, by, bx, Y - by, 0, Y]); side('#15120f', '#2a231d', X, 0, X - bx, 0, [X, 0, X - bx, by, X - bx, Y - by, X, Y]);
    side('#100e0c', '#211b16', 0, 0, 0, by, [0, 0, X, 0, X - bx, by, bx, by]); side('#1b1612', '#352b23', 0, Y, 0, Y - by, [0, Y, X, Y, X - bx, Y - by, bx, Y - by]);
    side('#3a3027', '#241d18', 0, by, 0, Y - by, [bx, by, X - bx, by, X - bx, Y - by, bx, Y - by]);
    c.strokeStyle = 'rgba(12,10,9,.8)'; c.lineWidth = 5; for (const r of [92, 70, 24]) { c.beginPath(); c.arc(X / 2, Y / 2, r, 0, 7); c.stroke(); }
    c.strokeStyle = 'rgba(150,140,128,.5)'; c.lineWidth = 4;
    for (let i = 1; i < 6; i++) { const k = i / 6; for (const s of [0, 1]) { c.beginPath(); c.moveTo(s ? X - 14 : 14, Y * k); c.lineTo(s ? X - bx : bx, by + (Y - 2 * by) * k); c.stroke(); } }
    for (const k of [2 / 6, 4 / 6]) {
      const y0 = Y * k, y1 = by + (Y - 2 * by) * k;
      c.strokeStyle = 'rgba(190,184,174,.45)'; c.lineWidth = 3; for (let i = 0; i <= 16; i++) { const u = i / 16; c.beginPath(); c.moveTo(20 + (X - 40) * u, y0); c.lineTo(bx + (X - 2 * bx) * u, y1); c.stroke(); }
      c.strokeStyle = 'rgba(214,208,198,.75)'; c.lineWidth = 7; c.beginPath(); c.moveTo(16, y0); c.lineTo(X - 16, y0); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(bx, y1); c.lineTo(X - bx, y1); c.stroke();
    }
    // the dark print around the window fades into the glass
    c.strokeStyle = '#0b0c0e'; for (let i = 0; i < 12; i++) { c.globalAlpha = 0.22; c.lineWidth = 4 + i * 5; c.strokeRect(0, 0, X, Y); } c.globalAlpha = 1;
  }, { roughness: 0.07 }), 0, y + 0.05 + wh / 2, z + 0.0004);
  window.castShadow = false;
  const hy = y + door - 0.045;
  board(g, w * 0.88, 0.024, 0.016, satin, 0, hy - 0.012, z + 0.042, 'x', 0.006);
  for (const s of [-1, 1]) board(g, 0.022, 0.02, 0.036, satin, s * w * 0.39, hy - 0.01, z + 0.017, 'x', 0.003);
}

/** Open carcass with things on its shelves. */
function shelves(g: Parent, f: Furniture, w: number, h: number, d: number, y: number, z: number, n: number) {
  const m = bodyOf(f), t = 0.018;
  for (const s of [-1, 1]) board(g, t, h, d, m, s * (w / 2 - t / 2), y, z, 'y');
  board(g, w - 2 * t, h, 0.01, m, 0, y, z - d / 2 + 0.005, 'y');
  for (let i = 0; i <= n; i++) board(g, w - 2 * t, t, d - 0.012, m, 0, i === n ? y + h - t : y + (h / n) * i, z + 0.005);
  for (let i = 0; i < n; i++) contents(g, w, y + (h / n) * i + t, z, i, h / n - t);
}
function contents(g: Parent, w: number, y: number, z: number, i: number, room: number) {
  const k = Math.min(1, room / 0.24), c = ['#d9b98a', '#7a4a2a', '#f0e6cf', '#b5523a'];
  if (i % 3 === 0) for (let j = 0, m = Math.max(1, Math.floor((w - 0.08) / 0.12)); j < m; j++) jar(g, (j - (m - 1) / 2) * 0.12, y, z, 0.045, (0.16 + (j % 2) * 0.03) * k, c[j % 4]);
  else if (i % 3 === 1) { const r = Math.min(0.12, w * 0.24); plates(g, -w * 0.2, y, z, r, 7, '#f3f1ea'); plates(g, w * 0.24, y, z, r * 0.75, 5, '#6f8b92'); }
  else bowl(g, Math.min(0.13, w * 0.3), 0.07, paint('#c9bda8', 0.8), 0, y, z);
}

/** Two arms along the left and the back wall, doors in the inner corner. */
const corner = (up: boolean) => (p: Piece) => withColor(p.f, () => {
  const { g, w, d, h, f } = p, a = armOf(f.kind, w, d), front = frontOf(f), m = bodyOf(f), x0 = -w / 2, z0 = -d / 2;
  const y = up ? elevation(f) : 0.1, H = up ? h : 0.77, q = up ? 0 : 0.025, back = a - q - 0.021; // body behind the fronts
  board(g, w, H, back, m, 0, y, z0 + back / 2, 'y'); board(g, back, H, d - back, m, x0 + back / 2, y, z0 + back + (d - back) / 2, 'y');
  const la = w - a + q, lb = d - a + q;
  board(g, la - 0.022, H - 0.004, 0.019, front, x0 + a - q + 0.02 + (la - 0.022) / 2, y + 0.002, z0 + a - q - 0.0095, 'y', 0.0018);
  board(g, 0.019, H - 0.004, lb - 0.004, front, x0 + a - q - 0.0095, y + 0.002, z0 + a - q + 0.002 + (lb - 0.004) / 2, 'y', 0.0018);
  handle(g, 0.14, w / 2 - 0.045, up ? y + 0.11 : y + H - 0.12, z0 + a - q, 'y');
  if (up) return;
  board(g, w - 0.01, 0.1, a - 0.08, paint('#26272a', 0.7), 0, 0, z0 + (a - 0.08) / 2); board(g, a - 0.08, 0.1, d - 0.01, paint('#26272a', 0.7), x0 + (a - 0.08) / 2, 0, 0);
  const s = new THREE.Shape();
  s.moveTo(x0, z0); s.lineTo(-x0, z0); s.lineTo(-x0, z0 + a); s.lineTo(x0 + a, z0 + a); s.lineTo(x0 + a, -z0); s.lineTo(x0, -z0); s.closePath();
  slab(g, s, 0.03, worktop(f), 0.87, 0.0025);
});

const wall = (look: 'doors' | 'glass' | 'open') => (p: Piece) => withColor(p.f, () => {
  const { g, w, d, h, f } = p, y = elevation(f), front = frontOf(f), n = doorsOf(w), u = w / n;
  if (look === 'doors') units(g, w, d, h, y, front, 0, { n, pull: 'bottom' });
  else {
    const dd = look === 'glass' ? d - 0.021 : d;
    shelves(g, f, w, h, dd, y, -(d - dd) / 2, 2);
    if (look === 'glass') for (let i = 0; i < n; i++) {
      const x = -w / 2 + u * (i + 0.5), fw = u - 0.004, z = d / 2 - 0.0095, b = 0.05;
      for (const s of [-1, 1]) { board(g, b, h - 0.004, 0.019, front, x + s * (fw / 2 - b / 2), y + 0.002, z, 'y', 0.0018); board(g, fw - 2 * b, b, 0.019, front, x, s < 0 ? y + 0.002 : y + h - 0.002 - b, z, 'x', 0.0018); }
      board(g, fw - 2 * b, h - 2 * b, 0.004, glass('#dcebee', 0.22), x, y + b, z);
      handle(g, 0.14, x + (i % 2 ? -1 : 1) * (fw / 2 - 0.025), y + 0.11, d / 2, 'y');
    }
  }
  board(g, w - 0.06, 0.008, 0.02, glow('#ffe2ad', 1.3), 0, y - 0.009, d / 2 - 0.05);
});

function hood({ g, w, d, h, f }: Piece) {
  const y = elevation(f), m = skin(() => steel());
  board(g, w, 0.05, d, m, 0, y, 0, 'x', 0.004);
  const s = new THREE.Shape(); // canopy sloping up to the chimney, seen from the side
  s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(-d / 2 + 0.27, 0.12); s.lineTo(-d / 2, 0.12); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  geo.translate(0, 0, -w / 2); geo.rotateY(-Math.PI / 2);
  const c = new THREE.Mesh(geo, m); c.position.y = y + 0.05; c.castShadow = c.receiveShadow = true; g.add(c);
  board(g, Math.min(0.3, w * 0.6), h - 0.05, 0.27, m, 0, y + 0.05, -d / 2 + 0.135, 'y', 0.003);
  board(g, w - 0.08, 0.004, d - 0.1, metal('#777b80', 0.5), 0, y - 0.003, 0);
  for (const k of [-1, 1]) drum(g, 0.0055, 0.004, metal('#aeb3b8'), k * 0.02, y + 0.025, d / 2 + 0.002, 'z', 14);
  board(g, w * 0.5, 0.003, 0.03, glow('#ffe2ad', 1.3), 0, y - 0.006, d / 2 - 0.09);
}

const larder = (p: Piece) => withColor(p.f, () => (PLAN.on ? tall(p) : tallUnit(p, (g, w, H, front, zf) => door(g, w, 0.1, H - 0.1, front, zf, 'mid'))));
function tallUnit({ g, w, d, h, f, floorHeight }: Piece, fronts: (g: Parent, w: number, H: number, front: Mat, zf: number) => void) {
  const H = Math.min(h, floorHeight - 0.02);
  board(g, w - 0.01, 0.1, d - 0.1, paint('#26272a', 0.7), 0, 0, -0.04);
  units(g, w, d, H - 0.1, 0.1, frontOf(f), 0, { n: 1, skip: [0] });
  fronts(g, w, H, frontOf(f), d / 2);
}
function door(g: Parent, w: number, y: number, h: number, front: Mat, zf: number, at: 'top' | 'bottom' | 'mid', n = doorsOf(w)) {
  const u = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + u * (i + 0.5), len = at === 'mid' ? 0.34 : 0.22;
    board(g, u - 0.004, h - 0.004, 0.019, front, x, y + 0.002, zf - 0.0095, 'y', 0.0018);
    handle(g, len, x + (i % 2 ? -1 : 1) * (u / 2 - 0.045), at === 'top' ? y + h - 0.17 : at === 'bottom' ? y + 0.17 : y + h * 0.46, zf, 'y');
  }
}
const drawer = (g: Parent, w: number, y: number, h: number, front: Mat, zf: number) => { board(g, w - 0.004, h - 0.004, 0.019, front, 0, y + 0.002, zf - 0.0095, 'x', 0.0018); handle(g, w * 0.5, 0, y + h - 0.045, zf, 'x'); };

const tallOven = (p: Piece) => withColor(p.f, () => {
  if (PLAN.on) { tall(p); handle(p.g, p.w * 0.82, 0, 1.2, p.d / 2 + 0.004, 'x', steel()); return; }
  tallUnit(p, (g, w, H, front, zf) => {
    drawer(g, w, 0.1, 0.3, front, zf); drawer(g, w, 0.4, 0.25, front, zf);
    oven(g, 0, 0.655, zf - 0.004, w - 0.004); oven(g, 0, 1.25, zf - 0.004, w - 0.004, 0.45);
    door(g, w, 1.705, H - 1.705, front, zf, 'bottom');
  });
});
const tallFridge = (p: Piece) => {
  if (PLAN.on) { fridge(p); return; }
  withColor(p.f, () => tallUnit(p, (g, w, H, front, zf) => { door(g, w, 0.1, 0.76, front, zf, 'top'); door(g, w, 0.86, H - 0.86, front, zf, 'bottom'); }));
};

function microwave({ g, w, d, h, f }: Piece) {
  const c = sub(g, 0, elevation(f), 0), m = skin(() => (own('') ? enamel(own(''), 0.35) : steel())), zf = d / 2;
  for (const s of [-1, 1]) for (const k of [-1, 1]) board(c, 0.03, 0.01, 0.03, plastic('#1d1e20'), s * (w / 2 - 0.05), 0, k * (d / 2 - 0.05));
  board(c, w, h - 0.01, d - 0.02, m, 0, 0.01, -0.01, 'x', 0.005);
  board(c, w * 0.72, h - 0.03, 0.018, glassDark(), -w * 0.13, 0.02, zf - 0.009, 'x', 0.003);
  board(c, w * 0.25, h - 0.03, 0.016, m, w * 0.365, 0.02, zf - 0.01, 'x', 0.003);
  board(c, w * 0.17, 0.032, 0.002, picture('mw-clock', 96, 32, (x) => { x.fillStyle = '#07080a'; x.fillRect(0, 0, 96, 32); x.fillStyle = '#dfeffc'; x.font = '600 22px sans-serif'; x.textAlign = 'center'; x.fillText('18:30', 48, 24); }, { emissive: '#ffffff', emissiveIntensity: 0.7, roughness: 0.1 }), w * 0.365, h - 0.065, zf - 0.001);
  drum(c, 0.022, 0.018, steel(), w * 0.365, h * 0.36, zf + 0.007);
  handle(c, h * 0.62, w * 0.215, h / 2, zf, 'y', steel());
}

export const UNIT_BUILD: Record<string, (p: Piece) => void> = {
  'unit-base': base('doors'), 'unit-drawers': base('drawers'), 'unit-sink': base('sink'), 'unit-oven': base('oven'), 'unit-oven-only': base('oven-only'), 'unit-dishwasher': base('dishwasher'), 'unit-fridge': base('fridge'), 'unit-open': base('open'),
  'unit-corner': corner(false), 'unit-wall-corner': corner(true),
  'unit-worktop': ({ g, w, d }) => counter(g, w, d, 0.87, skin(marble), null),
  'unit-wall': wall('doors'), 'unit-wall-glass': wall('glass'), 'unit-wall-open': wall('open'), 'unit-hood': hood,
  'unit-larder': larder, 'unit-tall-oven': tallOven, 'unit-tall-fridge': tallFridge,
  'unit-hob': ({ g, w, d, f }) => induction(g, 0, elevation(f), 0, w, d), 'unit-microwave': microwave,
};
