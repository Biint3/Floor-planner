// The home as one of the flats in an apartment block: the flats above, below and next door are copies of its own
// outline with its own windows and balconies, mirrored from one to the next as in a real block, with a stairwell where
// its front door is. Around it a street, a park across and a courtyard behind. Same frame as scenery-places.ts.

import { SLAB } from './stairwells';
import * as THREE from 'three';
import { isGlazed, openingSpan } from './joinery';
import { blockOf, type Entrance, type Frame } from './locations';
import { hiddenOpening, lerp, pointInPoly, polyArea, wallDir, type Floor, type Project, type Pt } from './model';
import { C, dice, fbm, Mass, mix, step } from './scenery-kit';
import { car, flat, gable, house, lamp, Site } from './scenery-places';

interface Hole { s0: number; s1: number; y0: number; y1: number; glass: boolean }
/** One stretch of outside wall, from a to b with the outside on the right of a → b seen from above... `n` points out. */
interface Edge { a: Pt; b: Pt; n: Pt; len: number; holes: Hole[] }

/** The outside walls of a floor in the block's frame, each with the windows and doors in it. */
export function edgesOf(f: Floor, foot: Pt[], fr: Frame): Edge[] {
  const poly = foot.map((p) => fr.in(p)), out: Edge[] = [];
  for (let i = 0; i < poly.length; i++) {
    let a = poly[i], b = poly[(i + 1) % poly.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 0.02) continue;
    let n = { x: (b.y - a.y) / len, y: -(b.x - a.x) / len };
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (pointInPoly({ x: m.x + n.x * 0.05, y: m.y + n.y * 0.05 }, poly)) n = { x: -n.x, y: -n.y };
    // so that seen from outside a is on the left
    if (n.x * (b.y - a.y) - n.y * (b.x - a.x) > 0) [a, b] = [b, a];
    out.push({ a, b, n, len, holes: [] });
  }
  for (const o of f.openings) {
    const w = f.walls.find((x) => x.id === o.wallId);
    if (!w || w.rail || o.kind === 'gap' || hiddenOpening(w, o)) continue;
    const p = fr.in(lerp(w.a, w.b, o.t)), d = wallDir(w), dx = d.x * fr.x.x + d.y * fr.x.y, dz = d.x * fr.z.x + d.y * fr.z.y;
    let best: Edge | null = null, near = w.thickness / 2 + 0.14, at = 0;
    for (const e of out) {
      const ux = (e.b.x - e.a.x) / e.len, uz = (e.b.y - e.a.y) / e.len;
      if (Math.abs(ux * dx + uz * dz) < 0.97) continue;
      const s = (p.x - e.a.x) * ux + (p.y - e.a.y) * uz, off = Math.abs((p.x - e.a.x) * e.n.x + (p.y - e.a.y) * e.n.y);
      if (s < o.width / 2 - 0.1 || s > e.len - o.width / 2 + 0.1 || off > near) continue;
      best = e; near = off; at = s;
    }
    if (!best) continue;
    const [y0, y1] = openingSpan(o, f.height), s0 = Math.max(0.03, at - o.width / 2), s1 = Math.min(best.len - 0.03, at + o.width / 2);
    if (s1 - s0 > 0.2 && best.holes.every((h) => s1 < h.s0 || s0 > h.s1)) best.holes.push({ s0, s1, y0, y1: Math.min(y1, f.height - 0.05), glass: isGlazed(o) });
  }
  for (const e of out) e.holes.sort((p, q) => p.s0 - q.s0);
  return out;
}

export interface Plan { edges: Edge[]; decks: { poly: Pt[]; rails: [Pt, Pt][] }[]; hw: number; hd: number; /** Which sides (front, right, back, left) join a neighbour. */ joins: boolean[]; /** The stairwell or passage left on each side (m). */ gap: number[] }

