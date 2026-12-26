// The other buildings on the plot of a home: a warehouse, a garage, a guest house. Each has floors, walls and a look of
// its own, and a place on the land. They are kept in the design (`Project.buildings`), so they come along with its
// variants, its undo steps and its sync. One building is picked at a time: `seenFrom` shows the design as that
// building has it, so that everything that edits or draws "the home" works on it without knowing of the others.

import { facing, Frame, keepSide, placeOf } from './locations';
import { bboxOf, projectOnSegment, SLAB, standing, uid, wallsBBox, type BBox, type Building, type BuildingKey, type Floor, type Furniture, type Opening, type Project, type Pt } from './model';
import { detectRooms, footprintPolygon } from './rooms';

const KEYS = new Set<string | symbol>(['floors', 'facade', 'roof', 'roofPitch', 'roofCover', 'roofInside', 'lowRoof', 'raised'] satisfies BuildingKey[]);

export const buildingOf = (p: Project, id: string | null): Building | null => (id && p.buildings?.find((b) => b.id === id)) || null;
/** What the home itself is called among its buildings. */
export const HOME_NAME = 'House';
export const nameOf = (p: Project, id: string | null) => buildingOf(p, id)?.name ?? HOME_NAME;
/** A flat in a block has no plot to build on. */
export const hasPlot = (p: Project) => placeOf(p) !== 'block';

const views = new WeakMap<Building, { p: Project; view: Project }>();
/** The design as one of its other buildings has it: that building's floors, facade and roof in place of the home's, and
 *  north as it lies in that building's plan. Reading and writing both go to where the value is kept. */
export function seenFrom(p: Project, id: string | null): Project {
  const b = buildingOf(p, id);
  if (!b) return p;
  const kept = views.get(b);
  if (kept?.p === p) return kept.view;
  const at = (k: string | symbol): object => (KEYS.has(k) ? b : p), round = (d: number) => ((Math.round(d) % 360) + 360) % 360;
  const view = new Proxy(p, {
    get: (_, k) => (k === 'north' && p.north != null ? round(p.north - turnOf(p, b)) : Reflect.get(at(k), k)),
    set: (_, k, v) => Reflect.set(at(k), k, k === 'north' && typeof v === 'number' ? round(v + turnOf(p, b)) : v),
    has: (_, k) => Reflect.has(at(k), k),
    deleteProperty: (_, k) => Reflect.deleteProperty(at(k), k),
    ownKeys: () => [...Reflect.ownKeys(p).filter((k) => !KEYS.has(k)), ...Reflect.ownKeys(b).filter((k) => KEYS.has(k))],
    getOwnPropertyDescriptor: (_, k) => { const d = Reflect.getOwnPropertyDescriptor(at(k), k); return d && { ...d, configurable: true }; },
  });
  views.set(b, { p, view });
  return view;
}

// ------------------------------------------------------------------ where they stand

/** The frame the land is laid out in, around the home. */
export function landOf(p: Project): Frame {
  const f = p.floors[0];
  return new Frame((f && footprintPolygon(f)) ?? [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 6 }, { x: 0, y: 6 }], facing(p));
}
const spin = (q: Pt, deg: number): Pt => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { x: q.x * c - q.y * s, y: q.x * s + q.y * c }; };
/** From the plan of a building to the land and back. */
export const toLand = (b: Building, q: Pt): Pt => { const r = spin(q, b.turn); return { x: b.at.x + r.x, y: b.at.y + r.y }; };
export const fromLand = (b: Building, q: Pt): Pt => spin({ x: q.x - b.at.x, y: q.y - b.at.y }, -b.turn);
/** How far the plan of a building is turned from the plan of the home (degrees, clockwise). */
export const turnOf = (p: Project, b: Building) => b.turn - facing(p) * 90;

/** From the plan of one building (null: the home) to that of another. */
export function between(p: Project, from: string | null, to: string | null): (q: Pt) => Pt {
  const land = landOf(p), a = buildingOf(p, from), b = buildingOf(p, to);
  return (q) => { const l = a ? toLand(a, q) : land.in(q); return b ? fromLand(b, l) : land.out(l); };
}

