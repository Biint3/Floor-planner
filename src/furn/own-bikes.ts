// The three bikes modelled after their photos: a Felt AR (aero road), a Scott Speedster Gravel and a Planet X XLS EVO.
// Places are in the pixels of each photo, seen from the right; `Trace` turns them into metres on a bike of the asked size.

import * as THREE from 'three';
import type { BikeSpec, BikeLook } from '../bikes';
import type { SculptName } from './bike-data';
import { anodised, cassette, chain, cog, collar, drawn, hoodRubber, once, pitchRadius, satin, sculptGeo, wheel, write, type P2, type Pulley, type WheelLook } from './bike-parts';
import { add, boxGeo, drum, metal, paint, rod, surfaceGeo, tint, tubeGeo, type Mat, type Parent } from './kit';

type P3 = [number, number, number];
type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** What makes one bike differ from another; all places in photo pixels, sideways measures in metres. */
interface Bike {
  /** Metres per pixel, the middle between the axles and their height, and the size the photo shows. */
  s: number; cx: number; cy: number; wb: number; R: number; frame: number; bar: number;
  /** The part of the photo that the paint covers. */
  art: [number, number, number, number];
  paint: { metal: number; rough: number; coat: number };
  draw: (c: Ctx, side: 1 | -1, colour: string, own: boolean) => void;
  parts: { name: SculptName; m: () => Mat }[];
  rear: P2; front: P2; bb: P2;
  wheel: WheelLook;
  /** Saddle outline from back to nose: x, top, lower edge, half width (m). */
  saddle: [number, number, number, number][]; rails: P2[]; clampAt: P2;
  barPath: [number, number, number][]; barR: number; hood: SculptName; lever: SculptName; leverM: () => Mat;
  crank: SculptName; crankM: () => Mat; armTurn: number; rings: number[]; cassette: number[]; onCog: number;
  mech: SculptName; mechM: () => Mat; jockeys: [P2, P2]; cage: () => Mat; steel: () => Mat;
  frontMech?: P2;
  callipers: [number, number];
  cables: P3[][];
  extra: (g: Parent, at: (x: number, y: number, z?: number) => P3) => void;
}

const flipText = (c: Ctx, x: number, y: number, fn: () => void) => { c.save(); c.translate(x, y); c.rotate(Math.PI); fn(); c.restore(); };
const poly = (c: Ctx, pts: number[]) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
/** For the left side: turns what follows end for end along the line from a to b, so that lettering reads the right way there too. */
function facing(c: Ctx, side: 1 | -1, a: P2, b: P2) {
  if (side > 0) return;
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
  c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); c.rotate(t); c.scale(-1, 1); c.rotate(-t); c.translate(-(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2);
}
/** Text along a line, its baseline from a to b. */
function along(c: Ctx, text: string, a: P2, b: P2, h: number, fill: string, font?: string) {
  c.save(); c.translate(...a); c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); write(c, text, 0, 0, Math.hypot(b[0] - a[0], b[1] - a[1]), h, font, { fill }); c.restore();
}
/** Checked pattern of woven carbon under lacquer. */
function weave(c: Ctx, pts: number[]) {
  c.save(); c.fillStyle = '#232120'; poly(c, pts); c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.clip();
  const xs = pts.filter((_, i) => !(i % 2)), ys = pts.filter((_, i) => i % 2), x0 = Math.min(...xs), y0 = Math.min(...ys);
  for (let y = y0, j = 0; y < Math.max(...ys); y += 9, j++) for (let x = x0, i = 0; x < Math.max(...xs); x += 9, i++) { c.fillStyle = (i + j) % 2 ? '#2d2a28' : ['#1f1d1c', '#272423'][(i * 7 + j * 3) % 2]; c.fillRect(x, y, 9, 9); }
  c.restore();
}
/** Text round a rim or tyre strip, between two angles (degrees, anticlockwise from the front) and two heights (0 at the hub's side, 1 outside). */
const around = (c: Ctx, w: number, h: number, text: string, d0: number, d1: number, v0: number, v1: number, fill: string, font?: string, outward = false) => {
  for (const o of [0, 360]) {
    const x0 = ((d0 + o) / 360) * w, x1 = ((d1 + o) / 360) * w;
    if (outward) flipText(c, x1, v0 * h, () => write(c, text, 0, 0, x1 - x0, (v1 - v0) * h, font, { fill }));
    else write(c, text, x0, v1 * h, x1 - x0, (v1 - v0) * h, font, { fill });
  }
};
const block = (c: Ctx, w: number, h: number, d0: number, d1: number, v0: number, v1: number, fill: string) => { c.fillStyle = fill; for (const o of [0, 360]) c.fillRect(((d0 + o) / 360) * w, v0 * h, ((d1 - d0) / 360) * w, (v1 - v0) * h); };

const black = () => satin('#323337', 0.4), gloss = () => anodised('#2c2d31', 0.24), silver = () => metal('#9d9c98', 0.34), bright = () => metal('#d8d6d0', 0.22);

