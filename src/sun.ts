// Sunlight: where the sun is for a place and a day, and which rooms it reaches through their windows.
// Needs to know where north is on the plan (Project.north). Buildings across the street are a simple
// horizon: the sun counts only above Project.horizon degrees (5° by default, an open view; across a street of
// five-storey blocks it is 15–20°, and in December the sun never climbs above 11° in Copenhagen). Times are clock times in Denmark (summer time from the last Sunday of March).

import { isGlazed } from './joinery';
import { lerp, pointInPoly, polyCentroid, wallNormal, type Floor, type Project, type Pt, type Room } from './model';

const RAD = Math.PI / 180;
export const DEFAULT_LAT = 55.68; // Copenhagen
export const DEFAULT_LNG = 12.57;
export const DEFAULT_HORIZON = 5;

/** The days the sunlight table shows: midwinter, the equinox and midsummer. */
export const SUN_DAYS: { key: 'dec' | 'mar' | 'jun'; label: string; day: number; dst: boolean }[] = [
  { key: 'dec', label: '21 Dec', day: 355, dst: false },
  { key: 'mar', label: '20 Mar', day: 79, dst: false },
  { key: 'jun', label: '21 Jun', day: 172, dst: true },
];

/** The sun at a solar time (hours, 12 = solar noon) on a day of the year: azimuth from north, clockwise, and elevation, in degrees. */
export function sunAt(day: number, solarHour: number, lat = DEFAULT_LAT): { az: number; el: number } {
  const decl = 23.44 * Math.sin((2 * Math.PI * (284 + day)) / 365) * RAD;
  const H = 15 * (solarHour - 12) * RAD, phi = lat * RAD;
  const sinEl = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(H);
  const el = Math.asin(Math.max(-1, Math.min(1, sinEl)));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(decl) * Math.cos(phi)) / RAD + 180;
  return { az: (az + 360) % 360, el: el / RAD };
}

/** Clock time in Denmark for a solar time (CET is 15° E; Copenhagen lies at 12.6° E). */
export const clockHour = (solarHour: number, dst: boolean, lng = DEFAULT_LNG) => solarHour + (15 - lng) / 15 + (dst ? 1 : 0);
export const solarHourOf = (clock: number, dst: boolean, lng = DEFAULT_LNG) => clock - (15 - lng) / 15 - (dst ? 1 : 0);
/** Is a day of the year in Danish summer time (roughly the last Sunday of March to the last of October)? */
export const isSummerTime = (day: number) => day >= 87 && day < 300;

/** A compass bearing (0 = north) as a direction on the plan (x right, y down). */
export function planDir(bearing: number, north: number): Pt {
  const a = (north + bearing) * RAD;
  return { x: Math.sin(a), y: -Math.cos(a) };
}
/** A direction on the plan as a compass bearing, 0–360. */
export function bearingOf(v: Pt, north: number): number {
  return (((Math.atan2(v.x, -v.y) / RAD - north) % 360) + 360) % 360;
}
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const compassName = (b: number) => COMPASS[Math.round(b / 45) % 8];

export interface Aperture { roomId: string; normal: Pt; width: number; kind: 'window' | 'door' | 'open' }

const inRoom = (f: Floor, p: Pt) => f.rooms.find((r) => pointInPoly(p, r.poly)) ?? null;

/** The windows and glazed doors that let daylight into each room, with the way they face (outward, on the plan),
 *  and the open sides of balconies and terraces. */
