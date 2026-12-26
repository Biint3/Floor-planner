// Renovation budget: the jobs you would do after buying, sized from the plan (rooms, walls marked to come
// down, windows) and priced with rough Copenhagen-area figures for work done by tradespeople, moms included
// (2026). A guide to the order of magnitude, not a quote: the range is wide on purpose.
// A job is split over the rooms it is done in, so that each room has its own sum; what belongs to no single room
// (walls that come down, a line of your own) is in a group for the whole home.

import { lerp, pointInPoly, polyArea, wallLen, wallNormal, type Floor, type Opening, type Project, type Room } from './model';
import { roomNames } from './roomnames';

/** Stands in for a room's id for what belongs to no single room. */
export const HOME = 'home';
export const HOME_NAME = 'Whole home';

/** A room's share of a job: its id, or HOME, and how many units. */
export interface Part { room: string; qty: number }
export interface RenoJob {
  id: string;
  label: string;
  /** What one unit is: a kitchen, a m² of floor… */
  unit: string;
  low: number;
  high: number;
  /** Done for the home as a whole, never room by room. */
  whole?: boolean;
  /** How many units the plan gives in each room (the user can change it). */
  parts: (p: Project) => Part[];
  note: string;
}
export interface JobState { on: boolean; qty?: number; low?: number; high?: number; rooms?: Record<string, { qty?: number }> }
export interface RenoState {
  /** Per job: on or off, and the user's own prices where they differ. `rooms` lists the rooms it is done in, with the
   *  user's own quantity for each; without it the job is done in every room, also in rooms drawn later. `qty` is a
   *  quantity for all the rooms together, from before the budget went by room. */
  jobs: Record<string, JobState>;
  /** Your own lines: a name, a price range and the room it is for (none: the whole home). */
  extra?: { name: string; low: number; high: number; room?: string }[];
  /** A buffer for what turns up once walls and floors are open (0.15 = 15 %). */
  buffer?: number;
}

const rooms = (p: Project) => p.floors.flatMap((f) => f.rooms);
const living = (p: Project) => rooms(p).filter((r) => r.type !== 'deck' && r.type !== 'garage' && r.type !== 'stairs');
const WET = ['bath', 'toilet', 'utility'], NO_RADIATOR = ['entry', 'hall', 'storage'];
/** The floor area of each room, but for the types left out. */
const areas = (p: Project, without: string[] = []): Part[] => living(p).filter((r) => !without.includes(r.type)).map((r) => ({ room: r.id, qty: Math.round(polyArea(r.poly) * 10) / 10 }));
/** One for each room of a type, or one for the home when the plan has no such room. */
const each = (p: Project, type: string): Part[] => {
  const of = rooms(p).filter((r) => r.type === type).map((r) => ({ room: r.id, qty: 1 }));
  return of.length ? of : [{ room: HOME, qty: 1 }];
};
const marked = (p: Project, kind: 'light' | 'bearing'): Part[] => [{ room: HOME, qty: p.floors.flatMap((f) => f.walls).filter((w) => w.remove === kind).length }];

/** The room an opening belongs to: the one inside, for a window in an outside wall or towards a balcony. */
function roomOf(f: Floor, o: Opening): Room | undefined {
  const w = f.walls.find((x) => x.id === o.wallId);
  if (!w) return undefined;
  const p = lerp(w.a, w.b, o.t), n = wallNormal(w), k = w.thickness / 2 + 0.25;
  const sides = [k, -k].map((d) => f.rooms.find((r) => r.poly.length > 2 && pointInPoly({ x: p.x + n.x * d, y: p.y + n.y * d }, r.poly))).filter((r) => r !== undefined);
  return sides.find((r) => r.type !== 'deck') ?? sides[0];
}
function windows(p: Project): Part[] {
  const n = new Map<string, number>();
  for (const f of p.floors) for (const o of f.openings) if (o.kind === 'window') { const id = roomOf(f, o)?.id ?? HOME; n.set(id, (n.get(id) ?? 0) + 1); }
  return [...n].map(([room, qty]) => ({ room, qty }));
}

