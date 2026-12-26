// 3D models of the products in shop-home.ts, by kind: built here after their photos and sizes, from the same parts
// as the app's own lamps and shelves (furn/). Nothing is copied from the shops.

import * as THREE from 'three';
import { boardsOf } from './surfaces';
import { bulgeVase, groovedVase, palm, ropeBasket, stick, strelitzia } from './furn/accessories';
import { shadeRing } from './furn/decor';
import {
  add, ball, bar, blackMetal, board, brass, ceramic, chrome, disc, drum, enamel, glass, glow, loft, marble, metal, opal, paint, rod, shade, stoneware, sub, surfaceGeo, turned, wicker, wood, type Mat,
} from './furn/kit';
import { angledLamp, cable, donut, flowerpot, hangs, jarLamp, pleats, sheet, spot, spotRow, trumpet, linearPendant } from './furn/lights';
import { sunsetArc } from './furn/hammock';
import { esterForno } from './furn/oven-stove';
import { SUNSET_ARC } from './hammock';
import { bookshelf } from './furn/living';
import { elevation, type Piece } from './furn/piece';
import { cubeShelf, ladderShelf, ledge, onLedge, onShelf, trayOnLegs, trolley } from './furn/shelving';
import { clock, framed, roundMirror, tallMirror } from './furn/wallpieces';
import { bowl, stack } from './furn/decor';

const white = () => paint('#f2f1ee', 0.45);
const matt = () => paint('#f1efe9', 0.6);
const at = (p: Piece) => sub(p.g, 0, elevation(p.f), 0);
/** Middle of a round or hung-up piece, at its back. */
const onWall = (p: Piece) => sub(p.g, 0, elevation(p.f) + p.h / 2, -p.d / 2);

