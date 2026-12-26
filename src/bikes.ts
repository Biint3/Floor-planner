// Bicycles: types, storage mounts, plan footprints and 2D symbols.
// A bike is one furniture item whose `mount` says how it is stored. Its 3D model is
// built in a "bike frame" (x = along the bike, front wheel at +x; y = up; z = sideways)
// and then turned to match the mount (see three-bikes.ts).

import type { BikeMount } from './model';

export type BikeStyle = 'step' | 'diamond' | 'sport' | 'cargo-trike' | 'longjohn' | 'trailer';
/** The bikes modelled after a photo (furn/own-bikes.ts). */
export type BikeLook = 'felt' | 'scott' | 'planetx';
export type HandleBar = 'swept' | 'flat' | 'drop' | 'none';

export interface BikeSpec {
  kind: string;
  label: string;
  da: string;
  /** Rear wheel radius (m, incl. tyre). */
  R: number;
  /** Front wheel radius, if different. */
  Rf?: number;
  /** Wheelbase. */
  wb: number;
  /** Overall length, handlebar width and height. */
  len: number;
  bar: number;
  h: number;
  tyre: number;
  style: BikeStyle;
  handle: HandleBar;
  color: string;
  extras: { basket?: boolean; fenders?: boolean; rack?: boolean; battery?: boolean; suspension?: boolean; kickstand?: boolean; childSeat?: boolean };
  /** Seat-tube length (frame size) in m; drawn from the wheel size when absent. */
  seat?: number;
  /** Deep (aero) rim depth in m. */
  rimDepth?: number;
  /** Drawn as one of the bikes modelled after a photo; `branded` with the maker's lettering. */
  look?: BikeLook;
  branded?: boolean;
  /** Storage options that make sense for this bike. */
  mounts: BikeMount[];
}

const ALL: BikeMount[] = ['floor', 'rack', 'wall-vertical', 'wall-horizontal', 'ceiling'];

export const BIKES: BikeSpec[] = [
  { kind: 'bike-city', label: 'City bike', da: 'Citybike', R: 0.35, wb: 1.08, len: 1.86, bar: 0.6, h: 1.08, tyre: 0.042, style: 'step', handle: 'swept', color: '#2f4f46', extras: { basket: true, fenders: true, rack: true, kickstand: true }, mounts: ALL },
  { kind: 'bike-road', label: 'Road bike', da: 'Racercykel', R: 0.34, wb: 0.99, len: 1.72, bar: 0.42, h: 1.0, tyre: 0.026, style: 'diamond', handle: 'drop', color: '#b8332c', extras: {}, look: 'felt', mounts: ALL },
  { kind: 'bike-gravel', label: 'Gravel bike', da: 'Gravelbike', R: 0.356, wb: 1.045, len: 1.79, bar: 0.44, h: 1.02, tyre: 0.045, style: 'diamond', handle: 'drop', color: '#6b6f5e', extras: {}, look: 'scott', mounts: ALL },
  { kind: 'bike-mtb', label: 'Mountain bike', da: 'Mountainbike', R: 0.37, wb: 1.18, len: 1.92, bar: 0.76, h: 1.08, tyre: 0.058, style: 'sport', handle: 'flat', color: '#2c3e57', extras: { suspension: true }, mounts: ALL },
  { kind: 'bike-ebike', label: 'E-bike', da: 'Elcykel', R: 0.35, wb: 1.12, len: 1.9, bar: 0.62, h: 1.08, tyre: 0.05, style: 'step', handle: 'swept', color: '#d9d6cf', extras: { battery: true, fenders: true, rack: true, kickstand: true }, mounts: ALL },
  { kind: 'bike-kids', label: 'Kids bike', da: 'Børnecykel', R: 0.21, wb: 0.66, len: 1.16, bar: 0.48, h: 0.72, tyre: 0.05, style: 'step', handle: 'flat', color: '#3f8fc9', extras: { fenders: true, kickstand: true }, mounts: ALL },
  { kind: 'bike-cargo-trike', label: 'Cargo trike (box)', da: 'Ladcykel (trehjulet)', R: 0.33, Rf: 0.25, wb: 1.2, len: 2.0, bar: 0.9, h: 1.08, tyre: 0.05, style: 'cargo-trike', handle: 'swept', color: '#2b2b2b', extras: {}, mounts: ['floor'] },
  { kind: 'bike-longjohn', label: 'Long John cargo', da: 'Ladcykel (tohjulet)', R: 0.34, Rf: 0.25, wb: 1.86, len: 2.45, bar: 0.66, h: 1.1, tyre: 0.05, style: 'longjohn', handle: 'flat', color: '#5b7f3a', extras: { kickstand: true }, mounts: ['floor', 'wall-vertical'] },
  { kind: 'bike-trailer', label: 'Child trailer', da: 'Cykelanhænger', R: 0.25, wb: 0, len: 1.45, bar: 0.86, h: 0.95, tyre: 0.05, style: 'trailer', handle: 'none', color: '#e0622f', extras: {}, mounts: ['floor', 'wall-vertical'] },
];