export function planBlock(f: Floor, foot: Pt[], fr: Frame, doors: Entrance[]): Plan {
  const edges = edgesOf(f, foot, fr), pts = foot.map((p) => fr.in(p)), hw = Math.max(...pts.map((p) => Math.abs(p.x))), hd = Math.max(...pts.map((p) => Math.abs(p.y)));
  const decks = f.rooms.filter((r) => r.type === 'deck' && r.poly.length > 2 && polyArea(r.poly) > 0.6 && !r.poly.every((p) => pointInPoly(p, foot))).map((r) => {
    const poly = r.poly.map((p) => fr.in(p)), rails: [Pt, Pt][] = [];
    // open where it does not touch the building
    poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (Math.hypot(b.x - a.x, b.y - a.y) > 0.3 && !edges.some((e) => { const ux = (e.b.x - e.a.x) / e.len, uz = (e.b.y - e.a.y) / e.len, s = (m.x - e.a.x) * ux + (m.y - e.a.y) * uz; return s > 0 && s < e.len && Math.abs((m.x - e.a.x) * e.n.x + (m.y - e.a.y) * e.n.y) < 0.3; })) rails.push([a, b]); });
    return { poly, rails };
  });
  const S = [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 }], faces = (n: Pt, k: number) => n.x * S[k].x + n.y * S[k].y > 0.7;
  const seen = S.map((_, k) => edges.some((e) => faces(e.n, k) && e.holes.some((h) => h.glass)) || decks.some((d) => d.poly.some((p) => p.x * S[k].x + p.y * S[k].y > (k % 2 ? hw : hd) + 0.3)));
  const doorAt = S.map((_, k) => doors.some((d) => { const v = [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 }][d.side], p = { x: v.x * fr.x.x + v.y * fr.x.y, y: v.x * fr.z.x + v.y * fr.z.y }; return faces(p, k); }));
  const joins = seen.map((v, k) => k > 0 && !v);
  return { edges, decks, hw, hd, joins, gap: joins.map((j, k) => (j && doorAt[k] ? (k === 2 ? 1.7 : 2.7) : 0)) };
}

/** One storey of one flat, in the frame `at`. `skip`: sides that stand against a neighbour. */
function storey(s: Site, p: Plan, place: (m: Mass) => void, sH: number, seed: number, skip: boolean[]) {
  const F = s.facade, S = s.solid, r = dice(seed), frame = C('#f0eee9'), white = C('#ffffff');
  for (const m of [F, S, s.glass, s.lamps]) place(m);
  const rec = 0.1;
  for (const e of p.edges) {
    const ux = (e.b.x - e.a.x) / e.len, uz = (e.b.y - e.a.y) / e.len;
    const joined = (skip[1] && e.n.x > 0.9 && e.a.x > p.hw - 0.12) || (skip[3] && e.n.x < -0.9 && e.a.x < -p.hw + 0.12) || (skip[2] && e.n.y < -0.9 && e.a.y < -p.hd + 0.12);
    if (joined) continue;
    const P = (u: number, y: number, k = 0): [number, number, number] => [e.a.x + ux * u + e.n.x * k, y, e.a.y + uz * u + e.n.y * k];
    const wall = (u0: number, u1: number, y0: number, y1: number) => { if (u1 - u0 > 1e-3 && y1 - y0 > 1e-3) F.quad(P(u0, y0), P(u1, y0), P(u1, y1), P(u0, y1), white, u1 - u0, y1 - y0, u0, y0); };
    let u = 0;
    for (const h of e.holes) {
      wall(u, h.s0, 0, sH); wall(h.s0, h.s1, 0, h.y0); wall(h.s0, h.s1, h.y1, sH); u = h.s1;
      // the sides of the opening, the frame, and the glass
      F.quad(P(h.s0, h.y0), P(h.s0, h.y0, -rec), P(h.s0, h.y1, -rec), P(h.s0, h.y1), white); F.quad(P(h.s1, h.y0, -rec), P(h.s1, h.y0), P(h.s1, h.y1), P(h.s1, h.y1, -rec), white);
      F.quad(P(h.s0, h.y1, -rec), P(h.s1, h.y1, -rec), P(h.s1, h.y1), P(h.s0, h.y1), white);
      S.quad(P(h.s0 - 0.03, h.y0 - 0.02, 0.04), P(h.s1 + 0.03, h.y0 - 0.02, 0.04), P(h.s1 + 0.03, h.y0 + 0.02, -rec), P(h.s0 - 0.03, h.y0 + 0.02, -rec), C('#9aa0a5')); S.quad(P(h.s0 - 0.03, h.y0 - 0.05, 0.04), P(h.s1 + 0.03, h.y0 - 0.05, 0.04), P(h.s1 + 0.03, h.y0 - 0.02, 0.04), P(h.s0 - 0.03, h.y0 - 0.02, 0.04), C('#9aa0a5'));
      const w = h.s1 - h.s0, k = 0.06, n = h.glass ? Math.max(1, Math.round(w / 0.95)) : 1;
      S.quad(P(h.s0, h.y0, -rec), P(h.s1, h.y0, -rec), P(h.s1, h.y1, -rec), P(h.s0, h.y1, -rec), h.glass ? frame : C('#3f4c45'));
      if (!h.glass) continue;
      const on = r() < 0.36, pane = on ? s.lamps : s.glass, blind = r() < 0.3 ? r.in(0.15, 0.55) : 0;
      for (let i = 0; i < n; i++) {
        const g0 = h.s0 + (i * w) / n + k, g1 = h.s0 + ((i + 1) * w) / n - k, y0 = h.y0 + k, y1 = h.y1 - k, yb = mix(y1, y0, blind);
        pane.quad(P(g0, y0, 0.012 - rec), P(g1, y0, 0.012 - rec), P(g1, yb, 0.012 - rec), P(g0, yb, 0.012 - rec), C(on ? '#56626a' : r.pick(['#4d5a63', '#5d6b74', '#434e56'])));
        if (blind) pane.quad(P(g0, yb, 0.012 - rec), P(g1, yb, 0.012 - rec), P(g1, y1, 0.012 - rec), P(g0, y1, 0.012 - rec), C('#c9c5bb'));
      }
    }
    wall(u, e.len, 0, sH);
  }
  for (const d of p.decks) balcony(S, d);
}

