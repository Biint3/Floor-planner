import * as THREE from 'three';
import { defaultBikeZ, specFor, type BikeSpec } from './bikes';
import { DEF } from './furniture';
import { PLAN } from './furn/piece';
import type { Furniture } from './model';
import { fittings,
  add, ball, bar, blackMetal, board, boxGeo, brass, chrome, disc, drum, enamel, fabric, glass, glow, leather, loft, metal, paint, plastic, rod, rubber, steel, sub, surfaceGeo, tint,
  tubeGeo, turned, wf, wood, own, setStyle, type Mat,
} from './furn/kit';
import { cassette, chain, cog, collar, pitchRadius, shapesReady, wheel as wheelOf } from './furn/bike-parts';
import { ownBike } from './furn/own-bikes';
import { knob, shelfPlant } from './furn/decor';
import { basket } from './furn/living';

// Procedural bicycles and bike-storage gear.
// Bikes are drawn in the bike frame (x along the bike, front at +x; y up; z sideways)
// and turned to the storage mount afterwards.

type V = THREE.Vector3;
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const Y = new THREE.Vector3(0, 1, 0);

const P = {
  rim: () => metal('#cfd3d7', 0.22), steel: () => chrome(), dark: () => blackMetal(), grip: () => leather('#6b4028'), saddleBrown: () => leather('#80492b'), black: () => plastic('#1b1c1e'),
  wood: () => wf('oak'), galv: () => fittings(() => metal('#b4b9bd', 0.42)), rubber: () => rubber(), red: () => enamel('#b3281f', 0.3), battery: () => plastic('#2b2d31'), rope: () => fabric('#e8e2d0', 'cotton'),
};
const p3 = (a: V): [number, number, number] => [a.x, a.y, a.z];

/** Straight tube; `r2` at the far end when it tapers. */
const tube = (g: THREE.Object3D, a: V, b: V, r: number, m: Mat, r2 = r) => { if (a.distanceToSquared(b) > 1e-8) rod(g, p3(a), p3(b), r, m, r2); };
/** Bent tube through the points, with soft bends. */
function path(g: THREE.Object3D, pts: V[], r: number, m: Mat, bend = 0.05) {
  const out: number[][] = [p3(pts[0])];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1], k = Math.min(bend, a.distanceTo(b) * 0.45, b.distanceTo(c) * 0.45);
    const p = b.clone().addScaledVector(a.clone().sub(b).normalize(), k), q = b.clone().addScaledVector(c.clone().sub(b).normalize(), k);
    for (let t = 0; t <= 6; t++) { const u = t / 6; out.push(p3(p.clone().multiplyScalar((1 - u) ** 2).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(q, u * u))); }
  }
  out.push(p3(pts[pts.length - 1]));
  add(g, tubeGeo(out, r, { straight: true, seg: pts.length === 2 ? 1 : out.length * 3, round: 12 }), m);
}
const box = (g: THREE.Object3D, w: number, h: number, d: number, m: Mat, x = 0, y = 0, z = 0) => board(g, w, h, d, m, x, y, z);
const cyl = (g: THREE.Object3D, r: number, h: number, m: Mat, x = 0, y = 0, z = 0) => disc(g, r, h, m, x, y, z);

/** A rounded box oriented along a direction (for batteries). */
function orientedBox(g: THREE.Object3D, a: V, b: V, w: number, t: number, m: Mat) {
  const dir = b.clone().sub(a);
  const k = add(g, boxGeo(t, dir.length(), w, { r: 0.02 }), m);
  k.position.copy(a).addScaledVector(dir, 0.5);
  k.quaternion.setFromUnitVectors(Y, dir.normalize());
}

/** Tyre with a tread, polished rim, brake disc or hub, and crossed wire spokes. */
function wheel(g: THREE.Object3D, R: number, tyre: number, x: number, y: number, z = 0, spokes = 28, rimDepth = 0) {
  const w = sub(g, x, y, z), tr = tyre / 2, knob = tyre > 0.05;
  add(w, new THREE.TorusGeometry(R - tr, tr, 14, 72), rubber());
  // tread: ribs on a road tyre, blocks on an off-road one
  if (knob) { const n = Math.round((R * Math.PI * 2) / 0.034); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; for (const s of [-1, 1]) { const k = add(w, new THREE.BoxGeometry(0.007, 0.016, tr * 0.55), rubber(), Math.cos(a) * (R - 0.0015), Math.sin(a) * (R - 0.0015), s * tr * 0.42 * (i % 2 ? 1 : 0.6)); k.rotation.z = a; } } }
  else for (const s of [-1, 0, 1]) add(w, new THREE.TorusGeometry(R - (s ? tr * 0.09 : 0.0005), 0.0015, 5, 72), rubber(), 0, 0, s * tr * 0.4);
  let rimR = R - tyre - 0.006;
  if (rimDepth > 0.02) {
    // deep aero rim in carbon
    const rim = add(w, new THREE.TorusGeometry(rimR - rimDepth / 2 + 0.012, rimDepth / 2 + 0.004, 16, 72), enamel('#17181a', 0.35)); rim.scale.z = 0.026 / rimDepth;
    rimR -= rimDepth - 0.012;
  } else add(w, new THREE.LatheGeometry([[rimR + 0.014, -0.011], [rimR + 0.016, -0.0125], [rimR - 0.002, -0.0115], [rimR - 0.009, -0.006], [rimR - 0.0105, 0], [rimR - 0.009, 0.006], [rimR - 0.002, 0.0115], [rimR + 0.016, 0.0125], [rimR + 0.014, 0.011]].map(([a, b]) => new THREE.Vector2(a, b)), 72), P.rim(), 0, 0, 0, Math.PI / 2);
  drum(w, 0.0165, 0.1, chrome(), 0, 0, 0, 'z', 24); for (const s of [-1, 1]) { drum(w, 0.027, 0.005, chrome(), 0, 0, s * 0.032, 'z', 28); drum(w, 0.01, 0.014, metal('#7d8287', 0.35), 0, 0, s * 0.056, 'z', 6); }
  const wire = metal('#dadde0', 0.25);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2, s = i % 2 ? 1 : -1, o = a + (Math.floor(i / 2) % 2 ? 1 : -1) * 0.95;
    const k = rod(w, [Math.cos(o) * 0.024, Math.sin(o) * 0.024, s * 0.032], [Math.cos(a) * (rimR - 0.006), Math.sin(a) * (rimR - 0.006), 0], 0.00105, wire); k.castShadow = false;
  }
  rod(w, [0, -rimR + 0.004, 0], [0, -rimR + 0.045, 0], 0.003, P.black());
}

/** Mudguard: a curved strip over the wheel, with its stays. */
function fender(g: THREE.Object3D, R: number, x: number, y: number, from: number, arc: number, m: Mat) {
  add(g, surfaceGeo(8, 40, (u, t) => {
    const b = (u * 2 - 1), a = from + arc * t, end = Math.min(1, Math.min(t, 1 - t) * 14) ** 0.5, r = R + 0.026 - b * b * 0.013;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r, -b * 0.03 * (0.55 + 0.45 * end)];
  }, [0.06, arc * R]), doubled(m));
  for (const t of [0.06, 0.94]) for (const s of [-1, 1]) { const a = from + arc * t; if (Math.sin(a) > 0.75) continue; rod(g, [x, y, s * 0.054], [x + Math.cos(a) * (R + 0.016), y + Math.sin(a) * (R + 0.016), s * 0.027], 0.0022, chrome()); }
}
const twoSided = new Map<Mat, Mat>();
function doubled(m: Mat): Mat { let k = twoSided.get(m); if (!k) { k = m.clone(); k.side = THREE.DoubleSide; twoSided.set(m, k); } return k; }

