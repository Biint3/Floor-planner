import {
  polyArea, projectOnSegment, uid, wallsBBox,
  type Floor, type Pt, type Room, type Wall,
} from './model';

const RES = 0.05;

export interface Grid {
  w: number; h: number; ox: number; oy: number; res: number;
  solid: Uint8Array;
}

export function rasterizeWalls(f: Floor, res = RES): Grid | null {
  const bb = wallsBBox(f);
  if (!bb) return null;
  const pad = 0.5;
  const ox = bb.minX - pad, oy = bb.minY - pad;
  const w = Math.ceil((bb.maxX - bb.minX + 2 * pad) / res);
  const h = Math.ceil((bb.maxY - bb.minY + 2 * pad) / res);
  if (w * h > 6e6) return null;
  return { w, h, ox, oy, res, solid: solidCells({ w, h, ox, oy, res }, f.walls) };
}

/** The cells of a grid that walls stand on. */
export function solidCells({ w, h, ox, oy, res }: Omit<Grid, 'solid'>, walls: Wall[]): Uint8Array {
  const solid = new Uint8Array(w * h);
  for (const wall of walls) {
    const r = wall.thickness / 2 + res * 0.55;
    const x0 = Math.max(0, Math.floor((Math.min(wall.a.x, wall.b.x) - r - ox) / res));
    const x1 = Math.min(w - 1, Math.ceil((Math.max(wall.a.x, wall.b.x) + r - ox) / res));
    const y0 = Math.max(0, Math.floor((Math.min(wall.a.y, wall.b.y) - r - oy) / res));
    const y1 = Math.min(h - 1, Math.ceil((Math.max(wall.a.y, wall.b.y) + r - oy) / res));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const p = { x: ox + (i + 0.5) * res, y: oy + (j + 0.5) * res };
      if (projectOnSegment(p, wall.a, wall.b).d <= r) solid[j * w + i] = 1;
    }
  }
  return solid;
}

/** Label empty regions that are enclosed by walls. Returns a label per cell (0 = wall/outside). */
export function labelRegions(g: Grid): { labels: Int32Array; count: number } {
  const { w, h, solid } = g;
  const labels = new Int32Array(w * h);
  const stack: number[] = [];
  const flood = (start: number, label: number) => {
    stack.push(start); labels[start] = label;
    while (stack.length) {
      const k = stack.pop()!;
      const i = k % w, j = (k / w) | 0;
      const nb = [i > 0 ? k - 1 : -1, i < w - 1 ? k + 1 : -1, j > 0 ? k - w : -1, j < h - 1 ? k + w : -1];
      for (const n of nb) if (n >= 0 && !solid[n] && labels[n] === 0) { labels[n] = label; stack.push(n); }
    }
  };
  // outside = -1
  for (let i = 0; i < w; i++) {
    if (!solid[i] && !labels[i]) flood(i, -1);
    const k = (h - 1) * w + i;
    if (!solid[k] && !labels[k]) flood(k, -1);
  }
  for (let j = 0; j < h; j++) {
    const k0 = j * w, k1 = j * w + w - 1;
    if (!solid[k0] && !labels[k0]) flood(k0, -1);
    if (!solid[k1] && !labels[k1]) flood(k1, -1);
  }
  let count = 0;
  for (let k = 0; k < w * h; k++) if (!solid[k] && labels[k] === 0) flood(k, ++count);
  return { labels, count };
}

/** Trace the outer boundary of a set of grid cells as a polygon in grid-vertex coords. */
export function traceOuter(mask: (i: number, j: number) => boolean, w: number, h: number): Pt[] | null {
  return traceLoops(mask, w, h)[0] ?? null;
}

/** All boundaries of a set of grid cells, the largest first. */
export function traceLoops(mask: (i: number, j: number) => boolean, w: number, h: number): Pt[][] {
  const edges = new Map<number, number[]>();
  const key = (x: number, y: number) => y * (w + 1) + x;
  const add = (x1: number, y1: number, x2: number, y2: number) => {
    const k = key(x1, y1);
    const list = edges.get(k);
    const v = key(x2, y2);
    if (list) list.push(v); else edges.set(k, [v]);
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!mask(i, j)) continue;
    if (j === 0 || !mask(i, j - 1)) add(i, j, i + 1, j);
    if (i === w - 1 || !mask(i + 1, j)) add(i + 1, j, i + 1, j + 1);
    if (j === h - 1 || !mask(i, j + 1)) add(i + 1, j + 1, i, j + 1);
    if (i === 0 || !mask(i - 1, j)) add(i, j + 1, i, j);
  }
  const loops: Pt[][] = [];
  while (edges.size) {
    const [startK] = edges.keys();
    const loop: Pt[] = [];
    let k = startK;
    let guard = 0;
    while (guard++ < 1e6) {
      const list = edges.get(k);
      if (!list || !list.length) break;
      const next = list.pop()!;
      if (!list.length) edges.delete(k);
      loop.push({ x: k % (w + 1), y: Math.floor(k / (w + 1)) });
      k = next;
      if (k === startK) break;
    }
    if (loop.length >= 4) loops.push(loop);
  }
  return loops.sort((a, b) => polyArea(b) - polyArea(a));
}