export const BIKE: Record<string, BikeSpec> = Object.fromEntries(BIKES.map((b) => [b.kind, b]));
export const isBike = (kind: string) => kind in BIKE;

export const MOUNT_LABEL: Record<BikeMount, { en: string; da: string }> = {
  floor: { en: 'On the floor (kickstand)', da: 'På gulvet' },
  rack: { en: 'Front wheel in a stand, nose to wall', da: 'I cykelstativ' },
  'wall-vertical': { en: 'Hung vertically on a wall hook', da: 'Lodret på vægkrog' },
  'wall-horizontal': { en: 'Flat against the wall on brackets', da: 'Vandret på vægbeslag' },
  ceiling: { en: 'Hoisted to the ceiling', da: 'Hejst op under loftet' },
};

/** What holds a stored bike: the shape of the holder and what it is made of. */
export type HolderShape = 'kickstand' | 'arms' | 'shelf' | 'pegs' | 'loop' | 'pole' | 'hook' | 'plank' | 'wire' | 'block' | 'hoist' | 'beam';
export interface Holder { id: string; label: string; shape: HolderShape; tone: 'steel' | 'black' | 'white' | 'oak' | 'walnut' | 'brass' | 'concrete' }
const holder = (id: string, label: string, shape: HolderShape, tone: Holder['tone']): Holder => ({ id, label, shape, tone });
const BLOCKS = [holder('block-oak', 'Oak block', 'block', 'oak'), holder('block-walnut', 'Walnut block', 'block', 'walnut'), holder('block-concrete', 'Concrete block', 'block', 'concrete')];
const POLE = holder('pole', 'Pole, floor to ceiling', 'pole', 'black');
/** The holders to choose from for each way of storing a bike; the first is the usual one. */
export const HOLDERS: Record<BikeMount, Holder[]> = {
  floor: [holder('kickstand', 'None', 'kickstand', 'steel'), holder('wire', 'Steel stand', 'wire', 'steel'), holder('wire-black', 'Black stand', 'wire', 'black'), ...BLOCKS],
  rack: [holder('wire', 'Steel stand', 'wire', 'steel'), holder('wire-black', 'Black stand', 'wire', 'black'), ...BLOCKS],
  'wall-horizontal': [holder('arms', 'Black steel arms', 'arms', 'black'), holder('arms-white', 'White steel arms', 'arms', 'white'), holder('shelf-oak', 'Oak shelf', 'shelf', 'oak'), holder('shelf-walnut', 'Walnut shelf', 'shelf', 'walnut'),
    holder('pegs-oak', 'Oak pegs', 'pegs', 'oak'), holder('pegs-walnut', 'Walnut pegs', 'pegs', 'walnut'), holder('loop-brass', 'Brass and leather', 'loop', 'brass'), POLE],
  'wall-vertical': [holder('hook', 'Black steel hook', 'hook', 'black'), holder('hook-white', 'White steel hook', 'hook', 'white'), holder('hook-brass', 'Brass and leather', 'hook', 'brass'),
    holder('plank-oak', 'Oak board', 'plank', 'oak'), holder('plank-walnut', 'Walnut board', 'plank', 'walnut'), POLE],
  ceiling: [holder('hoist', 'Hoist with ropes', 'hoist', 'steel'), holder('hooks-black', 'Black hooks', 'hook', 'black'), holder('hooks-white', 'White hooks', 'hook', 'white'), holder('beam-oak', 'Oak beam', 'beam', 'oak'), holder('beam-walnut', 'Walnut beam', 'beam', 'walnut')],
};
/** Holders that are pieces of their own, without a bike, and the way of storing they are for. */
export const HOLDER_KIND: Record<string, BikeMount> = { 'bike-bracket-wall': 'wall-horizontal', 'bike-hook-wall': 'wall-vertical', 'bike-stand': 'rack', 'bike-hoist': 'ceiling' };
export const holdersOf = (kind: string, mount?: BikeMount): Holder[] => (isBike(kind) ? HOLDERS[mount ?? 'floor'].filter((h) => BIKE[kind].mounts.length > 2 || (mount ?? 'floor') !== 'floor' || h.shape === 'kickstand') : HOLDER_KIND[kind] ? HOLDERS[HOLDER_KIND[kind]] : []);
/** The holder of a piece: the one picked, or the usual one where that isn't made for this way of storing. */
export const holderOf = (f: { kind: string; mount?: BikeMount; holder?: string }): Holder | undefined => { const all = holdersOf(f.kind, f.mount); return all.find((h) => h.id === f.holder) ?? all[0]; };

