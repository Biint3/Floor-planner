// The low roof beside a taller part of the house (lowroof.ts) in 3D: steel sheet with standing seams, on boards and
// rafters that show under its wide eaves, with gutters.

import * as THREE from 'three';
import { bake, board, stained } from './furn/kit';
import { LOW_EAVES as O, LOW_THICK as TH, SHEETS, type LowRoof } from './lowroof';
import { C, Mass, plain } from './scenery-kit';

type V3 = [number, number, number];
const sheets = new Map<string, THREE.MeshStandardMaterial>();
const sheet = (color: string) => { let m = sheets.get(color); if (!m) sheets.set(color, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.25 }))); return m; };
const wood = () => stained('#8a5038');

/** The roof in the frame of its floor; its walls end at height `H`, and its downpipes at `down`. */
export function buildLowRoof(r: LowRoof, H: number, down: number): THREE.Group {
  const out = new THREE.Group(), R = new Mass(), S = new Mass(), B = new Mass(), timber = new THREE.Group(), white = C('#ffffff'), trim = C('#33271f');
  const k = r.k, e = r.half + O, x1 = r.len + O, xr = r.len - r.half, tilt = Math.atan(k), long = Math.hypot(1, k);
  /** Height of the underside at a distance from the outer face of the walls inwards. */
  const y = (inward: number) => H + inward * k;
  const seam = (a: V3, b: V3, w = 0.018, h = 0.03) => {
    const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), L = d.length();
    if (L < 0.05) return;
    // upright on the slope
    const z = d.normalize(), x = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), z).normalize(), up = new THREE.Vector3().crossVectors(z, x);
    R.at.makeBasis(x, up, z).setPosition(p); R.box(-w / 2, -0.004, 0, w / 2, h, L, white); R.at.identity();
  };
  // the gutter hangs in front of the board along the eaves
  const pipe = (a: V3, b: V3, rad: number) => { const u = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(u); B.add(new THREE.CylinderGeometry(rad, rad, d.length(), 12), trim, new THREE.Matrix4().compose(u.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1))); };
  /** A flat shape on both faces of the roof: `l` counter-clockwise from above. */
  const face = (l: V3[]) => {
    const [a, b, c, d = c] = l, up = (p: V3): V3 => [p[0], p[1] + TH, p[2]];
    R.quad(up(a), up(b), up(c), up(d), white); S.quad(d, c, b, a, white);
  };
  const eave = y(-O), top = y(r.half), rafterH = 0.15;
  for (const s of [-1, 1] as const) {
    const { len: past, deep } = r.past[s < 0 ? 0 : 1], x0 = -past;
    // seen from above, z runs down: this keeps every face the right way round
    const turn = (l: V3[]) => (s > 0 ? l : [...l].reverse());
    face(turn([[0, eave, e * s], [x1, eave, e * s], [xr, top, 0], [0, top, 0]]));
    const zi = r.half - deep, yi = y(deep);
    face(turn([[x0, eave, e * s], [0, eave, e * s], [0, yi, zi * s], [x0, yi, zi * s]]));
    for (let x = x1 - 0.45; x > x0 + 0.1; x -= 0.5) {
      const stop = x < 0 ? zi : x > xr ? x - xr : 0.02;
      seam([x, eave + TH, (e - 0.01) * s], [x, y(r.half - stop) + TH, stop * s]);
    }
    // the hip and the side where the eaves end
    seam([x1, eave + TH, e * s], [xr, top + TH, 0], 0.13, 0.035);
    seam([x0 + 0.03, eave + TH, e * s], [x0 + 0.03, yi + TH, zi * s], 0.06, 0.03);
    const edge = (a: V3, b: V3) => B.quad([a[0], a[1] - 0.05, a[2]], [b[0], b[1] - 0.05, b[2]], [b[0], b[1] + TH + 0.006, b[2]], [a[0], a[1] + TH + 0.006, a[2]], trim);
    const [f, g]: [V3, V3] = [[x0, eave, e * s], [x0, yi, zi * s]];
    if (s > 0) edge(g, f); else edge(f, g);
    if (s > 0) edge([x0, eave, e], [x1, eave, e]); else edge([x1, eave, -e], [x0, eave, -e]);
    // rafters under the eaves
    const rafter = (x: number, z: number, along: boolean, sign: number, len: number) => {
      const g2 = new THREE.Group(), mid = len / 2;
      g2.position.set(along ? x : x + sign * mid, y(-mid) - 0.004, along ? z + sign * mid : z);
      if (along) g2.rotation.x = sign * tilt; else g2.rotation.z = -sign * tilt;
      board(g2, along ? 0.07 : len * long, rafterH, along ? len * long : 0.07, wood(), 0, -rafterH, 0, along ? 'z' : 'x', 0.004);
      timber.add(g2);
    };
    const n = Math.round((r.len + past - 0.3) / 0.85);
    for (let j = 0; j <= n; j++) rafter(x0 + 0.12 + ((r.len + past - 0.2) * j) / n, r.half * s, true, s, O - 0.06);
    if (s > 0) { const m = Math.round((2 * r.half - 0.2) / 0.85); for (let j = 0; j <= m; j++) rafter(r.len, -r.half + 0.08 + ((2 * r.half - 0.16) * j) / m, false, 1, O - 0.06); }
    // under the corner a rafter lies along the hip
    const c = new THREE.Group(), slant = Math.atan(k / Math.SQRT2), L = (O - 0.06) * Math.SQRT2;
    c.position.set(r.len + (O - 0.06) / 2, y(-(O - 0.06) / 2) - 0.004, (r.half + (O - 0.06) / 2) * s); c.rotation.order = 'YXZ'; c.rotation.y = s > 0 ? Math.PI / 4 : (3 * Math.PI) / 4; c.rotation.x = slant;
    board(c, 0.09, rafterH, L * Math.hypot(1, k / Math.SQRT2), wood(), 0, -rafterH, 0, 'z', 0.004); timber.add(c);
    const gy = eave + 0.03, gz = (e + 0.065) * s, gx = x1 + 0.065;
    pipe([x0, gy, gz], [gx, gy, gz], 0.062);
    // a downpipe at the outer corner: back to the wall, and down it
    const px = r.len + 0.07, pz = (r.half + 0.07) * s;
    pipe([gx - 0.1, gy, gz - 0.1 * s], [gx - 0.1, gy - 0.16, gz - 0.1 * s], 0.04); pipe([gx - 0.1, gy - 0.15, gz - 0.1 * s], [px, gy - 0.42, pz], 0.04); pipe([px, gy - 0.4, pz], [px, down, pz], 0.04);
  }
  // the slope at the far end
  face([[x1, eave, e], [x1, eave, -e], [xr, top, 0]]);
  B.quad([x1, eave - 0.05, e], [x1, eave - 0.05, -e], [x1, eave + TH + 0.006, -e], [x1, eave + TH + 0.006, e], trim);
  for (let z = 0; z < e - 0.1; z += 0.5) for (const s of z ? [-1, 1] : [1]) seam([x1 - 0.01, eave + TH, z * s], [xr + z, y(r.half - z) + TH, z * s]);
  pipe([x1 + 0.065, eave + 0.03, -e - 0.065], [x1 + 0.065, eave + 0.03, e + 0.065], 0.062);
  seam([0, top + TH, 0], [xr, top + TH, 0], 0.2, 0.035);
  // a strip of sheet up the wall it leans against
  R.quad([0.03, y(0) + TH, r.half], [0.03, y(0) + TH + 0.16, r.half], [0.03, top + TH + 0.16, 0], [0.03, top + TH, 0], white);
  R.quad([0.03, top + TH, 0], [0.03, top + TH + 0.16, 0], [0.03, y(0) + TH + 0.16, -r.half], [0.03, y(0) + TH, -r.half], white);

  const color = SHEETS.find((s) => s.id === r.look.color)!.color;
  const under = S.mesh(wood());
  under.castShadow = false;
  out.add(R.mesh(sheet(color)), under, B.mesh(plain()), bake(timber));
  out.matrixAutoUpdate = false;
  out.matrix.makeBasis(new THREE.Vector3(r.u.x, 0, r.u.y), new THREE.Vector3(0, 1, 0), new THREE.Vector3(r.v.x, 0, r.v.y)).setPosition(r.at.x, 0, r.at.y);
  return out;
}
