// Core data model. All lengths are in metres. Plan coordinates: x → right, y → down.

export interface Pt { x: number; y: number }

export type RoomType =
  | 'living' | 'kitchen' | 'dining' | 'bedroom' | 'bath' | 'toilet' | 'entry'
  | 'hall' | 'utility' | 'storage' | 'office' | 'deck' | 'garage' | 'stairs' | 'other';

export const ROOM_TYPES: RoomType[] = [
  'living', 'kitchen', 'dining', 'bedroom', 'bath', 'toilet', 'entry',
  'hall', 'utility', 'storage', 'office', 'deck', 'garage', 'stairs', 'other',
];

export interface Wall {
  id: string;
  a: Pt;
  b: Pt;
  thickness: number;
  exterior?: boolean;
  /** Sloped ceiling (skråvæg) on one side: a knee wall of `knee` metres, then the ceiling rises at `pitch` degrees. */
  slope?: { side: 1 | -1; knee: number; pitch: number };
  /** Renovation: take this wall down ('light' a partition, 'bearing' a load-bearing wall that needs a beam). */
  remove?: 'light' | 'bearing';
  /** Stands as a railing of this kind instead of going up to the ceiling (balconies, terraces, stairwells). */
  rail?: Rail;
  /** Paint that differs from its room's, by side and room (see paint.ts). */
  paint?: Record<string, string>;
}

/** Vertical bars, glass panels, horizontal rails, wooden slats, or a low masonry wall. */
export type RailStyle = 'bars' | 'glass' | 'rails' | 'wood' | 'parapet';
export type RailColor = 'black' | 'white' | 'steel';
export interface Rail { style: RailStyle; height: number; /** Metal parts, black when unset. */ color?: RailColor }

export type OpeningKind = 'door' | 'double' | 'pocket' | 'barn' | 'folding' | 'slider' | 'window' | 'gap';
export type HandleMetal = 'chrome' | 'black' | 'brass';

export interface Opening {
  id: string;
  wallId: string;
  /** Position of the opening centre along the wall, 0 = a, 1 = b. */
  t: number;
  width: number;
  kind: OpeningKind;
  /** Door hinge side and swing side; for a door that slides or folds, the end it goes to and the side it stands on. */
  hinge?: 'a' | 'b';
  side?: 1 | -1;
  /** Window sill height and opening height (m). */
  sill?: number;
  height?: number;
  /** Design, finish and handle picked for it (joinery.ts); unset gives the usual one. */
  style?: string;
  mat?: Surface;
  color?: string;
  handle?: HandleMetal;
}

export interface Room {
  id: string;
  name: string;
  type: RoomType;
  poly: Pt[];
  /** Floor finish (oak, tiles…); the room type decides when unset. */
  floor?: import('./floors').FloorKind;
  /** Colour of its walls; unset: white. */
  paint?: string;
  /** Colour or boards on its ceiling (see paint.ts); unset: white. */
  ceiling?: string;
  /** Area as printed in the source brochure, for comparison. */
  listedArea?: number;
  /** What the user asked the interior designer to include (true) or leave out (false). */
  wishes?: Partial<Record<string, boolean>>;
  /** Names printed inside the room on the imported plan, with their position (m), e.g. where "Køk." sits in an open plan. */
  labels?: { name: string; x: number; y: number }[];
}

