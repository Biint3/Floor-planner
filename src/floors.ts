// Floor finishes: what each room's floor is made of. Drawn as SVG patterns in the plan
// (in metres, so planks and tiles have their real size) and as textures in 3D.

import type { Room, RoomType } from './model';
import { PBR } from './pbr';
import { planStyle } from './planstyle';

export type FloorKind =
  | 'oak' | 'light-oak' | 'walnut' | 'parquet' | 'white-tile' | 'grey-tile'
  | 'terrazzo' | 'concrete' | 'carpet' | 'vinyl' | 'lino' | 'deck'
  | 'travertine' | 'limestone'
  | 'pine' | 'pine-light' | 'strip-oak' | 'strip-dark' | 'herringbone' | 'dark-tile' | 'rock-tile' | 'hex-tile' | 'terracotta'
  | 'mosaic-white' | 'mosaic-blue' | 'pebble' | 'mat' | 'hardwood-deck' | 'grey-deck';

export interface FloorDef { kind: FloorKind; label: string; da: string; color: string }

export const FLOORS: FloorDef[] = [
  { kind: 'oak', label: 'Oak planks', da: 'Egeplank', color: '#d4ac7c' },
  { kind: 'light-oak', label: 'Light oak', da: 'Lys eg', color: '#e8d2ae' },
  { kind: 'walnut', label: 'Walnut', da: 'Valnød', color: '#8d5d3e' },
  { kind: 'pine', label: 'Pine boards', da: 'Fyrretræsgulv, lakeret', color: '#d6a263' },
  { kind: 'pine-light', label: 'Soaped pine', da: 'Fyrretræsgulv, sæbe/lud', color: '#dbbd98' },
  { kind: 'parquet', label: 'Parquet', da: 'Parket', color: '#c99a68' },
  { kind: 'strip-oak', label: 'Oak strips', da: 'Stavparket, eg', color: '#cb9a62' },
  { kind: 'strip-dark', label: 'Dark strips', da: 'Stavparket, mørk', color: '#a5704a' },
  { kind: 'herringbone', label: 'Light herringbone', da: 'Sildeben, lys eg', color: '#c9ad8c' },
  { kind: 'white-tile', label: 'White tiles', da: 'Hvide fliser', color: '#eeeeec' },
  { kind: 'grey-tile', label: 'Grey tiles', da: 'Grå klinker', color: '#a7a49f' },
  { kind: 'travertine', label: 'Travertine', da: 'Travertin', color: '#d6c9b6' },
  { kind: 'limestone', label: 'Limestone', da: 'Kalksten', color: '#cfc8bb' },
  { kind: 'dark-tile', label: 'Dark tiles', da: 'Mørke klinker', color: '#4b4e52' },
  { kind: 'rock-tile', label: 'Rock tiles', da: 'Skiferklinker med rust', color: '#797873' },
  { kind: 'hex-tile', label: 'Marble hexagons', da: 'Sekskantede marmorfliser', color: '#e9e8e5' },
  { kind: 'terracotta', label: 'Terracotta tiles', da: 'Terrakottaklinker', color: '#bd9067' },
  { kind: 'mosaic-white', label: 'White mosaic', da: 'Hvid mosaik', color: '#dad9d6' },
  { kind: 'mosaic-blue', label: 'Blue mosaic', da: 'Blå mosaik', color: '#446587' },
  { kind: 'pebble', label: 'Broken mosaic', da: 'Brudt mosaik', color: '#b3aca1' },
  { kind: 'terrazzo', label: 'Terrazzo', da: 'Terrazzo', color: '#e6e0d6' },
  { kind: 'concrete', label: 'Concrete', da: 'Beton', color: '#b9b7b2' },
  { kind: 'carpet', label: 'Carpet', da: 'Tæppe', color: '#b4a89a' },
  { kind: 'mat', label: 'Entrance mat', da: 'Måtte', color: '#3b3a39' },
  { kind: 'vinyl', label: 'Vinyl', da: 'Vinyl', color: '#d9d4cb' },
  { kind: 'lino', label: 'Dark linoleum', da: 'Mørk linoleum', color: '#786c63' },
  { kind: 'deck', label: 'Decking', da: 'Terrasse', color: '#a58b6e' },
  { kind: 'hardwood-deck', label: 'Hardwood decking', da: 'Hårdttræsterrasse', color: '#8a4b30' },
  { kind: 'grey-deck', label: 'Weathered decking', da: 'Patineret terrasse', color: '#8e8a84' },
];