function lever(g: THREE.Object3D, x: number, y: number, z: number, s: number, dx: number, dz: number) {
  board(g, 0.022, 0.02, 0.026, P.dark(), x, y - 0.01, z, 'z', 0.005);
  path(g, [v(x + 0.012, y, z), v(x + 0.045, y - 0.012, z + s * 0.02), v(x + 0.045 + dx, y - 0.02, z + s * dz)], 0.0048, metal('#a9adb2', 0.3), 0.02);
}
function handlebar(g: THREE.Object3D, kind: BikeSpec['handle'], c: V, w: number) {
  const hb = w / 2;
  if (kind === 'flat') {
    path(g, [v(c.x - 0.03, c.y + 0.012, -hb), v(c.x, c.y, -hb * 0.25), v(c.x, c.y, hb * 0.25), v(c.x - 0.03, c.y + 0.012, hb)], 0.0125, P.dark());
    for (const s of [-1, 1]) {
      const a = v(c.x - 0.03, c.y + 0.012, s * hb), b = v(c.x - 0.0165, c.y + 0.0065, s * (hb - 0.13));
      tube(g, a, b, 0.0165, rubber()); for (const q of [0.03, 0.5, 0.97]) { const k = a.clone().lerp(b, q); drum(g, 0.0178, 0.007, P.dark(), k.x, k.y, k.z, 'z', 20); }
      lever(g, c.x - 0.012, c.y, s * (hb - 0.16), s, 0.0, 0.11);
    }
  } else if (kind === 'swept') {
    path(g, [v(c.x - 0.3, c.y + 0.02, -hb), v(c.x - 0.17, c.y + 0.03, -hb * 0.99), v(c.x - 0.02, c.y + 0.025, -hb * 0.5), v(c.x, c.y, 0), v(c.x - 0.02, c.y + 0.025, hb * 0.5), v(c.x - 0.17, c.y + 0.03, hb * 0.99), v(c.x - 0.3, c.y + 0.02, hb)], 0.0112, chrome(), 0.09);
    for (const s of [-1, 1]) { tube(g, v(c.x - 0.18, c.y + 0.03, s * hb * 0.992), v(c.x - 0.305, c.y + 0.0195, s * hb), 0.0162, P.grip()); lever(g, c.x - 0.13, c.y + 0.022, s * hb * 0.92, s, -0.09, 0.03); }
    // bell
    const b = turned(g, [[0, 0], [0.02, 0], [0.026, 0.005], [0.024, 0.016], [0.012, 0.024], [0, 0.026]], brass(), c.x - 0.06, c.y + 0.036, hb * 0.66, 28); b.rotation.z = 0.1;
  } else if (kind === 'drop') {
    const tape = fabric('#26272a', 'cotton');
    path(g, [v(c.x, c.y, -hb), v(c.x, c.y, hb)], 0.0145, tape);
    for (const s of [-1, 1]) {
      path(g, [v(c.x, c.y, s * hb * 0.97), v(c.x + 0.085, c.y - 0.015, s * hb), v(c.x + 0.085, c.y - 0.12, s * hb), v(c.x - 0.05, c.y - 0.135, s * hb)], 0.0148, tape, 0.055);
      // brake hood and lever
      const k = add(g, boxGeo(0.08, 0.034, 0.03, { r: 0.013 }), P.black(), c.x + 0.085, c.y + 0.012, s * hb); k.rotation.z = 0.5;
      path(g, [v(c.x + 0.112, c.y + 0.02, s * hb), v(c.x + 0.125, c.y - 0.04, s * hb), v(c.x + 0.1, c.y - 0.11, s * (hb + 0.004))], 0.0052, metal('#3a3c40', 0.3), 0.03);
    }
  }
}

function saddle(g: THREE.Object3D, top: V, k: number, m: Mat, wide = false) {
  const W = (wide ? 0.19 : 0.145) * k, L = 0.27 * k, H = 0.055;
  // a nose that widens to the back, dished along its length
  const width = (t: number) => (t < 0.45 ? 0.24 + 0.1 * t : 0.285 + 0.715 * THREE.MathUtils.smoothstep(t, 0.42, 0.88)) * (t > 0.93 ? 1 - ((t - 0.93) / 0.07) ** 2 * 0.3 : t < 0.06 ? 0.65 + 0.35 * (t / 0.06) ** 0.5 : 1);
  add(g, surfaceGeo(18, 30, (u, t) => {
    const a = u * 2 - 1, q = Math.sign(a) * Math.abs(a) ** 0.9, w = (width(t) * W) / 2, drop = Math.max(0, Math.abs(a) - 0.55) / 0.45;
    return [top.x + (0.5 - t) * L, top.y + H - 0.012 * Math.sin(Math.PI * t) + 0.006 * t - drop ** 2 * 0.036 - (t < 0.05 ? (1 - t / 0.05) ** 2 * 0.014 : 0) - (t > 0.95 ? ((t - 0.95) / 0.05) ** 2 * 0.014 : 0), -q * w * (1 - drop * 0.06)];
  }, [W, L]), doubled(m));
  for (const s of [-1, 1]) path(g, [v(top.x + L * 0.36, top.y + 0.026, s * 0.008), v(top.x + 0.03, top.y + 0.004, s * 0.021), v(top.x - 0.05, top.y + 0.004, s * 0.021), v(top.x - L * 0.4, top.y + 0.03, s * 0.036)], 0.0036, chrome(), 0.03);
  board(g, 0.045, 0.02, 0.05, P.dark(), top.x - 0.01, top.y - 0.008, 0, 'x', 0.006);
  if (wide) for (const s of [-1, 1]) { const c: number[][] = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2 * 4; c.push([top.x - L * 0.36 + Math.cos(a) * 0.013, top.y - 0.018 + (i / 40) * 0.042, s * 0.046 * k + Math.sin(a) * 0.013]); } bar(g, c, 0.0022, chrome(), { seg: 90, round: 6 }); }
}

function drivetrain(g: THREE.Object3D, bb: V, rear: V, k: number, guard = false, m: Mat = P.dark()) {
  const st = metal('#b9bdc1', 0.26), R = 0.092 * k, zc = 0.048, ca = 0.17 * k;
  // toothed chain ring on a spider, gears and a chain of links
  const T = Math.round((R * Math.PI * 2) / 0.0127), gears = guard ? [18] : [36, 32, 28, 24, 21, 18, 16, 14, 12], on = guard ? 0 : 5;
  add(g, cog(T, 0.003, R * 0.76), st, bb.x, bb.y, zc);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - 0.5; rod(g, [bb.x, bb.y, zc], [bb.x + Math.cos(a) * R * 0.8, bb.y + Math.sin(a) * R * 0.8, zc], 0.006, st); }
  let z1 = zc;
  if (guard) add(g, cog(18, 0.003, 0.012), st, rear.x, rear.y, zc); else z1 = cassette(g, rear.x, rear.y, gears, metal('#aaa9a5', 0.34))(on);
  drum(g, 0.021, 0.09, P.dark(), bb.x, bb.y, 0, 'z', 28);
  chain(g, [{ x: bb.x, y: bb.y, r: pitchRadius(T), z: zc, dir: 1 }, { x: rear.x, y: rear.y, r: pitchRadius(gears[on]), z: z1, dir: 1 }], metal('#9a9791', 0.36), metal('#7d7a73', 0.4), metal('#5e5b55', 0.42));
  if (guard) add(g, chainCase(rear.x - 0.045, bb.x + R + 0.03, bb.y, R + 0.02), m, 0, 0, zc + 0.012);
  // cranks and pedals
  for (const s of [-1, 1]) {
    const z = s * 0.082, ex = bb.x + s * ca * 0.8, ey = bb.y - s * ca * 0.6;
    rod(g, [bb.x, bb.y, s * 0.06], [bb.x, bb.y, z + s * 0.006], 0.011, st); rod(g, [bb.x, bb.y, z], [ex, ey, z + s * 0.004], 0.0098, st, 0.0075); drum(g, 0.0155, 0.014, st, bb.x, bb.y, z, 'z', 24);
    rod(g, [ex, ey, z], [ex, ey, z + s * 0.1], 0.005, chrome());
    for (const o of [-1, 1]) board(g, 0.022, 0.018, 0.085, P.black(), ex + o * 0.032, ey - 0.009, z + s * 0.058, 'z', 0.004); for (const o of [0.018, 0.098]) board(g, 0.084, 0.013, 0.007, metal('#8d9297', 0.35), ex, ey - 0.0065, z + s * o, 'x', 0.002);
    for (const o of [-1, 1]) board(g, 0.002, 0.009, 0.04, paint('#e8912a', 0.3), ex + o * 0.0435, ey - 0.0045, z + s * 0.058);
  }
}
/** Outline of a full chain guard. */
function chainCase(x0: number, x1: number, y: number, R: number) {
  const s = new THREE.Shape(), r = 0.045, cx = x1 - R, cr = x0 + r;
  s.absarc(cx, y, R, -Math.PI / 2, Math.PI / 2, false); s.lineTo(cr, y + r + 0.02); s.absarc(cr, y + 0.01, r, Math.PI / 2, (3 * Math.PI) / 2, false); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 24 });
}