export interface Furniture {
  id: string;
  kind: string;
  x: number;
  y: number;
  w: number;
  d: number;
  /** Rotation in degrees, clockwise in plan. */
  rot: number;
  /** Height above the floor of the item's underside (wall- and ceiling-mounted items). */
  z?: number;
  /** Main colour (bike frame, etc.). */
  color?: string;
  /** What the main surface is made of, together with `color` (see looks.ts). Unset: a plain colour, as older designs have. */
  mat?: Surface;
  /** Wood finish of tables, legs and frames (set by the interior styles). */
  finish?: WoodFinish;
  /** Accent colour for cushions and throws (set by the interior styles). */
  accent?: string;
  /** How a bike is stored: on the floor, hung on the wall, or hoisted to the ceiling. */
  mount?: BikeMount;
  /** What holds a stored bike, or which kind of holder this is (HOLDERS in bikes.ts). Unset: the usual one. */
  holder?: string;
  /** Optional nickname shown in the plan, e.g. "Anna's cargo bike". */
  name?: string;
  /** Links a bike to one of the user's own bikes (sizes come from there). */
  bikeId?: string;
  /** Tables and desks: how far their chairs stand out from the edge, in metres (centre of the
   *  seat to the table edge). Below 0 they are tucked in, around 0.45 someone is sitting there. */
  chairGap?: number;
  /** Tables and desks: drawn without chairs, because those are pieces of their own now (see chairs.ts). */
  loose?: boolean;
  /** Part of the home as drawn on the imported plan (kitchen units, toilet, built-in wardrobes):
   *  the interior designer keeps it where it is and furnishes around it. */
  fixed?: boolean;
  /** Columns, stairs and pieces made to measure (see homeware.ts): how high they are (m). Unset: up to the ceiling, or as in the catalogue. */
  h?: number;
  /** Columns: with a base and a top. */
  trim?: boolean;
  stairs?: StairOpts;
  /** Curtains and blinds: how they are made and how far they are closed (see curtains.ts). */
  drape?: DrapeOpts;
  /** Projector screen: pulled down (true, the default) or rolled up into its case. Curtains: drawn (true) or open (the default).
   *  Secretary desk: its writing surface folded down (true) or closed (the default). */
  down?: boolean;
  /** Tables and shelves: without the lamps, books and vases they are shown with, so there is room for one's own. */
  bare?: boolean;
  /** Corner reading bench: with a seat cushion, back cushions, pillows and a throw on it (bench-cushions.ts). */
  cushions?: boolean;
  /** A small thing that was drawn on a table or shelf before it became an object of its own: how it is drawn (furn/objects.ts). */
  style?: string;
  /** Shown as its mirror image: what is on its left is on its right. Pieces with a left and a right version of their own
   *  (corner pieces, sofas with a chaise, stairs) change to that instead; see src/mirror.ts. */
  mirrored?: boolean;
  /** Floor area: what it is laid with (floors.ts); unset: rock tiles. */
  floor?: import('./floors').FloorKind;
  /** TV floor stand: the television on it, in inches; 0 is none, unset 55 (tvstand.ts). */
  screen?: number;
  /** Pictures: which one hangs in the frame. */
  motif?: number;
  /** A TV on a post: the post as the TV sees it. Worked out for drawing (tvmount.ts), never saved. */
  on?: HungOn;
  /** A hammock under a beam: how far under the ceiling its hook is (m). Worked out for drawing (hammock.ts), never saved. */
  hook?: number;
}
/** A post in the frame of what hangs on it. */
export type HungOn = Pick<Furniture, 'kind' | 'w' | 'd' | 'x' | 'y' | 'rot'> & {
  /** Draw a piece of the post too (catalogue pictures). */
  shown?: boolean;
};

/** Options of curtains and blinds; what is unset is the usual for the type. */
export interface DrapeOpts {
  /** 0 open, 1 closed. */
  closed?: number;
  /** The top of a curtain. */
  heading?: 'wave' | 'pleat' | 'eyelet' | 'tabs';
  /** On a rod, or on a track under the ceiling. */
  rail?: 'rod' | 'track';
  metal?: 'black' | 'brass' | 'steel' | 'white';
  /** The side it is drawn to when open, as you face the window. */
  side?: 'both' | 'left' | 'right';
  /** Held to the side with a band. */
  tied?: boolean;
  /** Heavy curtains: a sheer one behind them (the usual) or not. */
  sheer?: boolean;
  /** Angle of slats. */
  tilt?: 'open' | 'half' | 'shut';
}