function balcony(S: Mass, d: Plan['decks'][number]) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(d.poly.map((q) => new THREE.Vector2(q.x, q.y))), { depth: 0.16, bevelEnabled: false }).rotateX(Math.PI / 2);
  S.add(g, C('#c9c6bf'));
  const dark = C('#2c2e31');
  for (const [a, b] of d.rails) {
    const l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uz = (b.y - a.y) / l, k = 0.02;
    const bar = (u0: number, u1: number, y0: number, y1: number, t: number) => {
      const q = (u: number, y: number, e: number): [number, number, number] => [a.x + ux * u - uz * e, y, a.y + uz * u + ux * e];
      S.quad(q(u0, y0, t), q(u1, y0, t), q(u1, y1, t), q(u0, y1, t), dark); S.quad(q(u1, y0, -t), q(u0, y0, -t), q(u0, y1, -t), q(u1, y1, -t), dark);
      if (y1 - y0 < 0.1) S.quad(q(u0, y1, t), q(u1, y1, t), q(u1, y1, -t), q(u0, y1, -t), dark);
    };
    bar(0, l, 0.98, 1.03, k); bar(0, l, 0.08, 0.11, k);
    const n = Math.round(l / 0.14);
    for (let i = 0; i <= n; i++) { const u = Math.min(l - 0.02, Math.max(0.01, (i / n) * l)); bar(u - 0.009, u + 0.009, 0.1, 0.99, i % 7 ? 0.009 : 0.02); }
  }
}

