// 3D models of the products in shops.ts, by kind. Local frame as in three-furniture.ts: origin at the
// floor centre, x = width, z = depth (back at -d/2), y up.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { applyPbr, metreUV } from './pbr';
import { MITTZON_MODULE } from './shops';
import { paint } from './three-detail';

type Size = { w: number; d: number; h: number };

/** IKEA's oak veneer: honey-coloured, with the grain along the width of the top. */
let oakVeneer: THREE.Material | undefined;
const ikeaOak = () => (oakVeneer ??= applyPbr(new THREE.MeshStandardMaterial({ color: '#d2aa72', roughness: 0.6 }), 'veneer-light', { color: '#ffe6b8' }));

/** Block with rounded edges, underside at y. */
function block(g: THREE.Group, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = 0.002) {
  const k = new THREE.Mesh(metreUV(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1))), m);
  k.position.set(x, y + h / 2, z);
  k.castShadow = k.receiveShadow = true;
  g.add(k);
}

/** Flat rounded slot lying at y: a recess or gap seen from above. */
function slot(g: THREE.Group, w: number, d: number, m: THREE.Material, x: number, y: number, z: number) {
  const s = new THREE.Shape(), r = d / 2, k = w / 2 - r;
  s.absarc(k, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.absarc(-k, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(s, 12).rotateX(-Math.PI / 2), m);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  g.add(mesh);
}

/**
 * IKEA MITTZON desk, after its product photos and size drawing: a 2 cm veneered top with a white plug-in
 * module behind it, a felt cable tray below, and height-adjustable T-legs on 56 cm feet, 100 cm apart.
 */
function mittzonDesk(g: THREE.Group, { w, d, h }: Size) {
  const white = paint('#f1f1ef', 0.45), shade = paint('#d3d6da', 0.6), felt = paint('#b9b7b1', 0.95), black = paint('#1b1c1e', 0.8);
  const t = 0.02, under = h - t, module = Math.min(MITTZON_MODULE, d / 3), back = -d / 2;
  block(g, w, t, d - module - 0.001, ikeaOak(), 0, under, module / 2 + 0.0005);
  block(g, w, t, module, white, 0, under, back + module / 2);
  // in the module: a pen tray on the right, and a cable flap with a gap along both long sides
  slot(g, 0.26, 0.07, shade, w / 2 - 0.23, h + 0.0006, back + module / 2);
  for (const z of [0.012, module - 0.012]) slot(g, 0.13, 0.009, shade, 0.06, h + 0.0006, back + z);
  // felt cable tray under the back, open at the ends
  const tw = w - 0.06, tz = back + 0.07;
  block(g, tw, 0.004, 0.1, felt, 0, under - 0.09, tz);
  for (const z of [-0.05, 0.05]) block(g, tw, 0.088, 0.004, felt, 0, under - 0.09, tz + z);
  const lz = -0.03, split = 0.47;
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.06);
    block(g, 0.07, 0.025, d - 0.04, white, x, 0.012, 0, 0.004); // foot
    for (const z of [-1, 1]) block(g, 0.034, 0.012, 0.034, black, x, 0, z * (d / 2 - 0.05), 0.005);
    block(g, 0.062, split - 0.037, 0.062, white, x, 0.037, lz, 0.004); // outer leg
    block(g, 0.054, under - split, 0.054, white, x, split, lz, 0.004); // inner leg, pulled out to set the height
    for (let i = 0; i < 12; i++) block(g, 0.002, 0.005, 0.005, shade, x - s * 0.031, 0.13 + i * 0.024, lz); // height holes
    block(g, 0.03, 0.03, d - 0.08, white, x, under - 0.03, 0); // side rail under the top
    // bag hook at the front
    const hx = x - s * 0.03, hz = d / 2 - 0.09;
    block(g, 0.018, 0.045, 0.003, white, hx, under - 0.045, hz, 0.001);
    block(g, 0.018, 0.003, 0.03, white, hx, under - 0.045, hz + 0.0135, 0.001);
    block(g, 0.018, 0.015, 0.003, white, hx, under - 0.045, hz + 0.027, 0.001);
  }
  block(g, w - 0.17, 0.03, 0.03, white, 0, under - 0.032, 0.02, 0.003); // cross rail
}

const BUILD: Record<string, (g: THREE.Group, size: Size) => void> = {
  's-ikea-mittzon-desk-120x60-oak-white': mittzonDesk,
};

/** The model of a shop product, or null when `kind` is not one. */
export function buildShopItem(kind: string, size: Size): THREE.Group | null {
  const make = BUILD[kind];
  if (!make) return null;
  const g = new THREE.Group();
  make(g, size);
  return g;
}