/** The outline on the ground, terraces apart. */
export function outlineOf(f: Floor | undefined): { foot: Pt[] | null; decks: Pt[][] } {
  if (!f) return { foot: null, decks: [] };
  return { foot: footprintPolygon(f), decks: f.rooms.filter((r) => r.type === 'deck' && r.poly.length > 2).map((r) => r.poly) };
}
/** The box around everything a building has, in its own plan. */
export function boxOf(floors: Floor[]): BBox {
  const pts: Pt[] = [];
  for (const f of floors) { const b = wallsBBox(f); if (b) pts.push({ x: b.minX, y: b.minY }, { x: b.maxX, y: b.maxY }); for (const r of f.rooms) pts.push(...r.poly); }
  return pts.length ? bboxOf(pts) : { minX: -2, minY: -2, maxX: 2, maxY: 2 };
}
export const cornersOf = (b: BBox): Pt[] => [{ x: b.minX, y: b.minY }, { x: b.maxX, y: b.minY }, { x: b.maxX, y: b.maxY }, { x: b.minX, y: b.maxY }];
/** Up to the top of the walls. */
export const heightOf = (floors: Floor[]) => floors.reduce((h, f) => h + f.height + SLAB, -SLAB);
/** Distance from a point to an outline, 0 inside it. */
export function away(q: Pt, poly: Pt[], inside: boolean): number {
  return inside ? 0 : Math.min(...poly.map((a, i) => projectOnSegment(q, a, poly[(i + 1) % poly.length]).d));
}
const apart = (a: Pt[], b: Pt[]) => {
  // two boxes, turned: apart if some side of one has all of the other beyond it
  const clear = (p: Pt[], q: Pt[]) => p.some((s, i) => { const e = p[(i + 1) % p.length], n = { x: e.y - s.y, y: s.x - e.x }, l = Math.hypot(n.x, n.y) || 1; return q.every((v) => ((v.x - s.x) * n.x + (v.y - s.y) * n.y) / l > 1.2); });
  return clear(a, b) || clear(b, a);
};
/** Whether something with these corners (on the land) stands clear of the home and the other buildings. */
export function isClear(p: Project, corners: Pt[], except: string | null = null, others = standing(p)): boolean {
  const land = landOf(p);
  return apart(cornersOf(boxOf(p.floors)).map((q) => land.in(q)), corners) &&
    others.every((b) => b.id === except || apart(cornersOf(boxOf(b.floors)).map((q) => toLand(b, q)), corners));
}
/** The home gets other surroundings: the other buildings stay where they are beside it, though the land is turned under them. */
export function keepPlaces(p: Project, change: () => void) {
  const before = landOf(p), at = (p.buildings ?? []).map((b) => ({ b, q: before.out(b.at), turn: turnOf(p, b) }));
  change();
  const after = landOf(p);
  for (const { b, q, turn } of at) { b.at = tidy(after.in(q)); b.turn = degrees(turn + turnOf(p, { ...b, turn: 0 }) * -1); }
}
export const tidy = (q: Pt): Pt => ({ x: +q.x.toFixed(2), y: +q.y.toFixed(2) });
export const degrees = (d: number) => ((Math.round(d * 10) / 10) % 360 + 360) % 360;

// ------------------------------------------------------------------ new ones

export type Kind = 'warehouse' | 'garage' | 'guest' | 'sauna' | 'shed' | 'empty';
type Plan = Pick<Building, BuildingKey>;
const door = (wallId: string, t: number, width: number, o: Partial<Opening> = {}): Opening => ({ id: uid('o'), wallId, t, width, kind: 'door', hinge: 'a', side: 1, ...o });
const window_ = (wallId: string, t: number, width: number, height: number, sill: number, style = 'bars'): Opening => ({ id: uid('o'), wallId, t, width, kind: 'window', height, sill, style });
const piece = (kind: string, x: number, y: number, w: number, d: number, rot = 0, o: Partial<Furniture> = {}): Furniture => ({ id: uid('f'), kind, x, y, w, d, rot, ...o });

/** Four outside walls, `w` by `d` metres over the outside, around 0,0: 0 at the top of the plan, then clockwise. */
function walls(w: number, d: number, height: number, t = 0.15): Floor {
  const x = (w - t) / 2, y = (d - t) / 2, c = [{ x: -x, y: -y }, { x, y: -y }, { x, y }, { x: -x, y }];
  return { id: uid('floor'), name: 'Ground', height, openings: [], rooms: [], furniture: [], walls: c.map((a, i) => ({ id: uid('w'), a: { ...a }, b: { ...c[(i + 1) % 4] }, thickness: t, exterior: true })) };
}
/** The rooms between the walls, from left to right. */
function rooms(f: Floor, ...names: [string, Floor['rooms'][number]['type']][]) {
  const polys = detectRooms(f, 0.5).sort((a, b) => bboxOf(a).minX - bboxOf(b).minX);
  f.rooms.push(...polys.map((poly, i) => ({ id: uid('r'), name: names[i]?.[0] ?? `Room ${i + 1}`, type: names[i]?.[1] ?? ('other' as const), poly })));
}
const partition = (f: Floor, x: number, d: number, t = 0.1) => { const id = uid('w'); f.walls.push({ id, a: { x, y: -(d - 0.15) / 2 }, b: { x, y: (d - 0.15) / 2 }, thickness: t }); return id; };

