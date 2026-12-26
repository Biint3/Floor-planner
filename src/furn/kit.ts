// The workshop for the built-in furniture: materials (photo-scanned or generated maps, see pbr.ts)
// and geometry with real thickness, rounded edges, cushions that bulge and cloth that folds.
// Local frame of every piece: origin on the floor, x = width, z = depth (back at -d/2), y up.
// Texture coordinates are in metres, so weave and grain show at their real size.

import * as THREE from 'three';
import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Surface, WoodFinish } from '../model';
import { applyPbr } from '../pbr';

// ---------------------------------------------------------------- materials

const cache = new Map<string, THREE.Material>();
function cached<T extends THREE.Material>(key: string, make: () => T): T {
  let m = cache.get(key) as T | undefined;
  if (!m) { m = make(); m.userData.key = key; cache.set(key, m); }
  return m;
}
/** A name for a material, to write it down and find it again with matFrom. */
/** Starts the grain of the wood (and the folds of cloth) from a fixed point, so a piece looks the same each time it is built. */
export const startGrain = (n: number) => { uvSeed = (n * 0.377) % 7; };
export const matKey = (m: Mat): string => (m.userData.key as string | undefined) ?? 'woodoak';
export function matFrom(key: string): Mat {
  const [, name, color, rest] = /^([a-zA-Z]+)(#[0-9a-f]{6})?(.*)$/i.exec(key) ?? [];
  const num = (usual: number) => (rest ? parseFloat(rest) : usual);
  switch (color ? name : '') {
    case 'clay': return clay(color);
    case 'stone': return stoneware(color, num(0.4));
    case 'ceramic': return ceramic(color);
    case 'paint': return paint(color, num(0.5));
    case 'metal': return metal(color, num(0.3));
    case 'glass': return glass(color, num(0.2));
    case 'enamel': return enamel(color, num(0.35));
    case 'steel': return steel(color);
    case 'dyed': return dyed(color);
    case 'leather': return leather(color);
  }
  if (key === 'blackMetal') return blackMetal();
  if (key === 'blackOak') return blackOak();
  if (key === 'marble') return marble();
  const tone = key.replace(/^wood/, '') as Tone;
  return wood(tone in WOOD ? tone : 'oak');
}

export type Weave = 'linen' | 'cotton' | 'wool' | 'boucle' | 'knit';
export type Tone = 'oak' | 'light' | 'walnut' | 'white-oak';
export type Mat = THREE.Material;

/** Materials that shine: how much brighter by day and in the evening than they were made. */
const LAMPS: { m: THREE.MeshStandardMaterial; made: number; day: number; night: number }[] = [];
let evening = 0;
function lamp<T extends THREE.MeshStandardMaterial>(m: T, day: number, night: number): T {
  m.userData.lamp = true;
  const l = { m, made: m.emissiveIntensity, day, night };
  LAMPS.push(l); shine(l);
  return m;
}
const shine = (l: (typeof LAMPS)[0]) => { l.m.emissiveIntensity = l.made * (l.day + (l.night - l.day) * evening); };
/** Turns the lamps up towards the evening (0 by day, 1 at night). */
export function lampsAt(night: number) { evening = night; LAMPS.forEach(shine); }

/** Lighter (k > 0) or darker variant of a colour. */
export const tint = (c: string, k: number) => '#' + new THREE.Color(c).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#000000'), Math.abs(k)).getHexString();

/** Woven cloth in a colour: upholstery linen, bedding cotton, wool rugs, bouclé, chunky knit. */
export const fabric = (color: string, weave: Weave = 'linen') => cached(`fab${color}${weave}`, () => applyPbr(worn(Object.assign(new THREE.MeshPhysicalMaterial({
  color, roughness: 0.95, side: THREE.DoubleSide,
  sheen: weave === 'cotton' ? 0.15 : 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.4),
}), { userData: { color } }), weave === 'cotton' ? 0.06 : 0.14), weave, { color }));
export const leather = (color: string) => cached(`leather${color}`, () => applyPbr(worn(Object.assign(new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.5 }), { name: 'leather' }), 0.32), 'leather', { color }));
/** What a sofa in this colour is covered in: cognac is a leather colour, the rest is cloth. */
export const upholstery = (color: string): Mat => (color.toLowerCase() === '#7b4a3a' ? leather('#7d4a30') : fabric(color));
const WOOD: Record<Tone, string> = { oak: '#b98a58', light: '#d9bd95', walnut: '#6b4a34', 'white-oak': '#cdb795' };
export const wood = (tone: Tone = 'oak') => cached(`wood${tone}`, () => applyPbr(worn(new THREE.MeshStandardMaterial({ color: WOOD[tone], roughness: 0.6 }), 0.16), `veneer-${tone}`));
export const paint = (color: string, rough = 0.5) => cached(`paint${color}${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough }));
/** Hard glossy lacquer or enamel (bike frames, cars, appliances). */
export const enamel = (color: string, rough = 0.35) => cached(`enamel${color}${rough}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.06 }));
export const metal = (color = '#c8ccd0', rough = 0.3) => cached(`metal${color}${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 1 }));
export const chrome = () => metal('#e2e5e8', 0.09);
export const brass = () => metal('#b98f4e', 0.28);
export const blackMetal = () => cached('blackMetal', () => new THREE.MeshStandardMaterial({ color: '#232427', roughness: 0.48, metalness: 0.35 }));
export const steel = (color = '#c6c9cc') => cached(`steel${color}`, () => applyPbr(new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 1 }), 'steel', { color }));
export const ceramic = (color = '#f8f8f6') => cached(`ceramic${color}`, () => Object.assign(new THREE.MeshPhysicalMaterial({ color, roughness: 0.16, clearcoat: 0.7, clearcoatRoughness: 0.04 }), { userData: { thrown: 0.6 } }));
export const clay = (color: string) => cached(`clay${color}`, () => Object.assign(new THREE.MeshStandardMaterial({ color, roughness: 0.88 }), { userData: { thrown: 0 } }));
/** Speckled stoneware from the wheel; `gloss` is how much of a glaze there is over it (0 is bare clay). */
export const stoneware = (color: string, gloss = 0.4) => cached(`stone${color}${gloss}`, () => applyPbr(new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, clearcoat: gloss, clearcoatRoughness: 0.12, side: THREE.DoubleSide }), 'glaze', { color, rough: gloss ? 1.05 : 1.7 }));
/** What a small pot, cup or vase of a plain ceramic or clay is made of when it is seen from near. */
export const thrown = (m: Mat): Mat => (m.userData.thrown === undefined ? m : stoneware('#' + (m as THREE.MeshStandardMaterial).color.getHexString(), m.userData.thrown as number));
export const marble = () => cached('marble', () => applyPbr(new THREE.MeshPhysicalMaterial({ color: '#efeeeb', roughness: 0.22, clearcoat: 0.4, clearcoatRoughness: 0.08 }), 'marble'));
export const concrete = () => cached('concreteTop', () => applyPbr(new THREE.MeshStandardMaterial({ color: '#b9b7b2', roughness: 0.6 }), 'concrete'));
export const wicker = () => cached('wicker', () => applyPbr(new THREE.MeshStandardMaterial({ color: '#b48a52', roughness: 0.8, side: THREE.DoubleSide }), 'wicker'));
/** Woven paper-cord chair seat; mapped once over the seat (UV 0..1). */
export const cord = () => cached('cord', () => applyPbr(new THREE.MeshStandardMaterial({ color: '#cdb584', roughness: 0.85 }), 'cord', { repeat: 1 }));
export const rubber = () => paint('#1b1c1e', 0.85);
export const plastic = (color: string) => paint(color, 0.38);
export const glassDark = () => cached('glassDark', () => new THREE.MeshPhysicalMaterial({ color: '#0b0c0e', roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02 }));
/** Clear glass, seen by its tint and reflections. */
export const glass = (color = '#dcebee', opacity = 0.2) => cached(`glass${color}${opacity}`, () => Object.assign(new THREE.MeshPhysicalMaterial({ color, roughness: 0.03, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.4 }), { userData: { noShadow: true }, onBeforeCompile: edged }));
/** Glass is clear where you look straight through it, and denser along its edges and where something is reflected. */
function edged(s: { fragmentShader: string }) {
  s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
	float rimGlass = pow( 1.0 - saturate( abs( dot( normal, normalize( vViewPosition ) ) ) ), 2.5 );
	diffuseColor.a = mix( diffuseColor.a * 0.55, min( 1.0, diffuseColor.a * 2.0 + 0.3 ), rimGlass );
	diffuseColor.a = max( diffuseColor.a, min( 1.0, dot( totalSpecular, vec3( 0.33 ) ) ) );
	#include <opaque_fragment>`);
}
/** Handled and lived with: the colour drifts a little over the piece, darker here and lighter there, so that large plain parts
 * don't look printed. Worked out from the place on the piece, so it never repeats. */