export function blockSite(p: Project, foot: Pt[], fr: Frame, doors: Entrance[], roofTint: string): Site {
  const f0 = p.floors[0], fn = p.floors[p.floors.length - 1], own = p.floors.length, { storey: at, storeys } = blockOf(p);
  const b = planBlock(f0, foot, fr, doors), low = f0.height + SLAB, high = fn.height + SLAB;
  const s = new Site(b.hw, b.hd, [], 23, 60), foundation = 0.62;
  s.base = -at * low - foundation;
  // floors above the ground, the home's own among them
  const levels: { y: number; h: number; home: boolean }[] = [];
  let y = -at * low;
  for (let i = 0; i < storeys; i++) { const home = i >= at && i < at + own, h = i < at ? low : home ? p.floors[i - at].height + SLAB : high; levels.push({ y, h, home }); y += h; }
  const top = y;

  // the flats side by side: each the mirror image of the one before
  const row: { x: number; mirror: boolean }[] = [{ x: 0, mirror: false }], wells: number[] = [], joints: number[] = [];
  let xr = b.hw, xl = -b.hw;
  for (const dir of [1, -1]) {
    if (!b.joins[dir > 0 ? 1 : 3]) continue;
    const both = b.joins[1] && b.joins[3];
    let edge = b.hw, mirror = false;
    for (let k = 0; k < 9 && (both ? edge < 27 : k < 1); k++) {
      // the gap on the side that is turned this way
      const g = b.gap[(dir > 0) !== mirror ? 1 : 3];
      if (g) wells.push(dir * (edge + g / 2)); else joints.push(dir * edge);
      mirror = !mirror;
      row.push({ x: dir * (edge + g + b.hw), mirror });
      edge += g + 2 * b.hw;
    }
    if (dir > 0) xr = edge; else xl = -edge;
  }
  const deep = b.joins[2], zb = deep ? -(3 * b.hd + b.gap[2]) : -b.hd;
  let seed = 5;
  for (const u of row) for (const back of deep ? [false, true] : [false]) for (const l of levels) {
    if (l.home && !u.x && !back) continue;
    const skip = [false, b.joins[1], b.joins[2], b.joins[3]].map((j, k) => j && !(b.gap[k] && l.home)); // the ends of the row are closed below
    storey(s, b, (m) => { m.place(u.x, l.y, back ? -(2 * b.hd + b.gap[2]) : 0, 0, u.mirror, back); }, l.h, seed++, skip);
  }
  const F = s.facade.place(0, 0, 0), S = s.solid.place(0, 0, 0), white = C('#ffffff');
  // the joints between the storeys around the home itself
  for (const l of levels) if (l.home) ring(F, b, l.y + l.h - SLAB, l.y + l.h, 0.006);
  if (at) ring(F, b, -SLAB, 0.004, 0.006);
  // where two flats meet: the joint closed, with a downpipe on it
  for (const [i, x] of joints.entries()) for (const n of [1, -1]) {
    const e = b.edges.find((q) => q.n.y * n > 0.9 && Math.max(Math.abs(q.a.x), Math.abs(q.b.x)) > b.hw - 0.15 && [q.a.x, q.b.x].some((v) => Math.abs(Math.abs(v) - b.hw) < 0.15 && (b.joins[1] && !b.gap[1] ? v > 0 : v < 0)));
    if (!e || (deep && n < 0)) continue;
    const z = e.a.y, k = 0.006 * n, l: [number, number] = n > 0 ? [x - 0.09, x + 0.09] : [x + 0.09, x - 0.09];
    F.quad([l[0], levels[0].y, z + k], [l[1], levels[0].y, z + k], [l[1], top, z + k], [l[0], top, z + k], white);
    if (i % 2 === 0) S.add(new THREE.CylinderGeometry(0.05, 0.05, top - s.base, 8), C('#8d959a'), new THREE.Matrix4().makeTranslation(x, (top + s.base) / 2, z + n * 0.075));
  }
  // the ends of the building
  const flank = (x: number, dir: number, z0: number, z1: number) => { const e: [number, number][] = dir > 0 ? [[z1, 0], [z0, 0]] : [[z0, 0], [z1, 0]]; F.quad([x, 0, e[0][0]].map((v, i) => (i === 1 ? levels[0].y : v)) as [number, number, number], [x, levels[0].y, e[1][0]], [x, top, e[1][0]], [x, top, e[0][0]], white, z1 - z0, top - levels[0].y); };
  if (b.joins[1]) flank(xr, 1, zb, b.hd);
  if (b.joins[3]) flank(xl, -1, zb, b.hd);
  for (const x of wells) stairwell(s, b, x, b.gap[1] || b.gap[3], zb, levels, low, foundation);
  if (b.gap[2]) for (const x of [xl, xr]) if (Math.abs(x)) { const d = x > 0 ? 1 : -1, z0 = -b.hd - b.gap[2], z1 = -b.hd; if (!b.joins[d > 0 ? 1 : 3]) flank(x - d * 0.4, d, z0, z1); }
  if (b.gap[2]) { S.box(xl + 0.4, -0.2, -b.hd - b.gap[2], xr - 0.4, -0.012, -b.hd + 0.3, C('#b9b6ae'), true); S.quad([xl, low - SLAB, -b.hd - b.gap[2]], [xr, low - SLAB, -b.hd - b.gap[2]], [xr, low - SLAB, -b.hd + 0.3], [xl, low - SLAB, -b.hd + 0.3], C('#ecebe6')); }
  // foundation
  S.box(xl - 0.04, s.base - 0.3, zb - 0.04, xr + 0.04, levels[0].y + 0.02, b.hd + 0.04, C('#77746e'));
  roofOver(s, p, xl, xr, zb, b.hd, top, roofTint);
  town(s, xl, xr, zb);
  s.shadow = Math.min(48, Math.max(26, (xr - xl) * 0.62, top - s.base + 8));
  s.eye = [1.25, 0.3, 1.95];
  s.haze = [90, 430];
  return s;
}

