// What the surroundings are made of: ground with hills, water, trees and grass, and solid shapes gathered into a few
// large meshes. Everything is static and made once, so the graphics card has little to do for each picture.
// Lengths are metres; +z is the side the home looks out to (locations.ts).

import * as THREE from 'three';
import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js';
import { applyPbr } from './pbr';
import { grassTexture } from './textures';

/** Random numbers that are the same every time. */
export function dice(seed: number) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return Object.assign(next, { in: (lo: number, hi: number) => lo + (hi - lo) * next(), pick: <T>(l: readonly T[]) => l[Math.floor(next() * l.length)] });
}
export type Dice = ReturnType<typeof dice>;

const perlin = new ImprovedNoise();
/** Smooth noise, -1..1, with bumps about `size` metres across. */
export const noise = (x: number, z: number, size: number, k = 0) => perlin.noise(x / size + 31.7, z / size + 11.3, k + 0.37) * 1.4;
export const fbm = (x: number, z: number, size: number, k = 0) => noise(x, z, size, k) * 0.6 + noise(x, z, size / 2.1, k + 3) * 0.28 + noise(x, z, size / 4.3, k + 5) * 0.14;
/** Sharp crests, 0..1. */
export const ridges = (x: number, z: number, size: number, k = 0) => { let s = 0, a = 0.55, f = size; for (let i = 0; i < 4; i++) { const n = 1 - Math.abs(noise(x, z, f, k + i * 2)); s += a * n * n; a *= 0.5; f /= 2.05; } return s; };
export const step = (lo: number, hi: number, v: number) => { const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Distance to a rectangle around the middle; 0 inside. */
export const fromBox = (x: number, z: number, hw: number, hd: number) => Math.hypot(Math.max(0, Math.abs(x) - hw), Math.max(0, Math.abs(z) - hd));

const colors = new Map<string, THREE.Color>();
export const C = (hex: string) => { let c = colors.get(hex); if (!c) colors.set(hex, (c = new THREE.Color(hex))); return c; };

// ------------------------------------------------------------------ solid shapes

type V3 = [number, number, number];

/** Flat-sided shapes gathered into one mesh, with colours at the corners and texture coordinates in metres. */
export class Mass {
  private p: number[] = []; private n: number[] = []; private u: number[] = []; private c: number[] = []; private i: number[] = [];
  /** Where what is added next goes. */
  at = new THREE.Matrix4();
  private v = [0, 1, 2, 3].map(() => new THREE.Vector3());
  get empty() { return !this.i.length; }

  /** A rectangle, its corners counter-clockwise seen from the front. */
  quad(a: V3, b: V3, c: V3, d: V3, color: THREE.Color, w?: number, h?: number, u0 = 0, v0 = 0) {
    const [A, B, D, E] = this.v;
    A.set(...a).applyMatrix4(this.at); B.set(...b).applyMatrix4(this.at); D.set(...c).applyMatrix4(this.at); E.set(...d).applyMatrix4(this.at);
    w ??= A.distanceTo(B); h ??= B.distanceTo(D);
    const k = this.p.length / 3, flip = this.at.determinant() < 0 ? -1 : 1;
    const ux = D.x - A.x, uy = D.y - A.y, uz = D.z - A.z, vx = E.x - B.x, vy = E.y - B.y, vz = E.z - B.z;
    let nx = (uy * vz - uz * vy) * flip, ny = (uz * vx - ux * vz) * flip, nz = (ux * vy - uy * vx) * flip;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const q of [A, B, D, E]) { this.p.push(q.x, q.y, q.z); this.n.push(nx, ny, nz); this.c.push(color.r, color.g, color.b); }
    this.u.push(u0, v0, u0 + w, v0, u0 + w, v0 + h, u0, v0 + h);
    if (flip > 0) this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); else this.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  /** A triangle, its texture level with the side from a to b, which is at height `v0` of the picture. */
  tri(a: V3, b: V3, c: V3, color: THREE.Color, v0 = 0) {
    this.quad(a, b, c, c, color);
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const u = (ac[0] * (b[0] - a[0]) + ac[1] * (b[1] - a[1]) + ac[2] * (b[2] - a[2])) / w, v = v0 + Math.sqrt(Math.max(0, ac[0] ** 2 + ac[1] ** 2 + ac[2] ** 2 - u * u));
    this.u.splice(-8, 8, 0, v0, w, v0, u, v, u, v);
  }
  /** A box from corner to corner; `bottom` draws its underside too. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: THREE.Color, bottom = false) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], color);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], color);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], color);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], color);
    if (bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], color);
  }
  /** Any other shape, moved by `m` first. */
  add(g: THREE.BufferGeometry, color: THREE.Color, m = new THREE.Matrix4()) {
    const M = new THREE.Matrix4().multiplyMatrices(this.at, m), N = new THREE.Matrix3().getNormalMatrix(M), k = this.p.length / 3, v = this.v[0], flip = M.determinant() < 0;
    const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(M); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, i).applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z);
      this.u.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0); this.c.push(color.r, color.g, color.b);
    }
    const ix = g.index ? [...g.index.array] : [...Array(pos.count).keys()];
    for (let i = 0; i < ix.length; i += 3) this.i.push(k + ix[i], k + ix[i + (flip ? 2 : 1)], k + ix[i + (flip ? 1 : 2)]);
  }
  /** Moves to a spot, turned by `turn` (radians). */
  place(x: number, y: number, z: number, turn = 0, mirrorX = false, mirrorZ = false) {
    this.at.makeRotationY(turn).setPosition(x, y, z).scale(new THREE.Vector3(mirrorX ? -1 : 1, 1, mirrorZ ? -1 : 1));
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    return g;
  }
  mesh(m: THREE.Material, cast = true) {
    const o = new THREE.Mesh(this.geometry(), m);
    o.castShadow = cast; o.receiveShadow = true;
    return o;
  }
}

