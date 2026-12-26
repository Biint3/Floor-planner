// Favourite pieces of furniture: the star on every tile of the furniture panel. One small document, synced under the
// key "favourites". Every entry carries the time it was starred or unstarred, so two devices' changes merge piece by piece.

const LS = 'fp.favourites';

interface Star { at: number; gone?: boolean }
type Stars = Record<string, Star>;

/** A piece is known by its kind, one of my bikes by its base and its own id. */
export const favKey = (kind: string, bikeId?: string) => (bikeId ? `${kind}/${bikeId}` : kind);

function parse(text: string | null): Stars {
  try {
    const v = JSON.parse(text || 'null') as Stars | null;
    return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, s]) => typeof s?.at === 'number')) : {};
  } catch { return {}; }
}
/** The same stars always give the same text, so a merge without news is not a change. */
const text = (s: Stars) => JSON.stringify(Object.fromEntries(Object.entries(s).sort(([a], [b]) => (a < b ? -1 : 1))));

export const favouritesStored = () => localStorage.getItem(LS);
export const storeFavourites = (t: string | null) => { if (t) localStorage.setItem(LS, t); else localStorage.removeItem(LS); };

export function mergeFavourites(a: string, b: string): string {
  const out = parse(a);
  for (const [k, s] of Object.entries(parse(b))) if (!out[k] || s.at > out[k].at) out[k] = s;
  return text(out);
}

/** The keys of the favourites, the newest first. */
export const favourites = (): string[] => Object.entries(parse(favouritesStored())).filter(([, s]) => !s.gone).sort(([, a], [, b]) => b.at - a.at).map(([k]) => k);

/** Stars a piece, or takes its star away; true when it is a favourite now. */
export function toggleFavourite(key: string): boolean {
  const s = parse(favouritesStored()), on = !s[key] || !!s[key].gone;
  s[key] = on ? { at: Date.now() } : { at: Date.now(), gone: true };
  storeFavourites(text(s));
  dispatchEvent(new Event('fp:saved'));
  return on;
}
