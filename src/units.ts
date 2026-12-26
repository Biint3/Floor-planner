// Single kitchen units (one cabinet, one appliance) that are placed side by side to make a kitchen,
// next to the ready-made "Kitchen counter" run. This file has their sizes, their symbols in the plan and
// their front views for the catalogue: from above one base cabinet looks like the next.
// Local frame as in furniture.ts: centred, width along x, back at y = -d/2.

import type { FurnitureDef } from './furniture';

export const UNIT_CAT = 'Kitchen units';
/** Height of the worktop, and where wall units start and end. */
export const TOP_Y = 0.9, WALL_Y = 1.45, UNITS_TOP = 2.2;
/** Depth of base and tall units, and of the arms of a corner unit. */
const D = 0.62, DW = 0.35;

const base = (kind: string, label: string, da: string, w: number, d = D): FurnitureDef => ({ kind, label, da, w, d, h: TOP_Y, cat: UNIT_CAT });
const upper = (kind: string, label: string, da: string, w: number, d = DW): FurnitureDef => ({ kind, label, da, w, d, h: UNITS_TOP - WALL_Y, cat: UNIT_CAT, wall: true, z: WALL_Y });
const tall = (kind: string, label: string, da: string): FurnitureDef => ({ kind, label, da, w: 0.6, d: D, h: UNITS_TOP, cat: UNIT_CAT });

export const UNITS: FurnitureDef[] = [
  base('unit-base', 'Base cabinet', 'Underskab', 0.6),
  base('unit-drawers', 'Drawer cabinet', 'Skuffeskab', 0.6),
  base('unit-sink', 'Sink cabinet', 'Vaskeskab', 0.8),
  base('unit-oven', 'Oven & hob cabinet', 'Ovnskab med kogeplade', 0.6),
  base('unit-oven-only', 'Oven cabinet', 'Ovnskab', 0.6),
  base('unit-dishwasher', 'Built-in dishwasher', 'Integreret opvaskemaskine', 0.6),
  base('unit-fridge', 'Under-counter fridge', 'Køleskab under bordplade', 0.6),
  base('unit-corner', 'Corner base cabinet', 'Hjørneunderskab', 0.95, 0.95),
  base('unit-open', 'Open base shelves', 'Åbent underskab', 0.4),
  { kind: 'unit-worktop', label: 'Worktop', da: 'Bordplade', w: 1.2, d: D, h: 0.03, cat: UNIT_CAT, z: 0.87 },
  upper('unit-wall', 'Wall cabinet', 'Overskab', 0.6),
  upper('unit-wall-glass', 'Glass wall cabinet', 'Vitrineoverskab', 0.6),
  upper('unit-wall-open', 'Open wall shelves', 'Åbent overskab', 0.6),
  upper('unit-wall-corner', 'Corner wall cabinet', 'Hjørneoverskab', 0.65, 0.65),
  { ...upper('unit-hood', 'Extractor hood', 'Emhætte', 0.6, 0.5), h: 0.65, z: 1.55 },
  tall('unit-larder', 'Larder cabinet', 'Højskab'),
  tall('unit-tall-oven', 'Tall oven cabinet', 'Højskab med ovn'),
  tall('unit-tall-fridge', 'Built-in fridge', 'Integreret køleskab'),
  { kind: 'unit-hob', label: 'Induction hob', da: 'Induktionskogeplade', w: 0.59, d: 0.51, h: 0.01, cat: UNIT_CAT, onTop: true, z: TOP_Y },
  { kind: 'unit-microwave', label: 'Microwave', da: 'Mikroovn', w: 0.5, d: 0.36, h: 0.29, cat: UNIT_CAT, onTop: true, z: TOP_Y },
];