export const KINDS: { id: Kind; label: string; hint: string; make: () => Plan }[] = [
  { id: 'warehouse', label: 'Warehouse', hint: '6 × 5 m, one room with a wide double door', make: () => {
    const f = walls(6, 5, 2.7), [n, e, , w] = f.walls;
    f.openings.push(door(w.id, 0.5, 2.2, { kind: 'double', style: 'planks', mat: 'paint', color: '#6e2a20', height: 2.3, side: -1 }), window_(n.id, 0.5, 1, 0.7, 1.3), window_(e.id, 0.5, 1, 0.7, 1.3));
    rooms(f, ['Warehouse', 'storage']);
    f.rooms[0].paint = 'panel';
    f.rooms[0].floor = 'concrete';
    return { floors: [f], facade: 'redwood', roof: 'gable', roofPitch: 35, roofCover: 'red' };
  } },
  { id: 'garage', label: 'Garage', hint: '4 × 6.5 m, for one car', make: () => {
    const f = walls(6.5, 4, 2.6), [n, , s, w] = f.walls;
    f.openings.push(door(w.id, 0.5, 2.5, { kind: 'double', style: 'planks', mat: 'paint', color: '#34373a', height: 2.2, side: -1 }), door(s.id, 0.2, 0.9), window_(n.id, 0.5, 1.2, 0.7, 1.3, 'casement'));
    rooms(f, ['Garage', 'garage']);
    f.rooms[0].paint = 'panel-pure';
    f.furniture.push(piece('car', -0.4, -0.35, 1.85, 4.5, 270));
    return { floors: [f], facade: 'blackwood', roof: 'gable', roofPitch: 25, roofCover: 'black' };
  } },
  { id: 'guest', label: 'Guest house', hint: '7 × 5 m, one room and a bathroom', make: () => {
    const f = walls(7, 5, 2.6), [n, e, s] = f.walls, p = partition(f, 1.45, 5);
    f.openings.push({ ...door(s.id, 0.56, 2.4), kind: 'slider' }, door(s.id, 0.9, 0.9), window_(n.id, 0.3, 1.2, 1.2, 0.9, 'casement'), window_(e.id, 0.4, 0.6, 0.6, 1.5, 'casement'), door(p, 0.75, 0.8));
    rooms(f, ['Guest room', 'bedroom'], ['Bath', 'bath']);
    f.furniture.push(piece('bed-double', -2.3, -0.4, 1.6, 2, 270), piece('nightstand', -3.1, 0.75, 0.45, 0.4, 270), piece('wardrobe', 0.6, -2.12, 1.4, 0.6), piece('dining-round', 0, 1.1, 0.9, 0.9), piece('shower', 2.92, -1.87, 0.9, 0.9), piece('toilet', 1.95, -2.02, 0.4, 0.65), piece('vanity', 3.1, 0.1, 0.8, 0.48, 90));
    return { floors: [f], facade: 'blackwood', roof: 'gable', roofPitch: 40, roofCover: 'black' };
  } },
  { id: 'sauna', label: 'Sauna cabin', hint: '4.5 × 2.8 m, with a room to change and a deck', make: () => {
    const f = walls(4.5, 2.8, 2.3), [, , s] = f.walls, p = partition(f, 0.05, 2.8);
    f.openings.push(door(s.id, 0.7, 0.9, { style: 'half' }), window_(s.id, 0.24, 1, 0.9, 1, 'fixed'), door(p, 0.68, 0.7, { style: 'glazed' }));
    rooms(f, ['Changing room', 'other'], ['Sauna', 'other']);
    for (const r of f.rooms) r.paint = 'panel';
    f.rooms.push({ id: uid('r'), name: 'Deck', type: 'deck', poly: [{ x: -2.25, y: 1.4 }, { x: 2.25, y: 1.4 }, { x: 2.25, y: 3 }, { x: -2.25, y: 3 }] });
    f.furniture.push(piece('sauna-bench', 1.1, -0.8, 1.98, 0.88), piece('sauna-stove', 1.78, 0.95, 0.46, 0.5, 180), piece('dining-bench', -1.1, -1.05, 1.4, 0.35));
    return { floors: [f], facade: 'logs', roof: 'gable', roofPitch: 30, roofCover: 'wood' };
  } },
  { id: 'shed', label: 'Garden shed', hint: '3 × 2.4 m, for tools and bikes', make: () => {
    const f = walls(3, 2.4, 2.3), [, e, s] = f.walls;
    f.openings.push(door(s.id, 0.5, 1.3, { kind: 'double', style: 'planks', mat: 'paint', color: '#f3f1ec', side: -1 }), window_(e.id, 0.5, 0.7, 0.6, 1.2));
    rooms(f, ['Shed', 'storage']);
    f.rooms[0].paint = 'panel';
    return { floors: [f], facade: 'redwood', roof: 'gable', roofPitch: 30, roofCover: 'black' };
  } },
  { id: 'empty', label: 'Your own', hint: 'Four walls of 5 × 4 m to change as you like', make: () => {
    const f = walls(5, 4, 2.6), [, , s] = f.walls;
    f.openings.push(door(s.id, 0.5, 0.9));
    rooms(f, ['Room', 'other']);
    return { floors: [f], facade: 'white', roof: 'gable', roofPitch: 30 };
  } },
];

