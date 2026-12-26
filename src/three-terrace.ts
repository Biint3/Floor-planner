// What is under a home that stands above the ground (terrace.ts): the foundation of the house, and the boards that
// close the space below its terraces. In the frame of the ground floor.

import * as THREE from 'three';
import { bake, boxGeo, paint, slab, stained, type Mat } from './furn/kit';
import type { Floor, Pt } from './model';
import { applyPbr } from './pbr';
import { boardsOf, openSides } from './terrace';

/** Boards along the edge of a terrace, by its floor. */
const EDGE = { deck: '#a98a66', 'hardwood-deck': '#96543a', 'grey-deck': '#8e8a84' };
const BOARD = 0.145, GAP = 0.007, THICK = 0.028;

let concrete: THREE.MeshStandardMaterial | null = null;
const foundation = () => (concrete ??= applyPbr(new THREE.MeshStandardMaterial({ color: '#a9a69f', roughness: 0.95 }), 'concrete', { exact: new THREE.Color(0.78, 0.77, 0.75) }));

/** `up`: how high the floor stands above the ground. */
export function buildBase(f: Floor, foot: Pt[] | null, up: number): THREE.Group {
  const g = new THREE.Group();
  if (foot && foot.length >= 3) {
    const deep = up + 0.3 - 0.11;
    const shape = new THREE.Shape(foot.map((p) => new THREE.Vector2(p.x, p.y)));
    slab(g, shape, deep, foundation(), -0.11 - deep, 0);
  }
  const sides = openSides(f), meets = (p: Pt, i: number) => sides.some((s, j) => j !== i && [s.a, s.b].some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.01));
  sides.forEach((s, i) => {
    const kind = boardsOf(s.room), m: Mat = kind ? stained(EDGE[kind]) : foundation();
    // at a corner the boards run on over the ends of the ones around it
    const L = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y), ux = (s.b.x - s.a.x) / L, uy = (s.b.y - s.a.y) / L, e0 = meets(s.a, i) ? THICK * 0.95 : 0, e1 = meets(s.b, i) ? THICK * 0.95 : 0;
    const len = L + e0 + e1, mid = (L + e1 - e0) / 2, turn = -Math.atan2(uy, ux);
    const put = (h: number, y: number, from: number, long: number) => {
      const k = new THREE.Mesh(boxGeo(long, h, THICK, { r: 0.003, grain: 'x' }), m), at = from - e0;
      k.position.set(s.a.x + ux * at + (s.out.x * THICK) / 2, y, s.a.y + uy * at + (s.out.y * THICK) / 2);
      k.rotation.y = turn; k.castShadow = k.receiveShadow = true; g.add(k);
    };
    if (!kind) { put(up + 0.1, 0.001 - (up + 0.1) / 2, mid + e0, len); return; }
    // it is dark between the boards
    const back = new THREE.Mesh(boxGeo(L, up, 0.008, { r: 0 }), paint('#1f1611', 0.95));
    back.position.set((s.a.x + s.b.x) / 2 + s.out.x * 0.006, -0.012 - up / 2, (s.a.y + s.b.y) / 2 + s.out.y * 0.006); back.rotation.y = turn; back.castShadow = true; g.add(back);
    // whole boards from the top down to just over the ground, in lengths of at most 4.8 m whose joints jump
    for (let row = 0, y = 0.001; y > -up - 0.02; row++, y -= BOARD + GAP) {
      const parts = Math.ceil(len / 4.8 - 0.01) + (row % 2 && len > 2.4 ? 1 : 0), cuts = [0];
      for (let j = 1; j < parts; j++) cuts.push(row % 2 ? (len * (j - 0.5)) / (parts - 1) : (len * j) / parts);
      cuts.push(len);
      for (let j = 1; j < cuts.length; j++) { const w = cuts[j] - cuts[j - 1]; put(BOARD, y - BOARD / 2, cuts[j - 1] + w / 2, w - (j < cuts.length - 1 ? 0.003 : 0)); }
    }
  });
  return bake(g);
}
