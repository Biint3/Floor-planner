import * as THREE from 'three';
import { defaultBikeZ, specFor, type BikeSpec } from './bikes';
import { DEF } from './furniture';
import type { Furniture } from './model';
import { box, cyl, mat } from './three-furniture';

// Procedural bicycles and bike-storage gear.
// Bikes are drawn in the bike frame (x along the bike, front at +x; y up; z sideways)
// and turned to the storage mount afterwards.

type V = THREE.Vector3;
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const Y = new THREE.Vector3(0, 1, 0);

const P = {
  tyre: '#1c1c1e', rim: '#c4c8cc', steel: '#a9adb2', dark: '#2a2b2e', grip: '#3a2a20', saddleBrown: '#6b4428', black: '#1d1e20',
  wicker: '#b48a52', wood: '#b98a5a', galv: '#a7acb0', rubber: '#26272a', red: '#c0392b', battery: '#3a3d42',
};

function tube(g: THREE.Object3D, a: V, b: V, r: number, color: string, rough = 0.45, metal = 0.35) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-4) return;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat(color, rough, metal));
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(Y, dir.normalize());
  m.castShadow = true;
  g.add(m);
}

function path(g: THREE.Object3D, pts: V[], r: number, color: string, rough = 0.45, metal = 0.35) {
  for (let i = 1; i < pts.length; i++) tube(g, pts[i - 1], pts[i], r, color, rough, metal);
  for (let i = 1; i < pts.length - 1; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat(color, rough, metal));
    s.position.copy(pts[i]);
    g.add(s);
  }
}

/** A box oriented along a direction (for batteries, bags). */
function orientedBox(g: THREE.Object3D, a: V, b: V, w: number, t: number, color: string) {
  const dir = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.BoxGeometry(t, dir.length(), w), mat(color, 0.6, 0.1));
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(Y, dir.normalize());
  m.castShadow = true;
  g.add(m);
}

const spokeMat = new THREE.LineBasicMaterial({ color: '#9ea4aa' });

function wheel(g: THREE.Object3D, R: number, tyre: number, x: number, y: number, z = 0, spokes = 28, rimDepth = 0) {
  const w = new THREE.Group();
  const t = new THREE.Mesh(new THREE.TorusGeometry(R - tyre / 2, tyre / 2, 8, 48), mat(P.tyre, 0.9));
  t.castShadow = true;
  w.add(t);
  let rimR = R - tyre - 0.008;
  if (rimDepth > 0.02) {
    // deep aero rim: a dark carbon band
    const band = new THREE.Mesh(new THREE.TorusGeometry(rimR - rimDepth / 2 + 0.01, rimDepth / 2, 6, 48), mat('#18191b', 0.35, 0.2));
    band.scale.z = 0.022 / rimDepth;
    w.add(band);
    rimR -= rimDepth - 0.01;
  } else w.add(new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.011, 6, 48), mat(P.rim, 0.3, 0.8)));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 12), mat(P.steel, 0.3, 0.7));
  hub.rotation.x = Math.PI / 2;
  w.add(hub);
  const pts: number[] = [];
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const side = i % 2 ? 0.04 : -0.04;
    pts.push(0, 0, side, Math.cos(a + 0.12) * rimR, Math.sin(a + 0.12) * rimR, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  w.add(new THREE.LineSegments(geo, spokeMat));
  w.position.set(x, y, z);
  g.add(w);
}

function fender(g: THREE.Object3D, R: number, x: number, y: number, from: number, arc: number, color: string) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(R + 0.02, 0.022, 4, 28, arc), mat(color, 0.5, 0.3));
  m.scale.z = 1.9;
  m.rotation.z = from;
  m.position.set(x, y, 0);
  g.add(m);
}

