// Furniture catalogue + 2D plan symbols. Local frame: centred, width along x, depth along y,
// the "back" of each piece is at y = -d/2 (the side that goes against a wall).

export type FurnitureCat = 'Living' | 'Dining' | 'Kitchen' | 'Bedroom' | 'Bath' | 'Other';

export interface FurnitureDef {
  kind: string;
  label: string;
  w: number;
  d: number;
  h: number;
  cat: FurnitureCat;
}

export const CATALOG: FurnitureDef[] = [
  { kind: 'sofa', label: 'Sofa', w: 2.2, d: 0.9, h: 0.8, cat: 'Living' },
  { kind: 'armchair', label: 'Armchair', w: 0.8, d: 0.8, h: 0.8, cat: 'Living' },
  { kind: 'coffee-round', label: 'Round table', w: 0.8, d: 0.8, h: 0.42, cat: 'Living' },
  { kind: 'coffee-table', label: 'Coffee table', w: 1.2, d: 0.6, h: 0.42, cat: 'Living' },
  { kind: 'rug-round', label: 'Round rug', w: 1.6, d: 1.6, h: 0.01, cat: 'Living' },
  { kind: 'rug', label: 'Rug', w: 2.4, d: 1.7, h: 0.01, cat: 'Living' },
  { kind: 'tv-unit', label: 'TV unit', w: 1.8, d: 0.45, h: 0.5, cat: 'Living' },
  { kind: 'bookshelf', label: 'Bookshelf', w: 1.0, d: 0.35, h: 2.0, cat: 'Living' },
  { kind: 'plant', label: 'Plant', w: 0.5, d: 0.5, h: 1.2, cat: 'Living' },
  { kind: 'dining-table', label: 'Dining table', w: 1.8, d: 0.9, h: 0.75, cat: 'Dining' },
  { kind: 'dining-round', label: 'Round dining', w: 1.1, d: 1.1, h: 0.75, cat: 'Dining' },
  { kind: 'chair', label: 'Chair', w: 0.45, d: 0.5, h: 0.85, cat: 'Dining' },
  { kind: 'kitchen-run', label: 'Kitchen counter', w: 2.4, d: 0.62, h: 0.9, cat: 'Kitchen' },
  { kind: 'kitchen-tall', label: 'Tall cabinets', w: 1.2, d: 0.62, h: 2.2, cat: 'Kitchen' },
  { kind: 'island', label: 'Island', w: 2.0, d: 0.9, h: 0.9, cat: 'Kitchen' },
  { kind: 'fridge', label: 'Fridge', w: 0.6, d: 0.65, h: 1.9, cat: 'Kitchen' },
  { kind: 'stool', label: 'Bar stool', w: 0.4, d: 0.4, h: 0.7, cat: 'Kitchen' },
  { kind: 'bed-double', label: 'Double bed', w: 1.6, d: 2.0, h: 0.55, cat: 'Bedroom' },
  { kind: 'bed-single', label: 'Single bed', w: 0.9, d: 2.0, h: 0.5, cat: 'Bedroom' },
  { kind: 'nightstand', label: 'Nightstand', w: 0.45, d: 0.4, h: 0.5, cat: 'Bedroom' },
  { kind: 'wardrobe', label: 'Wardrobe', w: 1.2, d: 0.6, h: 2.1, cat: 'Bedroom' },
  { kind: 'dresser', label: 'Dresser', w: 1.0, d: 0.5, h: 0.85, cat: 'Bedroom' },
  { kind: 'desk', label: 'Desk', w: 1.4, d: 0.7, h: 0.75, cat: 'Bedroom' },
  { kind: 'toilet', label: 'Toilet', w: 0.4, d: 0.65, h: 0.8, cat: 'Bath' },
  { kind: 'vanity', label: 'Vanity', w: 0.8, d: 0.5, h: 0.85, cat: 'Bath' },
  { kind: 'shower', label: 'Shower', w: 0.9, d: 0.9, h: 2.0, cat: 'Bath' },
  { kind: 'bathtub', label: 'Bathtub', w: 1.7, d: 0.75, h: 0.55, cat: 'Bath' },
  { kind: 'washer', label: 'Washer', w: 0.6, d: 0.6, h: 0.85, cat: 'Bath' },
  { kind: 'stairs', label: 'Stairs', w: 1.0, d: 2.8, h: 2.8, cat: 'Other' },
  { kind: 'car', label: 'Car', w: 1.85, d: 4.5, h: 1.5, cat: 'Other' },
];