/** Frame colours offered in the properties panel. */
export const BIKE_COLORS: [string, string][] = [
  ['#1d1e20', 'Black'], ['#f1efe9', 'White'], ['#d9d6cf', 'Cream'], ['#2f4f46', 'Forest'], ['#9fd3c7', 'Mint'], ['#2c3e57', 'Navy'],
  ['#3f8fc9', 'Blue'], ['#b8332c', 'Red'], ['#e0622f', 'Orange'], ['#e8c547', 'Yellow'], ['#5b7f3a', 'Green'], ['#8b8e92', 'Grey'],
];

/** Plan footprint of a bike in a given mount: w along the item's x, d out from the wall. */
export function bikeFootprint(kind: string, mount: BikeMount, bikeId?: string): { w: number; d: number } {
  const b = specFor(kind, bikeId);
  if (!b) return { w: 1.8, d: 0.6 };
  switch (mount) {
    case 'rack': return { w: b.bar, d: b.len };
    case 'wall-vertical': return { w: b.bar, d: +(b.h * 0.96).toFixed(2) };
    case 'wall-horizontal': return { w: b.len, d: +(b.bar + 0.12).toFixed(2) };
    default: return { w: b.len, d: b.bar };
  }
}

/** Default height above the floor of the lowest point of a stored bike. */
export function defaultBikeZ(mount: BikeMount): number {
  return mount === 'wall-vertical' ? 0.12 : mount === 'wall-horizontal' ? 1.15 : 0;
}

export const isWallMount = (m?: BikeMount) => m === 'wall-vertical' || m === 'wall-horizontal' || m === 'rack';

// ------------------------------------------------------------------ 2D symbols

