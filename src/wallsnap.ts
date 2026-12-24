import type { Floor, Pt } from './model';
import { projectOnSegment } from './model';

/**
 * Where an item of size w × d should go to hang on the wall nearest to `p`:
 * its back against the wall face on the side of `p`, facing into the room.
 * Returns null when no wall is within `maxDist` metres.
 */
export function wallSnap(f: Floor, p: Pt, w: number, d: number, maxDist = 0.9): { x: number; y: number; rot: number } | null {
  let best: { pt: Pt; d: number; wall: Floor['walls'][number] } | null = null;
  for (const wall of f.walls) {
    if (wall.rail) continue; // nothing hangs on a railing
    const pr = projectOnSegment(p, wall.a, wall.b);
    if (pr.d <= maxDist + wall.thickness / 2 && (!best || pr.d < best.d)) best = { pt: pr.pt, d: pr.d, wall };
  }
  if (!best) return null;
  const { wall } = best;
  const L = Math.hypot(wall.b.x - wall.a.x, wall.b.y - wall.a.y);
  if (L < 1e-6) return null;
  const tx = (wall.b.x - wall.a.x) / L, ty = (wall.b.y - wall.a.y) / L;
  let nx = -ty, ny = tx;
  if ((p.x - best.pt.x) * nx + (p.y - best.pt.y) * ny < 0) { nx = -nx; ny = -ny; }
  // keep the item on the wall
  let s = (best.pt.x - wall.a.x) * tx + (best.pt.y - wall.a.y) * ty;
  if (L > w) s = Math.max(w / 2, Math.min(L - w / 2, s));
  const off = wall.thickness / 2 + d / 2 + 0.005;
  const x = wall.a.x + tx * s + nx * off;
  const y = wall.a.y + ty * s + ny * off;
  const rot = Math.round((Math.atan2(-nx, ny) * 180) / Math.PI * 10) / 10;
  return { x: +x.toFixed(3), y: +y.toFixed(3), rot: ((rot % 360) + 360) % 360 };
}