/** "Garage", "Garage 2"… */
export function freeName(p: Project, name: string): string {
  const used = new Set([HOME_NAME, ...(p.buildings ?? []).map((b) => b.name)].map((n) => n.toLowerCase()));
  let out = name;
  for (let n = 2; used.has(out.toLowerCase()); n++) out = `${name} ${n}`;
  return out;
}

/** Puts a building on the plot (to be called inside a change). */
export function addBuilding(p: Project, name: string, plan: Plan, at: { at: Pt; turn: number }): Building {
  // from now on the land may not turn by itself when a window of the home changes
  p.location ??= { place: 'lawn' };
  keepSide(p);
  const b: Building = { id: uid('b'), name: freeName(p, name), at: tidy(at.at), turn: degrees(at.turn), ...plan };
  (p.buildings ??= []).push(b);
  return b;
}
export function removeBuilding(p: Project, id: string) {
  p.buildings = p.buildings?.filter((b) => b.id !== id);
  if (!p.buildings?.length) delete p.buildings;
  setOff(p, id, false);
}
/** Leaves a building out of this variant, or takes it back in. */
export function setOff(p: Project, id: string, off: boolean) {
  if (off) (p.buildingsOff ??= {})[id] = true;
  else if (p.buildingsOff) { delete p.buildingsOff[id]; if (!Object.keys(p.buildingsOff).length) delete p.buildingsOff; }
}

/** A copy with ids of its own, so that what others do to the one never touches the other. */
export function copyOf(b: Building): Plan {
  const { id: _id, name: _name, at: _at, turn: _turn, ...plan } = JSON.parse(JSON.stringify(b)) as Building;
  const ids = new Map<string, string>();
  for (const f of plan.floors) for (const x of [f, ...f.walls, ...f.openings, ...f.rooms, ...f.furniture]) ids.set(x.id, uid(x.id.split('_')[0]));
  // a wall's paint is kept by side and room, as "+room"
  return JSON.parse(JSON.stringify(plan).replace(/"([+-]?)([^"\\]+)"/g, (all, side: string, id: string) => (ids.has(id) ? `"${side}${ids.get(id)}"` : all))) as Plan;
}

/** Where to look for a free spot: rings around the home, the side one sees first from outside first. */
export function spots(p: Project, plan: Plan, turn = 0): { at: Pt; turn: number; corners: Pt[] }[] {
  const box = boxOf(plan.floors), home = cornersOf(boxOf(p.floors)).map((q) => landOf(p).in(q)), hb = bboxOf(home), out: { at: Pt; turn: number; corners: Pt[] }[] = [];
  const size = Math.max(box.maxX - box.minX, box.maxY - box.minY) / 2;
  for (const gap of [4, 7, 11, 16, 22]) for (const a of [90, 270, 60, 300, 120, 240, 150, 210, 180, 30, 330, 0]) {
    const r = (a * Math.PI) / 180, sx = Math.sin(r), sy = Math.cos(r);
    const at = { x: (hb.minX + hb.maxX) / 2 + sx * ((hb.maxX - hb.minX) / 2 + size + gap), y: (hb.minY + hb.maxY) / 2 + sy * ((hb.maxY - hb.minY) / 2 + size + gap) };
    const b = { at, turn } as Building, corners = cornersOf(box).map((q) => toLand(b, q));
    // clear of those this variant leaves out too: they stand there in the others
    if (isClear(p, corners, null, p.buildings ?? [])) out.push({ at, turn, corners });
  }
  return out;
}
