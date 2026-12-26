// Paint on the walls. A wall has two faces, and each face can run past several rooms, so what is painted is the
// stretch of a face that belongs to one room. A room has a colour for all its walls (`room.paint`); a wall can have
// another one there (`wall.paint`, by side and room), so walls that are moved, cut or added keep the right colour.
// The outside of the house is the facade, which has a material of its own.

import { dist, endpointConnected, pointInPoly, wallDir, wallLen, wallNormal, wallSolidSpans, type Floor, type Pt, type Room, type Wall } from './model';
import { isOutdoor } from './railings';
import { footprintPolygon } from './rooms';

export interface Paint { color: string; label: string }
export const PAINTS: Paint[] = [
  { color: '#efe7d6', label: 'Cream' }, { color: '#dccfb8', label: 'Sand' }, { color: '#c6bcab', label: 'Greige' }, { color: '#f0dda0', label: 'Butter' },
  { color: '#cc9d4c', label: 'Ochre' }, { color: '#e2c3b6', label: 'Blush' }, { color: '#c79f86', label: 'Clay' }, { color: '#b46a4b', label: 'Terracotta' },
  { color: '#aab59c', label: 'Sage' }, { color: '#7d8262', label: 'Olive' }, { color: '#40574a', label: 'Forest' }, { color: '#bccdd4', label: 'Mist blue' },
  { color: '#7d99ac', label: 'Dusty blue' }, { color: '#2f4256', label: 'Navy' }, { color: '#cdcecb', label: 'Light grey' }, { color: '#46494c', label: 'Charcoal' },
];
/** What a wall can be covered with instead of paint. Its id is stored where a colour would be. */
export interface WallFinish { id: string; label: string; da: string; /** Average colour, for the plan. */ color: string; /** Its maps, see pbr.ts. */ tex: string; rough: number; /** How much of it a small sample shows (m). */ sample: number; /** Boards lying along the wall: they go on ceilings too, and end at the floor on a batten of this wood (see furn/kit.ts) instead of a white skirting board. */ boards?: 'light' | 'walnut' | 'white-oak' | 'stained'; /** Not for ceilings. */ wallOnly?: boolean }
export const FINISHES: WallFinish[] = [
  { id: 'tile', label: 'White tiles', da: 'Hvide fliser', color: '#edefee', tex: 'wall-tile', rough: 0.2, sample: 0.4 },
  { id: 'tile-dark-grout', label: 'White tiles, dark grout', da: 'Hvide fliser, mørk fuge', color: '#e3e4e3', tex: 'wall-tile-dark', rough: 0.2, sample: 0.4 },
  { id: 'metro', label: 'Metro tiles', da: 'Metrofliser', color: '#eeeeec', tex: 'wall-metro', rough: 0.2, sample: 0.4 },
  { id: 'tile-grey', label: 'Grey tiles', da: 'Grå fliser', color: '#bbb5ac', tex: 'wall-grey', rough: 0.5, sample: 1 },
  { id: 'tile-slate', label: 'Slate tiles', da: 'Skiferfliser', color: '#58544e', tex: 'wall-slate', rough: 0.5, sample: 1 },
  { id: 'tile-rock', label: 'Rock tiles', da: 'Skiferfliser med rust', color: '#797873', tex: 'rock-tile', rough: 0.6, sample: 1.4 },
  { id: 'tile-terracotta', label: 'Terracotta tiles', da: 'Terrakottafliser', color: '#bd9067', tex: 'terracotta', rough: 0.6, sample: 0.4 },
  { id: 'brick', label: 'Brick', da: 'Mursten', color: '#b0664a', tex: 'brick-red', rough: 0.95, sample: 0.6 },
  { id: 'brick-light', label: 'Light brick', da: 'Lyse mursten', color: '#b08f6e', tex: 'brick-yellow', rough: 0.95, sample: 0.6 },
  { id: 'limewash', label: 'Limewash', da: 'Kalkmaling', color: '#cdbdab', tex: 'limewash', rough: 0.93, sample: 2 },
  { id: 'wallpaper', label: 'Textured wallpaper', da: 'Strukturtapet', color: '#e9dfd2', tex: 'wallpaper', rough: 0.93, sample: 0.4 },
  { id: 'slats', label: 'Wood slats', da: 'Trælameller', color: '#8d7050', tex: 'slats', rough: 0.7, sample: 0.3 },
  { id: 'panel', label: 'Wood panelling', da: 'Træpanel', color: '#d6c1a0', tex: 'panel', rough: 0.6, sample: 0.4, boards: 'light' },
  { id: 'panel-dark', label: 'Dark wood panelling', da: 'Mørkt træpanel', color: '#7a5239', tex: 'panel-dark', rough: 0.6, sample: 0.4, boards: 'walnut' },
  { id: 'panel-white', label: 'Whitewashed boards', da: 'Hvidpigmenteret gran', color: '#e6dac6', tex: 'panel-white', rough: 0.7, sample: 0.56, boards: 'white-oak' },
  { id: 'panel-pure', label: 'White boards', da: 'Hvidmalede brædder', color: '#f3f4f3', tex: 'panel-pure', rough: 0.6, sample: 0.56, boards: 'stained' },
  { id: 'logs', label: 'Log wall', da: 'Bjælkevæg', color: '#ab7f5b', tex: 'logs-light', rough: 0.65, sample: 0.6, boards: 'stained', wallOnly: true },
];
/** What a ceiling can be covered with. */
export const CEILINGS = FINISHES.filter((f) => f.boards && !f.wallOnly);
export const finishOf = (v: string | null | undefined) => FINISHES.find((f) => f.id === v);
/** A plain colour for whatever is on a wall. */
export const plainColor = (v: string | null | undefined): string => finishOf(v)?.color ?? v ?? UNPAINTED;
/** What a wall without paint looks like. */
export const UNPAINTED = '#f3f1ed';
/** On a wall in a painted room: this one is left white. */
const BARE = 'none';

