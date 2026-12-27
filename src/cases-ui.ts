// The variants bar under the top bar (one tab per variant of the open case) and the My cases page: every case
// with a picture of its plan, in folders, with search and sorting.

import { caseOf, casesOf, freeLabel, labelIn, nextLabel, variantLabel, type Case } from './cases';
import { designerOpen } from './designer-ui';
import { askName, confirmBox } from './dialogs';
import { floorOf, FLOOR } from './floors';
import { addFolder, ARCHIVE, deleteFolder, fileCase, folderList, folderOf, renameFolder } from './folders';
import { icon } from './icons';
import { cloneProject, emptyProject, projectStats, uid, type Project } from './model';
import { esc, toast } from './plan';
import { toggleChat } from './chat-ui';
import { othersOn, peopleButton, togglePeople } from './people-ui';
import { bindInvites, initSharing, inviteCards, openCaseShare, chatButton, chatCount, onlineLine, openShare, shareButton, sharedLine } from './share-ui';
import { stopSharing } from './shares';
import { store } from './store';

interface Host {
  bar: HTMLElement;
  fit(): void;
  /** Ask for a name and open a new case; false when cancelled. */
  newCase(): Promise<boolean>;
  importPlan(): void;
  /** Where the cases are stored, in a sentence. */
  where(): string;
  account(): { configured: boolean; email: string | null };
  signIn(): void;
  sync(): Promise<boolean>;
}
let host: Host;
export const initCases = (h: Host) => {
  host = h;
  initSharing({
    account: h.account, signIn: h.signIn, sync: h.sync, openCases,
    show: (p) => !busy() && show(p),
    bind: (c) => { const loose = c.variants.filter((v) => v.id !== c.id && v.caseId !== c.id); if (loose.length) store.refile(loose.map((v) => v.id), (p) => { p.caseId = c.id; }); },
    leave: (c) => !busy() && goElsewhere(c),
  });
};

const openCase = () => caseOf(store.whole, store.listProjects());
let title = '';
/** The name of the open case, as of the last renderVariants(). */
export const caseTitle = () => title;

// ------------------------------------------------------------------ a small menu at a button

type Item = { label: string; run: () => void; danger?: boolean; on?: boolean } | '-';
let closeMenu = () => {};
function popMenu(at: HTMLElement, items: Item[]) {
  closeMenu();
  const el = document.createElement('div');
  el.className = 'menu-pop case-menu';
  el.setAttribute('role', 'menu');
  el.innerHTML = items.map((it, i) => (it === '-' ? '<hr>' : `<button role="menuitem" data-i="${i}" class="${it.danger ? 'danger' : ''}">${it.on ? '✓ ' : ''}${esc(it.label)}</button>`)).join('');
  document.body.append(el);
  const r = at.getBoundingClientRect();
  el.style.left = `${Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, r.left))}px`;
  el.style.right = 'auto';
  el.style.top = `${r.bottom + 4 + el.offsetHeight > innerHeight ? Math.max(8, r.top - 4 - el.offsetHeight) : r.bottom + 4}px`;
  const out = (e: Event) => { if (!el.contains(e.target as Node)) closeMenu(); };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); at.focus(); }
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const bs = [...el.querySelectorAll('button')];
    bs[(bs.indexOf(document.activeElement as HTMLButtonElement) + step + bs.length) % bs.length].focus();
  };
  closeMenu = () => { el.remove(); document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', key, true); closeMenu = () => {}; };
  document.addEventListener('pointerdown', out, true);
  document.addEventListener('keydown', key, true);
  el.querySelectorAll<HTMLButtonElement>('button').forEach((b) => { b.onclick = () => { closeMenu(); (items[+b.dataset.i!] as Exclude<Item, '-'>).run(); }; });
  el.querySelector('button')?.focus({ preventScroll: true });
}

// ------------------------------------------------------------------ what can be done with cases and variants

/** The designer previews on the open plan and its Cancel puts that plan back: finish there before leaving it. */
function busy(): boolean {
  if (designerOpen()) toast('Close the designer first: keep the look or cancel it.');
  return designerOpen();
}

function show(p: Project, sameCase = false): boolean {
  if (p.id !== store.whole.id) { if (!store.open(p, sameCase)) return false; host.fit(); }
  return true;
}