// ------------------------------------------------------------------ materials

const mats = new Map<string, THREE.Material>();
function once<T extends THREE.Material>(key: string, make: () => T): T {
  let m = mats.get(key) as T | undefined;
  if (!m) mats.set(key, (m = make()));
  return m;
}
/** Paint, timber, stone: takes its colour from the corners. */
export const plain = () => once('plain', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
/** Photo-scanned material tinted by the colours at the corners. */
export const scanned = (key: string) => once(`scan-${key}`, () => applyPbr(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), key));
/** Roof tiles: the colours at the corners are what the roof looks like on the whole (the photo is of dark slates). */
export const tiles = () => once('tiles', () => applyPbr(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 'roof', { exact: new THREE.Color(12.5, 13.5, 16) }));
/** Windows of other houses: dark, with the sky in them. */
export const panes = () => once('panes', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.07, metalness: 0.65, envMapIntensity: 1.3 }));
/** Windows and lamps that are lit in the evening. */
export const lit = () => once('lit', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.2, envMapIntensity: 1.3, emissive: '#ffc987', emissiveIntensity: 0 }));
export const setNight = (night: number) => { lit().emissiveIntensity = night * 0.85; };

// ------------------------------------------------------------------ ground

export interface Spot { /** Brightness and tone of the grass. */ tint: V3; sand?: number; rock?: number; soil?: number }
export interface Ground {
  height: (x: number, z: number) => number;
  look: (x: number, z: number, h: number, slope: number) => Spot;
  radius: number;
  /** Up to here (m) the ground is drawn finely, for narrow streams and steep banks. */
  fine?: number;
  colors?: { sand?: string; rock?: string; soil?: string };
  /** High mountains: ledges and gullies in the rock and the snow, seen from far away. */
  crags?: boolean;
}

/** Rings around the home, close together near it and wide apart far away. */
interface Grid { rings: number; spokes: number; at: (k: number) => number }
function gridOf({ radius, fine }: Ground): Grid {
  if (!fine) return { rings: 92, spokes: 176, at: (k) => radius * Math.pow(k / 92, 2.15) };
  const near = 92, rings = 118;
  return { rings, spokes: 264, at: (k) => (k <= near ? fine * Math.pow(k / near, 1.12) : fine * Math.pow(radius / fine, (k - near) / (rings - near))) };
}

/** The grid all of the ground and water is drawn on. */
function rings({ rings, spokes, at }: Grid): { x: number; z: number }[] {
  const out = [{ x: 0, z: 0 }];
  for (let k = 1; k <= rings; k++) for (let s = 0; s < spokes; s++) { const a = ((s + (k % 2) / 2) / spokes) * Math.PI * 2, r = at(k); out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r }); }
  return out;
}
function ringFaces({ rings, spokes }: Grid): number[] {
  const ix: number[] = [], at = (k: number, s: number) => (k ? 1 + (k - 1) * spokes + ((s + spokes) % spokes) : 0);
  for (let s = 0; s < spokes; s++) ix.push(0, at(1, s + 1), at(1, s));
  for (let k = 1; k < rings; k++) for (let s = 0; s < spokes; s++) {
    // every other ring is turned by half a step
    if (k % 2) ix.push(at(k, s), at(k, s + 1), at(k + 1, s + 1), at(k, s), at(k + 1, s + 1), at(k + 1, s));
    else ix.push(at(k, s), at(k, s + 1), at(k + 1, s), at(k, s + 1), at(k + 1, s + 1), at(k + 1, s));
  }
  return ix;
}