/** Three bamboo drums, each a little wider than the one above it. */
function sinnerlig(p: Piece) {
  const { g, w, h } = p, y = hangs(p), R = w / 2, m = wicker();
  [[0, 0.36, 1], [0.34, 0.34, 0.8], [0.66, 0.34, 0.58]].forEach(([t, k, r]) => {
    sheet(g, [[R * r, 0], [R * r * 0.98, h * k]], m, 0, y + h * t, 0);
    for (const e of [0, 1]) add(g, new THREE.TorusGeometry(R * r * (e ? 0.98 : 1) - 0.002, 0.003, 6, 48), wood('oak'), 0, y + h * (t + k * e), 0, Math.PI / 2);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; add(g, new THREE.CylinderGeometry(0.0016, 0.0016, h * k, 5, 1, true), wood('light'), Math.cos(a) * R * r, y + h * (t + k / 2), Math.sin(a) * R * r); }
  });
  ball(g, 0.03, glow('#ffdfa6', 1.6), 0, y + h * 0.4, 0);
  cable(g, 0, y + h, 0, p.floorHeight, paint('#f0ede6'), white());
}
/** Reflectors one over the other, as wide as the diameter, seen from the outside. */
function ph5(p: Piece) {
  const { g, w, h, floorHeight: H } = p, y = hangs(p), R = w / 2, m = matt(), blue = paint('#8d9fb5', 0.6), rose = paint('#a8655a', 0.6);
  const cap = (r0: number, y0: number, r1: number, y1: number, k: number, c: Mat) => sheet(g, [...Array(12).keys()].map((i): [number, number] => { const t = i / 11; return [R * (r0 + (r1 - r0) * t), y + h * (y0 + (y1 - y0) * t ** k)]; }), c);
  cap(0.2, 0.96, 0.52, 0.72, 2.4, m); cap(0.4, 0.74, 1, 0.34, 2.6, m); cap(0.995, 0.345, 0.93, 0.3, 1, m); cap(0.2, 0.5, 0.56, 0.3, 1.8, blue); cap(0.3, 0.3, 0.62, 0.1, 2.2, m); cap(0.14, 0.12, 0.42, 0, 2, m);
  cap(0.05, 0.62, 0.24, 0.52, 1.6, rose);
  ball(g, R * 0.16, glow('#ffdfa6', 1.7), 0, y + h * 0.3, 0);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.4, P = (r: number, t: number) => [Math.cos(a) * R * r, y + h * t, Math.sin(a) * R * r]; bar(g, [P(0.3, 0.9), P(0.5, 0.6), P(0.44, 0.02)], 0.0035, m, { seg: 10, round: 6 }); }
  turned(g, [[0, h * 0.94], [R * 0.2, h * 0.94], [R * 0.17, h * 0.99], [0.008, h], [0, h]], m, 0, y, 0, 32);
  cable(g, 0, y + h, 0, H, paint('#f0ede6'), m);
}
function bubble(p: Piece) {
  const { g, w, h } = p, y = hangs(p), m = opal('#f4ecdc'), wire = paint('#cfc3a8', 0.7);
  const b = add(g, new THREE.SphereGeometry(w / 2, 48, 32), m, 0, y + h / 2, 0); b.scale.y = h / w;
  for (let i = 0; i < 12; i++) { const t = add(g, new THREE.TorusGeometry(w / 2 + 0.0006, 0.0011, 4, 56), wire, 0, y + h / 2, 0, 0, (i / 12) * Math.PI, 0); t.scale.y = h / w; }
  for (const e of [0, 1]) disc(g, w * 0.12, 0.004, chrome(), 0, y + e * h - (e ? 0.004 : 0), 0, 32);
  cable(g, 0, y + h, 0, p.floorHeight, paint('#e9e5db'), chrome());
}
/** Wavy outline drawn up into a glass. */
function aalto(p: Piece) {
  const g = at(p), { w, d, h } = p, m = glass('#d3e4e2', 0.32), R = (a: number) => 0.8 + 0.2 * Math.cos(a * 3 + 0.5) + 0.07 * Math.sin(a * 2 + 1.2);
  const ring = (u: number, k: number): [number, number] => { const a = -u * Math.PI * 2, q = R(a) * k * 0.94; return [Math.cos(a) * q * w / 2, Math.sin(a) * q * d / 2]; };
  add(g, surfaceGeo(72, 4, (u, v) => { const [x, z] = ring(u, 0.92 + 0.08 * v); return [x, v * h, z]; }), m);
  add(g, surfaceGeo(72, 4, (u, v) => { const [x, z] = ring(1 - u, 0.86 + 0.08 * v); return [x, 0.012 + v * (h - 0.012), z]; }), m);
  add(g, surfaceGeo(72, 1, (u, v) => { const [x, z] = ring(u, v * 0.92); return [x, 0.008, z]; }), glass('#c4dad8', 0.55));
  add(g, surfaceGeo(72, 1, (u, v) => { const [x, z] = ring(u, 0.94 + v * 0.06); return [x, h, z]; }), glass('#e8f3f2', 0.7));
}
/** Jointed wooden monkey, sitting with its arms up. */
function monkey(p: Piece) {
  const g = at(p), k = p.h / 0.2, m = wood('walnut'), pale = wood('light');
  const c = sub(g); c.scale.setScalar(k);
  loft(c, [{ y: 0.012, w: 0.03, d: 0.03 }, { y: 0.02, w: 0.05, d: 0.046 }, { y: 0.05, w: 0.056, d: 0.05 }, { y: 0.085, w: 0.046, d: 0.042 }, { y: 0.098, w: 0.024, d: 0.024 }], m, 0, 0, 0, { n: 2, seg: 32 });
  const belly = add(c, new THREE.SphereGeometry(0.02, 20, 14), pale, 0, 0.052, 0.012); belly.scale.set(1, 1.35, 0.75);
  const head = add(c, new THREE.SphereGeometry(0.027, 28, 20), m, 0, 0.122, 0); head.scale.set(1, 1, 0.95);
  const face = add(c, new THREE.SphereGeometry(0.018, 24, 16), pale, 0, 0.117, 0.013); face.scale.set(1.05, 0.95, 0.85);
  for (const s of [-1, 1]) {
    drum(c, 0.0105, 0.006, pale, s * 0.029, 0.126, 0, 'z', 20); ball(c, 0.0026, paint('#161616', 0.2), s * 0.0095, 0.129, 0.0225);
    bar(c, [[s * 0.024, 0.09, 0], [s * 0.052, 0.1, 0.002], [s * 0.062, 0.14, 0.004], [s * 0.052, 0.182, 0.004]], (t) => 0.0085 - t * 0.002, m, { seg: 16, round: 9 });
    const hand = add(c, new THREE.SphereGeometry(0.0095, 14, 10), pale, s * 0.049, 0.189, 0.004); hand.scale.set(1.1, 1.15, 0.7);
    bar(c, [[s * 0.018, 0.025, 0.012], [s * 0.034, 0.022, 0.034], [s * 0.038, 0.011, 0.04]], 0.0088, m, { seg: 12, round: 9 });
    const foot = add(c, new THREE.SphereGeometry(0.0115, 14, 10), pale, s * 0.038, 0.0075, 0.043); foot.scale.set(0.9, 0.62, 1.1);
  }
}
/** Wavy tiers of white cloth. */
function wavy(p: Piece) {
  const { g, w, h, floorHeight: H } = p, y = hangs(p), R = w / 2;
  [[0, 1], [0.34, 0.8], [0.66, 0.6]].forEach(([t, r]) => pleats(g, y + h * t, h * 0.36, (v) => R * r * (0.97 - v * 0.05), '#f6f1e6', 26, 0.03));
  for (const [t, r] of [[0.36, 0.86], [0.7, 0.7]]) sheet(g, [[R * r * 0.6, 0], [R * r, 0]], shade('#f6f1e6'), 0, y + h * t, 0);
  ball(g, 0.035, glow('#ffdfa6', 1.6), 0, y + h * 0.4, 0);
  cable(g, 0, y + h, 0, H, paint('#e9e5db'), brass());
}
const flower = (p: Piece, y: number) => flowerpot(p.g, 0.115, y, matt());
const mirror80 = (p: Piece) => { const g = onWall(p), R = p.w / 2, d = p.d; roundMirror(g, R, R, d * 0.35, wood('walnut'), 0.012); sheet(g, [[R, 0], [R, d]], wood('walnut'), 0, 0, 0).rotation.x = Math.PI / 2; add(g, new THREE.TorusGeometry(R - 0.004, 0.0045, 8, 72), wood('walnut'), 0, 0, d - 0.0045); };
const rodalm = (frame: () => Mat, k: number) => (p: Piece) => framed(sub(p.g, 0, elevation(p.f), -p.d / 2), p.w, p.h, 0.014, frame(), p.f.motif ?? k, 0, p.d);