const FELT: Bike = {
  s: 0.988 / 919, cx: 999.5, cy: 720, wb: 0.988, R: 0.339, frame: 0.56, bar: 0.42,
  art: [500, 260, 1500, 840], paint: { metal: 0.32, rough: 0.3, coat: 1 },
  draw(c, side, colour, own) {
    // bare carbon where the stays meet the seat tube and behind the head tube
    weave(c, [763, 383, 835, 423, 851, 508, 786, 465, 772, 432, 757, 430, 742, 441, 728, 428]);
    weave(c, [1212, 420, 1278, 408, 1290, 404, 1290, 440, 1277, 442, 1262, 436]);
    c.fillStyle = colour;
    if (!own) return;
    c.save(); facing(c, side, [995, 700], [1215, 450]);
    for (const l of [
      [993, 674, 1000, 658, 1047, 610, 1049, 622, 1017, 657, 1019, 667, 1050, 635, 1051, 648, 1021, 681, 1024, 709, 1014, 718, 999, 718],
      [1052, 602, 1104, 546, 1106, 558, 1077, 592, 1077, 602, 1109, 570, 1110, 582, 1080, 617, 1081, 627, 1113, 596, 1115, 606, 1072, 655, 1058, 653],
      [1110, 541, 1132, 516, 1140, 563, 1174, 530, 1176, 541, 1131, 590, 1117, 588],
      [1138, 510, 1212, 432, 1213, 444, 1194, 465, 1200, 500, 1185, 526, 1176, 524, 1171, 490, 1140, 523],
    ]) weave(c, l);
    c.restore();
  },
  parts: [{ name: 'feltPost', m: () => satin('#3a3b3f', 0.46) }, { name: 'feltStem', m: () => satin('#36373b', 0.44) }],
  rear: [540, 720], front: [1459, 720], bb: [920, 775],
  wheel: {
    id: 'reynolds', rim: 0.057, rubber: 0.0225, width: 0.028, spokes: 20, spoke: '#2a2b2e', nipple: '#1b1c1e', rotor: 'black',
    rimArt(c, w, h) {
      const ink = '#121213';
      around(c, w, h, 'REYNOLDS', 37, 141, 0.2, 0.86, ink);
      for (const a of [-16, 166]) around(c, w, h, 'AR58', a, a + 31, 0.24, 0.84, ink, '700'), around(c, w, h, 'c', a + 34, a + 38, 0.42, 0.72, ink, '700');
      block(c, w, h, -96, -85, 0.12, 0.86, ink);
      for (const o of [0, 360]) { const x = ((o - 90.5) / 360) * w, k = w / 360; c.fillStyle = '#4a4744'; poly(c, [x - 3 * k, h * 0.16, x + 4.6 * k, h * 0.52, x + 0.8 * k, h * 0.52, x + 4 * k, h * 0.84, x - 4 * k, h * 0.48, x - 0.6 * k, h * 0.48]); }
      block(c, w, h, -112, -104, 0.4, 0.72, '#d8d5cf'); block(c, w, h, -111, -105.5, 0.22, 0.38, '#151515'); block(c, w, h, -105.6, -104.2, 0.44, 0.66, '#c8322b');
    },
    tyreArt(c, w, h) {
      around(c, w, h, 'CONTINENTAL', -100, -78, 0.36, 0.72, '#e9e7e2', 'italic 900', true);
      around(c, w, h, 'GRAND PRIX', 78, 96, 0.4, 0.7, '#55575b', 'italic 900', true); around(c, w, h, '5000', 66, 74, 0.38, 0.74, '#f0eee8', 'italic 900', true); block(c, w, h, 64.4, 65.6, 0.4, 0.72, '#e08a25');
    },
  },
  saddle: [[617, 101, 105, 0.03], [622, 101.5, 112, 0.052], [645, 104, 122, 0.068], [668, 107, 136, 0.071], [690, 110, 144, 0.066], [712, 111, 141, 0.055], [735, 111, 133, 0.041], [760, 110, 127, 0.03], [790, 108, 122, 0.023], [815, 107.5, 120, 0.021], [832, 110, 121, 0.019], [841, 114, 121.5, 0.013], [844, 118, 121, 0.004]],
  rails: [[646, 121], [660, 134], [672, 145], [690, 150], [740, 148], [764, 146], [780, 138], [794, 126], [806, 120]], clampAt: [722, 150],
  barPath: [[1345, 200, 0.02], [1344, 198, 0.1], [1348, 194, 0.165], [1366, 189, 0.196], [1392, 187, 0.208], [1418, 193, 0.21], [1436, 213, 0.21], [1436, 243, 0.211], [1419, 272, 0.212], [1388, 296, 0.214], [1348, 311, 0.215], [1312, 319, 0.216]],
  barR: 0.0142, hood: 'feltHood', lever: 'feltLever', leverM: gloss,
  crank: 'ultegraCrank', crankM: () => anodised('#343a42', 0.34), armTurn: -2, rings: [52, 36], cassette: [30, 27, 24, 21, 19, 17, 15, 14, 13, 12, 11], onCog: 3,
  mech: 'di2Rear', mechM: () => anodised('#292d33', 0.3), jockeys: [[552, 805], [570, 868]], cage: black, steel: () => metal('#aaa391', 0.36), frontMech: [880, 690],
  callipers: [142, 24],
  cables: [[[545, 703, 0.068], [520, 701, 0.074], [492, 704, 0.078], [476, 718, 0.08], [484, 742, 0.08]], [[1288, 215, 0.02], [1310, 224, 0.03], [1335, 226, 0.04]]],
  extra(g, at) {
    for (const s of [-1, 1]) {
      drum(g, 0.0062, 0.003, black(), ...at(787, 350, s * 0.0155), 'z', 16);
      rod(g, at(756, 222, s * 0.0107), at(783, 325, s * 0.0112), 0.0026, paint('#101113', 0.6));
      add(g, new THREE.TorusGeometry(0.0195, 0.0011, 6, 32), bright(), ...at(722, 152, s * 0.0135)); drum(g, 0.0055, 0.004, bright(), ...at(722, 158, s * 0.0135), 'z', 12);
    }
    const o = add(g, new THREE.CylinderGeometry(0.0085, 0.0085, 0.002, 20), paint('#17181a', 0.5), ...at(1260, 384, 0.0225), Math.PI / 2); o.scale.x = 0.65; o.rotation.z = -0.5;
    // the derailleur's motor and its two flat arms
    const motor = add(g, boxGeo(0.03, 0.026, 0.02, { r: 0.005 }), anodised('#292d33', 0.3), ...at(480, 772, 0.081)); motor.rotation.z = -0.5;
    for (const [z, c] of [[0.088, '#30353c'], [0.074, '#1d2024']] as const) { const p = add(g, boxGeo(0.066, 0.021, 0.0045, { r: 0.002 }), anodised(c, 0.26), ...at(522, 793, z)); p.rotation.z = -0.42; }
    for (const p of [[498, 745], [503, 783], [545, 801]] as P2[]) drum(g, 0.0042, 0.003, bright(), ...at(...p, p[0] === 498 ? 0.0865 : 0.091), 'z', 12);
    // chain catcher and mounts for the bottle cages
    for (const [x, y] of [[1033, 604], [1073, 561], [968, 680], [882, 588], [889, 645]] as P2[]) rod(g, at(x + 8, y + 9), at(x - 1, y - 3), 0.0028, black());
    // flat deck of the handlebar
    const deck = add(g, boxGeo(0.044, 0.02, 0.21, { r: 0.0095 }), satin('#36373b', 0.44), ...at(1345, 201)); deck.rotation.z = 0.12;
  },
};