export function groundMesh(g: Ground, shade: (x: number, z: number) => number): THREE.Mesh {
  const grid = gridOf(g), at = rings(grid), pos = new Float32Array(at.length * 3), uv = new Float32Array(at.length * 2), col = new Float32Array(at.length * 3), splat = new Float32Array(at.length * 3);
  at.forEach(({ x, z }, i) => {
    const h = g.height(x, z), e = 0.4 + Math.hypot(x, z) * 0.01;
    const slope = Math.hypot(g.height(x + e, z) - h, g.height(x, z + e) - h) / e, s = g.look(x, z, h, slope), k = shade(x, z);
    pos.set([x, h, z], i * 3); uv.set([x, z], i * 2);
    col.set([s.tint[0] * k, s.tint[1] * k, s.tint[2] * k], i * 3); splat.set([s.sand ?? 0, s.rock ?? 0, s.soil ?? 0], i * 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('splat', new THREE.BufferAttribute(splat, 3));
  geo.setIndex(ringFaces(grid)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, groundMaterial(g.colors ?? {}, !!g.crags));
  m.receiveShadow = true;
  m.renderOrder = 3; // after the house and the trees, so that what they hide is not coloured in
  return m;
}

/** Grass that does not repeat visibly, going over into sand, rock and bare soil where the ground says so. */
function groundMaterial(c: NonNullable<Ground['colors']>, crags: boolean) {
  const sand = c.sand ?? '#cdb98f', rock = c.rock ?? '#85827b', soil = c.soil ?? '#5d4c38';
  return once(`ground${sand}${rock}${soil}${crags}`, () => {
    const m = applyPbr(new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 1, vertexColors: true, envMapIntensity: 0.7 }), 'grass', { photoOnly: true });
    m.onBeforeCompile = (s) => {
      for (const [k, v] of [['uSand', sand], ['uRock', rock], ['uSoil', soil]]) s.uniforms[k] = { value: new THREE.Color(v) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 splat; varying vec3 vSplat;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSplat = splat;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSplat; uniform vec3 uSand, uRock, uSoil;')
        .replace('#include <map_fragment>', `
          vec3 g1 = texture2D(map, vMapUv).rgb, g2 = texture2D(map, vMapUv * 0.21 + 0.37).rgb;
          vec3 gr = mix(g1, g2, 0.5);
          float lu = dot(gr, vec3(0.3, 0.55, 0.15));
          gr = mix(gr, lu * vec3(1.0, 1.02, 0.52), 0.45) * vec3(0.62, 0.72, 0.62);
          float gn = lu / 0.21;
          vec3 sp = vSplat;
          ${crags ? `
          float c1 = dot(texture2D(map, vMapUv * vec2(0.021, 0.013)).rgb, vec3(1.4, 2.6, 0.7)), c2 = dot(texture2D(map, vMapUv * 0.083 + 0.2).rgb, vec3(1.4, 2.6, 0.7));
          float cr = clamp(c1 * 0.6 + c2 * 0.4, 0.3, 1.8), high = clamp(sp.x + sp.y, 0.0, 1.0);
          sp.x = high * smoothstep(0.32, 0.6, sp.x + (cr - 1.0) * 0.75);
          sp.y = high * (1.0 - sp.x);
          float shade = mix(1.0, mix(0.45, 1.3, clamp(cr - 0.4, 0.0, 1.2)), sp.y);` : 'const float shade = 1.0;'}
          gr = mix(gr, uSand * mix(1.0, gn, 0.22), smoothstep(0.0, 1.0, sp.x + (gn - 1.0) * 0.35 * sp.x * (1.0 - sp.x) * 4.0));
          gr = mix(gr, uSoil * mix(1.0, gn, 0.6), clamp(sp.z, 0.0, 1.0));
          gr = mix(gr, uRock * shade * mix(1.0, gn, 0.55), clamp(sp.y, 0.0, 1.0));
          diffuseColor.rgb *= gr;`);
    };
    m.customProgramCacheKey = () => `ground${crags}`;
    return m;
  });
}

// ------------------------------------------------------------------ water

let ripple: THREE.DataTexture | null = null;
/** Small waves as a normal map that tiles. */
function ripples(): THREE.DataTexture {
  if (ripple) return ripple;
  const N = 256, r = dice(5), waves = Array.from({ length: 26 }, () => { const a = r.in(-0.9, 0.9), f = r.in(3, 26); return { x: Math.round(Math.sin(a) * f), y: Math.round(Math.cos(a) * f), p: r.in(0, 6.28), a: 1 / Math.pow(f, 1.05) }; }).filter((w) => w.x || w.y);
  const d = new Uint8Array(N * N * 4), T = Math.PI * 2;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let dx = 0, dy = 0;
    for (const w of waves) { const s = Math.cos(((w.x * i + w.y * j) / N) * T + w.p) * w.a; dx += s * w.x; dy += s * w.y; }
    const x = -dx * 0.11, y = -dy * 0.11, l = Math.hypot(x, y, 1), k = (j * N + i) * 4;
    d[k] = (x / l * 0.5 + 0.5) * 255; d[k + 1] = (y / l * 0.5 + 0.5) * 255; d[k + 2] = (0.5 / l + 0.5) * 255; d[k + 3] = 255;
  }
  ripple = new THREE.DataTexture(d, N, N);
  ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping; ripple.repeat.setScalar(1 / 9);
  ripple.generateMipmaps = true; ripple.minFilter = THREE.LinearMipmapLinearFilter; ripple.magFilter = THREE.LinearFilter; ripple.anisotropy = 8; ripple.needsUpdate = true;
  return ripple;
}

/** Water at height `y` wherever the ground is lower, clear at the edge and dark where it is deep. */
export function waterMesh(g: Ground, y: number, deep = '#1d4654', shallow = '#5f8d86'): THREE.Mesh {
  const grid = gridOf(g), at = rings(grid), pos: number[] = [], uv: number[] = [], col: number[] = [], nor: number[] = [], d = C(deep), s = C(shallow), depth = at.map(({ x, z }) => y - g.height(x, z));
  at.forEach(({ x, z }, i) => {
    const k = step(0, 2.6, depth[i]);
    pos.push(x, y, z); uv.push(x, z); nor.push(0, 1, 0);
    col.push(mix(s.r, d.r, k), mix(s.g, d.g, k), mix(s.b, d.b, k), mix(0.12, 0.97, step(-0.1, 1.1, depth[i])));
  });
  const all = ringFaces(grid), ix: number[] = [];
  for (let i = 0; i < all.length; i += 3) if (Math.max(depth[all[i]], depth[all[i + 1]], depth[all[i + 2]]) > -0.05) ix.push(all[i], all[i + 1], all[i + 2]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(ix);
  const m = new THREE.Mesh(geo, once('water', () => new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.1, metalness: 0.05, normalMap: ripples(), normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.25, depthWrite: false })));
  m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ leaves

/** The pictures all leaves are cut from, 4 x 2 on one sheet. */
const enum Tile { Leaves, Bough, Spruce, Round, Pine, Blades, Reeds, Birch }
const TS = 256;
let sheet: THREE.DataTexture | null = null;

function foliageSheet(): THREE.DataTexture {
  if (sheet) return sheet;
  const mk = (fill: string) => { const c = document.createElement('canvas'); c.width = TS * 4; c.height = TS * 2; const x = c.getContext('2d', { willReadFrequently: true })!; x.fillStyle = fill; x.fillRect(0, 0, c.width, c.height); return x; };
  const col = mk('#47602f'), alp = mk('#000'), r = dice(11);
  const both = (fn: (x: CanvasRenderingContext2D) => void, style: string, line = false) => { for (const x of [col, alp]) { x.fillStyle = x.strokeStyle = x === alp ? '#fff' : style; x.beginPath(); fn(x); if (line) x.stroke(); else x.fill(); } };
  const tone = (h: number, s: number, l: number) => `hsl(${h + r.in(-7, 7)} ${s + r.in(-6, 6)}% ${l}%)`;
  const tile = (t: number, bg: string, draw: () => void) => {
    const x0 = (t % 4) * TS, y0 = Math.floor(t / 4) * TS;
    for (const x of [col, alp]) { x.save(); x.beginPath(); x.rect(x0 + 3, y0 + 3, TS - 6, TS - 6); x.clip(); x.translate(x0, y0); }
    col.fillStyle = bg; col.fillRect(0, 0, TS, TS);
    draw();
    col.restore(); alp.restore();
  };
  const leaf = (x: number, y: number, len: number, w: number, a: number, style: string) => both((c) => c.ellipse(x, y, len, w, a, 0, 7), style);
  tile(Tile.Leaves, '#4b6630', () => {
    for (let i = 0; i < 520; i++) { const a = r.in(0, 6.28), q = Math.pow(r(), 0.62) * 112, k = i / 520; leaf(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, r.in(5, 10), r.in(3, 5), r.in(0, 6.28), tone(86, 27, 17 + k * 17 + r.in(-3, 4))); }
  });
  tile(Tile.Bough, '#2f4a30', () => { // grows from the left edge to the right
    both((c) => { c.lineWidth = 5; c.moveTo(4, 128); c.lineTo(246, 128); }, '#4a3a28', true);
    for (let i = 0; i < 34; i++) {
      const x = 8 + i * 7, len = (1 - i / 38) * 96 + 10;
      for (const s of [-1, 1]) {
        const ex = x + len * 0.62, ey = 128 + s * len;
        for (let k = 0; k < 12; k++) { const t = k / 12, px = mix(x, ex, t), py = mix(128, ey, t); if (r() < 0.12 + t * 0.2) continue; both((c) => { c.lineWidth = 2.7; c.moveTo(px, py); c.lineTo(px + r.in(9, 16), py + s * r.in(-3, 9)); c.moveTo(px, py); c.lineTo(px + r.in(-7, 1), py + s * r.in(8, 14)); }, tone(104, 18, 17 + t * 20 + (x / 256) * 6), true); }
      }
    }
  });
  const conifer = (hue: number) => {
    both((c) => { c.rect(124, 200, 8, 56); }, '#4d3d2c');
    for (let y = 244; y > 8; y -= 3.2) {
      const t = (y - 8) / 236, w = Math.pow(t, 0.86) * 78 * (0.8 + 0.28 * Math.sin(y * 0.55)) + 3;
      for (let i = 0; i < 9 + w / 5; i++) { const x = r.in(-1, 1), px = 128 + x * w, py = y + Math.abs(x) * 9; if (py > 246) continue; both((c) => { c.lineWidth = 3.6; c.moveTo(px, py); c.lineTo(px + Math.sign(x) * r.in(4, 12), py + r.in(3, 9)); }, tone(hue, 17, 12 + (1 - t) * 6 + (x < 0 ? 5 : 0) + r.in(0, 9)), true); }
    }
  };
  tile(Tile.Spruce, '#2b4530', () => conifer(112));
  /** A tree seen from far away: balls of leaves, lit from above. */
  const crown = (balls: [number, number, number][], hue: number, sat: number, lum: number, trunk: string, tw: number) => {
    both((c) => { c.moveTo(128 - tw, 254); c.lineTo(128 - tw * 0.4, 100); c.lineTo(128 + tw * 0.4, 100); c.lineTo(128 + tw, 254); }, trunk);
    for (let k = 0; k < 520; k++) {
      const [bx, by, br] = balls[k % balls.length], a = r.in(0, 6.28), q = Math.sqrt(r()) * br, x = bx + Math.cos(a) * q, y = by + Math.sin(a) * q * 0.9;
      leaf(x, y, r.in(5, 9), r.in(3.5, 6), r.in(0, 3), tone(hue, sat, lum + ((by - y) / br) * 9 + ((128 - y) / 128) * 6 + r.in(-4, 5)));
    }
  };
  tile(Tile.Round, '#4b6630', () => crown([[128, 74, 62], [82, 112, 52], [174, 110, 54], [128, 140, 62], [66, 146, 34], [190, 148, 36]], 86, 26, 23, '#4b3e30', 7));
  tile(Tile.Pine, '#41583a', () => crown([[128, 44, 36], [92, 66, 30], [166, 62, 32], [128, 84, 36], [78, 92, 18], [180, 96, 18]], 100, 16, 22, '#7b5a45', 5));
  tile(Tile.Birch, '#67803c', () => crown([[128, 52, 38], [108, 92, 40], [150, 96, 42], [122, 136, 46], [150, 162, 34], [98, 168, 28]], 78, 28, 30, '#d9d6cc', 4));
  const blades = (n: number, hue: number, sat: number, lum: number, w: number, spread: number, head: boolean) => {
    for (let i = 0; i < n; i++) {
      const x = 128 + r.in(-0.5, 0.5) * spread * 0.55, h = r.in(110, 236), lean = r.in(-0.5, 0.5) * spread * 0.9, ex = Math.max(8, Math.min(248, x + lean)), ey = 254 - h;
      both((c) => { c.moveTo(x - w, 256); c.quadraticCurveTo(x + lean * 0.15 - w * 0.6, 256 - h * 0.6, ex, ey); c.quadraticCurveTo(x + lean * 0.15 + w * 0.8, 256 - h * 0.6, x + w, 256); }, tone(hue, sat, lum + r.in(-7, 9)));
      if (head && i % 2) leaf(ex, ey + 12, 15, 4.5, Math.PI / 2 + lean * 0.004, tone(33, 32, 40));
    }
  };
  tile(Tile.Blades, '#6d8446', () => blades(130, 84, 27, 38, 2.6, 250, false));
  tile(Tile.Reeds, '#93905a', () => blades(44, 58, 24, 42, 4, 200, true));

  const w = TS * 4, h = TS * 2, c = col.getImageData(0, 0, w, h).data, a = alp.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + x) * 4, t = ((h - 1 - y) * w + x) * 4; d[t] = c[s]; d[t + 1] = c[s + 1]; d[t + 2] = c[s + 2]; d[t + 3] = a[s]; }
  sheet = new THREE.DataTexture(d, w, h);
  sheet.colorSpace = THREE.SRGBColorSpace; sheet.generateMipmaps = true; sheet.minFilter = THREE.LinearMipmapLinearFilter; sheet.magFilter = THREE.LinearFilter; sheet.anisotropy = 4; sheet.needsUpdate = true;
  return sheet;
}