function worn<T extends THREE.Material>(m: T, much: number): T {
  m.customProgramCacheKey = () => `worn${much}`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorn = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
	varying vec3 vWorn;
	float wornHash( vec3 p ) { p = fract( p * 0.3183 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
	float wornNoise( vec3 p ) {
		vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
		return mix( mix( mix( wornHash( i ), wornHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( wornHash( i + vec3( 0, 1, 0 ) ), wornHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
			mix( mix( wornHash( i + vec3( 0, 0, 1 ) ), wornHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( wornHash( i + vec3( 0, 1, 1 ) ), wornHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
	}`).replace('#include <map_fragment>', `#include <map_fragment>
	diffuseColor.rgb *= 1.0 + ${much.toFixed(3)} * ( wornNoise( vWorn * 5.0 + 3.0 ) * 1.2 + wornNoise( vWorn * 17.0 ) * 0.8 - 1.1 );`);
  };
  return m;
}
export const mirror = () => metal('#eef1f3', 0.03);
export const glow = (color = '#ffe3b4', intensity = 0.75) => cached(`glow${color}${intensity}`, () => lamp(Object.assign(new THREE.MeshStandardMaterial({ color: '#fbf1de', emissive: color, emissiveIntensity: intensity, roughness: 0.9, side: THREE.DoubleSide }), { userData: { noShadow: true } }), 1.4, 2.2));
export const shade = (color = '#f1e7d5') => cached(`shade${color}`, () => lamp(Object.assign(applyPbr(new THREE.MeshStandardMaterial({ color, emissive: '#ffcf94', emissiveIntensity: 0.22 * new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }).l, roughness: 0.95, side: THREE.DoubleSide }), 'linen', { color }), { userData: { noShadow: true } }), 3.2, 6));
export const leafMat = (i = 0) => cached('leaf' + i, () => applyPbr(new THREE.MeshPhysicalMaterial({ color: '#3d6e2f', roughness: 0.45, side: THREE.DoubleSide, clearcoat: 0.25, clearcoatRoughness: 0.35 }), 'leaf', { repeat: 1, color: ['#ffffff', '#d6e8b4', '#c2dcd0', '#f3e9b0'][i] }));

/** Pile that lights up at grazing angles. */
export const velvet = (color: string) => cached(`velvet${color}`, () => applyPbr(new THREE.MeshPhysicalMaterial({
  color, roughness: 0.75, side: THREE.DoubleSide, sheen: 1, sheenRoughness: 0.32, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35),
}), 'cotton', { color }));
/** Oak stained black: dark, with the grain still showing. */
export const blackOak = () => cached('blackOak', () => applyPbr(new THREE.MeshStandardMaterial({ color: '#2f2c29', roughness: 0.55 }), 'veneer-walnut', { exact: new THREE.Color(0.1, 0.135, 0.19) }));
/** Oiled teak: a warm red brown. */
export const teak = () => cached('teak', () => applyPbr(worn(new THREE.MeshStandardMaterial({ color: '#8a4f2b', roughness: 0.5 }), 0.2), 'veneer-teak'));
/** Spruce under a coloured stain. */
export const stained = (color: string) => cached(`stained${color}`, () => applyPbr(worn(new THREE.MeshStandardMaterial({ color, roughness: 0.55 }), 0.12), 'spruce', { color }));
/** The skin of a peeled log, its rings like the lines on a map. Lengthwise along V, and 0.75 along U once around. */
export const peeled = (color: string) => cached(`peeled${color}`, () => applyPbr(new THREE.MeshStandardMaterial({ color, roughness: 0.75 }), 'log', { color }));
export const opal = (c: string) => cached(`opal${c}`, () => lamp(new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, side: THREE.DoubleSide, emissive: '#ffdca6', emissiveIntensity: 0.12, clearcoat: 0.5 }), 3, 6));
/** Sheet metal seen from both sides (lamp shades). */
const twoSided = (k: string, m: THREE.Material) => cached(`two${k}`, () => Object.assign(m.clone(), { side: THREE.DoubleSide }));

/** The material of a finish from looks.ts. */
export function surface(mat: Surface, color: string): Mat {
  switch (mat) {
    case 'oak': case 'light': case 'walnut': case 'white-oak': return wood(mat);
    case 'black-oak': return blackOak();
    case 'teak': return teak();
    case 'stained': return stained(color);
    case 'log': return peeled(color);
    case 'leather': return leather(color);
    case 'linen': case 'wool': case 'boucle': case 'knit': return fabric(color, mat);
    case 'velvet': return velvet(color);
    case 'jute': return cached(`jute${color}`, () => applyPbr(new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide }), 'wicker'));
    case 'shade': return shade(color);
    case 'opal': return opal(color);
    case 'gloss': return twoSided(`gloss${color}`, enamel(color, 0.3));
    case 'ceramic': return ceramic(color);
    case 'glass': return glass(color, 0.6);
    case 'marble': return marble();
    case 'linoleum': return paint(color, 0.8);
    case 'stone': case 'concrete': return cached(`${mat}${color}`, () => applyPbr(new THREE.MeshStandardMaterial({ color, roughness: 0.8 }), 'concrete', { color: mat === 'stone' ? color : undefined }));
    case 'clay': return stoneware(color, 0);
    case 'wicker': return wicker();
    case 'iron': return paint(color, 0.62);
    case 'steel': return steel();
    case 'chrome': return chrome();
    case 'brass': return twoSided('brass', brass());
    case 'metal': return metal(color, 0.32);
    case 'black-metal': return twoSided('blackMetal', blackMetal());
    case 'galvanised': return metal(color, 0.42);
    default: return paint(color, 0.42);
  }
}

/** Finish of the piece being built (interior styles set it); null keeps each part's own wood. */
let FINISH: WoodFinish | undefined;
/** Cushion / throw colour of the piece being built (styles set it). */
let ACCENT: string | undefined;
/** Colour the user picked for a piece whose main surface is wood, lacquer, metal or ceramic. */
let PICK: string | undefined;
/** Finish picked for the piece being built, and whether it goes on its wood too (a table) or only on what the builder covers (a sofa). */
let LOOK: { mat: Surface; m: Mat } | undefined;
let LOOK_WOOD = false;
export const setStyle = (finish?: WoodFinish, accent?: string, pick?: string, look?: { mat: Surface; color: string }, onWood = false) => {
  FINISH = finish; ACCENT = accent; PICK = pick; LOOK = look && { mat: look.mat, m: surface(look.mat, look.color) }; LOOK_WOOD = onWood;
};
/** The picked finish, or what the piece has otherwise. */
export const skin = (usual: () => Mat): Mat => LOOK?.m ?? usual();
const TOP_ONLY = new Set<Surface>(['marble', 'linoleum']);
/** Table top: the only part that stone and linoleum go on. */
export const topOf = (tone: Tone = 'oak'): Mat => (LOOK && TOP_ONLY.has(LOOK.mat) ? LOOK.m : wf(tone));
/** Metal parts of a piece: the finish when that is a metal or a paint, not its wood. */
export const fittings = (usual: () => Mat): Mat => (LOOK ? (LOOK.mat === 'paint' || LOOK.mat === 'black-metal' || LOOK.mat === 'galvanised' ? LOOK.m : usual()) : PICK ? paint(PICK, 0.4) : usual());
/** The colour picked for this piece, or its usual one. */
export const own = (c: string) => PICK ?? c;
/** A wooden surface in any colour: browns are stained so the grain shows, the rest is painted. */
export function dyed(color: string): Mat {
  const h = new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  if (h.h < 0.045 || h.h > 0.13 || h.s < 0.22 || h.s > 0.7 || h.l < 0.18 || h.l > 0.78) return paint(color, 0.45);
  // the grain photo's own average colour is divided out, so the wood comes out as picked
  const c = new THREE.Color(color); c.r /= 0.412; c.g /= 0.3; c.b /= 0.204;
  return cached(`dyed${color}`, () => applyPbr(new THREE.MeshStandardMaterial({ color, roughness: 0.6 }), 'veneer-light', { exact: c }));
}
export const accentOr = (c: string) => ACCENT ?? c;
/** The piece's wood: its style finish, or the part's own tone. */
export const wf = (tone: Tone = 'oak'): Mat => (LOOK && LOOK_WOOD ? (TOP_ONLY.has(LOOK.mat) ? blackOak() : LOOK.m) : PICK ? dyed(PICK) : FINISH === 'black' ? paint('#232427', 0.42) : FINISH === 'white' ? paint('#eeece7', 0.4) : wood(FINISH ?? tone));

/** A picture drawn on a canvas, as a material (prints, screens, dials). */
export const picture = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, opts: THREE.MeshStandardMaterialParameters = {}) => cached('pic' + key, () => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, ...opts });
  if (opts.emissive) m.emissiveMap = t;
  return m;
});

// ---------------------------------------------------------------- numbers

/** Small deterministic random numbers, so a piece looks the same every time. */
export function rng(seed: number) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  for (let i = 0; i < 3; i++) s = (s * 16807) % 2147483647;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
const perlin = new ImprovedNoise();
export const noise = (x: number, y: number, z = 0.37) => perlin.noise(x, y, z);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- geometry

function geometry(pos: number[], uv: number[], idx: number[], nor?: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  else weldNormals(g);
  return g;
}

/** Smooth normals across texture seams: vertices at the same place share one normal. */
export function weldNormals(g: THREE.BufferGeometry) {
  g.deleteAttribute('normal');
  g.computeVertexNormals();
  const p = g.getAttribute('position'), n = g.getAttribute('normal');
  const sums = new Map<string, [number, number, number]>();
  const key = (i: number) => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`;
  for (let i = 0; i < p.count; i++) {
    const k = key(i), s = sums.get(k);
    if (s) { s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); } else sums.set(k, [n.getX(i), n.getY(i), n.getZ(i)]);
  }
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = sums.get(key(i))!, l = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l, y / l, z / l);
  }
}

export interface BoxOpts {
  /** Edge radius (m). */
  r?: number;
  /** Outward bulge at the middle of the x, y and z faces (m). */
  puff?: [number, number, number];
  /** Height of creases and dents in the surface (m), and their size. */
  wrinkle?: number; scale?: number;
  seed?: number;
  /** Direction of the wood grain. */
  grain?: 'x' | 'y' | 'z';
  /** Moves each surface point (after rounding and bulging). */
  warp?: (p: THREE.Vector3) => void;
  /** Largest gap between surface points (m) of a soft box. */
  step?: number;
}

let uvSeed = 0;
/** A box with rounded edges, centred; with `puff`, `wrinkle` or `warp` it is finely divided and soft. */
export function boxGeo(w: number, h: number, d: number, o: BoxOpts = {}): THREE.BufferGeometry {
  const half = [w / 2, h / 2, d / 2];
  const r = clamp(o.r ?? 0.003, 1e-4, Math.min(...half) - 1e-4);
  const soft = !!(o.puff || o.wrinkle || o.warp);
  const n = r < 0.004 ? 1 : r < 0.02 ? 2 : soft ? 4 : 3;
  const step = o.step ?? 0.055;
  const axis = (k: number) => {
    const inner = half[k] - r, out: number[] = [];
    for (let i = n; i >= 1; i--) out.push(-inner - r * Math.tan((i / n) * Math.PI / 4));
    const m = soft ? Math.max(1, Math.min(40, Math.ceil((2 * inner) / step))) : 1;
    for (let i = 0; i <= m; i++) out.push(-inner + (2 * inner * i) / m);
    for (let i = 1; i <= n; i++) out.push(inner + r * Math.tan((i / n) * Math.PI / 4));
    return out;
  };
  const ax = [axis(0), axis(1), axis(2)];
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const off = (uvSeed = (uvSeed + 0.377) % 7), seed = o.seed ?? off * 13;
  const g = { x: 0, y: 1, z: 2 }[o.grain ?? 'y'];
  const p = new THREE.Vector3(), dir = new THREE.Vector3();
  const puff = o.puff ?? [0, 0, 0], sc = o.scale ?? 5;
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
    const a = (k + 1) % 3, b = (k + 2) % 3, base = pos.length / 3;
    const A = ax[a], B = ax[b];
    for (const vb of B) for (const va of A) {
      const c = [0, 0, 0]; c[k] = s * half[k]; c[a] = va; c[b] = vb;
      const q = c.map((v, i) => clamp(v, -(half[i] - r), half[i] - r));
      dir.set(c[0] - q[0], c[1] - q[1], c[2] - q[2]).normalize();
      p.set(q[0] + dir.x * r, q[1] + dir.y * r, q[2] + dir.z * r);
      if (soft) {
        const [ux, uy, uz] = [p.x / half[0], p.y / half[1], p.z / half[2]];
        const cx = 1 - ux * ux, cy = 1 - uy * uy, cz = 1 - uz * uz;
        p.x += puff[0] * ux * cy * cz; p.y += puff[1] * uy * Math.sqrt(Math.max(0, cx * cz)); p.z += puff[2] * uz * cx * cy;
        if (o.wrinkle) p.addScaledVector(dir, o.wrinkle * (noise(p.x * sc + seed, p.y * sc, p.z * sc) + 0.5 * noise(p.x * sc * 2.3, p.y * sc * 2.3 + seed, p.z * sc * 2.3)));
        o.warp?.(p);
      }
      pos.push(p.x, p.y, p.z); nor.push(dir.x, dir.y, dir.z);
      // grain runs along V on every face it lies in
      if (g === a) uv.push(vb + off, va + off); else uv.push(va + off, vb + off);
    }
    const na = A.length;
    for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < na - 1; i++) {
      const v0 = base + j * na + i, v1 = v0 + 1, v2 = v0 + na, v3 = v2 + 1;
      if (s > 0) idx.push(v0, v1, v3, v0, v3, v2); else idx.push(v0, v3, v1, v0, v2, v3);
    }
  }
  return geometry(pos, uv, idx, soft ? undefined : nor);
}

/** A surface from a function of u, v in 0..1. `size` gives the texture's metres along u and v. */
export function surfaceGeo(nu: number, nv: number, fn: (u: number, v: number) => [number, number, number], size: [number, number] = [1, 1]): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    pos.push(...fn(i / nu, j / nv)); uv.push((i / nu) * size[0], (j / nv) * size[1]);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1;
    idx.push(a, b, c + 1, a, c + 1, c);
  }
  return geometry(pos, uv, idx);
}

/** A curved sheet with thickness (moulded plywood, plastic shells). */
export function shellGeo(nu: number, nv: number, t: number, fn: (u: number, v: number) => [number, number, number], size: [number, number]): THREE.BufferGeometry {
  const mid = surfaceGeo(nu, nv, fn, size);
  const p = mid.getAttribute('position'), n = mid.getAttribute('normal');
  const at = (u: number, v: number, s: number): [number, number, number] => {
    const i = Math.round(v * nv) * (nu + 1) + Math.round(u * nu);
    return [p.getX(i) + n.getX(i) * s, p.getY(i) + n.getY(i) * s, p.getZ(i) + n.getZ(i) * s];
  };
  const parts = [surfaceGeo(nu, nv, (u, v) => at(u, v, t / 2), size), surfaceGeo(nu, nv, (u, v) => at(1 - u, v, -t / 2), size)];
  // rounded rim all the way round
  const rim: [number, number][] = [];
  for (let i = 0; i < nu; i++) rim.push([i / nu, 0]);
  for (let j = 0; j < nv; j++) rim.push([1, j / nv]);
  for (let i = nu; i > 0; i--) rim.push([i / nu, 1]);
  for (let j = nv; j > 0; j--) rim.push([0, j / nv]);
  parts.push(surfaceGeo(rim.length, 1, (a, b) => { const [u, v] = rim[Math.round(a * rim.length) % rim.length]; return at(u, v, b ? t / 2 : -t / 2); }, [1, t]));
  return merge(parts);
}

/** Turned shape: [radius, height] points from the bottom up. */
export function turnedGeo(pts: [number, number][], seg = 32): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute, R = Math.max(...pts.map((p) => p[0]));
  let s = 0; const lens = pts.map(([r, y], i) => (s += i ? Math.hypot(r - pts[i - 1][0], y - pts[i - 1][1]) : 0));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * R, lens[i % pts.length]);
  return g;
}

