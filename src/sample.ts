import { DEF } from './furniture';
import {
  dist, emptyFloor, uid,
  type Floor, type Furniture, type OpeningKind, type Project, type Pt, type Room, type RoomType, type Wall,
} from './model';

const EXT = 0.3;
const INT = 0.12;

function wall(f: Floor, ax: number, ay: number, bx: number, by: number, thickness = INT, exterior = false): Wall {
  const w: Wall = { id: uid('w'), a: { x: ax, y: ay }, b: { x: bx, y: by }, thickness, exterior };
  f.walls.push(w);
  return w;
}

function open(f: Floor, w: Wall, at: Pt, width: number, kind: OpeningKind, extra: Partial<{ hinge: 'a' | 'b'; side: 1 | -1; sill: number; height: number }> = {}) {
  const t = dist(w.a, at) / dist(w.a, w.b);
  f.openings.push({ id: uid('o'), wallId: w.id, t, width, kind, ...extra });
}

function room(f: Floor, name: string, type: RoomType, pts: [number, number][]): Room {
  const r: Room = { id: uid('r'), name, type, poly: pts.map(([x, y]) => ({ x, y })) };
  f.rooms.push(r);
  return r;
}

function rect(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

function fu(f: Floor, kind: string, x: number, y: number, rot = 0, w?: number, d?: number): Furniture {
  const def = DEF[kind];
  const item: Furniture = { id: uid('f'), kind, x, y, rot, w: w ?? def.w, d: d ?? def.d };
  f.furniture.push(item);
  return item;
}

export function sampleProject(): Project {
  const g = emptyFloor('Ground');
  // Exterior shell 12 × 8 m
  const top = wall(g, 0, 0, 12, 0, EXT, true);
  const right = wall(g, 12, 0, 12, 8, EXT, true);
  const bottom = wall(g, 12, 8, 0, 8, EXT, true);
  const left = wall(g, 0, 8, 0, 0, EXT, true);
  // Stair annex
  const annexTop = wall(g, 0, 3.4, -2.15, 3.4, EXT, true);
  const annexLeft = wall(g, -2.15, 3.4, -2.15, 8, EXT, true);
  wall(g, -2.15, 8, 0, 8, EXT, true);
  // Bedroom wing
  const b1West = wall(g, 7, 0, 7, 3.15);
  const b1South = wall(g, 7, 3.15, 12, 3.15);
  const bathWest = wall(g, 8.7, 3.15, 8.7, 5.0);
  const b2North = wall(g, 7, 5.0, 12, 5.0);
  wall(g, 7, 5.0, 7, 8);
  void b1West; void annexTop;

  // Windows
  open(g, top, { x: 2.0, y: 0 }, 1.4, 'window', { sill: 1.0, height: 1.1 });
  open(g, top, { x: 5.4, y: 0 }, 1.8, 'window', { sill: 0.3, height: 1.8 });
  open(g, top, { x: 9.5, y: 0 }, 1.6, 'window', { sill: 0.9, height: 1.2 });
  open(g, right, { x: 12, y: 1.6 }, 1.2, 'window', { sill: 0.9, height: 1.2 });
  open(g, right, { x: 12, y: 4.08 }, 0.6, 'window', { sill: 1.4, height: 0.6 });
  open(g, right, { x: 12, y: 6.5 }, 1.2, 'window', { sill: 0.9, height: 1.2 });
  open(g, bottom, { x: 9.5, y: 8 }, 1.6, 'window', { sill: 0.9, height: 1.2 });
  open(g, bottom, { x: 3.0, y: 8 }, 2.2, 'window', { sill: 0.3, height: 1.8 });
  open(g, annexLeft, { x: -2.15, y: 5.8 }, 1.0, 'window', { sill: 1.0, height: 1.0 });
  // Doors
  open(g, bottom, { x: 6.2, y: 8 }, 1.0, 'door', { hinge: 'a', side: -1 });
  open(g, left, { x: 0, y: 1.6 }, 1.8, 'slider');
  open(g, left, { x: 0, y: 6.2 }, 1.0, 'gap');
  open(g, b1South, { x: 7.75, y: 3.15 }, 0.85, 'door', { hinge: 'a', side: -1 });
  open(g, b2North, { x: 7.75, y: 5.0 }, 0.85, 'door', { hinge: 'a', side: 1 });
  open(g, bathWest, { x: 8.7, y: 4.08 }, 0.8, 'door', { hinge: 'a', side: 1 });

  // Rooms
  room(g, 'Kitchen', 'kitchen', rect(0.15, 0.15, 4.0, 3.2));
  room(g, 'Dining', 'dining', rect(4.0, 0.15, 6.94, 3.2));
  room(g, 'Living room', 'living', rect(0.15, 3.2, 5.2, 7.85));
  room(g, 'Entry', 'entry', [[5.2, 3.2], [8.64, 3.2], [8.64, 4.94], [6.94, 4.94], [6.94, 7.85], [5.2, 7.85]]);
  room(g, 'Bedroom 1', 'bedroom', rect(7.06, 0.15, 11.85, 3.09));
  room(g, 'Bath', 'bath', rect(8.76, 3.21, 11.85, 4.94));
  room(g, 'Bedroom 2', 'bedroom', rect(7.06, 5.06, 11.85, 7.85));
  room(g, 'Deck', 'deck', rect(-2.15, 0, -0.15, 3.25));
  room(g, 'Stairs', 'stairs', rect(-2.0, 3.55, -0.15, 7.85));

  // Furniture
  fu(g, 'kitchen-run', 1.95, 0.46, 0, 3.4);
  fu(g, 'fridge', 3.95, 0.48, 0);
  fu(g, 'island', 2.1, 2.05, 0, 2.2, 0.9);
  fu(g, 'stool', 1.4, 2.85); fu(g, 'stool', 2.1, 2.85); fu(g, 'stool', 2.8, 2.85);
  fu(g, 'dining-table', 5.45, 1.8, 90, 1.9, 0.95);
  fu(g, 'plant', 6.55, 0.6);
  fu(g, 'plant', 0.6, 3.75);
  fu(g, 'rug-round', 2.6, 5.4, 0, 2.2, 2.2);
  fu(g, 'sofa', 4.55, 5.4, 90);
  fu(g, 'armchair', 1.5, 4.4, -35);
  fu(g, 'coffee-round', 2.6, 5.4);
  fu(g, 'tv-unit', 0.4, 5.6, -90, 1.6);
  fu(g, 'bed-double', 10.85, 1.62, 90);
  fu(g, 'nightstand', 11.6, 0.5, 90); fu(g, 'nightstand', 11.6, 2.74, 90);
  fu(g, 'wardrobe', 7.36, 1.75, -90, 1.6);
  fu(g, 'toilet', 9.3, 3.54, 0);
  fu(g, 'vanity', 10.1, 4.69, 180);
  fu(g, 'shower', 11.4, 4.08, 90, 0.9, 0.9);
  fu(g, 'bed-double', 10.85, 6.45, 90);
  fu(g, 'nightstand', 11.6, 5.33, 90); fu(g, 'nightstand', 11.6, 7.57, 90);
  fu(g, 'wardrobe', 7.36, 6.55, -90, 1.6);
  fu(g, 'stairs', -1.45, 5.95, 180, 1.0, 3.2);
  fu(g, 'plant', -0.55, 4.0);
  fu(g, 'coffee-round', -1.05, 1.4, 0, 0.75, 0.75);
  fu(g, 'chair', -1.05, 0.75, 0); fu(g, 'chair', -1.05, 2.05, 180);
  fu(g, 'plant', -1.75, 0.5);

  // Upper floor
  const u = emptyFloor('Upper');
  wall(u, 0, 0, 7, 0, EXT, true);
  const uRight = wall(u, 7, 0, 7, 8, EXT, true);
  const uBottom = wall(u, 7, 8, -2.15, 8, EXT, true);
  wall(u, -2.15, 8, -2.15, 3.4, EXT, true);
  wall(u, -2.15, 3.4, 0, 3.4, EXT, true);
  const uLeft = wall(u, 0, 3.4, 0, 0, EXT, true);
  const b3s = wall(u, 0, 3.9, 4.2, 3.9);
  const bathW = wall(u, 4.2, 0, 4.2, 2.7);
  const bathS = wall(u, 4.2, 2.7, 7, 2.7);
  wall(u, 4.2, 2.7, 4.2, 3.9);
  wall(u, 0, 3.4, 0, 3.9);
  const uTop = u.walls[0];
  open(u, uTop, { x: 2.1, y: 0 }, 1.6, 'window', { sill: 0.9, height: 1.2 });
  open(u, uTop, { x: 5.6, y: 0 }, 0.8, 'window', { sill: 1.3, height: 0.7 });
  open(u, uLeft, { x: 0, y: 1.9 }, 1.0, 'window', { sill: 0.9, height: 1.2 });
  open(u, uRight, { x: 7, y: 5.4 }, 1.6, 'window', { sill: 0.9, height: 1.2 });
  open(u, uBottom, { x: 3.0, y: 8 }, 2.4, 'window', { sill: 0.3, height: 1.8 });
  open(u, b3s, { x: 3.4, y: 3.9 }, 0.85, 'door', { hinge: 'b', side: 1 });
  open(u, bathS, { x: 5.0, y: 2.7 }, 0.8, 'door', { hinge: 'a', side: -1 });
  void bathW;
  room(u, 'Bedroom 3', 'bedroom', rect(0.15, 0.15, 4.14, 3.84));
  room(u, 'Bath 2', 'bath', rect(4.26, 0.15, 6.85, 2.64));
  room(u, 'Loft', 'living', [[0.15, 3.96], [4.26, 3.96], [4.26, 2.76], [6.85, 2.76], [6.85, 7.85], [0.15, 7.85]]);
  room(u, 'Landing', 'hall', rect(-2.0, 3.55, 0.15, 7.85));
  fu(u, 'bed-double', 2.1, 1.15, 0);
  fu(u, 'nightstand', 0.95, 0.38, 0); fu(u, 'nightstand', 3.25, 0.38, 0);
  fu(u, 'desk', 3.4, 3.4, 180, 1.2, 0.6);
  fu(u, 'bathtub', 5.95, 0.55, 0);
  fu(u, 'toilet', 4.65, 1.6, -90 + 180);
  fu(u, 'vanity', 6.5, 1.95, 90);
  fu(u, 'stairs', -1.45, 5.95, 180, 1.0, 3.2);
  fu(u, 'sofa', 3.4, 7.35, 180, 2.4);
  fu(u, 'coffee-table', 3.4, 6.3);
  fu(u, 'rug', 3.4, 6.2, 0, 2.6, 1.8);
  fu(u, 'bookshelf', 6.65, 4.2, 90, 1.4);
  fu(u, 'armchair', 5.6, 5.4, 60);
  fu(u, 'plant', 0.55, 7.4);

  return {
    id: uid('proj'), name: 'Garden House', floors: [g, u],
    facade: 'white', roof: 'gable', roofPitch: 30, updated: Date.now(),
  };
}
