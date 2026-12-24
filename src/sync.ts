// Email sign-in and sync of projects, My items, My bikes and settings through the app's Worker
// (worker/sync.js). The engine and the button are shared with the Apartment analyzer (sync-core.js, sync-ui.js).
// The Anthropic API key and imported 3D model files stay in this browser.

import { createSync, syncHash, type SyncState } from './sync-core';
import { mountSyncButton } from './sync-ui';
import type { Project } from './model';
import { store } from './store';
import { loadMyItems } from './myitems';
import { reloadMyBikes } from './bikes';
import { filingStored, mergeFiling, storeFiling } from './folders';

const LS_ITEMS = 'fp.myItems';
const LS_BIKES = 'fp.myBikes';
const SETTINGS = ['fp.wallT', 'fp.model'];

const settingsText = () => JSON.stringify(Object.fromEntries(SETTINGS.map((k) => [k, localStorage.getItem(k)]).filter(([, v]) => v != null)));

/** A tab still running a version of the app from before folders notes the "cases" document as synced without storing
 *  it. Forget that note, so this version fetches and merges it instead of writing over it. */
function freshCases() {
  try {
    const last = JSON.parse(localStorage.getItem('fp.sync.last') || 'null') as { docs?: Record<string, { f?: string }> } | null;
    if (!last?.docs?.cases || last.docs.cases.f !== undefined) return;
    delete last.docs.cases;
    localStorage.setItem('fp.sync.last', JSON.stringify(last));
  } catch { /* no note */ }
}

export function startSync(host: HTMLElement, changed: (what: string) => void) {
  let update: (s: SyncState) => void = () => {};
  const fingerprint = (k: string): string | undefined => {
    if (k.startsWith('project:')) { store.flush(); const p = store.listProjects().find((x) => x.id === k.slice(8)); return p && `${p.updated}`; }
    if (k === 'cases') { const f = filingStored(); return f ? syncHash(f) : undefined; }
    const text = k === 'settings' ? settingsText() : localStorage.getItem(k === 'myitems' ? LS_ITEMS : LS_BIKES);
    return text && text !== '[]' && text !== '{}' ? syncHash(text) : undefined;
  };
  const sync = createSync({
    prefix: 'fp',
    adapter: {
      print: fingerprint,
      list() {
        store.flush(); // changes of the last moment count too
        freshCases();
        const out: Record<string, string> = {};
        for (const p of store.listProjects()) out[`project:${p.id}`] = `${p.updated}`;
        const items = localStorage.getItem(LS_ITEMS);
        if (items && items !== '[]') out.myitems = syncHash(items);
        const bikes = localStorage.getItem(LS_BIKES);
        if (bikes && bikes !== '[]') out.mybikes = syncHash(bikes);
        const filing = filingStored();
        if (filing) out.cases = syncHash(filing);
        const set = settingsText();
        if (set !== '{}') out.settings = syncHash(set);
        return out;
      },
      read(k) {
        if (k.startsWith('project:')) {
          const id = k.slice(8);
          return JSON.stringify(store.listProjects().find((p) => p.id === id) ?? null);
        }
        if (k === 'myitems') return localStorage.getItem(LS_ITEMS) || '[]';
        if (k === 'mybikes') return localStorage.getItem(LS_BIKES) || '[]';
        if (k === 'cases') return filingStored() || '{}';
        if (k === 'settings') return settingsText();
        return 'null';
      },
      write(k, text) {
        if (k.startsWith('project:')) {
          const p = JSON.parse(text) as Project | null;
          if (p && Array.isArray(p.floors)) { store.putProject(p); return `${p.updated}`; }
        } else if (k === 'myitems') { localStorage.setItem(LS_ITEMS, text); loadMyItems(); }
        else if (k === 'mybikes') { localStorage.setItem(LS_BIKES, text); reloadMyBikes(); }
        else if (k === 'cases') { storeFiling(text); return syncHash(text); }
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
        else if (k === 'settings') for (const key of SETTINGS) localStorage.removeItem(key);
      },
      // Both sides changed. A project: the newer version, with the other kept as a copy. My items and My bikes
      // are lists: every entry, this device's copy where both have it
      merge(k, local, remote, first) {
        if (k.startsWith('project:')) {
          const a = JSON.parse(local) as Project | null, b = JSON.parse(remote) as Project | null;
          if (!a || !b || !Array.isArray(b.floors)) return a ? local : remote;
          return store.keepBoth(a, b) === b ? remote : local;
        }
        if (k === 'cases') return mergeFiling(local, remote);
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
      changed(keys.some((k) => k === 'myitems' || k === 'mybikes') ? 'catalog' : 'projects');
    },
    onChange: (s) => update(s),
  });
  update = mountSyncButton(host, sync, { appName: 'Floor planner', what: 'Your projects, My items and My bikes' });
  addEventListener('fp:saved', () => sync.touch());
  void sync.init();
  return sync;
}
