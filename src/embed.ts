// View-only mode for showing a design inside another app, the Apartment analyzer's case page:
// https://floor-planner.kontoro.app/#embed=<project id>. Nothing is edited or saved; the page only shows
// the plan and the 3D views. It tells the page around it which designs there are (name, area, rooms)
// with postMessage, and only to the analyzer's own sites, so the analyzer can find the design of a flat
// by its address. The hash is never sent to a server.

import { clean } from './clean';
import { polyArea, type Project } from './model';
import { renoBudget } from './reno';
import { sunlight } from './sun';

export const EMBED = /^#embed\b/.test(location.hash);

/** #embed-shared: the analyzer's shared list, opened by a visitor. The designs are the owner's and are handed over by
 *  the page around it; nothing stored in this browser is shown or changed, and nothing is synced. */
export const SHARED = /^#embed-shared\b/.test(location.hash);

/** The project the embedding page asks for, from #embed=<id>. */
export const embedId = (): string | null => /^#embed(?:-shared)?=([\w-]+)/.exec(location.hash)?.[1] ?? null;

/** Pages that may embed the planner and hear about its designs: the kontoro.app apps, and local development. */
const ALLOWED = /^https:\/\/([a-z0-9-]+\.)*kontoro\.app$|^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function parentOrigin(): string | null {
  if (window.parent === window) return null;
  let o = (location as Location & { ancestorOrigins?: DOMStringList }).ancestorOrigins?.[0] ?? '';
  if (!o && document.referrer) try { o = new URL(document.referrer).origin; } catch { /* no referrer */ }
  return ALLOWED.test(o) ? o : null;
}

export interface DesignSummary {
  id: string;
  name: string;
  /** Variant label, when the flat has several designs (all named after its address). */
  variant?: string;
  updated: number;
  floors: number;
  /** Floor area of the rooms, without decks and garages (m²). */
  area: number;
  rooms: { name: string; type: string; area: number }[];
  /** The renovation budget, when any job is ticked: the range in kr and the jobs. */
  reno?: { low: number; high: number; jobs: { label: string; low: number; high: number }[] };
  /** Sunlight per room (first floor with windows), when north is set: hours of direct sun on 21 Dec, 20 Mar, 21 Jun. */
  sun?: { north: number; rooms: { name: string; type: string; facing: string; dec: number; mar: number; jun: number; decFrom?: string; decTo?: string }[] };
}

export function designSummary(p: Project): DesignSummary {
  const rooms = p.floors.flatMap((f) => f.rooms.map((r) => ({ name: r.name, type: r.type, area: Math.round(polyArea(r.poly) * 10) / 10 })));
  const area = rooms.filter((r) => r.type !== 'deck' && r.type !== 'garage').reduce((s, r) => s + r.area, 0);
  const out: DesignSummary = { id: p.id, name: p.name, ...(p.variant ? { variant: p.variant } : {}), updated: p.updated, floors: p.floors.length, area: Math.round(area * 10) / 10, rooms };
  const b = renoBudget(p);
  if (b.lines.length) out.reno = { low: b.low, high: b.high, jobs: b.lines.map((l) => ({ label: l.label, low: Math.round(l.low), high: Math.round(l.high) })) };
  if (p.north != null) {
    const sun = p.floors.map((_, i) => sunlight(p, i) ?? []).find((x) => x.length) ?? [];
    const t = (h: number | null) => (h == null ? undefined : `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`);
    out.sun = { north: p.north, rooms: sun.map((r) => ({ name: r.name, type: r.type, facing: r.facing, dec: r.days.dec.hours, mar: r.days.mar.hours, jun: r.days.jun.hours, decFrom: t(r.days.dec.from), decTo: t(r.days.dec.to) })) };
  }
  return out;
}

/** What the page around a shared list hands over: the designs, and the owner's own furniture and bikes in them. */
export interface SharedDesigns { projects: Project[]; items: unknown[]; bikes: unknown[] }

/** #embed-shared: ask the page around for the designs, and take them when they come. */
export function askShared(take: (d: SharedDesigns) => void) {
  const o = parentOrigin();
  if (!o) return;
  const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
  addEventListener('message', (e: MessageEvent) => {
    const d = e.data as { source?: string; kind?: string; projects?: unknown; items?: unknown; bikes?: unknown } | null;
    if (e.origin !== o || e.source !== parent || d?.source !== 'apartment-analyzer' || d.kind !== 'designs') return;
    take({ projects: list(clean(d.projects)).filter((p): p is Project => Array.isArray((p as Project | null)?.floors)), items: list(d.items), bikes: list(d.bikes) });
  });
  parent.postMessage({ source: 'floor-planner', kind: 'ready' }, o);
}

/** Tell the embedding page what designs there are and which one is shown. */
export function tellParent(projects: Project[], shown: string | null) {
  const o = parentOrigin();
  if (!o) return;
  parent.postMessage({ source: 'floor-planner', kind: 'designs', designs: projects.map(designSummary), shown }, o);
}
