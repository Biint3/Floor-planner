// The cushioned corner on the reading bench (readingbench.ts): a thick seat cushion cut to the shape of the bench, back
// cushions along both walls, a rust and a shaggy cream pillow, and a fringed throw over the front.

import * as THREE from 'three';
import type { Pt } from '../model';
import { READING_BENCH, readingFront, readingOutline } from '../readingbench';
import { rounded } from '../sofashape';
import { cushionGeo } from './cloth';
import { pillow, throwOver } from './decor';
import { accentOr, add, bar, fabric, noise, rng, sub, surfaceGeo, type Mat, type Parent } from './kit';
import { cord } from './living';

const OAT = '#cfc2ae', CREAM = '#dfd1ba', RUST = '#b4592b', WOOL = '#cbbda8';

/** A box cushion with any convex outline (its corners in the order of the clock, seen from above), its underside at y = 0. */
function seat(g: Parent, outline: Pt[], h: number, m: Mat, y: number) {
  // points at even steps along the rounded edge, and which way is out at each
  const pts = rounded(outline, 0.045, 5), N = 120, far = [0];
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; far.push(far[i] + Math.hypot(b.x - a.x, b.y - a.y)); }
  const round = far[pts.length], edge = Array.from({ length: N + 1 }, (_, k): Pt => {
    const s = ((k % N) / N) * round;
    let i = 0; while (i < pts.length - 1 && far[i + 1] <= s) i++;
    const a = pts[i], b = pts[(i + 1) % pts.length], t = (s - far[i]) / (far[i + 1] - far[i] || 1);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
  const out = edge.map((_, k): Pt => { const a = edge[(k + N - 1) % N], b = edge[(k + 1) % N], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.y - a.y) / l, y: (a.x - b.x) / l }; });
  const c = outline.reduce((q, p) => ({ x: q.x + p.x / outline.length, y: q.y + p.y / outline.length }), { x: 0, y: 0 });
  const IN = 0.012; // the seams lie a little in from the edge of the bench, and the sides bulge out to it
  const at = (k: number, by: number, up: number): [number, number, number] => [edge[k].x + out[k].x * (by - IN), up, edge[k].y + out[k].y * (by - IN)];
  const side = surfaceGeo(N, 6, (u, v) => {
    const k = Math.round((1 - u) * N) % N, p = edge[k], full = Math.sin(v * Math.PI) ** 0.7;
    return at(k, full * (IN - 0.001 + 0.003 * (noise(p.x * 9, p.y * 9, v * 2) - 0.4)), h * v);
  }, [round, h]);
  // the top: rings from the seam to the middle, quickly up and then nearly level, with the dents of someone sitting there
  const RINGS = [0, 0.03, 0.07, 0.13, 0.22, 0.34, 0.48, 0.64, 0.82, 1];
  const top = surfaceGeo(N, RINGS.length - 1, (u, v) => {
    const k = Math.round((1 - u) * N) % N, t = RINGS[Math.round(v * (RINGS.length - 1))], [x, , z] = at(k, 0, 0), px = x + (c.x - x) * t, pz = z + (c.y - z) * t;
    const crown = 0.022 * (1 - (1 - Math.min(1, t * 3.2)) ** 2.4);
    return [px, h + crown + Math.min(1, t * 9) * (0.004 * noise(px * 6, pz * 6) + 0.0022 * noise(px * 17, pz * 17)), pz];
  });
  const p = top.getAttribute('position'), uv = top.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
  add(g, side, m, 0, y, 0); add(g, top, m, 0, y, 0);
  for (const up of [0.004, h]) bar(g, edge.slice(0, N).filter((_, k) => k % 2 === 0).map((_, k) => at(k * 2, 0.001, y + up)), 0.0042, cord(m), { closed: true, seg: 120, round: 5 });
}

/** Back cushions side by side from x0 to x1, in a frame with the wall at z = 0. */
function backs(g: Parent, x0: number, x1: number, y: number, m: Mat, seed: number) {
  const n = Math.max(1, Math.round((x1 - x0) / 0.6)), w = (x1 - x0) / n, high = 0.42;
  for (let i = 0; i < n; i++) {
    const b = sub(g, x0 + w * (i + 0.5), y - 0.012, 0.132); b.rotation.x = -0.1;
    const { geo, seam } = cushionGeo(w - 0.004, high, 0.17, seed + i * 5, 0.18, 0.62, 'back');
    add(b, geo, m, 0, high / 2, 0);
    bar(b, seam.map((p) => [p[0], p[1] + high / 2, p[2]]), 0.0035, cord(m), { closed: true, seg: 56, round: 4 });
  }
}