/** The same outline with a smooth curve through its points; two equal points in a row keep a corner. */
export function smoothed(pts: [number, number][], steps = 5): [number, number][] {
  const out: [number, number][] = [];
  let run: [number, number][] = [];
  const flush = () => {
    if (run.length > 2) out.push(...new THREE.SplineCurve(run.map(([r, y]) => new THREE.Vector2(r, y))).getPoints((run.length - 1) * steps).map((p): [number, number] => [Math.max(0, p.x), p.y]));
    else out.push(...run);
    run = [];
  };
  pts.forEach((p, i) => { run.push(p); const n = pts[i + 1]; if (n && n[0] === p[0] && n[1] === p[1]) flush(); });
  flush();
  return out.filter((p, i) => !i || p[0] !== out[i - 1][0] || p[1] !== out[i - 1][1]);
}

export interface Ring { y: number; w: number; d: number; x?: number; z?: number; n?: number }
/** Skin over stacked rounded-rectangle rings (n = 2 is an ellipse, 8 nearly a rectangle): basins, tubs, vases, shoes. */
export function loftGeo(rings: Ring[], o: { n?: number; seg?: number; bottom?: boolean; top?: boolean } = {}): THREE.BufferGeometry {
  const seg = o.seg ?? 40, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let len = 0;
  const pt = (r: Ring, a: number): [number, number, number] => {
    const e = 2 / (r.n ?? o.n ?? 2), c = Math.cos(a), s = Math.sin(a);
    return [(r.x ?? 0) + Math.sign(c) * Math.abs(c) ** e * r.w / 2, r.y, (r.z ?? 0) + Math.sign(s) * Math.abs(s) ** e * r.d / 2];
  };
  const all = [...rings];
  if (o.bottom !== false) all.unshift({ ...rings[0], w: 1e-3, d: 1e-3 });
  if (o.top !== false) all.push({ ...rings[rings.length - 1], w: 1e-3, d: 1e-3 });
  all.forEach((r, j) => {
    if (j) { const q = all[j - 1]; len += Math.hypot(r.y - q.y, (r.w - q.w) / 2, (r.d - q.d) / 2); }
    for (let i = 0; i <= seg; i++) {
      pos.push(...pt(r, (i / seg) * Math.PI * 2 + Math.PI / 4));
      uv.push((i / seg) * Math.PI * Math.max(...rings.map((q) => (q.w + q.d) / 2)), len);
    }
  });
  for (let j = 0; j < all.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1;
    idx.push(a, c + 1, b, a, c, c + 1);
  }
  return geometry(pos, uv, idx);
}