const isColor = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const valid = (c: unknown): c is string => isColor(c) || FINISHES.some((f) => f.id === c);
export const paintName = (c: string | null) => (c === null ? 'White, no paint' : PAINTS.find((p) => p.color === c)?.label ?? finishOf(c)?.label ?? 'Own colour');

export type Side = 1 | -1;
/** The part of one side of a wall that belongs to one room, from s0 to s1 metres along the wall. */
export interface Face { w: Wall; side: Side; room: Room | null; s0: number; s1: number; /** The outside of the house: facade, not paint. */ outside: boolean }

const keyOf = (side: Side, room: Room | null) => `${side > 0 ? '+' : '-'}${room?.id ?? ''}`;

/** The colour of a face or the id of its finish, null when it has neither. */
export function paintOf(face: Face): string | null {
  if (face.outside || face.w.rail) return null;
  const own = face.w.paint?.[keyOf(face.side, face.room)];
  if (own === BARE) return null;
  if (valid(own)) return own;
  return valid(face.room?.paint) ? face.room.paint : null;
}

/** Which side of a wall is the outside, 0 when neither is. A wall drawn as an inner one has an outside too where the home
 *  ends at it; one that stands free outdoors has none. */
export function outerSide(w: Wall, foot: Pt[] | null): Side | 0 {
  if (!foot) return 0;
  const n = wallNormal(w), k = w.thickness / 2 + 0.12, m = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
  const out = (e: number) => !pointInPoly({ x: m.x + n.x * e, y: m.y + n.y * e }, foot);
  const p = out(k), q = out(-k);
  if (p && q && !w.exterior) return 0;
  return p ? 1 : q ? -1 : 0;
}

/** Stretches without a room up to this long are the ends of other walls (m). */
const GAP = 0.6;
type Run = { room: Room | null; s0: number; s1: number };