export function renameCase(c: Case, name: string) {
  // the id keeps them together when the name was all that did (a flat's address)
  store.refile(c.variants.map((v) => v.id), (p) => { p.name = name; if (p.id !== c.id) p.caseId = c.id; });
}

function renameVariant(p: Project, label: string) { store.refile([p.id], (q) => { q.variant = label || undefined; }); }

/** Copy p as a new variant of its case, and open it. */
export function newVariant(p: Project) {
  if (busy()) return;
  store.save();
  const c = caseOf(p, store.listProjects());
  const v = { ...cloneProject(p.id === store.whole.id ? store.whole : p), id: uid('proj'), name: c.name, caseId: c.id, variant: nextLabel(c), created: Date.now(), updated: Date.now() };
  delete v.asIs; // a copy is a plan of its own
  // from now on there is something to tell apart: the labels shown so far become the variants' own
  const bare = c.variants.filter((x) => !x.variant?.trim());
  const labels = new Map(bare.map((x) => [x.id, variantLabel(x, c)]));
  if (bare.length) store.refile(bare.map((x) => x.id), (q) => { q.variant = labels.get(q.id); });
  if (!store.open(v, true)) return;
  store.save(); host.fit();
  toast(`${v.variant} is a copy of “${variantLabel(p, c)}”. Change it freely: the others stay as they are.${v.buildings?.length ? ' Only the other buildings on the plot are the same in all of them.' : ''}`, 5000);
}

/** The case as it is now: it may have changed while a window was open. */
const again = (c: Case) => casesOf(store.listProjects()).find((x) => x.variants.some((v) => c.variants.some((o) => o.id === v.id)));

async function deleteVariant(p: Project, was: Case) {
  if (!(await confirmBox({ title: `Delete the variant “${variantLabel(p, was)}”?`, text: `The other variants of “${was.name}” stay. ${was.share ? 'It is deleted for everyone in this case. ' : ''}This can’t be undone.`, ok: 'Delete variant', danger: true }))) return;
  const c = again(was);
  if (!c || c.variants.length < 2 || !c.variants.some((v) => v.id === p.id)) return;
  const i = c.variants.findIndex((v) => v.id === p.id);
  if (p.id === store.whole.id && !show(c.variants[i + 1] ?? c.variants[i - 1], true)) return;
  store.deleteProject(p.id);
}

/** Open another case when a variant of this one is open, because it is about to go. */
function goElsewhere(c: Case): boolean {
  if (!c.variants.some((v) => v.id === store.whole.id)) return true;
  const rest = casesOf(store.listProjects()).filter((x) => x.id !== c.id), where = folderOf(rest);
  const next = rest.find((x) => where.get(x.id) !== ARCHIVE) ?? rest[0];
  if (!show(next ? latest(next) : emptyProject())) return false;
  store.save();
  return true;
}

async function deleteCase(c: Case) {
  const n = c.variants.length;
  if (!(await confirmBox({ title: `Delete “${c.name}”?`, text: `${n > 1 ? `All its ${n} variants go too. ` : ''}${c.share ? 'It also goes from the accounts of the people you share it with. ' : ''}This can’t be undone. To only put it away, use Archive.`, ok: n > 1 ? `Delete ${n} variants` : 'Delete case', danger: true }))) return;
  if (!goElsewhere(c)) return;
  if (c.share) try { await stopSharing(c.share.id); } catch (e) { toast(`The case was not deleted: ${e instanceof Error ? e.message : e}`, 5000); return; }
  for (const v of c.variants) store.deleteProject(v.id);
}

/** Move variants (all of a case, or one) into another case. */
function moveInto(ps: Project[], from: Case, to: Case) {
  const folder = folderOf([to]).get(to.id)!;
  const labels = new Map<string, string>();
  const grown = { ...to, variants: [...to.variants] };
  for (const p of ps) {
    const label = labelIn(p, ps.length === from.variants.length ? from : { ...from, name: to.name }, grown);
    labels.set(p.id, label);
    grown.variants.push({ ...p, name: to.name, variant: label });
  }
  store.refile(ps.map((p) => p.id), (p) => { p.variant = labels.get(p.id); p.name = to.name; p.caseId = to.id; });
  store.poolBuildings(ps[0].id);
  fileCase(casesOf(store.listProjects()).find((c) => c.variants.some((v) => v.id === ps[0].id)) ?? to, folder);
  toast(`${ps.length > 1 ? `“${from.name}” is now part of “${to.name}”.` : `“${labels.get(ps[0].id)}” is now a variant of “${to.name}”.`}${to.share ? ' Everyone in that case sees it.' : ''}`, to.share ? 5000 : undefined);
}

