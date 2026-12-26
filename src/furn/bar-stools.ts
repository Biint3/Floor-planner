// Bar stools from shops, after their product photos and size drawings (see shops.ts).
// Local frame as everywhere: origin at the floor centre, back at -z, y up.

import * as THREE from 'three';
import { add, bar, board, disc, fabric, loftGeo, metal, paint, roundRect, slab, slabGeo, smoothed, soft, steel, surfaceGeo, tint, turnedGeo, wood, type Mat } from './kit';
import { applyPbr } from '../pbr';

type Size = { w: number; d: number; h: number };
type P3 = [number, number, number];
const { lerp, smoothstep } = THREE.MathUtils;

/** An upholstered pad, lying flat: its outline is a rounded rectangle, both faces are slightly domed and the edge is round. */
interface Pad {
  w: number; h: number; t: number;
  /** Squareness of the outline: 2 is an ellipse, 8 nearly a rectangle. */
  n?: number;
  /** How far each face bulges (m). */
  dome?: number;
}
/** Builds a pad; `place` takes a point of it (x across, y up, z out of its front) to where it goes. */
function pad(g: THREE.Object3D, p: Pad, m: Mat, place: (x: number, y: number, z: number) => P3) {
  const seg = 56, r = p.t / 2, dome = p.dome ?? 0.006, a = p.w / 2, b = p.h / 2, e = 2 / (p.n ?? 4);
  // from the middle of the back over the edge to the middle of the front: how far in from the outline, and how high
  const face = [1, 0.75, 0.5, 0.25, 0.08], edge = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (i / 8) * Math.PI);
  const rows: { inset: number; k: number; z: number }[] = [
    ...face.map((k) => ({ inset: r, k: 1 - k, z: -r - dome * (1 - (1 - k) ** 2) })),
    ...edge.map((q) => ({ inset: r * (1 - Math.sin(q)), k: 1, z: -r * Math.cos(q) })),
    ...[...face].reverse().map((k) => ({ inset: r, k: 1 - k, z: r + dome * (1 - (1 - k) ** 2) })),
  ];
  const flat = (u: number, v: number): [number, number, number] => {
    const { inset, k, z } = rows[Math.round(v * (rows.length - 1))], q = u * Math.PI * 2, c = Math.cos(q), s = Math.sin(q);
    return [Math.sign(c) * Math.abs(c) ** e * (a - inset) * k, Math.sign(s) * Math.abs(s) ** e * (b - inset) * k, z];
  };
  const geo = surfaceGeo(seg, rows.length - 1, (u, v) => place(...flat(u, v)));
  // the weave at its real size, laid flat over each face
  const uv = geo.getAttribute('uv');
  for (let j = 0, i = 0; j < rows.length; j++) for (let k = 0; k <= seg; k++, i++) {
    const [x, y, z] = flat(k / seg, j / (rows.length - 1)), l = Math.hypot(x, y) || 1, over = 1 + (r - Math.min(r, Math.abs(z))) / l;
    uv.setXY(i, x * over, y * over);
  }
  return add(g, geo, m);
}

/** A round or square leg that gets thinner downwards, on a small glide. */
function leg(g: THREE.Object3D, from: P3, to: P3, r0: number, r1: number, m: Mat, n = 2) {
  const at = (t: number) => ({ y: lerp(to[1], from[1], t), w: 2 * lerp(r1, r0, t), d: 2 * lerp(r1, r0, t), x: lerp(to[0], from[0], t), z: lerp(to[2], from[2], t), n });
  add(g, loftGeo([at(0), at(0.004), at(0.5), at(1)], { seg: n > 2 ? 32 : 20 }), m);
}

