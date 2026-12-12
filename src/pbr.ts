// Photo-scanned PBR materials (colour, normal and roughness maps) from Poly Haven (CC0),
// served from public/tex. Texture coordinates in the 3D view are in metres, so each set is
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
}

/** Keys match the files public/tex/<key>_{c,n,r}.webp. */
export const PBR: Record<string, PbrSet> = {
  oak: { size: 1.2, rough: 0.9 },
  'light-oak': { size: 1.7, rough: 0.9 },
  walnut: { size: 2, rough: 0.85 },
  parquet: { size: 3.4, rough: 0.9 },
  'white-tile': { size: 0.9, normal: 0.8, rough: 0.55 },
  'grey-tile': { size: 1.8, rough: 0.9 },
  terrazzo: { size: 1.4, normal: 0.4, rough: 0.6 },
  concrete: { size: 2.5, normal: 0.6 },
  carpet: { size: 0.28, normal: 1.2 },
  vinyl: { size: 1.8, normal: 0.5, rough: 0.8 },
  deck: { size: 2 },
  plaster: { size: 2, normal: 0.35 },
  'brick-red': { size: 2 },
  'brick-yellow': { size: 2 },
  boards: { size: 1.6 },
  roof: { size: 3 },
  grass: { size: 2 },
  'veneer-oak': { size: 1.83, normal: 0.5, rough: 0.75 },
  'veneer-light': { size: 1, normal: 0.5, rough: 0.75 },
  'veneer-walnut': { size: 1.8, normal: 0.5, rough: 0.7 },
  'veneer-white-oak': { size: 0.5, normal: 0.5, rough: 0.75 },
  linen: { size: 0.45, normal: 1.6 },
  cotton: { size: 0.26, normal: 0.8 },
  wool: { size: 0.4, normal: 1.6 },
};

const BASE = `${import.meta.env.BASE_URL}tex/`;
const loader = new THREE.TextureLoader();
const maps = new Map<string, { c: THREE.Texture; n: THREE.Texture; r: THREE.Texture; ok: Promise<boolean> }>();

function load(file: string, srgb: boolean, size: number): { tex: THREE.Texture; ok: Promise<boolean> } {
  let done!: (v: boolean) => void;
  const ok = new Promise<boolean>((r) => (done = r));
  const tex = loader.load(`${BASE}${file}.webp`, () => done(true), undefined, () => done(false));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / size, 1 / size);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, ok };
}

function set(key: string) {
  let m = maps.get(key);
  if (!m) {
    const s = PBR[key];
    const c = load(`${key}_c`, true, s.size), n = load(`${key}_n`, false, s.size), r = load(`${key}_r`, false, s.size);
    m = { c: c.tex, n: n.tex, r: r.tex, ok: Promise.all([c.ok, n.ok, r.ok]).then((v) => v.every(Boolean)) };
    maps.set(key, m);
  }
  return m;
}

/**
 * Upgrades a material to the photo-scanned set `key` once its maps have loaded. The
 * material keeps its colour, which tints the photo (white = as photographed).
 * `rotate` turns the texture 90° (planks running the other way); `repeat` sets tiles per UV
 * unit instead of the real size (for furniture, whose faces are mapped 0..1).
 */
export function applyPbr<T extends THREE.MeshStandardMaterial>(m: T, key: string, opts: { rotate?: boolean; color?: string; repeat?: number } = {}): T {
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
    m.normalMap = prep(s.n);
    m.normalScale.setScalar(spec.normal ?? 1);
    m.roughnessMap = prep(s.r);
    m.roughness = spec.rough ?? 1;
    m.color.set(opts.color ?? '#ffffff');
    m.needsUpdate = true;
  });
  return m;
}

/**
 * Texture coordinates in metres by box projection (top faces use x/z, sides x/y or z/y),
 * so photo materials show at their real size on furniture of any dimensions.
 */
export function metreUV(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal');
  if (!pos || !nor) return geo;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (ay >= ax && ay >= az) { uv[i * 2] = x; uv[i * 2 + 1] = z; }
    else if (ax >= az) { uv[i * 2] = z; uv[i * 2 + 1] = y; }
    else { uv[i * 2] = x; uv[i * 2 + 1] = y; }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