function handlebar(g: THREE.Object3D, kind: BikeSpec['handle'], c: V, bar: number, color: string) {
  const hb = bar / 2;
  if (kind === 'flat') {
    tube(g, v(c.x, c.y, -hb), v(c.x, c.y, hb), 0.012, P.dark);
    for (const s of [-1, 1]) tube(g, v(c.x, c.y, s * hb), v(c.x, c.y, s * (hb - 0.13)), 0.017, P.black, 0.9, 0);
  } else if (kind === 'swept') {
    for (const s of [-1, 1]) {
      path(g, [v(c.x, c.y, 0), v(c.x - 0.02, c.y + 0.02, s * hb * 0.55), v(c.x - 0.17, c.y + 0.03, s * hb)], 0.012, P.steel, 0.25, 0.8);
      tube(g, v(c.x - 0.17, c.y + 0.03, s * hb), v(c.x - 0.3, c.y + 0.02, s * hb), 0.018, P.grip, 0.8, 0);
    }
  } else if (kind === 'drop') {
    tube(g, v(c.x, c.y, -hb), v(c.x, c.y, hb), 0.013, P.black, 0.8, 0);
    for (const s of [-1, 1]) {
      path(g, [v(c.x, c.y, s * hb), v(c.x + 0.08, c.y - 0.03, s * hb), v(c.x + 0.07, c.y - 0.12, s * hb), v(c.x - 0.05, c.y - 0.13, s * hb)], 0.013, P.black, 0.8, 0);
      box(g, 0.03, 0.06, 0.025, color, c.x + 0.07, c.y - 0.02, s * hb);
    }
  }
}

function saddle(g: THREE.Object3D, top: V, k: number, color: string) {
  const s = new THREE.Mesh(new THREE.BoxGeometry(0.26 * k, 0.05, 0.15 * k), mat(color, 0.7));
  s.geometry.translate(0, 0.025, 0);
  s.position.copy(top);
  s.castShadow = true;
  g.add(s);
}

function drivetrain(g: THREE.Object3D, bb: V, rear: V, k: number) {
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * k, 0.1 * k, 0.008, 28), mat(P.steel, 0.3, 0.8));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(bb.x, bb.y, 0.06);
  g.add(ring);
  const cog = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 16), mat(P.steel, 0.3, 0.8));
  cog.rotation.x = Math.PI / 2;
  cog.position.set(rear.x, rear.y, 0.06);
  g.add(cog);
  tube(g, v(bb.x, bb.y + 0.1 * k, 0.06), v(rear.x, rear.y + 0.045, 0.06), 0.005, P.dark, 0.5, 0.6);
  tube(g, v(bb.x, bb.y - 0.1 * k, 0.06), v(rear.x, rear.y - 0.045, 0.06), 0.005, P.dark, 0.5, 0.6);
  const ca = 0.17 * k;
  tube(g, v(bb.x, bb.y, 0.08), v(bb.x + ca * 0.5, bb.y - ca * 0.87, 0.08), 0.012, P.steel);
  tube(g, v(bb.x, bb.y, -0.08), v(bb.x - ca * 0.5, bb.y + ca * 0.87, -0.08), 0.012, P.steel);
  box(g, 0.1, 0.02, 0.09, P.dark, bb.x + ca * 0.5, bb.y - ca * 0.87 - 0.01, 0.13);
  box(g, 0.1, 0.02, 0.09, P.dark, bb.x - ca * 0.5, bb.y + ca * 0.87 - 0.01, -0.13);
}

const dirAt = (deg: number) => v(-Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180));