/** A band of facade all around the flat. */
function ring(F: Mass, b: Plan, y0: number, y1: number, k: number) {
  for (const e of b.edges) { const P = (q: Pt, y: number): [number, number, number] => [q.x + e.n.x * k, y, q.y + e.n.y * k]; F.quad(P(e.a, y0), P(e.b, y0), P(e.b, y1), P(e.a, y1), C('#ffffff'), e.len, y1 - y0, 0, y0); }
}

function stairwell(s: Site, b: Plan, x: number, w: number, zb: number, levels: { y: number; h: number; home: boolean }[], low: number, foundation: number) {
  const F = s.facade.place(x, 0, 0), S = s.solid.place(x, 0, 0), white = C('#ffffff'), wall = C('#e9e7e1'), h = w / 2 + 0.02, y0 = levels[0].y, last = levels[levels.length - 1], top = last.y + last.h, zf = b.hd - 0.12;
  s.glass.place(x, 0, 0); s.lamps.place(x, 0, 0);
  for (const dir of [1, -1]) {
    const z = dir > 0 ? zf : zb + 0.12, q = (u: number, y: number, k = 0): [number, number, number] => [u * dir, y, z + k * dir];
    F.quad(q(-h, y0), q(h, y0), q(h, top), q(-h, top), white, 2 * h, top - y0);
    S.quad(q(h, y0, -0.06), q(-h, y0, -0.06), q(-h, top, -0.06), q(h, top, -0.06), wall);
    // a tall window between each two floors
    levels.forEach((l, i) => {
      if (i === levels.length - 1) return;
      const a = l.y + l.h - 0.75, c = a + 1.35;
      S.quad(q(-0.62, a, 0.015), q(0.62, a, 0.015), q(0.62, c, 0.015), q(-0.62, c, 0.015), C('#f0eee9'));
      for (const e of [-0.3, 0.3]) s.lamps.quad(q(e - 0.26, a + 0.05, 0.025), q(e + 0.26, a + 0.05, 0.025), q(e + 0.26, c - 0.05, 0.025), q(e - 0.26, c - 0.05, 0.025), C('#56626a'));
    });
    if (dir > 0) {
      S.quad(q(-0.55, y0 - 0.1, 0.03), q(0.55, y0 - 0.1, 0.03), q(0.55, y0 + 2.05, 0.03), q(-0.55, y0 + 2.05, 0.03), C('#2f4a40'));
      s.lamps.quad(q(-0.36, y0 + 0.95, 0.04), q(0.36, y0 + 0.95, 0.04), q(0.36, y0 + 1.85, 0.04), q(-0.36, y0 + 1.85, 0.04), C('#56626a'));
      S.box(-0.95, y0 + 2.2, z - 0.05, 0.95, y0 + 2.3, z + 0.85, C('#55585a'), true);
      for (let i = 0; i < 4; i++) S.box(-0.9, y0 - foundation - 0.1, z, 0.9, y0 - 0.02 - i * 0.15, z + 0.4 + i * 0.3, C('#aaa7a0'));
    }
  }
  // the landing outside the home's door, with the stairs going on up
  for (const l of levels) if (l.home) {
    S.box(-w / 2 - 0.6, l.y - 0.2, zb + 0.15, w / 2 + 0.6, l.y - 0.012, zf - 0.05, C('#b9b6ae'), true);
    S.quad([-h, l.y + low - SLAB, zb + 0.15], [h, l.y + low - SLAB, zb + 0.15], [h, l.y + low - SLAB, zf - 0.05], [-h, l.y + low - SLAB, zf - 0.05], C('#ecebe6'));
  }
}

