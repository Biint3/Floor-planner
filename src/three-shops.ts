// 3D models of the products in shops.ts, by kind. Local frame as in three-furniture.ts: origin at the
// floor centre, x = width, z = depth (back at -d/2), y up.

import * as THREE from 'three';
import { board, fabric, paint, slab, steel } from './furn/kit';
import { STYLING } from './furn/decor';
import { paxCorner } from './furn/corner-wardrobe';
import { defaultColor } from './furniture';
import type { Furniture } from './model';
import { applyPbr } from './pbr';
import { FOLD_DESK, lewisLeaves, LUND_FRAME, MITTZON_MODULE } from './shops';
import { buildShopHome } from './three-shop-home';

type Size = { w: number; d: number; h: number };

/** IKEA's oak veneer: honey-coloured, with the grain along the width of the top. */
let oakVeneer: THREE.Material | undefined;
const ikeaOak = () => (oakVeneer ??= applyPbr(new THREE.MeshStandardMaterial({ color: '#d2aa72', roughness: 0.6 }), 'veneer-light', { color: '#ffe6b8' }));

/** The LUND desk's laminate: a warm golden oak, matched to its photos. */
let lundLaminate: THREE.Material | undefined;
const lundOak = () => (lundLaminate ??= applyPbr(new THREE.MeshStandardMaterial({ color: '#cd9d5f', roughness: 0.55 }), 'veneer-light', { exact: new THREE.Color(1.3, 1.14, 0.86) }));

/** The Lewis table's two oaks, matched to its photos: a light natural top, and darker, redder slats. */
const lewisOaks = new Map<string, THREE.Material>();
function lewisOak(part: 'top' | 'slats') {
  let m = lewisOaks.get(part);
  // multipliers of the grain photo
  const [color, r, g, b] = part === 'top' ? ['#d3ac84', 1.5, 1.38, 1.16] as const : ['#b08055', 1.08, 0.78, 0.52] as const;
  if (!m) lewisOaks.set(part, m = applyPbr(new THREE.MeshStandardMaterial({ color, roughness: 0.6 }), 'veneer-light', { exact: new THREE.Color(r, g, b) }));
  return m;
}

/** Block with rounded edges, underside at y, grain along its width. */
const block = (g: THREE.Group, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = 0.002) =>
  board(g, w, h, d, m, x, y, z, 'x', Math.min(r, w / 2.1, h / 2.1, d / 2.1));

/** Flat rounded slot lying at y: a recess or gap seen from above. */
function slot(g: THREE.Group, w: number, d: number, m: THREE.Material, x: number, y: number, z: number) {
  const s = new THREE.Shape(), r = d / 2, k = w / 2 - r;
  s.absarc(k, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.absarc(-k, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(s, 12).rotateX(-Math.PI / 2), m);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  g.add(mesh);
}

/**
 * IKEA MITTZON desk, after its product photos and size drawing: a 2 cm veneered top with a white plug-in
 * module behind it, a felt cable tray below, and height-adjustable T-legs, 20 cm less apart than the top is
 * wide, on feet of 72 cm (80 cm deep desk) or 56 cm (60 cm deep).
 */
function mittzonDesk(g: THREE.Group, { w, d, h }: Size) {
  const white = paint('#f1f1ef', 0.45), shade = paint('#d3d6da', 0.6), felt = paint('#b9b7b1', 0.95), black = paint('#1b1c1e', 0.8);
  const t = 0.02, under = h - t, module = Math.min(MITTZON_MODULE, d / 3), back = -d / 2;
  block(g, w, t, d - module - 0.001, ikeaOak(), 0, under, module / 2 + 0.0005);
  block(g, w, t, module, white, 0, under, back + module / 2);
  // in the module: a pen tray on the right, and a cable flap with a gap along both long sides
  slot(g, 0.26, 0.07, shade, w / 2 - 0.23, h + 0.0006, back + module / 2);
  for (const z of [0.012, module - 0.012]) slot(g, 0.13, 0.009, shade, 0.06, h + 0.0006, back + z);
  // felt cable tray under the back, open at the ends
  const tw = w - 0.06, tz = back + 0.07;
  block(g, tw, 0.004, 0.1, felt, 0, under - 0.09, tz);
  for (const z of [-0.05, 0.05]) block(g, tw, 0.088, 0.004, felt, 0, under - 0.09, tz + z);
  const lz = -0.03, split = 0.47, foot = 0.08 + d * 0.8;
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.06);
    block(g, 0.07, 0.025, foot, white, x, 0.012, 0, 0.004); // foot
    for (const z of [-1, 1]) block(g, 0.034, 0.012, 0.034, black, x, 0, z * (foot / 2 - 0.03), 0.005);
    block(g, 0.062, split - 0.037, 0.062, white, x, 0.037, lz, 0.004); // outer leg
    block(g, 0.054, under - split, 0.054, white, x, split, lz, 0.004); // inner leg, pulled out to set the height
    for (let i = 0; i < 12; i++) block(g, 0.002, 0.005, 0.005, shade, x - s * 0.031, 0.13 + i * 0.024, lz); // height holes
    block(g, 0.03, 0.03, d - 0.08, white, x, under - 0.03, 0); // side rail under the top
    // bag hook at the front
    const hx = x - s * 0.03, hz = d / 2 - 0.09;
    block(g, 0.018, 0.045, 0.003, white, hx, under - 0.045, hz, 0.001);
    block(g, 0.018, 0.003, 0.03, white, hx, under - 0.045, hz + 0.0135, 0.001);
    block(g, 0.018, 0.015, 0.003, white, hx, under - 0.045, hz + 0.027, 0.001);
  }
  block(g, w - 0.17, 0.03, 0.03, white, 0, under - 0.032, 0.02, 0.003); // cross rail
}