export const FLOOR: Record<FloorKind, FloorDef> = Object.fromEntries(FLOORS.map((d) => [d.kind, d])) as Record<FloorKind, FloorDef>;

export function defaultFloor(type: RoomType): FloorKind {
  switch (type) {
    case 'bath': case 'toilet': return 'white-tile';
    case 'utility': case 'entry': return 'grey-tile';
    case 'garage': case 'storage': return 'concrete';
    case 'deck': return 'deck';
    case 'bedroom': return 'light-oak';
    default: return 'oak';
  }
}

/** What a floor area (a part of a room with a floor of its own, see structure.ts) is laid with. */
export const areaFloor = (f: { floor?: FloorKind }): FloorKind => (f.floor && f.floor in FLOOR ? f.floor : 'rock-tile');

export function floorOf(r: Room): FloorKind {
  return r.floor && r.floor in FLOOR ? r.floor : defaultFloor(r.type);
}

/** Small deterministic random numbers, so patterns look the same every render. */
function rng(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `rgb(${cl(n >> 16)},${cl((n >> 8) & 255)},${cl(n & 255)})`;
}

const R = (x: number, y: number, w: number, h: number, fill: string) =>
  `<rect x="${+x.toFixed(4)}" y="${+y.toFixed(4)}" width="${+w.toFixed(4)}" height="${+h.toFixed(4)}" fill="${fill}"/>`;

function planks(id: string, base: string, plankW: number, len: number, cols: number, seed: number, joint = 'rgba(70,45,25,.28)'): string {
  const r = rng(seed);
  const W = plankW * cols, H = len * 2;
  let s = R(0, 0, W, H, base);
  for (let i = 0; i < cols; i++) {
    const x = i * plankW;
    const off = ((i * 0.37) % 1) * len;
    for (let y = -off; y < H; y += len) {
      const top = Math.max(0, y), bot = Math.min(H, y + len);
      s += R(x, top, plankW, bot - top, shade(base, (r() - 0.5) * 22));
      for (let k = 0; k < 2; k++) s += R(x + r() * plankW * 0.8, top, 0.004, bot - top, 'rgba(110,70,35,.08)');
      if (y > 0) s += R(x, y, plankW, 0.004, joint);
    }
    s += R(x, 0, 0.004, H, joint);
  }
  return `<pattern id="${id}" width="${W}" height="${H}" patternUnits="userSpaceOnUse">${s}</pattern>`;
}

function tiles(id: string, base: string, size: number, grout: string, seed: number, var_ = 8): string {
  const r = rng(seed);
  const n = 4, W = size * n;
  let s = R(0, 0, W, W, grout);
  const g = Math.max(0.003, size * 0.012);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += R(i * size + g / 2, j * size + g / 2, size - g, size - g, shade(base, (r() - 0.5) * var_));
  return `<pattern id="${id}" width="${W}" height="${W}" patternUnits="userSpaceOnUse">${s}</pattern>`;
}