/** Leaves are lit as part of the whole crown: the same from both sides. */
const foliage = () => once('foliage', () => {
  const m = new THREE.MeshLambertMaterial({ map: foliageSheet(), alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  m.customProgramCacheKey = () => 'foliage';
  return m;
});

/** Cut-out cards of leaves gathered into one shape. */
class Cards {
  private p: number[] = []; private n: number[] = []; private u: number[] = []; private c: number[] = []; private i: number[] = [];
  /** A card from its middle, spanned by `a` (to the right) and `b` (up); `normal` gives the light at a corner. */
  add(t: Tile, o: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, normal: (p: THREE.Vector3) => THREE.Vector3, light = 1) {
    const k = this.p.length / 3, u0 = (t % 4) / 4, v0 = t < 4 ? 0.5 : 0, e = 0.004;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const q = o.clone().addScaledVector(a, x).addScaledVector(b, y), n = normal(q).normalize();
      this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.c.push(light, light, light);
      this.u.push(u0 + (x > 0 ? 0.25 - e : e), v0 + (y > 0 ? 0.5 - 2 * e : 2 * e));
    }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [k, v, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s));
    g.setIndex(this.i);
    return g;
  }
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

function limb(m: Mass, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, color: string, sides = 6) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), sides, 1, true);
  m.add(g, C(color), new THREE.Matrix4().compose(a.clone().addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), V(1, 1, 1)));
}

