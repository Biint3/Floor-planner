// The roof of the home itself in the outside view: tiles with an edge, boards under
// the eaves, gutters with downpipes, or a flat roof behind a low parapet.

import * as THREE from 'three';
import type { BBox, Pt } from './model';
import { C, Mass, plain, tiles } from './scenery-kit';
import { gable } from './scenery-places';

const ZINC = '#8d959a', WHITE = '#ffffff';
type V3 = [number, number, number];

/** A gable or hip roof over walls that end at height `top`; `ground`: where the downpipes end;
 *  `wallTop`: how high up the picture of the facade the walls below stop, so that the gables carry on from there. */
export function pitchedRoof(bb: BBox, top: number, ground: number, pitch: number, kind: 'gable' | 'hip', cover: string, facade: THREE.Material, wallTop = 0): THREE.Group {
  const out = new THREE.Group(), alongX = bb.maxX - bb.minX >= bb.maxY - bb.minY, over = 0.45, roof = C(cover);
  const hw = (alongX ? bb.maxX - bb.minX : bb.maxY - bb.minY) / 2, hd = (alongX ? bb.maxY - bb.minY : bb.maxX - bb.minX) / 2, t = Math.tan(pitch);
  const R = new Mass(), W = new Mass(), B = new Mass(), y = top - over * t, e = hd + over, th = 0.14;
  let x = hw + over * 0.6;
  if (kind === 'gable') gable(R, W, hw, hd, top, (pitch * 180) / Math.PI, roof, C(WHITE), over, B, wallTop);
  else {
    x = hw + over;
    const rise = e * t, r = x - e, l = Math.hypot(e, rise), board = C('#dedbd4');
    for (const s of [1, -1]) {
      R.quad([-x * s, y + th, e * s], [x * s, y + th, e * s], [r * s, y + rise + th, 0], [-r * s, y + rise + th, 0], roof, 2 * x, l);
      R.quad([x * s, y + th, e * s], [x * s, y + th, -e * s], [r * s, y + rise + th, 0], [r * s, y + rise + th, 0], roof, 2 * e, l);
      B.quad([-x * s, y - 0.05, e * s], [x * s, y - 0.05, e * s], [x * s, y + th, e * s], [-x * s, y + th, e * s], board);
      B.quad([x * s, y - 0.05, e * s], [x * s, y - 0.05, -e * s], [x * s, y + th, -e * s], [x * s, y + th, e * s], board);
    }
    B.quad([-x, y - 0.04, -e], [x, y - 0.04, -e], [x, y - 0.04, e], [-x, y - 0.04, e], board);
  }
  // ridge
  const ridge = kind === 'gable' ? x : Math.max(0.1, x - e), high = kind === 'gable' ? top + hd * t : y + e * t;
  R.add(new THREE.CylinderGeometry(0.11, 0.11, ridge * 2, 8), roof, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, high + th - 0.02, 0));
  // gutters, and a downpipe at two corners
  const pipe = (a: V3, b: V3, r: number) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p); B.add(new THREE.CylinderGeometry(r, r, d.length(), 8), C(ZINC), new THREE.Matrix4().compose(p.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1))); };
  for (const s of [1, -1]) {
    pipe([-x, y + 0.03, (e + 0.06) * s], [x, y + 0.03, (e + 0.06) * s], 0.062);
    if (kind === 'hip') pipe([(x + 0.06) * s, y + 0.03, -e], [(x + 0.06) * s, y + 0.03, e], 0.062);
    const c = (hw - 0.12) * s, z = (hd + 0.06) * s;
    pipe([c, y, (e + 0.04) * s], [c, y - 0.28, z], 0.04); pipe([c, y - 0.26, z], [c, ground, z], 0.04);
  }
  for (const [m, mat] of [[R, tiles()], [W, facade], [B, plain()]] as const) if (!m.empty) out.add(m.mesh(mat));
  out.position.set((bb.minX + bb.maxX) / 2, 0, (bb.minY + bb.maxY) / 2);
  if (!alongX) out.rotation.y = Math.PI / 2;
  return out;
}

/** The walls carried on a little above a flat roof, with a metal cap. */
export function parapet(foot: Pt[], top: number, facade: THREE.Material, wallTop = 0): THREE.Group {
  const out = new THREE.Group(), W = new Mass(), B = new Mass(), h = 0.3, cap = C('#4a4e52');
  const inside = signed(foot) > 0 ? 1 : -1, n = foot.length;
  // the outline moved by k metres (out is positive)
  const off = (k: number) => foot.map((p, i) => {
    const a = foot[(i + n - 1) % n], b = foot[(i + 1) % n], u = unit(a, p), v = unit(p, b), nx = u.y + v.y, ny = -(u.x + v.x), d = Math.max(0.35, 1 + u.x * v.x + u.y * v.y);
    return { x: p.x + (nx / d) * k * inside, y: p.y + (ny / d) * k * inside };
  });
  const o = off(0.004), c = off(0.035), q = off(-0.26);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [a, b] = inside > 0 ? [j, i] : [i, j];
    const s = (m: Mass, l: Pt[], k: Pt[], y0: number, y1: number, col: THREE.Color) => m.quad([l[a].x, y0, l[a].y], [l[b].x, y0, l[b].y], [k[b].x, y1, k[b].y], [k[a].x, y1, k[a].y], col, undefined, undefined, 0, wallTop);
    s(W, o, o, top, top + h, C(WHITE)); s(B, c, c, top + h - 0.06, top + h + 0.02, cap); s(B, c, q, top + h + 0.02, top + h + 0.02, cap);
    B.quad([q[b].x, top, q[b].y], [q[a].x, top, q[a].y], [q[a].x, top + h + 0.02, q[a].y], [q[b].x, top + h + 0.02, q[b].y], cap);
  }
  const g = new THREE.ShapeGeometry(new THREE.Shape(foot.map((p) => new THREE.Vector2(p.x, -p.y)))).rotateX(-Math.PI / 2);
  B.add(g, C('#55585b'), new THREE.Matrix4().makeTranslation(0, top + 0.1, 0));
  out.add(W.mesh(facade), B.mesh(plain()));
  return out;
}
const signed = (p: Pt[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.y - b.x * a.y; }, 0);
const unit = (a: Pt, b: Pt) => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }; };
