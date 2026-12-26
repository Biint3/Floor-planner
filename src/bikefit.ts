// Bike fit check: can each bike get out of the home, does it fit where it is stored,
// and do neighbouring bikes clash?
//
// The floor is rasterised into 5 cm cells: walls (with door openings cut out) and
// furniture that stands on the floor are obstacles. For each bike a breadth-first
// search looks for a way to the outside (past the outer walls) or to the stairs,
// keeping its handlebars (half their width) clear of every obstacle.

import { isBike, specFor } from './bikes';
import { wellsOf } from './stairwells';
import { isStairs } from './structure';
import { ceilingAt, slopeZones } from './slopes';
import { DEF } from './furniture';
import { pointInPoly, type Floor, type Furniture, type Pt } from './model';

export interface BikeIssue { level: 'error' | 'warn'; text: string }
export interface BikeFit { id: string; ok: boolean; issues: BikeIssue[]; path?: Pt[] }

const CELL = 0.05;

export function footprintPoly(f: Pick<Furniture, 'x' | 'y' | 'w' | 'd' | 'rot'>): Pt[] {
  const a = (f.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
    const x = (sx * f.w) / 2, y = (sy * f.d) / 2;
    return { x: f.x + x * c - y * s, y: f.y + x * s + y * c };
  });
}

/** Does this item take up floor space someone has to walk around? */
function blocksFloor(f: Furniture): boolean {
  const def = DEF[f.kind];
  if (f.kind.startsWith('rug') || f.kind === 'floor-area' || def?.ceiling || (def?.onTop && (f.z ?? def.z ?? 0) > 0.05)) return false;
  if (isBike(f.kind)) return f.mount !== 'ceiling' && !(f.mount === 'wall-horizontal' && (f.z ?? 1.15) >= 0.9);
  if (def?.wall && (f.z ?? def.z ?? 0) >= 0.9) return false;
  return true;
}

function overlap(a: Pt[], b: Pt[]): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const nx = q.y - p.y, ny = p.x - q.x;
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const v of a) { const t = v.x * nx + v.y * ny; amin = Math.min(amin, t); amax = Math.max(amax, t); }
      for (const v of b) { const t = v.x * nx + v.y * ny; bmin = Math.min(bmin, t); bmax = Math.max(bmax, t); }
      const len = Math.hypot(nx, ny) || 1;
      if (amax - bmin < 0.02 * len || bmax - amin < 0.02 * len) return false;
    }
  }
  return true;
}

class Grid {
  x0: number; y0: number; nx: number; ny: number;
  constructor(minX: number, minY: number, maxX: number, maxY: number) {
    this.x0 = minX; this.y0 = minY;
    this.nx = Math.ceil((maxX - minX) / CELL); this.ny = Math.ceil((maxY - minY) / CELL);
  }
  /** Calls fn for every cell whose centre is inside the polygon. */
  fill(poly: Pt[], fn: (i: number) => void) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of poly) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    const i0 = Math.max(0, Math.floor((minX - this.x0) / CELL)), i1 = Math.min(this.nx - 1, Math.ceil((maxX - this.x0) / CELL));
    const j0 = Math.max(0, Math.floor((minY - this.y0) / CELL)), j1 = Math.min(this.ny - 1, Math.ceil((maxY - this.y0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (pointInPoly({ x: this.x0 + (i + 0.5) * CELL, y: this.y0 + (j + 0.5) * CELL }, poly)) fn(j * this.nx + i);
    }
  }
  centre(k: number): Pt { return { x: this.x0 + ((k % this.nx) + 0.5) * CELL, y: this.y0 + (Math.floor(k / this.nx) + 0.5) * CELL }; }
}

function rectAlong(a: Pt, b: Pt, t0: number, t1: number, half: number): Pt[] {
  const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, nx = -uy, ny = ux;
  const p = (t: number, s: number) => ({ x: a.x + ux * t + nx * s, y: a.y + uy * t + ny * s });
  return [p(t0, -half), p(t1, -half), p(t1, half), p(t0, half)];
}

/** Chamfer distance (metres) from every cell to the nearest blocked cell. */
function distanceField(g: Grid, blocked: Uint8Array): Float32Array {
  const n = g.nx * g.ny, d = new Float32Array(n);
  const D1 = CELL, D2 = CELL * Math.SQRT2;
  for (let k = 0; k < n; k++) d[k] = blocked[k] ? 0 : 1e9;
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const k = j * g.nx + i;
    if (!d[k]) continue;
    let v = d[k];
    if (i > 0) v = Math.min(v, d[k - 1] + D1);
    if (j > 0) {
      v = Math.min(v, d[k - g.nx] + D1);
      if (i > 0) v = Math.min(v, d[k - g.nx - 1] + D2);
      if (i < g.nx - 1) v = Math.min(v, d[k - g.nx + 1] + D2);
    }
    d[k] = v;
  }
  for (let j = g.ny - 1; j >= 0; j--) for (let i = g.nx - 1; i >= 0; i--) {
    const k = j * g.nx + i;
    if (!d[k]) continue;
    let v = d[k];
    if (i < g.nx - 1) v = Math.min(v, d[k + 1] + D1);
    if (j < g.ny - 1) {
      v = Math.min(v, d[k + g.nx] + D1);
      if (i < g.nx - 1) v = Math.min(v, d[k + g.nx + 1] + D2);
      if (i > 0) v = Math.min(v, d[k + g.nx - 1] + D2);
    }
    d[k] = v;
  }
  return d;
}