export type Tree = 'oak' | 'willow' | 'birch' | 'tallbirch' | 'pine' | 'spruce' | 'bush';
export type Tuft = 'grass' | 'reeds';
interface Shape { leaves: THREE.BufferGeometry; wood?: THREE.BufferGeometry; /** Its height as modelled (m). */ h: number }

/** A crown of leaf cards over a few balls, on a trunk with limbs. `thin`: how much light comes through it to its underside. */
function leafy(r: Dice, h: number, balls: [number, number, number, number][], cards: number, size: number, bark: string, girth: number, light = 1, thin = 0): Shape {
  const c = new Cards(), w = new Mass(), mid = V(0, balls.reduce((s, b) => s + b[1], 0) / balls.length - h * 0.08, 0), top = Math.max(...balls.map((b) => b[1] + b[3])), low = Math.min(...balls.map((b) => b[1] - b[3]));
  for (let i = 0; i < cards; i++) {
    const [bx, by, bz, br] = balls[i % balls.length], d = V(r.in(-1, 1), r.in(-0.75, 1), r.in(-1, 1)).normalize(), q = r.in(0.62, 0.98);
    const o = V(bx + d.x * br * q, by + d.y * br * q * 0.85, bz + d.z * br * q);
    const face = d.clone().add(V(r.in(-0.6, 0.6), r.in(-0.3, 0.6), r.in(-0.6, 0.6))).normalize(), a = V(r.in(-1, 1), r.in(-1, 1), r.in(-1, 1)).cross(face).normalize(), b = face.clone().cross(a), s = size * r.in(0.75, 1.2);
    c.add(Tile.Leaves, o, a.multiplyScalar(s), b.multiplyScalar(s), (p) => p.clone().sub(mid).normalize().add(V(0, 0.35 + thin, 0)), light * mix(0.62 + thin * 0.3, 1.12, step(low, top, o.y)) * mix(0.72, 1, q));
  }
  if (girth) {
    const fork = V(r.in(-0.1, 0.1), Math.max(0.5, low + (top - low) * 0.28), r.in(-0.1, 0.1));
    limb(w, V(0, -0.3, 0), fork, girth, girth * 0.68, bark, 8);
    for (const [x, y, z, br] of balls) limb(w, fork.clone().add(V(0, -0.15, 0)), V(x, y + br * 0.1, z), girth * 0.5, girth * 0.12, bark, 5);
  }
  return { leaves: c.geometry(), wood: girth ? w.geometry() : undefined, h };
}