/** A bar along a smooth curve; `r` may change along it. */
export function tubeGeo(pts: number[][], r: number | ((t: number) => number), o: { closed?: boolean; seg?: number; round?: number; straight?: boolean } = {}): THREE.BufferGeometry {
  const v = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = o.straight ? polyline(v) : new THREE.CatmullRomCurve3(v, o.closed, 'centripetal');
  const seg = o.seg ?? (v.length === 2 ? 1 : v.length * 6), rad = o.round ?? 10;
  const L = curve.getLength(), R = typeof r === 'number' ? r : 1;
  const g = new THREE.TubeGeometry(curve, seg, R, rad, o.closed);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute, pos = g.getAttribute('position') as THREE.BufferAttribute, nor = g.getAttribute('normal');
  const off = (uvSeed = (uvSeed + 0.377) % 7);
  for (let i = 0; i < uv.count; i++) {
    const t = uv.getX(i), rr = typeof r === 'number' ? r : r(t);
    if (typeof r !== 'number') pos.setXYZ(i, pos.getX(i) + nor.getX(i) * (rr - 1), pos.getY(i) + nor.getY(i) * (rr - 1), pos.getZ(i) + nor.getZ(i) * (rr - 1));
    uv.setXY(i, uv.getY(i) * Math.PI * 2 * rr + off, t * L + off);
  }
  if (o.closed) return g;
  // round off both ends
  const ends = [0, 1].map((t) => {
    const p = curve.getPointAt(t), s = new THREE.SphereGeometry(typeof r === 'number' ? r : r(t), rad, 6);
    s.translate(p.x, p.y, p.z);
    return s;
  });
  return merge([g, ...ends]);
}
/** A thin stalk or stem: three-sided and open at the ends, which nobody sees. */
export function stalk(g: Parent, pts: number[][], r: number, m: Mat, seg = 5) {
  return add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), seg, r, 3), m);
}
function polyline(v: THREE.Vector3[]) {
  const c = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 1; i < v.length; i++) c.add(new THREE.LineCurve3(v[i - 1], v[i]));
  return c;
}

