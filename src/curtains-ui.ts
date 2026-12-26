// The panel of a selected curtain or blind, and the row in the panel of a window that hangs one there.

import { closedOf, DRESSINGS, hasSheer, hasSlats, HEADINGS, headingOf, isDressing, isLong, isTied, onTrack, opensSideways, setDrape, sideOfDrape, TILTS } from './curtains';
import { DEF } from './furniture';
import { looksFor } from './looks';
import { uid, type DrapeOpts, type Floor, type Furniture, type Opening } from './model';
import { toast } from './plan';
import { noteUsed } from './shelves';
import { store } from './store';
import { changeDressing, dressingsOf, fitTo, windowOf, windowsBeside, winOf } from './windowfit';

type Thumb = (kind: string) => string;
const tiles = (cls: string, now: string | undefined, thumb: Thumb) => `<div class="type-row dress-row">${DRESSINGS.map((d) => `<button class="${cls}${d.kind === now ? ' on' : ''}" data-dress="${d.kind}" aria-pressed="${d.kind === now}" title="${d.da}">${thumb(d.kind)}<span>${d.label}</span></button>`).join('')}</div>`;
const METALS: [NonNullable<DrapeOpts['metal']>, string][] = [['black', 'Black'], ['brass', 'Brass'], ['steel', 'Steel'], ['white', 'White']];

/** How far it is closed, in words. */
function closedWords(fu: Furniture): string {
  const c = closedOf(fu), side = opensSideways(fu.kind);
  return c <= 0.01 ? (side ? 'open' : 'pulled up') : c >= 0.99 ? (side ? 'closed' : 'all the way down') : `${Math.round(c * 100)}% ${side ? 'closed' : 'down'}`;
}
/** The usual looks still offered for a kind keep what was picked. */
const offered = (fu: Furniture) => !fu.color || looksFor(fu.kind).some((l) => l.color === fu.color && l.mat === fu.mat);

/** The options of a curtain or blind. */
export function dressRows(f: Floor, fu: Furniture, thumb: Thumb): string {
  const seg = (label: string, key: string, now: string, opts: [string, string][]) => `<div class="field"><span>${label}</span><div class="seg p-dr" data-key="${key}">${opts.map(([v, n]) => `<button data-v="${v}" class="${v === now ? 'on' : ''}" aria-pressed="${v === now}">${n}</button>`).join('')}</div></div>`;
  const long = isLong(fu.kind), side = opensSideways(fu.kind), tied = isTied(fu), head = headingOf(fu), win = windowOf(f, fu), others = windowsBeside(f, fu).length;
  const sill = (fu.z ?? 0) > 0.05;
  return `<div class="field"><span>Type</span>${tiles('p-dr-kind', fu.kind, thumb)}</div>
    ${tied ? '' : `<div class="field chair-gap"><span>${side ? 'Drawn' : 'Pulled down'}: <b class="p-dr-words">${closedWords(fu)}</b></span>
      <input class="p-dr-closed" type="range" min="0" max="1" step="0.01" value="${closedOf(fu)}" aria-label="How far it is closed">
      <div class="range-ends"><span>${side ? 'Open' : 'Up'}</span><span>${side ? 'Closed' : 'Down'}</span></div></div>`}
    ${long ? `<label class="check"><input type="checkbox" class="p-dr-tied" ${tied ? 'checked' : ''}> Tied back with a band</label>
      ${seg('Top of the curtain', 'heading', head, HEADINGS)}
      ${head === 'wave' || head === 'pleat' ? seg('Hangs from', 'rail', onTrack(fu) ? 'track' : 'rod', [['rod', 'A rod'], ['track', 'A track on the ceiling']]) : ''}` : ''}
    ${fu.kind.startsWith('curtains') && !onTrack(fu) ? seg('Rod', 'metal', fu.drape?.metal ?? 'black', METALS) : ''}
    ${side ? seg('Opens to', 'side', sideOfDrape(fu), [['left', 'The left'], ['both', 'Both sides'], ['right', 'The right']]) : ''}
    ${hasSlats(fu.kind) ? seg('Slats', 'tilt', fu.drape?.tilt ?? 'half', TILTS) : ''}
    ${long && win && (win.o.kind === 'window' || sill) ? `<div class="field"><span>Length</span><div class="seg p-dr-long"><button data-v="1" class="${sill ? '' : 'on'}" aria-pressed="${!sill}">To the floor</button><button data-v="0" class="${sill ? 'on' : ''}" aria-pressed="${sill}">Just below the window</button></div></div>` : ''}
    ${fu.kind === 'curtains' && fu.mat !== 'shade' ? `<label class="check"><input type="checkbox" class="p-dr-sheer" ${hasSheer(fu) ? 'checked' : ''}> With a sheer curtain behind</label>` : ''}
    <div class="btn-row"><button class="btn small p-dr-fit" ${win ? '' : 'disabled title="Drag it to a window first"'}>Fit to the window</button>${others ? `<button class="btn small p-dr-all">Same on the ${others === 1 ? 'other window' : `other ${others} windows`} in this room</button>` : ''}</div>`;
}