export const RENO_JOBS: RenoJob[] = [
  { id: 'kitchen', label: 'New kitchen', unit: 'kitchen', low: 90000, high: 220000, parts: (p) => each(p, 'kitchen'), note: 'Units, worktop, appliances, fitting, plumbing and electrics. IKEA fitted by a carpenter at the low end, a joinery kitchen at the high.' },
  { id: 'bath', label: 'New bathroom', unit: 'bathroom', low: 150000, high: 280000, parts: (p) => each(p, 'bath'), note: 'Stripped to the walls: waterproofing, tiles, toilet, shower, basin, heated floor. Wet-room work needs a certified (BvV) tiler.' },
  { id: 'walls', label: 'Take down partitions', unit: 'wall', low: 15000, high: 45000, whole: true, parts: (p) => marked(p, 'light'), note: 'Walls marked “take down” on the plan. Includes making good the floor, ceiling and walls. Ask the association before you start.' },
  { id: 'bearing', label: 'Open a load-bearing wall', unit: 'wall', low: 70000, high: 160000, whole: true, parts: (p) => marked(p, 'bearing'), note: 'A steel beam, an engineer\'s calculation and a building permit from the municipality, plus the association\'s consent.' },
  { id: 'sand', label: 'Sand and oil the wood floors', unit: 'm²', low: 250, high: 450, parts: (p) => areas(p, WET), note: 'Old plank floors usually come back well; three treatments.' },
  { id: 'floors', label: 'New floors', unit: 'm²', low: 800, high: 1600, parts: (p) => areas(p, WET), note: 'Laid oak planks or parquet including skirting; the bathroom is in its own job.' },
  { id: 'paint', label: 'Paint walls and ceilings', unit: 'm² of floor', low: 350, high: 650, parts: (p) => areas(p), note: 'A painter, filling and two coats; about 3.5 m² of wall and ceiling per m² of floor.' },
  { id: 'electric', label: 'New electrics', unit: 'm² of floor', low: 700, high: 1300, parts: (p) => areas(p), note: 'New wiring, sockets and a fuse board with RCDs (HPFI). Needs an authorised electrician.' },
  { id: 'windows', label: 'New windows', unit: 'window', low: 9000, high: 18000, parts: windows, note: 'Wood/aluminium, fitted. In a block of flats windows are often the association\'s: check the vedtægter.' },
  { id: 'heating', label: 'New radiators', unit: 'radiator', low: 5000, high: 9000, parts: (p) => living(p).filter((r) => !NO_RADIATOR.includes(r.type)).map((r) => ({ room: r.id, qty: 1 })), note: 'Radiator and thermostat valve fitted, one a room.' },
];

export const DEFAULT_BUFFER = 0.15;

/** A job in one room: whether it is on there, how much of it, and what it costs. */
export interface JobPart extends Part { job: RenoJob; on: boolean; low: number; high: number }

/** The rooms a job can be done in, with the quantity for each. */
export function jobParts(p: Project, job: RenoJob): JobPart[] {
  const s = p.reno?.jobs[job.id], plan = job.parts(p);
  const parts = plan.length ? plan : [{ room: HOME, qty: 0 }];
  const total = parts.reduce((n, x) => n + x.qty, 0);
  const low = s?.low ?? job.low, high = s?.high ?? job.high;
  return parts.map(({ room, qty }, i) => {
    // a quantity for the whole job is shared out by size
    if (s?.qty != null) qty = total > 0 ? (s.qty * qty) / total : i ? 0 : s.qty;
    if (s?.rooms) qty = s.rooms[room]?.qty ?? qty;
    return { job, room, qty, on: !!s?.on && (!s.rooms || room in s.rooms), low: qty * low, high: qty * high };
  });
}