/** Rounded rectangle outline in the floor plane. */
export function roundRect(w: number, d: number, r: number, x = 0, z = 0, into: THREE.Path = new THREE.Shape()): THREE.Shape {
  const a = w / 2, b = d / 2, q = Math.min(r, a - 1e-4, b - 1e-4);
  into.absarc(x + a - q, z + b - q, q, 0, Math.PI / 2, false);
  into.absarc(x - a + q, z + b - q, q, Math.PI / 2, Math.PI, false);
  into.absarc(x - a + q, z - b + q, q, Math.PI, Math.PI * 1.5, false);
  into.absarc(x + a - q, z - b + q, q, Math.PI * 1.5, Math.PI * 2, false);
  into.closePath();
  return into as THREE.Shape;
}
/** A flat slab from an outline (x, z), lying with its underside at y = 0; may have holes. */
export function slabGeo(shape: THREE.Shape, h: number, bevel = 0.003, o: { grain?: 'x' | 'z'; curve?: number } = {}): THREE.BufferGeometry {
  const b = Math.min(bevel, h / 2 - 1e-4);
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: o.curve ?? 10 });
  g.translate(0, 0, b);
  g.rotateX(Math.PI / 2); g.translate(0, h, 0); // outline y → +z
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = new Float32Array(p.count * 2);
  const off = (uvSeed = (uvSeed + 0.377) % 7), gx = o.grain !== 'z';
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), side = Math.abs(n.getY(i)) < 0.5;
    const nx = Math.abs(n.getX(i)) > Math.abs(n.getZ(i));
    const u = side ? y : gx ? z : x, v = side ? (nx ? z : x) : gx ? x : z;
    uv[i * 2] = u + off; uv[i * 2 + 1] = v + off;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** A vessel with a real wall: `side` is its outside from the foot up to the rim, drawn as a smooth curve. */
