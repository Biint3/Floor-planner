// Where a home stands: the surroundings shown outside it in 3D (scenery.ts). Kept with the design, so everybody who
// opens it sees the same place. A design without one stands on an open lawn.

import { bboxOf, lerp, pointInPoly, wallNormal, type Floor, type Project, type Pt } from './model';
import { isGlazed } from './joinery';
import { footprintPolygon } from './rooms';
import { apertures } from './sun';

export type Place = 'lawn' | 'lake' | 'pond' | 'block' | 'garden' | 'coast' | 'forest' | 'mountains';
export interface HomeLocation {
  place: Place;
  /** The side of the plan that looks out to the view (0 down, 1 right, 2 up, 3 left), before `turn`. Picked from the
   *  windows and doors with the place, and kept: a home doesn't turn on its plot when a window is changed later. */
  side?: number;
  /** Turns the surroundings by this many quarter turns from that side. */
  turn?: number;
  /** Apartment block: the floor the home is on (0 = ground floor), and how many floors the block has. */
  storey?: number;
  storeys?: number;
}

export const PLACES: { id: Place; label: string; hint: string }[] = [
  { id: 'lawn', label: 'Open lawn', hint: 'Grass all around, trees far away' },
  { id: 'lake', label: 'By a lake', hint: 'On a headland in a lake, with forest and hills' },
  { id: 'pond', label: 'Pond and stream', hint: 'A lawn with a pond, a stream and a wooden bridge, in the forest' },
  { id: 'block', label: 'Apartment block', hint: 'One of the flats in a larger building in the city' },
  { id: 'garden', label: 'Villa street', hint: 'A garden with hedges on a street of houses' },
  { id: 'coast', label: 'By the sea', hint: 'In the dunes above a beach' },
  { id: 'forest', label: 'In the forest', hint: 'A clearing among tall trees' },
  { id: 'mountains', label: 'Mountains', hint: 'An alpine meadow below the peaks' },
];

/** A design can come from somebody else: anything unknown is the open lawn. */
export const placeOf = (p: Project): Place => PLACES.find((x) => x.id === p.location?.place)?.id ?? 'lawn';

const whole = (v: unknown, lo: number, hi: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : or);
export const MAX_STOREYS = 16;

/** The floor in an address such as "Ådalsvej 65, 2. mf" or "Damhus Boulevard 1, st. th.", or in a floor's name ("3. sal"). */
export function storeyIn(text: string): number | null {
  if (/(?:^|,)\s*(?:st|stuen)\b/i.test(text)) return 0;
  const m = /(?:^|,)\s*(\d{1,2})\s*\.\s*(?:sal\b|tv\b|th\b|mf\b|\d|,|$)/i.exec(text) ?? /^(\d{1,2})(?:st|nd|rd|th) floor/i.exec(text);
  return m ? Math.min(MAX_STOREYS - 1, +m[1]) : null;
}

/** Which floor of the block the home's lowest floor is, and the number of floors in all. */
export function blockOf(p: Project): { storey: number; storeys: number } {
  const n = p.floors.length, l = p.location;
  const storey = whole(l?.storey, 0, MAX_STOREYS - n, Math.min(MAX_STOREYS - n, storeyIn(p.name) ?? storeyIn(p.floors[0]?.name ?? '') ?? 2));
  // a sloped ceiling means the roof is right above
  const attic = p.floors.some((f) => f.walls.some((w) => w.slope));
  return { storey, storeys: whole(l?.storeys, storey + n, MAX_STOREYS, attic ? storey + n : Math.min(MAX_STOREYS, Math.max(5, storey + n + 1))) };
}

// ------------------------------------------------------------------ which way it faces

const AXES: Pt[] = [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 }];
const nearest = (v: Pt) => AXES.reduce((b, a, i) => (a.x * v.x + a.y * v.y > AXES[b].x * v.x + AXES[b].y * v.y + 1e-9 ? i : b), 0);