/** Two-wheeled bike in the bike frame, wheels on y = 0. */
function twoWheeler(b: BikeSpec, color: string): THREE.Group {
  const g = new THREE.Group();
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

  wheel(g, b.R, b.tyre, rear.x, rear.y, 0, b.rimDepth ? 20 : 28, b.rimDepth);
  wheel(g, Rf, b.tyre, front.x, front.y, 0, Rf < 0.3 ? 20 : b.rimDepth ? 18 : 28, b.rimDepth);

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
    tube(g, v(headBottom.x, 0.36, 0.08), v(fh.x, 0.36, 0.08), 0.006, P.steel);
    const bw = 0.5, bh = 0.34, bl = bx1 - bx0;
    const cx = (bx0 + bx1) / 2;
    box(g, bl, 0.02, bw, P.wood, cx, 0.32, 0);
    box(g, bl, bh, 0.015, P.wood, cx, 0.33, bw / 2);
    box(g, bl, bh, 0.015, P.wood, cx, 0.33, -bw / 2);
    box(g, 0.015, bh, bw, P.wood, bx0, 0.33, 0);
    box(g, 0.015, bh * 0.85, bw, P.wood, bx1, 0.33, 0);
  } else {
    // fork
    const crown = headBottom.clone();
    for (const s of [-1, 1]) {
      const top = v(crown.x, crown.y, 0.045 * s);
      const end = v(front.x, front.y, 0.05 * s);
      if (b.extras.suspension) {
        const midp = top.clone().lerp(end, 0.55);
        tube(g, top, midp, 0.02, P.dark);
        tube(g, midp, end, 0.013, P.dark);
      } else tube(g, top, end, fr * 0.75, color);
    }
  }
  // seat post, saddle
  const post = seatTop.clone().addScaledVector(seatDir, (b.style === 'sport' ? 0.27 : b.style === 'step' ? 0.16 : 0.13) * k);
  tube(g, seatTop, post, 0.013, P.steel, 0.3, 0.8);
  saddle(g, post, Math.max(0.75, k), b.handle === 'swept' ? P.saddleBrown : P.black);
  // stem + bars
  const stemTop = headTop.clone().addScaledVector(headDir, 0.05).add(v(b.handle === 'swept' ? -0.04 : 0.06, b.handle === 'swept' ? 0.09 : 0.02));
  tube(g, headTop, stemTop, 0.014, P.steel, 0.3, 0.7);
  handlebar(g, b.handle, stemTop, b.bar, color);
  drivetrain(g, bb, rear, k);

  const fc = b.extras.fenders ? (color === '#1d1e20' ? P.dark : color) : '';
  if (b.extras.fenders) {
    fender(g, b.R, rear.x, rear.y, Math.PI * 0.18, Math.PI * 0.95, fc);
    fender(g, Rf, front.x, front.y, -Math.PI * 0.08, Math.PI * 0.8, fc);
  }
  if (b.extras.rack) {
    const ry = 2 * b.R + 0.07;
    box(g, 0.42 * k, 0.015, 0.14, P.dark, rear.x - 0.02, ry, 0);
    for (const s of [-1, 1]) {
      tube(g, v(rear.x - 0.2 * k, ry, 0.07 * s), v(rear.x, rear.y, 0.06 * s), 0.007, P.dark);
      tube(g, v(rear.x + 0.18 * k, ry, 0.07 * s), v(seatTop.x, seatTop.y - 0.05, 0.03 * s), 0.007, P.dark);
    }
    box(g, 0.03, 0.03, 0.05, P.red, rear.x - 0.23 * k, ry - 0.04, 0);
  }
  if (b.extras.basket) {
    const bx = headTop.x + 0.22, by = headTop.y - 0.16, bw = 0.34, bl = 0.3, bh = 0.24;
    box(g, bl, 0.015, bw, P.wicker, bx, by, 0);
    box(g, bl, bh, 0.015, P.wicker, bx, by, bw / 2);
    box(g, bl, bh, 0.015, P.wicker, bx, by, -bw / 2);
    box(g, 0.015, bh, bw, P.wicker, bx + bl / 2, by, 0);
    box(g, 0.015, bh, bw, P.wicker, bx - bl / 2, by, 0);
    for (const s of [-1, 1]) tube(g, v(bx, by, 0.08 * s), v(front.x, front.y, 0.06 * s), 0.006, P.dark);
    const lamp = cyl(g, 0.03, 0.03, 0.05, P.dark, bx + bl / 2 + 0.03, by + 0.05, 0, 12);
    lamp.rotation.z = Math.PI / 2;
  }
  if (b.extras.battery) {
    const down0 = bb.clone().lerp(headBottom, 0.18), down1 = bb.clone().lerp(headBottom, 0.78);
    const off = v(0.03, 0.04);
    orientedBox(g, down0.clone().add(off), down1.clone().add(off), 0.08, 0.07, P.battery);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 20), mat(P.battery, 0.5, 0.3));
    motor.rotation.x = Math.PI / 2;
    motor.position.copy(bb);
    g.add(motor);
    box(g, 0.05, 0.02, 0.07, P.black, stemTop.x - 0.04, stemTop.y + 0.01, 0.1);
  }
  if (b.extras.kickstand) tube(g, v(bb.x - 0.08, bb.y, -0.05), v(bb.x - 0.2, 0.01, -0.16), 0.01, P.steel, 0.3, 0.7);
  return g;
}

