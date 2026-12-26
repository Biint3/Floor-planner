// Copying what is selected and pasting it: on the same floor, on another one, or in another design. The copy is kept
// in the browser, so it is there in every tab and after a reload.

import { roomsFromWalls } from './autorooms';
import { isBike, isWallMount } from './bikes';
import { WallStop } from './collide';
import { placeReach } from './corners';
import { DEF } from './furniture';
import { dist, projectOnSegment, splitAtJunctions, uid, wallLen, type Floor, type Furniture, type Opening, type Pt, type Room, type Wall } from './model';
import { freeSpot } from './openings';
import { boundsOf, wallsAround, type Ref } from './selection';
import { Riders, standsOn } from './surfaces';
import { isTerraceSteps } from './structure';
import { stepsSnap } from './terrace';
import { isTvMount, mountSnap } from './tvmount';
import { putDown } from './unpack';
import { lineUp, linesUp } from './unitsnap';
import { isDressing } from './curtains';
import { dressAt } from './windowfit';
import { backToWall, wallSnap } from './wallsnap';

export interface Clip {
  /** The design and the floor it was copied from. */
  from: string;
  /** What it is, in words. */
  label: string;
  walls: Wall[];
  /** The doors and windows of those walls. */
  openings: Opening[];
  /** Doors and windows without their wall, and where they were. */
  loose: { o: Opening; at: Pt }[];
  rooms: Room[];
  furniture: Furniture[];
  /** What stands on that furniture. */
  riders: Furniture[];
  /** The middle of it all. */
  mid: Pt;
}

const KEY = 'fp.clipboard.v1';
let inMemory: Clip | null = null;

export function keepClip(c: Clip | null) {
  inMemory = c;
  try { if (c) localStorage.setItem(KEY, JSON.stringify(c)); else localStorage.removeItem(KEY); } catch { /* storage is full or off: this tab still has it */ }
}
/** What was copied last, in this tab or another one. */
export function clipNow(): Clip | null {
  try {
    const s = localStorage.getItem(KEY);
    if (s) return JSON.parse(s) as Clip;
  } catch { /* no storage */ }
  return inMemory;
}

/** What can be copied of a selection; null when that is nothing. A floor only goes along with the walls around it. */
export function clipOf(f: Floor, items: Ref[], from: string, label: string): Clip | null {
  const has = (t: Ref['type'], id: string) => items.some((r) => r.type === t && r.id === id);
  const walls = f.walls.filter((w) => has('wall', w.id)), on = new Set(walls.map((w) => w.id));
  const rooms = f.rooms.filter((r) => { const around = has('room', r.id) ? wallsAround(f, r) : []; return around.length > 0 && around.every((w) => on.has(w.id)); });
  const loose = f.openings.filter((o) => has('opening', o.id) && !on.has(o.wallId)).flatMap((o) => {
    const w = f.walls.find((x) => x.id === o.wallId);
    return w ? [{ o, at: { x: w.a.x + (w.b.x - w.a.x) * o.t, y: w.a.y + (w.b.y - w.a.y) * o.t } }] : [];
  });
  const furniture = f.furniture.filter((x) => has('furniture', x.id)), ids = new Set(furniture.map((x) => x.id));
  const riding = new Set(furniture.flatMap((x) => new Riders(f, x).ids)), riders = f.furniture.filter((x) => riding.has(x.id) && !ids.has(x.id));
  const taken: Ref[] = [...walls.map((w) => ({ type: 'wall' as const, id: w.id })), ...loose.map((l) => ({ type: 'opening' as const, id: l.o.id })), ...furniture.map((x) => ({ type: 'furniture' as const, id: x.id }))];
  const b = boundsOf(f, taken);
  if (!b) return null;
  return structuredClone({ from, label, walls, openings: f.openings.filter((o) => on.has(o.wallId)), loose, rooms, furniture, riders, mid: { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 } });
}

/** Where a piece goes when it is put down at `p`: at the wall, the row of units or the post it belongs to, if one is near. */
export function spotFor(f: Floor, fu: Furniture, p: Pt): Partial<Furniture> | null {
  const def = DEF[fu.kind];
  if (!def) return null;
  return linesUp(fu.kind) ? lineUp(f, fu, p, placeReach(fu)) : isTvMount(fu.kind) ? mountSnap(f, p, fu.w, fu.d) : isTerraceSteps(fu.kind) ? stepsSnap(f, p, fu.w, fu.d)
    : isDressing(fu.kind) ? dressAt(f, fu, p) : def.wall || (isBike(fu.kind) && isWallMount(fu.mount)) ? wallSnap(f, p, fu.w, fu.d)
      : def.against ? backToWall(f, new WallStop(f), { ...fu, x: p.x, y: p.y }, true) : null;
}

const move = (p: Pt, d: Pt): Pt => ({ x: +(p.x + d.x).toFixed(4), y: +(p.y + d.y).toFixed(4) });
const near = (p: Pt, q: Pt, r = 0.02) => dist(p, q) < r;
const sameWall = (v: Wall, w: Wall) => (near(v.a, w.a) && near(v.b, w.b)) || (near(v.a, w.b) && near(v.b, w.a));
const samePiece = (v: Furniture, w: Furniture, r?: number) => v.kind === w.kind && near(v, w, r) && Math.abs((v.z ?? 0) - (w.z ?? 0)) < 0.05;

export interface Pasted {
  /** The new things, to select them. */
  items: Ref[];
  /** Doors and windows that found no wall with room for them. */
  noWall: number;
  /** Things that stood in that very place already. */
  there: number;
}