/** Switches a job on or off: in one room, or everywhere when `room` is left out. */
export function setJob(p: Project, job: RenoJob, on: boolean, room?: string) {
  const st = (p.reno ??= { jobs: {} }), s = st.jobs[job.id] ?? { on: false };
  if (room === undefined) {
    const parts = jobParts(p, job);
    st.jobs[job.id] = { ...s, on };
    // everywhere again: only the user's own quantities are kept
    if (on && s.rooms) keep(p, job, new Map(parts.map((x) => [x.room, s.rooms![x.room]?.qty])));
    return;
  }
  const now = own(p, job);
  if (on) now.set(room, now.get(room)); else now.delete(room);
  keep(p, job, now);
}
/** Sets how much of a job there is in a room, which also switches it on there; undefined goes back to the plan. */
export function setQty(p: Project, job: RenoJob, room: string, qty: number | undefined) {
  const now = own(p, job);
  now.set(room, qty);
  keep(p, job, now);
}
/** The rooms a job is on in, each with the user's own quantity if there is one. */
function own(p: Project, job: RenoJob): Map<string, number | undefined> {
  const s = p.reno?.jobs[job.id];
  return new Map(jobParts(p, job).filter((x) => x.on).map((x) => [x.room, s?.rooms?.[x.room]?.qty ?? (s?.qty != null ? Math.round(x.qty * 10) / 10 : undefined)]));
}
function keep(p: Project, job: RenoJob, on: Map<string, number | undefined>) {
  const st = (p.reno ??= { jobs: {} }), { rooms: _, qty: __, ...rest } = st.jobs[job.id] ?? { on: false };
  const all = job.parts(p).every((x) => on.has(x.room)), plain = [...on.values()].every((q) => q === undefined);
  st.jobs[job.id] = { ...rest, on: on.size > 0 };
  // on everywhere by the plan's own quantities needs no list, and then follows the plan as it changes
  if (on.size && !(all && plain)) st.jobs[job.id].rooms = Object.fromEntries([...on].map(([id, qty]) => [id, qty === undefined ? {} : { qty }]));
}

/** A room of the budget (or the whole home): the jobs that can be done there, your own lines and their sum, buffer not included. */
export interface RenoRoom { id: string; name: string; parts: JobPart[]; extra: { i: number; name: string; low: number; high: number }[]; low: number; high: number }

const sum = (ls: { low: number; high: number }[]) => ({ low: ls.reduce((s, l) => s + l.low, 0), high: ls.reduce((s, l) => s + l.high, 0) });
const counts = (x: { name: string; low: number; high: number }) => !!x.name && (x.low > 0 || x.high > 0);
/** One of your own lines as it counts: the top of the range is never under the bottom. */
const ownLine = (x: { low: number; high: number }) => ({ low: x.low, high: Math.max(x.low, x.high) });

/** The budget: each job that is on, with its quantity and cost range, the same by room, and the totals with the buffer. */
export function renoBudget(p: Project) {
  const st = p.reno, names = roomNames(p, HOME_NAME);
  const parts = RENO_JOBS.flatMap((j) => jobParts(p, j));
  const lines = RENO_JOBS.map((j) => ({ j, on: parts.filter((x) => x.job === j && x.on) })).filter((x) => x.on.length)
    .map(({ j, on }) => ({ id: j.id, label: j.label, unit: j.unit, qty: on.reduce((s, x) => s + x.qty, 0), ...sum(on) }));
  const extra = (st?.extra ?? []).map((x, i) => ({ ...x, i, room: x.room && names.has(x.room) ? x.room : HOME }));
  for (const x of extra) if (counts(x)) lines.push({ id: 'x', label: x.name, unit: '', qty: 1, ...ownLine(x) });
  const groups: RenoRoom[] = [...names, [HOME, HOME_NAME] as const].map(([id, name]) => {
    const jobs = parts.filter((x) => x.room === id), mine = extra.filter((x) => x.room === id);
    return { id, name, parts: jobs, extra: mine, ...sum([...jobs.filter((x) => x.on), ...mine.filter(counts).map(ownLine)]) };
  });
  const buffer = st?.buffer ?? DEFAULT_BUFFER;
  const { low, high } = sum(lines);
  const round = (x: number) => Math.round(x / 5000) * 5000;
  return { lines, rooms: groups, buffer, low: round(low * (1 + buffer)), high: round(high * (1 + buffer)) };
}

/** Length of the walls marked to come down (m), for the plan's note. */
export const removedLength = (p: Project) => p.floors.flatMap((f) => f.walls).filter((w) => w.remove).reduce((s, w) => s + wallLen(w), 0);