const SCOTT: Bike = {
  s: 1.045 / 760, cx: 639.5, cy: 469, wb: 1.045, R: 0.356, frame: 0.54, bar: 0.44,
  art: [220, 80, 1060, 550], paint: { metal: 0.34, rough: 0.34, coat: 0.9 },
  draw(c, side, colour, own) {
    if (!own) return;
    const ink = '#1d2012';
    c.save(); facing(c, side, [700, 148], [845, 136]);
    // SCOTT, slanted, on the top tube
    along(c, 'SCOTT', [728, 151], [845, 140.5], 13, ink); c.restore();
    c.save(); facing(c, side, [860, 160], [885, 205]); c.globalAlpha = 0.5; along(c, 'SPEEDSTER', [873, 178], [880, 200], 3.4, ink, '700'); c.restore();
    c.save(); facing(c, side, [930, 300], [985, 420]); c.globalAlpha = 0.35; along(c, 'GRAVEL', [948, 330], [968, 375], 5, ink); c.restore();
    c.fillStyle = tint(colour, -0.3);
  },
  parts: [{ name: 'scottStem', m: () => satin('#3a3b3e', 0.5) }],
  rear: [259.5, 469], front: [1019.5, 469], bb: [574, 526],
  wheel: {
    id: 'gone', rim: 0.0285, rubber: 0.037, width: 0.045, wall: '#b0763c', knobs: true, spokes: 28, spoke: '#8f8d86', nipple: '#d9d3bd', rotor: 'steel',
    rimArt(c, w, h) { c.globalAlpha = 0.6; for (const a of [20, 200, 290]) around(c, w, h, 'SYNCROS', a, a + 22, 0.3, 0.75, '#0f0f10'); c.globalAlpha = 1; block(c, w, h, 0, 360, 0.86, 0.9, '#3c3c3e'); },
    tyreArt(c, w, h) {
      for (const [a, out] of [[90, true], [-90, true]] as const) {
        const ink = '#3b2a18', d = (x: number) => a - x; // read clockwise
        around(c, w, h, 'SCHWALBE', d(-5) , d(-19), 0.32, 0.6, ink, '700', out); around(c, w, h, 'G-ONE', d(15), d(6), 0.32, 0.6, ink, '900', out); around(c, w, h, 'BITE', d(20), d(16.5), 0.38, 0.55, ink, '400', out);
        for (let i = 0; i < 12; i++) block(c, w, h, d(4.5 - i * 0.75), d(4.5 - i * 0.75) + 0.42, 0.3, 0.6, i > 3 && i < 8 ? '#3e4a66' : '#2b2118');
      }
    },
  },
  saddle: [[339, 14, 18, 0.028], [343, 12.5, 24, 0.05], [355, 12.5, 29, 0.066], [370, 14, 34, 0.071], [385, 17, 41, 0.068], [402, 19.5, 43, 0.058], [420, 21, 41, 0.044], [440, 21, 37, 0.032], [465, 20, 33, 0.024], [490, 19.5, 31, 0.021], [510, 20, 31, 0.019], [520, 22.5, 30.5, 0.013], [523.5, 26, 28, 0.004]],
  rails: [[366, 33], [386, 43], [394, 51], [404, 53.5], [430, 52], [452, 49], [468, 40], [480, 32], [496, 30]], clampAt: [424, 52],
  barPath: [[917, 50, 0.02], [917, 50, 0.13], [922, 50, 0.186], [938, 50.5, 0.21], [958, 53, 0.219], [976, 62, 0.22], [984, 80, 0.221], [980, 103, 0.223], [962, 128, 0.226], [934, 147, 0.23], [899, 158, 0.234]],
  barR: 0.0152, hood: 'scottHood', lever: 'scottLever', leverM: () => satin('#303134', 0.36),
  crank: 'grxCrank', crankM: () => satin('#3a3b3d', 0.44), armTurn: -10, rings: [46, 30], cassette: [34, 30, 27, 25, 23, 21, 19, 17, 15, 13, 11], onCog: 7,
  mech: 'grxRear', mechM: () => satin('#3a3b3e', 0.4), jockeys: [[281, 531], [300, 599]], cage: black, steel: () => metal('#b4b3af', 0.34), frontMech: [546, 463],
  callipers: [147, 29],
  cables: [[[345, 503, 0.05], [318, 494, 0.062], [290, 466, 0.078], [268, 450, 0.082], [243, 447, 0.082], [218, 459, 0.082], [207, 480, 0.08], [207, 492, 0.078]], [[345, 503, 0.05], [440, 520, 0.036], [520, 530, 0.02], [562, 536, 0.008]]],
  extra(g, at) {
    rod(g, at(462, 156), at(436, 68), 0.0137, satin('#35363a', 0.42));
    const label = add(g, sleeve(at(456, 138), at(441, 95), 0.0139), once('syncros', () => new THREE.MeshPhysicalMaterial({ map: drawn(256, 512, (c) => { c.fillStyle = '#35363a'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#5b5c60'; for (const x of [28, 156]) c.fillRect(x, 0, 72, 512); for (const [x, r] of [[64, -1], [192, 1]]) { c.save(); c.translate(x, 256); c.rotate((r * Math.PI) / 2); write(c, 'SYNCROS', 0, 20, 440, 40, 'italic 900', { fill: '#1b1b1d', align: 'center' }); c.restore(); } }), roughness: 0.42, metalness: 0.15 }))); label.castShadow = false;
    postHead(g, at, [424, 56], [436, 68], 0.0137);
    collar(g, at(466, 155.5), at(463, 146), 0.0178, black()); rod(g, at(462, 151), at(449, 155), 0.0062, black()); drum(g, 0.005, 0.024, bright(), ...at(448, 155), 'z', 14);
    for (const [x, y] of [[551, 393], [563, 438], [672, 388], [643, 424], [648, 474], [728, 132], [774, 126]] as P2[]) rod(g, at(x < 600 ? x - 6 : x + 5, y + 6), at(x < 600 ? x + 1 : x - 1, y - 1), 0.0034, black());
    for (const [x, y, z, w, m] of [[243, 522, 0.087, 0.045, silver()], [246, 527, 0.076, 0.05, black()]] as [number, number, number, number, Mat][]) { const p = add(g, boxGeo(w, 0.013, 0.004, { r: 0.0018 }), m, ...at(x, y, z)); p.rotation.z = -0.3; }
    for (const p of [[225, 500], [231, 518], [258, 526]] as P2[]) drum(g, 0.0042, 0.003, bright(), ...at(...p, p[1] === 500 ? 0.0855 : 0.0895), 'z', 12);
    // bolts of the stem's clamp, and its name
    for (const s of [-1, 1]) for (const y of [36, 66]) drum(g, 0.0026, 0.004, bright(), ...at(916, y, s * 0.016), 'z', 10);
    for (const s of [-1, 1] as const) tag(g, 'syncros', 0.03, 0.0055, '#e8e6e0', at(872, 61, s * 0.0197), 0.22, s, 0.02);
    collar(g, at(918, 50, -0.034), at(918, 50, 0.034), 0.0215, satin('#3a3b3e', 0.5));
  },
};

const PLANETX: Bike = {
  s: 1.007 / 607, cx: 537.5, cy: 485, wb: 1.007, R: 0.344, frame: 0.52, bar: 0.42,
  art: [200, 170, 870, 550], paint: { metal: 0.15, rough: 0.34, coat: 0.85 },
  draw(c, side, colour, own) {
    if (!own) return;
    const grey = '#8b8d8f', ink = tint(colour, -0.62);
    // grey flashes on the top tube, chain stay and fork
    c.fillStyle = grey; poly(c, [563, 224.5, 586, 221, 581, 231.5, 556, 234]); poly(c, [332, 505, 350, 507, 344, 513, 326, 511]);
    poly(c, [787, 398, 812, 398, 822, 418, 794, 418]); c.fillStyle = ink; poly(c, [797, 423, 824, 423, 833, 443, 806, 443]);
    c.save(); facing(c, side, [580, 440], [690, 312]); along(c, 'PLANET X', [592, 437], [694, 316], 15, ink); c.restore();
    c.save(); facing(c, side, [717, 252], [731, 242]); along(c, 'XLS', [718, 254], [732, 243], 5, '#6f7173'); c.restore();
  },
  parts: [],
  rear: [234, 485], front: [841, 485], bb: [492, 527],
  wheel: {
    id: 'fulcrum', rim: 0.0275, rubber: 0.031, width: 0.036, wall: '#4a4642', knobs: true, spokes: 24, spoke: '#3a3b3e', nipple: '#232427', rotor: 'steel',
    rimArt(c, w, h) {
      block(c, w, h, 87.6, 91.4, 0.16, 0.86, '#d0283c'); for (const o of [0, 360]) { c.strokeStyle = '#4a0d16'; c.lineWidth = 9; c.beginPath(); c.moveTo(((88.4 + o) / 360) * w, h * 0.34); c.lineTo(((90.6 + o) / 360) * w, h * 0.68); c.stroke(); }
      around(c, w, h, 'FULCRUM', -131, -96, 0.24, 0.8, '#5b5c5f'); around(c, w, h, 'RR', -94.5, -87, 0.2, 0.84, '#d0283c'); around(c, w, h, 'RAPID RED 900', -85, -52, 0.3, 0.72, '#6a6b6e'); around(c, w, h, 'C22', 66, 70, 0.35, 0.66, '#c9c9c9', '700', true);
    },
    tyreArt(c, w, h) { around(c, w, h, 'vittoria', -72, -63, 0.36, 0.74, '#eceae4', '900'); around(c, w, h, 'TERRENO DRY', -90, -74, 0.4, 0.68, '#e2e0da', 'italic 900'); block(c, w, h, -74, -73, 0.4, 0.68, '#d0283c'); around(c, w, h, 'GRAPHENE', -104, -96, 0.44, 0.66, '#c03030', '700'); },
  },
  saddle: [[293, 74, 77, 0.026], [296, 70.5, 81, 0.046], [306, 71, 87, 0.063], [320, 74, 92, 0.071], [336, 77, 99, 0.07], [354, 79, 101, 0.06], [372, 78.5, 98, 0.047], [392, 77, 94, 0.035], [412, 76, 91, 0.026], [434, 77, 91, 0.022], [450, 80.5, 92, 0.02], [461, 86, 92, 0.013], [464.5, 90, 91.5, 0.004]],
  rails: [[316, 88], [332, 97], [345, 104.5], [360, 106], [388, 104.5], [402, 100], [418, 92], [434, 88]], clampAt: [365, 104],
  barPath: [[742, 151, 0.02], [742, 151, 0.12], [746, 151, 0.178], [758, 151.5, 0.2], [778, 154, 0.21], [797, 164, 0.21], [805, 180, 0.211], [801, 197, 0.212], [785, 211, 0.214], [757, 222, 0.216], [716, 228, 0.218]],
  barR: 0.0145, hood: 'planetxHood', lever: 'planetxLever', leverM: () => satin('#2c2d30', 0.34),
  crank: 'forceCrank', crankM: () => anodised('#2d2e31', 0.3), armTurn: -8, rings: [40], cassette: [36, 32, 28, 25, 22, 19, 17, 15, 13, 12, 11], onCog: 8,
  mech: 'forceRear', mechM: () => anodised('#8d9094', 0.34), jockeys: [[240, 547], [212, 567]], cage: black, steel: () => metal('#a99c8b', 0.36),
  callipers: [145, 30],
  cables: [[[232, 472, 0.07], [205, 455, 0.08], [178, 447, 0.085], [156, 455, 0.085], [146, 478, 0.085], [156, 504, 0.084], [178, 520, 0.082], [196, 524, 0.079]],
    [[756, 160, 0.05], [758, 178, 0.06], [752, 200, 0.045], [745, 219, 0.026], [735, 232, 0.022]], [[772, 160, 0.09], [779, 178, 0.085], [777, 200, 0.05], [762, 224, 0.028], [740, 240, 0.022]], [[756, 160, -0.05], [757, 182, -0.06], [750, 206, -0.045], [742, 226, -0.024]]],
  extra(g, at) {
    rod(g, at(411, 230), at(378.5, 120), 0.0136, satin('#38383c', 0.36)); postHead(g, at, [364, 110], [378, 120], 0.0136);
    collar(g, at(413, 229), at(410.5, 221), 0.0182, black()); rod(g, at(409, 225), at(397, 227), 0.0062, black()); drum(g, 0.0052, 0.024, black(), ...at(396, 227), 'z', 14); drum(g, 0.0028, 0.026, bright(), ...at(396, 227), 'z', 8);
    // spacers, stem and its clamps
    for (const [a, b] of [[197, 190], [189, 183]]) collar(g, at(724 - (197 - a) * 0.38, a), at(724 - (197 - b) * 0.38, b), 0.0168, black());
    const m = satin('#38383b', 0.42);
    rod(g, at(719, 185), at(709, 153), 0.0165, m); rod(g, at(711, 159, 0), at(736, 152, 0), 0.0155, m); collar(g, at(742, 151, -0.024), at(742, 151, 0.024), 0.0205, m); drum(g, 0.012, 0.006, black(), ...at(708, 150), 'z', 12);
    for (const y of [157, 171]) { rod(g, at(705, y, -0.014), at(705, y, 0.014), 0.0052, m); drum(g, 0.0032, 0.03, bright(), ...at(704, y), 'z', 10); }
    for (const s of [-1, 1]) for (const y of [140, 162]) rod(g, at(750, y, s * 0.016), at(744, y, s * 0.016), 0.0032, black());
    for (const [x, y] of [[601, 377], [576, 406], [470, 418], [477, 436], [479, 446]] as P2[]) rod(g, at(x < 500 ? x - 5 : x + 5, y + 5), at(x, y), 0.0032, black());
  },
};

export const OWN: Record<BikeLook, Bike> = { felt: FELT, scott: SCOTT, planetx: PLANETX };

// ------------------------------------------------------------------ shared small parts

/** A label wrapped round a post, from a (bottom) to b. */
function sleeve(a: P3, b: P3, r: number) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 28, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, 0);
  return g;
}
/** Small printed lettering on a flat side; s is the side it faces. */
function tag(g: Parent, text: string, w: number, h: number, ink: string, p: P3, turn: number, s: 1 | -1, tilt = 0) {
  const k = new THREE.Group(); k.position.set(...p); k.rotation.z = turn; g.add(k);
  const m = once(`tag${text}${ink}`, () => Object.assign(new THREE.MeshStandardMaterial({ map: drawn(512, Math.round((512 * h) / w / 0.8), (c) => { c.clearRect(0, 0, 9999, 9999); write(c, text, 8, c.canvas.height * 0.88, 496, c.canvas.height * 0.76, 'italic 900', { fill: ink }); }), alphaTest: 0.45, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { userData: { noShadow: true } }));
  add(k, new THREE.PlaneGeometry(w, h / 0.8), m, 0, 0, 0, 0, s > 0 ? -tilt : Math.PI + tilt, 0);
}
/** Head of a round seat post: the neck and the cradle that holds the rails. */
function postHead(g: Parent, at: (x: number, y: number, z?: number) => P3, c: P2, top: P2, r: number) {
  const m = satin('#35363a', 0.42);
  add(g, tubeGeo([at(...top), at((c[0] + top[0]) / 2 + 2, (c[1] + top[1]) / 2 - 2), at(...c)], r * 0.92, { seg: 8, round: 14 }), m);
  for (const [dy, w] of [[2, 0.036], [-4, 0.03]]) add(g, boxGeo(w, 0.007, 0.05, { r: 0.0025 }), black(), ...at(c[0], c[1] + dy));
  for (const s of [-1, 1]) rod(g, at(c[0] + s * 9, c[1] + 6), at(c[0] + s * 9, c[1] - 5), 0.0026, bright());
}

function saddle(g: Parent, t: Bike, at: (x: number, y: number, z?: number) => P3) {
  const S = t.saddle, curve = new THREE.CatmullRomCurve3(S.map(([x, a, b]) => new THREE.Vector3(x, a, b))), wide = new THREE.CatmullRomCurve3(S.map(([x, , , w]) => new THREE.Vector3(x, w * 1000, 0)));
  const nu = 26, nv = 36, m = once('saddle', () => new THREE.MeshPhysicalMaterial({ color: '#37383c', roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.5, side: THREE.DoubleSide }));
  // over the top from one lower edge to the other, with a hollow along the middle
  add(g, surfaceGeo(nu, nv, (u, v) => {
    const p = curve.getPoint(v), w = wide.getPoint(v).y / 1000, a = u * 2 - 1, k = Math.sin((a * Math.PI) / 2), q = Math.abs(a), fall = q < 0.5 ? q * q * 0.12 : 0.03 + 0.97 * ((q - 0.5) / 0.5) ** 2.1, dent = Math.max(0, 1 - q / 0.22) ** 2 * (v > 0.1 && v < 0.9 ? 1.6 * Math.sin(((v - 0.1) / 0.8) * Math.PI) : 0);
    return at(p.x, p.y + (p.z - p.y) * fall + dent, -k * w);
  }, [0.2, 0.28]), m);
  // its underside
  add(g, surfaceGeo(8, nv, (u, v) => { const p = curve.getPoint(v), w = wide.getPoint(v).y / 1000; return at(p.x, p.z - (p.z - p.y) * 0.3 * (1 - (u * 2 - 1) ** 2), (u * 2 - 1) * w * 0.985); }), once('under', () => new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.6, side: THREE.DoubleSide })));
  for (const s of [-1, 1]) add(g, tubeGeo(t.rails.map(([x, y], i, l) => at(x, y, s * (i < 2 ? 0.03 : i > l.length - 3 ? 0.012 : 0.022))), 0.0035, { seg: 40, round: 8 }), t === PLANETX ? bright() : gloss());
}

/** Two plates that hold the jockey wheels. */
function cage(g: Parent, a: P2, b: P2, z: number, m: Mat) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), s = new THREE.Shape(), r0 = 0.011, r1 = 0.0135;
  s.absarc(0, 0, r0, Math.PI * 0.55, Math.PI * 1.45, false); s.quadraticCurveTo(L * 0.5, -0.006, L - 0.004, -r1); s.absarc(L, 0, r1, -Math.PI / 2, Math.PI / 2, false); s.quadraticCurveTo(L * 0.5, 0.007, 0, r0); s.closePath();
  const h = new THREE.Path(); h.absellipse(L * 0.5, 0, L * 0.2, 0.003, 0, TAU, true); s.holes.push(h);
  const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (const q of [0.0072, -0.0092]) add(g, new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelSize: 0.0005, bevelThickness: 0.0004, bevelSegments: 1, curveSegments: 8 }), m, a[0], a[1], z + q, 0, 0, turn);
  for (const p of [a, b]) { add(g, cog(11, 0.0024, 0.004, { tip: 0.0012, root: 0.0042 }), paint('#1b1c1e', 0.5), p[0], p[1], z); drum(g, 0.0045, 0.02, metal('#8b8d90', 0.35), p[0], p[1], z, 'z', 10); }
}