export function removeCollinear(poly: Pt[], eps = 1e-6): Pt[] {
  const out: Pt[] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[(i - 1 + n) % n], c = poly[i], q = poly[(i + 1) % n];
    const cross = (c.x - p.x) * (q.y - c.y) - (c.y - p.y) * (q.x - c.x);
    if (Math.abs(cross) > eps) out.push(c);
  }
  return out;
}

/** Douglas–Peucker on a closed polygon. */
export function simplifyPoly(poly: Pt[], tol: number): Pt[] {
  if (poly.length < 5) return poly;
  const dp = (pts: Pt[]): Pt[] => {
    if (pts.length < 3) return pts;
    const a = pts[0], b = pts[pts.length - 1];
    let maxD = 0, idx = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = projectOnSegment(pts[i], a, b).d;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD <= tol) return [a, b];
    const left = dp(pts.slice(0, idx + 1));
    const right = dp(pts.slice(idx));
    return left.slice(0, -1).concat(right);
  };
  // split at the two farthest points for stability
  let far = 0, fd = 0;
  for (let i = 1; i < poly.length; i++) {
    const d = Math.hypot(poly[i].x - poly[0].x, poly[i].y - poly[0].y);
    if (d > fd) { fd = d; far = i; }
  }
  const first = dp(poly.slice(0, far + 1));
  const second = dp(poly.slice(far).concat([poly[0]]));
  return first.slice(0, -1).concat(second.slice(0, -1));
}

function regionPolygon(g: Grid, labels: Int32Array, label: number): Pt[] | null {
  const loop = traceOuter((i, j) => labels[j * g.w + i] === label, g.w, g.h);
  return loop && loopPolygon(g, loop);
}

/** A traced boundary as a simple outline in metres. */
export function loopPolygon(g: Omit<Grid, 'solid'>, loop: Pt[]): Pt[] {
  let poly = removeCollinear(loop);
  poly = simplifyPoly(poly, 1.6);
  poly = removeCollinear(poly, 1e-3);
  return poly.map((p) => ({ x: +(g.ox + p.x * g.res).toFixed(3), y: +(g.oy + p.y * g.res).toFixed(3) }));
}

/** Detect enclosed rooms from the walls of a floor. Door openings are treated as closed. */
export function detectRooms(f: Floor, minArea = 1.0): Pt[][] {
  const g = rasterizeWalls(f);
  if (!g) return [];
  const { labels, count } = labelRegions(g);
  const sizes = new Int32Array(count + 1);
  for (let k = 0; k < labels.length; k++) if (labels[k] > 0) sizes[labels[k]]++;
  const out: Pt[][] = [];
  for (let l = 1; l <= count; l++) {
    if (sizes[l] * g.res * g.res < minArea) continue;
    const poly = regionPolygon(g, labels, l);
    if (poly && poly.length >= 3 && polyArea(poly) >= minArea) out.push(poly);
  }
  return out;
}

/** Find the enclosed region containing point p. */
export function roomAtPoint(f: Floor, p: Pt): Pt[] | null {
  const g = rasterizeWalls(f);
  if (!g) return null;
  const { labels } = labelRegions(g);
  const i = Math.floor((p.x - g.ox) / g.res), j = Math.floor((p.y - g.oy) / g.res);
  if (i < 0 || j < 0 || i >= g.w || j >= g.h) return null;
  const l = labels[j * g.w + i];
  if (l <= 0) return null;
  return regionPolygon(g, labels, l);
}

export function makeRoom(poly: Pt[], name: string, type: Room['type']): Room {
  return { id: uid('r'), name, type, poly };
}

/** Outline of the building (outer faces of walls), used for roofs and slabs. What only a railing closes in is
 *  outside, unless `balconies` asks for it. */
export function footprintPolygon(f: Floor, balconies = false): Pt[] | null {
  const g = rasterizeWalls(balconies ? f : { ...f, walls: f.walls.filter((w) => !w.rail) }, 0.05);
  if (!g) return null;
  const { labels } = labelRegions(g);
  const loop = traceOuter((i, j) => labels[j * g.w + i] !== -1, g.w, g.h);
  if (!loop) return null;
  let poly = removeCollinear(loop);
  poly = simplifyPoly(poly, 1.2);
  poly = removeCollinear(poly, 1e-3);
  return poly.map((p) => ({ x: g.ox + p.x * g.res, y: g.oy + p.y * g.res }));
}