function spruce(r: Dice): Shape {
  const H = 12, c = new Cards(), w = new Mass();
  limb(w, V(0, -0.3, 0), V(0, H * 0.96, 0), 0.17, 0.02, '#5a4632', 6);
  for (const a of [0.2, 1.77]) c.add(Tile.Spruce, V(0, H * 0.49, 0), V(Math.cos(a) * 2.5, 0, Math.sin(a) * 2.5), V(0, H * 0.5, 0), (p) => V(p.x, 1.2, p.z), 0.6);
  for (let y = 1; y < H - 0.3; ) {
    const t = y / H, len = Math.pow(1 - t, 0.9) * 2.9 + 0.22, n = Math.round(4 + len * 1.5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + y * 2.4 + r.in(-0.2, 0.2), l = len * r.in(0.82, 1.1), drop = -0.34 - 0.2 * (1 - t) + r.in(-0.08, 0.08);
      const out = V(Math.cos(a) * Math.cos(drop), Math.sin(drop), Math.sin(a) * Math.cos(drop)), side = V(-Math.sin(a), 0, Math.cos(a)).applyAxisAngle(out, r.in(-0.5, 0.5));
      c.add(Tile.Bough, V(0, y, 0).addScaledVector(out, l / 2), out.clone().multiplyScalar(l / 2), side.multiplyScalar(l * 0.36 + 0.12), (p) => V(p.x, 0.9 + len * 0.3, p.z), mix(0.72, 1.12, t));
    }
    y += 0.3 + len * 0.17;
  }
  return { leaves: c.geometry(), wood: w.geometry(), h: H };
}

/** Two crossed pictures of a whole tree, for the ones far away. */
function picture(t: Tile, h: number, w: number): Shape {
  const c = new Cards();
  for (const a of [0.3, 1.87]) c.add(t, V(0, h / 2, 0), V(Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2), V(0, h / 2, 0), (p) => V(p.x / w, 0.35 + p.y / h * 0.6, p.z / w), 1.05);
  return { leaves: c.geometry(), h };
}
function tuft(t: Tile, h: number, w: number): Shape {
  const c = new Cards();
  for (const a of [0, 1.05, 2.1]) c.add(t, V(0, h * 0.48, 0), V(Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2), V(0, h / 2, 0), () => V(0, 1, 0), 1);
  return { leaves: c.geometry(), h };
}