/** Headlamp facing forwards. */
function lampAt(g: THREE.Object3D, x: number, y: number) {
  drum(g, 0.03, 0.05, chrome(), x, y, 0, 'x', 32); drum(g, 0.026, 0.004, glow('#fff3cf', 0.7), x + 0.026, y, 0, 'x', 28);
}
/** Water bottle in its cage along the down tube. */
function bottle(g: THREE.Object3D, a: V, b: V) {
  const d = b.clone().sub(a), n = v(-d.y, d.x).normalize().multiplyScalar(0.062), m = sub(g); d.normalize();
  const k = turned(m, [[0, 0], [0.034, 0], [0.036, 0.006], [0.036, 0.11], [0.03, 0.12], [0.036, 0.13], [0.034, 0.16], [0.018, 0.176], [0.014, 0.195], [0, 0.196]], plastic('#e9edef'), 0, 0, 0, 32); void k;
  turned(m, [[0.0362, 0.03], [0.0368, 0.032], [0.0368, 0.09], [0.0362, 0.092]], paint('#d9632e', 0.5), 0, 0, 0, 32); turned(m, [[0.0345, 0.158], [0.019, 0.178], [0.015, 0.198], [0, 0.199]], P.black(), 0, 0, 0, 28);
  for (const y of [0.035, 0.095]) add(m, new THREE.TorusGeometry(0.039, 0.0024, 8, 32), P.dark(), 0, y, 0, Math.PI / 2);
  m.position.copy(a).add(n); m.quaternion.setFromUnitVectors(Y, d);
}

const dirAt = (deg: number) => v(-Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180));