function pickCase(at: HTMLElement, not: Case, run: (to: Case) => void) {
  const cases = casesOf(store.listProjects()).filter((c) => c.id !== not.id).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (!cases.length) { toast('There is no other case yet.'); return; }
  popMenu(at, cases.map((c) => ({ label: c.share ? `${c.name} (shared)` : c.name, run: () => run(c) })));
}

async function ownCase(p: Project, c: Case) {
  const label = variantLabel(p, c), folder = folderOf([c]).get(c.id)!;
  const name = await askName({ title: 'Make it a case of its own', label: 'Name of the new case', value: `${c.name} – ${label}`, ok: 'Create case' });
  if (!name) return;
  store.refile([p.id], (q) => { q.name = name; q.caseId = uid('case'); q.variant = undefined; });
  const now = casesOf(store.listProjects()).find((x) => x.variants.some((v) => v.id === p.id));
  if (now && now.variants.length === 1) fileCase(now, folder);
  else if (now) toast(`The name is the same flat’s address, so it stays a variant of “${now.name}”.`, 5000);
}

function copyAsCase(p: Project, c: Case) {
  const q = { ...cloneProject(p), id: uid('proj'), name: `${c.name} (copy)`, created: Date.now(), updated: Date.now() };
  delete q.caseId; delete q.variant; delete q.asIs;
  if (store.open(q)) { store.save(); host.fit(); }
}

// ------------------------------------------------------------------ the variants bar

export function renderVariants() {
  const c = openCase(), { bar } = host, theirs = !!c.share && !c.share.mine;
  title = c.name;
  if (bar.querySelector('input')) return; // a name is being typed
  const old = bar.querySelector('.vtabs')?.scrollLeft ?? 0;
  bar.innerHTML = `<span class="vlabel">Variants</span><div class="vtabs">${c.variants.map((v) => {
    const on = v.id === store.whole.id, name = esc(variantLabel(v, c));
    return `<span class="vtab${on ? ' on' : ''}" data-id="${esc(v.id)}"><button class="vname" ${on ? 'aria-current="true"' : ''} title="${on ? 'Double-click to rename' : `Switch to ${name}`}">${name}</button>${othersOn(v.id)}${on ? `<button class="vmore" aria-label="More for ${name}" title="Rename, copy, move or delete">${icon('chevron')}</button>` : ''}</span>`;
  }).join('')}</div><button class="vadd" title="A copy of the open variant to try something else in">${icon('plus')}<span>New variant</span></button>${peopleButton(c)}${chatButton(c)}${shareButton(c)}`;
  bar.querySelector<HTMLButtonElement>('.vpeople')?.addEventListener('click', togglePeople);
  bar.querySelector<HTMLButtonElement>('.vchat')?.addEventListener('click', toggleChat);
  bar.querySelector<HTMLButtonElement>('.vshare')!.onclick = openCaseShare;
  const tabs = bar.querySelector<HTMLElement>('.vtabs')!, on = tabs.querySelector<HTMLElement>('.on')!;
  tabs.scrollLeft = old;
  const left = on.offsetLeft - tabs.offsetLeft;
  if (left < tabs.scrollLeft || left + on.offsetWidth > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = left - 24;
  tabs.querySelectorAll<HTMLElement>('.vtab').forEach((t) => {
    const v = c.variants.find((x) => x.id === t.dataset.id)!;
    const name = t.querySelector<HTMLButtonElement>('.vname')!;
    if (v.id !== store.whole.id) { name.onclick = () => { if (!busy()) show(v, true); }; return; }
    const rename = () => {
      const inp = document.createElement('input');
      inp.className = 'vedit'; inp.value = variantLabel(v, c); inp.setAttribute('aria-label', 'Variant name');
      inp.style.width = `${Math.max(90, name.offsetWidth + 24)}px`;
      name.replaceWith(inp);
      inp.focus(); inp.select();
      let done = false;
      const end = (keep: boolean) => {
        if (done) return;
        done = true;
        const label = inp.value.trim();
        inp.remove();
        if (keep && label !== variantLabel(v, c)) renameVariant(v, label && freeLabel(label, c, [v.id])); else renderVariants();
      };
      inp.onblur = () => end(true);
      inp.onkeydown = (e) => { if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); };
    };
    name.ondblclick = rename;
    const more = t.querySelector<HTMLButtonElement>('.vmore')!;
    more.onclick = () => !busy() && popMenu(more, [
      { label: 'Rename', run: rename },
      { label: 'Duplicate as a new variant', run: () => newVariant(store.whole) },
      '-',
      { label: 'Copy to a new case', run: () => copyAsCase(store.whole, openCase()) },
      // a case someone else shares: its variants stay with them, a copy can go anywhere
      ...(theirs ? [] : [{ label: 'Move to another case…', run: () => pickCase(more, c, (to) => moveInto([v], openCase(), to)) }]),
      ...(c.variants.length > 1 ? [...(theirs ? [] : [{ label: 'Make it a case of its own…', run: () => ownCase(v, openCase()) }]), '-' as const, { label: 'Delete this variant', danger: true, run: () => deleteVariant(v, openCase()) }] : []),
    ]);
  });
  bar.querySelector<HTMLButtonElement>('.vadd')!.onclick = () => newVariant(store.whole);
}