function roofOver(s: Site, p: Project, xl: number, xr: number, z0: number, z1: number, top: number, tint: string) {
  const cx = (xl + xr) / 2, cz = (z0 + z1) / 2, hw = (xr - xl) / 2, hd = (z1 - z0) / 2, white = C('#ffffff');
  for (const m of [s.facade, s.solid, s.roof]) m.place(cx, 0, cz);
  if (p.roof === 'flat') {
    s.facade.box(-hw, top, -hd, hw, top + 0.45, hd, white); s.solid.box(-hw - 0.05, top + 0.43, -hd - 0.05, hw + 0.05, top + 0.5, hd + 0.05, C('#4b4f53'), true);
    for (const k of [-0.6, 0.1, 0.55]) s.solid.box(k * hw - 0.8, top + 0.5, -0.9, k * hw + 0.8, top + 1.7, 0.9, C('#8e9194'));
    return;
  }
  const pitch = Math.min(p.roofPitch, hd > 7 ? 32 : 42);
  gable(s.roof, s.facade, hw, hd, top, pitch, C(tint), white, 0.5, s.solid);
  s.solid.box(-hw + 0.02, top - 0.06, -hd + 0.02, hw - 0.02, top + 0.02, hd - 0.02, C('#d8d4cb'));
  const rise = hd * Math.tan((pitch * Math.PI) / 180);
  for (let x = -hw + 4; x < hw - 2; x += 9) { s.facade.box(x - 0.35, top + rise * 0.5, 0.2, x + 0.35, top + rise + 0.95, 0.85, white); s.solid.box(x - 0.42, top + rise + 0.95, 0.13, x + 0.42, top + rise + 1.05, 0.92, C('#6a6865')); }
  for (let x = -hw + 6; x < hw - 3; x += 5.4) for (const e of [1, -1]) { // roof windows
    const t = Math.tan((pitch * Math.PI) / 180), at = (u: number, z: number, k: number): [number, number, number] => [x + u * e, top + (hd - z) * t + 0.14 + k, z * e], a = hd * 0.62, c = hd * 0.62 - 1;
    s.solid.quad(at(-0.5, a + 0.08, 0.05), at(0.5, a + 0.08, 0.05), at(0.5, c - 0.08, 0.05), at(-0.5, c - 0.08, 0.05), C('#4a4d50'));
    s.glass.place(cx, 0, cz).quad(at(-0.42, a, 0.07), at(0.42, a, 0.07), at(0.42, c, 0.07), at(-0.42, c, 0.07), C('#5d6b74'));
  }
}