/** Two-wheeled bike in the bike frame, wheels on y = 0. */
function twoWheeler(b: BikeSpec, colour: string): THREE.Group {
  const g = new THREE.Group(), color = enamel(colour, 0.32);
  const k = b.R / 0.34;
  const Rf = b.Rf ?? b.R;
  const rear = v(-b.wb / 2, b.R);
  const front = v(b.wb / 2, Rf);
  const fr = 0.018 * Math.max(0.8, k);
  const long = b.style === 'longjohn';
  const bb = v(rear.x + (long ? 0.44 : b.wb * 0.4), b.R - 0.07 * k);
  const seatDir = dirAt(73);
  const seatLen = b.seat ?? (b.style === 'sport' ? 0.46 : 0.55) * k;
  const seatTop = bb.clone().addScaledVector(seatDir, seatLen);
  const headDir = dirAt(71);
  // Head tube: on a Long John it sits behind the cargo box, steering the front wheel by a rod.
  const headBottom = long ? v(bb.x + 0.42, 0.74) : front.clone().addScaledVector(headDir, 0.42 * k);
  const headTop = headBottom.clone().addScaledVector(headDir, 0.15 * k);

  const sporty = b.style === 'sport', spin = (R: number, p: V, back: boolean) => wheelOf(g, R, {
    id: sporty ? 'trail' : 'town', rim: b.rimDepth || (sporty ? 0.024 : 0.019), rubber: b.tyre * 0.78, width: b.tyre, knobs: sporty, bare: sporty ? undefined : '#c3c6ca',
    spokes: R < 0.3 ? 20 : 32, spoke: sporty ? '#3a3b3e' : '#c9ccd0', nipple: '#c9c6bd', rotor: sporty || b.extras.battery ? 'steel' : undefined,
  }, p.x, p.y, back);
  spin(b.R, rear, true); spin(Rf, front, false);

  tube(g, headBottom, headTop, fr * 1.4, color);
  if (b.style === 'step') {
    const mid = bb.clone().addScaledVector(seatDir, seatLen * 0.18);
    path(g, [bb, v(bb.x + 0.2 * k, bb.y + 0.05 * k), headBottom], fr * 1.25, color);
    path(g, [bb.clone().addScaledVector(seatDir, seatLen * 0.45), v(mid.x + 0.25 * k, mid.y + 0.12 * k), headBottom.clone().addScaledVector(headDir, 0.1 * k)], fr, color);
  } else {
    tube(g, bb, headBottom, fr * 1.3, color);
    tube(g, seatTop.clone().addScaledVector(seatDir, -0.03), headTop.clone().addScaledVector(headDir, -0.02), fr, color);
  }
  tube(g, bb, seatTop, fr, color);
  for (const s of [-1, 1]) {
    tube(g, v(bb.x, bb.y, 0.01 * s), v(rear.x, rear.y, 0.055 * s), fr * 0.7, color);
    tube(g, v(seatTop.x - seatDir.x * 0.04, seatTop.y - 0.04, 0.01 * s), v(rear.x, rear.y, 0.055 * s), fr * 0.65, color);
  }
  if (long) {
    // low cargo frame + box between head tube and front wheel
    const bx0 = headBottom.x + 0.08, bx1 = front.x - Rf - 0.06;
    path(g, [bb, v(headBottom.x, 0.3), v(bx1 + 0.05, 0.3), v(front.x - 0.08, Rf + 0.28)], fr * 1.3, color);
    tube(g, headBottom, v(headBottom.x, 0.3), fr * 1.2, color);
    const fh = v(front.x - 0.08, Rf + 0.32);
    tube(g, fh, v(front.x - 0.03, Rf + 0.14), fr * 1.4, color);
    for (const s of [-1, 1]) tube(g, v(front.x - 0.03, Rf + 0.14, 0.04 * s), v(front.x, front.y, 0.05 * s), fr * 0.9, color);
    tube(g, v(headBottom.x, 0.36, 0.08), v(fh.x, 0.36, 0.08), 0.006, P.steel());
    const bw = 0.5, bh = 0.34, bl = bx1 - bx0;
    const cx = (bx0 + bx1) / 2;
    box(g, bl, 0.02, bw, P.wood(), cx, 0.32, 0);
    box(g, bl, bh, 0.015, P.wood(), cx, 0.33, bw / 2);
    box(g, bl, bh, 0.015, P.wood(), cx, 0.33, -bw / 2);
    box(g, 0.015, bh, bw, P.wood(), bx0, 0.33, 0);
    box(g, 0.015, bh * 0.85, bw, P.wood(), bx1, 0.33, 0);
    for (const s of [-1, 1]) board(g, bl + 0.02, 0.014, 0.03, P.dark(), cx, 0.33 + bh, (s * bw) / 2, 'x', 0.005);
    add(g, boxGeo(0.2, 0.06, bw - 0.05, { r: 0.026, puff: [0, 0.01, 0] }), fabric('#3a3d42'), bx0 + 0.13, 0.53, 0);
  } else {
    // fork
    const crown = headBottom.clone();
    for (const s of [-1, 1]) {
      const top = v(crown.x, crown.y, 0.045 * s);
      const end = v(front.x, front.y, 0.05 * s);
      if (b.extras.suspension) {
        const midp = top.clone().lerp(end, 0.55);
        tube(g, top, midp, 0.0145, metal('#c9a86a', 0.2));
        tube(g, midp, end, 0.0165, P.dark());
      } else tube(g, top, end, fr * 0.75, color);
    }
  }
  // seat post, saddle
  const post = seatTop.clone().addScaledVector(seatDir, (b.style === 'sport' ? 0.27 : b.style === 'step' ? 0.16 : 0.13) * k);
  tube(g, seatTop, post, 0.013, P.steel());
  saddle(g, post, Math.max(0.75, k), b.handle === 'swept' ? P.saddleBrown() : P.black(), b.handle === 'swept');
  // stem + bars
  const stemTop = headTop.clone().addScaledVector(headDir, 0.05).add(v(b.handle === 'swept' ? -0.04 : 0.06, b.handle === 'swept' ? 0.09 : 0.02));
  tube(g, headTop, stemTop, 0.014, P.steel());
  handlebar(g, b.handle, stemTop, b.bar);
  // clamp and head badge, headset rings
  drum(g, 0.02, 0.046, P.dark(), stemTop.x, stemTop.y, 0, 'z', 24);
  for (const [a, e] of [[headBottom, -0.002], [headTop, 0.002]] as const) collar(g, p3(a.clone().addScaledVector(headDir, e - 0.005)), p3(a.clone().addScaledVector(headDir, e + 0.005)), fr * 1.62, chrome());
  const guard = b.style === 'step' && !!b.extras.fenders;
  drivetrain(g, bb, rear, k, guard, color);
  if (b.style !== 'step' && !b.extras.rack) bottle(g, bb.clone().lerp(headBottom, 0.36), bb.clone().lerp(headBottom, 0.62));

  const fc = b.extras.fenders ? (colour === '#1d1e20' ? P.dark() : color) : color;
  if (b.extras.fenders) {
    fender(g, b.R, rear.x, rear.y, Math.PI * 0.18, Math.PI * 0.95, fc);
    fender(g, Rf, front.x, front.y, -Math.PI * 0.08, Math.PI * 0.8, fc);
  }
  if (b.extras.rack) {
    const ry = 2 * b.R + 0.07;
    const rx = rear.x - 0.02, rl = 0.21 * k;
    bar(g, [[rx + rl, ry, 0.05], [rx - rl, ry, 0.07], [rx - rl, ry, -0.07], [rx + rl, ry, -0.05]], 0.0058, P.dark(), { closed: true, straight: true, seg: 60, round: 8 });
    for (const z of [-0.025, 0.025]) tube(g, v(rx - rl, ry, z), v(rx + rl, ry, z), 0.004, P.dark()); for (const o of [-0.5, 0, 0.5]) tube(g, v(rx + o * rl, ry, -0.066), v(rx + o * rl, ry, 0.066), 0.004, P.dark());
    for (const s of [-1, 1]) {
      tube(g, v(rear.x - 0.2 * k, ry, 0.07 * s), v(rear.x, rear.y, 0.06 * s), 0.007, P.dark());
      tube(g, v(rear.x + 0.18 * k, ry, 0.07 * s), v(seatTop.x, seatTop.y - 0.05, 0.03 * s), 0.007, P.dark());
    }
    box(g, 0.03, 0.03, 0.05, P.red(), rear.x - 0.23 * k, ry - 0.04, 0);
  }
  if (b.extras.basket) {
    const bx = headTop.x + 0.22, by = headTop.y - 0.16, bl = 0.3;
    basket(g, bx, by, 0, bl, 0.24, 0.36);
    for (const s of [-1, 1]) path(g, [v(bx - 0.14, by + 0.19, 0.12 * s), v(bx - 0.13, by + 0.2, 0.13 * s), v(bx + 0.02, by + 0.04, 0.183 * s)], 0.005, leather('#80492b'));
    for (const s of [-1, 1]) tube(g, v(bx, by, 0.08 * s), v(front.x, front.y, 0.06 * s), 0.006, P.dark());
    lampAt(g, bx + bl / 2 + 0.03, by + 0.02);
  }
  if (b.extras.battery) {
    const down0 = bb.clone().lerp(headBottom, 0.18), down1 = bb.clone().lerp(headBottom, 0.78);
    const off = v(0.03, 0.04);
    orientedBox(g, down0.clone().add(off), down1.clone().add(off), 0.08, 0.07, P.battery());
    drum(g, 0.074, 0.115, P.battery(), bb.x, bb.y, 0, 'z', 40);
    box(g, 0.05, 0.02, 0.07, P.black(), stemTop.x - 0.04, stemTop.y + 0.01, 0.1);
  }
  if (b.extras.fenders && !b.extras.basket) lampAt(g, headTop.x + 0.07, headTop.y - 0.05);
  if (b.extras.kickstand) tube(g, v(bb.x - 0.08, bb.y, -0.05), v(bb.x - 0.2, 0.01, -0.16), 0.01, P.steel());
  return g;
}

function cargoTrike(b: BikeSpec, colour: string): THREE.Group {
  const g = new THREE.Group(), color = enamel(colour, 0.32);
  const Rf = b.Rf ?? 0.25;
  const rear = v(-b.len / 2 + b.R, b.R);
  const fx = b.len / 2 - 0.48;
  const track = 0.72;
  wheel(g, b.R, b.tyre, rear.x, rear.y);
  for (const s of [-1, 1]) wheel(g, Rf, b.tyre, fx, Rf, (s * track) / 2, 20);
  tube(g, v(fx, Rf, -track / 2), v(fx, Rf, track / 2), 0.02, P.dark());
  // box
  const bx0 = fx - 0.46, bx1 = fx + 0.46, bw = 0.84, by = Rf + 0.04, bh = 0.5;
  const boxCol = P.wood();
  box(g, bx1 - bx0, 0.025, bw, boxCol, fx, by, 0);
  for (const s of [-1, 1]) box(g, bx1 - bx0, bh, 0.02, boxCol, fx, by, (s * bw) / 2);
  box(g, 0.02, bh, bw, boxCol, bx1, by, 0);
  box(g, 0.02, bh * 0.9, bw, boxCol, bx0, by, 0);
  for (const s of [-1, 1]) board(g, bx1 - bx0 + 0.03, 0.022, 0.036, color, fx, by + bh - 0.004, (s * bw) / 2, 'x', 0.008);
  board(g, 0.036, 0.022, bw + 0.036, color, bx1, by + bh - 0.004, 0, 'z', 0.008);
  add(g, boxGeo(0.26, 0.06, bw - 0.05, { r: 0.026, puff: [0, 0.012, 0] }), fabric('#3a3d42'), bx0 + 0.17, by + 0.26, 0);
  lampAt(g, bx1 + 0.05, by + 0.3);
  // frame
  const bb = v(rear.x + 0.48, b.R - 0.06);
  const seatDir = dirAt(73);
  const seatTop = bb.clone().addScaledVector(seatDir, 0.55);
  const fr = 0.022;
  path(g, [bb, v(bx0 - 0.05, by + 0.05), v(bx0 - 0.05, by + 0.05, 0)], fr * 1.3, color);
  tube(g, seatTop, v(bx0 - 0.08, by + bh - 0.05), fr, color);
  tube(g, bb, seatTop, fr, color);
  for (const s of [-1, 1]) {
    tube(g, v(bb.x, bb.y, 0.01 * s), v(rear.x, rear.y, 0.055 * s), fr * 0.7, color);
    tube(g, v(seatTop.x, seatTop.y - 0.04, 0.01 * s), v(rear.x, rear.y, 0.055 * s), fr * 0.65, color);
  }
  const post = seatTop.clone().addScaledVector(seatDir, 0.16);
  tube(g, seatTop, post, 0.013, P.steel());
  saddle(g, post, 1, P.saddleBrown(), true);
  // steering bar across the back of the box
  const hy = 1.0, hx = bx0 - 0.08;
  for (const s of [-1, 1]) tube(g, v(bx0 - 0.02, by + bh, 0.36 * s), v(hx, hy, 0.36 * s), 0.014, P.steel());
  tube(g, v(hx, hy, -0.36), v(hx, hy, 0.36), 0.014, P.steel());
  for (const s of [-1, 1]) tube(g, v(hx, hy, 0.36 * s), v(hx - 0.14, hy, 0.36 * s), 0.018, P.grip());
  drivetrain(g, bb, rear, 1, true, color);
  fender(g, b.R, rear.x, rear.y, Math.PI * 0.18, Math.PI * 0.95, color);
  return g;
}