/** Slate tiles of 120 × 60 cm with rust along the edge of some. */
function rock(id: string): string {
  const r = rng(63), w = 1.2, h = 0.6, g = 0.006, n = 4;
  let s = R(0, 0, w * 2, h * n, '#8b8a84');
  for (let j = 0; j < n; j++) for (let i = 0; i < 2; i++) {
    const x = i * w + g / 2, y = j * h + g / 2, W = w - g, H = h - g, at = (u: number, v: number) => `${(x + u * W).toFixed(3)} ${(y + v * H).toFixed(3)}`;
    s += R(x, y, W, H, shade('#525552', (r() - 0.5) * 18));
    if ((i + j) % 2) { const a = r() * 0.3, b = 0.6 + r() * 0.35; s += `<path d="M${at(a, 1)}C${at(a + 0.05, 0.6)} ${at(a + 0.2, 0.75)} ${at((a + b) / 2, 0.55)}S${at(b - 0.1, 0.8)} ${at(b, 1)}Z" fill="#94754a"/>`; }
    s += `<path d="M${at(0, r())}L${at(0.3, r())}L${at(0.55, r())}L${at(1, r())}" fill="none" stroke="rgba(205,208,204,.35)" stroke-width=".006"/>`;
  }
  return `<pattern id="${id}" width="${w * 2}" height="${h * n}" patternUnits="userSpaceOnUse">${s}</pattern>`;
}

function speckle(id: string, base: string, size: number, dots: number, colors: string[], rad: [number, number], seed: number): string {
  const r = rng(seed);
  let s = R(0, 0, size, size, base);
  for (let i = 0; i < dots; i++) {
    const rr = rad[0] + r() * (rad[1] - rad[0]);
    s += `<circle cx="${(r() * size).toFixed(3)}" cy="${(r() * size).toFixed(3)}" r="${rr.toFixed(4)}" fill="${colors[Math.floor(r() * colors.length)]}"/>`;
  }
  return `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse">${s}</pattern>`;
}

function parquet(id: string): string {
  // basket weave: 4 squares of 4 strips, alternating direction
  const q = 0.24, strip = q / 4, base = '#c99a68';
  const r = rng(21);
  let s = R(0, 0, q * 2, q * 2, '#8a6440');
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
    const vert = (a + b) % 2 === 0;
    for (let k = 0; k < 4; k++) {
      const fill = shade(base, (r() - 0.5) * 26);
      if (vert) s += R(a * q + k * strip + 0.002, b * q + 0.002, strip - 0.004, q - 0.004, fill);
      else s += R(a * q + 0.002, b * q + k * strip + 0.002, q - 0.004, strip - 0.004, fill);
    }
  }
  return `<pattern id="${id}" width="${q * 2}" height="${q * 2}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${s}</pattern>`;
}

/** Blocks one wide and five long, square to each other. */
function herringbone(id: string, base: string): string {
  const r = rng(51), k = 5, n = 2 * k, p = 0.09, W = n * p, g = 0.003;
  let s = R(0, 0, W, W, shade(base, -45));
  for (let d = 0; d < n; d++) {
    const lying = shade(base, (r() - 0.5) * 24), standing = shade(base, (r() - 0.5) * 24);
    // blocks that run over the edge come back on the other side
    for (const o of [-W, 0]) s += R(d * p + o + g / 2, d * p + g / 2, k * p - g, p - g, lying) + R(d * p + g / 2, (d + 1) * p + o + g / 2, p - g, k * p - g, standing);
  }
  return `<pattern id="${id}" width="${W}" height="${W}" patternUnits="userSpaceOnUse">${s}</pattern>`;
}

/** Hexagons, `w` across. */
function hexagons(id: string, base: string, w: number, grout: string): string {
  const r = rng(53), a = w / Math.sqrt(3), H = 3 * a, k = 0.98;
  let s = R(0, 0, w, H, grout);
  const hex = (x: number, y: number, fill: string) => { s += `<polygon fill="${fill}" points="${[0, 1, 2, 3, 4, 5].map((i) => { const t = (i * Math.PI) / 3 + Math.PI / 6; return `${(x + a * k * Math.cos(t)).toFixed(4)},${(y + a * k * Math.sin(t)).toFixed(4)}`; }).join(' ')}"/>`; };
  const one = shade(base, (r() - 0.5) * 8), two = shade(base, (r() - 0.5) * 8);
  for (const y of [0, H]) for (const x of [0, w]) hex(x, y, one);
  hex(w / 2, H / 2, two);
  return `<pattern id="${id}" width="${w}" height="${H}" patternUnits="userSpaceOnUse">${s}</pattern>`;
}