function runs(f: Floor, w: Wall, side: Side): Run[] {
  const L = wallLen(w), d = wallDir(w), n = wallNormal(w), k = side * (w.thickness / 2 + 0.12);
  const o = { x: w.a.x + n.x * k, y: w.a.y + n.y * k };
  const rooms = f.rooms.filter((r) => r.poly.length > 2);
  // where the line just in front of the wall goes in and out of rooms
  const cuts = [0, L];
  for (const r of rooms) r.poly.forEach((p, i) => {
    const q = r.poly[(i + 1) % r.poly.length];
    const a = (p.x - o.x) * n.x + (p.y - o.y) * n.y, b = (q.x - o.x) * n.x + (q.y - o.y) * n.y;
    if (a > 0 === b > 0) return;
    const e = a / (a - b), s = (p.x + (q.x - p.x) * e - o.x) * d.x + (p.y + (q.y - p.y) * e - o.y) * d.y;
    if (s > 0 && s < L) cuts.push(s);
  });
  cuts.sort((p, q) => p - q);
  const out: Run[] = [];
  const add = (room: Room | null, s0: number, s1: number) => { const last = out[out.length - 1]; if (last && last.room === room) last.s1 = s1; else out.push({ room, s0, s1 }); };
  for (let i = 0; i + 1 < cuts.length; i++) {
    if (cuts[i + 1] - cuts[i] < 1e-4) continue;
    const m = (cuts[i] + cuts[i + 1]) / 2, p = { x: o.x + d.x * m, y: o.y + d.y * m };
    add(rooms.find((r) => pointInPoly(p, r.poly)) ?? null, cuts[i], cuts[i + 1]);
  }
  // the ends of other walls go to the rooms beside them
  const kept = out.filter((r) => r.s1 - r.s0 > (r.room ? 0.05 : GAP));
  if (!kept.length) return [{ room: null, s0: 0, s1: L }];
  const joined: Run[] = [];
  for (const r of kept) {
    const last = joined[joined.length - 1];
    if (last?.room === r.room) { last.s1 = r.s1; continue; }
    const s0 = last ? (last.s1 + r.s0) / 2 : 0;
    if (last) last.s1 = s0;
    joined.push({ ...r, s0 });
  }
  joined[joined.length - 1].s1 = L;
  // never through a door or window
  const { holes } = wallSolidSpans(f, w);
  for (let i = 1; i < joined.length; i++) {
    const h = holes.find((x) => x.s - 0.02 < joined[i].s0 && x.e + 0.02 > joined[i].s0);
    if (!h) continue;
    const to = joined[i].s0 - h.s < h.e - joined[i].s0 ? h.s - 0.02 : h.e + 0.02;
    if (to > joined[i - 1].s0 && to < joined[i].s1) joined[i - 1].s1 = joined[i].s0 = to;
  }
  return joined;
}

/** All faces of a wall. `outer` is its outside, when that is known already. */
export function facesOf(f: Floor, w: Wall, outer?: Side | 0): Face[] {
  if (wallLen(w) < 0.01) return [];
  const sides = ([1, -1] as const).map((side) => ({ side, runs: runs(f, w, side) }));
  if (outer === undefined) {
    outer = 0;
    const [p, q] = sides.map((x) => x.runs.some((r) => r.room && !isOutdoor(r.room)));
    if (w.exterior) outer = p !== q ? (p ? -1 : 1) : outerSide(w, footprintPolygon(f));
    else if (p !== q) outer = outerSide(w, footprintPolygon(f)); // drawn as an inner wall, but the home may end there
  }
  return sides.flatMap(({ side, runs }) => runs.map((r) => ({ ...r, w, side, outside: side === outer && !(r.room && !isOutdoor(r.room)) })));
}