/** How stairs are made (see structure.ts); what is unset gets the usual for its kind. */
export interface StairOpts {
  /** The way it turns, going up. */
  turn?: 'left' | 'right';
  /** Corner of L- and U-shaped stairs: a flat landing, or wedge-shaped steps. */
  corner?: 'landing' | 'winders';
  /** Closed risers, only treads, or boxed in down to the floor. */
  under?: 'closed' | 'open' | 'solid';
  /** Side of the handrail, going up. */
  rail?: 'none' | 'left' | 'right' | 'both';
  steps?: number;
  /** Width of the flights of L- and U-shaped stairs (m). */
  flight?: number;
  /** Carpet on the steps. */
  runner?: boolean;
  /** No railing around their opening in the floor above (stairwells.ts). */
  guard?: false;
}

export type BikeMount = 'floor' | 'rack' | 'wall-vertical' | 'wall-horizontal' | 'ceiling';

export interface Underlay {
  src: string;
  /** Image size in px. */
  pw: number;
  ph: number;
  /** World position of the image's top-left corner. */
  x: number;
  y: number;
  /** Metres per image pixel. */
  mpp: number;
  opacity: number;
  visible: boolean;
}

/** Thickness of the floor between two storeys (m). */
export const SLAB = 0.25;

export interface Floor {
  id: string;
  name: string;
  height: number;
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  furniture: Furniture[];
  underlay?: Underlay;
}

export type Facade = 'white' | 'redbrick' | 'yellowbrick' | 'blackwood' | 'redwood' | 'grey' | 'logs';

/** Wood finishes the detailed 3D furniture can take. */
/** Materials a piece can be finished in. */
export type Surface = 'oak' | 'light' | 'walnut' | 'white-oak' | 'black-oak' | 'teak' | 'stained' | 'log' | 'paint' | 'gloss' | 'ceramic' | 'glass' | 'leather' | 'linen' | 'wool' | 'boucle' | 'velvet' | 'knit' | 'jute' | 'shade' | 'opal'
  | 'marble' | 'linoleum' | 'stone' | 'concrete' | 'clay' | 'wicker' | 'iron' | 'steel' | 'chrome' | 'brass' | 'metal' | 'black-metal' | 'galvanised';
export type WoodFinish = 'oak' | 'light' | 'walnut' | 'white-oak' | 'black' | 'white';

export interface Project {
  id: string;
  name: string;
  floors: Floor[];
  facade: Facade;
  roof: 'gable' | 'flat' | 'hip';
  roofPitch: number;
  /** What the roof is covered with; unset: slate. */
  roofCover?: import('./roof-covers').RoofCover;
  /** What the rooms under the roof have as a ceiling, where it follows the roof; unset: white. */
  roofInside?: 'wood';
  /** A low sloped roof on the part of a floor that has none above it (see lowroof.ts); unset: flat. */
  lowRoof?: import('./lowroof').LowRoofLook;
  /** How high the ground floor stands above the ground (m); unset: a doorstep (see terrace.ts). */
  raised?: number;
  /** The surroundings shown outside in 3D (see locations.ts); unset: an open lawn. */
  location?: import('./locations').HomeLocation;
  /** The other buildings on the plot (see buildings.ts); the fields above are the home itself. */
  buildings?: Building[];
  /** Interior style last used to furnish the home (see styles.ts). */
  style?: string;
  /** Where north is on the plan: degrees clockwise from straight up (unset: not known, so no sunlight figures). */
  north?: number;
  /** Latitude for the sun's path (default Copenhagen, 55.68°). */
  lat?: number;
  /** Buildings across the street block the sun below this many degrees above the horizon (default 5: an open view; a street of five-storey blocks is about 15–20). */
  horizon?: number;
  /** Renovation budget: the chosen jobs (see reno.ts). */
  reno?: import('./reno').RenoState;
  /** What you already have, and prices of your own, for the shopping list (shopping.ts); the same in every variant. */
  shopping?: import('./shopping').ShoppingState;
  /** The case this design is a variant of: the id of the case's first design (see cases.ts). Unset for a first design. */
  caseId?: string;
  /** Buildings on the plot that this variant leaves out, by id: they are the same in all variants (case-buildings.ts). */
  buildingsOff?: Record<string, true>;
  /** The home as it is today, before any plans: always the first variant of its case. */
  asIs?: boolean;
  /** The variant's label within its case; the name is the case's, the same for all its variants. */
  variant?: string;
  /** When the design was made (ms), to keep a case's variants in order. */
  created?: number;
  /** In a shared case: the My items and My bikes it uses, so that they can be drawn for everybody in it. */
  own?: { items: import('./myitems').MyItem[]; bikes: import('./bikes').MyBike[] };
  updated: number;
}