let defsCache = '';
/** SVG <pattern> definitions for every floor finish (ids `fl-<kind>`). */
export function floorPatternDefs(): string {
  if (defsCache) return defsCache;
  defsCache = [
    planks('fl-oak', '#d4ac7c', 0.19, 1.4, 5, 3),
    planks('fl-light-oak', '#e8d2ae', 0.19, 1.4, 5, 5, 'rgba(120,90,50,.22)'),
    planks('fl-walnut', '#8d5d3e', 0.16, 1.2, 5, 7, 'rgba(40,22,10,.35)'),
    parquet('fl-parquet'),
    tiles('fl-white-tile', '#f1f1ef', 0.3, '#cfd2d4', 9, 6),
    tiles('fl-grey-tile', '#a9a6a1', 0.6, '#8a8782', 11, 10),
    tiles('fl-travertine', '#d6c9b6', 0.6, '#b3a48e', 25, 8),
    tiles('fl-limestone', '#cfc8bb', 1, '#a9a296', 27, 6),
    speckle('fl-terrazzo', '#e8e2d8', 0.5, 70, ['#b9a690', '#8f9aa1', '#d7b9a3', '#6f6a64', '#fff'], [0.004, 0.016], 13),
    speckle('fl-concrete', '#bab8b3', 1.2, 40, ['rgba(255,255,255,.10)', 'rgba(0,0,0,.05)', 'rgba(90,85,80,.07)'], [0.06, 0.25], 15),
    speckle('fl-carpet', '#b4a89a', 0.2, 120, ['rgba(255,255,255,.18)', 'rgba(60,45,30,.12)'], [0.002, 0.005], 17),
    speckle('fl-lino', '#786c63', 1.2, 60, ['rgba(255,255,255,.05)', 'rgba(0,0,0,.05)'], [0.05, 0.2], 16),
    planks('fl-vinyl', '#d9d4cb', 0.22, 1.2, 4, 19, 'rgba(90,85,75,.18)'),
    planks('fl-deck', '#a58b6e', 0.14, 2.4, 6, 23, 'rgba(50,35,20,.5)'),
    planks('fl-pine', '#d6a263', 0.12, 3.6, 6, 27, 'rgba(90,55,20,.35)'),
    planks('fl-pine-light', '#dbbd98', 0.12, 3.6, 6, 29, 'rgba(100,75,45,.3)'),
    planks('fl-strip-oak', '#cb9a62', 0.07, 0.45, 8, 31, 'rgba(80,50,20,.25)'),
    planks('fl-strip-dark', '#a5704a', 0.07, 0.45, 8, 33, 'rgba(60,30,10,.3)'),
    herringbone('fl-herringbone', '#c9ad8c'),
    tiles('fl-dark-tile', '#4b4e52', 0.6, '#36383a', 35, 10),
    rock('fl-rock-tile'),
    hexagons('fl-hex-tile', '#e9e8e5', 0.2, '#c4c2bd'),
    tiles('fl-terracotta', '#bd9067', 0.15, '#a89a87', 37, 18),
    tiles('fl-mosaic-white', '#dedddb', 0.05, '#bdbab4', 39, 10),
    tiles('fl-mosaic-blue', '#33587f', 0.025, '#8b9aa8', 41, 24),
    speckle('fl-pebble', '#cbc7be', 0.4, 150, ['#dcd6cb', '#bdb5a8', '#8d8a86', '#6b6a69', '#a59a8a', '#efece5'], [0.008, 0.016], 43),
    speckle('fl-mat', '#3b3a39', 0.2, 120, ['rgba(255,255,255,.08)', 'rgba(0,0,0,.2)'], [0.002, 0.005], 45),
    planks('fl-hardwood-deck', '#8a4b30', 0.1, 2.4, 6, 47, 'rgba(25,12,6,.6)'),
    planks('fl-grey-deck', '#8e8a84', 0.1, 2.4, 6, 49, 'rgba(30,30,30,.55)'),
  ].join('');
  return defsCache;
}

/** Fill for a floor finish in the plan's current style: a photo of the material at its real size, or the drawn pattern. */
export function floorFill(kind: FloorKind): string {
  if (planStyle() === 'drawing' || typeof document === 'undefined') return `url(#fl-${kind})`;
  photoFloor(kind);
  return `url(#ph-${kind})`;
}