const BY_KIND = new Map(UNITS.map((u) => [u.kind, u]));
export const isUnit = (kind: string) => BY_KIND.has(kind);
/** Units with cabinet fronts: a picked finish or style colour goes on those. */
export const UNIT_FRONTS = new Set(UNITS.map((u) => u.kind).filter((k) => !['unit-worktop', 'unit-hood', 'unit-hob', 'unit-microwave'].includes(k)));
/** Hangs above the worktop: drawn as a dashed outline in the plan, so what is below stays visible. */
export const isUpper = (kind: string) => !!BY_KIND.get(kind)?.wall;
/** Stands on the floor with a worktop on it. */
export const isBase = (kind: string) => BY_KIND.get(kind)?.h === TOP_Y;
export const isCornerUnit = (kind: string) => kind === 'unit-corner' || kind === 'unit-wall-corner';
/** Depth of the arms of a corner unit in a w × d square. */
export const armOf = (kind: string, w: number, d: number) => Math.min(kind === 'unit-corner' ? D : DW, w - 0.15, d - 0.15);

/** White fronts under a dark worktop, with a black sink and tap. A finish only saves the colour of its fronts, so this white is a hair off the plain one. */
export const WHITE_UNDER_DARK = '#f1eee7', DARK_STONE = '#5b5c5e';
export const hasDarkTop = (f: { mat?: string; color?: string }) => (f.mat === 'paint' && f.color === WHITE_UNDER_DARK) || (f.mat === 'stone' && f.color === DARK_STONE);

/** Widths cabinets are sold in (m). */
export const unitWidths = (kind: string): number[] =>
  kind === 'unit-hob' ? [0.59, 0.8, 0.9]
    : !isUnit(kind) || isCornerUnit(kind) || BY_KIND.get(kind)!.onTop ? []
    : kind === 'unit-worktop' ? [0.6, 1.2, 1.8, 2.4, 3]
    : kind === 'unit-oven' || kind === 'unit-oven-only' || kind === 'unit-tall-oven' || kind === 'unit-tall-fridge' ? [0.6]
    : kind === 'unit-dishwasher' ? [0.45, 0.6]
    : kind === 'unit-fridge' ? [0.5, 0.6]
    : kind === 'unit-hood' ? [0.6, 0.8, 0.9]
    : kind === 'unit-sink' ? [0.5, 0.6, 0.8, 1]
    : [0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1];

const n3 = (v: number) => +v.toFixed(4);
const r = (x: number, y: number, w: number, h: number, extra = '', rx = 0) => `<rect x="${n3(x)}" y="${n3(y)}" width="${n3(w)}" height="${n3(h)}" rx="${rx}" ${extra}/>`;
const l = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${n3(x1)}" y1="${n3(y1)}" x2="${n3(x2)}" y2="${n3(y2)}"/>`;
const c = (x: number, y: number, rad: number, extra = '') => `<circle cx="${n3(x)}" cy="${n3(y)}" r="${n3(rad)}" ${extra}/>`;
/** Number of doors across a cabinet. */
export const doorsOf = (w: number) => Math.max(1, Math.ceil((w - 0.02) / 0.6));

function hobTop(w: number, d: number, y = 0) {
  let s = r(-w / 2, y - d / 2, w, d, 'class="m-hob"', 0.02);
  for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s += c(i * w * 0.25, y + k * d * 0.23, i === k ? 0.085 : 0.065, 'class="m-burner"');
  return s;
}

/** Cooking zones of an induction hob (m, from its middle, the controls at +y): square ones that work together, and round ones. */
export function hobZones(w: number, d: number): { x: number; y: number; size: number; round: boolean }[] {
  const y = -d * 0.05, dy = d * 0.205, k = Math.min(1, d / 0.51), pair = (x: number, round: boolean) => [-1, 1].map((s) => ({ x, y: y + s * dy, size: (round ? (s < 0 ? 0.21 : 0.16) : 0.195) * k, round }));
  if (w >= 0.72) return [...pair(-w / 2 + 0.14, false), { x: 0, y, size: Math.min(0.28 * k, w - 0.52), round: true }, ...pair(w / 2 - 0.14, false)];
  return [...pair(-w * 0.245, false), ...pair(w * 0.245, true)];
}
function inductionTop(w: number, d: number, y = 0) {
  let s = r(-w / 2, y - d / 2, w, d, 'class="m-hob"', 0.012);
  for (const z of hobZones(w, d)) s += z.round ? c(z.x, y + z.y, z.size / 2, 'class="m-burner"') : r(z.x - z.size / 2, y + z.y - z.size / 2, z.size, z.size, 'class="m-burner"', 0.02);
  return s + r(-0.1, y + d / 2 - 0.045, 0.2, 0.014, 'class="m-burner"', 0.007);
}

