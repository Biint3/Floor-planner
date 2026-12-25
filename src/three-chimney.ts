// A chimney (chimneys.ts) in 3D: a black insulated steel pipe with a collar where it comes through a floor or roof, clamps
// where its lengths join, and a rain cap.

import * as THREE from 'three';
import { bake, blackMetal, disc, metal, rod, turned } from './furn/kit';
import { FLUE } from './chimneys';

/** From y0 to y1, in the frame of its floor. `collars`: heights where it comes through something, `slant` how steep that is there. */
export function buildChimney(at: { x: number; y: number }, y0: number, y1: number, o: { cap: boolean; collars: { y: number; slant?: number }[] }): THREE.Group {
  const g = new THREE.Group(), black = blackMetal(), band = metal('#6d7074', 0.4), R = FLUE;
  disc(g, R, y1 - y0, black, 0, y0, 0, 36);
  for (const { y, slant = 0 } of o.collars) {
    // a skirt that throws the rain off, over a plate; on a slope it reaches down to the lowest side
    const low = R * 1.9 * slant;
    turned(g, [[R + 0.001, y + 0.12], [R + 0.014, y + 0.118], [R * 1.75, y + 0.02 - low], [R * 1.9, y - low], [R * 1.9, y - low - 0.02]], black, 0, 0, 0, 36);
  }
  for (let y = y0 + 1.0; y < y1 - 0.25; y += 1.0) { disc(g, R + 0.004, 0.035, band, 0, y, 0, 36); }
  if (o.cap) {
    disc(g, R + 0.006, 0.03, band, 0, y1 - 0.03, 0, 36);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; rod(g, [Math.cos(a) * R * 0.85, y1 - 0.02, Math.sin(a) * R * 0.85], [Math.cos(a) * R * 0.85, y1 + 0.13, Math.sin(a) * R * 0.85], 0.005, band); }
    turned(g, [[R * 1.7, y1 + 0.1], [R * 1.72, y1 + 0.108], [0.02, y1 + 0.19], [0, y1 + 0.192]], black, 0, 0, 0, 36);
    turned(g, [[0, y1 + 0.185], [R * 1.7, y1 + 0.1]], black, 0, 0, 0, 36);
  }
  const out = bake(g);
  out.position.set(at.x, 0, at.y);
  return out;
}
