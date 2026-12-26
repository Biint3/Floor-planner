// A road helmet: a smooth shell with sunken vents, a dark lining, straps and the dial at the back.

import * as THREE from 'three';
import { drawn, once } from './bike-parts';
import { add, drum, fabric, plastic, sub, surfaceGeo, tubeGeo, type Parent } from './kit';

const A = 0.101, B = 0.142, C = 0.139, RAD = Math.PI / 180;
/** The vents: how far round from the crown (degrees), and where they start and end from the back (-90) to the front (90). */
const VENTS: [number, number, number, number][] = [[0, 14, 50, 6], [0, -46, -10, 6.5]];
for (const s of [-1, 1]) VENTS.push([s * 25, 22, 63, 6.5], [s * 25, -34, 6, 7], [s * 21, -70, -50, 6], [s * 50, 4, 48, 6.5], [s * 50, -52, -14, 7], [s * 73, -8, 26, 5], [s * 73, -48, -24, 5]);

/** How deep inside a vent a direction is: 0 on the shell, 1 at the bottom. */
function vent(x: number, y: number, z: number, soft: number): number {
  const s = Math.atan2(x, y) / RAD, t = Math.asin(Math.max(-1, Math.min(1, z))) / RAD, k = Math.cos(t * RAD);
  let deep = 0;
  for (const [a, t0, t1, w] of VENTS) {
    const near = Math.max(t0, Math.min(t1, t)), d = w * (0.65 + 0.35 * Math.sin(((near - t0) / (t1 - t0)) * Math.PI)) - Math.hypot((s - a) * k, t - near);
    deep = Math.max(deep, Math.min(1, Math.max(0, d / soft + 0.5)));
  }
  return deep * deep * (3 - 2 * deep);
}
/** The direction at a place on the shell: `u` once round from the back, `v` from the rim up to the crown. */
function dir(u: number, v: number): [number, number, number] {
  const a = -u * Math.PI * 2, rim = -4 - 9 * Math.cos(a) + 9 * Math.sin(a) ** 2, e = (rim + (90 - rim) * v) * RAD;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
}
const place = ([x, y, z]: [number, number, number], k: number): [number, number, number] => {
  const tail = z < 0 ? 1 + 0.12 * z * z * (1 - y) : 1; // drawn out at the back
  return [x * A * k, y * B * k * (z < 0 ? 1 - 0.1 * z * z : 1), z * C * k * tail];
};

const shell = (colour: string) => once(`helmet${colour}`, () => new THREE.MeshPhysicalMaterial({
  roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.12,
  map: drawn(512, 256, (c) => {
    const im = c.createImageData(512, 256), k = new THREE.Color(colour).convertLinearToSRGB(), d = new THREE.Color('#1c1d1f').convertLinearToSRGB();
    for (let j = 0; j < 256; j++) for (let i = 0; i < 512; i++) {
      const v = 1 - (j + 0.5) / 256, m = Math.max(vent(...dir((i + 0.5) / 512, v), 1.6), v < 0.07 ? 1 : 0), o = (j * 512 + i) * 4;
      im.data[o] = 255 * (k.r + (d.r - k.r) * m); im.data[o + 1] = 255 * (k.g + (d.g - k.g) * m); im.data[o + 2] = 255 * (k.b + (d.b - k.b) * m); im.data[o + 3] = 255;
    }
    c.putImageData(im, 0, 0);
  }),
}));

/** Upright with its front to +z, the middle of its rim at (x, y, z); `tip` turns the opening towards the wall behind it, as on a peg. */
export function helmet(g: Parent, x: number, y: number, z: number, colour: string, tip = 0) {
  const k = sub(g, x, y, z); k.rotation.x = tip;
  const geo = surfaceGeo(72, 34, (u, v) => { const d = dir(u, v); return place(d, 1 - 0.13 * vent(...d, 5)); });
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute; for (let j = 0, i = 0; j <= 34; j++) for (let n = 0; n <= 72; n++, i++) uv.setXY(i, n / 72, j / 34);
  add(k, geo, shell(colour));
  const inside = once('helmetin', () => new THREE.MeshStandardMaterial({ color: '#2b2c2f', roughness: 0.95, side: THREE.DoubleSide }));
  add(k, surfaceGeo(36, 12, (u, v) => place(dir(u, v), 0.85)), inside);
  const rim = (r: number) => [...Array(48).keys()].map((i) => place(dir(i / 48, 0), r));
  add(k, tubeGeo(rim(0.925), 0.0075, { closed: true, seg: 72, round: 8 }), inside);
  drum(k, 0.013, 0.012, plastic('#2a2b2e'), 0, -0.02, -0.118, 'z', 20);
  // the straps hang straight down, whichever way the helmet is turned
  const web = fabric('#26272a', 'cotton'), low = new THREE.Vector3(0, -0.15, tip ? 0.02 : 0.03);
  k.updateMatrix();
  for (const s of [-1, 1]) {
    const join = new THREE.Vector3(s * 0.07, -0.085, 0.018);
    for (const zz of [-0.05, 0.055]) { const p = new THREE.Vector3(s * 0.083, 0.004, zz).applyEuler(k.rotation); add(g, tubeGeo([[x + p.x, y + p.y, z + p.z], [x + join.x, y + join.y, z + join.z]], 0.0032, { round: 6, seg: 6 }), web); }
    add(g, tubeGeo([join, new THREE.Vector3(s * 0.045, -0.125, 0.02), low].map((p) => [x + p.x, y + p.y, z + p.z]), 0.0034, { round: 6, seg: 12 }), web);
  }
}