const photos = new Set<FloorKind>();
const arriving = new Set<Promise<void>>();
/** Every floor photo asked for so far is in place (or could not be loaded). */
export async function floorsReady() { while (arriving.size) await Promise.all(arriving); }

/** Adds the pattern `ph-<kind>`: a plain colour until the photo (the same as in 3D, in the same tone) is there, and the
 *  drawn pattern when it cannot be loaded. */
function photoFloor(kind: FloorKind) {
  const drawn = document.getElementById(`fl-${kind}`);
  if (photos.has(kind) || !drawn) return;
  photos.add(kind);
  const p = drawn.cloneNode(true) as SVGPatternElement, set = PBR[kind];
  p.id = `ph-${kind}`;
  p.innerHTML = `<rect width="100%" height="100%" fill="${FLOOR[kind].color}"/>`;
  drawn.after(p);
  let settle!: () => void;
  const wait = new Promise<void>((r) => (settle = r));
  arriving.add(wait);
  const done = () => { arriving.delete(wait); settle(); };
  const img = new Image();
  img.onerror = () => { p.innerHTML = drawn.innerHTML; done(); };
  img.onload = () => {
    const n = Math.min(768, img.width), c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, n, n);
    if (set.gain) {
      const px = g.getImageData(0, 0, n, n), d = px.data;
      const lut = set.gain.map((k) => Uint8ClampedArray.from({ length: 256 }, (_, i) => {
        const v = i / 255, l = (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * k;
        return 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);
      }));
      // calm the contrast and lift it a little: a floor seen from above is a background, and the tile repeats
      const mean = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { d[i + k] = lut[k][d[i + k]]; mean[k] += d[i + k] / (n * n); }
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = (mean[k] + (d[i + k] - mean[k]) * 0.68) * 0.93 + 25;
      g.putImageData(px, 0, 0);
    }
    c.toBlob(async (b) => {
      if (!b) { p.innerHTML = drawn.innerHTML; done(); return; }
      const url = URL.createObjectURL(b), pic = new Image();
      pic.src = url;
      await pic.decode().catch(() => {});
      const s = set.size;
      p.setAttribute('width', String(s)); p.setAttribute('height', String(s)); p.removeAttribute('patternTransform');
      // a hair larger than the tile, so no seam shows between tiles
      p.innerHTML = `<image href="${url}" width="${s * 1.002}" height="${s * 1.002}" preserveAspectRatio="none"/>`;
      done();
    }, 'image/webp', 0.88);
  };
  img.src = `${import.meta.env.BASE_URL}tex/${kind}_c.webp`;
}

/** A small square preview of a floor finish, for pickers. */
export function floorSwatch(kind: FloorKind, size = 26): string {
  const s = kind === 'concrete' || kind === 'lino' ? 1.2 : kind === 'grey-tile' || kind === 'dark-tile' ? 1.4 : kind === 'rock-tile' ? 1.8 : kind.startsWith('mosaic') || kind === 'pebble' ? 0.4 : 0.8;
  return `<svg class="floor-sw" width="${size}" height="${size}" viewBox="0 0 ${s} ${s}"><rect width="${s}" height="${s}" fill="${floorFill(kind)}"/></svg>`;
}

/** Shared SVG definitions (floor patterns, furniture shadow), mounted once in the page so the
 *  plan, the side panel previews and the catalogue thumbnails can all use them. */
export function ensureSharedDefs() {
  if (document.getElementById('shared-defs')) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'shared-defs';
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  svg.innerHTML = `<defs>${floorPatternDefs()}
    <pattern id="slope-hatch" patternUnits="userSpaceOnUse" width="0.11" height="0.11" patternTransform="rotate(45)"><line x1="0.03" y1="0" x2="0.03" y2="0.11" stroke="#41506b" stroke-width="0.012" stroke-opacity="0.4"/></pattern>
  </defs>`;
  document.body.prepend(svg);
}
