// Email sign-in and sync of projects, My items, My bikes and settings through the app's Worker
// (worker/sync.js). The engine and the button are shared with the Apartment analyzer (sync-core.js, sync-ui.js).
// The Anthropic API key and imported 3D model files stay in this browser.

import { createSync, syncHash, type SyncState } from './sync-core';
import { mountSyncButton } from './sync-ui';
import { allFloors, type Project } from './model';
import { store } from './store';
import { isMyItem, loadMyItems, myItem, showForeignItems } from './myitems';
import { myBike, reloadMyBikes, showForeignBikes } from './bikes';
import { clean } from './clean';
import { messageCame, typingCame } from './chat';
import { agreedNow, connectLive, liveOn, startLive, type Spot } from './live';
import { mergePlans, samePlan, thin } from './merge';
import { forgetShares, lookNow, refreshShares, shareOf, startShares } from './shares';
import { filingStored, mergeFiling, storeFiling } from './folders';
import { favouritesStored, mergeFavourites, storeFavourites } from './favourites';

const LS_ITEMS = 'fp.myItems';
const LS_BIKES = 'fp.myBikes';
const SETTINGS = ['fp.wallT', 'fp.model'];

const settingsText = () => JSON.stringify(Object.fromEntries(SETTINGS.map((k) => [k, localStorage.getItem(k)]).filter(([, v]) => v != null)));

/** A tab still running a version of the app from before folders or favourites notes their documents as synced without
 *  storing them. Forget that note, so this version fetches and merges them instead of writing over them. */
function freshNotes() {
  try {
    const last = JSON.parse(localStorage.getItem('fp.sync.last') || 'null') as { docs?: Record<string, { f?: string }> } | null;
    const docs = last?.docs, unread = ['cases', 'favourites'].filter((k) => docs?.[k] && docs[k].f === undefined);
    if (!docs || !unread.length) return;
    for (const k of unread) delete docs[k];
    localStorage.setItem('fp.sync.last', JSON.stringify(last));
  } catch { /* no note */ }
}

// ------------------------------------------------------------------ plans in shared cases (shares.ts)
// Of each, the version this browser and the server last agreed on is kept, without its pictures. Changes made on both
// sides since are then merged into one plan (merge.ts), where a plan of one's own gets a copy beside it.

const BASE = 'fp.base.';
const parse = (text: string | null) => { try { const p = JSON.parse(text || 'null') as Project | null; return p && Array.isArray(p.floors) ? p : null; } catch { return null; } };
let agreed: Project | null = null;
/** The agreed version of the open plan, read once. */
const agreedOn = (id: string) => (agreed?.id === id ? agreed : (agreed = parse(localStorage.getItem(BASE + id))));
function keepBase(p: Project) {
  if (p.id === store.whole.id || p.id === agreed?.id) agreed = structuredClone(p);
  try { localStorage.setItem(BASE + p.id, JSON.stringify(thin(p))); } catch { localStorage.removeItem(BASE + p.id); }
}

/** Note the agreed version of plans that were only now shared, and forget those no longer shared. */
function tidyBases() {
  const all = store.listProjects();
  let last: Record<string, { f?: string }> = {};
  try { last = (JSON.parse(localStorage.getItem('fp.sync.last') || 'null') as { docs?: typeof last } | null)?.docs ?? {}; } catch { /* no note */ }
  for (const p of all) if (shareOf(p) && !localStorage.getItem(BASE + p.id) && last[`project:${p.id}`]?.f === `${p.updated}`) keepBase(p);
  const shared = new Set(all.filter((p) => shareOf(p)).map((p) => BASE + p.id));
  for (const k of Object.keys(localStorage)) if (k.startsWith(BASE) && !shared.has(k)) localStorage.removeItem(k);
}

/** The plan with the My items and My bikes in it that it needs to be drawn elsewhere. */
function withOwn(p: Project): Project {
  const fu = allFloors(p).flatMap((f) => f.furniture);
  const items = [...new Set(fu.map((x) => x.kind).filter(isMyItem))].sort().map((k) => myItem(k) ?? p.own?.items?.find((i) => i.kind === k)).filter((x) => !!x);
  const bikes = [...new Set(fu.map((x) => x.bikeId ?? ''))].sort().map((id) => myBike(id) ?? p.own?.bikes?.find((b) => b.id === id)).filter((x) => !!x);
  const { own: _, ...rest } = p;
  return items.length || bikes.length ? { ...rest, own: { items, bikes } } : rest;
}