function cargoTrike(b: BikeSpec, color: string): THREE.Group {
  const g = new THREE.Group();
  const Rf = b.Rf ?? 0.25;
  const rear = v(-b.len / 2 + b.R, b.R);
  const fx = b.len / 2 - 0.48;
  const track = 0.72;
  wheel(g, b.R, b.tyre, rear.x, rear.y);
  for (const s of [-1, 1]) wheel(g, Rf, b.tyre, fx, Rf, (s * track) / 2, 20);
  tube(g, v(fx, Rf, -track / 2), v(fx, Rf, track / 2), 0.02, P.dark);
  // box
  const bx0 = fx - 0.46, bx1 = fx + 0.46, bw = 0.84, by = Rf + 0.04, bh = 0.5;
  const boxCol = P.wood;
  box(g, bx1 - bx0, 0.025, bw, boxCol, fx, by, 0);
  for (const s of [-1, 1]) box(g, bx1 - bx0, bh, 0.02, boxCol, fx, by, (s * bw) / 2);
  box(g, 0.02, bh, bw, boxCol, bx1, by, 0);
  box(g, 0.02, bh * 0.9, bw, boxCol, bx0, by, 0);
  box(g, 0.05, 0.03, bw + 0.04, color, bx1 + 0.01, by + bh, 0);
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
  tube(g, seatTop, post, 0.013, P.steel, 0.3, 0.8);
  saddle(g, post, 1, P.saddleBrown);
  // steering bar across the back of the box
  const hy = 1.0, hx = bx0 - 0.08;
  for (const s of [-1, 1]) tube(g, v(bx0 - 0.02, by + bh, 0.36 * s), v(hx, hy, 0.36 * s), 0.014, P.steel, 0.3, 0.8);
  tube(g, v(hx, hy, -0.36), v(hx, hy, 0.36), 0.014, P.steel, 0.3, 0.8);
  for (const s of [-1, 1]) tube(g, v(hx, hy, 0.36 * s), v(hx - 0.14, hy, 0.36 * s), 0.018, P.grip, 0.8, 0);
  drivetrain(g, bb, rear, 1);
  fender(g, b.R, rear.x, rear.y, Math.PI * 0.18, Math.PI * 0.95, color);
  return g;
}

function trailer(b: BikeSpec, color: string): THREE.Group {
  const g = new THREE.Group();
  const R = b.R;
  const bx0 = -b.len / 2 + 0.02, bx1 = bx0 + 0.86, bw = b.bar - 0.2;
  for (const s of [-1, 1]) wheel(g, R, b.tyre, bx0 + 0.36, R, s * (b.bar / 2 - 0.04), 18);
  // body (frame + fabric)
  const cx = (bx0 + bx1) / 2;
  box(g, bx1 - bx0, 0.5, bw, color, cx, 0.16, 0, 0.9);
  box(g, bx1 - bx0 - 0.1, 0.3, bw - 0.04, '#3c4148', cx - 0.03, 0.66, 0, 0.9);
  box(g, 0.02, 0.26, bw - 0.12, '#9fb6c6', bx1 - 0.06, 0.68, 0, 0.2);
  path(g, [v(bx0, 0.96, -bw / 2), v(bx1 - 0.05, 0.96, -bw / 2)], 0.012, P.dark);
  path(g, [v(bx0, 0.96, bw / 2), v(bx1 - 0.05, 0.96, bw / 2)], 0.012, P.dark);
  box(g, 0.04, 0.6, 0.02, '#ffcf33', bx0 + 0.05, 0.9, -bw / 2 + 0.03);
  // drawbar to the bike hitch
  path(g, [v(bx1, 0.3, -bw / 2 + 0.05), v(b.len / 2 - 0.1, 0.38, -0.08), v(b.len / 2, 0.38, -0.04)], 0.016, P.dark);
  return g;
}

export function buildBikeModel(b: BikeSpec, color: string): THREE.Group {
  if (b.style === 'cargo-trike') return cargoTrike(b, color);
  if (b.style === 'trailer') return trailer(b, color);
  return twoWheeler(b, color);
}

// -------------------------------------------------------------- storage mounts

function wallPlate(g: THREE.Object3D, x: number, y: number, z: number, w = 0.08, h = 0.12) {
  box(g, w, h, 0.015, P.galv, x, y - h / 2, z + 0.0075, 0.4, 0.6);
}

