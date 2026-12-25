// The sauna: benches on two levels, heaters, and what hangs or stands in one. Sizes, the shape of the benches and
// the symbols in the plan; the 3D models are in furn/sauna.ts.
// Local frame as in furniture.ts: centred, width along x, back at y = -d/2. A corner bench has the corner of the room at
// its back left, so facing the corner `w` is the side on the right and `d` the side on the left (as in robeshape.ts).

import type { FurnitureDef } from './furniture';
import type { Pt } from './model';

const D = (d: Omit<FurnitureDef, 'cat'>): FurnitureDef => ({ ...d, cat: 'Bath' });
export const SAUNA: FurnitureDef[] = [
  D({ kind: 'sauna-bench', label: 'Sauna bench, two levels', da: 'Saunabænk i to niveauer', w: 2.0, d: 0.88, h: 1.4, against: true }),
  D({ kind: 'sauna-bench-corner', label: 'Corner sauna bench', da: 'Hjørnesaunabænk', w: 2.0, d: 2.0, h: 1.4 }),
  D({ kind: 'sauna-bench-low', label: 'Low sauna bench', da: 'Lav saunabænk', w: 1.2, d: 0.4, h: 0.45 }),
  D({ kind: 'sauna-heater', label: 'Sauna heater', da: 'Elektrisk saunaovn', w: 0.62, d: 0.46, h: 0.68, wall: true, z: 0.15 }),
  D({ kind: 'sauna-pillar', label: 'Pillar sauna heater', da: 'Saunaovn, søjle med sten', w: 0.48, d: 0.48, h: 1.0 }),
  D({ kind: 'sauna-stove', label: 'Wood-burning sauna stove', da: 'Brændefyret saunaovn', w: 0.46, d: 0.5, h: 0.85 }),
  D({ kind: 'sauna-bucket', label: 'Sauna bucket and ladle', da: 'Saunaspand og øse', w: 0.42, d: 0.27, h: 0.32, onTop: true }),
  D({ kind: 'sauna-headrest', label: 'Sauna headrest', da: 'Nakkestøtte til sauna', w: 0.42, d: 0.3, h: 0.16, onTop: true }),
  D({ kind: 'sauna-light', label: 'Sauna lamp', da: 'Saunalampe', w: 0.32, d: 0.15, h: 0.3, wall: true, z: 1.75 }),
  D({ kind: 'sauna-gauge', label: 'Sauna thermometer', da: 'Termometer og hygrometer', w: 0.3, d: 0.04, h: 0.16, wall: true, z: 1.5 }),
  D({ kind: 'sauna-timer', label: 'Sauna sand timer', da: 'Timeglas til sauna', w: 0.09, d: 0.07, h: 0.3, wall: true, z: 1.4 }),
];
const KINDS = new Set(SAUNA.map((d) => d.kind));
export const isSauna = (kind: string) => KINDS.has(kind);
export const isSaunaCorner = (kind: string) => kind === 'sauna-bench-corner';
/** Benches with a back: their height is set like their width, as the upper seat goes with the height of the ceiling. */
export const hasSaunaBack = (kind: string) => kind === 'sauna-bench' || kind === 'sauna-bench-corner';

/** Depth of a corner bench along each wall: the upper seat and the lower one in front of it. */
const RUN = 0.88;
/** What the back rest takes of the whole height, over the upper seat. */
const BACK = 0.5;

/** Depth of both seats together (`a`) and of the upper one (`u`). */
export function benchDepth(kind: string, w: number, d: number): { a: number; u: number } {
  const a = isSaunaCorner(kind) ? Math.max(0.1, Math.min(RUN, w - 0.15, d - 0.15)) : d;
  return { a, u: a * 0.614 };
}
/** Heights of the lower and the upper seat. */
export function benchSeats(h: number): [low: number, high: number] {
  const high = Math.max(0.3, h - BACK);
  return [high / 2, high];
}
/** The floor a corner bench covers. */
export function benchOutline(w: number, d: number): Pt[] {
  const { a } = benchDepth('sauna-bench-corner', w, d), x0 = -w / 2, y0 = -d / 2;
  return [[x0, y0], [-x0, y0], [-x0, y0 + a], [x0 + a, y0 + a], [x0 + a, -y0], [x0, -y0]].map(([x, y]) => ({ x, y }));
}