export function vesselGeo(side: [number, number][], wall: number, o: { seg?: number; floor?: number; smooth?: boolean } = {}): THREE.BufferGeometry {
  const v = side.map(([r, y]) => new THREE.Vector2(r, y)), out = o.smooth === false ? v : new THREE.SplineCurve(v).getPoints(Math.min(16, v.length * 3));
  const top = out[out.length - 1], pts: THREE.Vector2[] = [new THREE.Vector2(1e-4, out[0].y + 0.0015), new THREE.Vector2(Math.max(1e-4, out[0].x - 0.004), out[0].y + 0.0015), ...out];
  // a round lip, then down the inside
  for (let i = 1; i < 4; i++) { const a = (i / 4) * Math.PI; pts.push(new THREE.Vector2(top.x - wall / 2 + (Math.cos(a) * wall) / 2, top.y + (Math.sin(a) * wall) / 2)); }
  const floor = out[0].y + (o.floor ?? wall * 1.6);
  for (let i = out.length - 1; i >= 0; i--) if (out[i].y > floor + wall * 0.5) pts.push(new THREE.Vector2(Math.max(1e-4, out[i].x - wall), out[i].y));
  const last = pts[pts.length - 1];
  pts.push(new THREE.Vector2(last.x * 0.9, floor + wall * 0.2), new THREE.Vector2(last.x * 0.7, floor), new THREE.Vector2(1e-4, floor));
  const g = new THREE.LatheGeometry(pts, o.seg ?? 32), uv = g.getAttribute('uv') as THREE.BufferAttribute, R = Math.max(...out.map((p) => p.x));
  let s = 0; const lens = pts.map((p, i) => (s += i ? p.distanceTo(pts[i - 1]) : 0));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * R, lens[i % pts.length]);
  return g;
}

