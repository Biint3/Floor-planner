import { flattenFills } from './fills';
// Offline wall detection for scanned/brochure floor plans.
// Works on axis-aligned plans with dark walls (the norm for Danish "plantegninger").

export interface PxWall { x1: number; y1: number; x2: number; y2: number; t: number }
export interface PxOpening {
  x: number; y: number; width: number; kind: 'door' | 'double' | 'window' | 'gap'; wall: number;
  /** Hinge jamb and a point on the side the leaf swings into (doors only). */
  hx?: number; hy?: number; sx?: number; sy?: number;
}
export interface TraceResult { walls: PxWall[]; openings: PxOpening[]; width: number; height: number; strokePeak: number }
export interface TraceOptions { threshold: number; minThickness: number }

export interface Prepared {
  width: number;
  height: number;
  /** Scale from the analysis image back to the source image. */
  k: number;
  gray: Uint8Array;
  otsu: number;
}

export async function prepare(src: string, maxEdge = 1800): Promise<Prepared> {
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src;
  });
  const k0 = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * k0), h = Math.round(img.naturalHeight * k0);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.drawImage(img, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h).data;
  // Coloured room fills are paper: walls are drawn in black or grey
  flattenFills(data, w, h, false);
  const gray = new Uint8Array(w * h);
  const hist = new Uint32Array(256);
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4], gg = data[i * 4 + 1], b = data[i * 4 + 2];
    gray[i] = 0.299 * r + 0.587 * gg + 0.114 * b;
    hist[gray[i]]++;
  }
  return { width: w, height: h, k: 1 / k0, gray, otsu: otsu(hist, w * h) };
}

function otsu(hist: Uint32Array, total: number): number {
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, max = 0, th = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue;
    const wF = total - wB; if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > max) { max = between; th = t; }
  }
  return Math.max(70, Math.min(180, th));
}

/** Per dark pixel: the shorter of its horizontal and vertical run lengths ("stroke width"). */
function strokeWidths(dark: Uint8Array, w: number, h: number) {
  const hrun = new Uint16Array(w * h), vrun = new Uint16Array(w * h);
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w) {
      if (!dark[y * w + x]) { x++; continue; }
      const s = x; while (x < w && dark[y * w + x]) x++;
      for (let i = s; i < x; i++) hrun[y * w + i] = x - s;
    }
  }
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h) {
      if (!dark[y * w + x]) { y++; continue; }
      const s = y; while (y < h && dark[y * w + x]) y++;
      for (let i = s; i < y; i++) vrun[i * w + x] = y - s;
    }
  }
  return { hrun, vrun };
}

/** Wall mask + an automatically estimated wall thickness. */
export function wallMask(p: Prepared, opts: TraceOptions): { mask: Uint8Array; peak: number; thickPeak: number } {
  const { width: w, height: h, gray } = p;
  const dark = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) dark[i] = gray[i] < opts.threshold ? 1 : 0;
  const { hrun, vrun } = strokeWidths(dark, w, h);
  // Histogram of stroke widths for pixels that belong to long runs (lines, not blobs/text)
  const hist = new Float64Array(80);
  for (let i = 0; i < w * h; i++) {
    if (!dark[i]) continue;
    const sw = Math.min(hrun[i], vrun[i]), lw = Math.max(hrun[i], vrun[i]);
    if (sw >= 3 && sw < 80 && lw >= sw * 4) hist[sw] += 1;
  }
  // Smooth, then find the thinnest significant peak: interior walls are thinner than
  // exterior ones, and both must survive the filter.
  const sm = new Float64Array(80);
  for (let s = 3; s < 79; s++) sm[s] = hist[s - 1] * 0.5 + hist[s] + hist[s + 1] * 0.5;
  let maxV = 0, maxS = 3;
  for (let s = 3; s < 79; s++) if (sm[s] > maxV) { maxV = sm[s]; maxS = s; }
  let peak = maxS;
  for (let s = 3; s < maxS; s++) {
    if (sm[s] >= maxV * 0.12 && sm[s] >= sm[s - 1] && sm[s] >= sm[s + 1]) { peak = s; break; }
  }
  const thickPeak = maxS;
  const minT = opts.minThickness > 0 ? opts.minThickness : Math.max(2, Math.round(peak * 0.6));
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!dark[i]) continue;
    const sw = Math.min(hrun[i], vrun[i]), lw = Math.max(hrun[i], vrun[i]);
    if (sw >= minT && lw >= minT * 3) mask[i] = 1;
  }
  return { mask, peak, thickPeak };
}

interface Strip { c: number; a: number; b: number; t: number; real?: boolean }

/** Group runs of the mask along one axis into strips (wall candidates). */
function strips(mask: Uint8Array, w: number, h: number, horizontal: boolean, minLen: number, maxT: number): Strip[] {
  const lines = horizontal ? h : w;
  const len = horizontal ? w : h;
  const at = (line: number, i: number) => (horizontal ? mask[line * w + i] : mask[i * w + line]);
  interface Open { a: number; b: number; start: number; last: number; sa: number; sb: number; n: number }
  let open: Open[] = [];
  const done: Strip[] = [];
  const close = (o: Open) => {
    const t = o.last - o.start + 1;
    if (t >= 2 && t <= maxT) done.push({ c: (o.start + o.last) / 2, a: o.sa / o.n, b: o.sb / o.n, t });
  };
  for (let line = 0; line < lines; line++) {
    const runs: [number, number][] = [];
    let i = 0;
    while (i < len) {
      if (!at(line, i)) { i++; continue; }
      const s = i; while (i < len && at(line, i)) i++;
      if (i - s >= minLen) runs.push([s, i - 1]);
    }
    const next: Open[] = [];
    const used = new Set<number>();
    for (const o of open) {
      const idx = runs.findIndex(([a, b], k) => !used.has(k) && Math.min(b, o.b) - Math.max(a, o.a) > 0.75 * Math.max(b - a, o.b - o.a));
      if (idx >= 0) {
        used.add(idx);
        const [a, b] = runs[idx];
        next.push({ a, b, start: o.start, last: line, sa: o.sa + a, sb: o.sb + b, n: o.n + 1 });
      } else close(o);
    }
    runs.forEach(([a, b], k) => { if (!used.has(k)) next.push({ a, b, start: line, last: line, sa: a, sb: b, n: 1 }); });
    open = next;
  }
  open.forEach(close);
  return done;
}

interface Gap { horiz: boolean; c: number; t: number; from: number; to: number; bridged?: boolean; window?: boolean; facade?: boolean; diag?: boolean }

