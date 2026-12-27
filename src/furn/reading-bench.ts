import * as THREE from 'three';
import { READING_BENCH, readingFront, readingOutline } from '../readingbench';
import { benchCushions } from './bench-cushions';
import { board, dyed, paint, slab, sub, wf } from './kit';
import type { Piece } from './piece';

/** Low oak platform for the corner of a room: a five-sided top on panels that go down to the floor, with a drawer in the slanted front. */
export function readingBench({ g, f: { mat, finish, cushions }, w, d, h }: Piece) {
  // straight-grained veneer in a warm honey tone, after the photo of the real one
  const oak = finish || (mat && mat !== 'oak') ? wf('oak') : dyed('#b68d5c'), dark = paint('#1d1612', 0.95), { top, post } = READING_BENCH;
  const T = 0.019, GAP = 0.003, under = h - top, x0 = -w / 2, z0 = -d / 2;
  const { from, length, turn } = readingFront(w, d), left = w * READING_BENCH.left, right = d * READING_BENCH.right;

  // the top, its grain along the right side
  const shape = new THREE.Shape(readingOutline(w, d).map((p) => new THREE.Vector2(p.x, p.y)));
  slab(g, shape, top, oak, under, 0.0015);

  // panels along the walls and at both ends
  board(g, w - 0.002, under, T, oak, 0, 0, z0 + T / 2, 'x', 0.001);
  board(g, T, under, d - 0.002, oak, x0 + T / 2, 0, 0, 'z', 0.001);
  board(g, left - 0.004, under, T, oak, x0 + left / 2 - 0.002, 0, -z0 - T / 2 - 0.001, 'x', 0.001);
  board(g, T, under, right - 0.004, oak, -x0 - T / 2 - 0.001, 0, z0 + right / 2 - 0.002, 'z', 0.001);

  // the front: x from its left end, the outside at z = 0
  const f = sub(g, from.x, 0, from.y, turn), face = -0.001 - T / 2, wide = length - 2 * post;
  for (const s of [0, 1]) board(f, post - 0.001, under, T, oak, s ? length - post / 2 - 0.0005 : post / 2 + 0.0005, 0, face, 'x', 0.001);
  board(f, wide, under, 0.004, dark, length / 2, 0, -T - 0.022, 'x', 0.0005); // the dark behind the gaps
  // the drawer stops short of the floor, and is cut lower in the middle to reach in with the fingers
  const low = 0.006, high = under - low - GAP, grip = Math.min(0.42, wide * 0.6), cut = 0.013, m = grip / 2, r = 0.01, half = wide / 2 - GAP;
  const front = new THREE.Shape([[-half, 0], [half, 0], [half, high], [m + r, high], [m, high - cut], [-m, high - cut], [-m - r, high], [-half, high]].map(([x, y]) => new THREE.Vector2(x, -y)));
  const leaf = sub(f, length / 2, low, face - T / 2);
  // drawn lying down with its lower edge at z = 0, then stood up
  const flat = new THREE.Group();
  flat.rotation.x = Math.PI / 2;
  leaf.add(flat);
  slab(flat, front, T, oak, 0, 0.001);
  // the top edge of the drawer box behind the grip
  board(f, wide - 0.03, 0.012, 0.012, oak, length / 2, under - 0.045, -T - 0.012, 'x', 0.001);
  if (cushions) benchCushions(g, w, d, h);
}