/** A drawer front lying in the x-y plane, `t` thick from z backwards, with a half-moon cut out of its top edge to pull it by. */
function moonFront(g: THREE.Group, w: number, h: number, t: number, m: THREE.Material, x: number, y: number, z: number) {
  const s = new THREE.Shape(), k = 0.05, dip = 0.024; // half the width of the cut-out, and its depth
  s.moveTo(-w / 2, h); s.lineTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h);
  s.lineTo(k, h);
  s.bezierCurveTo(k * 0.72, h, k * 0.62, h - dip, 0, h - dip);
  s.bezierCurveTo(-k * 0.62, h - dip, -k * 0.72, h, -k, h);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - 0.002, bevelThickness: 0.001, bevelSize: 0.001, bevelOffset: -0.001, bevelSegments: 1, curveSegments: 12 });
  const uv = geo.getAttribute('uv'), pos = geo.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getY(i) + x + y, pos.getX(i) + x * 3); // grain along the width
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z - t + 0.001);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
}

/**
 * LUND desk by Mebel Partner, after its product photos and sizes: an oak laminate box of 96 cm with a wide and a small
 * drawer, hung between two white metal frames. Each frame is bent like a table on its side: upright at the back, its
 * front leg slanting out from two thirds of the depth to the front edge at the floor.
 */
