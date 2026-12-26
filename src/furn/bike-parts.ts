// Parts of the detailed bikes: sculpted shapes unpacked from bike-data.ts, wheels with tyres and lettering, chain,
// cassette and chain rings. Everything in metres; wheels and drivetrain turn around z, with the drive side at +z.

import * as THREE from 'three';
import type { SculptData, SculptName } from './bike-data';
import { fetchedOnce, whenFetched } from '../models';
import { add, drum, merge, metal, paint, rod, surfaceGeo, type Mat, type Parent } from './kit';

export type P2 = [number, number];
type P3 = [number, number, number];
const TAU = Math.PI * 2;

// ------------------------------------------------------------------ sculpted shapes

let shapes: Record<SculptName, SculptData> | null = null;
const SHAPES = 'the bike shapes';
/** The sculpted shapes are a file of their own, loaded when a bike first needs them; until then this is false. */
export const shapesReady = () => fetchedOnce(SHAPES, async () => { shapes = (await import('./bike-data')).SCULPT; });
export const whenShapes = async () => { if (!shapesReady()) await whenFetched(SHAPES); };

interface Sculpt { pos: Float32Array; nor: Float32Array; idx: Uint16Array }
const opened = new Map<SculptName, Sculpt>();
/** Unpacks a part: points as steps of 0.05 mm from the one before, normals folded in two bytes, triangles by how recently each corner was new. */
function sculpt(name: SculptName): Sculpt {
  let s = opened.get(name);
  if (s) return s;
  const { v, t, d }: SculptData = shapes![name], raw = atob(d), pos = new Float32Array(v * 3), nor = new Float32Array(v * 3), idx = new Uint16Array(t * 3);
  let at = 0;
  const num = () => { let n = 0, k = 0, b; do { b = raw.charCodeAt(at++); n |= (b & 127) << k; k += 7; } while (b > 127); return n; };
  const last = [0, 0, 0];
  for (let i = 0; i < v; i++) {
    for (let k = 0; k < 3; k++) { const n = num(); last[k] += n & 1 ? -(n + 1) / 2 : n / 2; pos[i * 3 + k] = last[k] * 5e-5; }
    let x = raw.charCodeAt(at++) / 127 - 1, y = raw.charCodeAt(at++) / 127 - 1;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
    const l = Math.hypot(x, y, z) || 1;
    nor.set([x / l, y / l, z / l], i * 3);
  }
  for (let i = 0, top = 0; i < idx.length; i++) { const n = num(); idx[i] = top - n; if (!n) top++; }
  opened.set(name, s = { pos, nor, idx });
  return s;
}

/** A sculpted part. `move` puts each point in its place; `uv` maps it from the side, apart for the right (1) and the left (-1). */
export function sculptGeo(name: SculptName, move?: (p: THREE.Vector3) => void, uv?: (x: number, y: number, side: 1 | -1) => P2): THREE.BufferGeometry {
  const s = sculpt(name), n = s.pos.length / 3, p = new THREE.Vector3(), g = new THREE.BufferGeometry(), pos = new Float32Array(s.pos.length);
  for (let i = 0; i < n; i++) { p.fromArray(s.pos, i * 3); move?.(p); p.toArray(pos, i * 3); }
  if (!uv) {
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.nor.slice(), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setIndex([...s.idx]);
    return g;
  }
  // points on the join between the two sides are there twice, once with each side's lettering
  const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], seen = new Map<number, number>();
  for (let i = 0; i < s.idx.length; i += 3) {
    const side = s.pos[s.idx[i] * 3 + 2] + s.pos[s.idx[i + 1] * 3 + 2] + s.pos[s.idx[i + 2] * 3 + 2] >= 0 ? 1 : -1;
    for (let k = 0; k < 3; k++) {
      const q = s.idx[i + k], key = q * 2 + (side > 0 ? 1 : 0);
      let at = seen.get(key);
      if (at === undefined) {
        seen.set(key, at = P.length / 3);
        P.push(pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]); N.push(s.nor[q * 3], s.nor[q * 3 + 1], s.nor[q * 3 + 2]); U.push(...uv(s.pos[q * 3], s.pos[q * 3 + 1], side));
      }
      I.push(at);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return g;
}

// ------------------------------------------------------------------ materials

