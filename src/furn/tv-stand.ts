// Champion's TV floor stand with wooden legs (CHTF901), after its product photos: a white pole on a fork, two round
// wooden legs to the front and a white one to the back, and two slotted bars that the television is screwed to.
// The shop gives 85.5 x 46.5 x 137 cm; the heights of the fork and the bars are read off the photos.

import * as THREE from 'three';
import type { Furniture } from '../model';
import { tvHeight, tvWidth } from '../tvmount';
import { screenOn } from '../tvstand';
import { applyPbr } from '../pbr';
import { add, bar, disc, merge, paint, plastic, rod, roundRect, slabGeo, sub, tubeGeo, type Mat } from './kit';
import { flatTv } from './tvmount';

/** Heights (m): where the fork splits, the top of its sleeve, and the two bars, 40 cm apart as VESA 400 asks. */
const FORK = 0.665, SLEEVE = 0.76, BARS = [0.875, 1.275];
const POLE = 0.0175;

/** The legs' light, honey-coloured wood, matched to the photos. */
let legWood: THREE.Material | undefined;
const beechWood = () => (legWood ??= applyPbr(new THREE.MeshStandardMaterial({ color: '#dcb482', roughness: 0.55 }), 'veneer-light', { exact: new THREE.Color(1.52, 1.32, 1.04) }));

/** A round stick with flat ends from `a` to `b`, with the grain along it: kit's rod has round ends, which show where two meet. */
function stick(g: THREE.Group, a: number[], b: number[], r: number, m: Mat, r1 = r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), geo = new THREE.CylinderGeometry(r1, r, L, 24);
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * r + a[0], uv.getY(i) * L);
  const mesh = add(g, geo, m);
  mesh.position.copy(A).lerp(B, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
}

export function tvStand(g: THREE.Group, { w, d, h }: { w: number; d: number; h: number }, f: Furniture) {
  const white = paint('#f1f1ef', 0.42), grey = paint('#a9adb1', 0.5), rubber = plastic('#17181a'), beech = beechWood();
  const X = w / 2 - 0.016, Z = d / 2 - 0.016;

  stick(g, [0, SLEEVE - 0.02, 0], [0, h - 0.002, 0], POLE, white);
  disc(g, POLE - 0.001, 0.003, white, 0, h - 0.003, 0);
  // the fork: a sleeve round the pole that runs on into the sockets of the three legs
  const socket = 0.0195;
  rod(g, [0, FORK - 0.012, 0], [0, SLEEVE, 0], socket + 0.0015, white);
  disc(g, socket + 0.002, 0.004, grey, 0, SLEEVE, 0);
  // the grey clip down its front
  add(g, slabGeo(roundRect(0.014, 0.085, 0.006), 0.004, 0.001), grey, 0, SLEEVE - 0.043, socket - 0.0005, Math.PI / 2);

  /** A foot and the direction from it up to the fork. */
  const top = new THREE.Vector3(0, FORK, 0);
  const on = (foot: THREE.Vector3, t: number) => foot.clone().lerp(top, t).toArray();
  for (const s of [-1, 1]) {
    const foot = new THREE.Vector3(s * X, 0.004, Z), L = foot.distanceTo(top), from = 1 - 0.105 / L;
    // bent out of the sleeve, then straight to the wood
    const bend = [[0, FORK + 0.03, 0], [s * 0.004, FORK + 0.012, 0.002], on(foot, 1 - 0.03 / L), on(foot, 1 - 0.06 / L), on(foot, from)];
    bar(g, bend, (t) => socket - 0.0015 * t, white);
    stick(g, on(foot, from + 0.002), on(foot, from - 0.004), 0.0186, grey);
    stick(g, on(foot, from - 0.004), on(foot, 0.028 / L), 0.0172, beech, 0.0135);
    stick(g, on(foot, 0.028 / L), on(foot, 0), 0.0138, rubber, 0.0115);
  }
  // the back leg drops along the pole before it leans out; the cables go down behind it
  const back = new THREE.Vector3(0, 0.004, -Z);
  bar(g, [[0, FORK + 0.02, -0.002], [0, FORK - 0.05, -0.012], [0, FORK - 0.13, -0.036], on(back, 0.6), on(back, 0.3), on(back, 0.022 / FORK)], (t) => 0.0185 - 0.002 * t, white);
  stick(g, on(back, 0.022 / FORK), on(back, 0), 0.0168, rubber, 0.0155);

  // the bars: folded plate with round ends, slots on one side and holes on the other
  const plate = 0.46, tall = 0.04, face = POLE + 0.013;
  for (const y of BARS) {
    const o = roundRect(plate, tall, tall / 2 - 0.0005);
    for (const x of [0.052, 0.1, 0.15, 0.2]) {
      const hole = new THREE.Path(), slot = new THREE.Path();
      hole.absellipse(x, 0, 0.0042, 0.0042, 0, Math.PI * 2, true, 0);
      roundRect(x < 0.06 ? 0.016 : 0.028, 0.0085, 0.004, -x, 0, slot);
      o.holes.push(hole, slot);
    }
    add(g, slabGeo(o, 0.0025, 0.0006), white, 0, y, face - 0.0025, Math.PI / 2);
    // its folded edges, and the ring that clamps it to the pole
    const edge = (s: number) => new THREE.BoxGeometry(plate - tall, 0.002, 0.012).translate(0, y + s * (tall / 2 - 0.0012), face - 0.007);
    add(g, merge([edge(1), edge(-1)]), white);
    stick(g, [0, y - 0.034, 0], [0, y - 0.014, 0], POLE + 0.0045, white, POLE + 0.003);
    stick(g, [0, y - 0.014, 0], [0, y + 0.014, 0], POLE + 0.003, white);
  }

  const inches = screenOn(f);
  if (!inches) return;
  const tw = tvWidth(inches), mid = (BARS[0] + BARS[1]) / 2, front = face + 0.058;
  flatTv(sub(g, 0, mid - tvHeight(tw) / 2, 0), tw, front);
  // spacers between the bars and the television, and its cable down the pole
  for (const y of BARS) for (const s of [-1, 1]) rod(g, [s * 0.15, y, face], [s * 0.15, y, front - 0.02], 0.007, rubber);
  const cable = [[0.05, mid - 0.06, front - 0.03], [0.03, mid - 0.12, 0], [0.004, mid - 0.2, -POLE - 0.004], [0, FORK + 0.06, -socket - 0.005], [0, FORK - 0.08, -0.042], [on(back, 0.5)[0], FORK * 0.5, -Z * 0.5 - 0.021], [0, 0.03, -Z - 0.012]];
  add(g, tubeGeo(cable, 0.0028), rubber);
}