function lundDesk(g: THREE.Group, { w, d, h }: Size) {
  const oak = lundOak(), white = paint('#f4f4f2', 0.42), dark = paint('#1d1a17', 0.95), bolt = steel(), glide = paint('#8f9294', 0.7);
  const t = 0.015, f = LUND_FRAME, clear = 0.59, bw = w - 2 * f, inner = bw - 2 * t, tall = h - clear - 2 * t, back = -d / 2, front = d / 2;
  block(g, bw, t, d, oak, 0, h - t, 0, 0.001); // top
  block(g, bw, t, d, oak, 0, clear, 0, 0.001); // bottom
  block(g, inner, tall, t, oak, 0, clear + t, back + t / 2, 0.001);
  for (const s of [-1, 1]) block(g, t, tall, d - 0.02, oak, s * (bw - t) / 2, clear + t, -0.01, 0.001);
  // the drawers: both fronts cover the sides of the box, the wide one on the left
  const wide = bw * 0.665, gap = 0.003;
  block(g, inner, tall, 0.004, dark, 0, clear + t, front - 0.05); // the dark inside, seen through gaps and cut-outs
  for (const [from, to] of [[-bw / 2, -bw / 2 + wide], [-bw / 2 + wide, bw / 2]]) moonFront(g, to - from - gap, tall - 2 * gap, t, oak, (from + to) / 2, clear + t + gap, front - 0.001);
  // leg frames
  const bar = 0.036, rear = back + bar / 2, head = back + d * 0.62, foot = front - bar / 2, high = h - bar;
  for (const s of [-1, 1]) {
    const x = s * (w - f) / 2, out = s * (w / 2 + 0.0008);
    block(g, f, h - 0.004, bar, white, x, 0.004, rear, 0.003);
    block(g, f, bar, head - rear + bar, white, x, high, (rear + head) / 2, 0.003);
    const lean = Math.atan2(head - foot, high), leg = new THREE.Group();
    leg.position.set(x, 0.004, foot);
    leg.rotation.x = lean;
    board(leg, f, (high + bar * 0.5) / Math.cos(lean), bar * 0.98, white, 0, 0, 0, 'y', 0.003);
    g.add(leg);
    for (const z of [rear, foot]) block(g, f * 0.8, 0.006, bar * 0.8, glide, x, 0, z, 0.001);
    const slant = (y: number) => foot + ((head - foot) * y) / high;
    for (const [y, z] of [[h - bar / 2, rear], [h - bar / 2, head], [clear + 0.012, rear], [clear + 0.012, slant(clear)]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.002, 14).rotateZ(Math.PI / 2), bolt);
      b.position.set(out, y, z);
      g.add(b);
    }
  }
  block(g, w - 2 * f, 0.022, 0.012, white, 0, clear - 0.022, rear, 0.002); // cross rail under the back of the box
}

/** The fold-out desk's green, a soft sage. */
const FOLD_GREEN = '#8fa08c';
/**
 * SoBuy FWT104 fold-out desk, after its published sizes: a 25 cm deep open cabinet with five boards between two
 * sides, and a leaf of 67 x 34 cm hinged between the sides at desk height. Folded, the leaf hangs in front of the
 * compartments; open, it lies level with the board behind it on two folding brackets.
 */
function foldDesk(g: THREE.Group, { w, d, h }: Size) {
  const green = paint(FOLD_GREEN, 0.5), inside = paint('#82937f', 0.6), metal = steel(), pad = paint('#3a3d3a', 0.9);
  const t = 0.015, D = FOLD_DESK.body, back = -d / 2, mid = back + D / 2, inner = w - 2 * t, hinge = back + FOLD_DESK.hinge, open = d > D + 0.05;
  for (const s of [-1, 1]) {
    block(g, t, h - t - 0.004, D, green, s * (w - t) / 2, 0.004, mid, 0.0015);
    for (const z of [0.03, D - 0.03]) block(g, t, 0.004, 0.03, pad, s * (w - t) / 2, 0, back + z, 0.001);
  }
  block(g, w, t, D, green, 0, h - t, mid, 0.002); // top board
  block(g, inner, h - 0.06 - t, 0.004, inside, 0, 0.06, back + 0.004, 0.001); // back
  const [bottom, ...shelves] = FOLD_DESK.boards.slice(0, -2), desk = FOLD_DESK.boards.at(-2)!;
  block(g, inner, t, D - 0.03, green, 0, bottom - t, mid - 0.012, 0.0015);
  block(g, inner, bottom - t - 0.004, t, green, 0, 0.004, back + D - 0.05, 0.0015); // plinth
  for (const y of shelves) block(g, inner, t, FOLD_DESK.hinge - 0.01, green, 0, y - t, back + FOLD_DESK.hinge / 2 - 0.002, 0.0015);
  block(g, inner, t, FOLD_DESK.hinge, green, 0, desk - t, back + FOLD_DESK.hinge / 2, 0.0015);
  // the leaf and its hinges
  const reach = open ? d - FOLD_DESK.hinge : 0.34, lw = inner - 0.004;
  if (open) block(g, lw, t, reach - 0.002, green, 0, desk - t, hinge + reach / 2 + 0.001, 0.003);
  else block(g, lw, reach, t, green, 0, desk - reach, hinge + 0.002 + t / 2, 0.003);
  for (const s of [-1, 1]) {
    const x = s * (inner / 2 - 0.012), pin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 12).rotateZ(Math.PI / 2), metal);
    pin.position.set(s * lw * 0.32, desk - t - 0.003, hinge);
    g.add(pin);
    if (!open) continue;
    // folding bracket: a plate on the side, an arm under the leaf, and the strut that locks between them
    const strut = (a: [number, number], b: [number, number], r: number) => tube(g, [new THREE.Vector3(x, a[0], a[1]), new THREE.Vector3(x, b[0], b[1])], r, metal);
    block(g, 0.004, 0.15, 0.02, metal, x, desk - t - 0.17, hinge + 0.012, 0.001);
    block(g, 0.016, 0.004, 0.22, metal, x, desk - t - 0.004, hinge + 0.12, 0.001);
    strut([desk - t - 0.15, hinge + 0.014], [desk - t - 0.006, hinge + 0.2], 0.005);
  }
}