const label = (f: Furniture) => f.name || DEF[f.kind]?.label || f.kind;

let cacheKey = '';
let cache: Map<string, BikeFit> = new Map();

export function checkBikes(floor: Floor, viaStairs = false): Map<string, BikeFit> {
  const bikes = floor.furniture.filter((f) => isBike(f.kind));
  if (!bikes.length) return new Map();
  const key = JSON.stringify([viaStairs && wellsOf(floor).map((w) => w.poly), floor.height, floor.walls, floor.openings, floor.furniture, localStorage.getItem('fp.myBikes')]);
  if (key === cacheKey) return cache;
  cacheKey = key;
  cache = run(floor, bikes, viaStairs);
  return cache;
}

function run(floor: Floor, bikes: Furniture[], viaStairs: boolean): Map<string, BikeFit> {
  const out = new Map<string, BikeFit>();
  for (const b of bikes) out.set(b.id, { id: b.id, ok: true, issues: [] });
  const add = (b: Furniture, level: BikeIssue['level'], text: string) => {
    const r = out.get(b.id)!;
    r.issues.push({ level, text });
    if (level === 'error') r.ok = false;
  };
  const zones = slopeZones(floor);

  // ---- heights (under a sloped ceiling, the lowest ceiling over the bike's footprint)
  for (const b of bikes) {
    let H = floor.height;
    if (zones.length) {
      const fp = { w: b.w, d: b.d };
      const c = Math.cos((b.rot * Math.PI) / 180), sn = Math.sin((b.rot * Math.PI) / 180);
      for (const u of [-0.48, 0, 0.48]) for (const v of [-0.48, 0, 0.48]) {
        const lx = u * fp.w, ly = v * fp.d;
        H = Math.min(H, ceilingAt(floor, { x: b.x + lx * c - ly * sn, y: b.y + lx * sn + ly * c }, zones));
      }
    }
    const s = specFor(b.kind, b.bikeId);
    const z = b.z ?? (b.mount === 'wall-vertical' ? 0.12 : b.mount === 'wall-horizontal' ? 1.15 : 0);
    if (b.mount === 'wall-vertical') {
      const top = z + s.len;
      if (top > H - 0.03) add(b, 'error', `Hung vertically it reaches ${top.toFixed(2)} m, but the ceiling is ${H.toFixed(2)} m. Lower it, or hang it flat on brackets.`);
    } else if (b.mount === 'wall-horizontal') {
      if (z + s.h > H - 0.03) add(b, 'error', `On brackets at ${z.toFixed(2)} m it reaches above the ${H.toFixed(2)} m ceiling.`);
    } else if (b.mount === 'ceiling') {
      const bottom = H - 0.22 - s.h;
      if (bottom < 1.6) add(b, 'error', `Hoisted, it hangs down to ${bottom.toFixed(2)} m. The ceiling (${H.toFixed(2)} m) is too low for a hoist.`);
      else if (bottom < 1.95) add(b, 'warn', `Hoisted, it hangs down to ${bottom.toFixed(2)} m, below head height. Fine above a car or storage, not over a walkway.`);
    }
  }

  // ---- neighbouring vertical bikes: handlebars clash unless spaced or staggered
  const vert = bikes.filter((b) => b.mount === 'wall-vertical');
  for (let i = 0; i < vert.length; i++) for (let j = i + 1; j < vert.length; j++) {
    const a = vert[i], c = vert[j];
    const da = ((a.rot - c.rot) % 360 + 360) % 360;
    if (da > 5 && da < 355) continue;
    const t = (a.rot * Math.PI) / 180;
    const ux = Math.cos(t), uy = Math.sin(t), nx = -Math.sin(t), ny = Math.cos(t);
    const along = Math.abs((c.x - a.x) * ux + (c.y - a.y) * uy);
    const across = Math.abs((c.x - a.x) * nx + (c.y - a.y) * ny);
    if (across > 0.15) continue;
    const need = (specFor(a.kind, a.bikeId).bar + specFor(c.kind, c.bikeId).bar) / 2 + 0.02;
    const za = a.z ?? 0.12, zc = c.z ?? 0.12;
    if (along < need && Math.abs(za - zc) < 0.25) {
      const msg = `Handlebars clash with ${label(c)}: ${Math.round(along * 100)} cm apart, needs ${Math.round(need * 100)} cm, or stagger the heights by 25 cm or more.`;
      add(a, 'error', msg);
      add(c, 'error', `Handlebars clash with ${label(a)}: ${Math.round(along * 100)} cm apart, needs ${Math.round(need * 100)} cm, or stagger the heights by 25 cm or more.`);
    } else if (along < 0.3) {
      add(a, 'warn', `Only ${Math.round(along * 100)} cm from ${label(c)}; hard to lift off the hook.`);
    }
  }

  // ---- overlaps with furniture on the floor
  const floorItems = floor.furniture.filter(blocksFloor);
  for (const b of bikes) {
    if (!blocksFloor(b)) continue;
    const pb = footprintPoly(b);
    const hits = floorItems.filter((o) => o !== b && !(o.mount === 'wall-vertical' && b.mount === 'wall-vertical') && overlap(pb, footprintPoly(o)));
    if (hits.length) add(b, 'error', `Overlaps ${hits.slice(0, 2).map(label).join(' and ')}.`);
  }

  // ---- way out
  if (floor.walls.length < 3) return out;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const w of floor.walls) for (const p of [w.a, w.b]) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const g = new Grid(minX - 0.8, minY - 0.8, maxX + 0.8, maxY + 0.8);
  const n = g.nx * g.ny;
  const walls = new Uint8Array(n);
  for (const w of floor.walls) {
    const L = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
    g.fill(rectAlong(w.a, w.b, -w.thickness / 2, L + w.thickness / 2, w.thickness / 2), (k) => { walls[k] = 1; });
  }
  for (const o of floor.openings) {
    if (o.kind === 'window') continue;
    const w = floor.walls.find((x) => x.id === o.wallId);
    if (!w) continue;
    const L = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
    const c = o.t * L, half = (o.width - (o.kind === 'gap' ? 0 : 0.08)) / 2; // ~4 cm frame each side
    g.fill(rectAlong(w.a, w.b, c - half, c + half, w.thickness / 2 + 0.03), (k) => { walls[k] = 0; });
  }
  const cells = new Map<string, number[]>();
  for (const f of floorItems) { const ks: number[] = []; g.fill(footprintPoly(f), (k) => ks.push(k)); cells.set(f.id, ks); }
  const goal = new Uint8Array(n);
  for (let i = 0; i < g.nx; i++) { goal[i] = 1; goal[(g.ny - 1) * g.nx + i] = 1; }
  for (let j = 0; j < g.ny; j++) { goal[j * g.nx] = 1; goal[j * g.nx + g.nx - 1] = 1; }
  if (viaStairs) for (const f of [...floor.furniture, ...wellsOf(floor).map((w) => w.stairs)]) if (isStairs(f.kind)) g.fill(footprintPoly(f), (k) => { goal[k] = 1; });

  const search = (b: Furniture, r: number) => {
    const blocked = walls.slice();
    for (const f of floorItems) if (f !== b && !isStairs(f.kind)) for (const k of cells.get(f.id)!) blocked[k] = 1;
    const dist = distanceField(g, blocked);
    // a zone around the bike where it may be closer than r to things (taking it off the hook, turning it)
    const zone = new Uint8Array(n);
    const fp = { ...b, w: b.w + 0.5, d: b.d + 0.5 };
    g.fill(footprintPoly(fp), (k) => { zone[k] = 1; });
    const start: number[] = [];
    g.fill(footprintPoly(b), (k) => { if (!blocked[k]) start.push(k); });
    const prev = new Int32Array(n).fill(-1);
    const q = new Int32Array(n);
    let qh = 0, qt = 0;
    for (const k of start) { prev[k] = k; q[qt++] = k; }
    const free = (k: number) => !blocked[k] && (dist[k] >= r || zone[k]);
    while (qh < qt) {
      const k = q[qh++];
      if (goal[k]) {
        const path: Pt[] = [];
        for (let c = k, s = 0; ; c = prev[c], s++) { if (s % 4 === 0) path.push(g.centre(c)); if (prev[c] === c) { path.push(g.centre(c)); break; } }
        return path.reverse();
      }
      const i = k % g.nx, j = (k - i) / g.nx;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= g.nx || jj >= g.ny) continue;
        const kk = jj * g.nx + ii;
        if (prev[kk] >= 0 || !free(kk)) continue;
        prev[kk] = k;
        q[qt++] = kk;
      }
    }
    return null;
  };

  for (const b of bikes) {
    const s = specFor(b.kind, b.bikeId);
    const wide = s.style === 'cargo-trike' || s.style === 'trailer';
    const r = wide ? s.bar / 2 + 0.02 : Math.min(s.bar / 2, 0.3) + 0.03;
    const path = search(b, r);
    if (path) { out.get(b.id)!.path = path; continue; }
    if (search(b, 0.06)) add(b, 'error', `No way out with ${Math.round(r * 200)} cm clear width: a door or a gap between furniture is too narrow.`);
    else add(b, 'error', 'No way out from here: walled in or blocked by furniture.');
  }
  return out;
}