function tape(): Mat {
  return once('tape', () => {
    const wraps = (c: Ctx, base: string, line: string) => { c.fillStyle = base; c.fillRect(0, 0, 128, 128); c.strokeStyle = line; c.lineWidth = 7; for (const y of [0, 128, -128]) { c.beginPath(); c.moveTo(0, y); c.lineTo(128, y + 128); c.stroke(); } };
    const map = drawn(128, 128, (c) => { wraps(c, '#ffffff', '#8a8a8a'); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(0,0,0,${(i % 5) * 0.03})`; c.fillRect((i * 53) % 128, (i * 97) % 128, 3, 3); } }), bump = drawn(128, 128, (c) => wraps(c, '#999', '#111'), false);
    for (const t of [map, bump]) t.repeat.set(1 / 0.091, 1 / 0.024);
    return new THREE.MeshStandardMaterial({ map, color: '#414246', roughness: 0.74, bumpMap: bump, bumpScale: 2 });
  });
}

// ------------------------------------------------------------------ the whole bike

/** Lacquer with the bike's lettering, drawn over the side of the frame: the right side in the left half of the picture. */
function lacquer(look: BikeLook, t: Bike, colour: string, own: boolean): Mat {
  return once(`lacquer${look}${colour}${own}`, () => {
    const [x0, y0, x1, y1] = t.art, W = 2048, H = Math.round((W * (y1 - y0)) / (x1 - x0));
    const map = drawn(W, H * 2, (c) => {
      c.fillStyle = colour; c.fillRect(0, 0, W, H * 2);
      for (const side of [1, -1] as const) {
        c.save(); c.beginPath(); c.rect(0, side > 0 ? 0 : H, W, H); c.clip(); c.translate(0, side > 0 ? 0 : H); c.scale(W / (x1 - x0), W / (x1 - x0)); c.translate(-x0, -y0);
        t.draw(c, side, colour, own); c.restore();
      }
    });
    return new THREE.MeshPhysicalMaterial({ map, metalness: t.paint.metal, roughness: t.paint.rough, clearcoat: t.paint.coat, clearcoatRoughness: 0.07 });
  });
}

/** One of the three, at the size of `b`; `own` puts the maker's lettering on it. */
export function ownBike(b: BikeSpec, look: BikeLook, colour: string, own: boolean): THREE.Group {
  const g = new THREE.Group(), t = OWN[look], taller = ((b.seat ?? t.frame * 0.92) / 0.92 - t.frame) * 0.9;
  // a larger frame is taller above the wheels; the wheelbase stretches it
  const fit = (p: THREE.Vector3) => { p.x *= b.wb / t.wb; p.y += b.R - t.R + taller * Math.max(0, Math.min(1, (p.y - t.R * 2 - 0.04) / 0.18)); };
  const raw = (x: number, y: number, z = 0) => new THREE.Vector3((x - t.cx) * t.s, t.R + (t.cy - y) * t.s, z);
  const at = (x: number, y: number, z = 0): P3 => { const p = raw(x, y, z); fit(p); return [p.x, p.y, p.z]; };
  /** Moves a part as a whole, keeping its shape. */
  const carry = (x: number, y: number) => { const a = raw(x, y), q = at(x, y); return (p: THREE.Vector3) => { p.x += q[0] - a.x; p.y += q[1] - a.y; }; };

  const [x0, y0, x1, y1] = t.art, skin = lacquer(look, t, colour, own);
  const uv = (x: number, y: number, side: 1 | -1): P2 => { const v = (t.cy - (y - t.R) / t.s - y0) / (y1 - y0); return [(x / t.s + t.cx - x0) / (x1 - x0), 1 - (v + (side > 0 ? 0 : 1)) / 2]; };
  add(g, sculptGeo(`${look}Frame`, fit, uv), skin); add(g, sculptGeo(`${look}Fork`, fit, uv), skin);
  // the headset's lower ring, between frame and fork
  { const [a, c] = ({ felt: [[1308, 382], [1318, 408]], scott: [[889, 201], [895, 219]], planetx: [[748, 261], [754, 277]] } as Record<BikeLook, [P2, P2]>)[look]; collar(g, at(...a), at(...c), 0.0195, black()); }
  for (const p of t.parts) add(g, sculptGeo(p.name, fit), p.m());
  saddle(g, t, at);

  const wheelLook: WheelLook = { ...t.wheel, id: own ? t.wheel.id : `${t.wheel.id}Plain`, rimArt: own ? t.wheel.rimArt : undefined, tyreArt: own ? t.wheel.tyreArt : undefined };
  if (!own) { wheelLook.width = b.tyre; wheelLook.rim = b.rimDepth ?? 0.028; wheelLook.id += `${b.rimDepth}`; }
  const [rx, ry] = at(...t.rear), [fx, fy] = at(...t.front), [bx, by] = at(...t.bb);
  wheel(g, b.R, wheelLook, rx, ry, true); wheel(g, b.R, wheelLook, fx, fy, false);
  for (const [x, y, z] of [[rx, ry, 0.0725], [fx, fy, 0.0605]]) for (const s of [-1, 1]) { drum(g, 0.0085, 0.0035, black(), x, y, s * z, 'z', 20); drum(g, 0.0035, 0.0045, bright(), x, y, s * z, 'z', 8); }
  t.callipers.forEach((deg, i) => {
    const [x, y] = i ? [rx, ry] : [fx, fy], a = (deg * Math.PI) / 180;
    add(g, sculptGeo('caliper'), gloss(), x + Math.cos(a) * 0.07, y + Math.sin(a) * 0.07, 0.004, 0, 0, a - Math.PI / 2);
    for (const s of [-1, 1]) drum(g, 0.0042, 0.003, bright(), x + Math.cos(a) * 0.069 - Math.sin(a) * s * 0.031, y + Math.sin(a) * 0.069 + Math.cos(a) * s * 0.031, -0.069, 'z', 10);
  });

  // handlebar: tape along both drops, rubber hoods and levers
  const wide = b.bar / t.bar;
  for (const s of [-1, 1]) {
    add(g, tubeGeo(t.barPath.map(([x, y, z]) => at(x, y, s * z * wide)), t.barR, { seg: 64, round: 14 }), tape());
    const move = carry(...(t.barPath[4].slice(0, 2) as P2)), z = s * t.barPath[5][2] * wide;
    add(g, sculptGeo(t.hood, move), hoodRubber(), 0, 0, z);
    const lever = sculptGeo(t.lever, (p) => { move(p); p.z *= s; });
    if (s < 0) turnFaces(lever);
    add(g, lever, t.leverM(), 0, 0, z);
    const [ex, ey] = t.barPath[t.barPath.length - 1], [px, py] = t.barPath[t.barPath.length - 2], e = at(ex, ey, s * 0.216 * wide), q = at(px, py, s * 0.216 * wide), L = Math.hypot(e[0] - q[0], e[1] - q[1]);
    collar(g, [e[0], e[1], s * t.barPath[t.barPath.length - 1][2] * wide], [e[0] + ((e[0] - q[0]) / L) * 0.012, e[1] + ((e[1] - q[1]) / L) * 0.012, s * t.barPath[t.barPath.length - 1][2] * wide], t.barR * 1.03, black());
  }
  for (const c of t.cables) add(g, tubeGeo(c.map(([x, y, z]) => at(x, y, z)), 0.0023, { seg: 40, round: 7 }), satin('#1c1d1f', 0.45));

  // cranks, chain rings, gears and chain
  const arm = (t.armTurn * Math.PI) / 180, zc = 0.0505;
  add(g, sculptGeo(t.crank), t.crankM(), bx, by, 0, 0, 0, arm);
  const left = sculptGeo('leftCrank', (p) => { p.z *= -1; }); turnFaces(left);
  add(g, left, t.crankM(), bx, by, 0, 0, 0, arm + Math.PI);
  for (const s of [-1, 1]) drum(g, 0.0115, 0.004, s > 0 && look !== 'felt' ? bright() : black(), bx, by, s * 0.067, 'z', 24);
  t.rings.forEach((n, i) => {
    const r = pitchRadius(n), m = look === 'felt' ? anodised('#23262b', 0.3) : look === 'scott' ? satin('#303134', 0.4) : anodised('#222326', 0.3);
    add(g, cog(n, 0.0034, i ? r - 0.013 : look === 'felt' ? r - 0.02 : look === 'scott' ? 0.05 : 0.058, !i && look === 'scott' ? { slots: [4, 0.066, 0.081] } : {}), m, bx, by, zc - i * 0.0075, 0, 0, arm - (10 * Math.PI) / 180);
    if (!i && look === 'planetx') add(g, new THREE.RingGeometry(r - 0.0115, r - 0.0045, 72), bright(), bx, by, zc + 0.0019);
    if (!i && look !== 'felt') for (let q = 0; q < (look === 'scott' ? 4 : 5); q++) { const a = arm + ((look === 'scott' ? 35 + q * 90 : 36 + q * 72) * Math.PI) / 180; drum(g, 0.0042, 0.003, bright(), bx + Math.cos(a) * 0.055, by + Math.sin(a) * 0.055, 0.0605, 'z', 10); }
  });
  if (own) {
    const word = { felt: 'ULTEGRA', scott: 'GRX', planetx: 'FORCE' }[look], d = look === 'felt' ? 0.062 : 0.1;
    tag(g, word, look === 'felt' ? 0.05 : 0.032, 0.0085, look === 'felt' ? '#e6e8ea' : '#9b9da0', [bx + Math.cos(arm) * d, by + Math.sin(arm) * d, look === 'felt' ? 0.082 : 0.0828], arm, 1, 0.09);
  }
  const zAt = cassette(g, rx, ry, t.cassette, t.steel()), z1 = zAt(t.onCog), J = t.jockeys.map((p) => at(...p)) as [P3, P3];
  cage(g, [J[0][0], J[0][1]], [J[1][0], J[1][1]], z1, t.cage());
  add(g, sculptGeo(t.mech, carry(...t.rear)), t.mechM());
  // the arm that reaches in from the derailleur to its cage
  rod(g, [J[0][0], J[0][1], z1 + 0.006], [J[0][0], J[0][1], 0.08], 0.0085, t.mechM());
  const run: Pulley[] = [{ x: bx, y: by, r: pitchRadius(t.rings[0]), z: zc, dir: 1 }, { x: rx, y: ry, r: pitchRadius(t.cassette[t.onCog]), z: z1, dir: 1 }, { x: J[0][0], y: J[0][1], r: 0.0225, z: z1, dir: -1 }, { x: J[1][0], y: J[1][1], r: 0.0225, z: z1, dir: 1 }];
  chain(g, run, t.steel(), metal('#8d887b', 0.4), metal('#6f6a5e', 0.42));
  if (t.frontMech) {
    const [mx, my] = at(...t.frontMech), r = pitchRadius(t.rings[0]);
    add(g, sculptGeo('frontMech'), t.mechM(), mx, my, 0);
    const s = new THREE.Shape(), q0 = 1.72, q1 = 2.55; s.absarc(0, 0, r + 0.018, q0, q1 - 0.06, false); s.absarc(0, 0, r + 0.004, q1, q0 - 0.05, true); s.closePath();
    for (const z of [zc + 0.006, zc - 0.0085]) add(g, new THREE.ExtrudeGeometry(s, { depth: 0.0014, bevelEnabled: false, curveSegments: 14 }), silver(), bx, by, z);
  }
  t.extra(g, at);
  return g;
}
function turnFaces(g: THREE.BufferGeometry) {
  const a = g.index!.array, n = g.getAttribute('normal'); for (let i = 0; i < a.length; i += 3) { const k = a[i]; a[i] = a[i + 1]; a[i + 1] = k; }
  for (let i = 0; i < n.count; i++) n.setZ(i, -n.getZ(i));
}