/** Puts a copy on a floor with its middle at `at`, or in the place it was copied from when that is null. `reach`: how far
 *  from a wall a door or window may be put down (m). */
export function pasteClip(f: Floor, c: Clip, at: Pt | null, reach = 0.5): Pasted {
  const out: Pasted = { items: [], noWall: 0, there: 0 };
  const clip = structuredClone(c), pieces = clip.furniture.filter((x) => DEF[x.kind]), single = pieces.length === 1 && !clip.walls.length && !clip.loose.length ? pieces[0] : null;
  let by: Pt = at ? { x: at.x - clip.mid.x, y: at.y - clip.mid.y } : { x: 0, y: 0 }, spot: Partial<Furniture> | null = null;
  if (at) {
    // never right on top of the first one, where it would not be seen
    for (let i = 0; i < 20; i++, by = { x: by.x + 0.3, y: by.y + 0.3 }) {
      spot = single ? spotFor(f, single, move(single, by)) : null;
      const covers = pieces.some((x) => { const to = { ...x, ...move(x, by), ...spot }; return f.furniture.some((o) => samePiece(o, to, 0.15)); })
        || clip.walls.some((w) => f.walls.some((o) => sameWall(o, { ...w, a: move(w.a, by), b: move(w.b, by) })));
      if (!covers) break;
    }
  }

  // walls first: the rest stands between them. In a place that has the same wall already, that one is used
  const before = f.walls.map((w) => ({ ...w, a: { ...w.a }, b: { ...w.b } }));
  const wallId = new Map<string, string>(), roomId = new Map<string, string>(), newWalls: Wall[] = [];
  for (const w of clip.walls) {
    const to: Wall = { ...w, id: uid('w'), a: move(w.a, by), b: move(w.b, by) }, old = f.walls.find((o) => sameWall(o, to));
    if (old) { out.there++; continue; }
    wallId.set(w.id, to.id);
    newWalls.push(to);
  }
  for (const r of clip.rooms) {
    const poly = r.poly.map((p) => move(p, by)), old = f.rooms.find((o) => o.poly.length === poly.length && o.poly.every((p) => poly.some((q) => near(p, q))));
    if (old) { out.there++; roomId.set(r.id, old.id); continue; }
    const to: Room = { ...r, id: uid('r'), poly, ...(r.labels ? { labels: r.labels.map((l) => ({ ...l, ...move(l, by) })) } : {}) };
    roomId.set(r.id, to.id);
    f.rooms.push(to);
    out.items.push({ type: 'room', id: to.id });
  }
  // paint is kept by side and room; that of a room that did not come along goes
  for (const w of newWalls) if (w.paint) {
    const own = Object.entries(w.paint).flatMap(([k, v]) => { const room = k.slice(1), to = room ? roomId.get(room) : ''; return to === undefined ? [] : [[k[0] + to, v]]; });
    if (own.length) w.paint = Object.fromEntries(own) as Record<string, string>; else delete w.paint;
  }
  f.walls.push(...newWalls);
  for (const o of clip.openings) { const to = wallId.get(o.wallId); if (to) f.openings.push({ ...o, id: uid('o'), wallId: to }); }
  if (newWalls.length) {
    const lines = newWalls.map((w) => ({ a: { ...w.a }, b: { ...w.b } })), was = new Set(f.walls.map((w) => w.id));
    splitAtJunctions(f);
    // a new wall that was cut in two is selected whole
    const parts = f.walls.filter((w) => newWalls.includes(w) || (!was.has(w.id) && lines.some((l) => [w.a, w.b].every((p) => projectOnSegment(p, l.a, l.b).d < 0.01))));
    out.items.push(...parts.map((w) => ({ type: 'wall' as const, id: w.id })));
    roomsFromWalls(f, before);
  }

  for (const { o, at: was } of clip.loose) {
    const p = move(was, by), id = uid('o');
    const walls = f.walls.filter((w) => wallLen(w) > 0.05 && !(w.rail && o.kind === 'window')).map((w) => ({ w, pr: projectOnSegment(p, w.a, w.b) }))
      .filter((x) => x.pr.d <= x.w.thickness / 2 + reach).sort((a, b) => a.pr.d - b.pr.d);
    const hit = walls[0], u = hit && hit.pr.t * wallLen(hit.w);
    if (hit && !at && f.openings.some((x) => x.wallId === hit.w.id && x.kind === o.kind && Math.abs(x.t * wallLen(hit.w) - u) < 0.05)) { out.there++; continue; }
    const to: Opening | null = hit ? { ...o, id, wallId: hit.w.id } : null, spotOn = to && freeSpot(f, hit.w, to, u);
    if (!to || spotOn === null) { out.noWall++; continue; }
    to.t = spotOn / wallLen(hit.w);
    f.openings.push(to);
    out.items.push({ type: 'opening', id });
  }

  const put = (x: Furniture): Furniture | null => {
    const to: Furniture = { ...x, id: uid('f'), ...move(x, by) };
    if (!at && f.furniture.some((o) => samePiece(o, to))) { out.there++; return null; }
    f.furniture.push(to);
    return to;
  };
  const made = pieces.map(put).filter((x) => !!x);
  const on = clip.riders.filter((x) => DEF[x.kind]).map(put).filter((x) => !!x);
  if (single && made[0] && spot) {
    // what stands on it goes along to the wall
    const base = made[0], riders = new Riders({ ...f, furniture: [base, ...on] }, base);
    Object.assign(base, spot);
    riders.follow();
  }
  for (const x of made) if (standsOn(x.kind)) putDown(f, x);
  out.items.push(...made.map((x) => ({ type: 'furniture' as const, id: x.id })));
  return out;
}