function mergeCollinear(list: Strip[], maxGap: number, horiz: boolean, gaps: Gap[]): Strip[] {
  list.sort((p, q) => p.c - q.c || p.a - q.a);
  const out: Strip[] = [];
  const used = new Array(list.length).fill(false);
  for (let i = 0; i < list.length; i++) {
    if (used[i]) continue;
    let cur = { ...list[i] };
    used[i] = true;
    const pending: Gap[] = [];
    let merged = true;
    while (merged) {
      merged = false;
      for (let j = 0; j < list.length; j++) {
        if (used[j]) continue;
        const o = list[j];
        const tol = Math.max(cur.t, o.t) * 0.6;
        if (Math.abs(o.c - cur.c) > tol) continue;
        if (Math.max(cur.t, o.t) / Math.min(cur.t, o.t) > 1.8) continue;
        const gap = Math.max(o.a - cur.b, cur.a - o.b);
        if (gap > maxGap) continue;
        // Two short stubs only join when the run between them carries real wall evidence later
        if (gap > Math.max(cur.t, o.t)) pending.push({ horiz, c: 0, t: 0, from: Math.min(cur.b, o.b), to: Math.max(cur.a, o.a) });
        const L1 = Math.max(1, cur.b - cur.a), L2 = Math.max(1, o.b - o.a);
        const t = cur.real && !o.real ? cur.t : o.real && !cur.real ? o.t : Math.max(cur.t, o.t);
        cur = { c: (cur.c * L1 + o.c * L2) / (L1 + L2), a: Math.min(cur.a, o.a), b: Math.max(cur.b, o.b), t, real: cur.real || o.real };
        used[j] = true;
        merged = true;
      }
    }
    for (const g of pending) gaps.push({ ...g, c: cur.c, t: cur.t });
    out.push(cur);
  }
  return out;
}

const isH = (w: PxWall) => w.y1 === w.y2;
const wlen = (w: PxWall) => Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
/** Distance from a point to a wall's centre segment. */
function distToWall(x: number, y: number, o: PxWall) {
  const dx = o.x2 - o.x1, dy = o.y2 - o.y1;
  const L2 = dx * dx + dy * dy || 1;
  const u = Math.max(0, Math.min(1, ((x - o.x1) * dx + (y - o.y1) * dy) / L2));
  return Math.hypot(x - (o.x1 + u * dx), y - (o.y1 + u * dy));
}

/** Snap endpoints to the centre line of perpendicular walls (corners & T-junctions). */
function snapEnds(walls: PxWall[]) {
  for (const wl of walls) {
    const horiz = isH(wl);
    for (const end of [1, 2] as const) {
      const ex = end === 1 ? wl.x1 : wl.x2, ey = end === 1 ? wl.y1 : wl.y2;
      let best: number | null = null, bd = Infinity;
      for (const o of walls) {
        if (o === wl || isH(o) === horiz) continue;
        const lim = o.t / 2 + wl.t * 1.2 + 3;
        if (horiz) {
          const d = Math.abs(o.x1 - ex);
          if (d < lim && ey >= Math.min(o.y1, o.y2) - wl.t && ey <= Math.max(o.y1, o.y2) + wl.t && d < bd) { bd = d; best = o.x1; }
        } else {
          const d = Math.abs(o.y1 - ey);
          if (d < lim && ex >= Math.min(o.x1, o.x2) - wl.t && ex <= Math.max(o.x1, o.x2) + wl.t && d < bd) { bd = d; best = o.y1; }
        }
      }
      if (best !== null) {
        if (horiz) { if (end === 1) wl.x1 = best; else wl.x2 = best; }
        else { if (end === 1) wl.y1 = best; else wl.y2 = best; }
      }
    }
  }
}

