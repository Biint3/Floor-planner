// A case is one home (a flat, a house, a room) with its variants: the designs you try for it. Every variant is a
// project of its own in storage and in sync, so an edit to one never touches the others, and older versions of
// the app and the Apartment analyzer keep reading them. What makes them one case:
//  - `caseId`: the id of the case they belong to, which is the id of its first design (that one needs no caseId);
//  - or the same flat's address as their name (flat.ts), which is how the analyzer finds a flat's designs.
//  - or the shared case they are in (shares.ts): exactly its projects are one case, so a design of one's own for the
//    same address never slips into a case other people see.
// All variants of a case carry the case's name as their `name` and differ by their `variant` label.

import { addrKey, isAddress } from './flat';
import type { Project } from './model';
import { shareOf, type Share } from './shares';

export interface Case {
  /** What a new variant takes as its `caseId`. */
  id: string;
  name: string;
  /** The home as it is today first, when there is one, then oldest first. */
  variants: Project[];
  /** When any of its variants was last changed (ms). */
  updated: number;
  /** Other people have it too. */
  share?: Share;
}

export const caseKey = (p: Project) => p.caseId || p.id;

function flatKey(p: Project): string | null {
  const k = isAddress(p.name) ? addrKey(p.name) : null;
  return k && `${k.street}|${k.unit}`;
}

const older = (a: Project, b: Project) => +!!b.asIs - +!!a.asIs || (a.created ?? 0) - (b.created ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** All projects grouped into cases, the most recently changed case first. */
export function casesOf(all: Project[]): Case[] {
  const groups: Project[][] = [];
  const at = new Map<string, Project[]>();
  for (const p of all) {
    const share = shareOf(p), flat = share ? null : flatKey(p);
    const keys = share ? [`share:${share.id}`] : [`id:${caseKey(p)}`, ...(flat ? [`flat:${flat}`] : [])];
    const found = [...new Set(keys.map((k) => at.get(k)).filter((g): g is Project[] => !!g))];
    const g = found[0] ?? [];
    if (!found.length) groups.push(g);
    g.push(p);
    // it links two groups: they are one case
    for (const o of found.slice(1)) {
      g.push(...o);
      groups.splice(groups.indexOf(o), 1);
      for (const [k, v] of at) if (v === o) at.set(k, g);
    }
    for (const k of keys) at.set(k, g);
  }
  return groups.map((g) => {
    const variants = g.sort(older);
    const share = shareOf(variants[0]);
    return { id: share?.caseId ?? caseKey(variants[0]), ...(share ? { share } : {}), name: variants[0].name, variants, updated: Math.max(...variants.map((v) => v.updated)) };
  }).sort((a, b) => b.updated - a.updated);
}

/** The case p belongs to (p itself may not be stored yet; the given p is used in place of its stored copy). */
export function caseOf(p: Project, all: Project[]): Case {
  const list = all.some((x) => x.id === p.id) ? all.map((x) => (x.id === p.id ? p : x)) : [...all, p];
  return casesOf(list).find((c) => c.variants.some((v) => v.id === p.id))!;
}

/** What tells a name apart from the case's: "Living room - Studio" in the case "Living room" is "Studio". */
function ownPart(name: string, caseName: string): string {
  const n = name.trim(), c = caseName.trim();
  if (n.toLowerCase() === c.toLowerCase()) return '';
  if (!n.toLowerCase().startsWith(c.toLowerCase())) return n;
  return n.slice(c.length).replace(/^[\s\-–—:·,(]+/, '').replace(/^([^(]*)\)$/, '$1').trim() || n;
}

/** A variant's label; one without gets "Variant 1", "Variant 2"… by its place in the case. */
export function variantLabel(p: Project, c: Case): string {
  // a flat's address may be written in two ways: that is not a label
  return p.variant?.trim() || (flatKey(p) && flatKey(p) === flatKey(c.variants[0]) ? '' : ownPart(p.name, c.name))
    || (p.asIs ? 'Current state' : `Variant ${Math.max(0, c.variants.filter((x) => !x.asIs).findIndex((x) => x.id === p.id)) + 1}`);
}

/** `label`, or "label 2", "label 3"… when the case has that one already. */
export function freeLabel(label: string, c: Case, except: string[] = []): string {
  const used = new Set(c.variants.filter((v) => !except.includes(v.id)).map((v) => variantLabel(v, c).toLowerCase()));
  let out = label;
  for (let n = 2; used.has(out.toLowerCase()); n++) out = `${label} ${n}`;
  return out;
}

/** "Variant n" for the next variant. */
export function nextLabel(c: Case): string {
  const used = new Set(c.variants.map((v) => variantLabel(v, c).toLowerCase()));
  let n = c.variants.filter((v) => !v.asIs).length + 1;
  while (used.has(`variant ${n}`)) n++;
  return `Variant ${n}`;
}

/** The label a project gets when it moves from its case into another one. */
export function labelIn(p: Project, from: Case, to: Case): string {
  const own = p.variant?.trim() || (from.variants.length > 1 ? variantLabel(p, from) : '');
  const name = ownPart(from.name, to.name);
  // "Studio" from the case "Attic" says more as "Attic, Studio" when all of Attic moves in
  const label = !own ? name || nextLabel(to) : name && from.variants.length > 1 && name !== own ? `${name}, ${own}` : own;
  return freeLabel(label, to);
}