/** IKEA SYNTORP: four pads of bouclé on a thin white steel frame, with a bowed ring to put your feet on. */
export const SYNTORP_WHITE = '#e6e3d8';
export function syntorp(g: THREE.Group, { w, d, h }: Size) {
  const cover = fabric(SYNTORP_WHITE, 'wool'), white = paint('#eeece6', 0.42), black = paint('#1d1e20', 0.7);
  const seat = 0.66, X = 0.215, F = 0.195, B = -0.17;
  // the legs come up through the corners of the seat frame
  const foot = (sx: number, front: boolean): P3 => [sx * 0.272, 0.022, front ? 0.262 : -0.255];
  const top = (sx: number, front: boolean): P3 => [sx * X, front ? 0.615 : 0.6, front ? F : B];
  const on = (sx: number, front: boolean, y: number): P3 => { const a = foot(sx, front), b = top(sx, front), t = (y - a[1]) / (b[1] - a[1]); return [lerp(a[0], b[0], t), y, lerp(a[2], b[2], t)]; };
  for (const sx of [-1, 1]) for (const front of [true, false]) {
    bar(g, [foot(sx, front), top(sx, front)], 0.0105, white, { straight: true, round: 14 });
    const [x, , z] = foot(sx, front);
    disc(g, 0.007, 0.018, black, x, 0.007, z, 14);
    disc(g, 0.0155, 0.008, black, x, 0, z, 20);
  }
  const rail = (y: number, r: number, bow: number, inset: number) => {
    const c = ([[-1, false], [1, false], [1, true], [-1, true]] as const).map(([sx, f]) => { const p = on(sx, f, y); return [p[0] - sx * inset, y, p[2] - (f ? inset : -inset)]; });
    const pts = c.flatMap((p, i) => {
      const q = c[(i + 1) % 4], nx = i % 2 ? (i === 1 ? 1 : -1) : 0, nz = i % 2 ? 0 : i === 0 ? -1 : 1;
      return [0.08, 0.3, 0.5, 0.7, 0.92].map((t) => [lerp(p[0], q[0], t) + nx * bow * 4 * t * (1 - t), y, lerp(p[2], q[2], t) + nz * bow * 4 * t * (1 - t)]);
    });
    bar(g, pts, r, white, { closed: true, seg: 88, round: 10 });
  };
  rail(0.23, 0.0085, 0.024, 0.014);
  rail(0.578, 0.008, 0, 0.004);
  // the seat, a little higher at the front corners than in the middle
  pad(g, { w: 0.45, h: 0.43, t: 0.082, n: 4.2, dome: 0.01 }, cover, (x, y, z) => [x, seat - 0.05 + z, 0.028 - y]);
  // the back: wide at the top and narrow at the bottom, bent round the sitter
  const H = 0.385, back0 = h - H;
  pad(g, { w: 0.5, h: H, t: 0.066, n: 4.4, dome: 0.008 }, cover, (x, y, z) => {
    const t = (y + H / 2) / H, sx = x * lerp(0.74, 1, smoothstep(t, -0.15, 0.5));
    return [sx, back0 + y + H / 2, -d / 2 + 0.041 + 0.07 * (1 - t) + 0.05 * (sx / 0.25) ** 2 + z];
  });
  // the arms lean outwards, wide at the top and drawn in towards the front leg
  const armTop = 0.87, A = 0.325;
  for (const s of [-1, 1]) {
    pad(g, { w: 0.35, h: A, t: 0.06, n: 3.6, dome: 0.007 }, cover, (x, y, z) => {
      const t = (y + A / 2) / A, along = x * lerp(0.6, 1, smoothstep(t, -0.1, 0.6)) + (1 - t) * 0.035;
      // x runs from the back to the front; on the left side the pad is turned over, so that its front face stays inside
      const zz = 0.055 + along, lean = lerp(0.252, w / 2 - 0.031, t ** 0.9) - 0.018 * (along / 0.17) ** 2;
      return [s * lean + z, armTop - A + t * A, s > 0 ? zz : 0.11 - zz + 2 * ((1 - t) * 0.035)];
    });
    for (const z of [0.02, 0.1]) bar(g, [[s * 0.19, 0.578, z], [s * 0.238, 0.585, z]], 0.007, white, { straight: true });
  }
  g.scale.set(w / 0.68, h / 0.98, d / 0.56);
}