const r = (x: number, y: number, w: number, h: number, extra = '', rx = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${extra}/>`;
const l = (x1: number, y1: number, x2: number, y2: number, extra = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}/>`;
const c = (x: number, y: number, rad: number, extra = '') => `<circle cx="${x}" cy="${y}" r="${rad}" ${extra}/>`;

/** Top view of a bike lying along x, centred, `L` long and `B` wide (handlebar). */
function bikeTop(b: BikeSpec, L: number, B: number, extra = ''): string {
  const k = L / b.len;
  const Rr = b.R * k, Rf = (b.Rf ?? b.R) * k, t = Math.max(0.035, b.tyre * 1.2);
  const rearX = -L / 2 + Rr, frontX = L / 2 - Rf;
  let s = '';
  if (b.style === 'trailer') {
    s += r(-L / 2 + 0.02, -B / 2 + 0.1, L * 0.6, B - 0.2, extra, 0.12);
    s += r(-L / 2 + L * 0.2, -B / 2, 0.36 * k, 0.06, extra, 0.02) + r(-L / 2 + L * 0.2, B / 2 - 0.06, 0.36 * k, 0.06, extra, 0.02);
    s += l(-L / 2 + L * 0.6, -B / 2 + 0.14, L / 2, 0, extra);
    return s;
  }
  if (b.style === 'cargo-trike') {
    const bx0 = frontX - 0.46 * k, bw = 0.92 * k;
    s += r(rearX - Rr, -t / 2, 2 * Rr, t, extra, t / 2);
    s += r(bx0, -B / 2 + 0.04, bw, B - 0.08, extra, 0.04);
    s += r(frontX - Rf, -B / 2, 2 * Rf, 0.05, extra, 0.02) + r(frontX - Rf, B / 2 - 0.05, 2 * Rf, 0.05, extra, 0.02);
    s += l(rearX, 0, bx0, 0, extra) + l(bx0 - 0.04, -B * 0.42, bx0 - 0.04, B * 0.42, extra) + r(rearX + 0.28 * k, -0.07, 0.24 * k, 0.14, extra, 0.05);
    return s;
  }
  s += r(rearX - Rr, -t / 2, 2 * Rr, t, extra, t / 2);
  s += r(frontX - Rf, -t / 2, 2 * Rf, t, extra, t / 2);
  const headX = b.style === 'longjohn' ? -L / 2 + 0.95 * k : frontX - 0.16 * k;
  s += l(rearX, 0, headX, 0, extra);
  if (b.style === 'longjohn') {
    s += r(headX + 0.08 * k, -0.25 * k, 0.66 * k, 0.5 * k, extra, 0.03) + l(headX, 0, frontX, 0, extra);
  }
  if (b.extras.basket) s += r(headX + 0.05 * k, -0.16 * k, 0.3 * k, 0.32 * k, extra, 0.03);
  if (b.extras.rack) s += r(rearX - 0.18 * k, -0.07 * k, 0.4 * k, 0.14 * k, extra, 0.01);
  // handlebar
  const bx = headX - 0.04 * k;
  if (b.handle === 'swept') s += `<path d="M${bx - 0.16 * k} ${-B / 2} Q${bx + 0.02} ${-B / 4} ${bx} 0 Q${bx + 0.02} ${B / 4} ${bx - 0.16 * k} ${B / 2}" fill="none" ${extra}/>`;
  else s += l(bx, -B / 2, bx, B / 2, extra);
  // saddle
  s += r(rearX + 0.22 * k, -0.07 * k, 0.26 * k, 0.14 * k, extra, 0.05);
  return s;
}

export function bikeSymbol(kind: string, w: number, d: number, mount: BikeMount, bikeId?: string): string {
  const b = specFor(kind, bikeId);
  if (!b) return r(-w / 2, -d / 2, w, d);
  const x0 = -w / 2, y0 = -d / 2;
  switch (mount) {
    case 'rack':
      // Along y, front wheel at the wall (-y), with the stand.
      return `<g transform="rotate(-90)">${bikeTop(b, d, w)}</g>` + r(-0.06, y0, 0.12, 0.42, 'class="soft"', 0.02);
    case 'wall-vertical': {
      // Seen from above: the bike hangs in a plane perpendicular to the wall.
      const t = Math.max(0.04, b.tyre * 1.2);
      let s = r(-t / 2, y0, t, d, '', t / 2);
      s += l(x0, y0 + d * 0.88, -x0, y0 + d * 0.88);
      s += r(-0.09, y0 + d * 0.6, 0.18, 0.08, '', 0.03);
      s += r(-0.05, y0, 0.1, 0.03, 'class="dark"');
      return s;
    }
    case 'wall-horizontal':
      return `<g transform="translate(0 0.04)">${bikeTop(b, w, d - 0.12)}</g>` + r(x0 + w * 0.3, y0, 0.04, d * 0.6) + r(-x0 - w * 0.3 - 0.04, y0, 0.04, d * 0.6);
    case 'ceiling':
      return bikeTop(b, w, d, 'stroke-dasharray="4 3"');
    default:
      return bikeTop(b, w, d);
  }
}

// ------------------------------------------------------------------ my bikes

/** One of the user's own bikes, with its real measurements. Kept in this browser. */
export interface MyBike {
  id: string;
  name: string;
  /** Model, e.g. "Scott Speedster Gravel 20 (M/54)". */
  model: string;
  /** Base type that sets the look (handlebar, frame style, extras). */
  base: string;
  /** Wheelbase, outer wheel diameter incl. tyre, tyre width, handlebar width, frame size: metres. */
  wb: number;
  wheel: number;
  tyre: number;
  bar: number;
  frame: number;
  rimDepth: number;
  color: string;
}

export interface BikePreset extends Omit<MyBike, 'id' | 'name'> { note: string; sources: string[] }

/** Published geometry of specific models (one size each; edit the numbers for yours). */
export const BIKE_PRESETS: BikePreset[] = [
  {
    model: 'Scott Speedster Gravel 20 (M/54)', base: 'bike-gravel', wb: 1.045, wheel: 0.712, tyre: 0.045, bar: 0.44, frame: 0.54, rimDepth: 0.0285, color: '#6b6f43',
    note: 'Wheelbase 1045 mm (M/54; 1020–1071 mm across sizes), 700×45 mm tyres, 712 mm wheel. Bar width estimated.',
    sources: ['https://bikeinsights.com/bikes/5ecd83f0c3ad100017d72b90-scott-sports-speedster-gravel'],
  },
  {
    model: 'Felt AR Advanced 2020 (56)', base: 'bike-road', wb: 0.988, wheel: 0.678, tyre: 0.028, bar: 0.42, frame: 0.56, rimDepth: 0.057, color: '#1787cb',
    note: 'Wheelbase 988 mm and 420 mm aero bar (size 56), deep aero rims. Tyre width estimated.',
    sources: ['https://www.bikeradar.com/road-bikes/felt-ar-advanced-ultegra-di2-review', 'https://99spokes.com/bikes/felt/2020/ar-advanced-ultegra'],
  },
  {
    model: 'Planet X XLS EVO 2024 (S)', base: 'bike-gravel', wb: 1.007, wheel: 0.688, tyre: 0.033, bar: 0.42, frame: 0.52, rimDepth: 0.0275, color: '#333337',
    note: 'Wheelbase 1007 mm, 688 mm wheel with 33 mm tyres. Check the numbers against your own bike.', sources: [],
  },
];

const LS_MY = 'fp.myBikes';
let mine: MyBike[] | null = null;

export function myBikes(): MyBike[] {
  if (!mine) {
    try { mine = JSON.parse(localStorage.getItem(LS_MY) || '[]') as MyBike[]; } catch { mine = []; }
  }
  return mine;
}

export function saveMyBikes(list: MyBike[]) {
  mine = list;
  localStorage.setItem(LS_MY, JSON.stringify(list));
  dispatchEvent(new Event('fp:saved'));
}

/** Show these bikes without storing them (a shared list, embed.ts). */
export function showMyBikes(list: MyBike[]) { mine = list; }

/** Forget the cached list so it is read again (after sync brought a new one). */
export function reloadMyBikes() { mine = null; }

/** Other people's bikes in the plans of a shared case. */
let foreign: MyBike[] = [];
export function showForeignBikes(list: MyBike[]) { foreign = list; }

export const myBike = (id?: string) => (id ? myBikes().find((b) => b.id === id) ?? foreign.find((b) => b.id === id) : undefined);

/** The photo-modelled bike that one of the user's own bikes is, by its make. */
const lookOf = (m: MyBike): BikeLook | undefined => (/\bfelt\b/i.test(m.model) ? 'felt' : /\bscott\b/i.test(m.model) ? 'scott' : /planet\s*x/i.test(m.model) ? 'planetx' : undefined);

/** The spec to draw and measure a bike item with: its base type, sized to the user's bike if linked. */
export function specFor(kind: string, bikeId?: string): BikeSpec {
  const base = BIKE[kind] ?? BIKES[0];
  const m = myBike(bikeId);
  if (!m) return base;
  const R = m.wheel / 2;
  const seat = m.frame * 0.92;
  const h = R - 0.07 + seat * Math.sin((73 * Math.PI) / 180) + 0.2;
  const make = base.handle === 'drop' ? lookOf(m) : undefined;
  return {
    ...base, look: make ?? base.look, branded: !!make, R, Rf: undefined, wb: m.wb, tyre: m.tyre, bar: m.bar, seat, rimDepth: m.rimDepth || undefined,
    len: +(m.wb + 2 * R + 0.04).toFixed(3), h: +h.toFixed(3), color: m.color,
  };
}
