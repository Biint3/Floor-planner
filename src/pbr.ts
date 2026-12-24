// Photo-scanned PBR materials (colour, normal and roughness maps) from Poly Haven (CC0), and a few
// made by scripts/make-textures.py, served from public/tex. Texture coordinates in the 3D view are in metres, so each set is
// repeated at its real size. Maps load in the background; the procedural canvas textures in
// textures.ts stay as the fallback until a set has loaded (and if it fails to load).

import * as THREE from 'three';

export interface PbrSet {
  /** Size of one texture tile in metres. */
  size: number;
  /** Strength of the normal map. */
  normal?: number;
  /** Roughness is the map times this. */
  rough?: number;
  /** Average brightness of a neutral map that is tinted with a colour, so the colour comes out as picked. */
  mean?: number;
  /** Colour correction of a photo (linear multipliers), towards the tone the finish is sold in. */
  gain?: [number, number, number];
  /** The photo's grain runs across the picture: turn it, so it runs along V like the others. */
  turn?: boolean;
  /** No normal map. */
  flat?: boolean;
}

/** Keys match the files public/tex/<key>_{c,n,r}.webp. */
export const PBR: Record<string, PbrSet> = {
  oak: { size: 1.2, rough: 0.8, gain: [1.55, 1.95, 2.15] },
  'light-oak': { size: 1.7, rough: 0.85, gain: [2.0, 2.4, 2.9] },
  walnut: { size: 2, rough: 0.75, gain: [3.4, 5.2, 5.6] },
  parquet: { size: 3.4, rough: 0.8, gain: [1.6, 1.9, 2.2] },
  'white-tile': { size: 0.9, normal: 0.8, rough: 0.55 },
  'grey-tile': { size: 1.8, rough: 0.8, gain: [1.25, 1.22, 1.2] },
  terrazzo: { size: 1.4, normal: 0.4, rough: 0.6 },
  concrete: { size: 2.5, normal: 0.6, gain: [1.15, 1.2, 1.25] },
  carpet: { size: 0.28, normal: 1.2, gain: [2.3, 2.3, 2.35] },
  vinyl: { size: 1.8, normal: 0.5, rough: 0.8, gain: [1.35, 1.45, 1.45] },
  deck: { size: 2, gain: [1.5, 1.6, 1.75] },
  plaster: { size: 2, normal: 0.35 },
  'brick-red': { size: 2 },
  'brick-yellow': { size: 2 },
  boards: { size: 1.6 },
  roof: { size: 3 },
  grass: { size: 2 },
  'veneer-oak': { size: 1.83, normal: 0.5, rough: 0.75, gain: [1.3, 1.5, 1.72] },
  'veneer-light': { size: 1, turn: true, normal: 0.5, rough: 0.75, gain: [1.5, 1.65, 1.75] },
  'veneer-walnut': { size: 1.8, normal: 0.5, rough: 0.65, gain: [0.75, 0.68, 0.62] },
  'veneer-white-oak': { size: 0.5, normal: 0.5, rough: 0.75, gain: [2.1, 2.5, 2.8] },
  linen: { size: 0.45, normal: 1.6, mean: 0.75 },
  cotton: { size: 0.26, normal: 0.8, mean: 0.79 },
  wool: { size: 0.4, normal: 1.6, mean: 0.79 },
  // made by scripts/make-textures.py
  leather: { size: 0.3, normal: 0.7, mean: 0.88 },
  boucle: { size: 0.2, normal: 1.1, mean: 0.74 },
  knit: { size: 0.22, normal: 1.2, mean: 0.63 },
  wicker: { size: 0.16, normal: 1 },
  marble: { size: 1.9, flat: true },
  steel: { size: 0.5, normal: 0.3, mean: 0.85 },
  cord: { size: 1, normal: 1 },
  leaf: { size: 1, normal: 0.8 },
};