function trailer(b: BikeSpec, colour: string): THREE.Group {
  const g = new THREE.Group(), color = fabric(colour, 'cotton');
  const R = b.R;
  const bx0 = -b.len / 2 + 0.02, bx1 = bx0 + 0.86, bw = b.bar - 0.2;
  for (const s of [-1, 1]) wheel(g, R, b.tyre, bx0 + 0.36, R, s * (b.bar / 2 - 0.04), 18);
  // fabric tub on a frame, a hood with a clear window
  const cx = (bx0 + bx1) / 2, L = bx1 - bx0;
  loft(g, [{ y: 0.16, w: L - 0.14, d: bw - 0.08 }, { y: 0.18, w: L - 0.04, d: bw - 0.02 }, { y: 0.4, w: L, d: bw }, { y: 0.66, w: L - 0.02, d: bw }], color, cx, 0, 0, { n: 7, seg: 60 });
  loft(g, [{ y: 0.65, w: L - 0.02, d: bw }, { y: 0.8, w: L - 0.1, d: bw - 0.02, x: -0.03 }, { y: 0.93, w: L - 0.3, d: bw - 0.06, x: -0.09 }, { y: 0.965, w: L - 0.42, d: bw - 0.12, x: -0.11 }], fabric('#33373d', 'cotton'), cx, 0, 0, { n: 6, seg: 60 });
  for (const s of [-1, 1]) board(g, L * 0.42, 0.17, 0.008, glass('#a9c0cc', 0.6), cx - 0.04, 0.71, s * (bw / 2 - 0.004), 'x', 0.003);
  const win = board(g, 0.01, 0.27, bw - 0.14, glass('#a9c0cc', 0.6), bx1 - 0.085, 0.68, 0, 'z', 0.004); win.rotation.z = 0.42;
  for (const s of [-1, 1]) path(g, [v(bx0 + 0.02, 0.2, (s * bw) / 2), v(bx0 + 0.04, 0.97, s * (bw / 2 - 0.03)), v(bx1 - 0.3, 0.97, s * (bw / 2 - 0.03)), v(bx1, 0.4, (s * bw) / 2)], 0.011, P.dark());
  board(g, 0.006, 0.05, bw - 0.04, paint('#e8e9ea', 0.3), bx0 + 0.004, 0.5, 0, 'z', 0.002);
  tube(g, v(bx0 + 0.04, 0.95, -bw / 2 + 0.04), v(bx0 + 0.02, 1.5, -bw / 2 + 0.04), 0.004, plastic('#f0f0ee')); board(g, 0.16, 0.1, 0.003, fabric('#e2762b', 'cotton'), bx0 - 0.055, 1.38, -bw / 2 + 0.04);
  // drawbar to the bike hitch
  path(g, [v(bx1, 0.3, -bw / 2 + 0.05), v(b.len / 2 - 0.1, 0.38, -0.08), v(b.len / 2, 0.38, -0.04)], 0.016, P.dark());
  return g;
}

export function buildBikeModel(b: BikeSpec, color: string): THREE.Group {
  if (b.style === 'cargo-trike') return cargoTrike(b, color);
  if (b.style === 'trailer') return trailer(b, color);
  if (b.look && shapesReady()) return ownBike(b, b.look, color, !!b.branded);
  return twoWheeler(b, color);
}

// -------------------------------------------------------------- storage mounts

function wallPlate(g: THREE.Object3D, x: number, y: number, z: number, w = 0.08, h = 0.12) {
  box(g, w, h, 0.015, P.galv(), x, y - h / 2, z + 0.0075);
}

/** J-hook sticking out of the wall at height y (hook tip up). */
function jHook(g: THREE.Object3D, x: number, y: number, z: number, reach = 0.2) {
  wallPlate(g, x, y + 0.06, z);
  tube(g, v(x, y, z), v(x, y, z + reach), 0.009, P.rubber());
  tube(g, v(x, y, z + reach), v(x, y + 0.07, z + reach + 0.02), 0.009, P.rubber());
}

/**
 * A bike placed in its mount, in the furniture's local frame
 * (x = width, z = depth with the wall at -d/2, y up from the floor).
 * `inner` is the bike in its own frame; it is scaled to fit the footprint.
 */
export function mountBike(f: Furniture, inner: THREE.Object3D, floorHeight: number): THREE.Group {
  const g = new THREE.Group();
  const mount = f.mount ?? 'floor';
  const holder = new THREE.Group();
  holder.add(inner);
  if (mount === 'rack') holder.rotation.y = Math.PI / 2;
  else if (mount === 'ceiling') holder.rotation.x = Math.PI;
  else if (mount === 'wall-vertical') holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(0, 1, 0), v(0, 0, 1), v(1, 0, 0)));
  g.add(holder);
  holder.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(holder);
  const size = bb.getSize(new THREE.Vector3());
  // Keep the bike's true size; shrink it only when the footprint was made clearly smaller.
  const s = Math.min(f.w / Math.max(size.x, 1e-3), f.d / Math.max(size.z, 1e-3));
  const scale = s < 0.85 ? s : 1;
  holder.scale.setScalar(scale);
  holder.updateMatrixWorld(true);
  bb.setFromObject(holder);
  const cxz = bb.getCenter(new THREE.Vector3());
  const z0 = f.z ?? defaultBikeZ(mount);
  let dy = z0 - bb.min.y;
  let dz = -cxz.z;
  if (mount === 'ceiling') dy = floorHeight - 0.22 - bb.max.y;
  if (mount === 'wall-vertical' || mount === 'wall-horizontal' || mount === 'rack') dz = -f.d / 2 - bb.min.z + (mount === 'wall-horizontal' ? 0.1 : 0.02);
  holder.position.set(-cxz.x, dy, dz);
  holder.updateMatrixWorld(true);
  bb.setFromObject(holder);
  const wallZ = -f.d / 2;

  if (mount === 'wall-vertical') {
    // hook through the front wheel rim, just below the top of the wheel
    jHook(g, 0, bb.max.y - 0.1, wallZ, 0.16);
    // wheel bumper on the wall for the rear wheel
    box(g, 0.14, 0.18, 0.02, P.rubber(), 0, bb.min.y + 0.05, wallZ + 0.01);
  } else if (mount === 'wall-horizontal') {
    const armY = bb.min.y + (bb.max.y - bb.min.y) * 0.62;
    for (const sx of [-0.22, 0.22]) {
      wallPlate(g, sx, armY + 0.08, wallZ, 0.06, 0.16);
      tube(g, v(sx, armY, wallZ), v(sx, armY, bb.max.z + 0.02), 0.012, P.dark());
      tube(g, v(sx, armY, bb.max.z + 0.02), v(sx, armY + 0.06, bb.max.z + 0.04), 0.012, P.rubber());
    }
  } else if (mount === 'rack') {
    // single wheel stand at the wall
    box(g, 0.16, 0.01, 0.5, P.galv(), 0, 0, wallZ + 0.27);
    for (const sx of [-0.035, 0.035]) path(g, [v(sx, 0.01, wallZ + 0.05), v(sx, 0.34, wallZ + 0.12), v(sx, 0.32, wallZ + 0.4), v(sx, 0.01, wallZ + 0.5)], 0.008, P.galv());
  } else if (mount === 'ceiling') {
    // two pulleys on the ceiling, ropes down to hooks on the wheels
    for (const sx of [bb.min.x + (bb.max.x - bb.min.x) * 0.2, bb.min.x + (bb.max.x - bb.min.x) * 0.8]) {
      drum(g, 0.05, 0.03, P.galv(), sx, floorHeight - 0.12, 0, 'z', 28);
      box(g, 0.08, 0.06, 0.06, P.galv(), sx, floorHeight - 0.06, 0);
      tube(g, v(sx, floorHeight - 0.12, 0), v(sx, bb.max.y - 0.12, 0), 0.004, P.rope());
    }
    box(g, Math.max(0.3, bb.max.x - bb.min.x - 0.2), 0.03, 0.05, P.galv(), 0, floorHeight - 0.03, 0);
  }
  return g;
}