/** Mesh of a surface given by u, v in 0..1, with texture coordinates in metres. */
function surface(g: THREE.Group, nu: number, nv: number, m: THREE.Material, at: (u: number, v: number) => THREE.Vector3, size: [number, number], flip = false) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = at(i / nu, j / nv);
    pos.push(p.x, p.y, p.z); uv.push((i / nu) * size[0], (j / nv) * size[1]);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1;
    if (flip) idx.push(a, c, b, b, c, e); else idx.push(a, b, c, b, e, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, m);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
}

/** Round bar along a line of points. */
function tube(g: THREE.Group, pts: THREE.Vector3[], r: number, m: THREE.Material, closed = false, seg = 8) {
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), pts.length * (closed ? 1 : 2), r, seg, closed), m);
  mesh.castShadow = true;
  g.add(mesh);
}
function disc(g: THREE.Object3D, r: number, h: number, m: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/**
 * IKEA LÅNGFJÄLL conference chair without armrests, after its product photos and size drawing: seat and
 * back are one upholstered shell with a piped edge, on a white five-star base with castors.
 */
function langfjallChair(g: THREE.Group, { w, d, h }: Size) {
  const cloth = fabric('#d9d2c8'), piping = fabric('#c3bbb0'), white = paint('#f1f1ef', 0.45), grey = paint('#8f9294', 0.7);
  // middle line of the shell from the seat's front edge to the top of the back: depth, and height with the
  // chair at its highest (92 cm); `lift` lowers it to the height shown
  const lift = h - 0.92;
  const line = new THREE.CatmullRomCurve3([
    [0.265, 0.45], [0.225, 0.476], [0.12, 0.482], [-0.04, 0.472], [-0.14, 0.476], [-0.2, 0.51], [-0.218, 0.565],
    [-0.2, 0.64], [-0.198, 0.71], [-0.222, 0.79], [-0.258, 0.87], [-0.276, 0.918],
  ].map(([z, y]) => new THREE.Vector3(0, y + lift, z)));
  const length = line.getLength();
  const halfWidths: [number, number][] = [[0, 0.255], [0.2, 0.265], [0.38, 0.258], [0.52, 0.226], [0.7, 0.214], [0.88, 0.196], [1, 0.186]];
  const halfWidth = (v: number) => {
    const i = Math.max(1, halfWidths.findIndex(([at]) => at >= v)), [a, wa] = halfWidths[i - 1], [b, wb] = halfWidths[i];
    // rounded corners at both ends
    const end = Math.min(v, 1 - v) * length, r = 0.1, k = Math.max(0, 1 - end / r);
    return THREE.MathUtils.lerp(wa, wb, THREE.MathUtils.smoothstep(v, a, b)) - r * (1 - Math.sqrt(1 - k * k));
  };
  /** Point of the shell: side 0 = on its edge line, 1 = the side you sit against, -1 = the back and underside. */
  const at = (u: number, v: number, side: number) => {
    // closer steps near the ends, where the outline curves
    const e = (1 - Math.cos(Math.PI * v)) / 2, p = line.getPointAt(e), t = line.getTangentAt(e);
    const s = Math.sin((u - 0.5) * Math.PI), x = s * halfWidth(e);
    const back = THREE.MathUtils.smoothstep(e, 0.42, 0.65);
    const rim = Math.sqrt(1 - s ** 4) * Math.sqrt(1 - Math.max(0, 1 - (Math.min(e, 1 - e) * length) / 0.03) ** 2);
    const keel = side < 0 ? 0.1 * Math.exp(-((x / 0.12) ** 2) - (p.z / 0.13) ** 2) * (1 - back) : 0;
    // towards the sitter: up from the seat, forward from the back
    const off = side * rim * (side > 0 ? 0.014 : 0.022 + keel);
    p.addScaledVector(new THREE.Vector3(0, -t.z, t.y), off);
    p.x = x;
    p.z += 0.025 * back * s * s;
    p.y -= 0.012 * (1 - back) * s ** 4;
    return p;
  };
  surface(g, 28, 72, cloth, (u, v) => at(u, v, 1), [0.5, length]);
  surface(g, 28, 72, cloth, (u, v) => at(u, v, -1), [0.5, length], true);
  const edge: THREE.Vector3[] = [];
  const N = 40, M = 12;
  for (let i = 0; i < M; i++) edge.push(at(i / M, 0, 0));
  for (let i = 0; i < N; i++) edge.push(at(1, i / N, 0));
  for (let i = M; i > 0; i--) edge.push(at(i / M, 1, 0));
  for (let i = N; i > 0; i--) edge.push(at(0, i / N, 0));
  tube(g, edge.filter((p, i) => p.distanceTo(edge[(i + 1) % edge.length]) > 0.002), 0.0032, piping, true);
  tube(g, Array.from({ length: 41 }, (_, i) => at(0.5, 0.06 + (i / 40) * 0.88, 1)), 0.0012, piping, false, 5);

  // gas lift, and the lever for the height
  disc(g, 0.014, 0.12, white, 0, 0.3 + lift / 2, 0);
  disc(g, 0.028, 0.21, white, 0, 0.18, 0);
  tube(g, [[-0.04, 0.375], [-0.13, 0.375], [-0.18, 0.37]].map(([x, y]) => new THREE.Vector3(x, y + lift, 0.06)), 0.004, white);
  tube(g, [[-0.175, 0.37], [-0.2, 0.37], [-0.235, 0.37]].map(([x, y]) => new THREE.Vector3(x, y + lift, 0.06)), 0.008, white);
  // five legs, each a tapering arm that turns down onto a double castor
  const arm = new THREE.Shape();
  arm.moveTo(0, 0.222); arm.lineTo(0.05, 0.216); arm.lineTo(0.285, 0.122); arm.quadraticCurveTo(0.313, 0.112, 0.313, 0.085); arm.lineTo(0.313, 0.066);
  arm.lineTo(0.291, 0.066); arm.lineTo(0.289, 0.09); arm.lineTo(0.1, 0.158); arm.quadraticCurveTo(0.06, 0.168, 0.05, 0.14); arm.lineTo(0, 0.14); arm.closePath();
  const armGeo = new THREE.ExtrudeGeometry(arm, { depth: 0.022, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -0.011);
  for (let i = 0; i < 5; i++) {
    const leg = new THREE.Group();
    leg.rotation.y = (i / 5) * Math.PI * 2 - Math.PI / 2; // the first one points to the front
    const m = new THREE.Mesh(armGeo, white);
    m.castShadow = m.receiveShadow = true;
    leg.add(m);
    disc(leg, 0.006, 0.02, grey, 0.302, 0.06, 0);
    const fork = disc(leg, 0.021, 0.014, white, 0.309, 0.035, 0);
    fork.rotation.x = Math.PI / 2;
    for (const z of [-1, 1]) {
      disc(leg, 0.028, 0.014, grey, 0.311, 0.028, z * 0.016).rotation.x = Math.PI / 2;
      disc(leg, 0.019, 0.002, white, 0.311, 0.028, z * 0.0237).rotation.x = Math.PI / 2;
    }
    g.add(leg);
  }
  g.scale.set(w / 0.68, 1, d / 0.68);
}

/**
 * Nimara Lewis table, after its product photos and sizes: an 18 mm round top over a deep apron, on a cone of
 * oak slats against black. Top, apron and cone are cut in two; pulled apart, the halves show flat oak inside,
 * and the leaves lie between them on steel runners.
 */
function lewisTable(g: THREE.Group, { w, d, h }: Size) {
  const oak = lewisOak('top'), slatOak = lewisOak('slats'), black = paint('#17171a', 0.9);
  const t = 0.018, legH = 0.64, under = h - t, R = d / 2, half = Math.max(0, w - d) / 2, n = lewisLeaves(w, d), open = half > 0.001;
  /** Half round on the side `s`, its straight edge at the middle or at the leaves. */
  const halfRound = (s: number, r: number) => {
    const o = new THREE.Shape();
    o.absarc(s * half, 0, r, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5, false);
    o.closePath();
    return o;
  };
  const foot = R * 0.55, neck = R * 0.38, slats = 18; // slats on each half
  for (const s of [-1, 1]) {
    slab(g, halfRound(s, R), t, oak, under, 0.0015, { curve: 48 });
    slab(g, halfRound(s, R * 0.84), under - legH, oak, legH, 0.001, { curve: 48 });
    // black core of the cone, with the flat oak panel that shows when the table is open
    const from = s > 0 ? 0 : Math.PI, inset = 0.016;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(neck - inset, foot - inset, legH - 0.004, 48, 1, false, from, Math.PI), black);
    core.position.set(s * half, legH / 2, 0);
    core.castShadow = core.receiveShadow = true;
    g.add(core);
    if (open) {
      const p = new THREE.Shape([[-foot, 0.004], [foot, 0.004], [neck, legH], [-neck, legH]].map(([x, y]) => new THREE.Vector2(x, y)));
      const panel = new THREE.Mesh(new THREE.ExtrudeGeometry(p, { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006).rotateY(Math.PI / 2), oak);
      panel.position.x = s * (half + 0.006);
      panel.castShadow = panel.receiveShadow = true;
      g.add(panel);
    }
    const lean = Math.atan2(foot - neck, legH), len = legH / Math.cos(lean);
    for (let i = 0; i < slats; i++) {
      const a = ((i + 0.5) / slats - 0.5) * Math.PI, slat = new THREE.Group(), tilt = new THREE.Group();
      slat.position.x = s * half;
      slat.rotation.y = s > 0 ? -a : Math.PI - a; // its x axis points outwards
      tilt.position.x = foot - 0.011;
      tilt.rotation.z = lean;
      board(tilt, 0.022, len, 0.024, slatOak, 0, 0, 0, 'y', 0.002);
      slat.add(tilt);
      g.add(slat);
    }
  }
  for (let i = 0; i < n; i++) {
    const lw = (2 * half) / n;
    board(g, lw, t, d, oak, -half + lw * (i + 0.5), under, 0, 'x', 0.0015);
  }
  if (open) for (const z of [-1, 1]) block(g, half * 2 + 0.1, 0.035, 0.014, steel(), 0, under - 0.045, z * R * 0.62);
}

const BUILD: Record<string, (g: THREE.Group, size: Size) => void> = {
  's-ikea-mittzon-desk-120x60-oak-white': mittzonDesk,
  's-foreverhome-lund-desk-100-oak-white': lundDesk,
  's-kodustaar-fold-desk-70-green': foldDesk,
  's-ikea-langfjall-chair-beige-white': langfjallChair,
  's-nimara-lewis-table-round-100-oak': lewisTable,
  's-ikea-pax-corner-grimo-white': paxCorner(true),
  's-ikea-pax-corner-gullaberg-white': paxCorner(false),
};

/** The model of a shop product, or null when `kind` is not one. */
export function buildShopItem(f: Furniture, size: Size, floorHeight: number): THREE.Group | null {
  const make = BUILD[f.kind], home = buildShopHome(f.kind);
  if (!make && !home) return null;
  const g = new THREE.Group();
  STYLING.on = !f.bare;
  try { if (home) home({ g, f, ...size, col: defaultColor(f.kind), floorHeight }); else make(g, size); } finally { STYLING.on = true; }
  // in a group of its own, so a model may scale itself to the size asked for
  return new THREE.Group().add(g);
}