export function trace(p: Prepared, opts: TraceOptions): TraceResult {
  const { width: w, height: h } = p;
  const { mask, peak, thickPeak } = wallMask(p, opts);
  const T = Math.max(3, peak);
  const minLen = Math.max(T * 2.5, 12);
  const stubMin = Math.max(T * 1.2, 7);
  const maxT = Math.max(8, T * 4, thickPeak * 2.4);
  const hs = strips(mask, w, h, true, stubMin, maxT);
  const vs = strips(mask, w, h, false, stubMin, maxT);
  // Real wall pieces, plus short thick stubs (window/door jambs, piers) that only survive
  // if they line up with other pieces of the same wall.
  const classify = (s: Strip): Strip | null => {
    const L = s.b - s.a;
    if (L >= minLen && L > s.t * 1.5) return { ...s, real: true };
    if (L >= stubMin && s.t >= T * 0.8) return { ...s, real: false };
    return null;
  };
  const maxGap = Math.max(w, h) * 0.2;
  const gaps: Gap[] = [];
  const H = mergeCollinear(hs.map(classify).filter((s): s is Strip => !!s), maxGap, true, gaps);
  const V = mergeCollinear(vs.map(classify).filter((s): s is Strip => !!s), maxGap, false, gaps);
  const alive = (s: Strip) => s.b - s.a >= minLen && (s.real || s.b - s.a >= minLen * 2);

  let walls: PxWall[] = [];
  for (const s of H) if (alive(s)) walls.push({ x1: s.a, y1: s.c, x2: s.b, y2: s.c, t: s.t });
  for (const s of V) if (alive(s)) walls.push({ x1: s.c, y1: s.a, x2: s.c, y2: s.b, t: s.t });

  // Lines hugging the image border are frames, scrollbars or crop edges
  {
    const m = T * 1.5 + 3;
    walls = walls.filter((wl) => isH(wl)
      ? !((wl.y1 < m || wl.y1 > h - m))
      : !((wl.x1 < m || wl.x1 > w - m)));
  }

  // Keep only the main connected cluster of walls (drops headings, logos, dimension text),
  // plus small pieces lying inside its footprint.
  if (walls.length) {
    const n = walls.length;
    const parent = walls.map((_, i) => i);
    const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const touch = (p1: PxWall, p2: PxWall) => {
      const tol = Math.max(p1.t, p2.t) / 2 + 4;
      const ax0 = Math.min(p1.x1, p1.x2) - tol, ax1 = Math.max(p1.x1, p1.x2) + tol;
      const ay0 = Math.min(p1.y1, p1.y2) - tol, ay1 = Math.max(p1.y1, p1.y2) + tol;
      const bx0 = Math.min(p2.x1, p2.x2), bx1 = Math.max(p2.x1, p2.x2);
      const by0 = Math.min(p2.y1, p2.y2), by1 = Math.max(p2.y1, p2.y2);
      return ax0 <= bx1 && ax1 >= bx0 && ay0 <= by1 && ay1 >= by0;
    };
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (touch(walls[i], walls[j])) parent[find(i)] = find(j);
    const total = new Map<number, number>();
    walls.forEach((wl, i) => total.set(find(i), (total.get(find(i)) ?? 0) + wlen(wl)));
    let bestRoot = -1, best = 0;
    total.forEach((v, r) => { if (v > best) { best = v; bestRoot = r; } });
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    walls.forEach((wl, i) => {
      if (find(i) !== bestRoot) return;
      bx0 = Math.min(bx0, wl.x1, wl.x2); bx1 = Math.max(bx1, wl.x1, wl.x2);
      by0 = Math.min(by0, wl.y1, wl.y2); by1 = Math.max(by1, wl.y1, wl.y2);
    });
    const mg = T * 3;
    const inside = (wl: PxWall) => Math.min(wl.x1, wl.x2) >= bx0 - mg && Math.max(wl.x1, wl.x2) <= bx1 + mg && Math.min(wl.y1, wl.y2) >= by0 - mg && Math.max(wl.y1, wl.y2) <= by1 + mg;
    walls = walls.filter((wl, i) => (total.get(find(i)) ?? 0) >= best * 0.2 || (inside(wl) && wl.t >= T * 0.8));
  }

  // Merge duplicate parallel walls (double outlines, steps drawn as two lines)
  for (let changed = true; changed;) {
    changed = false;
    outer: for (let i = 0; i < walls.length; i++) for (let j = i + 1; j < walls.length; j++) {
      const A = walls[i], B = walls[j];
      if (isH(A) !== isH(B)) continue;
      const hz = isH(A);
      const ca = hz ? A.y1 : A.x1, cb = hz ? B.y1 : B.x1;
      if (Math.abs(ca - cb) > Math.max(A.t, B.t) * 0.9 + 2) continue;
      const a0 = hz ? Math.min(A.x1, A.x2) : Math.min(A.y1, A.y2), a1 = hz ? Math.max(A.x1, A.x2) : Math.max(A.y1, A.y2);
      const b0 = hz ? Math.min(B.x1, B.x2) : Math.min(B.y1, B.y2), b1 = hz ? Math.max(B.x1, B.x2) : Math.max(B.y1, B.y2);
      const ov = Math.min(a1, b1) - Math.max(a0, b0);
      if (ov < Math.min(T * 2, 0.6 * Math.min(a1 - a0, b1 - b0))) continue;
      const La = a1 - a0, Lb = b1 - b0;
      const c = La >= Lb ? ca : cb, s0 = Math.min(a0, b0), s1 = Math.max(a1, b1);
      const t = La >= Lb ? A.t : B.t;
      walls[i] = hz ? { x1: s0, y1: c, x2: s1, y2: c, t } : { x1: c, y1: s0, x2: c, y2: s1, t };
      walls.splice(j, 1);
      changed = true;
      break outer;
    }
  }

  snapEnds(walls);

  const lineThr = Math.min(235, opts.threshold + 60);
  const darkAt = (x: number, y: number) => {
    const xi = Math.round(x), yi = Math.round(y);
    return xi >= 0 && yi >= 0 && xi < w && yi < h && p.gray[yi * w + xi] < lineThr;
  };
  // Point on a gap's axis: u along the wall, v across it
  const pt = (g: Gap, u: number, v: number) => (g.horiz ? [u, g.c + v] : [g.c + v, u]);

  const thinDark = (x: number, y: number) => darkAt(x, y) && !mask[Math.round(y) * w + Math.round(x)];
  /**
   * Door swing test: an arc of radius r centred on a jamb, running from the far jamb (0°)
   * to the open leaf (20–90°), plus the leaf itself drawn as a straight line at that angle.
   * Returns a confidence in 0..1.
   */
  // Most plans swing the leaf from the wall face; some (thick walls) from the wall's centre line
  const doorScore = (g: Gap, hingeU: number, dirU: number, side: number, r: number) =>
    Math.max(doorScoreAt(g, hingeU, dirU, side, r, g.t / 2), g.t > T * 1.2 ? doorScoreAt(g, hingeU, dirU, side, r, 0) : 0);
  const doorScoreAt = (g: Gap, hingeU: number, dirU: number, side: number, r: number, off: number) => {
    const P = (rho: number, deg: number) => {
      const th = (deg * Math.PI) / 180;
      return pt(g, hingeU + dirU * rho * Math.cos(th), side * (off + rho * Math.sin(th)));
    };
    const tol = Math.max(2.5, r * 0.07);
    const hit: boolean[] = [];
    for (let deg = 8; deg <= 88; deg += 4) {
      let ok = false;
      for (let rr = r - tol; rr <= r + tol && !ok; rr += 1) { const [x, y] = P(rr, deg); ok = thinDark(x, y); }
      hit.push(ok);
    }
    // Longest run from the closed end, allowing single misses
    let last = -1, miss = 0, cnt = 0;
    for (let k = 0; k < hit.length; k++) {
      if (hit[k]) { last = k; cnt++; miss = 0; } else if (++miss > 1) break;
    }
    if (last < 0) return 0;
    const endDeg = 8 + last * 4;
    const cover = cnt / (last + 1);
    if (endDeg < 20 || cover < 0.75) return 0;
    let leaf = 0;
    for (let d = endDeg - 8; d <= Math.min(92, endDeg + 8); d += 4) {
      let hits = 0, n = 0;
      for (let rho = r * 0.2; rho <= r * 0.9; rho += 1.5) {
        n++;
        const [x, y] = P(rho, d);
        if (thinDark(x, y) || thinDark(x + 1, y) || thinDark(x - 1, y) || thinDark(x, y + 1) || thinDark(x, y - 1)) hits++;
      }
      leaf = Math.max(leaf, hits / n);
    }
    if (leaf >= (endDeg < 44 ? 0.75 : 0.6)) return 0.6 + 0.4 * cover * Math.min(1, endDeg / 60);
    return endDeg >= 80 && cover >= 0.9 ? 0.65 : 0;
  };

  /** Glazing: a thin line running along most of the gap inside the wall band. */
  const lineCoverage = (g: Gap) => {
    let best = 0;
    const span = g.to - g.from - 4;
    if (span <= 0) return 0;
    for (let k = -g.t / 2 - 1; k <= g.t / 2 + 1; k += 1) {
      let hits = 0;
      for (let u = g.from + 2; u < g.to - 2; u += 1) {
        const [x0, y0] = pt(g, u, k - 0.5), [x1, y1] = pt(g, u, k + 0.5);
        if (darkAt(x0, y0) || darkAt(x1, y1)) hits++;
      }
      best = Math.max(best, hits / span);
    }
    return best;
  };

  /** Glazing set in a niche: thin lines parallel to the gap a little outside the wall line
   *  (windows in a stepped-out bay). Only thin lines count, not the body of another wall. */
  const nicheCoverage = (g: Gap) => {
    const span = g.to - g.from - 4;
    if (span <= 0) return 0;
    const cov = (k: number) => {
      let hits = 0;
      for (let u = g.from + 2; u < g.to - 2; u += 1) { const [x, y] = pt(g, u, k); if (darkAt(x, y)) hits++; }
      return hits / span;
    };
    let best = 0;
    for (const sgn of [1, -1]) for (let d = g.t / 2 + 1; d <= g.t / 2 + T * 4; d += 1) {
      const c = cov(sgn * d);
      if (c > best && (cov(sgn * (d + 3)) < 0.5 || cov(sgn * (d - 3)) < 0.5)) best = c;
    }
    return best;
  };

  type Found = { kind: PxOpening['kind']; hinge?: number; side?: number };
  // Walls on both sides close by: an inner wall. Flats have no windows there, so a thin line
  // across such a gap is a door leaf drawn shut (its swing too faint to read).
  const enclosed = (g: Gap) => {
    const u = (g.from + g.to) / 2;
    return [1, -1].every((s) => {
      for (let v = g.t; v <= T * 45; v += 2) {
        const [x, y] = pt(g, u, s * v);
        if (walls.some((o) => isH(o) === g.horiz && distToWall(x, y, o) < o.t / 2)) return true;
      }
      return false;
    });
  };
  const classifyGap = (g: Gap): Found | null => {
    const len = g.to - g.from;
    if (len < T * 1.5) return null;
    // Doors: one arc from a jamb (single) or two half arcs (double)
    let bestArc: Found | null = null, bestScore = 0.59;
    for (const side of [1, -1]) {
      if (len > T * 32) break;
      if (len > T * 9) {
        let da = 0, db = 0;
        for (let f = 0.4; f <= 0.53; f += 0.025) { da = Math.max(da, doorScore(g, g.from, 1, side, len * f)); db = Math.max(db, doorScore(g, g.to, -1, side, len * f)); }
        if (Math.min(da, db) > bestScore) { bestScore = Math.min(da, db); bestArc = { kind: 'double', side }; }
      }
      if (len <= T * 17) for (const [hu, dir] of [[g.from, 1], [g.to, -1]] as const) {
        for (let f = 0.8; f <= 1.06; f += 0.03) {
          const sc = doorScore(g, hu, dir, side, len * f);
          if (sc > bestScore) { bestScore = sc; bestArc = { kind: 'door', hinge: hu, side }; }
        }
      }
    }
    // Glazing drawn right across the gap is a window, even when lettering just beside it (a "2,89m"
    // printed against the wall) looks like two half arcs; real double doors leave the gap open.
    if (bestArc?.kind === 'double' && bestScore < 0.85 && lineCoverage(g) > 0.95) return { kind: 'window' };
    // a window in a niche: the gap itself is open, its glazing sits just outside the wall line
    if ((!bestArc || (bestArc.kind === 'double' && bestScore < 0.85)) && lineCoverage(g) < 0.5 && nicheCoverage(g) > 0.75) return { kind: 'window' };
    if (bestArc) return bestArc;
    if (lineCoverage(g) > 0.75) return enclosed(g) ? { kind: 'door' } : { kind: 'window' };
    if (g.bridged) return len < T * 3 ? { kind: 'gap' } : null;
    // Danish plans always draw door leaves; an opening without one is a passage
    return { kind: 'gap' };
  };

  // A merged run whose gap reaches from one crossing wall to the next is no opening: the wall
  // simply isn't there (an entry open to its corridor). Split it again.
  const openRuns: Gap[] = [];
  {
    // the crossing wall runs on past the line both ways (its pieces taken together: a door in it
    // right beside the line doesn't count as an end)
    const crossesAt = (g: Gap, u: number) => {
      let lo = Infinity, hi = -Infinity;
      for (const o of walls) {
        if (isH(o) === g.horiz) continue;
        const oc = g.horiz ? o.x1 : o.y1;
        if (Math.abs(oc - u) > o.t / 2 + 3) continue;
        lo = Math.min(lo, g.horiz ? Math.min(o.y1, o.y2) : Math.min(o.x1, o.x2));
        hi = Math.max(hi, g.horiz ? Math.max(o.y1, o.y2) : Math.max(o.x1, o.x2));
      }
      return lo < g.c - g.t / 2 - T * 2 && hi > g.c + g.t / 2 + T * 2;
    };
    for (let i = gaps.length - 1; i >= 0; i--) {
      const g = gaps[i];
      if (g.bridged || !crossesAt(g, g.from) || !crossesAt(g, g.to)) continue;
      const wi = walls.findIndex((wl) => isH(wl) === g.horiz && Math.abs((g.horiz ? wl.y1 : wl.x1) - g.c) < g.t
        && (g.horiz ? Math.min(wl.x1, wl.x2) : Math.min(wl.y1, wl.y2)) < g.from && (g.horiz ? Math.max(wl.x1, wl.x2) : Math.max(wl.y1, wl.y2)) > g.to);
      if (wi < 0) continue;
      const wl = walls[wi];
      const lo = g.horiz ? Math.min(wl.x1, wl.x2) : Math.min(wl.y1, wl.y2), hi = g.horiz ? Math.max(wl.x1, wl.x2) : Math.max(wl.y1, wl.y2);
      const piece = (a: number, b: number): PxWall => (g.horiz ? { x1: a, y1: wl.y1, x2: b, y2: wl.y1, t: wl.t } : { x1: wl.x1, y1: a, x2: wl.x1, y2: b, t: wl.t });
      walls.splice(wi, 1, piece(lo, g.from), piece(g.to, hi));
      openRuns.push(...gaps.splice(i, 1));
    }
  }

  // Bridge dangling wall ends across glazing or door openings to the wall they point at.
  // Facades drawn as thin window lines otherwise leave rooms open.
  {
    const maxBridge = Math.max(w, h) * 0.3;
    const env = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const o of walls) {
      env.x0 = Math.min(env.x0, o.x1, o.x2); env.x1 = Math.max(env.x1, o.x1, o.x2);
      env.y0 = Math.min(env.y0, o.y1, o.y2); env.y1 = Math.max(env.y1, o.y1, o.y2);
    }
    const onEnvelope = (c: number, hz: boolean) => (hz ? Math.min(Math.abs(c - env.y0), Math.abs(c - env.y1)) : Math.min(Math.abs(c - env.x0), Math.abs(c - env.x1))) < T * 2;
    const connected = (wl: PxWall, x: number, y: number) =>
      walls.some((o) => o !== wl && distToWall(x, y, o) < o.t / 2 + wl.t / 2 + 3);
    for (const wl of walls) {
      const hz = isH(wl);
      for (const end of [1, 2] as const) {
        const ex = end === 1 ? wl.x1 : wl.x2, ey = end === 1 ? wl.y1 : wl.y2;
        // An end that meets another wall may still continue as glazing (a window right next to
        // an inner wall); for those only a window counts as evidence.
        const atCorner = connected(wl, ex, ey);
        const ox = end === 1 ? wl.x2 : wl.x1, oy = end === 1 ? wl.y2 : wl.y1;
        const dir = hz ? Math.sign(ex - ox) : Math.sign(ey - oy);
        if (!dir) continue;
        const eu = hz ? ex : ey, ec = hz ? ey : ex;
        if (openRuns.some((r) => r.horiz === hz && Math.abs(r.c - ec) < r.t && (Math.abs(r.from - eu) < 2 || Math.abs(r.to - eu) < 2))) continue;
        let bestD = Infinity, stopU = 0, target: PxWall | null = null;
        for (const o of walls) {
          if (o === wl) continue;
          if (isH(o) !== hz) {
            const oc = hz ? o.x1 : o.y1;
            const s0 = hz ? Math.min(o.y1, o.y2) : Math.min(o.x1, o.x2), s1 = hz ? Math.max(o.y1, o.y2) : Math.max(o.x1, o.x2);
            const d = (oc - eu) * dir;
            if (d > 0 && ec >= s0 - o.t && ec <= s1 + o.t && d < bestD) { bestD = d; stopU = oc - (dir * o.t) / 2; target = o; }
          } else {
            const oc = hz ? o.y1 : o.x1;
            if (Math.abs(oc - ec) > Math.max(o.t, wl.t) * 0.7) continue;
            const near = dir > 0 ? (hz ? Math.min(o.x1, o.x2) : Math.min(o.y1, o.y2)) : (hz ? Math.max(o.x1, o.x2) : Math.max(o.y1, o.y2));
            const d = (near - eu) * dir;
            if (d > 0 && d < bestD) { bestD = d; stopU = near; target = o; }
          }
        }
        if (!target || bestD > maxBridge) continue;
        const g: Gap = { horiz: hz, c: ec, t: wl.t, from: Math.min(eu, stopU), to: Math.max(eu, stopU), bridged: true };
        let f = classifyGap(g);
        // A break in the outer wall line between two pieces of the same facade is a row of
        // openings (window, French doors, window): close it and sort the pieces out below
        if (!f && !atCorner && isH(target) === hz && onEnvelope(ec, hz)) { f = { kind: 'window' }; g.facade = true; }
        // A door leaf with its swing arc is evidence too (a front door beside a corner).
        if (atCorner && !(f?.kind === 'door' && f.side !== undefined)) { f = lineCoverage(g) > 0.75 ? { kind: 'window' } : null; g.window = true; }
        if (!f) continue;
        // A thin line running close beside a parallel wall is the front of kitchen units or a
        // wardrobe, not glazing: windows sit in facades, not 60 cm in front of another wall
        if (f.kind === 'window' && walls.some((o) => {
          if (o === wl || isH(o) !== hz) return false;
          const oc = hz ? o.y1 : o.x1, d = Math.abs(oc - ec);
          const s0 = hz ? Math.min(o.x1, o.x2) : Math.min(o.y1, o.y2), s1 = hz ? Math.max(o.x1, o.x2) : Math.max(o.y1, o.y2);
          return d > (o.t + wl.t) / 2 && d < T * 9 && Math.min(s1, g.to) - Math.max(s0, g.from) > (g.to - g.from) * 0.6;
        })) continue;
        const newU = isH(target) !== hz ? (hz ? target.x1 : target.y1) : stopU;
        if (hz) { if (end === 1) wl.x1 = newU; else wl.x2 = newU; } else { if (end === 1) wl.y1 = newU; else wl.y2 = newU; }
        if (f.kind !== 'gap') gaps.push(g);
      }
    }
    // Close small L-corner gaps: a dangling end next to another wall's end, offset sideways
    const extra: PxWall[] = [];
    for (const wl of walls) {
      const hz = isH(wl);
      for (const end of [1, 2] as const) {
        const ex = end === 1 ? wl.x1 : wl.x2, ey = end === 1 ? wl.y1 : wl.y2;
        if (connected(wl, ex, ey) || extra.some((o) => distToWall(ex, ey, o) < o.t)) continue;
        let best: [number, number] | null = null, bd = Infinity;
        for (const o of walls) {
          if (o === wl) continue;
          for (const [qx, qy] of [[o.x1, o.y1], [o.x2, o.y2]]) {
            const along = hz ? Math.abs(qx - ex) : Math.abs(qy - ey);
            const side = hz ? Math.abs(qy - ey) : Math.abs(qx - ex);
            if (along <= T * 0.8 && side > wl.t && side <= T * 14 && side < bd) { bd = side; best = [qx, qy]; }
          }
        }
        // Past a short step, only close across a clear door or window (thin-walled plans)
        if (best && bd > T * 8) {
          const [qx, qy] = best;
          const pg: Gap = hz
            ? { horiz: false, c: qx, t: wl.t, from: Math.min(ey, qy) + wl.t / 2, to: Math.max(ey, qy) - wl.t / 2, bridged: true }
            : { horiz: true, c: qy, t: wl.t, from: Math.min(ex, qx) + wl.t / 2, to: Math.max(ex, qx) - wl.t / 2, bridged: true };
          const pf = classifyGap(pg);
          if (!pf || pf.kind === 'gap') best = null;
        }
        let nw: PxWall | null = null;
        if (best) {
          const [qx, qy] = best;
          if (hz) {
            if (end === 1) wl.x1 = qx; else wl.x2 = qx;
            nw = { x1: qx, y1: Math.min(ey, qy), x2: qx, y2: Math.max(ey, qy), t: wl.t };
          } else {
            if (end === 1) wl.y1 = qy; else wl.y2 = qy;
            nw = { x1: Math.min(ex, qx), y1: qy, x2: Math.max(ex, qx), y2: qy, t: wl.t };
          }
        } else {
          // No end lines up: close straight across to the nearest parallel wall body beside us.
          // Only for real walls; short stubs (shower screens, counters) stay free-standing.
          if (wlen(wl) < T * 8) continue;
          let hit: number | null = null, hd = Infinity;
          for (const o of walls) {
            if (o === wl || isH(o) !== hz) continue;
            const oc = hz ? o.y1 : o.x1;
            const s0 = hz ? Math.min(o.x1, o.x2) : Math.min(o.y1, o.y2), s1 = hz ? Math.max(o.x1, o.x2) : Math.max(o.y1, o.y2);
            const eu = hz ? ex : ey, d = Math.abs(oc - (hz ? ey : ex));
            if (eu > s0 + o.t / 2 && eu < s1 - o.t / 2 && d > wl.t && d <= T * 14 && d < hd) { hd = d; hit = oc; }
          }
          if (hit === null) continue;
          nw = hz ? { x1: ex, y1: Math.min(ey, hit), x2: ex, y2: Math.max(ey, hit), t: wl.t }
            : { x1: Math.min(ex, hit), y1: ey, x2: Math.max(ex, hit), y2: ey, t: wl.t };
          // Only close across when the opening is clearly a door or window
          const nh0 = isH(nw);
          const g0: Gap = { horiz: nh0, c: nh0 ? nw.y1 : nw.x1, t: nw.t, from: (nh0 ? nw.x1 : nw.y1) + nw.t / 2, to: (nh0 ? nw.x2 : nw.y2) - nw.t / 2, bridged: true };
          const f0 = classifyGap(g0);
          if (!f0 || f0.kind === 'gap') continue;
        }
        extra.push(nw);
        // The closing piece may itself be a door or window
        const nh = isH(nw);
        const g: Gap = { horiz: nh, c: nh ? nw.y1 : nw.x1, t: nw.t, from: (nh ? nw.x1 : nw.y1) + nw.t / 2, to: (nh ? nw.x2 : nw.y2) - nw.t / 2, bridged: true };
        const f = classifyGap(g);
        if (f && f.kind !== 'gap') gaps.push(g);
      }
    }
    walls.push(...extra);

    // A short diagonal wall (an entry door set across a corner): two wall ends offset both ways,
    // with the diagonal drawn as thick stubs at both ends. Close it with an L holding a door.
    const ends: [number, number][] = walls.filter((wl) => wlen(wl) > 1).flatMap((wl) => [[wl.x1, wl.y1], [wl.x2, wl.y2]] as [number, number][]);
    const thick = (x0: number, y0: number, x1: number, y1: number, fa = 0.04, fb = 0.22) => {
      let n = 0, hit = 0;
      for (let f = fa; f <= fb + 1e-9; f += 0.02) {
        n++;
        const x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f;
        // dark across the line: a wall stub, not a thin swing line
        const nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1;
        let run = 0, best = 0;
        for (let v = -T * 1.2; v <= T * 1.2; v += 1) {
          if (darkAt(x + (nx / L) * v, y + (ny / L) * v)) best = Math.max(best, ++run); else run = 0;
        }
        if (best >= Math.max(2, T * 0.5)) hit++;
      }
      return hit / n;
    };
    const done = new Set<string>();
    for (let i = 0; i < ends.length; i++) for (let j = 0; j < ends.length; j++) {
      if (i === j) continue;
      const [ax, ay] = ends[i], [bx, by] = ends[j];
      const dx = bx - ax, dy = by - ay;
      if (dx < T * 2 || Math.abs(dy) < T * 2 || dx > T * 16 || Math.abs(dy) > T * 16) continue;
      // set across a corner: roughly 45 degrees
      if (Math.abs(dy) > dx * 1.8 || dx > Math.abs(dy) * 1.8) continue;
      const key = `${Math.round(ax)},${Math.round(ay)}|${Math.round(bx)},${Math.round(by)}`;
      if (done.has(key)) continue;
      if (thick(ax, ay, bx, by) < 0.7 || thick(bx, by, ax, ay) < 0.7) continue;
      // no wall already runs between them
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      if (walls.some((o) => distToWall(mx, my, o) < Math.min(Math.abs(dx), Math.abs(dy)) / 2)) continue;
      done.add(key);
      // L: across at the lower end's height, then up to the other end; the door goes in the longer leg
      const [lx, ly, ux, uy] = ay > by ? [ax, ay, bx, by] : [bx, by, ax, ay];
      const h1: PxWall = { x1: Math.min(lx, ux), y1: ly, x2: Math.max(lx, ux), y2: ly, t: T };
      const v1: PxWall = { x1: ux, y1: uy, x2: ux, y2: ly, t: T };
      walls.push(h1, v1);
      const legH = Math.abs(ux - lx) >= Math.abs(ly - uy);
      const leg = legH ? h1 : v1;
      const g: Gap = legH
        ? { horiz: true, c: leg.y1, t: T, from: leg.x1 + T / 2, to: leg.x2 - T / 2, bridged: true }
        : { horiz: false, c: leg.x1, t: T, from: leg.y1 + T / 2, to: leg.y2 - T / 2, bridged: true };
      // a diagonal drawn solid through its middle is a plain wall; a door leaves it open
      const solid = thick(ax, ay, bx, by, 0.3, 0.7) > 0.8;
      if (!solid && g.to - g.from > T * 3) { g.window = false; gaps.push({ ...g, diag: true }); }
    }
    snapEnds(walls);
  }

  /** A row of openings in a facade: glazed runs are windows, the open runs between them doors. */
  const facadeSplit = (g: Gap): { g: Gap; f: Found }[] => {
    const hit = (u: number) => {
      for (let k = -g.t / 2 - 1; k <= g.t / 2 + 1; k += 1) { const [x, y] = pt(g, u, k); if (darkAt(x, y)) return true; }
      return false;
    };
    const runs: { a: number; b: number; on: boolean }[] = [];
    let holeFrom = -1;
    for (let u = g.from; u <= g.to; u++) {
      const on = u < g.to && hit(u);
      const last = runs[runs.length - 1];
      if (on) {
        if (last?.on && holeFrom >= 0 && u - holeFrom <= 3) { last.b = u; holeFrom = -1; continue; }
        if (last?.on && holeFrom < 0) { last.b = u; continue; }
        if (holeFrom >= 0 && last?.on) runs.push({ a: holeFrom, b: u, on: false });
        runs.push({ a: u, b: u, on: true }); holeFrom = -1;
      } else if (last?.on && holeFrom < 0) holeFrom = u;
    }
    // rebuild a clean alternating list over the whole gap
    const parts: { a: number; b: number; on: boolean }[] = [];
    let cur = g.from;
    for (const r of runs.filter((r) => r.on && r.b - r.a >= T * 3)) {
      if (r.a > cur) parts.push({ a: cur, b: r.a, on: false });
      parts.push({ a: r.a, b: r.b, on: true }); cur = r.b;
    }
    if (cur < g.to) parts.push({ a: cur, b: g.to, on: false });
    const out: { g: Gap; f: Found }[] = [];
    for (const r of parts) {
      if (r.b - r.a < T * 2) continue;
      const sub: Gap = { ...g, from: r.a, to: r.b, facade: false, bridged: true };
      if (r.on) { out.push({ g: sub, f: { kind: 'window' } }); continue; }
      const f = classifyGap(sub);
      if (f && f.kind !== 'gap') out.push({ g: sub, f });
    }
    return out;
  };

  /**
   * A gap can hold a door next to a glazed panel (terrace doors) or a door beside a step in the
   * wall. If the whole gap isn't one door, look for a door swinging from one end and classify
   * the rest on its own.
   */
  const splitGap = (g: Gap, depth = 0): { g: Gap; f: Found }[] => {
    if (g.window) return [{ g, f: { kind: 'window' } }];
    if (g.facade) return facadeSplit(g);
    // the opening of a diagonal door wall, moved onto its L
    if (g.diag) return [{ g, f: { kind: 'door' } }];
    const whole = classifyGap(g);
    if (whole && (whole.kind === 'door' || whole.kind === 'double') && whole.side) return [{ g, f: whole }];
    // glazing right across: one window (a terrace door leaves part of the gap without a line)
    if (whole?.kind === 'window' && (lineCoverage(g) > 0.95 || nicheCoverage(g) > 0.75)) return [{ g, f: whole }];
    const len = g.to - g.from;
    if (depth < 2 && len > T * 5) {
      let best: { r: number; hinge: number; dir: number; side: number } | null = null, bs = 0.62;
      for (const side of [1, -1]) for (const [hu, dir] of [[g.from, 1], [g.to, -1]] as const) {
        for (let r = Math.max(T * 3, len * 0.2); r <= Math.min(len * 0.82, T * 17); r += 1.5) {
          const sc = doorScore(g, hu, dir, side, r);
          if (sc > bs) { bs = sc; best = { r, hinge: hu, dir, side }; }
        }
      }
      if (best) {
        const a = best.dir > 0 ? g.from : g.to - best.r, b = a + best.r;
        const door: Gap = { ...g, from: a, to: b };
        const rest: Gap = best.dir > 0 ? { ...g, from: b, to: g.to, bridged: true } : { ...g, from: g.from, to: a, bridged: true };
        const out: { g: Gap; f: Found }[] = [{ g: door, f: { kind: 'door', hinge: best.hinge, side: best.side } }];
        if (rest.to - rest.from >= T * 1.5) out.push(...splitGap(rest, depth + 1).filter((x) => x.f.kind !== 'gap'));
        return out;
      }
    }
    return whole ? [{ g, f: whole }] : [];
  };

  // Classify openings: doors by their swing arc, windows by thin parallel lines in the wall band.
  const openings: PxOpening[] = [];
  for (const { g, f } of gaps.flatMap((g0) => splitGap(g0))) {
    const c = (g.from + g.to) / 2;
    const wallIdx = walls.findIndex((wl) => (g.horiz
      ? isH(wl) && Math.abs(wl.y1 - g.c) < g.t && c > Math.min(wl.x1, wl.x2) && c < Math.max(wl.x1, wl.x2)
      : !isH(wl) && Math.abs(wl.x1 - g.c) < g.t && c > Math.min(wl.y1, wl.y2) && c < Math.max(wl.y1, wl.y2)));
    if (wallIdx < 0) continue;
    const wl = walls[wallIdx];
    const o: PxOpening = { x: g.horiz ? c : wl.x1, y: g.horiz ? wl.y1 : c, width: g.to - g.from, kind: f.kind, wall: wallIdx };
    if (f.side) {
      const [sx, sy] = pt(g, c, f.side * (g.t + 10));
      o.sx = sx; o.sy = sy;
    }
    if (f.hinge !== undefined) { const [hx, hy] = pt(g, f.hinge, 0); o.hx = hx; o.hy = hy; }
    openings.push(o);
  }

  // Back to source-image pixels
  const k = p.k;
  for (const wl of walls) { wl.x1 *= k; wl.y1 *= k; wl.x2 *= k; wl.y2 *= k; wl.t *= k; }
  for (const o of openings) {
    o.x *= k; o.y *= k; o.width *= k;
    if (o.sx !== undefined) { o.sx *= k; o.sy! *= k; }
    if (o.hx !== undefined) { o.hx *= k; o.hy! *= k; }
  }
  return { walls, openings, width: w * k, height: h * k, strokePeak: peak * k };
}

