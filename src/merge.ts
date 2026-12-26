// Two people changed the same plan at the same time: put both sets of changes in one plan. Compared with the version
// both started from (`base`), every wall, opening, room and piece of furniture is merged on its own, value by value.
// Where both changed the very same value, `mine` stays; what one of them deleted is gone.

import { allFloors, type Building, type Project } from './model';
import { syncHash } from './sync-core';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);

export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!isObj(a) || !isObj(b)) return false;
  // a value that is undefined is not in the stored text either
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same(a[k], b[k]));
}

/** The entries by their id (or `kind`, for My items); null when they can't be told apart. */
function byId(list: unknown[]): Map<string, unknown> | null {
  const out = new Map<string, unknown>();
  for (const x of list) {
    const id = isObj(x) ? (x.id ?? x.kind) : undefined;
    if (typeof id !== 'string' || out.has(id)) return null;
    out.set(id, x);
  }
  return out;
}

function mergeLists(b: unknown[], a: unknown[], t: unknown[]): unknown[] {
  const B = byId(b), A = byId(a), T = byId(t);
  if (!B || !A || !T) return a.length === t.length && b.length === t.length ? a.map((x, i) => merge(b[i], x, t[i])) : a;
  const out = new Map<string, unknown>();
  for (const [id, x] of A) if (T.has(id)) out.set(id, merge(B.get(id), x, T.get(id))); else if (!B.has(id)) out.set(id, x);
  for (const [id, x] of T) if (!A.has(id) && !B.has(id)) out.set(id, x);
  // in the order of whoever moved things around (mine, if both did), new entries after the one they followed
  const kept = (m: Map<string, unknown>) => [...m.keys()].filter((id) => A.has(id) && T.has(id) && B.has(id)).join('\n');
  const [first, second] = kept(A) === kept(B) ? [T, A] : [A, T];
  const order = [...first.keys()].filter((id) => out.has(id));
  let prev = -1;
  for (const id of second.keys()) {
    if (!out.has(id)) continue;
    const at = order.indexOf(id);
    if (at >= 0) prev = at; else order.splice(++prev, 0, id);
  }
  return order.map((id) => out.get(id));
}

function merge(b: unknown, a: unknown, t: unknown): unknown {
  if (same(a, t) || same(b, t)) return a;
  if (same(b, a)) return t;
  if (Array.isArray(a) && Array.isArray(t)) return mergeLists(Array.isArray(b) ? b : [], a, t);
  if (!isObj(a) || !isObj(t)) return a;
  const out: Obj = {}, from = isObj(b) ? b : {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(t)])) {
    const v = merge(from[k], a[k], t[k]);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export const samePlan = (a: Project, b: Project) => same({ ...a, updated: 0 }, { ...b, updated: 0 });

/** Its `updated` is mine: the caller decides when the result counts as changed. */
export function mergePlans(base: Project, mine: Project, theirs: Project): Project {
  const p = fat(merge(thin(base), thin(mine), thin(theirs)) as Project);
  if (!p.floors.length) p.floors = mine.floors; // each deleted another one: a plan has at least one floor
  // a door put in a wall that the other one took down
  for (const b of p.buildings ?? []) if (!b.floors.length) b.floors = mine.buildings?.find((x) => x.id === b.id)?.floors ?? [];
  for (const f of allFloors(p)) { const walls = new Set(f.walls.map((w) => w.id)); f.openings = f.openings.filter((o) => walls.has(o.wallId)); }
  p.updated = mine.updated;
  return p;
}

/** The same for only the buildings on the plot: what `mine` changed since `base`, put into `theirs`. */
export function mergeBuildings(base: Building[], mine: Building[], theirs: Building[]): Building[] {
  const out = mergeLists(base, mine, theirs) as Building[];
  for (const b of out) for (const f of b.floors) { const walls = new Set(f.walls.map((w) => w.id)); f.openings = f.openings.filter((o) => walls.has(o.wallId)); }
  return out;
}

// ------------------------------------------------------------------ without the pictures

const big = new Map<string, string>();
const walk = (x: unknown, fn: (s: string) => string): unknown => (typeof x === 'string' ? fn(x)
  : Array.isArray(x) ? x.map((y) => walk(y, fn)) : isObj(x) ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, walk(y, fn)])) : x);

/** A copy with a short mark in place of each imported plan picture, which can be megabytes. */
export const thin = (p: Project) => walk(p, (s) => {
  if (s.length < 2000) return s;
  const mark = `~big:${syncHash(s)}`;
  big.set(mark, s);
  return mark;
}) as Project;
/** The pictures back in, for a copy made since the page was opened. */
export const fat = (p: Project) => walk(p, (s) => (s.startsWith('~big:') ? big.get(s) ?? s : s)) as Project;
