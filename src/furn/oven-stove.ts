// La Nordica Ester Forno Evo: a wood stove with an oven over the fire, clad in dark grey "Vulcan" stone. After its product
// photo and the sizes the shops give: 54 x 130 x 47.8 cm, oven 27 x 24 x 34, fire opening 30 x 34, pipe 13 cm out of the top.
// The heights of the doors are measured off the photo. The doors, the drawer and the stone over them bow out in one curve.

import * as THREE from 'three';
import { add, ball, bar, blackMetal, board, ceramic, disc, drum, glass, glassDark, loft, merge, metal, paint, picture, rng, rod, slab, sub, surfaceGeo, type Mat, type Parent } from './kit';
import { PLAN, type Piece } from './piece';

const W = 0.54, H = 1.3, D = 0.478, FRONT = D / 2;
/** Half the width of the doors, and how far they bow out in the middle. */
const HALF = 0.187, BOW = 0.046;
const bow = (x: number) => FRONT - BOW * (x / HALF) ** 2;
/** Radius of its pipe. */
const PIPE = 0.065;

/** The stone: blue-grey, with fine light grains and dark pores. One picture is 36 cm wide and repeats. */
function vulcan(): Mat {
  const S = 512, m = picture('vulcan', S, S, (c) => {
    c.fillStyle = '#70757c'; c.fillRect(0, 0, S, S);
    const r = rng(11);
    const dot = (x: number, y: number, a: number, b: number, t: number) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { if (x + dx < -40 || x + dx > S + 40 || y + dy < -40 || y + dy > S + 40) continue; c.beginPath(); c.ellipse(x + dx, y + dy, a, b, t, 0, 7); c.fill(); } };
    for (let i = 0; i < 160; i++) { c.fillStyle = r() < 0.5 ? 'rgba(130,137,148,.035)' : 'rgba(62,66,74,.035)'; dot(r() * S, r() * S, 10 + r() * 26, 8 + r() * 18, r() * 3); }
    for (let i = 0; i < 9000; i++) { c.fillStyle = r() < 0.5 ? `rgba(165,172,182,${0.12 + r() * 0.3})` : `rgba(46,49,56,${0.12 + r() * 0.3})`; dot(r() * S, r() * S, 0.5 + r() * 1.1, 0.5 + r() * 0.9, r() * 3); }
    for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(26,28,33,${0.45 + r() * 0.45})`; dot(r() * S, r() * S, 0.8 + r() ** 3 * 3.4, 0.7 + r() ** 3 * 2.2, r() * 3); }
  }, { roughness: 0.82 }) as THREE.MeshStandardMaterial;
  const t = m.map!;
  if (t.wrapS !== THREE.RepeatWrapping) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / 0.36); m.bumpMap = t; m.bumpScale = 1.2; }
  return m;
}

/** Flames on a clear ground, brightest at the logs. */
const flames = () => {
  const m = picture('flames', 256, 320, (c) => {
    const r = rng(23);
    c.globalCompositeOperation = 'lighter';
    const glow = c.createRadialGradient(128, 270, 10, 128, 230, 150);
    glow.addColorStop(0, 'rgba(255,150,40,.75)'); glow.addColorStop(0.6, 'rgba(230,80,10,.28)'); glow.addColorStop(1, 'rgba(160,40,0,0)');
    c.fillStyle = glow; c.fillRect(0, 0, 256, 320);
    for (const [n, tall, wide, a, b] of [[16, 265, 30, 'rgba(255,96,8,.34)', 'rgba(230,50,0,0)'], [16, 215, 20, 'rgba(255,160,30,.45)', 'rgba(255,110,0,0)'], [12, 150, 12, 'rgba(255,236,150,.6)', 'rgba(255,190,50,0)']] as const) {
      for (let i = 0; i < n; i++) {
        const x = 40 + r() * 176, k = 1 - (Math.abs(x - 128) / 150) ** 1.6, h = tall * (0.45 + r() * 0.55) * k, w = wide * (0.6 + r() * 0.6), s = (r() - 0.5) * 60, y = 312;
        const g = c.createLinearGradient(0, y, 0, y - h);
        g.addColorStop(0, a); g.addColorStop(0.55, a); g.addColorStop(1, b);
        c.fillStyle = g; c.beginPath(); c.moveTo(x, y);
        c.bezierCurveTo(x - w * 1.5, y - h * 0.3, x - w * 0.5 + s, y - h * 0.6, x + s * 0.6, y - h);
        c.bezierCurveTo(x + w * 0.7 + s, y - h * 0.55, x + w * 1.5, y - h * 0.3, x, y); c.fill();
      }
    }
  }, { emissive: '#ffffff', emissiveIntensity: 1.25, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.userData.noShadow = true;
  return m;
};
const embers = () => paint('#3a2418', 0.95);

type Box4 = [x0: number, x1: number, y0: number, y1: number];
/** A plate of the front, bent along the bow with its face `back` behind it: a face with holes, and a rounded rim round each edge. */
function bent(g: Parent, x0: number, x1: number, y0: number, y1: number, t: number, m: Mat, o: { back?: number; holes?: Box4[] } = {}) {
  const b = Math.min(0.002, t / 3), back = o.back ?? 0, parts: THREE.BufferGeometry[] = [];
  const face = (a0: number, a1: number, b0: number, b1: number) => parts.push(surfaceGeo(Math.max(1, Math.ceil((a1 - a0) / 0.024)), 1, (u, v) => { const x = a0 + (a1 - a0) * u; return [x, b0 + (b1 - b0) * v, bow(x) - back]; }, [a1 - a0, b1 - b0]));
  /** `out` is 1 round the plate and -1 round a hole. */
  const rim = ([a0, a1, b0, b1]: Box4, out: number) => {
    const N = 12, p: [number, number, number, number][] = []; // the point, and which way is out there
    for (let i = 0; i <= N; i++) p.push([a0 + ((a1 - a0) * i) / N, b0, 0, -1]);
    for (let i = 0; i <= N; i++) p.push([a1 - ((a1 - a0) * i) / N, b1, 0, 1]);
    p.push(p[0]);
    p.forEach((q, i) => { const last = i % (N + 1) === N && i < 2 * N + 2, first = i % (N + 1) === 0; if (last || first) p[i] = [q[0], q[1], q[0] === a0 ? -1 : 1, q[3]]; });
    const rows = [[-b, 0], [-b * 0.3, -b * 0.3], [0, -b], [0, -t]];
    parts.push(surfaceGeo(p.length - 1, 3, (u, v) => {
      const [x, y, nx, ny] = p[Math.round((out > 0 ? 1 - u : u) * (p.length - 1))], [e, z] = rows[Math.round(v * 3)];
      return [x + nx * e * out, y + ny * e * out, bow(x) - back + z];
    }, [1, t]));
  };
  // the face between the holes, which stand over each other
  const holes = [...(o.holes ?? [])].sort((p, q) => p[2] - q[2]);
  let y = y0 + b;
  for (const [h0, h1, k0, k1] of holes) { face(x0 + b, x1 - b, y, k0 - b); face(x0 + b, h0 - b, k0 - b, k1 + b); face(h1 + b, x1 - b, k0 - b, k1 + b); y = k1 + b; }
  face(x0 + b, x1 - b, y, y1 - b);
  rim([x0, x1, y0, y1], 1);
  for (const h of holes) rim(h, -1);
  return add(g, merge(parts), m);
}

/** An open box behind a door, seen from the front. */
function hollow(g: Parent, w: number, y0: number, y1: number, z0: number, z1: number, m: Mat) {
  const t = 0.004, d = z1 - z0, z = (z0 + z1) / 2, h = y1 - y0;
  board(g, w, t, d, m, 0, y0 - t, z); board(g, w, t, d, m, 0, y1, z); board(g, w, h, t, m, 0, y0, z0);
  for (const s of [-1, 1]) board(g, t, h, d, m, s * (w / 2 + t / 2), y0, z);
}

/** What stands in the oven in the photo: a roast with potatoes in a white dish, with a thermometer. */
function roast(g: Parent, y: number, z: number) {
  const white = ceramic(), skin = paint('#9c4a20', 0.38), potato = paint('#d6a548', 0.5);
  loft(g, [{ y: 0, w: 0.15, d: 0.1 }, { y: 0.034, w: 0.186, d: 0.13 }, { y: 0.036, w: 0.2, d: 0.142 }, { y: 0.041, w: 0.2, d: 0.142 }, { y: 0.041, w: 0.18, d: 0.124 }, { y: 0.03, w: 0.172, d: 0.116 }], white, 0, y, z, { n: 4, seg: 36 });
  loft(g, [{ y: 0, w: 0.09, d: 0.06 }, { y: 0.02, w: 0.122, d: 0.08 }, { y: 0.042, w: 0.108, d: 0.07 }, { y: 0.056, w: 0.06, d: 0.036 }], skin, -0.012, y + 0.028, z - 0.012, { n: 2.3, seg: 24 });
  const r = rng(5);
  for (let i = 0; i < 8; i++) { const p = ball(g, 0.0135 + r() * 0.003, potato, -0.075 + i * 0.0215, y + 0.041 + r() * 0.003, z + 0.043 + (r() - 0.5) * 0.012); p.scale.set(1.25, 0.85, 1); }
  rod(g, [0.032, y + 0.06, z], [0.034, y + 0.1, z + 0.012], 0.0016, metal());
  drum(g, 0.021, 0.008, metal('#d5d8da', 0.25), 0.034, y + 0.108, z + 0.014, 'z', 28);
  drum(g, 0.0175, 0.0015, paint('#f7f6f2'), 0.034, y + 0.108, z + 0.0188, 'z', 28);
  rod(g, [0.034, y + 0.108, z + 0.0202], [0.043, y + 0.117, z + 0.0202], 0.0008, paint('#b3261e'));
}

/** A split log lying across the fire. */
function log(g: Parent, x: number, y: number, z: number, len: number, r: number, turn: number, tilt: number) {
  const s = sub(g, x, y, z, turn); s.rotation.z = tilt;
  drum(s, r, len, paint('#4a2f1f', 0.95), 0, 0, 0, 'x', 9);
  for (const e of [-1, 1]) drum(s, r * 0.86, 0.003, paint('#8a5a34', 0.9), (e * len) / 2, 0, 0, 'x', 9);
}

export function esterForno({ g: root, w, d, h, floorHeight }: Piece) {
  const stone = vulcan(), iron = paint('#54575a', 0.5), dark = blackMetal(), black = paint('#131415', 0.8);
  const g = sub(root); g.scale.set(w / W, h / H, d / D);

  // the glass plate it stands on, straight along the wall and round in front; 8 mm of it shows over a floor area (1 cm)
  const P = 0.43, plate = new THREE.Shape();
  plate.moveTo(-P, -FRONT); plate.lineTo(P, -FRONT); plate.lineTo(P, 0.02); plate.absarc(0, 0.02, P, 0, Math.PI, false); plate.closePath();
  slab(g, plate, 0.018, glassDark(), 0, 0.002, { curve: 48 });

  // stone down both sides, each side a panel behind and a pillar in front whose corner is cut off, in two lengths
  const y0 = 0.02, seam = 0.68;
  for (const s of [-1, 1]) {
    const shape = (pts: [number, number][]) => new THREE.Shape((s > 0 ? pts : [...pts].reverse()).map(([x, z]) => new THREE.Vector2(s * x, z)));
    const rear = shape([[0.225, -FRONT + 0.008], [W / 2, -FRONT + 0.008], [W / 2, -0.055], [0.225, -0.055]]);
    const pillar = shape([[0.225, -0.025], [W / 2, -0.025], [W / 2, 0.092], [0.205, 0.183], [0.1935, 0.176], [0.1935, 0.1]]);
    for (const p of [rear, pillar]) { slab(g, p, seam - y0 - 0.0008, stone, y0, 0.003); slab(g, p, H - seam - 0.0008, stone, seam + 0.0008, 0.003); }
    // the steel strip between them, with slots for the air at both ends
    board(g, 0.03, H - y0 - 0.012, 0.03, dark, s * (W / 2 - 0.023), y0, -0.04, 'y', 0.001);
    for (const y of [0.05, 0.072, 0.094, 1.196, 1.218, 1.24]) board(g, 0.0012, 0.011, 0.009, black, s * (W / 2 - 0.0078), y, -0.04, 'y', 0.0004);
  }
  board(g, 0.46, H - 0.04, 0.01, dark, 0, 0.02, -FRONT + 0.006, 'y');
  // under the stone: a plinth, and the iron top the pipe comes out of
  board(g, 0.45, 0.03, 0.37, black, 0, 0.008, -0.035);
  board(g, 0.45, 0.012, 0.36, iron, 0, H - 0.026, -0.04, 'x', 0.002);
  bent(g, -0.19, 0.19, 1.2, H, 0.05, stone);

  // the front: a dark frame behind, then oven door, fire door and drawer with a gap round each
  const OVEN = [0.862, 1.192] as const, FIRE = [0.33, 0.852] as const;
  const ow: Box4 = [-0.122, 0.122, 0.93, 1.135], fw: Box4 = [-0.122, 0.122, 0.452, 0.8];
  bent(g, -0.193, 0.193, 0.03, 1.21, 0.01, black, { back: 0.022, holes: [[-0.13, 0.13, 0.915, 1.15], [-0.13, 0.13, 0.42, 0.81]] });
  for (const [[a, b], hole] of [[OVEN, ow], [FIRE, fw]] as const) {
    bent(g, -HALF, HALF, a, b, 0.02, iron, { holes: [hole] });
    // the glass of its window
    const pane = surfaceGeo(14, 1, (u, v) => { const x = -0.13 + u * 0.26; return [x, hole[2] - 0.006 + v * (hole[3] - hole[2] + 0.012), bow(x) - 0.013]; }, [1, 1]);
    add(g, pane, glass('#4a4542', 0.16)).renderOrder = 2;
    // the handle on the left: a steel grip on a black hinge
    const x = -0.166, top = a === OVEN[0] ? 1.045 : 0.6, z = bow(x) + 0.026;
    bar(g, [[x, top - 0.165, z], [x, top, z]], 0.0085, paint('#9a9da0', 0.32), { round: 14 });
    for (const y of [top - 0.012, top - 0.153]) rod(g, [x, y, z], [x, y, bow(x) - 0.006], 0.005, dark);
    drum(g, 0.012, 0.012, dark, x, top - 0.012, bow(x) + 0.004, 'z', 20);
  }
  bent(g, -HALF, HALF, 0.024, 0.32, 0.018, iron);
  bent(g, -0.022, 0.022, 0.286, 0.292, 0.0015, metal('#b9bdc0', 0.35), { back: -0.0015 });

  // the oven: racks at the sides, a grille, and the roast
  const enamel = paint('#2b2624', 0.35), wire = metal('#aeb2b5', 0.3), oy = 0.915;
  hollow(g, 0.268, oy, 1.153, -0.14, 0.198, enamel);
  for (const s of [-1, 1]) for (const y of [0.94, 1.0, 1.06]) rod(g, [s * 0.13, y, -0.12], [s * 0.13, y, 0.17], 0.002, wire);
  for (let i = 0; i <= 12; i++) rod(g, [-0.126 + i * 0.021, oy + 0.026, -0.12], [-0.126 + i * 0.021, oy + 0.026, 0.17], 0.0013, wire);
  for (const z of [-0.12, 0.17]) rod(g, [-0.128, oy + 0.026, z], [0.128, oy + 0.026, z], 0.002, wire);
  roast(g, oy + 0.028, 0.085);

  // the fire: pale firebricks, logs on a bed of embers behind an iron lip, and two sheets of flames
  hollow(g, 0.292, 0.42, 0.812, -0.12, 0.196, paint('#b98a5c', 0.9));
  loft(g, [{ y: 0, w: 0.27, d: 0.25 }, { y: 0.02, w: 0.2, d: 0.17 }], embers(), 0, 0.42, 0.04, { n: 3 });
  log(g, -0.01, 0.455, 0.1, 0.22, 0.026, 0.12, 0.04); log(g, 0.012, 0.458, 0.02, 0.23, 0.029, -0.18, -0.05); log(g, 0, 0.503, 0.06, 0.2, 0.025, 0.5, 0.16);
  bent(g, -0.13, 0.13, 0.42, 0.476, 0.006, dark, { back: 0.034 });
  for (const [z, k] of [[0.005, 1], [0.08, 0.8]]) add(g, new THREE.PlaneGeometry(0.27 * k, 0.34 * k), flames(), 0, 0.445 + 0.17 * k, z).renderOrder = 1;

  // the pipe, with its collar, up to the ceiling; above that it is a chimney (chimneys.ts), which counts on this 2 cm
  const pipe = paint('#3f4143', 0.42), end = PLAN.on ? h + 0.05 : Math.max(h + 0.1, floorHeight), z = -0.02;
  disc(root, PIPE, end - h + 0.02, pipe, 0, h - 0.02, z, 36);
  disc(root, PIPE + 0.012, 0.022, iron, 0, h - 0.016, z, 36);
  if (!PLAN.on) disc(root, PIPE + 0.045, 0.01, paint('#3f4143', 0.42), 0, floorHeight - 0.01, z, 36);
}