export function apertures(f: Floor): Aperture[] {
  const out: Aperture[] = [];
  const walls = new Map(f.walls.map((w) => [w.id, w]));
  for (const o of f.openings) {
    if (o.kind === 'gap') continue;
    const w = walls.get(o.wallId);
    if (!w) continue;
    const p = lerp(w.a, w.b, o.t), n = wallNormal(w), k = w.thickness / 2 + 0.25;
    const s1 = { x: p.x + n.x * k, y: p.y + n.y * k }, s2 = { x: p.x - n.x * k, y: p.y - n.y * k };
    const r1 = inRoom(f, s1), r2 = inRoom(f, s2);
    const out1 = !r1 || r1.type === 'deck', out2 = !r2 || r2.type === 'deck';
    if (out1 === out2) continue; // between two rooms, or a wall standing free
    const room = out1 ? r2! : r1!;
    if (room.type === 'deck') continue;
    // a solid door lets in no sun; a glazed one, a slider or a door to a balcony does
    if (!isGlazed(o) && !(out1 ? r1 : r2)) continue;
    out.push({ roomId: room.id, normal: out1 ? n : { x: -n.x, y: -n.y }, width: o.width, kind: o.kind === 'window' ? 'window' : 'door' });
  }
  // a balcony's open sides: edges not against the building and with no wall along them
  for (const r of f.rooms.filter((x) => x.type === 'deck')) {
    const c = polyCentroid(r.poly);
    r.poly.forEach((a, i) => {
      const b = r.poly[(i + 1) % r.poly.length];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 0.4) return;
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      let n = { x: (b.y - a.y) / len, y: -(b.x - a.x) / len };
      if ((m.x - c.x) * n.x + (m.y - c.y) * n.y < 0) n = { x: -n.x, y: -n.y };
      const probe = { x: m.x + n.x * 0.5, y: m.y + n.y * 0.5 };
      const against = f.rooms.some((x) => x !== r && x.type !== 'deck' && pointInPoly(probe, x.poly));
      const walled = f.walls.some((w) => {
        if (w.rail) return false; // the sun comes in over a railing
        const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y, L2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((m.x - w.a.x) * dx + (m.y - w.a.y) * dy) / L2));
        const along = Math.abs((dx * n.x + dy * n.y) / Math.sqrt(L2)) < 0.2; // parallel to the edge
        return along && Math.hypot(w.a.x + dx * t - m.x, w.a.y + dy * t - m.y) < w.thickness / 2 + 0.15;
      });
      if (!against && !walled) out.push({ roomId: r.id, normal: n, width: len, kind: 'open' });
    });
  }
  return out;
}

export interface RoomSun { id: string; name: string; type: Room['type']; facing: string; days: Record<string, { hours: number; from: number | null; to: number | null }> }

const STEP = 1 / 12; // five minutes
/** Hours of direct sun per room on the three days, and the main way its windows face. Null without a north. */
export function sunlight(p: Project, floorIndex = 0): RoomSun[] | null {
  if (p.north == null) return null;
  const f = p.floors[floorIndex];
  if (!f) return null;
  const north = p.north, lat = p.lat ?? DEFAULT_LAT, horizon = p.horizon ?? DEFAULT_HORIZON;
  const aps = apertures(f);
  const rooms = f.rooms.filter((r) => aps.some((a) => a.roomId === r.id));
  return rooms.map((r) => {
    const mine = aps.filter((a) => a.roomId === r.id);
    // the way the room faces: its glazing's width-weighted direction
    const sum = mine.reduce((s, a) => ({ x: s.x + a.normal.x * a.width, y: s.y + a.normal.y * a.width }), { x: 0, y: 0 });
    const facing = Math.hypot(sum.x, sum.y) > 0.2 ? compassName(bearingOf(sum, north)) : [...new Set(mine.map((a) => compassName(bearingOf(a.normal, north))))].join(', ');
    const days: RoomSun['days'] = {};
    for (const d of SUN_DAYS) {
      let n = 0, from: number | null = null, to: number | null = null;
      for (let h = 3; h <= 21; h += STEP) {
        const s = sunAt(d.day, h, lat);
        if (s.el < horizon) continue;
        const v = planDir(s.az, north);
        // the sun shines in when it is in front of the window, not too glancing (within 80° of straight on)
        const lit = mine.some((a) => a.normal.x * v.x + a.normal.y * v.y > Math.cos(80 * RAD));
        if (!lit) continue;
        n++;
        const c = clockHour(h, d.dst);
        if (from == null) from = c;
        to = c + STEP;
      }
      days[d.key] = { hours: Math.round(n * STEP * 10) / 10, from, to };
    }
    return { id: r.id, name: r.name, type: r.type, facing, days };
  });
}

export const hhmm = (h: number) => { const m = Math.round(h * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