/** Render the wall mask as a translucent overlay image for previewing detection settings. */
export function maskPreview(p: Prepared, opts: TraceOptions): string {
  const { mask } = wallMask(p, opts);
  const c = document.createElement('canvas');
  c.width = p.width; c.height = p.height;
  const g = c.getContext('2d')!;
  const img = g.createImageData(p.width, p.height);
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    img.data[i * 4] = 235; img.data[i * 4 + 1] = 70; img.data[i * 4 + 2] = 60; img.data[i * 4 + 3] = 200;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

/**
 * Find the floor plan inside a larger image (phone screenshots, brochure pages with photos):
 * the connected group of dark, line-like strokes with balanced horizontal and vertical
 * lines and a sparse fill. Returns a rectangle in source-image pixels, or null.
 */
export function findPlanRegion(p: Prepared): { x: number; y: number; w: number; h: number } | null {
  const { width: w, height: h, gray } = p;
  const thr = Math.min(p.otsu, 170);
  const dark = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) dark[i] = gray[i] < thr ? 1 : 0;
  const { hrun, vrun } = strokeWidths(dark, w, h);
  const minDim = Math.min(w, h);
  const longRun = Math.max(20, minDim * 0.03);
  // Union-find over dark pixels (4-connectivity is enough for drawn lines)
  const parent = new Int32Array(w * h).fill(-1);
  const find = (i: number) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!dark[i]) continue;
    parent[i] = i;
    if (x > 0 && dark[i - 1]) parent[find(i)] = find(i - 1);
    if (y > 0 && dark[i - w]) { const a = find(i), b = find(i - w); if (a !== b) parent[a] = b; }
  }
  interface C { hl: number; vl: number; n: number; x0: number; y0: number; x1: number; y1: number }
  const comps = new Map<number, C>();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!dark[i]) continue;
    const r = find(i);
    let c = comps.get(r);
    if (!c) { c = { hl: 0, vl: 0, n: 0, x0: x, y0: y, x1: x, y1: y }; comps.set(r, c); }
    c.n++;
    if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
    const sw = Math.min(hrun[i], vrun[i]), lw = Math.max(hrun[i], vrun[i]);
    if (sw <= 30 && lw >= longRun && lw >= sw * 3) { if (hrun[i] >= vrun[i]) c.hl++; else c.vl++; }
  }
  let best: C | null = null, bestScore = 0;
  for (const c of comps.values()) {
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1;
    if (bw < minDim * 0.15 || bh < minDim * 0.1) continue;
    const fill = c.n / (bw * bh);
    const lineFrac = (c.hl + c.vl) / c.n;
    if (fill > 0.45 || lineFrac < 0.5) continue;
    const score = Math.min(c.hl, c.vl) * (1 - fill) ** 2 * lineFrac;
    if (score > bestScore) { bestScore = score; best = c; }
  }
  if (!best) return null;
  // Glazing and door gaps split a plan into several pieces: absorb nearby line-like pieces
  const box = { ...best };
  const gapTol = minDim * 0.06;
  for (let grew = true; grew;) {
    grew = false;
    for (const c of comps.values()) {
      if (c === best || c.hl + c.vl < longRun * 2 || (c.hl + c.vl) / c.n < 0.5) continue;
      if (c.x0 >= box.x0 && c.x1 <= box.x1 && c.y0 >= box.y0 && c.y1 <= box.y1) continue;
      const near = c.x0 <= box.x1 + gapTol && c.x1 >= box.x0 - gapTol && c.y0 <= box.y1 + gapTol && c.y1 >= box.y0 - gapTol;
      // Don't swallow page-wide rules or photo edges
      if (!near) continue;
      const big = c.x1 - c.x0 > (box.x1 - box.x0) * 1.6 + gapTol || c.y1 - c.y0 > (box.y1 - box.y0) * 1.6 + gapTol;
      // a bigger piece still belongs when it is drawn like a plan (walls both ways, open inside)
      // and isn't page-wide
      const planLike = Math.min(c.hl, c.vl) > longRun * 2 && c.n / ((c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1)) < 0.45
        && c.x1 - c.x0 < w * 0.85 && c.y1 - c.y0 < h * 0.85;
      if (big && !planLike) continue;
      box.x0 = Math.min(box.x0, c.x0); box.y0 = Math.min(box.y0, c.y0);
      box.x1 = Math.max(box.x1, c.x1); box.y1 = Math.max(box.y1, c.y1);
      grew = true;
    }
  }
  best = box;
  const m = Math.max(best.x1 - best.x0, best.y1 - best.y0) * 0.1;
  const x0 = Math.max(0, best.x0 - m), y0 = Math.max(0, best.y0 - m);
  const x1 = Math.min(w, best.x1 + m), y1 = Math.min(h, best.y1 + m);
  const k = p.k;
  return { x: x0 * k, y: y0 * k, w: (x1 - x0) * k, h: (y1 - y0) * k };
}