/** J-hook sticking out of the wall at height y (hook tip up). */
function jHook(g: THREE.Object3D, x: number, y: number, z: number, reach = 0.2) {
  wallPlate(g, x, y + 0.06, z);
  tube(g, v(x, y, z), v(x, y, z + reach), 0.009, P.rubber, 0.9, 0);
  tube(g, v(x, y, z + reach), v(x, y + 0.07, z + reach + 0.02), 0.009, P.rubber, 0.9, 0);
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
    box(g, 0.14, 0.18, 0.02, P.rubber, 0, bb.min.y + 0.05, wallZ + 0.01, 0.9);
  } else if (mount === 'wall-horizontal') {
    const armY = bb.min.y + (bb.max.y - bb.min.y) * 0.62;
    for (const sx of [-0.22, 0.22]) {
      wallPlate(g, sx, armY + 0.08, wallZ, 0.06, 0.16);
      tube(g, v(sx, armY, wallZ), v(sx, armY, bb.max.z + 0.02), 0.012, P.dark, 0.6, 0.3);
      tube(g, v(sx, armY, bb.max.z + 0.02), v(sx, armY + 0.06, bb.max.z + 0.04), 0.012, P.rubber, 0.9, 0);
    }
  } else if (mount === 'rack') {
    // single wheel stand at the wall
    box(g, 0.16, 0.01, 0.5, P.galv, 0, 0, wallZ + 0.27, 0.4, 0.6);
    for (const sx of [-0.035, 0.035]) path(g, [v(sx, 0.01, wallZ + 0.05), v(sx, 0.34, wallZ + 0.12), v(sx, 0.32, wallZ + 0.4), v(sx, 0.01, wallZ + 0.5)], 0.008, P.galv, 0.4, 0.6);
  } else if (mount === 'ceiling') {
    // two pulleys on the ceiling, ropes down to hooks on the wheels
    for (const sx of [bb.min.x + (bb.max.x - bb.min.x) * 0.2, bb.min.x + (bb.max.x - bb.min.x) * 0.8]) {
      const p = cyl(g, 0.05, 0.05, 0.03, P.galv, sx, floorHeight - 0.12, 0, 16);
      p.rotation.x = Math.PI / 2;
      box(g, 0.08, 0.06, 0.06, P.galv, sx, floorHeight - 0.06, 0);
      tube(g, v(sx, floorHeight - 0.12, 0), v(sx, bb.max.y - 0.12, 0), 0.004, '#e8e2d0', 0.9, 0);
    }
    box(g, Math.max(0.3, bb.max.x - bb.min.x - 0.2), 0.03, 0.05, P.galv, 0, floorHeight - 0.03, 0, 0.4, 0.6);
  }
  return g;
}

export function buildBike(f: Furniture, floorHeight: number, custom?: THREE.Object3D | null): THREE.Group {
  const b = specFor(f.kind, f.bikeId);
  const inner = custom ?? buildBikeModel(b, f.color ?? b.color);
  return mountBike(f, inner, floorHeight);
}

// ------------------------------------------------------------- storage & gear