export function buildBike(f: Furniture, floorHeight: number, custom?: THREE.Object3D | null): THREE.Group {
  const b = specFor(f.kind, f.bikeId);
  const inner = custom ?? buildBikeModel(b, f.color ?? b.color);
  return mountBike(f, inner, floorHeight);
}

/** Road helmet with vents, front towards +z. */
function helmet(g: THREE.Object3D, x: number, y: number, z: number, c: string) {
  const k = sub(g, x, y, z), n = 7;
  add(k, new THREE.SphereGeometry(0.098, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), paint('#17181a', 0.8)).scale.set(0.95, 1, 1.24);
  // ribs over a dark core
  for (let i = 0; i < n; i++) { const a = (i / (n - 1)) * 2 - 1, r = Math.sqrt(1 - (a * 0.86) ** 2); add(k, tubeGeo([...Array(13).keys()].map((q) => { const t = (q / 12) * Math.PI; return [a * 0.1, 0.012 + Math.sin(t) ** 0.8 * 0.104 * r, -Math.cos(t) * 0.137 * r]; }), 0.0125, { seg: 26, round: 10 }), enamel(c, 0.35)); }
  bar(k, [...Array(28).keys()].map((i) => { const a = (i / 28) * Math.PI * 2; return [Math.cos(a) * 0.104, 0.014, Math.sin(a) * 0.137]; }), 0.0145, enamel(c, 0.35), { closed: true, seg: 56, round: 10 });
  for (const s of [-1, 1]) path(k, [v(s * 0.09, 0.01, 0.03), v(s * 0.05, -0.09, 0.02), v(0, -0.11, 0.02)], 0.003, P.black(), 0.03);
}

// ------------------------------------------------------------- storage & gear