export const DEF: Record<string, FurnitureDef> = Object.fromEntries(CATALOG.map((d) => [d.kind, d]));

const r = (x: number, y: number, w: number, h: number, extra = '', rx = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${extra}/>`;
const l = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const c = (x: number, y: number, rad: number, extra = '') => `<circle cx="${x}" cy="${y}" r="${rad}" ${extra}/>`;

function chairsAround(w: number, d: number, round: boolean): string {
  const cw = 0.42, cd = 0.4;
  let s = '';
  if (round) {
    const n = w > 1.3 ? 6 : 4;
    const R = w / 2 + 0.12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / 4;
      const x = Math.cos(a) * R, y = Math.sin(a) * R;
      s += `<g transform="translate(${x} ${y}) rotate(${(a * 180) / Math.PI + 90})">${r(-cw / 2, -cd / 2, cw, cd, '', 0.06)}</g>`;
    }
    return s;
  }
  const long = Math.max(1, Math.round((w - 0.2) / 0.6));
  for (let i = 0; i < long; i++) {
    const x = -w / 2 + (w / long) * (i + 0.5);
    s += r(x - cw / 2, -d / 2 - cd + 0.08, cw, cd, '', 0.06);
    s += r(x - cw / 2, d / 2 - 0.08, cw, cd, '', 0.06);
  }
  if (w > 1.5) {
    s += r(-w / 2 - cd + 0.08, -cw / 2, cd, cw, '', 0.06);
    s += r(w / 2 - 0.08, -cw / 2, cd, cw, '', 0.06);
  }
  return s;
}

/** SVG markup for a furniture symbol in local coordinates (metres). */
export function symbol2D(kind: string, w: number, d: number): string {
  const x0 = -w / 2, y0 = -d / 2;
  switch (kind) {
    case 'sofa':
      return r(x0, y0, w, d, '', 0.08) + r(x0 + 0.04, y0 + 0.04, w - 0.08, 0.2, '', 0.05) +
        r(x0 + 0.04, y0 + 0.24, 0.18, d - 0.28, '', 0.05) + r(-x0 - 0.22, y0 + 0.24, 0.18, d - 0.28, '', 0.05) +
        l(0, y0 + 0.26, 0, -y0 - 0.06);
    case 'armchair':
      return r(x0, y0, w, d, '', 0.12) + r(x0 + 0.08, y0 + 0.08, w - 0.16, d * 0.25, '', 0.06) +
        r(x0 + 0.14, y0 + d * 0.38, w - 0.28, d * 0.5, '', 0.08);
    case 'coffee-round':
    case 'rug-round':
      return c(0, 0, Math.min(w, d) / 2, kind === 'rug-round' ? 'class="soft"' : '');
    case 'rug':
      return r(x0, y0, w, d, 'class="soft"', 0.02);
    case 'coffee-table':
      return r(x0, y0, w, d, '', 0.05);
    case 'tv-unit':
      return r(x0, y0, w, d) + r(-w * 0.32, y0 + 0.08, w * 0.64, 0.05, 'class="dark"');
    case 'bookshelf':
    case 'kitchen-tall':
      return r(x0, y0, w, d) + l(x0, y0, -x0, -y0) + l(-x0, y0, x0, -y0);
    case 'plant': {
      let s = c(0, 0, Math.min(w, d) * 0.22);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const R = Math.min(w, d) / 2;
        s += `<path d="M0 0 Q ${Math.cos(a + 0.4) * R * 0.7} ${Math.sin(a + 0.4) * R * 0.7} ${Math.cos(a) * R} ${Math.sin(a) * R}" fill="none"/>`;
      }
      return s;
    }
    case 'dining-table':
      return chairsAround(w, d, false) + r(x0, y0, w, d, '', 0.06);
    case 'dining-round':
      return chairsAround(w, d, true) + c(0, 0, w / 2);
    case 'chair':
    case 'stool':
      return kind === 'stool' ? c(0, 0, Math.min(w, d) / 2) : r(x0, y0, w, d, '', 0.06) + l(x0 + 0.03, y0 + 0.08, -x0 - 0.03, y0 + 0.08);
    case 'kitchen-run': {
      let s = r(x0, y0, w, d);
      // sink + hob
      if (w >= 1.2) {
        s += r(x0 + w * 0.18, y0 + 0.12, 0.5, 0.38, '', 0.05) + l(x0 + w * 0.18 + 0.25, y0 + 0.06, x0 + w * 0.18 + 0.25, y0 + 0.14);
        const hx = -x0 - w * 0.3;
        s += r(hx - 0.3, y0 + 0.07, 0.6, 0.48, '', 0.02) +
          c(hx - 0.15, y0 + 0.2, 0.08) + c(hx + 0.15, y0 + 0.2, 0.08) + c(hx - 0.15, y0 + 0.42, 0.06) + c(hx + 0.15, y0 + 0.42, 0.06);
      }
      return s;
    }
    case 'island':
      return r(x0, y0, w, d, '', 0.03) + l(x0, y0 + d * 0.62, -x0, y0 + d * 0.62);
    case 'fridge':
      return r(x0, y0, w, d) + l(x0, -y0 - 0.08, -x0, -y0 - 0.08) + `<text x="0" y="0.06" font-size="0.16" text-anchor="middle" class="sym-text">REF</text>`;
    case 'bed-double':
    case 'bed-single': {
      const pw = kind === 'bed-double' ? (w - 0.24) / 2 : w - 0.2;
      let s = r(x0, y0, w, d, '', 0.04);
      s += r(x0 + 0.1, y0 + 0.08, pw, 0.32, '', 0.08);
      if (kind === 'bed-double') s += r(0.02, y0 + 0.08, pw, 0.32, '', 0.08);
      s += `<path d="M${x0} ${y0 + 0.55} L${-x0} ${y0 + 0.55} M${x0} ${y0 + 0.55} L${x0 + 0.25} ${y0 + 0.75}" fill="none"/>`;
      s += l(x0, -y0 - d * 0.3, -x0, -y0 - d * 0.3);
      return s;
    }
    case 'nightstand':
    case 'dresser':
      return r(x0, y0, w, d, '', 0.02) + (kind === 'nightstand' ? c(0, 0, Math.min(w, d) * 0.22) : l(x0, 0, -x0, 0));
    case 'wardrobe': {
      let s = r(x0, y0, w, d);
      const n = Math.max(1, Math.round(w / 0.5));
      for (let i = 1; i < n; i++) s += l(x0 + (w / n) * i, y0, x0 + (w / n) * i, -y0);
      s += l(x0 + 0.05, y0 + d / 2, -x0 - 0.05, y0 + d / 2);
      return s;
    }
    case 'desk':
      return r(x0, y0, w, d) + r(-0.22, -y0 - 0.05, 0.44, 0.42, '', 0.08);
    case 'toilet':
      return r(x0 + 0.02, y0, w - 0.04, 0.18, '', 0.03) +
        `<ellipse cx="0" cy="${y0 + 0.18 + (d - 0.2) / 2}" rx="${w / 2 - 0.02}" ry="${(d - 0.2) / 2}"/>`;
    case 'vanity':
      return r(x0, y0, w, d, '', 0.02) + `<ellipse cx="0" cy="0.02" rx="${w * 0.3}" ry="${d * 0.28}"/>`;
    case 'shower':
      return r(x0, y0, w, d) + l(x0, y0, -x0, -y0) + l(-x0, y0, x0, -y0) + c(0, 0, 0.04);
    case 'bathtub':
      return r(x0, y0, w, d, '', 0.06) + r(x0 + 0.08, y0 + 0.08, w - 0.16, d - 0.16, '', 0.2) + c(x0 + 0.22, 0, 0.04);
    case 'washer':
      return r(x0, y0, w, d, '', 0.03) + c(0, 0.03, Math.min(w, d) * 0.3);
    case 'stairs': {
      const steps = Math.max(3, Math.round(d / 0.27));
      let s = r(x0, y0, w, d);
      for (let i = 1; i < steps; i++) s += l(x0, y0 + (d / steps) * i, -x0, y0 + (d / steps) * i);
      s += `<path d="M0 ${-y0 - 0.15} L0 ${y0 + 0.25} M-0.08 ${y0 + 0.38} L0 ${y0 + 0.22} L0.08 ${y0 + 0.38}" fill="none" class="arrow"/>`;
      return s;
    }
    case 'car':
      return r(x0, y0, w, d, '', 0.35) + r(x0 + 0.15, y0 + d * 0.28, w - 0.3, d * 0.18, '', 0.08) +
        r(x0 + 0.15, y0 + d * 0.62, w - 0.3, d * 0.14, '', 0.08);
    default:
      return r(x0, y0, w, d);
  }
}