const n4 = (v: number) => +v.toFixed(4);
const r = (x: number, y: number, w: number, h: number, cls: string, rx = 0) => `<rect x="${n4(x)}" y="${n4(y)}" width="${n4(w)}" height="${n4(h)}" rx="${n4(rx)}" class="${cls}"/>`;
const c = (x: number, y: number, rad: number, cls: string) => `<circle cx="${n4(x)}" cy="${n4(y)}" r="${n4(rad)}" class="${cls}"/>`;
/** Boards along the longer side `along` of a seat. */
function boards(x: number, y: number, w: number, d: number, along: 'x' | 'y', cls: string): string {
  const deep = along === 'x' ? d : w, n = Math.max(1, Math.round(deep / 0.1)), s = deep / n;
  return [...Array(n).keys()].map((i) => (along === 'x' ? r(x, y + s * i + 0.006, w, s - 0.012, cls, 0.005) : r(x + s * i + 0.006, y, s - 0.012, d, cls, 0.005))).join('');
}
const stones = (x: number, y: number, w: number, d: number) => {
  const nx = Math.max(2, Math.round(w / 0.08)), ny = Math.max(2, Math.round(d / 0.08));
  let s = '';
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) s += c(x + (w / nx) * (i + 0.5), y + (d / ny) * (j + 0.5), Math.min(w / nx, d / ny) * 0.46, (i + j) % 2 ? 'm-burner' : 'm-steel-d');
  return s;
};

/** The plan symbol. */
export function saunaSymbol(kind: string, w: number, d: number): string {
  const x0 = -w / 2, y0 = -d / 2, { a, u } = benchDepth(kind, w, d), R = Math.min(w, d) / 2;
  switch (kind) {
    case 'sauna-bench': return r(x0, y0, w, d, 'm-wood') + boards(x0, y0, w, u, 'x', 'm-wood-l') + boards(x0, y0 + u, w, d - u, 'x', 'm-wood-l') + `<line x1="${n4(x0)}" y1="${n4(y0 + u)}" x2="${n4(-x0)}" y2="${n4(y0 + u)}"/>`;
    case 'sauna-bench-corner': {
      const edge = [[-x0, y0 + u], [x0 + u, y0 + u], [x0 + u, -y0]].map(([x, y]) => `${n4(x)} ${n4(y)}`).join('L');
      return `<path d="M${benchOutline(w, d).map((p) => `${n4(p.x)} ${n4(p.y)}`).join('L')}Z" class="m-wood"/>`
        + boards(x0, y0, w, u, 'x', 'm-wood-l') + boards(x0, y0 + u, u, d - u, 'y', 'm-wood-l')
        + boards(x0 + u, y0 + u, w - u, a - u, 'x', 'm-wood-l') + boards(x0 + u, y0 + a, a - u, d - a, 'y', 'm-wood-l') + `<path d="M${edge}" fill="none"/>`;
    }
    case 'sauna-bench-low': return r(x0, y0, w, d, 'm-wood') + boards(x0, y0, w, d, 'x', 'm-wood-l');
    case 'sauna-heater': return r(x0, y0, w, d, 'm-wood-l', 0.02) + r(x0 + 0.05, y0, w - 0.1, d - 0.05, 'm-steel', 0.02) + stones(x0 + 0.1, y0 + 0.05, w - 0.2, d - 0.15);
    case 'sauna-pillar': return c(0, 0, R, 'm-steel') + stones(-R * 0.62, -R * 0.62, R * 1.24, R * 1.24);
    case 'sauna-stove': return r(x0, y0, w, d, 'm-steel-d', 0.03) + stones(x0 + 0.04, y0 + 0.04, w - 0.08, d - 0.1) + c(0, -0.02, 0.06, 'm-hob');
    case 'sauna-bucket': return c(x0 + d / 2, 0, d / 2, 'm-wood') + c(x0 + d / 2, 0, d * 0.42, 'm-water') + r(x0 + d * 0.5, -0.012, w - d * 0.5, 0.024, 'm-wood-l', 0.01);
    case 'sauna-headrest': return boards(x0, y0, w, d, 'x', 'm-wood-l');
    default: return r(x0, y0, w, d, 'm-wood-l', Math.min(w, d) * 0.1);
  }
}