// ------------------------------------------------------------------ a small picture of a plan

const pictures = new Map<string, { updated: number; svg: string }>();
/** The first floor with something on it, in plain shapes: room floors, furniture and walls. */
function picture(p: Project): string {
  const had = pictures.get(p.id);
  if (had && had.updated === p.updated) return had.svg;
  const f = p.floors.find((x) => x.rooms.length || x.walls.length);
  const pts = f ? [...f.walls.flatMap((w) => [w.a, w.b]), ...f.rooms.flatMap((r) => r.poly)] : [];
  let svg = '<span class="no-plan">Empty plan</span>';
  if (f && pts.length) {
    const n = (v: number) => +v.toFixed(2);
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y), m = 0.4;
    const x0 = Math.min(...xs) - m, y0 = Math.min(...ys) - m, w = Math.max(...xs) + m - x0, h = Math.max(...ys) + m - y0;
    const rooms = f.rooms.map((r) => `<polygon points="${r.poly.map((q) => `${n(q.x)},${n(q.y)}`).join(' ')}" fill="${FLOOR[floorOf(r)].color}" fill-opacity=".55"/>`).join('');
    const items = f.furniture.map((i) => `<rect x="${n(-i.w / 2)}" y="${n(-i.d / 2)}" width="${n(i.w)}" height="${n(i.d)}" rx=".06" transform="translate(${n(i.x)} ${n(i.y)}) rotate(${n(i.rot)})"/>`).join('');
    const walls = f.walls.map((q) => `<line x1="${n(q.a.x)}" y1="${n(q.a.y)}" x2="${n(q.b.x)}" y2="${n(q.b.y)}" stroke-width="${n(q.rail ? 0.05 : q.thickness)}"/>`).join('');
    const holes = f.openings.map((o) => {
      const q = f.walls.find((x) => x.id === o.wallId);
      if (!q) return '';
      const dx = q.b.x - q.a.x, dy = q.b.y - q.a.y, l = Math.hypot(dx, dy) || 1, cx = q.a.x + dx * o.t, cy = q.a.y + dy * o.t, ux = (dx / l) * (o.width / 2), uy = (dy / l) * (o.width / 2);
      return `<line x1="${n(cx - ux)}" y1="${n(cy - uy)}" x2="${n(cx + ux)}" y2="${n(cy + uy)}" stroke="${o.kind === 'window' ? '#9cc3d6' : '#fff'}" stroke-width="${n(q.thickness * 0.8)}"/>`;
    }).join('');
    svg = `<svg viewBox="${n(x0)} ${n(y0)} ${n(w)} ${n(h)}" aria-hidden="true">${rooms}<g fill="#fff" fill-opacity=".75" stroke="#6b5a48" stroke-opacity=".5" stroke-width=".03">${items}</g><g stroke="#1c1d1f" stroke-linecap="square">${walls}</g>${holes}</svg>`;
  }
  pictures.set(p.id, { updated: p.updated, svg });
  return svg;
}

// ------------------------------------------------------------------ the My cases page