/** The wall that carries on in the same plane beyond an end of this one, and the side of it that does. */
export function flushNext(f: Floor, w: Wall, side: Side, end: 'a' | 'b'): { w: Wall; side: Side; end: 'a' | 'b' } | null {
  const p = w[end], d = wallDir(w), out = end === 'b' ? 1 : -1;
  for (const o of f.walls) {
    if (o === w || o.rail || Math.abs(o.thickness - w.thickness) > 0.01) continue;
    const e = dist(o.a, p) < 0.02 ? 'a' : dist(o.b, p) < 0.02 ? 'b' : null;
    if (!e) continue;
    const u = wallDir(o), away = e === 'a' ? 1 : -1, c = d.x * u.x + d.y * u.y;
    if (c * out * away > 0.9998) return { w: o, side: (c > 0 ? side : -side) as Side, end: e };
  }
  return null;
}

/** A face as people see it: with the parts of it on the walls that carry it on (walls are cut in two where another one meets them). */
export function wholeFace(f: Floor, face: Face): Face[] {
  const out = [face];
  for (const end of ['a', 'b'] as const) {
    let at = face, e: 'a' | 'b' = end;
    for (;;) {
      if (e === 'a' ? at.s0 > 1e-3 : at.s1 < wallLen(at.w) - 1e-3) break;
      const n = flushNext(f, at.w, at.side, e);
      if (!n || out.some((x) => x.w === n.w)) break;
      const same = facesOf(f, n.w).filter((x) => x.side === n.side);
      const next = n.end === 'a' ? same[0] : same[same.length - 1];
      if (!next || next.room !== face.room || next.outside !== face.outside) break;
      out.push(next);
      at = next; e = n.end === 'a' ? 'b' : 'a';
    }
  }
  return out;
}

/** The face nearest to a point, seen from the side the point is on. */
export function faceNear(f: Floor, p: Pt, reach: number): Face | null {
  let best: { w: Wall; side: Side; s: number } | null = null, near = reach;
  for (const w of f.walls) {
    if (w.rail) continue;
    const d = wallDir(w), n = wallNormal(w), L = wallLen(w);
    const s = (p.x - w.a.x) * d.x + (p.y - w.a.y) * d.y, off = (p.x - w.a.x) * n.x + (p.y - w.a.y) * n.y;
    const past = Math.max(0, -s, s - L), k = Math.hypot(Math.max(0, Math.abs(off) - w.thickness / 2), past);
    if (k < near) { near = k; best = { w, side: off < 0 ? -1 : 1, s: Math.max(0, Math.min(L, s)) }; }
  }
  return best && faceAt(f, best.w, best.side, best.s);
}
export const faceAt = (f: Floor, w: Wall, side: Side, s: number): Face | null => {
  const all = facesOf(f, w).filter((x) => x.side === side);
  return all.find((x) => s <= x.s1) ?? all[all.length - 1] ?? null;
};

/** Every face that painting this room changes. */
export const roomFaces = (f: Floor, room: Room): Face[] => f.walls.filter((w) => !w.rail).flatMap((w) => facesOf(f, w)).filter((x) => x.room === room && !x.outside);

/** Whether anything on a floor is painted. */
export const hasPaint = (f: Floor) => f.rooms.some((r) => r.paint) || f.walls.some((w) => w.paint);

function setOwn(w: Wall, key: string, v: string | null) {
  const { [key]: _was, ...rest } = w.paint ?? {};
  if (v) rest[key] = v;
  if (Object.keys(rest).length) w.paint = rest; else delete w.paint;
}

/** Paint a face (null: take its paint off), all along the wall. */
export function paintFace(f: Floor, face: Face, color: string | null) {
  for (const x of wholeFace(f, face)) {
    if (x.outside) continue;
    const room = valid(x.room?.paint) ? x.room.paint : null;
    setOwn(x.w, keyOf(x.side, x.room), color === room ? null : color ?? BARE);
  }
}

/** Paint all walls of a room, also those that had a colour of their own. */
export function paintRoom(f: Floor, room: Room, color: string | null) {
  if (color) room.paint = color; else delete room.paint;
  for (const w of f.walls) for (const side of [1, -1] as const) setOwn(w, keyOf(side, room), null);
}

