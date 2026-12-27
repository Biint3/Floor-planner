// Putting a new piece from the furniture list in a home: at a point of the plan, or in 3D where the pointer aims.

import { aimAt, type Sight } from './arrange';
import { bikeFootprint, isBike, myBike } from './bikes';
import { spotFor } from './clipboard';
import { WallStop, wallsStop } from './collide';
import { isDressing } from './curtains';
import { DEF } from './furniture';
import { putNew } from './hob';
import { isMachine, machineFor, machineHeight } from './laundry';
import { pointInPoly, polyMiddle, uid, type Floor, type Furniture, type Pt } from './model';
import { noteUsed } from './shelves';
import { tall } from './unpack';

const snap = (v: number, step: number) => Math.round(v / step) * step;

/** A piece as it would be put down at `p`: at its real size, and against the wall or in the row it belongs to. */
export function newPiece(f: Floor, kind: string, bikeId: string | undefined, p: Pt): Furniture | null {
  const def = DEF[kind];
  if (!def) return null;
  const step = def.onTop ? 0.01 : 0.05;
  const item: Furniture = { id: uid('f'), kind: def.kind, x: snap(p.x, step), y: snap(p.y, step), w: def.w, d: def.d, rot: 0 };
  if (isBike(def.kind)) {
    const mb = myBike(bikeId);
    item.mount = 'floor';
    if (mb) { item.bikeId = mb.id; item.name = mb.name; item.color = mb.color; }
    Object.assign(item, bikeFootprint(def.kind, 'floor', item.bikeId));
  }
  return Object.assign(item, spotFor(f, item, p));
}

/** Adds it to the floor, as part of a change. */
export function addPiece(f: Floor, item: Furniture) {
  noteUsed(item.kind, item.bikeId);
  f.furniture.push(item);
  putNew(f, item);
}

/** What the pointer meets first on a wall: how far along the line of sight (as a share of its direction), the point there,
 *  and the way the wall faces. */
export interface OnWall { t: number; p: Pt; n: Pt }

/** The piece as it would stand where the pointer aims in 3D, or null when it can't go there. Free-standing pieces turn
 *  their front to the eye and stay clear of the walls. `outside`: it may also stand where there is no room. */
export function pieceAt(f: Floor, kind: string, bikeId: string | undefined, sight: Sight, wall: OnWall | null, outside = false): Furniture | null {
  const def = DEF[kind];
  if (!def) return null;
  const at = (t: number): Pt => ({ x: sight.x + sight.dx * t, y: sight.y + sight.dy * t });
  if (def.onTop) {
    const item = newPiece(f, kind, bikeId, at(0))!, h = tall(item), middle = { x: 0, y: 0, up: 0 };
    let s = aimAt(f, item, sight, middle, h);
    // it faces the way the piece it stands on does
    if (s?.on) { item.rot = s.on.rot; s = aimAt(f, item, sight, middle, h) ?? s; }
    // not through a wall
    if (!s || (wall && !s.on && (s.z - sight.up) / sight.du > wall.t)) return null;
    return Object.assign(item, { x: s.x, y: s.y, z: s.z });
  }
  // a washer or dryer goes on another one whose top is aimed at
  if (isMachine(kind) && sight.du < 0) {
    const t = (machineHeight({ kind }) - sight.up) / sight.du, item = newPiece(f, kind, bikeId, at(t))!, low = t > 0 && (!wall || t < wall.t) ? machineFor(f, item, at(t)) : null;
    if (low) return Object.assign(item, { x: low.x, y: low.y, rot: low.rot, z: machineHeight(low) });
  }
  // lamps are aimed at the ceiling, everything else at the floor
  const level = def.ceiling && sight.du > 0 ? f.height : 0, reach = (level - sight.up) / sight.du, onFloor = Number.isFinite(reach) && reach > 0;
  const hitsWall = wall && (!onFloor || wall.t < reach);
  if (!onFloor && !hitsWall) return null;
  // a step into the room from the face of the wall, so that it is clear which side is meant
  let p = hitsWall ? { x: wall.p.x + wall.n.x * 0.02, y: wall.p.y + wall.n.y * 0.02 } : at(reach);
  const room = f.rooms.find((r) => r.poly.length > 2 && pointInPoly(p, r.poly));
  // outside the house it is the ground that is aimed at, which may lie lower than the floor
  if (!room && !hitsWall && !level && sight.low) { const down = sight.low(newPiece(f, kind, bikeId, p)!); if (down) p = at((down - sight.up) / sight.du); }
  // the outline of a room may run a little way from its walls
  if (!room && !outside && f.rooms.length && !(hitsWall && f.rooms.some((r) => r.poly.length > 2 && pointInPoly({ x: wall.p.x + wall.n.x * 0.2, y: wall.p.y + wall.n.y * 0.2 }, r.poly)))) return null;
  const item = newPiece(f, kind, bikeId, p)!;
  if (def.wall || isDressing(kind) || spotFor(f, item, p)) return item;
  item.rot = ((Math.round((Math.atan2(sight.dx, -sight.dy) * 2) / Math.PI) * 90) + 360) % 360;
  if (wallsStop(item)) keepClear(f, item, room ? polyMiddle(room.poly) : hitsWall ? { x: p.x + wall.n.x * 3, y: p.y + wall.n.y * 3 } : null);
  return item;
}

/** Moves a piece that is in a wall out of it, towards `mid`, and then along the wall to where it was meant to be. */
function keepClear(f: Floor, item: Furniture, mid: Pt | null) {
  const stop = new WallStop(f), to = { x: item.x, y: item.y };
  if (!mid || !stop.hits(item)) return;
  const far = Math.hypot(mid.x - to.x, mid.y - to.y), n = Math.ceil(far / 0.05);
  for (let i = 1; i <= n; i++) {
    const from = { x: to.x + ((mid.x - to.x) * i) / n, y: to.y + ((mid.y - to.y) * i) / n };
    if (stop.hits({ ...item, ...from }, -0.002)) continue;
    const r = stop.move({ ...item, ...from }, from, to);
    item.x = +r.x.toFixed(4); item.y = +r.y.toFixed(4);
    return;
  }
}

interface Spot { x: number; y: number; z: number }

/** The spot (y up) a piece is held by when it is dragged in 3D from `eye`: at or under the point it was taken hold of, low enough to be
 *  looked down on, and not so close to the eye that the piece would hardly follow. */
export function holdPoint(eye: Spot, hit: Spot, floor: number): Spot {
  const x = hit.x - eye.x, z = hit.z - eye.z, dist = Math.hypot(x, z), far = Math.max(dist, 1), k = dist > 1e-3 ? far / dist : 1;
  return { x: eye.x + x * k, y: Math.max(floor, Math.min(hit.y, eye.y - far * 0.35)), z: eye.z + z * k };
}
