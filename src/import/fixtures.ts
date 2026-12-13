// Fixtures drawn on a brochure plan: kitchen units, an island, toilet, shower, bathtub, basin and
// built-in wardrobes. They are part of the home, so they are imported as fixed pieces that the
// interior designer keeps and furnishes around.

import { isOpenPlanKitchen } from '../danish';
import { bboxOf, pointInPoly, uid, type Furniture, type Room } from '../model';
import type { Prepared, TraceResult } from './trace';

type Edge = 'n' | 'e' | 's' | 'w';
const ROT: Record<Edge, number> = { n: 0, e: 90, s: 180, w: -90 };

interface Box { minX: number; minY: number; maxX: number; maxY: number }

/**
 * Find the fixtures drawn inside the rooms. Works on the analysis image with the text already
 * blanked out: thin-line drawings that are not walls, doors or windows are grouped into shapes,
 * and a shape becomes a fixture when its size and place fit one (a 60 cm deep run along a kitchen
 * wall, a free-standing block in the kitchen, a toilet against a bathroom wall…).
 */
export function detectFixtures(p: Prepared, tr: TraceResult, rooms: Room[], mpp: number, threshold: number,
  words: { x0: number; y0: number; x1: number; y1: number }[] = []): Furniture[] {
  const { width: W, height: H, k } = p;
  if (!rooms.length || !(mpp > 0)) return [];
  const s = k * mpp; // metres per analysis pixel
  const px = (m: number) => m / s;
  const pad = Math.max(2, Math.round(px(0.03)));

  // 1. Pixels that belong to walls, windows and door swings
  const block = new Uint8Array(W * H);
  const fill = (x0: number, y0: number, x1: number, y1: number) => {
    const a = Math.max(0, Math.floor(Math.min(x0, x1))), b = Math.min(W - 1, Math.ceil(Math.max(x0, x1)));
    const c = Math.max(0, Math.floor(Math.min(y0, y1))), d = Math.min(H - 1, Math.ceil(Math.max(y0, y1)));
    for (let y = c; y <= d; y++) block.fill(1, y * W + a, y * W + b + 1);
  };
  const horizOf = (w: { x1: number; y1: number; x2: number; y2: number }) => Math.abs(w.y1 - w.y2) < Math.abs(w.x1 - w.x2);
  for (const w of tr.walls) {
    const ht = w.t / k / 2 + pad;
    if (horizOf(w)) fill(w.x1 / k - ht, w.y1 / k - ht, w.x2 / k + ht, w.y2 / k + ht);
    else fill(w.x1 / k - ht, w.y1 / k - ht, w.x2 / k + ht, w.y2 / k + ht);
  }
  // Printed labels and dimensions (source px): their faint letter edges would glue shapes together
  for (const wd of words) fill(wd.x0 / k - 1, wd.y0 / k - 1, wd.x1 / k + 1, wd.y1 / k + 1);
  for (const o of tr.openings) {
    if (o.kind === 'window' || o.kind === 'gap') continue;
    const w = tr.walls[o.wall];
    if (!w) continue;
    const cx = o.x / k, cy = o.y / k, ow = o.width / k, r = (o.kind === 'double' ? ow / 2 : ow) + pad;
    if (horizOf(w)) fill(cx - ow / 2 - pad, cy - r, cx + ow / 2 + pad, cy + r);
    else fill(cx - r, cy - ow / 2 - pad, cx + r, cy + ow / 2 + pad);
  }

  // 2. Which room each pixel is in
  const roomAt = new Int16Array(W * H).fill(-1);
  rooms.forEach((r, i) => {
    const b = bboxOf(r.poly);
    const x0 = Math.max(0, Math.floor(px(b.minX))), x1 = Math.min(W - 1, Math.ceil(px(b.maxX)));
    const y0 = Math.max(0, Math.floor(px(b.minY))), y1 = Math.min(H - 1, Math.ceil(px(b.maxY)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (roomAt[y * W + x] < 0 && pointInPoly({ x: x * s, y: y * s }, r.poly)) roomAt[y * W + x] = i;
    }
  });

  // 3. Ink: thin dark lines inside a room that are not part of the building. Solid dark fills
  //    (shafts, columns, chimneys) are left out with a margin round them.
  // In kitchens, worktops are often shaded grey: only near-black fills count as solid there
  const kitchenRoom = rooms.map((r) => r.type === 'kitchen' || isOpenPlanKitchen(r.name));
  const blackBelow = Math.min(threshold, 90);
  const sum = new Int32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) {
      const i = y * W + x, r = roomAt[i];
      row += p.gray[i] < (r >= 0 && kitchenRoom[r] ? blackBelow : threshold) ? 1 : 0;
      sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + row;
    }
  }
  const darkIn = (x0: number, y0: number, x1: number, y1: number) => {
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W - 1, x1); y1 = Math.min(H - 1, y1);
    return sum[(y1 + 1) * (W + 1) + x1 + 1] - sum[y0 * (W + 1) + x1 + 1] - sum[(y1 + 1) * (W + 1) + x0] + sum[y0 * (W + 1) + x0];
  };
  const rr = Math.max(2, Math.round(px(0.035)));
  const solid = new Uint8Array(W * H);
  for (let y = rr; y < H - rr; y++) for (let x = rr; x < W - rr; x++) {
    if (darkIn(x - rr, y - rr, x + rr, y + rr) === (2 * rr + 1) ** 2) solid[y * W + x] = 1;
  }
  const sSum = new Int32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) { row += solid[y * W + x]; sSum[(y + 1) * (W + 1) + x + 1] = sSum[y * (W + 1) + x + 1] + row; }
  }
  const nearSolid = (x: number, y: number) => {
    const r2 = rr * 2 + 1;
    const x0 = Math.max(0, x - r2), y0 = Math.max(0, y - r2), x1 = Math.min(W - 1, x + r2), y1 = Math.min(H - 1, y + r2);
    return sSum[(y1 + 1) * (W + 1) + x1 + 1] - sSum[y0 * (W + 1) + x1 + 1] - sSum[(y1 + 1) * (W + 1) + x0] + sSum[y0 * (W + 1) + x0] > 0;
  };
  // Fixtures are often drawn in grey: a line is anything clearly darker than the room's own paper
  // (white, beige, or a tinted bathroom fill), measured per room
  const hist = rooms.map(() => new Uint32Array(256));
  for (let i = 0; i < W * H; i++) if (roomAt[i] >= 0) hist[roomAt[i]][p.gray[i]]++;
  const lineBelow = hist.map((h) => {
    let n = 0, total = 0;
    for (const c of h) total += c;
    for (let g = 0; g < 256; g++) { n += h[g]; if (n >= total / 2) return Math.max(threshold, g - 28); }
    return threshold;
  });
  const ink = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const r = roomAt[i];
    if (r >= 0 && p.gray[i] < lineBelow[r] && !block[i] && !nearSolid(i % W, (i / W) | 0)) ink[i] = 1;
  }

  // 4. Connected shapes
  const seen = new Uint8Array(W * H);
  const comps: (Box & { room: number; n: number })[] = [];
  const stack: number[] = [];
  for (let i = 0; i < W * H; i++) {
    if (!ink[i] || seen[i]) continue;
    const c = { minX: W, minY: H, maxX: 0, maxY: 0, room: roomAt[i], n: 0 };
    seen[i] = 1; stack.push(i);
    while (stack.length) {
      const j = stack.pop()!;
      const x = j % W, y = (j - x) / W;
      c.n++;
      if (x < c.minX) c.minX = x; if (x > c.maxX) c.maxX = x;
      if (y < c.minY) c.minY = y; if (y > c.maxY) c.maxY = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const q = yy * W + xx;
        if (ink[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
      }
    }
    if (Math.max(c.maxX - c.minX, c.maxY - c.minY) * s >= 0.04) comps.push(c);
  }

  // 5. Group shapes that touch or nest (a sink drawn inside a counter, units side by side)
  const join = Math.max(1, Math.round(px(0.02)));
  let groups = comps.map((c) => ({ ...c }));
  for (let changed = true; changed;) {
    changed = false;
    outer: for (let a = 0; a < groups.length; a++) for (let b = a + 1; b < groups.length; b++) {
      const A = groups[a], B = groups[b];
      if (A.room !== B.room) continue;
      const r = rooms[A.room];
      const isKitchen = !!r && (r.type === 'kitchen' || isOpenPlanKitchen(r.name));
      const ix = Math.min(A.maxX, B.maxX) - Math.max(A.minX, B.minX), iy = Math.min(A.maxY, B.maxY) - Math.max(A.minY, B.minY);
      const areaOf = (q: Box) => (q.maxX - q.minX + 1) * (q.maxY - q.minY + 1);
      const nested = ix > 0 && iy > 0 && ix * iy >= 0.5 * Math.min(areaOf(A), areaOf(B));
      // A tall unit (fridge, oven column) drawn as its own box a hair apart, in line with a run
      const small = (q: Box) => Math.max(q.maxX - q.minX, q.maxY - q.minY) < px(0.3);
      // the floor between two units in line: shaded like a worktop, so one counter
      const shadedGap = () => {
        const hz = Math.max(A.minX, B.minX) > Math.min(A.maxX, B.maxX);
        const g: Box = hz
          ? { minX: Math.min(A.maxX, B.maxX) + 1, maxX: Math.max(A.minX, B.minX) - 1, minY: Math.max(A.minY, B.minY), maxY: Math.min(A.maxY, B.maxY) }
          : { minY: Math.min(A.maxY, B.maxY) + 1, maxY: Math.max(A.minY, B.minY) - 1, minX: Math.max(A.minX, B.minX), maxX: Math.min(A.maxX, B.maxX) };
        if (g.maxX < g.minX || g.maxY < g.minY) return true;
        let n = 0, d = 0;
        for (let y = g.minY; y <= g.maxY; y++) for (let x = g.minX; x <= g.maxX; x++) { n++; if (p.gray[y * W + x] < 215) d++; }
        return d > n * 0.5;
      };
      const reach = (gap: number, near: number) => gap <= px(0.15) || (gap <= px(0.6) && near > 0 && shadedGap());
      const inLine = isKitchen && !small(A) && !small(B) && (
        (reach(Math.max(A.minX, B.minX) - Math.min(A.maxX, B.maxX), iy) && iy >= 0.6 * Math.min(A.maxY - A.minY, B.maxY - B.minY)
          && (Math.abs(A.minY - B.minY) <= px(0.08) || Math.abs(A.maxY - B.maxY) <= px(0.08)))
        || (reach(Math.max(A.minY, B.minY) - Math.min(A.maxY, B.maxY), ix) && ix >= 0.6 * Math.min(A.maxX - A.minX, B.maxX - B.minX)
          && (Math.abs(A.minX - B.minX) <= px(0.08) || Math.abs(A.maxX - B.maxX) <= px(0.08))));
      if (!inLine) {
        if (A.minX - join > B.maxX || B.minX - join > A.maxX || A.minY - join > B.maxY || B.minY - join > A.maxY) continue;
        // Kitchen units drawn side by side join up; elsewhere only a shape drawn inside another one
        // (the drain in a shower, a tap on a basin) does, so a toilet next to a shower stays apart.
        // Small marks (letters of a printed dimension) join a kitchen unit only when inside it.
        if (!nested && (!isKitchen || small(A) || small(B))) continue;
      }
      A.minX = Math.min(A.minX, B.minX); A.minY = Math.min(A.minY, B.minY);
      A.maxX = Math.max(A.maxX, B.maxX); A.maxY = Math.max(A.maxY, B.maxY); A.n += B.n;
      groups.splice(b, 1); changed = true;
      break outer;
    }
  }

  // How much of a box outline is drawn: fixtures are drawn shapes, stray lettering is not
  const outline = (g: Box, skip: Edge[] = []) => {
    let hit = 0, n = 0;
    const near = (x: number, y: number) => {
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < W && yy < H && ink[yy * W + xx]) return true;
      }
      return false;
    };
    // sides against a wall were trimmed off with the wall, so they don't count
    for (let x = g.minX; x <= g.maxX; x += 2) {
      if (!skip.includes('n')) { n++; if (near(x, g.minY)) hit++; }
      if (!skip.includes('s')) { n++; if (near(x, g.maxY)) hit++; }
    }
    for (let y = g.minY; y <= g.maxY; y += 2) {
      if (!skip.includes('w')) { n++; if (near(g.minX, y)) hit++; }
      if (!skip.includes('e')) { n++; if (near(g.maxX, y)) hit++; }
    }
    return n ? hit / n : 0;
  };
  /** How much of the side facing into the room (away from wall `e`) is one straight drawn line:
   *  high for a basin or counter, low for the rounded bowl of a toilet. */
  const frontCover = (g: Box, e: Edge) => {
    let hit = 0, n = 0;
    const at = (x: number, y: number) => {
      for (let d = -2; d <= 2; d++) {
        const xx = e === 'n' || e === 's' ? x : x + d, yy = e === 'n' || e === 's' ? y + d : y;
        if (xx >= 0 && yy >= 0 && xx < W && yy < H && ink[yy * W + xx]) return true;
      }
      return false;
    };
    if (e === 'n' || e === 's') { const y = e === 'n' ? g.maxY : g.minY; for (let x = g.minX; x <= g.maxX; x++) { n++; if (at(x, y)) hit++; } }
    else { const x = e === 'w' ? g.maxX : g.minX; for (let y = g.minY; y <= g.maxY; y++) { n++; if (at(x, y)) hit++; } }
    return n ? hit / n : 0;
  };
  /** The front edge of units standing against wall `e` of box `m` (metres): the line parallel to
   *  the wall, 0.45–0.85 m out, with the most ink, if it runs at least 0.9 m and 70% of the box. */
  const frontLine = (m: Box, edges: Edge[]): { e: Edge; d: number; a: number; b: number } | null => {
    let best: { e: Edge; d: number; a: number; b: number; cov: number } | null = null;
    for (const e of edges) {
      const hz = e === 'n' || e === 's';
      const lo = Math.round((hz ? m.minX : m.minY) / s), hi = Math.round((hz ? m.maxX : m.maxY) / s);
      const face = e === 'n' ? m.minY : e === 's' ? m.maxY : e === 'w' ? m.minX : m.maxX;
      const sgn = e === 'n' || e === 'w' ? 1 : -1;
      for (let d = 0.45; d <= 0.85; d += s) {
        const c = Math.round((face + sgn * d) / s);
        let n = 0, first = -1, last = -1;
        for (let u = lo; u <= hi; u++) {
          let on = false;
          for (let k2 = -1; k2 <= 1 && !on; k2++) {
            const x = hz ? u : c + k2, y = hz ? c + k2 : u;
            on = x >= 0 && y >= 0 && x < W && y < H && !!ink[y * W + x];
          }
          if (on) { n++; if (first < 0) first = u; last = u; }
        }
        const cov = n / Math.max(1, hi - lo + 1);
        if (cov >= 0.7 && (last - first) * s >= 0.9 && (!best || cov > best.cov)) best = { e, d, a: first * s, b: (last + 1) * s, cov };
      }
    }
    return best;
  };
  const inkIn = (g: Box) => {
    let c = 0, n = 0;
    for (let y = Math.max(0, Math.round(g.minY)); y <= Math.min(H - 1, Math.round(g.maxY)); y++) for (let x = Math.max(0, Math.round(g.minX)); x <= Math.min(W - 1, Math.round(g.maxX)); x++) { n++; c += ink[y * W + x]; }
    return n ? c / n : 0;
  };

  // Wall faces in metres, to tell which sides of a shape stand against a wall
  const faces = tr.walls.map((w) => {
    const ht = (w.t * mpp) / 2;
    return horizOf(w)
      ? { horiz: true, at: ((w.y1 + w.y2) / 2) * mpp, lo: Math.min(w.x1, w.x2) * mpp, hi: Math.max(w.x1, w.x2) * mpp, ht }
      : { horiz: false, at: ((w.x1 + w.x2) / 2) * mpp, lo: Math.min(w.y1, w.y2) * mpp, hi: Math.max(w.y1, w.y2) * mpp, ht };
  });
  const tol = 0.15 + pad * s;
  const against = (b: Box): Edge[] => {
    const out: Edge[] = [];
    const over = (lo: number, hi: number, a: number, c: number) => Math.min(hi, c) - Math.max(lo, a) >= (c - a) * 0.6;
    for (const f of faces) {
      if (f.horiz && over(f.lo, f.hi, b.minX, b.maxX)) {
        if (Math.abs(b.minY - (f.at + f.ht)) < tol && !out.includes('n')) out.push('n');
        if (Math.abs(b.maxY - (f.at - f.ht)) < tol && !out.includes('s')) out.push('s');
      } else if (!f.horiz && over(f.lo, f.hi, b.minY, b.maxY)) {
        if (Math.abs(b.minX - (f.at + f.ht)) < tol && !out.includes('w')) out.push('w');
        if (Math.abs(b.maxX - (f.at - f.ht)) < tol && !out.includes('e')) out.push('e');
      }
    }
    return out;
  };

  const out: Furniture[] = [];
  const add = (kind: string, b: Box, e: Edge | null, depth?: number) => {
    // a piece against a wall: its back on the wall face, `depth` deep
    let x = (b.minX + b.maxX) / 2, y = (b.minY + b.maxY) / 2, w = b.maxX - b.minX, d = b.maxY - b.minY, rot = 0;
    if (e) {
      const horizWall = e === 'n' || e === 's';
      const len = horizWall ? b.maxX - b.minX : b.maxY - b.minY;
      d = depth ?? (horizWall ? b.maxY - b.minY : b.maxX - b.minX);
      w = len; rot = ROT[e];
      if (e === 'n') y = b.minY + d / 2; else if (e === 's') y = b.maxY - d / 2;
      else if (e === 'w') x = b.minX + d / 2; else x = b.maxX - d / 2;
    } else if (d > w) { [w, d] = [d, w]; rot = 90; }
    out.push({ id: uid('f'), kind, x: +x.toFixed(3), y: +y.toFixed(3), w: +w.toFixed(2), d: +d.toFixed(2), rot, fixed: true });
  };

  /** Cut a shape at straight lines drawn right across it (a shower's edge touching a toilet's
   *  cistern box): the parts, each shrunk to its own drawing; none when there is no such line. */
  const split = (g: Box & { room: number; n: number }): (Box & { room: number; n: number; cut: true })[] => {
    const minPart = px(0.3);
    const parts: [number, number][] = [];
    for (const alongX of [true, false]) {
      const lo = alongX ? g.minX : g.minY, hi = alongX ? g.maxX : g.maxY;
      const a0 = alongX ? g.minY : g.minX, a1 = alongX ? g.maxY : g.maxX;
      const cuts: number[] = [];
      for (let c = Math.ceil(lo + minPart); c <= hi - minPart; c++) {
        let n = 0;
        for (let a = a0; a <= a1; a++) n += alongX ? ink[a * W + c] : ink[c * W + a];
        if (n >= (a1 - a0 + 1) * 0.92 && (!cuts.length || c - cuts[cuts.length - 1] > 2)) cuts.push(c);
      }
      if (!cuts.length) continue;
      let start = lo;
      for (const c of [...cuts, hi + 1]) { parts.push(alongX ? [start, c - 1] : [start, c - 1]); start = c; }
      return parts.map(([p0, p1]) => {
        // shrink to the ink in this slice
        const b = { minX: W, minY: H, maxX: 0, maxY: 0 };
        for (let y = alongX ? g.minY : p0; y <= (alongX ? g.maxY : p1); y++) for (let x = alongX ? p0 : g.minX; x <= (alongX ? p1 : g.maxX); x++) {
          if (!ink[y * W + x]) continue;
          if (x < b.minX) b.minX = x; if (x > b.maxX) b.maxX = x; if (y < b.minY) b.minY = y; if (y > b.maxY) b.maxY = y;
        }
        return { ...b, room: g.room, n: 0, cut: true as const };
      }).filter((b) => b.maxX > b.minX && b.maxY > b.minY);
    }
    return [];
  };

  const toilets: { f: Furniture; room: number; rect: number; m: Box; along?: Edge }[] = [];
  const machines = new Map<number, number>();
  const queue: (Box & { room: number; n: number; cut?: boolean })[] = [...groups];
  while (queue.length) {
    const g = queue.shift()!;
    const r = rooms[g.room];
    if (!r) continue;
    // the drawing reaches the wall face, which the wall mask trimmed off
    const m: Box = { minX: g.minX * s, minY: g.minY * s, maxX: (g.maxX + 1) * s, maxY: (g.maxY + 1) * s };
    const gw = m.maxX - m.minX, gh = m.maxY - m.minY, big = Math.max(gw, gh), small = Math.min(gw, gh);
    if (big < 0.3 || big > 7) continue;
    const edges = against(m);
    // grow the box to the wall faces it stands against
    for (const e of edges) {
      const f = faces.filter((q) => q.horiz === (e === 'n' || e === 's'));
      const want = e === 'n' ? m.minY : e === 's' ? m.maxY : e === 'w' ? m.minX : m.maxX;
      let best = want, dist = tol;
      for (const q of f) {
        const face = e === 'n' || e === 'w' ? q.at + q.ht : q.at - q.ht;
        if (Math.abs(face - want) < dist) { dist = Math.abs(face - want); best = face; }
      }
      if (e === 'n') m.minY = best; else if (e === 's') m.maxY = best; else if (e === 'w') m.minX = best; else m.maxX = best;
    }
    const depthOf = (e: Edge) => (e === 'n' || e === 's' ? m.maxY - m.minY : m.maxX - m.minX);
    const lenOf = (e: Edge) => (e === 'n' || e === 's' ? m.maxX - m.minX : m.maxY - m.minY);
    const rect = outline(g, edges);
    const kitchen = r.type === 'kitchen' || isOpenPlanKitchen(r.name);
    const wet = r.type === 'bath' || r.type === 'toilet' || r.type === 'utility';
    const robes = ['bedroom', 'entry', 'hall', 'storage', 'office'].includes(r.type);
    // the wall a piece backs onto: the one that gives it a sensible depth
    const pick = (lo: number, hi: number) => edges.filter((e) => depthOf(e) >= lo && depthOf(e) <= hi).sort((a, c) => lenOf(c) - lenOf(a))[0];

    if (kitchen) {
      const e = pick(0.45, 0.85);
      if (e && lenOf(e) >= 0.9 && rect >= 0.35) { add('kitchen-run', m, e, Math.min(0.65, Math.max(0.55, depthOf(e)))); continue; }
      // Counter front: a straight line 45–85 cm out from the wall along most of the shape (a label
      // printed in front of the units can make the shape itself too deep)
      const front = frontLine(m, edges);
      if (front) {
        const b: Box = { ...m };
        if (front.e === 'n') b.maxY = b.minY + front.d; else if (front.e === 's') b.minY = b.maxY - front.d;
        else if (front.e === 'w') b.maxX = b.minX + front.d; else b.minX = b.maxX - front.d;
        if (front.e === 'n' || front.e === 's') { b.minX = front.a; b.maxX = front.b; } else { b.minY = front.a; b.maxY = front.b; }
        add('kitchen-run', b, front.e, Math.min(0.65, Math.max(0.55, front.d)));
        continue;
      }
      // L-shaped kitchen: two runs meeting in a corner, empty floor inside the L
      const corner: Edge[] = [...edges.filter((x) => x === 'n' || x === 's').slice(0, 1), ...edges.filter((x) => x === 'e' || x === 'w').slice(0, 1)];
      if (corner.length === 2 && small >= 0.9 && rect >= 0.3) {
        const [h, v] = corner as [Edge, Edge];
        const inner: Box = {
          minX: g.minX + px(0.8) * (v === 'w' ? 1 : 0), maxX: g.maxX - px(0.8) * (v === 'e' ? 1 : 0),
          minY: g.minY + px(0.8) * (h === 'n' ? 1 : 0), maxY: g.maxY - px(0.8) * (h === 's' ? 1 : 0),
        };
        if (inner.maxX > inner.minX && inner.maxY > inner.minY && inkIn(inner) < 0.03) {
          const D = 0.6;
          const long = gw >= gh ? h : v;
          const runA: Box = long === h
            ? { ...m, minY: h === 'n' ? m.minY : m.maxY - D, maxY: h === 'n' ? m.minY + D : m.maxY }
            : { ...m, minX: v === 'w' ? m.minX : m.maxX - D, maxX: v === 'w' ? m.minX + D : m.maxX };
          const runB: Box = long === h
            ? { minX: v === 'w' ? m.minX : m.maxX - D, maxX: v === 'w' ? m.minX + D : m.maxX, minY: h === 'n' ? m.minY + D : m.minY, maxY: h === 'n' ? m.maxY : m.maxY - D }
            : { minY: h === 'n' ? m.minY : m.maxY - D, maxY: h === 'n' ? m.minY + D : m.maxY, minX: v === 'w' ? m.minX + D : m.minX, maxX: v === 'w' ? m.maxX : m.maxX - D };
          add('kitchen-run', runA, long, D);
          add('kitchen-run', runB, long === h ? v : h, D);
          continue;
        }
      }
      if (!edges.length && small >= 0.6 && small <= 1.3 && big >= 0.9 && big <= 3.2 && rect >= 0.6) { add('island', m, null); continue; }
      continue;
    }
    if (wet) {
      if (!g.cut) { const parts = split(g); if (parts.length > 1) { queue.push(...parts); continue; } }
      const util = r.type === 'utility';
      // a corner bath: a big near-square in a corner, its front curved (so its outline is partly open)
      if (!util && edges.length >= 2 && small >= 1.05 && big <= 1.8 && big / small < 1.3 && (small >= 1.3 || rect < 0.75)) { add('bathtub', m, edges[0]); continue; }
      if (edges.length >= 1 && small >= 0.7 && big <= 1.25 && big / small < 1.3 && rect >= 0.7) { add('shower', m, null); continue; }
      // utility room counter (bryggerbord): a run 45–85 cm deep along a wall
      if (util) {
        const e = pick(0.45, 0.85);
        if (e && lenOf(e) >= 0.9 && rect >= 0.35) { add('utility-counter', m, e, Math.min(0.65, Math.max(0.55, depthOf(e)))); continue; }
      }
      // washing machine / dryer: a closed 60 cm square box against a wall
      if (edges.length >= 1 && small >= 0.5 && big <= 0.75 && big / small < 1.12 && rect >= 0.6) {
        const e = edges.find((x) => frontCover(g, x) >= 0.6);
        if (e) {
          const n = machines.get(g.room) ?? 0;
          machines.set(g.room, n + 1);
          add(n % 2 ? 'dryer' : 'washer', m, e, Math.min(0.65, depthOf(e)));
          continue;
        }
      }
      if (!util && edges.length >= 1 && small >= 0.6 && small <= 0.9 && big >= 1.4 && big <= 2.0) { add('bathtub', m, gw >= gh ? (edges.find((e) => e === 'n' || e === 's') ?? null) : (edges.find((e) => e === 'e' || e === 'w') ?? null)); continue; }
      // a toilet (with its cistern box on the wall, if drawn) sticks out further than it is wide
      // and ends in a rounded bowl
      const t = edges.find((e) => depthOf(e) >= 0.45 && depthOf(e) <= 0.9 && lenOf(e) >= 0.28 && lenOf(e) <= 0.85 && depthOf(e) >= lenOf(e) * 0.75 && frontCover(g, e) < 0.6);
      if (t) {
        add('toilet', m, t, Math.min(0.7, depthOf(t)));
        // the wall it lies along lengthwise, should it turn out to be the basin
        const along = edges.find((e) => lenOf(e) > depthOf(e) && depthOf(e) <= 0.62);
        toilets.push({ f: out[out.length - 1], room: g.room, rect, m: { ...m }, along });
        continue;
      }
      const v = edges.find((e) => depthOf(e) >= 0.3 && depthOf(e) <= 0.62 && lenOf(e) >= 0.4 && lenOf(e) <= 1.6 && lenOf(e) >= depthOf(e) * 1.05 && frontCover(g, e) >= 0.6);
      if (v) { add('vanity', m, v); continue; }
      continue;
    }
    if (robes) {
      const e = pick(0.45, 0.8);
      if (e && lenOf(e) >= 0.8 && rect >= 0.45) add('wardrobe', m, e, Math.max(0.55, depthOf(e)));
    }
  }
  // One toilet per room: of two look-alikes (a half-round basin is as deep as a toilet is wide),
  // the more fully drawn one is the toilet and the other the basin, along the wall it lies on
  const byRoom = new Map<number, typeof toilets>();
  for (const t of toilets) byRoom.set(t.room, [...(byRoom.get(t.room) ?? []), t]);
  for (const list of byRoom.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => b.rect - a.rect);
    for (const t of list.slice(1)) {
      out.splice(out.indexOf(t.f), 1);
      if (t.along) add('vanity', t.m, t.along);
    }
  }
  return out;
}