export function buildBikeGear(f: Furniture, H: number): THREE.Group | null {
  setStyle(f.finish, f.accent, f.color, f.mat && f.color ? { mat: f.mat, color: f.color } : undefined, true);
  try { return gear(f, H); } finally { setStyle(); }
}
function gear(f: Furniture, H: number): THREE.Group | null {
  const g = new THREE.Group();
  const { w, d } = f;
  const def = DEF[f.kind];
  const z0 = f.z ?? def?.z ?? 0;
  const wallZ = -d / 2;
  switch (f.kind) {
    case 'bike-rack-floor': {
      const n = Math.max(1, Math.round(w / 0.4));
      for (const sz of [-d / 2 + 0.03, d / 2 - 0.03]) tube(g, v(-w / 2, 0.02, sz), v(w / 2, 0.02, sz), 0.015, P.galv());
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (w / n) * (i + 0.5);
        const high = i % 2 === 0 ? 0.36 : 0.28;
        for (const sx of [-0.035, 0.035]) path(g, [v(x + sx, 0.02, -d / 2 + 0.03), v(x + sx, high, -d / 2 + 0.1), v(x + sx, high - 0.02, d / 2 - 0.12), v(x + sx, 0.02, d / 2 - 0.03)], 0.008, P.galv());
      }
      return g;
    }
    case 'bike-stand':
      box(g, w, 0.01, d, P.galv(), 0, 0, 0);
      for (const sx of [-0.035, 0.035]) path(g, [v(sx, 0.01, -d / 2 + 0.04), v(sx, 0.36, -d / 2 + 0.12), v(sx, 0.34, d / 2 - 0.12), v(sx, 0.01, d / 2 - 0.04)], 0.008, P.galv());
      return g;
    case 'bike-hook-wall':
      jHook(g, 0, z0, wallZ, d - 0.02);
      return g;
    case 'bike-rail-wall': {
      box(g, w, 0.06, 0.03, P.galv(), 0, z0 + 0.1, wallZ + 0.015);
      const n = Math.max(1, Math.round(w / 0.4));
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (w / n) * (i + 0.5);
        jHook(g, x, z0 + (i % 2 ? -0.25 : 0) + 0.1, wallZ + 0.03, d - 0.05);
      }
      return g;
    }
    case 'bike-bracket-wall':
      for (const sx of [-w / 2 + 0.05, w / 2 - 0.05]) {
        wallPlate(g, sx, z0 + 0.12, wallZ, 0.06, 0.16);
        tube(g, v(sx, z0, wallZ), v(sx, z0, d / 2 - 0.03), 0.012, P.dark());
        tube(g, v(sx, z0, d / 2 - 0.03), v(sx, z0 + 0.06, d / 2), 0.012, P.rubber());
      }
      return g;
    case 'bike-hoist': {
      box(g, w, 0.03, 0.05, P.galv(), 0, H - 0.03, 0);
      for (const sx of [-w / 2 + 0.2, w / 2 - 0.2]) {
        box(g, 0.08, 0.06, 0.06, P.galv(), sx, H - 0.09, 0);
        drum(g, 0.05, 0.03, P.galv(), sx, H - 0.15, 0, 'z', 28);
        tube(g, v(sx, H - 0.15, 0), v(sx, H - 0.6, 0), 0.004, P.rope());
        tube(g, v(sx, H - 0.6, 0), v(sx + 0.04, H - 0.66, 0), 0.008, P.rubber());
      }
      // cleat on the nearest wall is out of scope; a rope tail hangs down
      tube(g, v(w / 2 - 0.2, H - 0.15, 0.03), v(w / 2 - 0.15, 1.3, 0.03), 0.004, P.rope());
      return g;
    }
    case 'repair-stand': {
      for (const a of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) { const e = v(Math.sin(a) * w * 0.45, 0.012, Math.cos(a) * d * 0.45); tube(g, v(0, 0.45, 0), e, 0.0125, P.dark()); ball(g, 0.017, P.rubber(), e.x, 0.014, e.z); tube(g, v(0, 0.22, 0), e.clone().multiplyScalar(0.55).setY(0.21), 0.007, P.steel()); }
      tube(g, v(0, 0.2, 0), v(0, 0.95, 0), 0.02, enamel(own('#2563a8'))); tube(g, v(0, 0.95, 0), v(0, 1.35, 0), 0.016, P.steel()); for (const y of [0.45, 0.95]) cyl(g, 0.03, 0.05, P.black(), 0, y - 0.025, 0);
      tube(g, v(0, 1.35, 0), v(0, 1.38, 0.2), 0.0165, P.steel()); drum(g, 0.03, 0.05, P.black(), 0, 1.35, 0, 'z');
      for (const s of [-1, 1]) board(g, 0.05, 0.022, 0.09, P.rubber(), 0, 1.37 + s * 0.026, 0.23, 'z', 0.007); board(g, 0.06, 0.09, 0.03, P.black(), 0, 1.335, 0.18, 'x', 0.008); tube(g, v(0.03, 1.38, 0.19), v(0.12, 1.42, 0.19), 0.006, P.red());
      board(g, 0.3, 0.012, 0.17, P.black(), 0, 0.78, 0.05, 'x', 0.005); for (const s of [-1, 1]) board(g, 0.3, 0.025, 0.006, P.black(), 0, 0.78, 0.05 + s * 0.083, 'x', 0.002);
      tube(g, v(-0.1, 0.8, 0.03), v(0.05, 0.8, 0.08), 0.005, P.steel()); tube(g, v(0.07, 0.8, 0.02), v(0.11, 0.8, 0.09), 0.009, P.red());
      return g;
    }
    case 'pegboard': {
      const ph = def?.h ?? 0.8, z = wallZ + 0.04, sx = w / 1.2, sy = ph / 0.8, st = steel('#cfd2d5');
      board(g, w, ph, 0.016, wf('light'), 0, z0, wallZ + 0.03, 'x', 0.003);
      const hole = paint('#4a3a28', 0.9), nx = Math.floor(w / 0.06), ny = Math.floor(ph / 0.06);
      for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) { const h = add(g, new THREE.CircleGeometry(0.0055, 10), hole, -w / 2 + (w / nx) * (i + 0.5), z0 + (ph / ny) * (k + 0.5), wallZ + 0.0385); h.castShadow = false; }
      const hang = (x: number, y: number) => { const q = sub(g, x * sx, z0 + y * sy, z + 0.018); tube(q, v(0, 0, -0.018), v(0, 0, 0.012), 0.0028, P.steel()); return q; };
      // spanners by size, screwdrivers, pliers, hammer
      for (let i = 0; i < 5; i++) { const L = 0.21 - i * 0.022, q = hang(-0.5 + i * 0.07, 0.7); board(q, 0.013, L - 0.03, 0.005, st, 0, -L + 0.01, 0, 'y', 0.002); add(q, new THREE.TorusGeometry(0.011, 0.005, 10, 24), st, 0, 0, 0); add(q, new THREE.TorusGeometry(0.012, 0.005, 10, 24, 4.4), st, 0, -L, 0).rotation.z = -0.65; }
      for (let i = 0; i < 4; i++) { const q = hang(-0.08 + i * 0.065, 0.7); turned(q, [[0, 0], [0.011, 0.002], [0.013, 0.03], [0.01, 0.06], [0.013, 0.085], [0, 0.092]], plastic(['#c8372d', '#c8372d', '#e0a92a', '#2f2f33'][i]), 0, -0.09, 0, 20); tube(q, v(0, -0.09, 0), v(0, -0.19 - i * 0.012, 0), 0.003, P.steel()); }
      { const q = hang(0.28, 0.68); for (const s of [-1, 1]) { path(q, [v(s * 0.026, -0.17, 0), v(s * 0.022, -0.09, 0), v(0, -0.045, 0)], 0.0075, plastic('#2f6fb0'), 0.03); path(q, [v(0, -0.045, 0), v(s * 0.009, -0.02, 0), v(s * 0.003, 0.02, 0)], 0.006, st, 0.01); } drum(q, 0.009, 0.014, st, 0, -0.045, 0); }
      { const q = hang(0.44, 0.7); tube(q, v(0, 0, 0), v(0, -0.27, 0), 0.0105, wood('oak'), 0.014); drum(q, 0.014, 0.1, metal('#4a4d51', 0.4), 0.005, 0.004, 0, 'x', 24); }
      // an inner tube, a tyre and a parts tray
      { const q = hang(-0.36, 0.3); for (let i = 0; i < 3; i++) { const t = add(q, new THREE.TorusGeometry(0.085, 0.009, 10, 40), P.rubber(), i * 0.006, -0.085, i * 0.012); t.scale.x = 0.72; } }
      { const q = hang(0.0, 0.33); for (let i = 0; i < 2; i++) add(q, new THREE.TorusGeometry(0.11, 0.0065, 10, 56), metal('#7e8388', 0.4), 0, -0.11, i * 0.013); }
      for (const [x, c] of [[0.27, '#c8372d'], [0.42, '#2f6fb0']] as const) { const bx = x * sx; board(g, 0.13, 0.006, 0.08, plastic(c), bx, z0 + 0.08 * sy, z + 0.04); for (const s of [-1, 1]) { board(g, 0.13, s > 0 ? 0.04 : 0.075, 0.005, plastic(c), bx, z0 + 0.08 * sy, z + 0.04 + s * 0.038); board(g, 0.005, 0.055, 0.08, plastic(c), bx + s * 0.063, z0 + 0.08 * sy, z + 0.04); } for (let i = 0; i < 9; i++) drum(g, 0.007, 0.006, P.steel(), bx - 0.045 + (i % 5) * 0.022, z0 + 0.08 * sy + 0.012, z + 0.025 + Math.floor(i / 5) * 0.025, i % 2 ? 'x' : 'z', 6); }
      return g;
    }
    case 'helmet-rail': {
      board(g, w, 0.075, 0.022, P.wood(), 0, z0 + 0.24, wallZ + 0.011, 'x', 0.006);
      const n = Math.max(1, Math.round(w / 0.3)), cols = ['#e0622f', '#2c3e57', '#f1efe9', '#5b7f3a'];
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (w / n) * (i + 0.5);
        path(g, [v(x, z0 + 0.275, wallZ + 0.02), v(x, z0 + 0.27, wallZ + 0.09), v(x, z0 + 0.3, wallZ + 0.105)], 0.0062, brass(), 0.02);
        helmet(g, x, z0 + 0.1, wallZ + 0.16, cols[i % cols.length]);
        if (i < n - 1 || n === 1) { const q = x + (n === 1 ? 0.13 : w / n / 2); knob(g, q, z0 + 0.275, wallZ + 0.022); add(g, new THREE.TorusGeometry(0.05, 0.007, 10, 40), i % 2 ? P.black() : fabric('#33506e', 'cotton'), q, z0 + 0.215, wallZ + 0.036).scale.y = 1.3; }
      }
      return g;
    }
    case 'wall-shelf': {
      board(g, w, 0.025, d, P.wood(), 0, z0, 0, 'x', 0.005);
      for (const sx of [-w / 2 + 0.1, w / 2 - 0.1]) path(g, [v(sx, z0 - 0.17, wallZ + 0.006), v(sx, z0 - 0.007, wallZ + 0.006), v(sx, z0 - 0.007, d / 2 - 0.04)], 0.0065, P.dark(), 0.015);
      if (f.bare) return g;
      const y = z0 + 0.025; basket(g, -w / 2 + 0.2, y, 0, 0.3, 0.17, d * 0.8);
      board(g, 0.2, 0.1, d * 0.62, enamel('#3f6b52', 0.4), -w / 2 + 0.48, y, 0, 'x', 0.008); board(g, 0.204, 0.02, d * 0.64, enamel('#3f6b52', 0.4), -w / 2 + 0.48, y + 0.1, 0, 'x', 0.007);
      turned(g, [[0, 0], [0.035, 0], [0.037, 0.13], [0.022, 0.155], [0.02, 0.185], [0, 0.187]], enamel('#3f8fc9', 0.3), w / 2 - 0.27, y, 0, 28); turned(g, [[0, 0], [0.03, 0], [0.03, 0.12], [0.012, 0.135], [0.012, 0.16], [0, 0.16]], plastic('#e0b63a'), w / 2 - 0.19, y, 0.01, 24);
      shelfPlant(g, w / 2 - 0.09, y, 0, 0.045, 3);
      return g;
    }
    case 'charging-station': {
      board(g, w, def?.h ?? 0.45, 0.016, wf('white-oak'), 0, z0, wallZ + 0.008, 'x', 0.003);
      board(g, w, 0.02, d, P.wood(), 0, z0 + 0.12, 0, 'x', 0.004);
      for (const sx of [-w / 4, w / 4]) {
        board(g, 0.1, 0.045, 0.12, P.black(), sx, z0 + 0.14, 0, 'x', 0.01);
        board(g, 0.078, 0.25, 0.082, P.battery(), sx, z0 + 0.18, -0.005, 'y', 0.018); board(g, 0.05, 0.1, 0.002, paint('#8b9096', 0.5), sx, z0 + 0.27, 0.037);
        for (let i = 0; i < 4; i++) drum(g, 0.0035, 0.003, glow('#58e07a', 1.4), sx - 0.018 + i * 0.012, z0 + 0.22, 0.037, 'z', 12);
        path(g, [v(sx + 0.05, z0 + 0.16, 0), v(sx * 0.6, z0 + 0.15, 0.05), v(sx * 0.12, z0 + 0.36, wallZ + 0.03)], 0.0035, P.black(), 0.05);
      }
      board(g, 0.16, 0.075, 0.012, plastic('#f6f6f4'), 0, z0 + 0.32, wallZ + 0.02, 'x', 0.005); for (const s of [-1, 1]) { drum(g, 0.024, 0.002, plastic('#dcdcd8'), s * 0.037, z0 + 0.357, wallZ + 0.0265, 'z', 28); for (const o of [-1, 1]) drum(g, 0.0032, 0.003, paint('#1c1c1c'), s * 0.037 + o * 0.0085, z0 + 0.357, wallZ + 0.0275, 'z', 12); }
      return g;
    }
    case 'floor-pump': {
      const red = enamel(own('#b8332a'), 0.3);
      board(g, w, 0.02, 0.075, P.dark(), 0, 0, 0, 'x', 0.008); for (const s of [-1, 1]) board(g, w * 0.3, 0.004, 0.07, P.rubber(), s * w * 0.33, 0.02, 0, 'x', 0.001);
      cyl(g, 0.028, 0.05, P.dark(), 0, 0.02, 0); cyl(g, 0.019, 0.5, red, 0, 0.07, 0); cyl(g, 0.024, 0.03, P.dark(), 0, 0.56, 0); tube(g, v(0, 0.58, 0), v(0, 0.68, 0), 0.006, P.steel());
      const gr = turned(g, [[0, -0.11], [0.014, -0.108], [0.018, -0.07], [0.013, -0.02], [0.013, 0.02], [0.018, 0.07], [0.014, 0.108], [0, 0.11]], wood('walnut'), 0, 0.69, 0, 24); gr.rotation.z = Math.PI / 2;
      const dial = drum(g, 0.036, 0.024, P.dark(), 0, 0.13, 0.038, 'z', 36), face = drum(g, 0.031, 0.002, paint('#f5f3ee', 0.3), 0, 0.13, 0.051, 'z', 36); void dial; void face; board(g, 0.0025, 0.022, 0.001, paint('#c0392b'), 0.004, 0.13, 0.0525).rotation.z = -0.5;
      path(g, [v(0.02, 0.05, 0.02), v(0.07, 0.1, 0.045), v(0.065, 0.42, 0.03), v(0.03, 0.55, 0.026), v(0.022, 0.44, 0.03)], 0.0052, P.rubber(), 0.06); cyl(g, 0.009, 0.04, P.steel(), 0.022, 0.42, 0.03);
      return g;
    }
    case 'gear-locker': {
      const full = def?.h ?? 1.9, h = PLAN.on ? 1.35 : full, body = enamel(own('#5c6b74'), 0.5), door = enamel(own('#667681'), 0.48);
      for (const s of [-1, 0, 1]) board(g, 0.012, h - 0.05, d - 0.02, body, s * (w / 2 - 0.006), 0.05, -0.01, 'y', 0.002);
      board(g, w, h - 0.05, 0.01, body, 0, 0.05, -d / 2 + 0.005); board(g, w, 0.012, d - 0.02, body, 0, 0.05, -0.01); if (!PLAN.on) board(g, w, 0.012, d - 0.02, body, 0, h - 0.012, -0.01);
      for (const sx of [-w / 2 + 0.04, w / 2 - 0.04]) for (const sz of [-1, 1]) board(g, 0.03, 0.05, 0.03, P.dark(), sx, 0, sz * (d / 2 - 0.04));
      for (const sx of [-w / 4, w / 4]) {
        board(g, w / 2 - 0.006, h - 0.056, 0.018, door, sx, 0.053, d / 2 - 0.009, 'y', 0.003);
        for (const y of [full - 0.2, 0.22]) if (y < h - 0.05) for (let i = 0; i < 5; i++) board(g, w / 2 - 0.16, 0.007, 0.004, paint('#2b3338', 0.7), sx, y - i * 0.022, d / 2 + 0.001, 'x', 0.001);
        const hx = sx + (sx < 0 ? w / 4 - 0.05 : -w / 4 + 0.05); board(g, 0.026, 0.11, 0.008, P.steel(), hx, full * 0.5, d / 2 + 0.003, 'y', 0.003); drum(g, 0.007, 0.012, P.dark(), hx, full * 0.5 + 0.055, d / 2 + 0.01, 'z', 16);
      }
      if (PLAN.on) {
        // what is inside, seen from above
        board(g, w - 0.03, 0.012, d - 0.04, body, 0, 1.02, -0.01); helmet(g, -w * 0.25, 1.04, -0.02, '#e0622f'); loft(g, [{ y: 0, w: w * 0.3, d: d * 0.4 }, { y: 0.02, w: w * 0.34, d: d * 0.48 }, { y: 0.2, w: w * 0.32, d: d * 0.44 }, { y: 0.26, w: w * 0.2, d: d * 0.28 }], fabric('#3f5a72', 'cotton'), w * 0.25, 1.03, -0.04, { n: 3 });
        path(g, [v(w * 0.19, 1.28, -0.04), v(w * 0.25, 1.34, -0.04), v(w * 0.31, 1.28, -0.04)], 0.008, fabric('#22303d', 'cotton'), 0.03);
      }
      return g;
    }
    case 'bike-shelter': {
      const h = def?.h ?? 2.1, fr = fittings(() => metal('#3d4044', 0.5)), a = Math.atan2(0.25, d);
      for (const sx of [-w / 2 + 0.05, w / 2 - 0.05]) for (const sz of [-d / 2 + 0.05, d / 2 - 0.05]) { board(g, 0.07, (sz < 0 ? h : h - 0.25) - 0.1, 0.07, fr, sx, 0, sz, 'y', 0.006); board(g, 0.14, 0.008, 0.14, P.galv(), sx, 0, sz); }
      const r = sub(g, 0, h - 0.16, 0); r.rotation.x = a;
      for (const sx of [-w / 2 + 0.05, 0, w / 2 - 0.05]) board(r, 0.05, 0.06, d + 0.16, fr, sx, 0, 0, 'z', 0.005); for (const sz of [-1, 1]) board(r, w + 0.12, 0.06, 0.05, fr, 0, 0, sz * (d / 2 + 0.06), 'x', 0.005);
      board(r, w + 0.2, 0.012, d + 0.2, glass('#b9ccd4', 0.42), 0, 0.062, 0);
      // slatted larch wall at the back
      for (let y = 0.12; y < h - 0.34; y += 0.115) board(g, w - 0.1, 0.095, 0.02, wood('oak'), 0, y, -d / 2 + 0.05, 'x', 0.004);
      return g;
    }
  }
  return null;
}