const shapes = new Map<string, Shape>();
function shape(kind: Tree | Tuft, far: boolean, v: number): Shape {
  const key = `${kind}${far}${v}`;
  let s = shapes.get(key);
  if (s) return s;
  const r = dice(101 + v * 17 + kind.length);
  const ring = (n: number, y: number, q: number, br: number): [number, number, number, number][] => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + r.in(-0.3, 0.3) + v; return [Math.cos(a) * q, y + r.in(-0.4, 0.4), Math.sin(a) * q, br * r.in(0.85, 1.15)]; });
  if (kind === 'grass') s = tuft(Tile.Blades, 0.42, 0.85);
  else if (kind === 'reeds') s = tuft(Tile.Reeds, 1.5, 1.1);
  else if (kind === 'bush') s = far ? leafy(r, 1.2, [[0, 0.6, 0, 0.6]], 7, 0.55, '#4b3e30', 0) : leafy(r, 1.2, [[0, 0.62, 0, 0.6], [0.2, 0.4, 0.1, 0.5], [-0.2, 0.42, -0.1, 0.5]], 26, 0.36, '#4b3e30', 0);
  else if (far) s = kind === 'spruce' ? picture(Tile.Spruce, 12, 6.6) : kind === 'pine' ? picture(Tile.Pine, 13, 9) : kind === 'birch' ? picture(Tile.Birch, 10, 7.4) : kind === 'tallbirch' ? picture(Tile.Birch, 18, 8) : picture(Tile.Round, 8.5, 9);
  else if (kind === 'spruce') s = spruce(r);
  else if (kind === 'pine') s = leafy(r, 13, [...ring(4, 9.6, 1.5, 1.35), ...ring(3, 11.3, 0.8, 1.2), [1.7, 7.9, 0.3, 0.85]], 120, 0.85, '#7d5c48', 0.17);
  else if (kind === 'willow') s = leafy(r, 10, [...ring(9, 2.7, 3.3, 1.15), ...ring(8, 4.5, 3, 1.25), ...ring(6, 6.4, 2.2, 1.3), ...ring(3, 8, 1, 1.25), [0, 9, 0, 0.95]], 820, 0.46, '#6b6252', 0.36, 2.6, 0.6);
  // drawn up by its neighbours: a long bare trunk under a narrow crown
  else if (kind === 'tallbirch') s = leafy(r, 18, [...ring(3, 7.6, 1.2, 0.8), ...ring(4, 9.3, 1.35, 0.95), ...ring(4, 11.2, 1.3, 1.05), ...ring(3, 13, 1.05, 1.1), ...ring(3, 14.8, 0.65, 1), [0.1, 16.3, 0, 0.8], [0, 17.3, 0.1, 0.5]], 300, 0.5, '#dbd7cc', 0.17, 1.6, 0.8);
  else if (kind === 'birch') s = leafy(r, 10, [...ring(3, 4.3, 0.9, 1.15), ...ring(3, 6.2, 0.85, 1.2), ...ring(2, 7.8, 0.5, 1), [0, 9, 0, 0.75]], 150, 0.62, '#d8d5cb', 0.13);
  else s = leafy(r, 8.5, [...ring(5, 4.1, 1.95, 1.55), ...ring(4, 5.8, 1.3, 1.6), [0, 7, 0, 1.45]], 190, 0.86, '#5b4b3a', 0.24);
  for (const g of [s.leaves, s.wood]) if (g) g.userData.shared = true;
  shapes.set(key, s);
  return s;
}

const TINT: Record<Tree | Tuft, string> = { oak: '#ffffff', willow: '#e2f0ff', birch: '#fdf3cc', tallbirch: '#e9f0b6', pine: '#cddbd0', spruce: '#ffffff', bush: '#e2efd2', grass: '#adbd92', reeds: '#ffffff' };

const BARK: Record<Tree | Tuft, string> = { oak: '#5b4b3a', willow: '#6b6252', birch: '#d8d5cb', tallbirch: '#dbd7cc', pine: '#7d5c48', spruce: '#5a4632', bush: '#4b3e30', grass: '#4b3e30', reeds: '#4b3e30' };

/** Everything that grows, gathered by shape. */
export class Plants {
  private all = new Map<string, { s: Shape; near: boolean; cast: boolean; list: { m: THREE.Matrix4; c: THREE.Color; tone: THREE.Color }[] }>();
  /** Trees close by darken the ground under them. */
  private shadows: { x: number; z: number; r: number }[] = [];
  constructor(private r: Dice, /** Trees further away than this are pictures. */ private near = 46, /** Trees further away than this throw no shadow of their own, only the dark patch under them. */ private reach = 27) {}