const BASE = `${import.meta.env.BASE_URL}tex/`;
const loader = new THREE.TextureLoader();
/** Decodes pictures off the page's own thread, so handing one to the graphics card takes 5 ms instead of 80. The decoded
 *  pictures stay in memory (4 MB each), so only where there is plenty; browsers that don't tell use the plain loader. */
const roomy = ((navigator as { deviceMemory?: number }).deviceMemory ?? 0) >= 8 && 'createImageBitmap' in globalThis;
const bitmaps = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' });
const maps = new Map<string, { c: THREE.Texture; n: THREE.Texture | null; r: THREE.Texture; ok: Promise<boolean> }>();
let pending = 0;
/** Some materials still show their plain stand-in. */
export const pbrBusy = () => pending > 0;
/** Calls back once every set asked for so far has loaded (or failed), so a still picture has its materials. */
export async function pbrReady(): Promise<void> {
  while (pending) await Promise.all([...maps.values()].map((m) => m.ok));
}

function load(file: string, srgb: boolean, size: number, turn = false): { tex: THREE.Texture; ok: Promise<boolean> } {
  let done!: (v: boolean) => void;
  const ok = new Promise<boolean>((r) => (done = r));
  const url = `${BASE}${file}.webp`;
  let tex: THREE.Texture;
  if (roomy) {
    const t = tex = new THREE.Texture();
    t.flipY = false; // the loader has turned it already
    bitmaps.load(url, (b) => { t.image = b; t.needsUpdate = true; done(true); }, undefined, () => done(false));
  } else tex = loader.load(url, () => done(true), undefined, () => done(false));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / size, 1 / size);
  if (turn) tex.rotation = Math.PI / 2;
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, ok };
}

function set(key: string) {
  let m = maps.get(key);
  if (!m) {
    const s = PBR[key];
    const c = load(`${key}_c`, true, s.size, s.turn), n = s.flat ? null : load(`${key}_n`, false, s.size, s.turn), r = load(`${key}_r`, false, s.size, s.turn);
    pending++;
    m = { c: c.tex, n: n?.tex ?? null, r: r.tex, ok: Promise.all([c.ok, n?.ok ?? true, r.ok]).then((v) => { pending--; return v.every(Boolean); }) };
    maps.set(key, m);
  }
  return m;
}

/**
 * Upgrades a material to the photo-scanned set `key` once its maps have loaded. The
 * material keeps its colour, which tints the photo (white = as photographed).
 * `rotate` turns the texture 90° (planks running the other way); `repeat` sets tiles per UV
 * unit instead of the real size (for surfaces mapped 0..1); `exact` is the final multiplier of the photo.
 */
export function applyPbr<T extends THREE.MeshStandardMaterial>(m: T, key: string, opts: { rotate?: boolean; color?: string; repeat?: number; exact?: THREE.Color } = {}): T {
  const spec = PBR[key];
  if (!spec) return m;
  const s = set(key);
  const prep = (t: THREE.Texture) => {
    if (!opts.rotate && opts.repeat === undefined) return t;
    const k = t.clone();
    if (opts.repeat !== undefined) k.repeat.setScalar(opts.repeat);
    if (opts.rotate) { k.center.set(0.5, 0.5); k.rotation = Math.PI / 2; }
    return k;
  };
  void s.ok.then((ok) => {
    if (!ok) return;
    m.map = prep(s.c);
    if (s.n) m.normalMap = prep(s.n);
    m.normalScale.setScalar(spec.normal ?? 1);
    m.roughnessMap = prep(s.r);
    m.roughness = spec.rough ?? 1;
    m.color.set(opts.color ?? '#ffffff');
    if (spec.mean) m.color.multiplyScalar(1 / spec.mean);
    if (opts.exact) m.color.copy(opts.exact);
    else if (spec.gain) { m.color.r *= spec.gain[0]; m.color.g *= spec.gain[1]; m.color.b *= spec.gain[2]; }
    m.needsUpdate = true;
  });
  return m;
}