/** Cloth draped over a box of w × d with its top at y = 0, hanging `drop` over the chosen sides in folds. */
export function drapeGeo(w: number, d: number, drop: { l?: number; r?: number; f?: number; b?: number }, o: { fold?: number; seed?: number; r?: number; wrinkle?: number; step?: number; lift?: number } = {}): THREE.BufferGeometry {
  const R = o.r ?? 0.05, seed = o.seed ?? 3, fold = o.fold ?? 0.02, st = o.step ?? 0.05, wr = o.wrinkle ?? 0.006;
  const L = drop.l ?? 0, Rr = drop.r ?? 0, F = drop.f ?? 0, B = drop.b ?? 0;
  const W = w + L + Rr, D = d + F + B;
  // distance along the cloth → sideways position and height
  const bend = (s: number, half: number, has: boolean): [number, number] => {
    const over = Math.abs(s) - (half - R);
    if (!has || over <= 0) return [s, 0];
    const arc = R * Math.PI / 2, sg = Math.sign(s);
    if (over < arc) { const a = over / R; return [sg * (half - R + Math.sin(a) * R), -R * (1 - Math.cos(a))]; }
    return [sg * half, -R - (over - arc)];
  };
  const nu = Math.min(60, Math.ceil(W / st));
  const g = surfaceGeo(nu, Math.min(60, Math.ceil(D / st)), (u, v) => {
    const sx = -w / 2 - L + u * W, sz = -d / 2 - B + v * D;
    let [x, y1] = bend(sx, w / 2, sx < 0 ? L > 0 : Rr > 0);
    let [z, y2] = bend(sz, d / 2, sz < 0 ? B > 0 : F > 0);
    const h1 = clamp(-y1 / 0.25, 0, 1), h2 = clamp(-y2 / 0.25, 0, 1);
    // hanging edges ripple; at a corner the two drops share one fold
    x += Math.sign(sx) * h1 * (fold * (0.9 + Math.sin(sz * 17 + seed + noise(sz * 3, seed) * 3)) + 0.012);
    z += Math.sign(sz) * h2 * (fold * (0.9 + Math.sin(sx * 16 + seed * 2 + noise(sx * 3, seed + 5) * 3)) + 0.012);
    const top = (1 - h1) * (1 - h2);
    const y = Math.max(y1 + y2, -Math.max(L, Rr, F, B)) + top * (wr * (noise(sx * 4 + seed, sz * 4) * 2 + noise(sx * 9, sz * 9 + seed)) + (o.lift ?? 0));
    return [x, y, z];
  }, [W, D]);
  g.userData.nu = nu;
  return g;
}

/** A blade-shaped leaf, base at the origin, growing along +y and arching towards +z. */
export function leafGeo(len: number, wid: number, arch: number, cup = 0.25, wave = 0, nu = 4, nv = 8): THREE.BufferGeometry {
  return surfaceGeo(nu, nv, (u, v) => {
    const a = arch * v, k = (Math.sin(Math.min(1, v * 1.02 + 0.02) * Math.PI) ** 0.75) * (1 - 0.25 * v) * wid / 2;
    const s = (u * 2 - 1) * k;
    const c = Math.abs(arch) < 1e-3 ? [v * len, 0] : [(Math.sin(a) / arch) * len, ((1 - Math.cos(a)) / arch) * len];
    const lift = Math.abs(s) * cup + wave * Math.sin(v * 9 + u * 3) * Math.abs(u * 2 - 1);
    return [s, c[0] - Math.sin(a) * -lift * 0.2, c[1] - Math.cos(a) * lift];
  }, [1, 1]);
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const same = parts.map((g) => {
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.index) g.setIndex([...Array(g.getAttribute('position').count).keys()]);
    return g;
  });
  return same.length === 1 ? same[0] : mergeGeometries(same, false);
}

// ---------------------------------------------------------------- putting parts together

export type Parent = THREE.Object3D;

