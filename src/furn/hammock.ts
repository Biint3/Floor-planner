// The hammock chair: a cotton cloth gathered on cords at both sides, hung from a wooden bar, with two cushions.
// Shape and sizes after the photos and the size drawing of the Sunset Arc hammock (Decorum & Co): 107 cm from the
// loop down to the seat, the bar 79 cm over the seat, 80 cm between the knots.

import * as THREE from 'three';
import { SUNSET_STRIPES } from '../hammock';
import { applyPbr } from '../pbr';
import { pillow, STYLING } from './decor';
import { add, bar, disc, drum, fabric, noise, picture, skin, steel, sub, surfaceGeo, tint, turned, wood, type Mat, type Parent } from './kit';
import { elevation, PLAN, type Piece } from './piece';

type P3 = [number, number, number];
const BAR = 0.79, KNOT = 0.4, APEX = 1.0, TOP = 1.07, CORDS = 14;

/** Points along the cloth from the front edge (0), over the seat and up the back (1): z and y. */
const spline = (pts: [number, number][]) => new THREE.SplineCurve(pts.map(([z, y]) => new THREE.Vector2(z, y)));
const MIDDLE = spline([[0.32, 0.115], [0.29, 0.045], [0.15, 0.004], [-0.01, 0.018], [-0.14, 0.1], [-0.225, 0.215], [-0.29, 0.32], [-0.335, 0.385]]);
const SIDE = spline([[0.28, 0.245], [0.225, 0.262], [0.12, 0.275], [0.005, 0.285], [-0.1, 0.315], [-0.19, 0.375], [-0.27, 0.455], [-0.325, 0.53]]);
const halfWidth = (v: number) => 0.285 + 0.035 * Math.sin(Math.PI * Math.min(1, v * 1.25)) - 0.035 * v * v;

/** The cloth at u (-1 left, 1 right) and v (0 front, 1 top of the back). */
function clothAt(u: number, v: number): P3 {
  const a = Math.abs(u), q = (a * Math.PI) / 2, m = MIDDLE.getPoint(v), e = SIDE.getPoint(v), up = 1 - Math.cos(q);
  // pulled together where a cord takes it, and loose in between: folds that run out into the seat
  const pull = Math.cos(2 * Math.PI * (v * CORDS - 0.5)), near = a ** 5;
  const wave = pull * near, soft = noise(u * 3.1, v * 6.3) * 0.011 + noise(u * 7, v * 15, 2.1) * 0.004;
  return [
    Math.sign(u) * (halfWidth(v) * Math.sin(q) ** 0.9 - 0.013 * wave),
    m.y + (e.y - m.y) * up + 0.016 * pull * a ** 14 + soft * (1 - near),
    m.x + (e.x - m.x) * up + soft * 0.8,
  ];
}

const madeStripes = new Map<string, Mat>();
/** Cotton woven in broad stripes that run from side to side. */
function striped(colors: string[], wide = 0.056): Mat {
  const key = `stripes${colors.join('')}${wide}`, had = madeStripes.get(key);
  if (had) return had;
  const W = 128, H = 1024;
  const m = picture(key, W, H, (g) => {
    colors.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (i * H) / colors.length, W, H / colors.length + 1); });
    // threads: each row and column a little lighter or darker
    for (let y = 0; y < H; y += 2) { g.fillStyle = `rgba(${y % 4 ? '255,255,255' : '0,0,0'},${0.03 + 0.06 * Math.abs(noise(y * 0.37, 1.7))})`; g.fillRect(0, y, W, 1); }
    for (let x = 0; x < W; x += 2) { g.fillStyle = `rgba(${x % 4 ? '255,255,255' : '0,0,0'},0.05)`; g.fillRect(x, 0, 1, H); }
  }, { roughness: 0.95, side: THREE.DoubleSide });
  const t = m.map!;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 0.1, 1 / (wide * colors.length)); t.anisotropy = 8;
  applyPbr(m, 'linen', { ownPicture: true });
  madeStripes.set(key, m);
  return m;
}

/** Two strands laid round each other along a line. */
function rope(g: Parent, pts: number[][], m: Mat, r = 0.0052) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), L = c.getLength(), n = Math.max(6, Math.ceil(L * 60));
  const fr = c.computeFrenetFrames(n, false);
  for (const s of [0, Math.PI]) {
    const line = [...Array(n + 1).keys()].map((i) => {
      const a = s + ((i / n) * L * Math.PI * 2) / 0.065;
      return c.getPointAt(i / n).addScaledVector(fr.normals[i], Math.cos(a) * r * 0.62).addScaledVector(fr.binormals[i], Math.sin(a) * r * 0.62);
    });
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), n, r, 5), m);
  }
}