/** IKEA BERGMUND: a loose cover to just over the legs, which are oak-coloured, with a steel strip on the footrest. */
export const BERGMUND_BEIGE = '#c3b8a4';
export function bergmund(g: THREE.Group, { w, d, h }: Size) {
  const cover = fabric(BERGMUND_BEIGE), stitch = paint(tint(BERGMUND_BEIGE, -0.2), 0.95), oak = wood('oak');
  const hem = 0.515, seat = 0.63, X = w / 2, F = d / 2 - 0.004;
  // seat: straight sides down to the hem, a rounded front edge, crowned
  soft(g, w - 0.004, seat - hem, 0.4, cover, 0, hem, F - 0.2, { r: 0.024, puff: [0.002, 0.022, 0.006], wrinkle: 0.002, scale: 6, seed: 3, step: 0.04 });
  // back: leans back, gets a little narrower and thinner towards the top
  const H = h - hem, T = 0.085;
  soft(g, w - 0.006, H, T, cover, 0, hem, 0, { r: 0.032, puff: [0, 0.004, 0.012], wrinkle: 0.002, scale: 5, seed: 8, step: 0.045, warp: (p) => {
    const t = (p.y + H / 2) / H;
    p.x *= 1 - 0.09 * t;
    p.z = p.z * lerp(1, 0.78, t) + lerp(-0.13, -d / 2 + 0.036, t);
  } });
  // piping round the hem
  bar(g, roundRect(w - 0.007, 0.397, 0.022, 0, F - 0.2).getSpacedPoints(48).slice(0, -1).map((p) => [p.x, hem + 0.013, p.y]), 0.0022, stitch, { closed: true, seg: 96, round: 5 });
  // legs and stretchers of solid wood
  const zb = -0.165, lx = X - 0.031, zf = F - 0.031, rearAt = (y: number) => lerp(-d / 2 + 0.021, zb, y / hem);
  for (const s of [-1, 1]) {
    leg(g, [s * lx, hem + 0.02, zf], [s * lx, 0, zf], 0.0235, 0.019, oak, 14);
    leg(g, [s * lx, hem + 0.02, zb], [s * lx, 0, rearAt(0)], 0.0225, 0.0185, oak, 14);
    const y = 0.27;
    board(g, 0.02, 0.042, zf - rearAt(y) - 0.02, oak, s * lx, y, (zf + rearAt(y)) / 2, 'z');
  }
  board(g, 2 * lx - 0.02, 0.042, 0.021, oak, 0, 0.15, zf);
  board(g, 2 * lx - 0.02, 0.042, 0.02, oak, 0, 0.2, rearAt(0.22));
  board(g, 2 * lx - 0.046, 0.003, 0.0235, steel(), 0, 0.191, zf, 'x', 0.001);
}