/** Adds a part; x, y, z move its own origin there. */
export function add(g: Parent, geo: THREE.BufferGeometry, m: Mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = !m.userData.noShadow; mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}
/** Hard-edged board or block with its underside at y; `grain` for wood. */
export const board = (g: Parent, w: number, h: number, d: number, m: Mat, x = 0, y = 0, z = 0, grain: 'x' | 'y' | 'z' = 'x', r = 0.003) => add(g, boxGeo(w, h, d, { r, grain }), m, x, y + h / 2, z);
/** Upholstered block with its underside at y. */
export const soft = (g: Parent, w: number, h: number, d: number, m: Mat, x = 0, y = 0, z = 0, o: BoxOpts = {}) => add(g, boxGeo(w, h, d, { r: 0.05, puff: [0.01, 0.015, 0.01], ...o }), m, x, y + h / 2, z);
export const turned = (g: Parent, pts: [number, number][], m: Mat, x = 0, y = 0, z = 0, seg = 32) => add(g, turnedGeo(pts, seg), m, x, y, z);
/** Upright cylinder with a small edge radius, underside at y. */
export function disc(g: Parent, r: number, h: number, m: Mat, x = 0, y = 0, z = 0, seg = 40, r1 = r) {
  const b = Math.min(0.004, h / 3, r / 3);
  return turned(g, [[0, 0], [r1 - b, 0], [r1, b], [r, h - b], [r - b, h], [0, h]], m, x, y, z, seg);
}
export const rod = (g: Parent, a: number[], b: number[], r: number, m: Mat, r1 = r) => add(g, tubeGeo([a, b], r === r1 ? r : (t) => r + (r1 - r) * t, { straight: true }), m);
export const bar = (g: Parent, pts: number[][], r: number | ((t: number) => number), m: Mat, o: { closed?: boolean; seg?: number; round?: number; straight?: boolean } = {}) => add(g, tubeGeo(pts, r, o), m);
export const loft = (g: Parent, rings: Ring[], m: Mat, x = 0, y = 0, z = 0, o: Parameters<typeof loftGeo>[1] = {}) => add(g, loftGeo(rings, o), m, x, y, z);
export const slab = (g: Parent, shape: THREE.Shape, h: number, m: Mat, y = 0, bevel = 0.003, o: Parameters<typeof slabGeo>[3] = {}) => add(g, slabGeo(shape, h, bevel, o), m, 0, y, 0);
export const ball = (g: Parent, r: number, m: Mat, x = 0, y = 0, z = 0) => add(g, new THREE.SphereGeometry(r, 20, 14), m, x, y, z);
/** Drum lying on its side along x or z, centred. */
export function drum(g: Parent, r: number, len: number, m: Mat, x: number, y: number, z: number, axis: 'x' | 'z' = 'z', seg = 32) {
  const b = Math.min(0.004, len / 3, r / 3), geo = turnedGeo([[0, -len / 2], [r - b, -len / 2], [r, -len / 2 + b], [r, len / 2 - b], [r - b, len / 2], [0, len / 2]], seg);
  if (axis === 'z') geo.rotateX(Math.PI / 2); else geo.rotateZ(-Math.PI / 2);
  return add(g, geo, m, x, y, z);
}
export function sub(g: Parent, x = 0, y = 0, z = 0, ry = 0): THREE.Group {
  const c = new THREE.Group();
  c.position.set(x, y, z); c.rotation.y = ry;
  g.add(c);
  return c;
}
/** Four tapered legs that lean outwards by `splay` radians. */
export function legs(g: Parent, w: number, d: number, h: number, m: Mat, o: { r?: number; r1?: number; inset?: number; splay?: number } = {}) {
  const r = o.r ?? 0.02, r1 = o.r1 ?? r * 0.6, i = o.inset ?? 0.06, k = Math.tan(o.splay ?? 0) * h;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w / 2 - i), z = sz * (d / 2 - i);
    rod(g, [x + sx * k, 0, z + sz * k], [x, h, z], r1, m, r);
  }
}

/** Joins the parts of a piece by material, so a whole sofa is two or three draws instead of thirty.
 *  Groups marked `userData.chair` stay separate (the 3D view slides them), and so does `userData.keep`. */
export function bake(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true);
  // a shape used by several meshes is copied for each, as every use is moved into place
  const uses = new Map<THREE.BufferGeometry, number>();
  root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) uses.set(g, (uses.get(g) ?? 0) + 1); });
  const run = (node: THREE.Object3D): THREE.Group => {
    const out = new THREE.Group();
    const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
    const by = new Map<string, { m: Mat; cast: boolean; receive: boolean; order: number; geos: THREE.BufferGeometry[] }>();
    const walk = (o: THREE.Object3D) => {
      if (o !== node && (o.userData.chair || o.userData.keep)) {
        const k = o.userData.keep ? o : run(o);
        if (k !== o) k.userData = o.userData;
        new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld).decompose(k.position, k.quaternion, k.scale);
        out.add(k);
        return;
      }
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        const m = mesh.material as Mat, key = `${m.uuid}|${mesh.castShadow}|${mesh.renderOrder}`;
        const geo = uses.get(mesh.geometry)! > 1 ? mesh.geometry.clone() : mesh.geometry; // built for this piece alone: free to change
        const mtx = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
        geo.applyMatrix4(mtx);
        if (mtx.determinant() < 0 && geo.index) { const a = geo.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
        const e = by.get(key) ?? { m, cast: mesh.castShadow, receive: mesh.receiveShadow, order: mesh.renderOrder, geos: [] };
        e.geos.push(geo); by.set(key, e);
      }
      for (const c of [...o.children]) walk(c);
    };
    walk(node);
    for (const e of by.values()) {
      const mesh = new THREE.Mesh(merge(e.geos), e.m);
      mesh.castShadow = e.cast; mesh.receiveShadow = e.receive; mesh.renderOrder = e.order;
      out.add(mesh);
    }
    return out;
  };
  return run(root);
}
