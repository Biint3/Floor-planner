// Renovation budget: the jobs you would do after buying, sized from the plan (rooms, walls marked to come
// down, windows) and priced with rough Copenhagen-area figures for work done by tradespeople, moms included
// (2026). A guide to the order of magnitude, not a quote: the range is wide on purpose.

import { polyArea, wallLen, type Project } from './model';

export interface RenoJob {
  id: string;
  label: string;
  /** What one unit is: a kitchen, a m² of floor… */
  unit: string;
  low: number;
  high: number;
  /** How many units the plan gives (the user can change it). */
  qty: (p: Project) => number;
  note: string;
}
export interface RenoState {
  /** Per job: on or off, and the user's own quantity and prices where they differ. */
  jobs: Record<string, { on: boolean; qty?: number; low?: number; high?: number }>;
  /** Your own lines: a name and a price range. */
  extra?: { name: string; low: number; high: number }[];
  /** A buffer for what turns up once walls and floors are open (0.15 = 15 %). */
  buffer?: number;
}

const rooms = (p: Project) => p.floors.flatMap((f) => f.rooms);
const living = (p: Project) => rooms(p).filter((r) => r.type !== 'deck' && r.type !== 'garage' && r.type !== 'stairs');
const area = (p: Project, types?: string[]) => Math.round(living(p).filter((r) => !types || types.includes(r.type)).reduce((s, r) => s + polyArea(r.poly), 0));
const dryArea = (p: Project) => area(p) - area(p, ['bath', 'toilet', 'utility']);
const count = (p: Project, type: string) => Math.max(rooms(p).filter((r) => r.type === type).length, 0);
const marked = (p: Project, kind: 'light' | 'bearing') => p.floors.flatMap((f) => f.walls).filter((w) => w.remove === kind);

export const RENO_JOBS: RenoJob[] = [
  { id: 'kitchen', label: 'New kitchen', unit: 'kitchen', low: 90000, high: 220000, qty: (p) => Math.max(1, count(p, 'kitchen')), note: 'Units, worktop, appliances, fitting, plumbing and electrics. IKEA fitted by a carpenter at the low end, a joinery kitchen at the high.' },
  { id: 'bath', label: 'New bathroom', unit: 'bathroom', low: 150000, high: 280000, qty: (p) => Math.max(1, count(p, 'bath')), note: 'Stripped to the walls: waterproofing, tiles, toilet, shower, basin, heated floor. Wet-room work needs a certified (BvV) tiler.' },
  { id: 'walls', label: 'Take down partitions', unit: 'wall', low: 15000, high: 45000, qty: (p) => marked(p, 'light').length, note: 'Walls marked “take down” on the plan. Includes making good the floor, ceiling and walls. Ask the association before you start.' },
  { id: 'bearing', label: 'Open a load-bearing wall', unit: 'wall', low: 70000, high: 160000, qty: (p) => marked(p, 'bearing').length, note: 'A steel beam, an engineer\'s calculation and a building permit from the municipality, plus the association\'s consent.' },
  { id: 'sand', label: 'Sand and oil the wood floors', unit: 'm²', low: 250, high: 450, qty: (p) => dryArea(p), note: 'Old plank floors usually come back well; three treatments.' },
  { id: 'floors', label: 'New floors', unit: 'm²', low: 800, high: 1600, qty: (p) => dryArea(p), note: 'Laid oak planks or parquet including skirting; the bathroom is in its own job.' },
  { id: 'paint', label: 'Paint walls and ceilings', unit: 'm² of floor', low: 350, high: 650, qty: (p) => area(p), note: 'A painter, filling and two coats; about 3.5 m² of wall and ceiling per m² of floor.' },
  { id: 'electric', label: 'New electrics', unit: 'm² of floor', low: 700, high: 1300, qty: (p) => area(p), note: 'New wiring, sockets and a fuse board with RCDs (HPFI). Needs an authorised electrician.' },
  { id: 'windows', label: 'New windows', unit: 'window', low: 9000, high: 18000, qty: (p) => p.floors.flatMap((f) => f.openings).filter((o) => o.kind === 'window').length, note: 'Wood/aluminium, fitted. In a block of flats windows are often the association\'s: check the vedtægter.' },
  { id: 'heating', label: 'New radiators', unit: 'radiator', low: 5000, high: 9000, qty: (p) => living(p).filter((r) => !['entry', 'hall', 'storage'].includes(r.type)).length, note: 'Radiator and thermostat valve fitted, one a room.' },
];

export const DEFAULT_BUFFER = 0.15;

/** The budget: each job that is on, with its quantity and cost range, and the totals with the buffer. */
export function renoBudget(p: Project) {
  const st = p.reno;
  const lines = RENO_JOBS.filter((j) => st?.jobs[j.id]?.on).map((j) => {
    const s = st!.jobs[j.id];
    const qty = s.qty ?? j.qty(p);
    const low = s.low ?? j.low, high = s.high ?? j.high;
    return { id: j.id, label: j.label, unit: j.unit, qty, low: qty * low, high: qty * high };
  });
  for (const x of st?.extra ?? []) if (x.name && (x.low > 0 || x.high > 0)) lines.push({ id: 'x', label: x.name, unit: '', qty: 1, low: x.low, high: Math.max(x.low, x.high) });
  const buffer = st?.buffer ?? DEFAULT_BUFFER;
  const low = lines.reduce((s, l) => s + l.low, 0), high = lines.reduce((s, l) => s + l.high, 0);
  const round = (x: number) => Math.round(x / 5000) * 5000;
  return { lines, buffer, low: round(low * (1 + buffer)), high: round(high * (1 + buffer)) };
}

/** Length of the walls marked to come down (m), for the plan's note. */
export const removedLength = (p: Project) => p.floors.flatMap((f) => f.walls).filter((w) => w.remove).reduce((s, w) => s + wallLen(w), 0);