/** IKEA SKOGSTA: solid acacia stained black, a bent bow with four spindles over a saddled seat. */
export const SKOGSTA_BLACK = '#232221';
export function skogsta(g: THREE.Group, { w, d, h }: Size) {
  const m = paint(SKOGSTA_BLACK, 0.4), dark = metal('#5a5a5c', 0.4), top = 0.62, F = d / 2 - 0.028;
  // the seat: nearly straight in front, round at the back
  const s = new THREE.Shape(), X = w / 2, back = F - 0.37;
  s.moveTo(-X + 0.05, F - 0.004);
  s.quadraticCurveTo(0, F + 0.006, X - 0.05, F - 0.004);
  s.quadraticCurveTo(X, F - 0.01, X, F - 0.07);
  s.bezierCurveTo(X, F - 0.17, X - 0.02, back + 0.1, X - 0.055, back + 0.05);
  s.bezierCurveTo(X - 0.1, back, 0.08, back, 0, back);
  s.bezierCurveTo(-0.08, back, -X + 0.1, back, -X + 0.055, back + 0.05);
  s.bezierCurveTo(-X + 0.02, back + 0.1, -X, F - 0.17, -X, F - 0.07);
  s.quadraticCurveTo(-X, F - 0.01, -X + 0.05, F - 0.004);
  slab(g, s, 0.026, m, top - 0.026, 0.006, { curve: 14 });
  // legs through two battens under the seat, splayed all four ways
  const from = (sx: number, front: boolean): P3 => [sx * 0.135, top - 0.03, front ? F - 0.075 : back + 0.085];
  const to = (sx: number, front: boolean): P3 => [sx * (X - 0.017), 0, front ? d / 2 - 0.017 : -d / 2 + 0.017];
  const on = (sx: number, front: boolean, y: number): P3 => { const a = to(sx, front), b = from(sx, front), t = y / b[1]; return [lerp(a[0], b[0], t), y, lerp(a[2], b[2], t)]; };
  for (const front of [true, false]) {
    for (const sx of [-1, 1]) {
      leg(g, from(sx, front), to(sx, front), 0.0175, 0.0135, m);
      const [x, , z] = from(sx, front);
      board(g, 0.07, 0.022, 0.05, m, x, top - 0.047, z, 'x', 0.005);
    }
    const y = front ? 0.2 : 0.29;
    rung(on(-1, front, y), on(1, front, y));
  }
  for (const sx of [-1, 1]) rung(on(sx, true, 0.25), on(sx, false, 0.25));
  function rung(a: P3, b: P3) { bar(g, [a, b], (t) => 0.0085 + 0.0035 * Math.sin(Math.PI * t) ** 0.6, m, { straight: true, seg: 14, round: 12 }); }
  // the bow, bent from one flat piece: narrow where it enters the seat, widest a third of the way up, leaning back
  const H = h - top, a = Math.atan2(d / 2 - 0.012 + back + 0.05, H), L = H / Math.cos(a), lean = (y: number) => back + 0.05 - y * Math.tan(a);
  const half: [number, number][] = [[0.138, -0.02], [0.149, 0.03], [0.166, 0.085], [0.17, 0.135], [0.158, 0.203], [0.124, 0.2485], [0.07, 0.281]];
  const mid = new THREE.CatmullRomCurve3([...half.map(([x, y]) => [-x, y]), [0, L - 0.0125], ...[...half].reverse()].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const rim = (out: number) => [...Array(61).keys()].map((i) => {
    const t = i / 60, p = mid.getPointAt(t), q = mid.getTangentAt(t), r = out * lerp(0.0085, 0.0128, smoothstep(Math.min(t, 1 - t), 0.03, 0.14));
    return new THREE.Vector2(p.x - q.y * r, -(p.y + q.x * r));
  });
  const bow = new THREE.Mesh(slabGeo(new THREE.Shape([...rim(1), ...rim(-1).reverse()]), 0.021, 0.004, { curve: 1 }).translate(0, -0.0105, 0), m);
  bow.position.set(0, top, lean(0));
  bow.rotation.x = Math.PI / 2 - a;
  bow.castShadow = bow.receiveShadow = true;
  g.add(bow);
  for (const k of [-1.5, -0.5, 0.5, 1.5]) {
    const x1 = k * 0.068, y1 = Math.abs(k) > 1 ? 0.245 : 0.274;
    bar(g, [[k * 0.052, top - 0.006, lean(0) - 0.012 + 0.004 * Math.abs(k)], [x1, top + y1, lean(y1)]], 0.0062, m, { straight: true, round: 10 });
  }
  // the heads of the bolts that hold the front rung
  for (const sx of [-1, 1]) { const p = on(sx, true, 0.25); disc(g, 0.005, 0.0015, dark, p[0] + sx * 0.0145, p[1], p[2], 12).rotation.z = Math.PI / 2; }
}

/** Iron printed with a dark brown wood grain. */
let jolieWood: Mat | undefined;
const darkWood = () => (jolieWood ??= applyPbr(new THREE.MeshStandardMaterial({ color: '#54392c', roughness: 0.5 }), 'veneer-walnut', { exact: new THREE.Color(0.34, 0.34, 0.41) }));

/** Sklum Jolie: a thick round seat, and a bolster bent round the back that hangs between the two rear legs. */
export const JOLIE_WHEAT = '#a08f7e';
export function jolie(g: THREE.Group, { w, d, h }: Size) {
  const cover = fabric(JOLIE_WHEAT, 'wool'), stitch = fabric(tint(JOLIE_WHEAT, 0.05), 'wool'), timber = darkWood(), rubberFoot = paint('#1c1b1a', 0.9);
  // sold with its seat at 75 cm (100 high) and at 65 cm (89 high)
  const seat = h > 0.95 ? 0.75 : 0.65, ring = seat - 0.435, C = 0.006, R = 0.232;
  const s = new THREE.Group();
  s.position.z = C;
  g.add(s);
  // the seat: a drum with a seam round its upper edge and a crowned top
  const under = seat - 0.108, edge = seat - 0.022;
  add(s, turnedGeo(smoothed([[0, under], [R - 0.03, under], [R - 0.008, under + 0.008], [R + 0.002, under + 0.04], [R, edge - 0.016], [R - 0.006, edge]], 4), 64), cover);
  const top = turnedGeo(smoothed([[R - 0.006, edge], [R - 0.022, edge + 0.0115], [R * 0.7, seat - 0.002], [R * 0.35, seat + 0.003], [0, seat + 0.004]], 4), 64), at = top.getAttribute('position'), lie = top.getAttribute('uv');
  for (let i = 0; i < at.count; i++) lie.setXY(i, at.getX(i), at.getZ(i)); // one flat piece of cloth
  add(s, top, cover);
  bar(s, [...Array(48).keys()].map((i) => { const a = (i / 48) * Math.PI * 2; return [Math.cos(a) * (R - 0.0055), edge, Math.sin(a) * (R - 0.0055)]; }), 0.0026, stitch, { closed: true, seg: 96, round: 6 });
  disc(s, R - 0.05, 0.012, paint('#2a2725', 0.9), 0, under - 0.01, 0, 40);

  // four flat legs that face outwards: they lean in up to the seat, and the rear ones then bend out round the back
  const lower: [number, number][] = [[0.296, 0.004], [0.273, ring + 0.02], [0.257, under - 0.03]];
  const frontLeg: [number, number][] = [...lower, [0.253, under + 0.012], [0.2585, under + 0.045]];
  const rearLeg: [number, number][] = [...lower, [0.254, under + 0.05], [0.256, h - 0.215], [0.265, h - 0.165], [0.279, h - 0.05]];
  const flat = (pts: [number, number][]) => {
    const mid = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal'), n = 30, half = 0.0095;
    const rim = (out: number) => [...Array(n + 1).keys()].map((i) => { const p = mid.getPointAt(i / n), q = mid.getTangentAt(i / n); return new THREE.Vector2(p.x + q.y * half * out, p.y - q.x * half * out); });
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape([...rim(1), ...rim(-1).reverse()]), { depth: 0.043, bevelEnabled: true, bevelThickness: 0.0035, bevelSize: 0.0035, bevelOffset: -0.0035, bevelSegments: 3 }).translate(0, 0, -0.0215);
    // the grain runs up the leg
    const p = geo.getAttribute('position'), uv = geo.getAttribute('uv');
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + p.getZ(i), p.getY(i));
    return geo;
  };
  const front = flat(frontLeg), rear = flat(rearLeg);
  for (const [deg, geo] of [[45, front], [135, front], [225, rear], [315, rear]] as const) {
    const l = new THREE.Group();
    l.rotation.y = (-deg * Math.PI) / 180;
    s.add(l);
    add(l, geo, timber);
    board(l, 0.017, 0.004, 0.046, rubberFoot, 0.296, 0, 0);
    // the arm that carries the seat, and the screw through the ring
    board(l, 0.1, 0.014, 0.03, timber, 0.205, under - 0.014, 0);
    add(l, new THREE.CylinderGeometry(0.0042, 0.0042, 0.002, 12).rotateZ(Math.PI / 2), steel(), 0.2465, ring, 0);
  }
  bar(s, [...Array(32).keys()].map((i) => { const a = (i / 32) * Math.PI * 2; return [Math.cos(a) * 0.2555, ring, Math.sin(a) * 0.2555]; }), 0.0082, timber, { closed: true, seg: 80, round: 12 });

  // the bolster: its section swept round the sitter, closing in a round at both ends
  const T = 0.088, H = 0.168, mid = w / 2 - T / 2, L = mid * 1.42, cap = 0.072, z0 = -d / 2 + w / 2;
  const nu = 52, nv = 28, us = (u: number) => { const t = 2 * u - 1; return Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.5); };
  const geo = surfaceGeo(nu, nv, (u, v) => {
    const t = us(u), left = L * (1 - Math.abs(t)), k = left < cap ? Math.sqrt(Math.max(0, 1 - (1 - left / cap) ** 2)) : 1;
    const q = -v * Math.PI * 2, c = Math.cos(q), n = Math.sin(q), e = 2 / 2.9;
    const across = Math.sign(c) * Math.abs(c) ** e * (T / 2) * k ** 0.7, up = Math.sign(n) * Math.abs(n) ** e * (H / 2) * k;
    const a = (t * L) / mid, r = mid + across + 0.1 * up;
    return [Math.sin(a) * r, h - H / 2 + up, z0 - Math.cos(a) * r];
  }, [2 * L, 0.44]);
  add(g, geo, cover);
  g.scale.set(w / 0.51, 1, d / 0.54);
}
