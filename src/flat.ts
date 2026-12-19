// A design belongs to a flat by its name: the brochure import names a project after the flat's address,
// and the Apartment analyzer (apartments.kontoro.app) finds the flat's case by that address. One flat has
// one case there, but may have several designs here: variants (e.g. "Open kitchen"), which all keep the
// flat's address as their name and differ by their variant label.

import type { Project } from './model';

/** "Prøvegade Allé 12, st. th., 2400 København NV" -> { street: 'provegadealle12', unit: 'stth' }.
 *  The same rule as the analyzer's addrKey (js/floorplan.js), so both apps agree on which flat a name is. */
export function addrKey(s: string): { street: string; unit: string } | null {
  const plain = String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/æ/g, 'ae');
  const parts = plain.split(',').map((x) => x.trim()).filter((x) => x && !/^\d{4}\b/.test(x));
  if (!parts.length) return null;
  const compact = (x: string) => x.replace(/[^a-z0-9]/g, '');
  const m = /^(.*?\d+\s?[a-z]?)\b\s+((?:st|stuen|kl|kld|\d{1,2})\.?\s*(?:tv|th|mf)?\.?)$/.exec(parts[0]);
  const street = compact(m ? m[1] : parts[0]);
  const unit = compact([m ? m[2] : '', ...parts.slice(1)].join(' ')).replace(/^stuen/, 'st').replace(/^kld/, 'kl');
  return street ? { street, unit } : null;
}

/** Whether a project name reads as a flat's address (a street with a house number). */
export const isAddress = (name: string) => /[a-zæøå].*\d/i.test(name) && !!addrKey(name);

/** The designs of the same flat as p (p included), oldest first. */
export function variantsOf(p: Project, all: Project[]): Project[] {
  const k = isAddress(p.name) ? addrKey(p.name) : null;
  const list = all.some((x) => x.id === p.id) ? all : [...all, p];
  if (!k) return list.filter((x) => x.id === p.id);
  return list.filter((x) => { const o = addrKey(x.name); return o && o.street === k.street && o.unit === k.unit; })
    .sort((a, b) => (a.created ?? 0) - (b.created ?? 0) || a.id.localeCompare(b.id));
}

/** A label for a variant without one: "Variant 1", "Variant 2"… by its place among the flat's designs. */
export const variantLabel = (p: Project, variants: Project[]) =>
  p.variant?.trim() || `Variant ${Math.max(1, variants.findIndex((x) => x.id === p.id) + 1)}`;

const ANALYZER = 'https://apartments.kontoro.app';
/** The analyzer's address (local development: localStorage 'fp.analyzerUrl'). */
const analyzerBase = () => { try { return (localStorage.getItem('fp.analyzerUrl') || ANALYZER).replace(/\/+$/, ''); } catch { return ANALYZER; } };

/** The flat's case in the analyzer: it looks the case up by the address (#flat=<address>). */
export const caseUrl = (p: Project) => `${analyzerBase()}/#flat=${encodeURIComponent(p.name.trim())}`;