const kept = new Map<string, Mat>();
export function once<T extends Mat>(key: string, make: () => T): T { let m = kept.get(key) as T | undefined; if (!m) kept.set(key, m = make()); return m; }

/** A picture for a material: `draw` gets a canvas of w × h. */
export function drawn(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, colour = true): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const satin = (color: string, rough = 0.42) => once(`satin${color}${rough}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0.08, clearcoat: 0.25, clearcoatRoughness: 0.35 }));
export const anodised = (color: string, rough = 0.28) => once(`anod${color}${rough}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
export const hoodRubber = () => once('hood', () => new THREE.MeshStandardMaterial({ color: '#38393d', roughness: 0.72 }));

/** Writes text so that it fills exactly w across, whatever fonts the computer has. */
export function write(c: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, font = 'italic 900', o: { fill?: string; align?: 'left' | 'center' } = {}) {
  c.save();
  c.font = `${font} 100px "Arial Black", Arial, Helvetica, sans-serif`; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  const m = c.measureText(text), tall = m.actualBoundingBoxAscent || 72;
  c.translate(o.align === 'center' ? x - w / 2 : x, y); c.scale(w / m.width, h / tall);
  if (o.fill) c.fillStyle = o.fill;
  c.fillText(text, 0, 0);
  c.restore();
}

// ------------------------------------------------------------------ wheels

export interface WheelLook {
  id: string;
  /** Rim depth and rubber height (m), and the tyre's width. */
  rim: number; rubber: number; width: number;
  /** Colour of the tyre's side, or none for a black tyre. */
  wall?: string;
  /** Knobs for gravel, or a slick road tyre. */
  knobs?: boolean;
  spokes: number; spoke: string; nipple: string;
  /** Lettering on a strip of the rim (once round from the front of the wheel over its top; the hub is at the upper edge) and of the tyre's side. */
  rimArt?: (c: CanvasRenderingContext2D, w: number, h: number) => void;
  tyreArt?: (c: CanvasRenderingContext2D, w: number, h: number) => void;
  rotor?: 'black' | 'steel';
  /** Colour of a plain aluminium rim, in place of black. */
  bare?: string;
  /** How far the wheel is turned (rad), so that front and back differ. */
  turn?: number;
}

/** A ring swept from a profile of [radius, z] points; u once round, v along the profile. `dir` -1 runs the lettering the other way, for the left side. */
function ring(profile: P2[], seg: number, dir = 1): THREE.BufferGeometry {
  const n = profile.length - 1;
  const g = surfaceGeo(n, seg, (u, t) => { const [r, z] = profile[Math.round(u * n)], a = t * TAU; return [Math.cos(a) * r, Math.sin(a) * r, z]; });
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, dir * uv.getY(i), uv.getX(i));
  return g;
}

const treadBump = (knobs: boolean) => drawn(256, 256, (c) => {
  c.fillStyle = '#777'; c.fillRect(0, 0, 256, 256);
  if (knobs) for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = '#d8d8d8'; c.fillRect(i * 32 + 6 + (j % 2) * 16, j * 32 + 8, 16, 16); }
  else { c.strokeStyle = '#4a4a4a'; c.lineWidth = 3; for (let i = -256; i < 512; i += 24) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 90, 80); c.stroke(); c.beginPath(); c.moveTo(i + 90, 176); c.lineTo(i, 256); c.stroke(); } }
}, false);