const BUILD: Record<string, (p: Piece) => void> = {
  's-lanordica-ester-forno-evo-vulcan': esterForno, [SUNSET_ARC]: sunsetArc,
  's-ikea-billy-oak': bookshelf,
  's-ikea-kallax-77x147-white': cubeShelf,
  's-ikea-mosslanda-115-white': (p) => { const g = at(p); ledge(g, p.w, p.d, p.h, white()); onLedge(g, p.w, p.d, 0.014); },
  's-ikea-lack-110-white': (p) => { const g = at(p); board(g, p.w, p.h, p.d, white(), 0, 0, 0, 'x', 0.002); onShelf(g, p.w, p.d, p.h); },
  's-ikea-stockholm-mirror-60': mirror80, 's-ikea-stockholm-mirror-80': mirror80,
  's-ikea-lindbyn-mirror-110': (p) => roundMirror(onWall(p), p.w / 2, p.w / 2, p.d, blackMetal(), 0.016),
  's-ikea-lindbyn-mirror-60x170': (p) => tallMirror(sub(p.g, 0, elevation(p.f), -p.d / 2), p.w, p.h, p.d, brass(), true),
  's-ikea-fado': (p) => { const g = at(p), R = p.w / 2, m = opal('#f6f3ec'); sheet(g, [...Array(20).keys()].map((i): [number, number] => { const a = 0.55 + (i / 19) * (Math.PI - 0.55); return [Math.sin(a) * R, p.h - R * 0.96 + -Math.cos(a) * R * 0.96]; }), m, 0, 0, 0); disc(g, R * 0.52, 0.012, white(), 0, 0, 0, 40); ball(g, 0.03, glow('#ffdfa6', 1.6), 0, p.h * 0.5, 0); },
  's-ikea-blidvader-50': (p) => jarLamp(at(p), p.h, p.w / 2, stoneware('#e3d9c6', 0), '#e6d8bf'),
  's-ikea-varmblixt': (p) => { const g = at(p); donut(g, p.w / 2, p.w * 0.17, p.w / 2, 0, opal('#f7f4ee')); board(g, 0.1, 0.012, p.d * 0.8, white(), 0, 0, 0, 'x', 0.004); },
  's-ikea-arstid-floor': (p) => {
    const { g, w, h } = p; turned(g, [[0, 0], [0.135, 0], [0.135, 0.008], [0.05, 0.022], [0.012, 0.034], [0, 0.034]], brass(), 0, 0, 0, 44); rod(g, [0, 0.03, 0], [0, h - 0.04, 0], 0.008, brass());
    pleats(g, h - 0.27, 0.25, (t) => (w / 2) * (1 - 0.42 * t), '#f6f0e2', 60, 0.018); ball(g, 0.012, brass(), 0, h - 0.012, 0); ball(g, 0.032, glow('#ffdfa6', 1.6), 0, h - 0.17, 0); rod(g, [0.05, h - 0.18, 0], [0.05, h - 0.42, 0], 0.0012, brass()); ball(g, 0.007, brass(), 0.05, h - 0.42, 0);
  },
  's-ikea-stockholm-2025-floor': (p) => {
    const { g, w, h } = p; board(g, 0.24, 0.035, 0.24, marble(), 0, 0, 0, 'x', 0.006); rod(g, [0, 0.03, 0], [0, h - 0.01, 0], 0.0065, brass()); ball(g, 0.011, brass(), 0, h - 0.011, 0);
    shadeRing(g, 0, h - 0.27, 0, w / 2 - 0.01, w / 2, 0.2, '#f6f0e2');
  },
  's-ikea-okensand-floor': (p) => {
    const { g, w, h } = p, R = w / 2, y = 0.52, m = wood('light');
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; rod(g, [Math.cos(a) * R * 0.98, 0, Math.sin(a) * R * 0.98], [Math.cos(a) * R * 0.5, y + 0.03, Math.sin(a) * R * 0.5], 0.01, m, 0.013); }
    disc(g, R * 0.62, 0.02, m, 0, y - 0.01, 0, 44); pleats(g, y, h - y, (t) => R * (0.98 - 0.3 * t), '#f6f1e6', 52, 0.02); ball(g, 0.035, glow('#ffdfa6', 1.6), 0, y + 0.3, 0);
  },
  's-ikea-stockholm-2025-pendant': wavy,
  's-ikea-sinnerlig': sinnerlig,
  's-ikea-nymane-spot-1': (p) => { const y = hangs(p); disc(p.g, p.w / 2, 0.02, white(), 0, y + p.h - 0.02, 0); rod(p.g, [0, y + p.h - 0.04, 0], [0, y + p.h - 0.01, 0], 0.007, white()); spot(p.g, 0.03, p.h - 0.04, white(), 0, y + p.h - 0.036, 0, 0.4, 0.3); },
  's-ikea-nymane-spots-4': (p) => spotRow(p.g, p.w, p.d * 1.3, p.h, hangs(p), 4, paint('#3c3f43', 0.45)),
  's-ikea-bave-track-3': (p) => spotRow(p.g, p.w, p.d, p.h, hangs(p), 3, white()),
  's-ikea-mittled-60': (p) => { const g = at(p); board(g, p.w, p.h * 0.55, p.d, white(), 0, p.h * 0.45, 0, 'x', 0.002); board(g, p.w - 0.02, p.h * 0.45, p.d * 0.7, glow('#ffdca2', 1.7), 0, 0, 0, 'x', 0.002); },
  's-ikea-gladom': (p) => { trayOnLegs(p.g, p.w / 2, p.h, paint('#3a463f', 0.5)); stack(p.g, -0.05, p.h - 0.026, 0.03, 2, 35, 0.19, 0.14); },
  's-ikea-raskog-white': trolley,
  's-ikea-skogssvala': (p) => {
    const g = sub(p.g, 0, elevation(p.f), -p.d / 2), s = p.w; loft(g, [{ y: 0, w: s, d: s }, { y: p.d * 0.9, w: s, d: s }, { y: p.d, w: s * 0.96, d: s * 0.96 }], wood('oak'), 0, s / 2, 0, { n: 5, seg: 48 }).rotation.x = Math.PI / 2;
    clock(sub(g, 0, s / 2, p.d * 0.93), s * 0.4, 0.008, brass(), '#d8b368', '#2b2622');
  },
  's-ikea-stockholm-2025-bowl': (p) => { const g = at(p); turned(g, [[0, 0], [p.w * 0.3, 0], [p.w / 2, 0.012], [p.w / 2 - 0.003, 0.014], [p.w * 0.28, 0.004], [0, 0.004]], brass(), 0, 0, 0, 48); bowl(g, p.w * 0.33, p.h - 0.006, brass(), 0, 0.005, 0); },
  's-ikea-snidad': (p) => ropeBasket(p.g, p.w * 0.94, p.d * 0.94, p.h * 0.88, wicker(), 2),
  's-ikea-tating': (p) => ropeBasket(p.g, p.w, p.d, p.h, wicker(), 5),
  's-ikea-rodalm-50x70-oak': rodalm(() => wood('oak'), 0), 's-ikea-rodalm-70x100-black': rodalm(() => paint('#26272a', 0.5), 5),
  's-ikea-fulltalig': (p) => { const g = at(p); [[-0.3, 1, 0.1], [0.04, 0.8, -0.16], [0.33, 0.62, 0.16]].forEach(([x, k, z]) => stick(g, x * p.w, z * p.d, p.h * k, 0.036, brass())); },
  's-ikea-parlhagg': (p) => bulgeVase(at(p), p.w / 2, p.h, stoneware('#d8c8ae', 0)),
  's-ikea-fejka-strelitzia': strelitzia, 's-ikea-fejka-kentia': palm, 's-ikea-fejka-areca': palm,

  's-string-pocket-oak-white': (p) => ladderShelf(at(p), p.w, p.d, p.h, [0.06, 0.24, 0.42], wood('oak'), white(), !!p.f.bare, p.w),
  's-string-living-room-a-oak-white': (p) => ladderShelf(p.g, p.w, p.d, p.h, boardsOf(p.f), wood('oak'), white(), !!p.f.bare),
  's-tradition-flowerpot-vp1-white': (p) => { const y = hangs(p); flower(p, y - 0.03); turned(p.g, [[0.03, 0], [0.026, 0.03], [0, 0.034]], chrome(), 0, y + p.h - 0.012, 0, 28); cable(p.g, 0, y + p.h, 0, p.floorHeight, paint('#f0ede6'), matt()); },
  's-tradition-flowerpot-vp3-white': (p) => { const g = at(p); turned(g, [[0, 0], [0.085, 0], [0.083, 0.02], [0.06, 0.05], [0.012, 0.068], [0, 0.068]], matt(), 0, 0, 0, 44); rod(g, [0, 0.06, 0], [0, p.h - 0.06, 0], 0.007, matt()); flower({ ...p, g: g as THREE.Group }, p.h - 0.16); },
  's-tradition-flowerpot-vp8-white': (p) => {
    const g = at(p), z = p.d / 2 - 0.115, zb = -p.d / 2; const b = disc(g, 0.055, 0.02, matt(), 0, 0.06, zb, 40); b.rotation.x = Math.PI / 2;
    bar(g, [[0, 0.06, zb + 0.015], [0, 0.062, z - 0.06], [0, 0.1, z - 0.005], [0, p.h - 0.06, z]], 0.007, matt(), { seg: 26 }); flower({ ...p, g: sub(g, 0, 0, z) }, p.h - 0.16);
  },
  's-louis-poulsen-ph5-white': ph5,
  's-louis-poulsen-aj-floor-black': (p) => angledLamp(p.g, p.w, p.h, paint('#26272a', 0.42)),
  's-louis-poulsen-panthella-320-white': (p) => { const m = opal('#f5f2eb'); trumpet(at(p), p.h, p.w / 2, m, enamel('#f3f1ec', 0.3)); },
  's-hay-nelson-ball-s': bubble,
  's-muuto-linear-black': linearPendant,
  's-arne-jacobsen-city-hall-21': (p) => clock(onWall(p), p.w / 2, p.d, white(), '#f8f6f0', '#26272a', 'blocks'),
  's-arne-jacobsen-station-21': (p) => clock(onWall(p), p.w / 2, p.d, white(), '#f8f6f0', '#26272a', 'numbers'),
  's-muuto-framed-mirror-59x44-grey': (p) => tallMirror(sub(p.g, 0, elevation(p.f), -p.d / 2), p.w, p.h, p.d, metal('#8b8e8f', 0.45), false),
  's-kahler-hammershoi-vase-25': (p) => groovedVase(at(p), p.w / 2, p.h, ceramic('#f3f1ec')),
  's-iittala-aalto-vase-16': aalto,
  's-kay-bojesen-monkey-small': monkey,
};
export const buildShopHome = (kind: string) => BUILD[kind];