/** The colour of a room's ceiling or the id of its finish, null when it is white. */
export const ceilingOf = (r: Room): string | null => (isColor(r.ceiling) || CEILINGS.some((c) => c.id === r.ceiling) ? r.ceiling! : null);

/** Colours in use in the plan that are not in the list above. */
export function ownPaints(floors: Floor[]): string[] {
  const all = floors.flatMap((f) => [...f.rooms.flatMap((r) => [r.paint, r.ceiling]), ...f.walls.flatMap((w) => Object.values(w.paint ?? {}))]);
  return [...new Set(all.filter(isColor))].filter((c) => !PAINTS.some((p) => p.color === c)).slice(0, 8);
}

// ------------------------------------------------------------------ in the plan

/** The stretches of a face you can see from above: not where a door or window is, nor behind other walls. */
export function openRuns(f: Floor, face: Face): [number, number][] {
  const { w, side } = face, L = wallLen(w), d = wallDir(w), n = wallNormal(w), t = w.thickness / 2;
  const reach = (end: 'a' | 'b') => (endpointConnected(f, w, end) && !flushNext(f, w, side, end) ? t : 0);
  const s0 = face.s0 < 1e-3 ? -reach('a') : face.s0, s1 = face.s1 > L - 1e-3 ? L + reach('b') : face.s1;
  let out: [number, number][] = [[s0, s1]];
  const cut = (a: number, b: number) => { out = out.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]]) as [number, number][]).filter(([p, q]) => q - p > 1e-3); };
  for (const h of wallSolidSpans(f, w).holes) cut(h.s, h.e);
  const o = { x: w.a.x + n.x * side * (t + 0.005), y: w.a.y + n.y * side * (t + 0.005) };
  for (const x of f.walls) {
    if (x === w || x.rail) continue;
    // where the line along the face runs through the other wall
    const u = wallDir(x), v = wallNormal(x), k = endpointConnected(f, x, 'a') ? x.thickness / 2 : 0, j = endpointConnected(f, x, 'b') ? x.thickness / 2 : 0;
    let lo = -Infinity, hi = Infinity;
    for (const [e, from, to] of [[u, -k, wallLen(x) + j], [v, -x.thickness / 2, x.thickness / 2]] as const) {
      const at = (o.x - x.a.x) * e.x + (o.y - x.a.y) * e.y, c = d.x * e.x + d.y * e.y;
      if (Math.abs(c) < 1e-6) { if (at < from || at > to) lo = Infinity; continue; }
      const p = (from - at) / c, q = (to - at) / c;
      lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q));
    }
    if (hi > lo) cut(lo, hi);
  }
  return out;
}

/** The paint of a face, as a band along the edge of the wall. */
export function faceBand(f: Floor, face: Face, attrs: string, grow = 0): string {
  const { w, side } = face, d = wallDir(w), n = wallNormal(w), t = w.thickness / 2, k = Math.min(0.1, w.thickness * 0.35);
  const p = (s: number, e: number) => `${(w.a.x + d.x * s + n.x * side * e).toFixed(4)},${(w.a.y + d.y * s + n.y * side * e).toFixed(4)}`;
  return openRuns(f, face).map(([a, b]) => `<polygon ${attrs} points="${p(a, t - k)} ${p(b, t - k)} ${p(b, t + grow)} ${p(a, t + grow)}"/>`).join('');
}

/** All paint on a floor. */
export function paintSvg(f: Floor): string {
  if (!hasPaint(f)) return '';
  return `<g class="paint" pointer-events="none">${f.walls.filter((w) => !w.rail && !w.remove).flatMap((w) => facesOf(f, w)).map((x) => { const c = paintOf(x); return c ? faceBand(f, x, `fill="${plainColor(c)}"`) : ''; }).join('')}</g>`;
}