/** The street in front with a park across it, a courtyard behind, and more blocks all around. */
function town(s: Site, xl: number, xr: number, zb: number) {
  const y = s.base, r = s.r, front = s.hd + 3.4, walk = front + 3, kerb = walk + 7.6, far = kerb + 2.6, F = s.far.place(0, 0, 0), S = s.solid;
  const yard = zb - 30, sideL = xl - 7, sideR = xr + 7;
  s.ground = {
    radius: 430, height: (x, z) => y + step(260, 420, Math.hypot(x, z)) * (fbm(x, z, 130) + 0.6) * 6,
    look: (x, z) => ({ tint: [1 + fbm(x, z, 24) * 0.16, 1 + fbm(x, z, 24) * 0.12, 1] }),
  };
  const L = 235;
  flat(F, -L, L, front, walk, y + 0.05, '#a5a39d'); flat(F, -L, L, walk, kerb, y + 0.02, '#4b4d50'); flat(F, -L, L, kerb, far, y + 0.05, '#a5a39d');
  for (const z of [walk - 0.12, kerb]) F.box(-L, y, z, L, y + 0.11, z + 0.12, C('#c2bfb8'));
  for (let x = -L; x < L; x += 6) flat(F, x, x + 3, (walk + kerb) / 2 - 0.06, (walk + kerb) / 2 + 0.06, y + 0.03, '#d9d8d2');
  // side streets at both ends of the block
  for (const [a, b] of [[sideL - 9, sideL], [sideR, sideR + 9]]) { flat(F, a, b, -170, front, y + 0.03, '#a5a39d'); flat(F, a + 1.8, b - 1.8, -170, walk + 0.1, y + 0.045, '#4b4d50'); }
  // parked cars and street trees
  const paint = ['#2f3b46', '#d5d7d8', '#8c2f2b', '#5d6a5a', '#1f2123', '#7d8a94', '#c9c2b2'];
  for (let x = sideL + 3; x < sideR - 2; x += 5.6) if (r() < 0.68) car(s, x, y + 0.02, walk + 1.15, Math.PI / 2, r.pick(paint));
  for (let x = -96; x < 96; x += 5.8) if (r() < 0.45) car(s, x, y + 0.02, kerb - 1.15, -Math.PI / 2, r.pick(paint));
  for (let x = -110; x < 111; x += 13) if (Math.abs(Math.atan2(x + 3, far + 1.2) - 0.57) > 0.27) { s.plants.add('oak', x + 3, y, far + 1.2, r.in(7, 9.5), '#e6f0cc'); }
  for (let x = sideL + 6; x < sideR; x += 26) lamp(s, x, y, walk - 0.5, 6.2);
  // front gardens
  for (let x = xl + 0.5; x < xr; x += 0.62) if (r() < 0.9) s.plants.add('bush', x, y, front - 0.35, 0.8 * r.in(0.9, 1.1), '#c4dcb4');
  // park
  const park = (x: number, z: number) => z > far + 7 && z < far + 78 && Math.abs(x) < 118;
  s.scatter(120, 20, 140, (x, z) => park(x, z) && fbm(x, z, 30, 5) > 0.02 && Math.abs(Math.atan2(x, z) - 0.55) > 0.3, (x, z, h) => s.plants.add(r() < 0.7 ? 'oak' : 'birch', x, h, z, r.in(8, 14)));
  for (let i = 0; i < 40; i++) { const t0 = i / 40, t1 = (i + 1) / 40, pt = (t: number) => [mix(-112, 112, t), far + 34 + Math.sin(t * 7) * 16]; const [x0, z0] = pt(t0), [x1, z1] = pt(t1); F.quad([x0, y + 0.03, z0 + 1.3], [x1, y + 0.03, z1 + 1.3], [x1, y + 0.03, z1 - 1.3], [x0, y + 0.03, z0 - 1.3], C('#b7ad98')); }
  // courtyard: paths, trees, a bicycle shed
  flat(F, sideL, sideR, zb - 4.4, zb - 2.2, y + 0.03, '#a5a39d');
  for (let i = 0; i < 12; i++) s.plants.add(r() < 0.5 ? 'birch' : 'oak', r.in(xl + 3, xr - 3), y, r.in(yard + 4, zb - 9), r.in(6, 10));
  for (let i = 0; i < 34; i++) s.plants.add('bush', r.in(xl + 2, xr - 2), y, zb - 5.2 - r() * 0.8, r.in(0.6, 1.1));
  S.place(xl + 7, y, zb - 8); S.box(-3.4, 2.15, -1.3, 3.4, 2.25, 1.3, C('#4c5054'), true); for (const a of [-3.3, 3.2]) for (const c of [-1.2, 1.1]) S.box(a, 0, c, a + 0.1, 2.15, c + 0.1, C('#55595d')); S.box(-3.3, 0.1, -1.25, 3.3, 1.9, -1.2, C('#8c7355'));
  // the other blocks
  const tone = () => { const k = r(); return k < 0.45 ? { brick: true, tint: r.pick(['#ded5cc', '#d8bca9', '#e0cfae', '#c4a99b']) } : { brick: false, tint: r.pick(['#e9e6df', '#d9c9a6', '#cfd2d0', '#c9a68e', '#e3d6bd']) }; };
  const other = (x: number, z: number, w: number, d: number, turn: number, n: number) => house(s, { x, y, z, w, d, turn, storeys: n, h: 2.95, pitch: 36, bay: 2.9, row: true, roof: r.pick(['#8c5241', '#56534f', '#7d4a3b', '#3f4145']), ...tone() });
  const blockZ = (zb + s.hd) / 2;
  for (const dir of [-1, 1]) { let x = dir < 0 ? sideL - 9 : sideR + 9; for (let k = 0; k < 3; k++) { const w = r.in(34, 46); other(x + (dir * w) / 2, blockZ, w - 1, 11.5, 0, r.pick([4, 5, 5])); x += dir * (w + (k === 1 ? 12 : 0)); } }
  for (let x = -150; x <= 150; x += 50) { other(x + r.in(-3, 3), yard - 8, 42, 11.5, 0, r.pick([4, 5, 5, 6])); other(x + r.in(-6, 6), yard - 62, 40, 11.5, 0, r.pick([4, 5, 6])); other(x + r.in(-4, 4), far + 96, 42, 11.5, Math.PI, r.pick([4, 5, 5, 6])); }
  for (const e of [-1, 1]) for (let z = far + 26; z < far + 90; z += 48) other(e * 142, z, 40, 11.5, Math.PI / 2, r.pick([4, 5]));
  s.scatter(520, 150, 330, (x, z) => (z > far + 112 || z < yard - 78 || Math.abs(x) > 172) && fbm(x, z, 60, 3) > -0.15, (x, z, h) => s.plants.add('oak', x, h, z, r.in(8, 15)));
}