  /** `h`: its height (m). `whole`: never a picture, however far away. */
  add(kind: Tree | Tuft, x: number, y: number, z: number, h: number, tint?: string, whole = false) {
    const d = Math.hypot(x, z), small = kind === 'grass' || kind === 'reeds', far = !small && !whole && d > this.near, cast = !small && d < this.reach, v = cast ? Math.floor(this.r() * 2) : 0, key = `${kind}${far}${cast}${v}`;
    let e = this.all.get(key);
    if (!e) this.all.set(key, (e = { s: shape(kind, far, v), near: !small && !far, cast, list: [] }));
    const k = h / e.s.h, wide = k * this.r.in(0.88, 1.14);
    const c = C(TINT[kind]).clone().multiply(C(tint ?? '#ffffff')).multiplyScalar(this.r.in(0.82, 1.16));
    c.r *= this.r.in(0.94, 1.08);
    e.list.push({ m: new THREE.Matrix4().compose(V(x, y - 0.03, z), new THREE.Quaternion().setFromAxisAngle(UP, this.r.in(0, 6.28)), V(wide, k, wide)), c, tone: C(BARK[kind]) });
    if (!small && d < 90) this.shadows.push({ x, z, r: kind === 'bush' ? h * 0.7 : h * (kind === 'spruce' ? 0.22 : 0.3) });
  }
  /** Takes away what `keep` says no to, and sets the rest `lift` higher: where something is built later on. */
  refit(keep: (x: number, z: number, h: number, small: boolean) => boolean, lift: (x: number, z: number) => number) {
    for (const [key, e] of this.all) {
      const small = /^(grass|reeds)/.test(key);
      e.list = e.list.filter(({ m }) => { const t = m.elements; if (!keep(t[12], t[14], t[5] * e.s.h, small)) return false; t[13] += lift(t[12], t[14]); return true; });
    }
    this.shadows = this.shadows.filter((s) => keep(s.x, s.z, s.r * 3, false));
  }
  /** How many trees stand near a spot. */
  treesBy(x: number, z: number, r: number): number { return this.shadows.filter((s) => Math.hypot(s.x - x, s.z - z) < r + s.r * 0.5).length; }
  shade = (x: number, z: number) => {
    let k = 1;
    if (Math.hypot(x, z) < 100) for (const s of this.shadows) { const d = ((x - s.x) ** 2 + (z - s.z) ** 2) / (s.r * s.r); if (d < 4) k *= 1 - 0.42 * Math.exp(-d * 1.4); }
    return Math.max(0.45, k);
  };
  /** The leaves are drawn as copies of a few shapes; trunks and limbs go in with the other solid things. */
  build(into: THREE.Object3D, solid: Mass) {
    for (const { s, near, cast, list } of this.all.values()) {
      // the closest first: what they hide is not coloured in
      list.sort((a, b) => Math.hypot(a.m.elements[12], a.m.elements[14]) - Math.hypot(b.m.elements[12], b.m.elements[14]));
      if (s.wood) for (const e of list) solid.add(s.wood, e.tone, e.m);
      const m = new THREE.InstancedMesh(s.leaves, foliage(), list.length);
      list.forEach((e, i) => { m.setMatrixAt(i, e.m); m.setColorAt(i, e.c); });
      m.castShadow = cast; m.receiveShadow = near; m.renderOrder = near ? 1 : 2;
      m.userData.leaves = true;
      // every other card is enough for a shadow
      if (cast && s.leaves.index) { const all = s.leaves.index.count; m.onBeforeShadow = (_r, _o, _c, _s, g) => g.setDrawRange(0, Math.ceil(all / 12) * 6); m.onAfterShadow = (_r, _o, _c, _s, g) => g.setDrawRange(0, Infinity); }
      m.computeBoundingSphere();
      into.add(m);
    }
  }
}

/** A tree without leaves, down to its twigs, where `m` has been placed. */
export function bareTree(m: Mass, h: number, r: Dice, color: string, spread = 1) {
  const grow = (a: THREE.Vector3, d: THREE.Vector3, len: number, thick: number, left: number) => {
    const b = a.clone().addScaledVector(d, len);
    limb(m, a, b, thick, thick * (left ? 0.62 : 0.3), color, left > 3 ? 7 : left > 1 ? 4 : 3);
    if (!left) return;
    const n = left > 2 ? 3 : 2 + Math.floor(r() * 2), from = r.in(0, 6.28);
    for (let i = 0; i < n; i++) {
      const t = i ? r.in(0.55, 1) : 1, q = (from + (i / n) * 6.283), lean = (i ? r.in(0.55, 0.95) : r.in(0.1, 0.35)) * spread;
      const side = V(Math.cos(q), 0, Math.sin(q)), e = d.clone().multiplyScalar(Math.cos(lean)).addScaledVector(side, Math.sin(lean)).add(V(0, 0.12, 0)).normalize();
      grow(a.clone().addScaledVector(d, len * t), e, len * r.in(0.62, 0.86), thick * (i ? 0.42 : 0.6), left - 1);
    }
  };
  grow(V(0, -0.2, 0), V(r.in(-0.06, 0.06), 1, r.in(-0.06, 0.06)).normalize(), h * 0.3, h * 0.022, 5);
}

/** A boulder. */
export function rock(m: Mass, x: number, y: number, z: number, size: number, r: Dice, color = '#8b8983') {
  const g = new THREE.IcosahedronGeometry(size, 2), p = g.getAttribute('position'), k = r.in(0, 50);
  for (let i = 0; i < p.count; i++) { const q = V().fromBufferAttribute(p, i), s = 1 + 0.45 * perlin.noise(q.x / size + k, q.y / size, q.z / size); p.setXYZ(i, q.x * s * 1.25, q.y * s * 0.72, q.z * s); }
  g.computeVertexNormals();
  m.add(g, C(color), new THREE.Matrix4().makeRotationY(r.in(0, 6)).setPosition(x, y + size * 0.15, z));
}
