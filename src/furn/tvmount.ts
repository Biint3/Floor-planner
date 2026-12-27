// The TV on a post or wall: the screen, its bracket, and steel straps around the post (../tvmount.ts).

import * as THREE from 'three';
import { octagon } from '../structure';
import { tvHeight } from '../tvmount';
import { screen } from './decor';
import { add, blackMetal, board, boxGeo, plastic, type Parent, rod, roundRect, slab, steel, sub, wood } from './kit';
import { elevation, type Piece } from './piece';

/** A flat television `w` wide without a foot: the front of its screen is at z = `front`, its underside at y = 0. */
export function flatTv(g: Parent, w: number, front: number) {
  const H = tvHeight(w);
  screen(g, w, H, 0, 0, front, 'tv');
  // the thin metal frame round it
  const edge = steel('#5a5d62'), e = 0.004;
  for (const s of [-1, 1]) {
    board(g, e, H + 2 * e, 0.025, edge, s * (w / 2 + e / 2 - 0.001), -e, front, 'y', 0.001);
    board(g, w, e, 0.025, edge, 0, s < 0 ? -e + 0.001 : H - 0.001, front, 'x', 0.001);
  }
  // the thicker lower half of the housing, with its vents
  board(g, w - 0.01, H - 0.01, 0.003, plastic('#3a3c41'), 0, 0.005, front - 0.0115, 'x', 0.001);
  board(g, w * 0.72, H * 0.5, 0.012, plastic('#303236'), 0, H * 0.09, front - 0.016, 'x', 0.004);
  for (let i = 0; i < 5; i++) board(g, w * 0.4, 0.003, 0.002, plastic('#0c0d0e'), 0, H * 0.14 + i * 0.012, front - 0.0385, 'x', 0.0005);
  // a small light under the screen
  board(g, 0.03, 0.006, 0.012, plastic('#0c0d0e'), 0, -0.005, front, 'x', 0.002);
}

export function tvMount({ g: root, f, w, d }: Piece) {
  const g = sub(root, 0, elevation(f), 0), H = tvHeight(w), mid = H / 2, back = -d / 2, m = blackMetal(), on = f.on;
  const front = d / 2 - 0.0125;
  flatTv(g, w, front);
  // the plate against the post: no wider than the post, so that it does not show from the front
  const side = on ? Math.min(0.14, Math.max(0.05, Math.min(on.w, on.d) * 0.7)) : 0.24, tall = Math.min(0.42, H * 0.7), t = 0.005;
  board(g, side, tall, t, m, 0, mid - tall / 2, back + t / 2, 'y', 0.002);
  // two uprights hooked on the screen, the rails between them, and the arms that hold them off the plate
  const v = Math.min(0.2, w * 0.16), hook = front - 0.044, arm = Math.min(side * 0.32, 0.05);
  for (const s of [-1, 1]) {
    board(g, 0.03, tall, 0.008, m, s * v, mid - tall / 2, hook, 'y', 0.002);
    for (const k of [-1, 1]) {
      rod(g, [s * arm, mid + k * tall * 0.3, back + t], [s * arm, mid + k * tall * 0.3, hook], 0.008, m);
      const bolt = rod(g, [s * v, mid + k * tall * 0.36, hook - 0.004], [s * v, mid + k * tall * 0.36, hook - 0.009], 0.006, steel());
      bolt.castShadow = false;
    }
  }
  for (const k of [-1, 1]) board(g, v * 2 + 0.03, 0.026, 0.006, m, 0, mid + k * tall * 0.3 - 0.013, hook - 0.006, 'x', 0.002);
  if (!on) {
    for (const s of [-1, 1]) for (const k of [-1, 1]) rod(g, [s * side * 0.4, mid + k * tall * 0.42, back + t], [s * side * 0.4, mid + k * tall * 0.42, back + t + 0.004], 0.006, steel());
    return;
  }
  // straps round the post, over the ends of the plate, each with its tightening screw at the side
  const post = sub(g, on.x, 0, on.y, (-on.rot * Math.PI) / 180);
  const ring = (k: number, into: THREE.Path): THREE.Path => {
    const a = on.w + k * 2, b = on.d + k * 2;
    if (on.kind === 'column-round') into.absellipse(0, 0, a / 2, b / 2, 0, Math.PI * 2, false, 0);
    else if (on.kind === 'column-oct') into.setFromPoints([...octagon(a, b), octagon(a, b)[0]].map((q) => new THREE.Vector2(q.x, q.y)));
    else roundRect(a, b, 0.004 + k, 0, 0, into);
    return into;
  };
  if (on.shown) add(post, boxGeo(on.w, H + 0.7, on.d, { r: 0.004, grain: 'y' }), wood('oak'), 0, mid, 0);
  for (const k of [-1, 1]) {
    const y = mid + k * tall * 0.4 - 0.0125, band = ring(0.0065, new THREE.Shape()) as THREE.Shape;
    band.holes.push(ring(0.0005, new THREE.Path()));
    slab(post, band, 0.025, m, y, 0);
  }
}