export function wheel(g: Parent, R: number, look: WheelLook, x: number, y: number, rear: boolean) {
  const w = new THREE.Group(); w.position.set(x, y, 0); g.add(w);
  const hw = look.width / 2, ro = R - look.rubber, ri = ro - look.rim, rm = R - hw * 0.98;
  const rubber = once(`tread${look.knobs}`, () => { const b = treadBump(!!look.knobs); b.repeat.set(look.knobs ? 46 : 60, 1); return new THREE.MeshStandardMaterial({ color: '#37383b', roughness: 0.86, bumpMap: b, bumpScale: look.knobs ? 1.2 : 0.4 }); });
  // the tyre's round section, from the bead on one side over the top to the other
  const at = (deg: number): P2 => { const a = (deg * Math.PI) / 180, k = Math.cos(a) < 0 ? (rm - ro) / (hw * 0.98) : 1; return [rm + Math.cos(a) * hw * 0.98 * k, Math.sin(a) * hw]; };
  const edge = look.wall ? 62 : 50, tread: P2[] = [], side: P2[] = [];
  for (let i = 0; i <= 10; i++) tread.push(at(edge - (i / 10) * 2 * edge));
  for (let i = 0; i <= 6; i++) side.push(at(edge + (i / 6) * (172 - edge)));
  add(w, ring(tread.map(([r, z]): P2 => [r, z]), 120), rubber);
  const wallMat = once(`wall${look.id}`, () => {
    const map = drawn(4096, 128, (c) => {
      c.fillStyle = look.wall ?? '#37383b'; c.fillRect(0, 0, 4096, 128);
      if (look.wall) { const f = c.createLinearGradient(0, 128, 0, 0); f.addColorStop(0, '#303134'); f.addColorStop(0.1, '#303134'); f.addColorStop(0.12, 'rgba(0,0,0,.18)'); f.addColorStop(0.3, 'rgba(0,0,0,0)'); f.addColorStop(0.9, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,.4)'); c.fillStyle = f; c.fillRect(0, 0, 4096, 128); }
      look.tyreArt?.(c, 4096, 128);
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.78 });
  });
  for (const s of [1, -1]) {
    // seen from its own side the lettering reads the right way
    const p = side.map(([r, z]): P2 => [r, z * s]);
    const geo = ring(s > 0 ? [...p].reverse() : p, 120, s);
    if (s > 0) flipV(geo);
    add(w, geo, wallMat);
  }
  if (look.knobs) add(w, knobs(R, at), rubber);
  // rim: hooks at the tyre, bulged sides, rounded towards the hub
  const half = Math.min(hw * 0.86, 0.0142), deep = look.rim > 0.04;
  const prof: P2[] = deep ? [[1.07, 0.7], [1.004, 0.86], [0.985, 0.93], [0.9, 1], [0.7, 1.02], [0.45, 0.92], [0.22, 0.68], [0.07, 0.4], [0, 0.14], [-0.004, 0]] : [[1.12, 0.75], [1.02, 0.9], [0.97, 0.97], [0.7, 1], [0.45, 0.96], [0.25, 0.82], [0.08, 0.55], [0, 0.25], [-0.004, 0]];
  const rimMat: Mat = look.bare ? metal(look.bare, 0.26) : once(`rim${look.id}`, () => {
    const map = drawn(4096, 256, (c) => {
      c.fillStyle = deep ? '#53504b' : '#37373a'; c.fillRect(0, 0, 4096, 256);
      if (deep) for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${i % 2 ? '255,250,235' : '0,0,0'},${0.012 + (i % 7) * 0.003})`; c.fillRect((i * 733) % 4096, 0, 20 + (i * 37) % 130, 256); }
      look.rimArt?.(c, 4096, 256);
    });
    return deep ? new THREE.MeshPhysicalMaterial({ map, roughness: 0.38, metalness: 0.25, clearcoat: 0.5, clearcoatRoughness: 0.22 }) : new THREE.MeshPhysicalMaterial({ map, roughness: 0.44, metalness: 0.2, clearcoat: 0.2, clearcoatRoughness: 0.4 });
  });
  for (const s of [1, -1]) {
    const p = prof.map(([k, z]): P2 => [ri + k * look.rim, z * half * s]), geo = ring(s > 0 ? [...p].reverse() : p, 120, s);
    if (s > 0) flipV(geo);
    add(w, geo, rimMat);
  }
  // hub with its flanges
  const hub = anodised('#1e1f22'), flange = rear ? 0.027 : 0.03;
  add(w, new THREE.LatheGeometry(([[0.0095, -0.048], [0.013, -0.046], [0.0145, -flange - 0.006], [0.0225, -flange - 0.002], [0.0225, -flange + 0.002], [0.0125, -flange + 0.01], [0.0115, 0], [0.0125, flange - 0.01], [0.0225, flange - 0.002], [0.0225, flange + 0.002], [0.0145, flange + 0.006], [0.013, 0.046], [0.0095, 0.048]] as P2[]).map(([a, b]) => new THREE.Vector2(a, b)), 28), hub, 0, 0, 0, Math.PI / 2);
  // spokes: laced in crossing pairs from the flanges to the rim
  const wires: THREE.BufferGeometry[] = [], caps: THREE.BufferGeometry[] = [], n = look.spokes;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU + (look.turn ?? 0), s = i % 2 ? 1 : -1, lead = (Math.floor(i / 2) % 2 ? 1 : -1) * 1.15, o = a + lead;
    const A = new THREE.Vector3(Math.cos(o) * 0.0205, Math.sin(o) * 0.0205, s * flange), B = new THREE.Vector3(Math.cos(a) * (ri + 0.002), Math.sin(a) * (ri + 0.002), s * 0.002);
    wires.push(stick(A, B, 0.00095, 6)); caps.push(stick(B.clone().lerp(A, 0.055), B, 0.0019, 6));
  }
  const wire = add(w, merge(wires), metal(look.spoke, 0.32)); wire.castShadow = false;
  add(w, merge(caps), metal(look.nipple, 0.35));
  // valve
  const va = -Math.PI / 2 + (look.turn ?? 0), vr = (r: number): P3 => [Math.cos(va) * r, Math.sin(va) * r, 0];
  rod(w, vr(ri + 0.002), vr(ri - 0.02), 0.0028, metal('#c9c4b4', 0.3)); rod(w, vr(ri - 0.018), vr(ri - 0.04), 0.0036, paint('#1b1c1e', 0.5));
  if (look.rotor) rotor(w, look.rotor);
}
/** Turns v round after a profile was walked backwards. */
function flipV(g: THREE.BufferGeometry) { const uv = g.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }

/** A thin straight wire, open at its ends. */
export function stick(a: THREE.Vector3, b: THREE.Vector3, r: number, round = 6): THREE.BufferGeometry {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), round, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** A short collar from a to b with flat ends and a small edge. */
export function collar(g: Parent, a: P3, b: P3, r: number, m: Mat) {
  const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), h = d.length(), e = Math.min(0.0012, h / 3);
  const k = add(g, new THREE.LatheGeometry([[0, 0], [r - e, 0], [r, e], [r, h - e], [r - e, h], [0, h]].map(([x, y]) => new THREE.Vector2(x, y)), 28), m, ...a);
  k.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return k;
}

/** Rows of small blocks on a gravel tyre: what gives it its rough outline. */
function knobs(R: number, at: (deg: number) => P2): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], n = Math.round((R * TAU) / 0.0125), up = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Vector3();
  const rows: [number, number, number, number][] = [[0, 0.0026, 0.0024, 0], [24, 0.0026, 0.0022, 0.5], [-24, 0.0026, 0.0022, 0.5], [50, 0.0034, 0.0026, 0], [-50, 0.0034, 0.0026, 0]];
  for (const [deg, half, tall, shift] of rows) for (let i = 0; i < n; i++) {
    const a = ((i + shift) / n) * TAU, [r, z] = at(deg), q = (deg * Math.PI) / 180;
    up.set(Math.cos(a) * Math.cos(q), Math.sin(a) * Math.cos(q), Math.sin(q)); t.set(-Math.sin(a), Math.cos(a), 0); s.crossVectors(t, up);
    c.set(Math.cos(a) * r, Math.sin(a) * r, z);
    const corner = (u: number, v: number, h: number) => c.clone().addScaledVector(t, u * half * (h ? 0.75 : 1)).addScaledVector(s, v * half * (h ? 0.75 : 1)).addScaledVector(up, h ? tall : -0.0005);
    const ring4: P2[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const face = (p: THREE.Vector3[], m: THREE.Vector3) => { const b = pos.length / 3; for (const e of p) { pos.push(e.x, e.y, e.z); nor.push(m.x, m.y, m.z); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    const top = ring4.map(([u, v]) => corner(u, v, 1));
    if (new THREE.Vector3().crossVectors(top[1].clone().sub(top[0]), top[2].clone().sub(top[0])).dot(up) < 0) { ring4.reverse(); top.reverse(); }
    face(top, up);
    for (let k = 0; k < 4; k++) { const [u0, v0] = ring4[k], [u1, v1] = ring4[(k + 1) % 4]; face([corner(u0, v0, 0), corner(u1, v1, 0), top[(k + 1) % 4], top[k]], t.clone().multiplyScalar((u0 + u1) / 2).addScaledVector(s, (v0 + v1) / 2)); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx);
  return g;
}

/** Brake disc on the left: a slotted steel band on a five-armed carrier. */
function rotor(g: Parent, kind: 'black' | 'steel') {
  const z = -0.052, band = new THREE.Shape(), n = 60;
  for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, r = 0.08 - 0.0012 * Math.cos(a * 12); if (i) band.lineTo(Math.cos(a) * r, Math.sin(a) * r); else band.moveTo(r, 0); }
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.0635, 0, TAU, true); band.holes.push(hole);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, r = i % 2 ? 0.069 : 0.0745, h = new THREE.Path(); h.absellipse(Math.cos(a) * r, Math.sin(a) * r, 0.0042, 0.0017, 0, TAU, true, a + 0.9); band.holes.push(h); }
  add(g, new THREE.ExtrudeGeometry(band, { depth: 0.0018, bevelEnabled: false, curveSegments: 6 }), metal('#a3a19b', 0.34), 0, 0, z - 0.0009);
  const m = kind === 'black' ? anodised('#1c1d20') : metal('#b0afaa', 0.36), arms: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, s = new THREE.Shape(), p = (r: number, t: number): P2 => [Math.cos(a + t) * r, Math.sin(a + t) * r];
    s.moveTo(...p(0.018, -0.3)); s.quadraticCurveTo(...p(0.045, -0.12), ...p(0.067, 0.28)); s.lineTo(...p(0.067, 0.4)); s.quadraticCurveTo(...p(0.044, 0.1), ...p(0.018, 0.35)); s.closePath();
    arms.push(new THREE.ExtrudeGeometry(s, { depth: 0.0022, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, z - 0.0011));
  }
  add(g, merge(arms), m); drum(g, 0.021, 0.006, m, 0, 0, z, 'z', 24);
}

// ------------------------------------------------------------------ drivetrain

/** A flat toothed wheel; `inner` is the radius of its hole. */
export function cog(teeth: number, thick: number, inner: number, o: { tip?: number; root?: number; slots?: [number, number, number] } = {}): THREE.BufferGeometry {
  const r = 0.0127 / (2 * Math.sin(Math.PI / teeth)), s = new THREE.Shape(), tip = o.tip ?? 0.0024, root = o.root ?? 0.0032;
  for (let i = 0; i < teeth; i++) for (const [k, d] of [[-0.3, -root], [-0.1, tip], [0.1, tip], [0.3, -root]]) { const a = ((i + k) / teeth) * TAU, q = r + d; if (i || k > -0.3) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
  s.closePath();
  const h = new THREE.Path(); h.absarc(0, 0, inner, 0, TAU, true); s.holes.push(h);
  // curved windows between the arms: how many, and from which radius to which
  if (o.slots) for (let i = 0, [n, r0, r1] = o.slots; i < n; i++) { const a = (i / n) * TAU, w = (TAU / n) * 0.3, q = new THREE.Path(); q.absarc(0, 0, r1, a - w, a + w, false); q.absarc(0, 0, r0, a + w, a - w, true); q.closePath(); s.holes.push(q); }
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -thick / 2);
}
export const pitchRadius = (teeth: number) => 0.0127 / (2 * Math.sin(Math.PI / teeth));

/** The gears on the rear hub, largest inside. Between the steel rims you look down on dark carriers. */
export function cassette(g: Parent, x: number, y: number, teeth: number[], m: Mat) {
  const parts: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [], z0 = 0.0205, step = 0.0375 / (teeth.length - 1);
  teeth.forEach((t, i) => {
    const r = pitchRadius(t), next = i < teeth.length - 1 ? pitchRadius(teeth[i + 1]) : 0.013, z = z0 + i * step;
    parts.push(cog(t, 0.0017, Math.max(0.0125, Math.min(r - 0.0068, next + 0.001))).rotateZ(i * 0.7).translate(x, y, z));
    dark.push(new THREE.CircleGeometry(r - 0.0045, 40).translate(x, y, z - 0.0012));
  });
  add(g, merge(parts), m); add(g, merge(dark), paint('#1f1f20', 0.6));
  drum(g, 0.0125, 0.005, metal('#8f8d88', 0.35), x, y, z0 + 0.0395, 'z', 20);
  return (i: number) => z0 + i * step;
}

/** A wheel the chain runs over: its middle, pitch radius, side (z) and turning direction (1 is anticlockwise seen from the right). */
export interface Pulley { x: number; y: number; r: number; z: number; dir: 1 | -1 }
/** The chain, link by link, around the pulleys in order. */
export function chain(g: Parent, wheels: Pulley[], plate: Mat, inner: Mat, roller: Mat) {
  const path: P3[] = [], n = wheels.length;
  // the straight part between each pair touches both
  const legs = wheels.map((a, i) => {
    const b = wheels[(i + 1) % n], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), base = Math.atan2(dy, dx), k = (a.r * a.dir - b.r * b.dir) / L, off = Math.acos(Math.max(-1, Math.min(1, k)));
    const t = base - off; // the normal pointing from the middle to the chain, for an anticlockwise wheel
    return { from: [a.x + Math.cos(t) * a.r * a.dir, a.y + Math.sin(t) * a.r * a.dir], to: [b.x + Math.cos(t) * b.r * b.dir, b.y + Math.sin(t) * b.r * b.dir] };
  });
  wheels.forEach((w, i) => {
    const a0 = Math.atan2(legs[(i + n - 1) % n].to[1] - w.y, legs[(i + n - 1) % n].to[0] - w.x), a1 = Math.atan2(legs[i].from[1] - w.y, legs[i].from[0] - w.x);
    let turn = (a1 - a0) * w.dir; while (turn < 0) turn += TAU; while (turn > TAU) turn -= TAU;
    if (turn > TAU - 0.05) turn = 0;
    const m = Math.max(1, Math.ceil(turn / 0.08));
    for (let j = 0; j <= m; j++) { const a = a0 + w.dir * turn * (j / m); path.push([w.x + Math.cos(a) * w.r, w.y + Math.sin(a) * w.r, w.z]); }
  });
  path.push(path[0]);
  const len = [0]; for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(...path[i].map((v, k) => v - path[i - 1][k])));
  const total = len[len.length - 1], links = Math.round(total / 0.0127 / 2) * 2, pins: THREE.Vector3[] = [];
  for (let i = 0, j = 1; i < links; i++) { const s = (i / links) * total; while (len[j] < s) j++; const t = (s - len[j - 1]) / (len[j] - len[j - 1] || 1); pins.push(new THREE.Vector3(...path[j - 1]).lerp(new THREE.Vector3(...path[j]), t)); }
  const plates: THREE.BufferGeometry[] = [], rollers: THREE.BufferGeometry[] = [];
  // a link plate, waisted in the middle
  const shape = (L: number, h: number) => { const s = new THREE.Shape(), e = L / 2; s.moveTo(-e, -h); s.quadraticCurveTo(0, -h * 0.45, e, -h); s.quadraticCurveTo(e + h * 1.25, -h, e + h, 0); s.quadraticCurveTo(e + h * 1.25, h, e, h); s.quadraticCurveTo(0, h * 0.45, -e, h); s.quadraticCurveTo(-e - h * 1.25, h, -e - h, 0); s.quadraticCurveTo(-e - h * 1.25, -h, -e, -h); return s; };
  const plateGeo = new THREE.ExtrudeGeometry(shape(0.0127, 0.0041), { depth: 0.0009, bevelEnabled: false, curveSegments: 2 }), q = new THREE.Quaternion(), mtx = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < links; i++) {
    const a = pins[i], b = pins[(i + 1) % links], out = i % 2 ? 0.0027 : 0.0017;
    q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(b.y - a.y, b.x - a.x));
    for (const s of [out - 0.0004, -out - 0.0005]) plates.push(plateGeo.clone().applyMatrix4(mtx.compose(a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, 0, s)), q, one)));
    rollers.push(new THREE.CylinderGeometry(0.0021, 0.0021, 0.0068, 6, 1).rotateX(Math.PI / 2).translate(a.x, a.y, a.z));
  }
  for (const o of [0, 1]) add(g, merge(plates.filter((_, i) => (i >> 1) % 2 === o)), o ? plate : inner); add(g, merge(rollers), roller);
}