/** What every building on a plot has of its own. */
export type BuildingKey = 'floors' | 'facade' | 'roof' | 'roofPitch' | 'roofCover' | 'roofInside' | 'lowRoof' | 'raised';
/** Another building on the plot of a home: a warehouse, a garage, a guest house. */
export interface Building extends Pick<Project, BuildingKey> {
  id: string;
  name: string;
  /** Where the point 0,0 of its plan is, in the frame of the surroundings (locations.ts): from the middle of the home,
   *  y towards the view. */
  at: Pt;
  /** How far it is turned there, in degrees, clockwise from above. */
  turn: number;
}
/** The other buildings that stand on the plot in this variant. */
export const standing = (p: Project): Building[] => (p.buildings ?? []).filter((b) => !p.buildingsOff?.[b.id]);
/** The floors of the home and of every other building on its plot, left out or not. */
export const allFloors = (p: Project): Floor[] => [...p.floors, ...(p.buildings ?? []).flatMap((b) => b.floors)];

// ---------------------------------------------------------------- ids

let seq = 0;
export function uid(prefix = 'id'): string {
  seq = (seq + 1) % 1e6;
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${seq.toString(36)}`;
}

export function emptyFloor(name: string): Floor {
  return { id: uid('floor'), name, height: 2.6, walls: [], openings: [], rooms: [], furniture: [] };
}

export function emptyProject(name = 'Untitled house'): Project {
  return {
    id: uid('proj'), name, floors: [emptyFloor('Ground')],
    facade: 'white', roof: 'gable', roofPitch: 30, created: Date.now(), updated: Date.now(),
  };
}

// ---------------------------------------------------------------- geometry

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const wallLen = (w: Wall) => dist(w.a, w.b);

export function wallDir(w: Wall): Pt {
  const l = wallLen(w) || 1;
  return { x: (w.b.x - w.a.x) / l, y: (w.b.y - w.a.y) / l };
}

/** Unit normal (left of a→b in screen coords). */
export function wallNormal(w: Wall): Pt {
  const d = wallDir(w);
  return { x: -d.y, y: d.x };
}

export function projectOnSegment(p: Pt, a: Pt, b: Pt): { t: number; pt: Pt; d: number } {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const pt = { x: a.x + dx * t, y: a.y + dy * t };
  return { t, pt, d: dist(p, pt) };
}

export function polyArea(poly: Pt[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    s += p.x * q.y - q.x * p.y;
  }
  return Math.abs(s) / 2;
}

export function polyCentroid(poly: Pt[]): Pt {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const f = p.x * q.y - q.x * p.y;
    a += f; cx += (p.x + q.x) * f; cy += (p.y + q.y) * f;
  }
  if (Math.abs(a) < 1e-9) {
    const n = poly.length || 1;
    return { x: poly.reduce((s, p) => s + p.x, 0) / n, y: poly.reduce((s, p) => s + p.y, 0) / n };
  }
  return { x: cx / (3 * a), y: cy / (3 * a) };
}

export function pointInPoly(p: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** The middle of a room: its centroid, or the roomiest spot when that lies outside it (an L, or around another room). */
export function polyMiddle(poly: Pt[]): Pt {
  const c = polyCentroid(poly);
  if (poly.length < 3 || pointInPoly(c, poly)) return c;
  const b = bboxOf(poly), N = 24;
  let best = c, room = 0;
  for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) {
    const p = { x: b.minX + ((b.maxX - b.minX) * i) / N, y: b.minY + ((b.maxY - b.minY) * j) / N };
    if (!pointInPoly(p, poly)) continue;
    const d = Math.min(...poly.map((a, k) => projectOnSegment(p, a, poly[(k + 1) % poly.length]).d));
    if (d > room) { room = d; best = p; }
  }
  return best;
}

export interface BBox { minX: number; minY: number; maxX: number; maxY: number }

export function bboxOf(points: Pt[]): BBox {
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const p of points) {
    b.minX = Math.min(b.minX, p.x); b.minY = Math.min(b.minY, p.y);
    b.maxX = Math.max(b.maxX, p.x); b.maxY = Math.max(b.maxY, p.y);
  }
  return b;
}

export function floorBBox(f: Floor): BBox | null {
  const pts: Pt[] = [];
  for (const w of f.walls) pts.push(w.a, w.b);
  for (const r of f.rooms) pts.push(...r.poly);
  for (const fu of f.furniture) pts.push({ x: fu.x, y: fu.y });
  if (!pts.length) return null;
  return bboxOf(pts);
}

export function wallsBBox(f: Floor): BBox | null {
  if (!f.walls.length) return null;
  const pts: Pt[] = [];
  for (const w of f.walls) pts.push(w.a, w.b);
  const b = bboxOf(pts);
  const t = Math.max(...f.walls.map((w) => w.thickness)) / 2;
  return { minX: b.minX - t, minY: b.minY - t, maxX: b.maxX + t, maxY: b.maxY + t };
}

/** Whether an endpoint of a wall touches another wall (used to extend corners). */
export function endpointConnected(f: Floor, w: Wall, end: 'a' | 'b'): boolean {
  const p = w[end];
  for (const o of f.walls) {
    if (o === w) continue;
    if (projectOnSegment(p, o.a, o.b).d < Math.max(o.thickness, w.thickness) * 0.75) return true;
  }
  return false;
}

/** A window in a wall that is shown as a railing: kept, in case the wall comes back, but not there. */
export const hiddenOpening = (w: Wall, o: Opening) => !!w.rail && o.kind === 'window';

/** Cut a wall in two at `t` (0–1); the openings go with their part. Returns the new second part. */
export function splitWall(f: Floor, w: Wall, t: number): Wall {
  const p = lerp(w.a, w.b, t), rest: Wall = { ...w, id: uid('w'), a: { ...p }, b: { ...w.b } };
  if (w.rail) rest.rail = { ...w.rail };
  if (w.slope) rest.slope = { ...w.slope };
  if (w.paint) rest.paint = { ...w.paint };
  for (const o of f.openings.filter((x) => x.wallId === w.id)) {
    if (o.t > t) { o.wallId = rest.id; o.t = (o.t - t) / (1 - t); } else o.t /= t;
  }
  w.b = { ...p };
  f.walls.push(rest);
  return rest;
}

/** Split walls where another wall's endpoint lands on them so joints stay editable. */
export function splitAtJunctions(f: Floor) {
  let changed = true, guard = 0;
  while (changed && guard++ < 50) {
    changed = false;
    for (const w of [...f.walls]) {
      for (const o of f.walls) {
        if (o === w) continue;
        for (const p of [o.a, o.b]) {
          const pr = projectOnSegment(p, w.a, w.b);
          const L = wallLen(w);
          if (pr.d < 0.01 && pr.t * L > 0.05 && (1 - pr.t) * L > 0.05) {
            const rest = splitWall(f, w, pr.t);
            w.b = { ...p }; rest.a = { ...p };
            changed = true;
            break;
          }
        }
        if (changed) break;
      }
      if (changed) break;
    }
  }
}

/** Solid intervals [s,e] (in metres along the wall) after cutting openings. */
export function wallSolidSpans(f: Floor, w: Wall): { spans: [number, number][]; holes: { o: Opening; s: number; e: number }[] } {
  const L = wallLen(w);
  const holes = f.openings
    .filter((o) => o.wallId === w.id && !hiddenOpening(w, o))
    .map((o) => ({ o, s: Math.max(0, o.t * L - o.width / 2), e: Math.min(L, o.t * L + o.width / 2) }))
    .sort((p, q) => p.s - q.s);
  const spans: [number, number][] = [];
  let cur = 0;
  for (const h of holes) {
    if (h.s > cur + 1e-3) spans.push([cur, h.s]);
    cur = Math.max(cur, h.e);
  }
  if (cur < L - 1e-3) spans.push([cur, L]);
  return { spans, holes };
}

export function fmtM(v: number, digits = 2): string {
  return `${v.toFixed(digits)} m`;
}

export function fmtArea(v: number): string {
  return `${v.toFixed(1)} m²`;
}

export const snap = (v: number, step: number) => Math.round(v / step) * step;

/** Merge near-coincident wall endpoints and straighten nearly axis-aligned walls. */
export function cleanupWalls(walls: Wall[], tol = 0.12): Wall[] {
  const out = walls.map((w) => ({ ...w, a: { ...w.a }, b: { ...w.b } }));
  // Straighten
  for (const w of out) {
    const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y;
    const ang = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI) % 180;
    if (ang < 6 || ang > 174) { const y = (w.a.y + w.b.y) / 2; w.a.y = y; w.b.y = y; }
    else if (Math.abs(ang - 90) < 6) { const x = (w.a.x + w.b.x) / 2; w.a.x = x; w.b.x = x; }
  }
  // Cluster endpoints
  const pts: Pt[] = [];
  for (const w of out) pts.push(w.a, w.b);
  for (let i = 0; i < pts.length; i++) {
    const cluster = [pts[i]];
    for (let j = i + 1; j < pts.length; j++) if (dist(pts[i], pts[j]) < tol) cluster.push(pts[j]);
    if (cluster.length > 1) {
      const cx = cluster.reduce((s, p) => s + p.x, 0) / cluster.length;
      const cy = cluster.reduce((s, p) => s + p.y, 0) / cluster.length;
      for (const p of cluster) { p.x = cx; p.y = cy; }
    }
  }
  // Snap endpoints onto nearby walls (T-junctions)
  for (const w of out) {
    for (const end of ['a', 'b'] as const) {
      const p = w[end];
      for (const o of out) {
        if (o === w) continue;
        const pr = projectOnSegment(p, o.a, o.b);
        if (pr.d > 1e-4 && pr.d < tol && pr.t > 0.02 && pr.t < 0.98) { p.x = pr.pt.x; p.y = pr.pt.y; break; }
      }
    }
  }
  for (const w of out) {
    w.a.x = snap(w.a.x, 0.01); w.a.y = snap(w.a.y, 0.01);
    w.b.x = snap(w.b.x, 0.01); w.b.y = snap(w.b.y, 0.01);
  }
  return out.filter((w) => wallLen(w) > 0.15);
}

export function cloneProject(p: Project): Project {
  return JSON.parse(JSON.stringify(p));
}

export function projectStats(p: Project) {
  let bedrooms = 0, baths = 0, area = 0;
  for (const f of p.floors) for (const r of f.rooms) {
    if (r.type === 'bedroom') bedrooms++;
    if (r.type === 'bath') baths++;
    if (r.type !== 'deck' && r.type !== 'garage') area += polyArea(r.poly);
  }
  return { floors: p.floors.length, bedrooms, baths, area };
}
