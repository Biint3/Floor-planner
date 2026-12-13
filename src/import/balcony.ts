// Balconies (altan) are often drawn with thin or dashed lines that tracing skips: only the label
// and its printed dimensions show them. A deck label outside every room becomes a balcony against
// the nearest outside wall, sized from the dimensions printed beside it.
import { roomTypeFromName } from '../danish';
import { emptyFloor, pointInPoly, uid, type Pt, type Room, type Wall } from '../model';
import { footprintPolygon } from '../rooms';

export function balconiesFromLabels(walls: Wall[], rooms: Room[], labels: { name: string; x: number; y: number }[], dims: { v: number; x: number; y: number }[]): Room[] {
  const out: Room[] = [];
  const fp = footprintPolygon({ ...emptyFloor('tmp'), walls });
  const inAny = (p: Pt) => rooms.some((r) => pointInPoly(p, r.poly)) || out.some((r) => pointInPoly(p, r.poly));
  for (const l of labels) {
    if (roomTypeFromName(l.name) !== 'deck' || inAny(l) || (fp && pointInPoly(l, fp))) continue;
    // nearest outside wall whose outer side faces the label
    let best: { w: Wall; hz: boolean; c: number; d: number; side: number } | null = null;
    for (const w of walls) {
      const hz = Math.abs(w.a.y - w.b.y) < 0.05, vt = Math.abs(w.a.x - w.b.x) < 0.05;
      if (!hz && !vt) continue;
      const c = hz ? (w.a.y + w.b.y) / 2 : (w.a.x + w.b.x) / 2;
      const lo = Math.min(hz ? w.a.x : w.a.y, hz ? w.b.x : w.b.y), hi = Math.max(hz ? w.a.x : w.a.y, hz ? w.b.x : w.b.y);
      const u = hz ? l.x : l.y, v = hz ? l.y : l.x;
      if (u < lo - 0.6 || u > hi + 0.6) continue;
      const side = Math.sign(v - c), d = Math.abs(v - c);
      if (!side || d > 3.5) continue;
      const probe = (k: number) => { const q = c + side * k; return hz ? { x: Math.min(Math.max(u, lo), hi), y: q } : { x: q, y: Math.min(Math.max(u, lo), hi) }; };
      if (fp && pointInPoly(probe(w.thickness / 2 + 0.1), fp)) continue;
      if (!best || d < best.d) best = { w, hz, c, d, side };
    }
    if (!best) continue;
    const { w, hz, c, side } = best;
    // the dimensions printed beside it: the shorter is how deep it is, the longer how long
    const near = dims.filter((m) => m.v >= 0.6 && m.v <= 6 && Math.hypot(m.x - l.x, m.y - l.y) < 2.5)
      .sort((a, b) => Math.hypot(a.x - l.x, a.y - l.y) - Math.hypot(b.x - l.x, b.y - l.y)).slice(0, 2);
    let depth = 1.2, len = 2.0, at = hz ? l.x : l.y;
    if (near.length === 2) {
      const [s, g] = near[0].v <= near[1].v ? near : [near[1], near[0]];
      depth = s.v; len = g.v;
      at = hz ? g.x : g.y; // the length is printed half-way along it
    } else if (near.length === 1) {
      if (near[0].v < 1.6) depth = near[0].v; else { len = near[0].v; at = hz ? near[0].x : near[0].y; }
    }
    depth = Math.min(depth, 3); len = Math.min(len, 8);
    const f0 = c + side * w.thickness / 2, f1 = f0 + side * depth;
    const a0 = at - len / 2, a1 = at + len / 2;
    const poly: Pt[] = hz
      ? [{ x: a0, y: f0 }, { x: a1, y: f0 }, { x: a1, y: f1 }, { x: a0, y: f1 }]
      : [{ x: f0, y: a0 }, { x: f1, y: a0 }, { x: f1, y: a1 }, { x: f0, y: a1 }];
    const mid = { x: poly.reduce((t, p) => t + p.x, 0) / 4, y: poly.reduce((t, p) => t + p.y, 0) / 4 };
    if (inAny(mid)) continue;
    out.push({ id: uid('r'), name: l.name, type: 'deck', poly: poly.map((p) => ({ x: +p.x.toFixed(3), y: +p.y.toFixed(3) })) });
  }
  return out;
}