function build(p: Piece, cloth: Mat, cord: Mat, cushions: [Mat, Mat]) {
  const z = elevation(p.f), g = sub(p.g, 0, z, 0), k = p.h / TOP;
  g.scale.set(p.w / 0.86, k, p.d / 0.7);
  add(g, surfaceGeo(44, CORDS * 6, (u, v) => clothAt(u * 2 - 1, v), [0.95, 0.8]), cloth);
  // hems along the front and the top of the back
  for (const v of [0, 1]) bar(g, [...Array(17).keys()].map((i) => clothAt(-1 + i / 8, v)), 0.0042, cloth, { seg: 32, round: 6 });

  const pole = wood('light');
  drum(g, 0.0145, 0.86, pole, 0, BAR, 0, 'x', 24);
  for (const s of [-1, 1]) {
    const x = s * KNOT, neck = BAR - 0.075;
    for (let i = 0; i < CORDS; i++) {
      const [ex, ey, ez] = clothAt(s, (i + 0.5) / CORDS), t = (i + 0.5) / CORDS - 0.5, x0 = x + Math.sin(i * 2.4) * 0.006;
      const at = (q: number): P3 => [x0 + (ex - x0) * q, neck + (ey - neck) * q - Math.sin(Math.PI * q) * 0.006, -t * 0.02 + (ez + t * 0.02) * q];
      add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.35, 0.7, 1.02].map((q) => new THREE.Vector3(...at(q)))), 5, 0.0031, 5), cord);
      // the loop of cloth that the cord goes through
      add(g, new THREE.TorusGeometry(0.0062, 0.0026, 5, 10), cord, ex, ey - 0.002, ez, 0, i % 2 ? 0.5 : -0.4);
    }
    // the cords come together, are wound round, and go over the bar
    turned(g, [[0.006, -0.012], [0.013, 0], [0.0145, 0.02], [0.012, 0.035], [0.0145, 0.05], [0.012, 0.064], [0.006, 0.07]], cord, x, neck, 0, 16);
    for (let i = 0; i < 4; i++) add(g, new THREE.TorusGeometry(0.0195, 0.0058, 8, 22), cord, x + (i - 1.5) * 0.0095, BAR, 0, 0, Math.PI / 2 + (i % 2 ? 0.12 : -0.1));
    // a free end hangs down beside the knot
    bar(g, [[x + s * 0.022, BAR + 0.012, 0.012], [x + s * 0.034, BAR - 0.01, 0.017], [x + s * 0.03, BAR - 0.045, 0.014]], 0.0045, cord, { seg: 8, round: 6 });
    rope(g, [[x, BAR + 0.018, 0], [x * 0.5, (BAR + APEX) / 2 + 0.004, 0], [s * 0.008, APEX, 0]], cord);
  }
  // the knot in the middle and the loop over it
  turned(g, [[0.004, -0.014], [0.014, -0.008], [0.018, 0.004], [0.014, 0.014], [0.006, 0.019]], cord, 0, APEX, 0, 16);
  bar(g, [[0.005, APEX + 0.01, 0], [0.013, APEX + 0.036, 0], [0, TOP - 0.006, 0], [-0.013, APEX + 0.036, 0], [-0.005, APEX + 0.01, 0]], 0.0062, cord, { seg: 22, round: 8 });

  if (STYLING.on) {
    pillow(g, 0.33, 0.34, 0.08, cushions[0], 0, -0.078, 0.1, -Math.PI / 2 + 0.06, 0, 3);
    pillow(g, 0.33, 0.34, 0.08, cushions[1], 0, 0.115, -0.165, -0.56, 0.05, 5);
  }

  // the cord up to the hook in the ceiling or under the beam; from above one would only see its end
  const hook = p.floorHeight - (p.f.hook ?? 0), from = z + TOP * k - 0.012;
  if (PLAN.on || hook - from < 0.03) return;
  const m = steel(), eye = hook - 0.034;
  disc(p.g, 0.024, 0.005, m, 0, hook - 0.005, 0, 28);
  disc(p.g, 0.005, 0.02, m, 0, hook - 0.022, 0, 12);
  add(p.g, new THREE.TorusGeometry(0.014, 0.0035, 8, 24), m, 0, eye, 0);
  if (eye - from > 0.05) {
    rope(p.g, [[0, from, 0], [0.0015, (from + eye) / 2, 0], [0, eye - 0.016, 0]], cord);
    for (const y of [from + 0.012, eye - 0.03]) turned(p.g, [[0.005, -0.016], [0.013, -0.008], [0.0145, 0.002], [0.012, 0.012], [0.005, 0.018]], cord, 0, y, 0, 14);
  }
}

export function hammockChair(p: Piece) {
  const cloth = skin(() => fabric('#e3d8c3', 'cotton')), c = p.f.color ?? '#e3d8c3';
  build(p, cloth, fabric('#e9e0cf', 'cotton'), [cloth, fabric(tint(c, 0.25), 'linen')]);
}
export function sunsetArc(p: Piece) {
  const cloth = striped(SUNSET_STRIPES);
  build(p, cloth, fabric('#7d1f38', 'cotton'), [cloth, cloth]);
}