/**
 * Blank out printed text (room names, dimensions) found by OCR, so bold lettering is not
 * traced as wall pieces. Dark runs that cross a word box completely (a wall passing behind
 * the label) are kept. Boxes are in source-image pixels.
 */
/** OCR words safe to blank out: dimensions and real words of normal line height. OCR also
 *  "reads" stair treads, door arcs and corner blocks as junk like "el—"; masking those
 *  would erase walls. */
export function maskableWords<T extends { text: string; conf: number; x0: number; y0: number; x1: number; y1: number }>(words: T[]): T[] {
  const looksLikeText = (t: string) => /\d+[,.]\d+/.test(t) || /^[\p{L}.:/-]*\p{L}{3,}[\p{L}.:/-]*$/u.test(t);
  const cand = words.filter((w) => w.conf >= 40 && looksLikeText(w.text.trim()));
  const lineH = (w: T) => Math.min(w.x1 - w.x0, w.y1 - w.y0);
  const hs = cand.map(lineH).sort((a, b) => a - b);
  const med = hs[hs.length >> 1] ?? 0;
  return cand.filter((w) => {
    const s = lineH(w), l = Math.max(w.x1 - w.x0, w.y1 - w.y0), n = w.text.trim().length;
    return s <= med * 1.8 && l <= s * n * 1.3;
  });
}