/** Symbol in the drawn plan. */
export function unitSymbol(kind: string, w: number, d: number): string {
  const x0 = -w / 2, y0 = -d / 2;
  if (isCornerUnit(kind)) {
    const a = armOf(kind, w, d), up = kind === 'unit-wall-corner';
    const path = `M${x0} ${y0}H${-x0}V${n3(y0 + a)}H${n3(x0 + a)}V${-y0}H${x0}Z`;
    return up ? `<path d="${path}" class="m-upper"/>` : `<path d="${path}" class="m-counter"/>` + l(x0 + a, y0 + a - 0.03, -x0, y0 + a - 0.03) + l(x0 + a - 0.03, y0 + a, x0 + a - 0.03, -y0);
  }
  if (kind === 'unit-hood') return r(x0, y0, w, d, 'class="m-upper"') + r(-0.15, y0, 0.3, 0.28, 'class="m-upper"');
  if (isUpper(kind)) return r(x0, y0, w, d, 'class="m-upper"') + `<path d="M${x0} ${-y0}L${-x0} ${y0}" class="m-upper"/>`;
  if (kind === 'unit-hob') return inductionTop(w, d);
  if (kind === 'unit-microwave') return r(x0, y0, w, d, 'class="m-appl"', 0.02) + r(x0 + 0.03, -y0 - 0.05, w * 0.7, 0.05, 'class="m-glass"');
  if (kind === 'unit-worktop') return r(x0, y0, w, d, 'class="m-counter"');
  if (!isBase(kind)) {
    // tall units: cut through at the plan's height, so crossed
    const text = kind === 'unit-tall-fridge' ? 'REF' : kind === 'unit-tall-oven' ? 'OV' : '';
    return r(x0, y0, w, d, 'class="m-cab"') + (text ? `<text x="0" y="0.05" font-size="0.15" text-anchor="middle" class="sym-text">${text}</text>` : l(x0, y0, -x0, -y0) + l(x0, -y0, -x0, y0)) + l(x0, -y0 - 0.03, -x0, -y0 - 0.03);
  }
  let s = r(x0, y0, w, d, 'class="m-counter"') + r(x0, -y0 - 0.03, w, 0.03, 'class="m-cab"');
  if (kind === 'unit-sink') { const sw = Math.min(0.5, w - 0.1); s += r(-sw / 2, y0 + 0.12, sw, 0.4, 'class="m-steel"', 0.05) + r(-sw / 2 + 0.04, y0 + 0.16, sw - 0.08, 0.32, 'class="m-steel-d"', 0.04) + c(0, y0 + 0.075, 0.025, 'class="m-steel-d"'); }
  else if (kind === 'unit-oven') s += hobTop(Math.min(0.59, w - 0.01), 0.51);
  else if (kind === 'unit-oven-only') s += '<text x="0" y="0.05" font-size="0.15" text-anchor="middle" class="sym-text">OV</text>';
  else if (kind === 'unit-dishwasher') s += '<text x="0" y="0.04" font-size="0.14" text-anchor="middle" class="sym-text">DW</text>';
  else if (kind === 'unit-fridge') s += '<text x="0" y="0.05" font-size="0.15" text-anchor="middle" class="sym-text">REF</text>';
  else if (kind === 'unit-drawers') s += l(x0 + 0.04, -y0 - 0.07, -x0 - 0.04, -y0 - 0.07);
  return s;
}