export function bindDress(side: HTMLElement, f: Floor, fu: Furniture) {
  const all = (s: string, fn: (b: HTMLElement) => void) => side.querySelectorAll<HTMLElement>(s).forEach((b) => b.addEventListener('click', () => store.mutate(() => fn(b))));
  const check = (s: string, fn: (on: boolean) => void) => side.querySelector<HTMLInputElement>(s)?.addEventListener('change', (e) => store.mutate(() => fn((e.target as HTMLInputElement).checked)));
  all('.p-dr-kind', (b) => { changeDressing(f, fu, b.dataset.dress!, offered); });
  all('.p-dr button', (b) => setDrape(fu, { [b.parentElement!.dataset.key!]: b.dataset.v }));
  check('.p-dr-tied', (on) => setDrape(fu, { tied: on || undefined }));
  check('.p-dr-sheer', (on) => setDrape(fu, { sheer: on ? undefined : false }));
  all('.p-dr-long button', (b) => {
    const win = windowOf(f, fu);
    if (b.dataset.v === '1' || !win) { if (fu.h && fu.z) fu.h = +(fu.h + fu.z).toFixed(3); delete fu.z; return; }
    const z = Math.max(0.06, (win.o.sill ?? 0.9) - 0.15);
    if (fu.h) fu.h = +Math.max(0.2, fu.h + (fu.z ?? 0) - z).toFixed(3);
    fu.z = +z.toFixed(3);
  });
  all('.p-dr-fit', () => { const win = windowOf(f, fu); if (win) Object.assign(fu, fitTo(f, fu, win)); });
  side.querySelector('.p-dr-all')?.addEventListener('click', () => {
    const wins = windowsBeside(f, fu);
    store.mutate(() => {
      for (const win of wins) {
        // what hangs there already makes way
        const old = new Set(dressingsOf(f, win.o).map((x) => x.id));
        f.furniture = f.furniture.filter((x) => !old.has(x.id));
        const { name: _n, ...like } = fu, next: Furniture = { ...like, id: uid('f'), ...(fu.drape ? { drape: { ...fu.drape } } : {}) };
        Object.assign(next, fitTo(f, next, win));
        if (isLong(fu.kind) && fu.z && win.o.kind === 'window') next.z = +Math.max(0.06, (win.o.sill ?? 0.9) - 0.15).toFixed(3);
        f.furniture.push(next);
      }
    });
    toast(wins.length === 1 ? 'Hung on the other window too.' : `Hung on the other ${wins.length} windows too.`);
  });
  const range = side.querySelector<HTMLInputElement>('.p-dr-closed');
  if (range) {
    range.onpointerdown = () => store.checkpoint();
    range.oninput = () => { setDrape(fu, { closed: +(+range.value).toFixed(2) }); side.querySelector('.p-dr-words')!.textContent = closedWords(fu); store.changed('drag'); };
    range.onchange = () => store.changed('project');
  }
}

/** In the panel of a window or glass door: what hangs there, or what could. */
export function windowRow(f: Floor, o: Opening, thumb: Thumb): string {
  if (!winOf(f, o)) return '';
  const now = dressingsOf(f, o)[0];
  return `<div class="panel"><div class="field"><span>Curtains and blinds</span>${tiles('op-dress', now?.kind, thumb)}</div>
    ${now ? '<div class="btn-row"><button class="btn small op-dress-edit">Colour and options…</button><button class="btn small ghost danger op-dress-off">Take it down</button></div>' : '<p class="muted small">Pick one and it hangs on this window in the right size.</p>'}</div>`;
}
export function bindWindowRow(side: HTMLElement, f: Floor, o: Opening) {
  side.querySelectorAll<HTMLElement>('.op-dress').forEach((b) => b.addEventListener('click', () => {
    const kind = b.dataset.dress!, now = dressingsOf(f, o)[0], win = winOf(f, o);
    if (!win || !isDressing(kind)) return;
    if (now?.kind === kind) { store.setUI({ selection: { type: 'furniture', id: now.id } }, 'select'); return; }
    noteUsed(kind);
    store.mutate(() => {
      if (now) { changeDressing(f, now, kind, offered); return; }
      const def = DEF[kind], fu: Furniture = { id: uid('f'), kind, x: 0, y: 0, w: def.w, d: def.d, rot: 0 };
      f.furniture.push(Object.assign(fu, fitTo(f, fu, win)));
    });
  }));
  side.querySelector('.op-dress-edit')?.addEventListener('click', () => { const now = dressingsOf(f, o)[0]; if (now) store.setUI({ selection: { type: 'furniture', id: now.id } }, 'select'); });
  side.querySelector('.op-dress-off')?.addEventListener('click', () => store.mutate(() => { const old = new Set(dressingsOf(f, o).map((x) => x.id)); f.furniture = f.furniture.filter((x) => !old.has(x.id)); }));
}