/** The side most of the windows look out to: the living room's and those to a balcony count most. */
export function viewSide(f: Floor): number {
  const sum = [0, 0, 0, 0];
  for (const a of apertures(f)) {
    const r = f.rooms.find((x) => x.id === a.roomId);
    sum[nearest(a.normal)] += a.width * (r?.type === 'living' ? 2 : r?.type === 'bath' || r?.type === 'toilet' ? 0.4 : 1) * (a.kind === 'window' ? 1 : 1.5);
  }
  return sum.indexOf(Math.max(...sum));
}

/** The side a home gets by itself in a place: a villa has its front door to the street, the other places their windows to the view. */
export function pickSide(f: Floor, place: Place): number {
  return place === 'garden' ? (entrances(f, footprintPolygon(f))[0]?.side ?? (viewSide(f) + 2) % 4) : viewSide(f);
}

/** The side that looks out to the view, as the surroundings are drawn. */
export function facing(p: Project): number {
  const side = p.location?.side, turn = whole(p.location?.turn, 0, 3, 0);
  return ((typeof side === 'number' && Number.isInteger(side) && side >= 0 && side < 4 ? side : pickSide(p.floors[0], placeOf(p))) + turn) % 4;
}

/** Keeps the side of a design saved before sides were kept, ahead of the first change to it. */
export function keepSide(p: Project) {
  if (p.location && p.location.side == null && p.floors[0]) p.location.side = pickSide(p.floors[0], placeOf(p));
}

export interface Entrance { at: Pt; side: number; width: number }
/** The doors to the outside: where, and the side they face. The front door first. */
export function entrances(f: Floor, foot: Pt[] | null): Entrance[] {
  if (!foot) return [];
  const out: (Entrance & { rank: number })[] = [];
  for (const o of f.openings) {
    if (o.kind === 'window' || o.kind === 'gap') continue;
    const w = f.walls.find((x) => x.id === o.wallId);
    if (!w || w.rail) continue;
    const p = lerp(w.a, w.b, o.t), n = wallNormal(w), k = w.thickness / 2 + 0.2;
    const outside = ([1, -1] as const).filter((s) => !pointInPoly({ x: p.x + n.x * k * s, y: p.y + n.y * k * s }, foot));
    if (outside.length !== 1) continue;
    const s = outside[0], room = f.rooms.find((r) => pointInPoly({ x: p.x - n.x * k * s, y: p.y - n.y * k * s }, r.poly));
    const deck = f.rooms.some((r) => r.type === 'deck' && pointInPoly({ x: p.x + n.x * k * s, y: p.y + n.y * k * s }, r.poly));
    if (deck) continue; // leads to a balcony or terrace
    const rank = (room?.type === 'entry' ? 4 : room?.type === 'hall' ? 3 : 0) + (o.kind === 'door' ? 2 : 0) - (isGlazed(o) ? 1.5 : 0);
    out.push({ at: { x: p.x + (n.x * s * w.thickness) / 2, y: p.y + (n.y * s * w.thickness) / 2 }, side: nearest({ x: n.x * s, y: n.y * s }), width: o.width, rank });
  }
  return out.sort((a, b) => b.rank - a.rank);
}

/** The home's surroundings are made in a frame of their own: the middle of the home is at 0,0 and +z is the side `side`. */
export class Frame {
  readonly z: Pt; readonly x: Pt; readonly c: Pt;
  readonly angle: number;
  constructor(foot: Pt[], side: number) {
    const b = bboxOf(foot), v = AXES[((side % 4) + 4) % 4];
    this.c = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
    this.z = v; this.x = { x: v.y, y: -v.x };
    this.angle = Math.atan2(v.x, v.y);
  }
  in(p: Pt): Pt { const dx = p.x - this.c.x, dy = p.y - this.c.y; return { x: dx * this.x.x + dy * this.x.y, y: dx * this.z.x + dy * this.z.y }; }
  out(p: Pt): Pt { return { x: this.c.x + p.x * this.x.x + p.y * this.z.x, y: this.c.y + p.x * this.x.y + p.y * this.z.y }; }
}
