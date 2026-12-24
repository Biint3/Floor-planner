// Folders for the cases on the My cases page. Kept beside the projects, not in them: filing a case is not an edit
// of its plans. One small document, synced under the key "cases". Every folder and every filed case carries the
// time it was last changed, so two devices' changes merge entry by entry.

import { caseKey, type Case } from './cases';

const LS = 'fp.cases';
/** The built-in place for cases you are done with: they leave the other lists. */
export const ARCHIVE = 'archive';

interface FolderEntry { name: string; at: number; gone?: boolean }
interface Place { folder: string; at: number }
export interface Filing { folders: Record<string, FolderEntry>; place: Record<string, Place> }

const sorted = <T>(o: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));

export function parseFiling(text: string | null): Filing {
  try {
    const v = JSON.parse(text || 'null') as Partial<Filing> | null;
    return { folders: { ...v?.folders }, place: { ...v?.place } };
  } catch { return { folders: {}, place: {} }; }
}
/** The same filing always gives the same text, so a merge without news is not a change. */
export const filingText = (f: Filing) => JSON.stringify({ folders: sorted(f.folders), place: sorted(f.place) });

export function mergeFiling(a: string, b: string): string {
  const x = parseFiling(a), y = parseFiling(b);
  const newer = <T extends { at: number }>(p: Record<string, T>, q: Record<string, T>) => {
    const out = { ...p };
    for (const [k, v] of Object.entries(q)) if (!out[k] || v.at > out[k].at) out[k] = v;
    return out;
  };
  return filingText({ folders: newer(x.folders, y.folders), place: newer(x.place, y.place) });
}

export const filingStored = () => localStorage.getItem(LS);
export const storeFiling = (text: string | null) => { if (text) localStorage.setItem(LS, text); else localStorage.removeItem(LS); };

function change(fn: (f: Filing) => void) {
  const f = parseFiling(filingStored());
  fn(f);
  storeFiling(filingText(f));
  dispatchEvent(new Event('fp:saved'));
}

export function folderList(): { id: string; name: string }[] {
  return Object.entries(parseFiling(filingStored()).folders).filter(([, f]) => !f.gone).map(([id, f]) => ({ id, name: f.name }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/** Any of its designs may be the one a case is known by later, when others are deleted. */
const keysOf = (c: Case) => [...new Set([c.id, ...c.variants.flatMap((v) => [v.id, caseKey(v)])])];

/** Which folder each case is in: a folder id, ARCHIVE or '' (none). */
export function folderOf(cases: Case[]): Map<string, string> {
  const f = parseFiling(filingStored());
  return new Map(cases.map((c) => {
    const at = keysOf(c).map((k) => f.place[k]).filter(Boolean).sort((a, b) => b.at - a.at)[0];
    const ok = at && (at.folder === ARCHIVE || (f.folders[at.folder] && !f.folders[at.folder].gone));
    return [c.id, ok ? at.folder : ''];
  }));
}

export function addFolder(name: string): string {
  const id = `folder_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  change((f) => { f.folders[id] = { name, at: Date.now() }; });
  return id;
}
export const renameFolder = (id: string, name: string) => change((f) => { f.folders[id] = { name, at: Date.now() }; });
/** Its cases stay, in no folder. */
export const deleteFolder = (id: string) => change((f) => { f.folders[id] = { name: f.folders[id]?.name ?? '', at: Date.now(), gone: true }; });
export const fileCase = (c: Case, folder: string) => change((f) => { for (const k of keysOf(c)) f.place[k] = { folder, at: Date.now() }; });