/** The unit seen from the front, for the catalogue: `box` is the viewBox. */
export function unitFront(kind: string, w: number, d: number): { svg: string; box: string } | null {
  const u = BY_KIND.get(kind);
  if (!u) return null;
  const F = 'style="fill:var(--c)"', x0 = -w / 2, z = u.wall ? WALL_Y : 0;
  let H = u.h, s = '';
  // y runs down from the top of the unit
  const pull = (x: number, y: number, len: number, up = false) => (up ? r(x - 0.008, y, 0.016, len, 'class="dark"') : r(x - len / 2, y - 0.008, len, 0.016, 'class="dark"'));
  const doors = (y: number, h: number, at: 'top' | 'bottom' | 'mid', x = x0, ww = w, n = doorsOf(ww)) => {
    let q = '';
    for (let i = 0; i < n; i++) { const fw = ww / n, px = x + fw * i + (i % 2 ? 0.05 : fw - 0.05); q += r(x + fw * i, y, fw, h, F) + pull(px, at === 'top' ? y + 0.05 : at === 'bottom' ? y + h - 0.19 : y + h * 0.35, at === 'mid' ? 0.3 : 0.14, true); }
    return q;
  };
  const drawers = (y: number, h: number, parts = [0.22, 0.38, 0.4]) => { let q = '', yy = y; for (const k of parts) { q += r(x0, yy, w, h * k, F) + pull(0, yy + 0.045, Math.min(0.26, w * 0.5)); yy += h * k; } return q; };
  const oven = (y: number, h = 0.59) => r(x0, y, w, h, 'class="m-hob"') + r(x0, y, w, 0.1, 'class="m-steel"') + c(-w * 0.32, y + 0.05, 0.02, 'class="dark"') + c(w * 0.32, y + 0.05, 0.02, 'class="dark"') + r(-w * 0.41, y + 0.13, w * 0.82, 0.02, 'class="m-steel"') + r(-w * 0.36, y + 0.21, w * 0.72, h - 0.31, 'class="m-glass"');
  const blackOven = (y: number, h = 0.59) => r(x0, y, w, h, 'class="m-hob"') + [-1, 1].map((k) => c(k * w * 0.34, y + 0.055, 0.026, 'class="m-steel-d"') + c(k * w * 0.34, y + 0.055, 0.019, 'class="dark"')).join('') + r(-0.045, y + 0.04, 0.09, 0.024, 'class="m-glass"') + r(-w * 0.38, y + 0.2, w * 0.76, h - 0.27, 'class="m-glass" style="opacity:.55"', 0.01) + r(-w * 0.43, y + 0.13, w * 0.86, 0.026, 'class="m-steel-d"', 0.012);
  const shelves = (y: number, h: number, n: number) => { let q = r(x0, y, w, h, F) + r(x0 + 0.02, y + 0.02, w - 0.04, h - 0.04, 'class="m-wood-l"'); for (let i = 1; i < n; i++) q += r(x0 + 0.02, y + (h / n) * i - 0.009, w - 0.04, 0.018, F); return q; };
  const jars = (y: number) => [-0.28, 0, 0.26].map((k, i) => r(k * w - 0.035, y - 0.12 + i * 0.02, 0.07, 0.12 - i * 0.02, ['class="m-pot"', 'class="m-ceramic"', 'class="m-leaf2"'][i], 0.01)).join('');
  if (isBase(kind)) {
    s = r(x0 + 0.01, 0.8, w - 0.02, 0.1, 'class="dark"');
    if (kind === 'unit-drawers') s += drawers(0.03, 0.77);
    else if (kind === 'unit-oven') s += oven(0.035) + r(x0, 0.63, w, 0.17, F);
    else if (kind === 'unit-oven-only') s += blackOven(0.035) + r(x0, 0.63, w, 0.17, F);
    else if (kind === 'unit-open') s += shelves(0.03, 0.77, 3) + jars(0.277) + jars(0.533);
    else if (kind === 'unit-dishwasher') s += r(x0, 0.03, w, 0.77, F) + pull(0, 0.09, w * 0.7) + '<text x="0" y="0.5" font-size="0.15" text-anchor="middle" class="sym-text">DW</text>';
    else if (kind === 'unit-fridge') { s += doors(0.03, 0.77, 'top', x0, w, 1) + '<text x="0" y="0.5" font-size="0.15" text-anchor="middle" class="sym-text">REF</text>'; for (let i = 0; i < 3; i++) s += r(-w * 0.36, 0.822 + i * 0.022, w * 0.72, 0.009, 'class="m-steel"'); }
    else if (kind === 'unit-corner') s += r(x0, 0.03, w, 0.77, F) + doors(0.03, 0.77, 'top', x0 + D, w - D, 1) + r(x0, 0.03, D, 0.77, 'class="m-cd"');
    else s += doors(0.03, 0.77, 'top');
    s += r(x0 - 0.01, 0, w + 0.02, 0.03, 'class="m-counter"');
    if (kind === 'unit-oven') s += r(-w * 0.46, -0.012, w * 0.92, 0.012, 'class="m-hob"');
    if (kind === 'unit-sink') { s += r(-0.012, -0.3, 0.024, 0.3, 'class="m-steel-d"') + r(-0.012, -0.31, 0.16, 0.024, 'class="m-steel-d"', 0.01) + r(0.124, -0.31, 0.024, 0.09, 'class="m-steel-d"', 0.01); return { svg: s, box: view(-0.33, H) }; }
  } else if (kind === 'unit-worktop') { H = 0.3; s = r(x0, 0.12, w, 0.05, 'class="m-counter"'); }
  else if (kind === 'unit-hood') s = r(-0.15, 0, 0.3, H - 0.1, 'class="m-steel"') + `<path d="M${-0.15} ${n3(H - 0.18)}H0.15L${-x0} ${n3(H - 0.05)}H${x0}Z" class="m-steel"/>` + r(x0, H - 0.05, w, 0.05, 'class="m-steel-d"');
  else if (kind === 'unit-hob') { s = inductionTop(w, d, d / 2); H = d; }
  else if (kind === 'unit-microwave') s = r(x0, 0, w, H, 'class="m-steel"', 0.015) + r(x0 + 0.025, 0.03, w * 0.68, H - 0.06, 'class="m-glass"', 0.01) + c(w * 0.36, H * 0.62, 0.03, 'class="m-steel-d"') + r(w * 0.29, 0.05, w * 0.14, 0.04, 'class="dark"');
  else if (kind === 'unit-wall') s = doors(0, H, 'bottom');
  else if (kind === 'unit-wall-corner') s = r(x0, 0, DW, H, 'class="m-cd"') + doors(0, H, 'bottom', x0 + DW, w - DW, 1);
  else if (kind === 'unit-wall-open') s = shelves(0, H, 2) + jars(H / 2 - 0.009) + jars(H - 0.02);
  else if (kind === 'unit-wall-glass') { const n = doorsOf(w), fw = w / n; s = r(x0, 0, w, H, F) + jars(H / 2) + jars(H - 0.06); for (let i = 0; i < n; i++) s += r(x0 + fw * i + 0.05, 0.05, fw - 0.1, H - 0.1, 'class="m-water" style="opacity:.75"') + pull(x0 + fw * i + (i % 2 ? 0.025 : fw - 0.025), H - 0.19, 0.14, true); }
  else {
    s = r(x0 + 0.01, H - 0.1, w - 0.02, 0.1, 'class="dark"');
    if (kind === 'unit-tall-oven') s += doors(0, 0.5, 'bottom') + oven(0.5, 0.45) + oven(0.95) + drawers(1.54, 0.56, [0.45, 0.55]);
    else if (kind === 'unit-tall-fridge') s += doors(0, 1.34, 'bottom', x0, w, 1) + doors(1.34, 0.76, 'top', x0, w, 1) + '<text x="0" y="0.6" font-size="0.17" text-anchor="middle" class="sym-text">REF</text>';
    else s += doors(0, H - 0.1, 'mid');
  }
  return { svg: s, box: view(0, H) };

  function view(top: number, h: number) {
    // base, wall and tall units keep the same scale, so their sizes compare; z is where a wall unit hangs
    const hh = h - top, side = Math.max(w, hh, z ? 1 : 0.6) * 1.14;
    return `${n3(-side / 2)} ${n3(top + hh / 2 - side / 2)} ${n3(side)} ${n3(side)}`;
  }
}
