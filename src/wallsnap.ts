import type { WallStop } from './collide';
import type { Floor, Furniture, Pt } from './model';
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

/** How close (m) a piece that belongs against a wall has to come before it goes there. */
const PULL = 0.25;

/**
 * Where a piece that stands with its back to a wall (`against` in the catalogue) goes when it is
 * near one: turned to it, against it, and shifted along it out of a corner. Null when no wall is
 * close or it does not fit there. `placing`: it is not in the plan yet, so `b` is just the pointer.
 */
export function backToWall(f: Floor, stop: WallStop, b: Pick<Furniture, 'x' | 'y' | 'w' | 'd' | 'rot'>, placing = false): { x: number; y: number; rot: number } | null {
  const ws = wallSnap(f, b, b.w, b.d, placing ? 0.9 : Math.max(b.w, b.d) / 2 + PULL);
  if (!ws) return null;
  const a = (ws.rot * Math.PI) / 180, t = { x: Math.cos(a), y: Math.sin(a) };
  if (!placing) {
    // the free space between the wall and the piece as it is turned now
    const turn = ((b.rot - ws.rot) * Math.PI) / 180;
    const half = (b.w * Math.abs(Math.sin(turn)) + b.d * Math.abs(Math.cos(turn))) / 2;
    if ((b.x - ws.x) * -t.y + (b.y - ws.y) * t.x + b.d / 2 - half > PULL) return null;
  }
  for (let i = 0; i <= 80; i++) {
    const s = Math.ceil(i / 2) * (i % 2 ? 0.01 : -0.01);
    const at = { x: +(ws.x + t.x * s).toFixed(3), y: +(ws.y + t.y * s).toFixed(3), rot: ws.rot };
    if (!stop.hits({ ...at, w: b.w, d: b.d })) return at;
  }
  return null;
}
