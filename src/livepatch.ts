// What someone has changed in a plan but not saved yet, small enough to send while they drag (live.ts): per floor, the
// changed values of each wall, opening, room and piece of furniture. The others only draw it over their own copy of
// the plan; the change itself arrives with the sync.

import { allFloors, type Floor, type Project } from './model';
import { same } from './merge';

const LISTS = ['walls', 'openings', 'rooms', 'furniture'] as const;
type List = (typeof LISTS)[number];
type Values = Record<string, unknown>;
/** By floor id, list and entry id. `null`: deleted. A value that is `null` was taken out. */
export type Patch = Record<string, Partial<Record<List, Record<string, Values | null>>>>;

type Entry = Values & { id: string };
const entries = (f: Floor, l: List) => f[l] as unknown as Entry[];

/** What `to` has different from `from`. */
export function planDiff(from: Project, to: Project): Patch {
  const out: Patch = {};
  const was = allFloors(from);
  for (const f of allFloors(to)) {
    const g = was.find((x) => x.id === f.id);
    if (!g) continue; // a new floor comes with the sync
    for (const l of LISTS) {
      const old = new Map(entries(g, l).map((x) => [x.id, x]));
      const put = (id: string, v: Values | null) => { ((out[f.id] ??= {})[l] ??= {})[id] = v; };
      for (const x of entries(f, l)) {
        const w = old.get(x.id);
        old.delete(x.id);
        if (!w) { put(x.id, x); continue; }
        const v: Values = {};
        for (const k of new Set([...Object.keys(w), ...Object.keys(x)])) if (!same(w[k], x[k])) v[k] = x[k] ?? null;
        if (Object.keys(v).length) put(x.id, v);
      }
      for (const id of old.keys()) put(id, null);
    }
  }
  return out;
}

export const isEmpty = (p: Patch) => !Object.keys(p).length;
export const patchedIds = (p: Patch) => new Set(Object.values(p).flatMap((f) => Object.values(f).flatMap((l) => Object.keys(l ?? {}))));

/** `p` with a patch drawn in, as a new plan that shares everything unchanged. Entries in `not` (what this person is
 *  changing themselves) stay, and so does what `ok` refuses. */
export function patched(p: Project, patch: Patch, not: Set<string>, ok: (list: List, x: Entry) => boolean = () => true): Project {
  if (isEmpty(patch)) return p;
  const draw = (floors: Floor[]) => floors.map((f) => {
      const lists = patch[f.id];
      if (!lists) return f;
      const out = { ...f } as unknown as Record<List, Entry[]>;
      for (const l of LISTS) {
        const ch = lists[l];
        if (!ch) continue;
        const has = new Set<string>();
        out[l] = entries(f, l).flatMap((x) => {
          has.add(x.id);
          if (!(x.id in ch) || not.has(x.id)) return [x];
          const v = ch[x.id];
          if (!v) return [];
          const y = Object.fromEntries(Object.entries({ ...x, ...v }).filter(([, a]) => a !== null)) as Entry;
          return [ok(l, y) ? y : x];
        });
        for (const [id, v] of Object.entries(ch)) if (v && v.id === id && !has.has(id) && !not.has(id) && ok(l, v as Entry)) out[l].push(v as Entry);
      }
      const walls = new Set(out.walls.map((w) => w.id));
      out.openings = out.openings.filter((o) => walls.has(o.wallId as string));
      return out as unknown as Floor;
    });
  return { ...p, floors: draw(p.floors), ...(p.buildings ? { buildings: p.buildings.map((b) => ({ ...b, floors: draw(b.floors) })) } : {}) };
}
