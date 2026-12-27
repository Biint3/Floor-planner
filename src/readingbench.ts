// The corner reading bench: a low oak platform in the corner of a room, to sit and lie on with cushions, with its front
// at a slant and a wide drawer in it. Its measures, outline and plan symbol; the 3D model is in furn/reading-bench.ts.
// Local frame as in robeshape.ts: the corner of the room at the back left, so facing it `w` is the side on the right and
// `d` the side on the left.

import type { Pt } from './model';

export const READING_BENCH = {
  /** How far the ends come out from the wall, as a part of the side along the other wall: 60 cm on the left, 30 on the right. */
  left: 0.6, right: 0.3,
  /** Thickness of the top, and the width of the front on each side of the drawer. */
  top: 0.038, post: 0.07,
  /** Its cushions (`cushions`): how thick the one on the seat is, and how far those along the walls come out. */
  seat: 0.13, back: 0.2,
};
const P = (x: number, y: number): Pt => ({ x, y });

/** Height of what one sits on: the oak, or the cushion on it. */
export const benchSeat = (h: number, cushions?: boolean) => (cushions ? h + READING_BENCH.seat + 0.02 : h);

/** The floor it covers; the front runs from the fourth point (left) to the third (right). */
export function readingOutline(w: number, d: number): Pt[] {
  const x = -w / 2, y = -d / 2;
  return [P(x, y), P(-x, y), P(-x, y + d * READING_BENCH.right), P(x + w * READING_BENCH.left, -y), P(x, -y)];
}

/** The slanted front seen from the room: its left end, its length and how far it is turned (radians, as rotation.y in 3D). */
export function readingFront(w: number, d: number) {
  const o = readingOutline(w, d), from = o[3], to = o[2];
  return { from, length: Math.hypot(to.x - from.x, to.y - from.y), turn: Math.atan2(from.y - to.y, to.x - from.x) };
}

const n4 = (v: number) => +v.toFixed(4);
/** The plan symbol: the top with its grain, and the drawer behind the front; or its cushions. */
export function readingSymbol(w: number, d: number, cushions?: boolean): string {
  if (cushions) return cushionSymbol(w, d);
  const { from, length, turn } = readingFront(w, d), c = Math.cos(turn), s = Math.sin(turn), y0 = -d / 2;
  // u along the front from the left, v back into the bench
  const at = (u: number, v: number) => `${n4(from.x + u * c - v * s)} ${n4(from.y - u * s - v * c)}`;
  const { post, left, right } = READING_BENCH, end = length - post;
  let out = `<path d="M${readingOutline(w, d).map((p) => `${n4(p.x)} ${n4(p.y)}`).join('L')}Z" class="m-wood"/>`;
  for (let i = 1; i < 6; i++) {
    // boards along the right side, up to the front
    const y = y0 + (d * i) / 6, k = (y - y0 - d * right) / (d * (1 - right));
    const x = k <= 0 ? w / 2 : w / 2 - k * w * (1 - left);
    out += `<line x1="${n4(-w / 2)}" y1="${n4(y)}" x2="${n4(x)}" y2="${n4(y)}" opacity="0.35"/>`;
  }
  return out + `<path d="M${at(post, 0)}L${at(post, 0.04)}L${at(end, 0.04)}L${at(end, 0)}" class="m-wood-l"/>`;
}

function cushionSymbol(w: number, d: number): string {
  const x = -w / 2, y = -d / 2, b = READING_BENCH.back, r = (x0: number, y0: number, a: number, c: number, cls: string, turn = 0) =>
    `<rect x="${n4(x0)}" y="${n4(y0)}" width="${n4(a)}" height="${n4(c)}" rx="0.04" class="${cls}"${turn ? ` transform="rotate(${turn} ${n4(x0 + a / 2)} ${n4(y0 + c / 2)})"` : ''}/>`;
  const row = (len: number) => { const n = Math.max(1, Math.round(len / 0.6)); return Array.from({ length: n }, (_, i) => [(len / n) * i, len / n]); };
  return `<path d="M${readingOutline(w, d).map((p) => `${n4(p.x)} ${n4(p.y)}`).join('L')}Z" class="m-linen"/>`
    + row(w).map(([at, len]) => r(x + at, y, len, b, 'm-pillow')).join('') + row(d - b).map(([at, len]) => r(x, y + b + at, b, len, 'm-pillow')).join('')
    + r(x + b + 0.1, y + b, w * 0.4, 0.14, 'm-pillow', -8) + r(x + b, -y - d * 0.5, 0.14, d * 0.42, 'm-wood', -8);
}