/** Take over the items and bikes that came with shared plans. */
function showForeign(): boolean {
  const own = store.listProjects().filter((p) => p.own && shareOf(p)).map((p) => p.own!);
  showForeignBikes(own.flatMap((o) => o.bikes ?? []));
  return showForeignItems(own.flatMap((o) => o.items ?? []));
}

/** `hold` says when the open plan must not be replaced (something is being dragged or typed). */
export function startSync(host: HTMLElement, changed: (what: string) => void, live?: { hold: () => boolean; shares: () => void; draw: (plan: boolean) => void; spot: () => Spot }) {
  const hold = live?.hold ?? (() => false);
  let retry = 0;
  /** Not now, but soon. */
  const later = () => { clearTimeout(retry); retry = window.setTimeout(() => { if (hold()) later(); else void sync.sync(); }, 400); };
  let signedIn: string | null = null;
  let latest: SyncState, slow = 0;
  let update: (s: SyncState) => void = () => {};
  const fingerprint = (k: string): string | undefined => {
    if (k.startsWith('project:')) { if (hold()) return 'busy'; store.flush(); const p = store.listProjects().find((x) => x.id === k.slice(8)); return p && `${p.updated}`; }
    if (k === 'cases') { const f = filingStored(); return f ? syncHash(f) : undefined; }
    if (k === 'favourites') { const f = favouritesStored(); return f ? syncHash(f) : undefined; }
    const text = k === 'settings' ? settingsText() : localStorage.getItem(k === 'myitems' ? LS_ITEMS : LS_BIKES);
    return text && text !== '[]' && text !== '{}' ? syncHash(text) : undefined;
  };
  const sync = createSync({
    prefix: 'fp',
    adapter: {
      print: fingerprint,
      skip(k) {
        if (!k.startsWith('project:') || !hold()) return false;
        later();
        return true;
      },
      synced(k, text) {
        const p = k.startsWith('project:') ? parse(text) : null;
        if (p && shareOf(p)) { keepBase(p); agreedNow(p.id); }
      },
      list() {
        store.flush(); // changes of the last moment count too
        freshNotes();
        const out: Record<string, string> = {};
        for (const p of store.listProjects()) out[`project:${p.id}`] = `${p.updated}`;
        const items = localStorage.getItem(LS_ITEMS);
        if (items && items !== '[]') out.myitems = syncHash(items);
        const bikes = localStorage.getItem(LS_BIKES);
        if (bikes && bikes !== '[]') out.mybikes = syncHash(bikes);
        const filing = filingStored();
        if (filing) out.cases = syncHash(filing);
        const stars = favouritesStored();
        if (stars) out.favourites = syncHash(stars);
        const set = settingsText();
        if (set !== '{}') out.settings = syncHash(set);
        return out;
      },
      read(k) {
        if (k.startsWith('project:')) {
          const id = k.slice(8);
          const p = store.listProjects().find((x) => x.id === id);
          return JSON.stringify(p && shareOf(p) ? withOwn(p) : p ?? null);
        }
        if (k === 'myitems') return localStorage.getItem(LS_ITEMS) || '[]';
        if (k === 'mybikes') return localStorage.getItem(LS_BIKES) || '[]';
        if (k === 'cases') return filingStored() || '{}';
        if (k === 'favourites') return favouritesStored() || '{}';
        if (k === 'settings') return settingsText();
        return 'null';
      },
      write(k, text) {
        if (k.startsWith('project:')) {
          const p = clean(parse(text));
          if (p) { store.putProject(p); return `${p.updated}`; }
        } else if (k === 'myitems') { localStorage.setItem(LS_ITEMS, text); loadMyItems(); }
        else if (k === 'mybikes') { localStorage.setItem(LS_BIKES, text); reloadMyBikes(); }
        else if (k === 'cases') { storeFiling(text); return syncHash(text); }
        else if (k === 'favourites') { storeFavourites(text); return syncHash(text); }
        else if (k === 'settings') {
          const s = JSON.parse(text) as Record<string, string>;
          for (const key of SETTINGS) if (s[key] != null) localStorage.setItem(key, s[key]); else localStorage.removeItem(key);
        }
        return undefined;
      },
      remove(k) {
        if (k.startsWith('project:')) store.dropProject(k.slice(8));
        else if (k === 'myitems') { localStorage.removeItem(LS_ITEMS); loadMyItems(); }
        else if (k === 'mybikes') { localStorage.removeItem(LS_BIKES); reloadMyBikes(); }
        else if (k === 'cases') storeFiling(null);
        else if (k === 'favourites') storeFavourites(null);
        else if (k === 'settings') for (const key of SETTINGS) localStorage.removeItem(key);
      },
      // Both sides changed. A plan in a shared case: both changes in one plan. Another project: the newer version, with the other kept as a copy. My items and My bikes
      // are lists: every entry, this device's copy where both have it
      merge(k, local, remote, first) {
        if (k.startsWith('project:')) {
          const a = JSON.parse(local) as Project | null, b = clean(JSON.parse(remote) as Project | null);
          const base = a && shareOf(a) ? parse(localStorage.getItem(BASE + a.id)) : null;
          if (a && base && b && Array.isArray(b.floors)) {
            const p = mergePlans(base, a, b);
            if (samePlan(p, b)) return remote;
            if (samePlan(p, a)) return local;
            return JSON.stringify({ ...p, updated: Math.max(a.updated, b.updated) + 1 });
          }
          if (!a || !b || !Array.isArray(b.floors)) return a ? local : remote;
          return store.keepBoth(a, b) === b ? remote : local;
        }
        if (k === 'cases') return mergeFiling(local, remote);
        if (k === 'favourites') return mergeFavourites(local, remote);
        const id = k === 'myitems' ? 'kind' : k === 'mybikes' ? 'id' : '';
        if (!id) return first ? remote : local;
        try {
          const a = JSON.parse(local) as Record<string, unknown>[], b = JSON.parse(remote) as Record<string, unknown>[];
          const out = [...a];
          for (const x of b) if (!a.some((y) => y[id] === x[id])) out.push(x);
          return JSON.stringify(out);
        } catch { return local; }
      },
    },
    onApplied(keys) {
      changed(showForeign() || keys.some((k) => k === 'myitems' || k === 'mybikes') ? 'catalog' : 'projects');
    },
    onChange(s) {
      // most syncs take half a second, and a shared case has one after every edit: only say so when it takes longer
      latest = s;
      if (!s.busy) { clearTimeout(slow); slow = 0; }
      else slow ||= window.setTimeout(() => update(latest), 2000);
      update({ ...s, busy: false });
      if (!live) return;
      if (s.checked && s.configured && !s.email) forgetShares();
      else if (s.email && s.email !== signedIn) lookNow();
      const other = s.email !== signedIn;
      signedIn = s.email;
      if (other) dispatchEvent(new Event('fp:account'));
    },
  });
  update = mountSyncButton(host, sync, { appName: 'Floor planner', what: 'Your projects, My items, My bikes and favourites' });
  let soon = 0;
  addEventListener('fp:saved', () => {
    sync.touch();
    // others are looking at it: don't wait
    if (live && sync.state.email && shareOf(store.whole)) { clearTimeout(soon); soon = window.setTimeout(() => void sync.sync(), 600); }
  });
  showForeign();
  if (live) {
    // another tab synced: its agreed version counts here too
    addEventListener('storage', (e) => { if (agreed && e.key === BASE + agreed.id) agreed = null; });
    store.hold = hold;
    startShares({ email: () => sync.state.email, sync: () => sync.sync(), open: () => store.whole, live: liveOn, changed: () => { tidyBases(); connectLive(); if (showForeign()) changed('catalog'); live.shares(); } });
    addEventListener('focus', () => void refreshShares());
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    startLive({
      email: () => sync.state.email, agreed: agreedOn, draw: live.draw, spot: live.spot, people: live.shares, chat: messageCame, typing: typingCame,
      // a sync under way may have looked before the change was there, and one while something is held skips the plans
      async fetch() {
        for (const until = Date.now() + 60000; Date.now() < until;) {
          while (hold() && Date.now() < until) await wait(200);
          await sync.sync();
          while (sync.state.busy) await wait(50);
          if (!hold()) return;
        }
      },
    });
  }
  return Object.assign(sync, { ready: sync.init() });
}
