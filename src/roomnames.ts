// What the rooms are called in lists that are grouped by room (shopping list, renovation budget).

import type { Project } from './model';

/** The rooms of a plan by id, each with a name of its own: "Bedroom" and "Bedroom 2", "Hall (1st floor)", or
 *  "Bath (Guest house)" in another building on the plot.
 *  `taken`: a name that no room may have, because the list uses it for something else. */
export function roomNames(p: Project, taken: string): Map<string, string> {
  const out = new Map<string, string>(), used = new Set([taken]);
  const all = p.floors.flatMap((f) => f.rooms.map((r) => ({ r, f })));
  for (const { r, f } of all) {
    const name = r.name.trim() || 'Room', elsewhere = all.some((o) => o.f !== f && (o.r.name.trim() || 'Room') === name);
    const base = elsewhere ? `${name} (${f.name})` : name;
    let label = base;
    for (let n = 2; used.has(label); n++) label = `${base} ${n}`;
    used.add(label);
    out.set(r.id, label);
  }
  for (const b of p.buildings ?? []) for (const r of b.floors.flatMap((f) => f.rooms)) {
    const name = r.name.trim() || 'Room', base = name === b.name ? name : `${name} (${b.name})`;
    let label = base;
    for (let n = 2; used.has(label); n++) label = `${base} ${n}`;
    used.add(label);
    out.set(r.id, label);
  }
  return out;
}