type Sort = 'edited' | 'name' | 'created' | 'area';
const SORTS: [Sort, string][] = [['edited', 'Last edited'], ['name', 'Name'], ['created', 'Newest first'], ['area', 'Largest first']];
const PREF = 'fp.casesView';
const pref = (): { sort: Sort; list: boolean } => { try { return { sort: 'edited', list: false, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch { return { sort: 'edited', list: false }; } };
const setPref = (x: Partial<ReturnType<typeof pref>>) => { try { localStorage.setItem(PREF, JSON.stringify({ ...pref(), ...x })); } catch { /* full */ } };

const latest = (c: Case) => c.variants.find((v) => v.id === store.whole.id) ?? c.variants.reduce((a, b) => (b.updated > a.updated ? b : a));
const plain = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/æ/g, 'ae');

function ago(t: number): string {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const d = Math.round((day(new Date()) - day(new Date(t))) / 864e5);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 7 ? `${d} days ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Beside the folders: the cases other people have too, whatever folder they are in. */
const SHARED = 'shared';

let page: { render(): void } | null = null;
/** Something changed in the cases or folders: show it when the page is open. */
export const refreshCases = () => page?.render();

export function openCases() {
  if (page || busy()) return;
  store.save();
  let folder = '', q = '';
  const back = document.activeElement as HTMLElement | null;
  const root = document.createElement('div');
  root.className = 'modal-backdrop';
  root.innerHTML = `<div class="modal cases" role="dialog" aria-modal="true" aria-label="My cases">
    <header><h2>My cases</h2>
      <input class="case-search" type="search" placeholder="Search by name, variant or folder" aria-label="Search cases">
      <button class="btn import">${icon('import')}<span>Import plan</span></button>
      <button class="btn primary new">${icon('plus')}<span>New case</span></button>
      <button class="icon-btn close" aria-label="Close">✕</button></header>
    <div class="cases-body"><nav class="case-folders" aria-label="Folders"></nav><section class="case-pane"></section></div>
    <footer class="muted small"></footer></div>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as T;
  const close = () => { closeMenu(); root.remove(); page = null; document.removeEventListener('keydown', key); back?.focus?.(); };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };

  const askFolder = async (then?: (id: string) => void) => {
    const name = await askName({ title: 'New folder', label: 'Folder name', placeholder: 'e.g. Flats to visit', ok: 'Create folder' });
    if (!name) return;
    const same = folderList().find((f) => plain(f.name) === plain(name));
    const id = same?.id ?? addFolder(name);
    then?.(id);
    render();
  };
  const put = (c: Case, to: string) => {
    fileCase(c, to);
    toast(to === ARCHIVE ? `“${c.name}” is in the Archive.` : to ? `“${c.name}” is in ${folderList().find((f) => f.id === to)?.name}.` : `“${c.name}” is in no folder.`);
    render();
  };

  const folderMenu = (at: HTMLElement, id: string, name: string) => popMenu(at, [
    { label: 'Rename folder', run: async () => { const n = await askName({ title: 'Rename folder', label: 'Folder name', value: name, ok: 'Rename' }); if (n) { renameFolder(id, n); render(); } } },
    { label: 'Delete folder (its cases stay)', danger: true, run: () => { deleteFolder(id); if (folder === id) folder = ''; render(); } },
  ]);

  const caseMenu = (at: HTMLElement, c: Case, now: string) => popMenu(at, [
    { label: 'Rename', run: async () => { const n = await askName({ title: 'Rename case', label: 'Case name', value: c.name, ok: 'Rename' }); if (n) renameCase(again(c) ?? c, n); } },
    { label: 'New variant', run: () => { newVariant(latest(c)); close(); } },
    { label: c.share ? 'Who has access…' : 'Share with others…', run: () => openShare(again(c) ?? c) },
    '-',
    { label: 'Move to a folder…', run: () => popMenu(at, [
      ...folderList().map((f) => ({ label: f.name, on: f.id === now, run: () => put(c, f.id) })),
      ...(now && now !== ARCHIVE ? [{ label: 'No folder', run: () => put(c, '') }] : []),
      { label: '+ New folder…', run: () => askFolder((id) => put(c, id)) },
    ]) },
    now === ARCHIVE ? { label: 'Take out of the Archive', run: () => put(c, '') } : { label: 'Archive', run: () => put(c, ARCHIVE) },
    ...(c.share ? [] : [{ label: 'Make it a variant of another case…', run: () => pickCase(at, c, (to) => moveInto(c.variants, c, to)) }]),
    '-',
    c.share && !c.share.mine ? { label: 'Leave this case…', danger: true, run: () => openShare(again(c) ?? c) } : { label: c.variants.length > 1 ? `Delete the case and its ${c.variants.length} variants` : 'Delete the case', danger: true, run: () => deleteCase(c) },
  ]);

  function render() {
    const cases = casesOf(store.listProjects()), where = folderOf(cases), folders = folderList();
    if (folder && folder !== ARCHIVE && folder !== SHARED && !folders.some((f) => f.id === folder)) folder = '';
    const inFolder = (id: string) => cases.filter((c) => (id && id !== SHARED ? where.get(c.id) === id : where.get(c.id) !== ARCHIVE && (!id || !!c.share)));
    const entry = (id: string, name: string, ic: string) => `<div class="cf${folder === id && !q ? ' on' : ''}" data-f="${esc(id)}"><button class="cf-open">${icon(ic)}<span>${esc(name)}</span><i>${inFolder(id).length}</i></button>${id && id !== ARCHIVE && id !== SHARED ? `<button class="cf-more" aria-label="Rename or delete ${esc(name)}">${icon('menu')}</button>` : ''}</div>`;
    const nav = $('.case-folders');
    nav.innerHTML = `${entry('', 'All cases', 'home')}${entry(SHARED, 'Shared', 'people')}${folders.map((f) => entry(f.id, f.name, 'folder')).join('')}
      <button class="cf-new">${icon('plus')}<span>New folder</span></button><span class="cf-gap"></span>${entry(ARCHIVE, 'Archive', 'archive')}`;
    nav.querySelector<HTMLButtonElement>('.cf-new')!.onclick = () => askFolder((id) => { folder = id; });
    nav.querySelectorAll<HTMLElement>('.cf').forEach((el) => {
      const id = el.dataset.f!;
      el.querySelector<HTMLButtonElement>('.cf-open')!.onclick = () => { folder = id; q = ''; $<HTMLInputElement>('.case-search').value = ''; render(); };
      const more = el.querySelector<HTMLButtonElement>('.cf-more');
      if (more) more.onclick = () => folderMenu(more, id, folders.find((f) => f.id === id)!.name);
      if (id === SHARED) return;
      // drop a case on a folder
      el.ondragover = (e) => { if (e.dataTransfer?.types.includes('text/fp-case')) { e.preventDefault(); el.classList.add('over'); } };
      el.ondragleave = () => el.classList.remove('over');
      el.ondrop = (e) => { e.preventDefault(); const c = cases.find((x) => x.id === e.dataTransfer?.getData('text/fp-case')); if (c) put(c, id); };
    });

    const { sort, list } = pref();
    const nameOf = (id: string) => (id === ARCHIVE ? 'Archive' : id === SHARED ? 'Shared' : folders.find((f) => f.id === id)?.name ?? '');
    const words = plain(q).split(/\s+/).filter(Boolean);
    const area = (c: Case) => projectStats(latest(c)).area;
    const shown = (words.length ? cases.filter((c) => { const t = plain([c.name, ...(c.variants.length > 1 ? c.variants.map((v) => variantLabel(v, c)) : []), nameOf(where.get(c.id)!)].join(' ')); return words.every((w) => t.includes(w)); }) : inFolder(folder))
      .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name, undefined, { numeric: true }) : sort === 'created' ? (b.variants[0].created ?? 0) - (a.variants[0].created ?? 0) : sort === 'area' ? area(b) - area(a) : b.updated - a.updated));
    const heading = words.length ? `Results for “${esc(q.trim())}”` : esc(nameOf(folder) || 'All cases');
    const pane = $('.case-pane'), top = pane.scrollTop;
    pane.innerHTML = `<div class="case-tools"><h3>${heading} <span class="muted">${shown.length}</span></h3>
        <label class="case-sort"><span class="muted">Sort</span><select>${SORTS.map(([k, l]) => `<option value="${k}" ${k === sort ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <div class="seg"><button data-l="" class="${list ? '' : 'on'}" title="Pictures" aria-label="Show pictures">${icon('grid')}</button><button data-l="1" class="${list ? 'on' : ''}" title="List" aria-label="Show a list">${icon('list')}</button></div></div>
      ${inviteCards()}
      ${shown.length ? '' : `<p class="case-none muted">${words.length ? 'No case matches that.' : folder === ARCHIVE ? 'Archive the cases you are done with: they leave the other lists and stay here.' : folder === SHARED ? 'No shared cases yet. Use ⋯ on a case and “Share with others…”. Cases other people share with you show here too.' : folder ? 'This folder is empty. Drag a case onto it, or use ⋯ and “Move to a folder”.' : 'No cases yet. Import a plan or start a new case.'}</p>`}
      <div class="case-${list ? 'rows' : 'grid'}">${shown.map((c) => {
        const p = latest(c), s = projectStats(p), open = c.variants.some((v) => v.id === store.whole.id), f = where.get(c.id)!;
        return `<article class="case${open ? ' current' : ''}" data-c="${esc(c.id)}" draggable="true">
          <button class="case-pic" aria-label="Open ${esc(c.name)}">${picture(p)}</button>
          <div class="case-text"><button class="case-name" title="${esc(c.name)}">${esc(c.name)}</button>
            <span class="muted small">${s.area.toFixed(0)} m²${s.bedrooms ? ` · ${s.bedrooms} bedroom${s.bedrooms === 1 ? '' : 's'}` : ''} · ${ago(c.updated)}</span>${c.share ? `<span class="case-shared" title="${esc(sharedLine(c))}">${icon('people')}<span>${esc(sharedLine(c))}</span></span>${onlineLine(c)}${chatCount(c)}` : ''}</div>
          ${c.variants.length > 1 ? `<div class="case-vars" aria-label="Variants">${c.variants.map((v) => `<button data-v="${esc(v.id)}" class="${v.id === store.whole.id ? 'on' : ''}">${esc(variantLabel(v, c))}</button>`).join('')}</div>` : ''}
          ${f && f !== folder || (f && words.length) ? `<span class="case-in">${icon(f === ARCHIVE ? 'archive' : 'folder')}${esc(nameOf(f))}</span>` : ''}
          <button class="icon-btn case-more" aria-label="More for ${esc(c.name)}">${icon('menu')}</button></article>`;
      }).join('')}</div>`;
    pane.scrollTop = top;
    bindInvites(pane, close);
    pane.querySelector<HTMLSelectElement>('select')!.onchange = (e) => { setPref({ sort: (e.target as HTMLSelectElement).value as Sort }); render(); };
    pane.querySelectorAll<HTMLButtonElement>('[data-l]').forEach((b) => { b.onclick = () => { setPref({ list: !!b.dataset.l }); render(); }; });
    pane.querySelectorAll<HTMLElement>('.case').forEach((el) => {
      const c = cases.find((x) => x.id === el.dataset.c)!;
      const go = (p: Project) => { if (show(p)) close(); };
      el.querySelectorAll<HTMLButtonElement>('.case-pic, .case-name').forEach((b) => { b.onclick = () => go(latest(c)); });
      el.querySelectorAll<HTMLButtonElement>('[data-v]').forEach((b) => { b.onclick = () => go(c.variants.find((v) => v.id === b.dataset.v)!); });
      const more = el.querySelector<HTMLButtonElement>('.case-more')!;
      more.onclick = () => caseMenu(more, c, where.get(c.id)!);
      el.ondragstart = (e) => { e.dataTransfer!.setData('text/fp-case', c.id); e.dataTransfer!.effectAllowed = 'move'; };
    });
    $('footer').textContent = host.where();
  }

  $<HTMLInputElement>('.case-search').oninput = (e) => { q = (e.target as HTMLInputElement).value; render(); };
  $('.close').onclick = close;
  root.onpointerdown = (e) => { if (e.target === root) close(); };
  $('.new').onclick = async () => { if (await host.newCase()) { if (folder && folder !== ARCHIVE && folder !== SHARED) fileCase(openCase(), folder); close(); } };
  $('.import').onclick = () => { close(); host.importPlan(); };
  document.addEventListener('keydown', key);
  document.body.append(root);
  page = { render };
  render();
  if (matchMedia('(min-width: 761px)').matches) $<HTMLInputElement>('.case-search').focus();
}
