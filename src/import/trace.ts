// Offline wall detection for scanned/brochure floor plans.
// Works on axis-aligned plans with dark walls (the norm for Danish "plantegninger").

export interface PxWall { x1: number; y1: number; x2: number; y2: number; t: number }
export interface PxOpening { x: number; y: number; width: number; kind: 'door' | 'window' | 'gap'; wall: number }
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
  const gray = new Uint8Array(w * h);
  const hist = new Uint32Array(256);
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4], gg = data[i * 4 + 1], b = data[i * 4 + 2];
    // Saturated colours (coloured room fills, logos) shouldn't read as walls
    const sat = Math.max(r, gg, b) - Math.min(r, gg, b);
    let v = 0.299 * r + 0.587 * gg + 0.114 * b;
    if (sat > 60) v = Math.max(v, 200);
    gray[i] = v;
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

interface Strip { c: number; a: number; b: number; t: number }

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

function mergeCollinear(list: Strip[], maxGap: number, gaps: { s: Strip; from: number; to: number }[]): Strip[] {
  list.sort((p, q) => p.c - q.c || p.a - q.a);
  const out: Strip[] = [];
  const used = new Array(list.length).fill(false);
  for (let i = 0; i < list.length; i++) {
    if (used[i]) continue;
    let cur = { ...list[i] };
    used[i] = true;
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
        if (gap > Math.max(cur.t, o.t)) gaps.push({ s: cur, from: Math.min(cur.b, o.b), to: Math.max(cur.a, o.a) });
        const L1 = cur.b - cur.a, L2 = o.b - o.a;
        cur = { c: (cur.c * L1 + o.c * L2) / (L1 + L2), a: Math.min(cur.a, o.a), b: Math.max(cur.b, o.b), t: Math.max(cur.t, o.t) };
        used[j] = true;
        merged = true;
      }
    }
    out.push(cur);
  }
  return out;
}

export function trace(p: Prepared, opts: TraceOptions): TraceResult {
  const { width: w, height: h } = p;
  const { mask, peak, thickPeak } = wallMask(p, opts);
  const T = Math.max(3, peak);
  const minLen = Math.max(T * 2.5, 12);
  const maxT = Math.max(8, T * 3.2, thickPeak * 1.8);
  const hs = strips(mask, w, h, true, minLen, maxT);
  const vs = strips(mask, w, h, false, minLen, maxT);
  // Openings live in gaps between collinear pieces of the same wall
  const maxGap = Math.max(w, h) * 0.2;
  const hGaps: { s: Strip; from: number; to: number }[] = [];
  const vGaps: { s: Strip; from: number; to: number }[] = [];
  const keep = (s: Strip) => s.b - s.a >= minLen && s.b - s.a > s.t * 1.5;
  const H = mergeCollinear(hs.filter(keep), maxGap, hGaps);
  const V = mergeCollinear(vs.filter(keep), maxGap, vGaps);

  const walls: PxWall[] = [];
  for (const s of H) walls.push({ x1: s.a, y1: s.c, x2: s.b, y2: s.c, t: s.t });
  for (const s of V) walls.push({ x1: s.c, y1: s.a, x2: s.c, y2: s.b, t: s.t });

  // Keep only the main connected cluster of walls (drops headings, logos, dimension text)
  {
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
    walls.forEach((wl, i) => total.set(find(i), (total.get(find(i)) ?? 0) + Math.hypot(wl.x2 - wl.x1, wl.y2 - wl.y1)));
    const best = Math.max(...total.values());
    const keepIdx = walls.map((_, i) => (total.get(find(i)) ?? 0) >= best * 0.2);
    const remap = new Map<number, number>();
    const kept: PxWall[] = [];
    walls.forEach((wl, i) => { if (keepIdx[i]) { remap.set(i, kept.length); kept.push(wl); } });
    walls.length = 0;
    walls.push(...kept);
  }

  // Snap endpoints to the centre line of perpendicular walls (corners & T-junctions)
  for (const wl of walls) {
    const horiz = wl.y1 === wl.y2;
    for (const end of [1, 2] as const) {
      const ex = end === 1 ? wl.x1 : wl.x2, ey = end === 1 ? wl.y1 : wl.y2;
      let best: number | null = null, bd = Infinity;
      for (const o of walls) {
        if (o === wl) continue;
        const oh = o.y1 === o.y2;
        if (oh === horiz) continue;
        if (horiz) {
          // o is vertical at x = o.x1, spans y1..y2
          const d = Math.abs(o.x1 - ex);
          const lim = o.t / 2 + wl.t * 1.2 + 3;
          if (d < lim && ey >= Math.min(o.y1, o.y2) - wl.t && ey <= Math.max(o.y1, o.y2) + wl.t && d < bd) { bd = d; best = o.x1; }
        } else {
          const d = Math.abs(o.y1 - ey);
          const lim = o.t / 2 + wl.t * 1.2 + 3;
          if (d < lim && ex >= Math.min(o.x1, o.x2) - wl.t && ex <= Math.max(o.x1, o.x2) + wl.t && d < bd) { bd = d; best = o.y1; }
        }
      }
      if (best !== null) {
        if (horiz) { if (end === 1) wl.x1 = best; else wl.x2 = best; }
        else { if (end === 1) wl.y1 = best; else wl.y2 = best; }
      }
    }
  }

  // Classify openings: windows have thin parallel lines inside the wall band, doors are mostly empty.
  const lineThr = Math.min(235, opts.threshold + 60);
  const dark = (x: number, y: number) => p.gray[Math.round(y) * w + Math.round(x)] < lineThr;
  const openings: PxOpening[] = [];
  const addGaps = (gaps: { s: Strip; from: number; to: number }[], horiz: boolean) => {
    for (const g of gaps) {
      const len = g.to - g.from;
      if (len < T * 1.5) continue;
      let hits = 0, total = 0;
      for (let u = g.from + 2; u < g.to - 2; u += 1) for (let k = -g.s.t / 2; k <= g.s.t / 2; k += 1) {
        const x = horiz ? u : g.s.c + k, y = horiz ? g.s.c + k : u;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        total++; if (dark(x, y)) hits++;
      }
      const density = total ? hits / total : 0;
      const kind: PxOpening['kind'] = density > 0.08 ? 'window' : len > T * 10.5 ? 'gap' : 'door';
      const c = (g.from + g.to) / 2;
      const wallIdx = walls.findIndex((wl) => (horiz ? wl.y1 === wl.y2 && Math.abs(wl.y1 - g.s.c) < g.s.t && c > Math.min(wl.x1, wl.x2) && c < Math.max(wl.x1, wl.x2)
        : wl.x1 === wl.x2 && Math.abs(wl.x1 - g.s.c) < g.s.t && c > Math.min(wl.y1, wl.y2) && c < Math.max(wl.y1, wl.y2)));
      if (wallIdx < 0) continue;
      const wl = walls[wallIdx];
      openings.push({ x: horiz ? c : wl.x1, y: horiz ? wl.y1 : c, width: len, kind, wall: wallIdx });
    }
  };
  addGaps(hGaps, true);
  addGaps(vGaps, false);

  // Back to source-image pixels
  const k = p.k;
  for (const wl of walls) { wl.x1 *= k; wl.y1 *= k; wl.x2 *= k; wl.y2 *= k; wl.t *= k; }
  for (const o of openings) { o.x *= k; o.y *= k; o.width *= k; }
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