export function buildBikeGear(f: Furniture, H: number): THREE.Group | null {
  const g = new THREE.Group();
  const { w, d } = f;
  const def = DEF[f.kind];
  const z0 = f.z ?? def?.z ?? 0;
  const wallZ = -d / 2;
  switch (f.kind) {
    case 'bike-rack-floor': {
      const n = Math.max(1, Math.round(w / 0.4));
      for (const sz of [-d / 2 + 0.03, d / 2 - 0.03]) tube(g, v(-w / 2, 0.02, sz), v(w / 2, 0.02, sz), 0.015, P.galv, 0.35, 0.7);
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (w / n) * (i + 0.5);
        const high = i % 2 === 0 ? 0.36 : 0.28;
        for (const sx of [-0.035, 0.035]) path(g, [v(x + sx, 0.02, -d / 2 + 0.03), v(x + sx, high, -d / 2 + 0.1), v(x + sx, high - 0.02, d / 2 - 0.12), v(x + sx, 0.02, d / 2 - 0.03)], 0.008, P.galv, 0.35, 0.7);
      }
      return g;
    }
    case 'bike-stand':
      box(g, w, 0.01, d, P.galv, 0, 0, 0, 0.4, 0.6);
      for (const sx of [-0.035, 0.035]) path(g, [v(sx, 0.01, -d / 2 + 0.04), v(sx, 0.36, -d / 2 + 0.12), v(sx, 0.34, d / 2 - 0.12), v(sx, 0.01, d / 2 - 0.04)], 0.008, P.galv, 0.4, 0.6);
      return g;
    case 'bike-hook-wall':
      jHook(g, 0, z0, wallZ, d - 0.02);
      return g;
    case 'bike-rail-wall': {
      box(g, w, 0.06, 0.03, P.galv, 0, z0 + 0.1, wallZ + 0.015, 0.35, 0.7);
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
        tube(g, v(sx, z0, wallZ), v(sx, z0, d / 2 - 0.03), 0.012, P.dark, 0.6, 0.3);
        tube(g, v(sx, z0, d / 2 - 0.03), v(sx, z0 + 0.06, d / 2), 0.012, P.rubber, 0.9, 0);
      }
      return g;
    case 'bike-hoist': {
      box(g, w, 0.03, 0.05, P.galv, 0, H - 0.03, 0, 0.4, 0.6);
      for (const sx of [-w / 2 + 0.2, w / 2 - 0.2]) {
        box(g, 0.08, 0.06, 0.06, P.galv, sx, H - 0.09, 0);
        const p = cyl(g, 0.05, 0.05, 0.03, P.galv, sx, H - 0.15, 0, 16);
        p.rotation.x = Math.PI / 2;
        tube(g, v(sx, H - 0.15, 0), v(sx, H - 0.6, 0), 0.004, '#e8e2d0', 0.9, 0);
        tube(g, v(sx, H - 0.6, 0), v(sx + 0.04, H - 0.66, 0), 0.008, P.rubber, 0.9, 0);
      }
      // cleat on the nearest wall is out of scope; a rope tail hangs down
      tube(g, v(w / 2 - 0.2, H - 0.15, 0.03), v(w / 2 - 0.15, 1.3, 0.03), 0.004, '#e8e2d0', 0.9, 0);
      return g;
    }
    case 'repair-stand': {
      for (const a of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) tube(g, v(0, 0.45, 0), v(Math.sin(a) * w * 0.45, 0, Math.cos(a) * d * 0.45), 0.012, P.dark, 0.5, 0.4);
      tube(g, v(0, 0.3, 0), v(0, 1.35, 0), 0.02, P.dark, 0.5, 0.4);
      tube(g, v(0, 1.35, 0), v(0, 1.4, 0.18), 0.016, P.dark, 0.5, 0.4);
      box(g, 0.08, 0.1, 0.06, P.red, 0, 1.35, 0.2);
      box(g, 0.24, 0.02, 0.14, P.dark, 0, 0.75, 0.04);
      return g;
    }
    case 'pegboard': {
      const ph = def?.h ?? 0.8;
      box(g, w, ph, 0.018, '#d8c7a6', 0, z0, wallZ + 0.03, 0.9);
      const tools: [number, number, number, number, string][] = [
        [-0.42, 0.55, 0.04, 0.22, P.red], [-0.32, 0.5, 0.03, 0.18, P.steel], [-0.22, 0.52, 0.03, 0.2, P.steel], [-0.1, 0.55, 0.05, 0.16, '#e8c547'],
        [0.05, 0.45, 0.16, 0.16, P.dark], [0.28, 0.5, 0.04, 0.24, '#3f8fc9'], [0.4, 0.52, 0.03, 0.2, P.steel], [-0.3, 0.15, 0.3, 0.12, P.dark], [0.2, 0.12, 0.12, 0.18, P.red],
      ];
      for (const [x, y, tw, th, col] of tools) if (Math.abs(x) + tw / 2 < w / 2) box(g, tw, th, 0.025, col, x * (w / 1.2), z0 + y * (ph / 0.8), wallZ + 0.05, 0.5, 0.4);
      return g;
    }
    case 'helmet-rail': {
      box(g, w, 0.05, 0.02, P.wood, 0, z0 + 0.25, wallZ + 0.01);
      const n = Math.max(1, Math.round(w / 0.3));
      const cols = ['#e0622f', '#2c3e57', '#f1efe9', '#5b7f3a'];
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (w / n) * (i + 0.5);
        tube(g, v(x, z0 + 0.27, wallZ), v(x, z0 + 0.3, wallZ + 0.1), 0.008, P.dark);
        const hel = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(cols[i % cols.length], 0.4, 0.1));
        hel.scale.set(1, 0.85, 1.25);
        hel.position.set(x, z0 + 0.12, wallZ + 0.16);
        hel.castShadow = true;
        g.add(hel);
        // gloves / lock hanging beside
        if (i === 0) box(g, 0.08, 0.14, 0.03, P.dark, x + 0.12, z0 + 0.05, wallZ + 0.05);
      }
      return g;
    }
    case 'wall-shelf': {
      box(g, w, 0.025, d, P.wood, 0, z0, 0);
      for (const sx of [-w / 2 + 0.1, w / 2 - 0.1]) box(g, 0.02, 0.15, d * 0.8, P.dark, sx, z0 - 0.15, -d * 0.1);
      box(g, 0.3, 0.18, d * 0.8, '#c9a56a', -w / 2 + 0.2, z0 + 0.025, 0);
      box(g, 0.22, 0.12, d * 0.7, '#5b7f3a', -w / 2 + 0.48, z0 + 0.025, 0);
      cyl(g, 0.04, 0.04, 0.2, '#3f8fc9', w / 2 - 0.25, z0 + 0.025, 0, 12);
      cyl(g, 0.035, 0.035, 0.16, '#e8c547', w / 2 - 0.15, z0 + 0.025, 0, 12);
      return g;
    }
    case 'charging-station': {
      box(g, w, def?.h ?? 0.45, 0.015, '#ece9e2', 0, z0, wallZ + 0.008, 0.8);
      box(g, w, 0.02, d, P.wood, 0, z0 + 0.12, 0);
      for (const sx of [-w / 4, w / 4]) {
        box(g, 0.08, 0.06, 0.14, P.dark, sx, z0 + 0.14, 0.02);
        box(g, 0.07, 0.26, 0.09, P.battery, sx, z0 + 0.2, -0.02).rotation.z = 0.12;
      }
      box(g, 0.12, 0.08, 0.02, '#f6f6f6', 0, z0 + 0.32, wallZ + 0.02, 0.4);
      return g;
    }
    case 'floor-pump':
      box(g, w, 0.02, 0.07, P.dark, 0, 0, d / 2 - 0.04);
      cyl(g, 0.03, 0.03, 0.58, '#c0392b', 0, 0.02, 0, 16, 0.4);
      tube(g, v(0, 0.6, 0), v(0, 0.68, 0), 0.008, P.steel);
      tube(g, v(-0.1, 0.68, 0), v(0.1, 0.68, 0), 0.014, P.dark);
      cyl(g, 0.035, 0.035, 0.02, '#f2f0eb', 0, 0.12, 0.035, 16).rotation.x = Math.PI / 2;
      return g;
    case 'gear-locker': {
      const h = def?.h ?? 1.9;
      box(g, w, h, d, '#56606b', 0, 0, 0, 0.5, 0.5);
      for (const sx of [-w / 4, w / 4]) {
        box(g, w / 2 - 0.02, h - 0.04, 0.01, '#606b77', sx, 0.02, d / 2 + 0.005, 0.5, 0.5);
        for (let i = 0; i < 4; i++) box(g, w / 2 - 0.12, 0.008, 0.012, '#47505a', sx, h - 0.2 - i * 0.03, d / 2 + 0.01);
        box(g, 0.015, 0.12, 0.02, P.steel, sx + (sx < 0 ? w / 4 - 0.05 : -w / 4 + 0.05), h * 0.5, d / 2 + 0.02, 0.3, 0.8);
      }
      return g;
    }
    case 'bike-shelter': {
      const h = def?.h ?? 2.1;
      for (const sx of [-w / 2 + 0.05, w / 2 - 0.05]) for (const sz of [-d / 2 + 0.05, d / 2 - 0.05]) box(g, 0.08, sz < 0 ? h : h - 0.25, 0.08, '#3d3f42', sx, 0, sz, 0.6, 0.3);
      const roof = box(g, w + 0.2, 0.04, d + 0.2, '#cfd8dc', 0, h - 0.12, 0, 0.2, 0.1);
      roof.rotation.x = Math.atan2(0.25, d);
      box(g, w - 0.1, h - 0.4, 0.02, '#8e9aa3', 0, 0.15, -d / 2 + 0.05, 0.5, 0.2);
      return g;
    }
  }
  return null;
}