export function maskText(p: Prepared, boxes: { x0: number; y0: number; x1: number; y1: number }[], threshold: number): Prepared {
  const gray = p.gray.slice();
  const { width: W, height: H } = p;
  const dark = (x: number, y: number) => p.gray[y * W + x] < threshold;
  for (const b of boxes) {
    const x0 = Math.max(0, Math.floor(b.x0 / p.k) - 2), x1 = Math.min(W - 1, Math.ceil(b.x1 / p.k) + 2);
    const y0 = Math.max(0, Math.floor(b.y0 / p.k) - 2), y1 = Math.min(H - 1, Math.ceil(b.y1 / p.k) + 2);
    const bw = x1 - x0, bh = y1 - y0;
    if (bw < 3 || bh < 3) continue;
    const reach = 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!dark(x, y)) continue;
      // horizontal run through (x, y): does it leave the box on both sides?
      let l = x, r = x;
      while (l > 0 && dark(l - 1, y) && x - l < bw + reach * 2) l--;
      while (r < W - 1 && dark(r + 1, y) && r - x < bw + reach * 2) r++;
      if (l < x0 - reach && r > x1 + reach) continue;
      let t = y, d = y;
      while (t > 0 && dark(x, t - 1) && y - t < bh + reach * 2) t--;
      while (d < H - 1 && dark(x, d + 1) && d - y < bh + reach * 2) d++;
      if (t < y0 - reach && d > y1 + reach) continue;
      gray[y * W + x] = 255;
    }
  }
  return { ...p, gray };
}