/** Long woolly tufts all over the front of a cushion of w × h × t, in one shape. */
function shaggy(p: THREE.Group, w: number, h: number, t: number, seed: number, m: Mat) {
  const { geo } = cushionGeo(w, h, t, seed, 0.12), q = geo.getAttribute('position'), nr = geo.getAttribute('normal'), r = rng(seed * 31), front = q.count * 0.78;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], n = new THREE.Vector3(), fall = new THREE.Vector3(), wide = new THREE.Vector3(), a = new THREE.Vector3();
  for (let i = 0; i < front; i++) {
    a.fromBufferAttribute(q, i); n.fromBufferAttribute(nr, i);
    a.x += (r() - 0.5) * 0.012; a.y += (r() - 0.5) * 0.012;
    const len = 0.032 + r() * 0.02, half = 0.0042 + r() * 0.0022, base = pos.length / 3;
    // out from the cover, then hanging down and curling to one side
    fall.set((r() - 0.5) * 1.1, -0.75 - r() * 0.4, 0).addScaledVector(n, 0.35).normalize();
    wide.crossVectors(fall, n).normalize();
    for (const [s, k] of [[0, 1], [0.5, 1.15], [1, 0.35]]) for (const e of [-1, 1]) {
      const lift = 0.011 * Math.sin(Math.min(1, s * 1.3 + 0.12) * Math.PI) + 0.001;
      pos.push(a.x + fall.x * len * s + wide.x * half * k * e + n.x * lift, a.y + fall.y * len * s + wide.y * half * k * e + n.y * lift, a.z + fall.z * len * s + wide.z * half * k * e + n.z * lift);
      nor.push(...n.clone().addScaledVector(wide, e * 0.7).normalize().toArray()); uv.push(a.x + e * half, a.y + len * s);
    }
    idx.push(base, base + 1, base + 3, base, base + 3, base + 2, base + 2, base + 3, base + 5, base + 2, base + 5, base + 4);
  }
  const tufts = new THREE.BufferGeometry();
  tufts.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tufts.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); tufts.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  tufts.setIndex(idx);
  add(p, tufts, m);
}

/** Everything soft on a bench of w × d whose top is at `h`. */
export function benchCushions(g: Parent, w: number, d: number, h: number) {
  const { seat: thick, back } = READING_BENCH, x0 = -w / 2, z0 = -d / 2, oat = fabric(OAT), up = h + thick + 0.018;
  seat(g, readingOutline(w, d), thick, oat, h);
  const wall = sub(g, 0, 0, z0), side = sub(g, x0, 0, 0, Math.PI / 2); // along the side, x runs from its front to the corner
  backs(wall, x0 + 0.006, w / 2 - 0.006, up, oat, 41);
  backs(side, z0 + 0.006, -z0 - back, up, oat, 52);
  // the loose pillows lean on them
  const size = Math.min(0.46, d * 0.44), small = Math.min(0.42, w * 0.4);
  pillow(side, size, size * 0.97, 0.16, fabric(accentOr(RUST)), z0 + size * 0.66, up - 0.01, back + 0.1, -0.3, 0.16, 2, true);
  const cream = fabric(CREAM, 'wool'), at = x0 + back + 0.1 + small / 2;
  shaggy(pillow(wall, small, small * 0.95, 0.15, cream, at, up - 0.01, back + 0.1, -0.3, 0.2, 5), small, small * 0.95, 0.15, 5, cream);
  // the throw hangs over the front, and stops above the floor
  const { from, length, turn } = readingFront(w, d), f = sub(g, from.x, 0, from.y, turn), wide = Math.min(0.42, length * 0.5);
  const wool = fabric(WOOL, 'boucle'), drop = Math.min(0.33, h + thick - 0.16), mid = length * 0.64, r = rng(9), hem = up + 0.014 - drop, n = Math.round(wide / 0.019);
  throwOver(f, wide, 0.32, up + 0.004, mid, -0.147, wool, { f: drop }, 6);
  // thick twisted tassels along its hem
  for (let i = 0; i <= n; i++) {
    const x = mid + (i / n - 0.5) * (wide - 0.012), z = 0.03 + 0.004 * Math.sin(i * 1.7), len = 0.075 + r() * 0.025, dx = (r() - 0.5) * 0.02;
    bar(f, [[x, hem + 0.008, z], [x + dx * 0.4, hem - len * 0.5, z + 0.003], [x + dx, hem - len, z]], (t) => 0.0034 + 0.0012 * Math.sin(t * 9 + i) + 0.0008 * t, wool, { seg: 4, round: 5 });
  }
}
