// A room's width and depth, to type: in its side panel, and in a small window at a dimension that is clicked in the plan.

import type { Floor, Room } from './model';
import { esc, toast, type PlanView } from './plan';
import { measuresOf, readSizes, resizeRoom, roomSides, sideInfo, sideWord, sizeText, usualOptions, type Measure, type MeasureEnd, type SideInfo, type SizeOptions } from './roomsize';
import { store } from './store';

/** What was picked: which end moves, and per end what goes along. For as long as the app is open. */
const ends = new Map<string, MeasureEnd>();
const picks = new Map<string, Partial<SizeOptions>>();
let moreOpen = false;

const index = () => store.project.floors.indexOf(store.floor);
const measure = (r: Room, key: string) => measuresOf(r).find((m) => m.key === key);

export function sizeOptions(r: Room, m: Measure, end = ends.get(`${r.id}:${m.key}`)): SizeOptions {
  const usual = usualOptions(store.project.floors, index(), r, m, end);
  return { ...usual, ...picks.get(`${r.id}:${m.key}:${usual.end}`) };
}
const infoOf = (r: Room, m: Measure, end: MeasureEnd): SideInfo => sideInfo(store.project.floors, index(), r, end === 'lo' ? m.lo : m.hi);
const names = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] ?? '');

/** Put resized floors in the open project; underlays and heights stay. */
export function putFloors(floors: Floor[]) {
  store.project.floors.forEach((f, i) => { const { walls, openings, rooms, furniture } = floors[i]; Object.assign(f, { walls, openings, rooms, furniture }); });
}

/** Give a room new sizes, all or none. Says what else changed, or why it can't be done. */
function apply(r: Room, sizes: [key: string, size: number][]): string | null {
  const at = index(), also = new Set<string>(), stuck = new Set<string>();
  let floors = store.project.floors, narrowed = 0;
  for (const [key, size] of sizes) {
    const m = measure(floors[at].rooms.find((x) => x.id === r.id)!, key);
    if (!m) return 'This room can’t be measured.';
    if (Math.abs(m.size - size) < 5e-4) continue;
    const res = resizeRoom(floors, at, r.id, key, size, sizeOptions(r, m));
    if (!res.ok) return res.why;
    floors = res.floors; narrowed += res.narrowed;
    res.rooms.forEach((x) => also.add(x)); res.stuck.forEach((x) => stuck.add(x));
  }
  if (floors === store.project.floors) return null;
  store.mutate(() => putFloors(floors));
  const now = store.floor.rooms.find((x) => x.id === r.id)!, all = measuresOf(now), w = all.find((x) => x.key === 'w'), d = all.find((x) => x.key === 'd');
  toast([
    w && d ? `${now.name} is now ${sizeText(w.size)} × ${sizeText(d.size)} m.` : `${now.name} has its new size.`,
    also.size ? `Also another size: ${names([...also])}.` : '',
    narrowed ? `${narrowed} window${narrowed > 1 ? 's' : ''} became narrower to fit.` : '',
    stuck.size ? `In a wall now: ${names([...stuck])}.` : '',
  ].filter(Boolean).join(' '), 3200 + (also.size || narrowed || stuck.size ? 2800 : 0));
  return null;
}

/** What was typed for one measure: one size, or for a width or depth both at once ("6586 x 4930"). */
function typed(key: string, text: string): [string, number][] | string {
  const v = readSizes(text);
  if (!v) return 'Type a size like 6.586 or 6586.';
  if (v.length === 1) return [[key, v[0]]];
  return key === 'w' || key === 'd' ? [['w', v[0]], ['d', v[1]]] : 'Type one size here.';
}

const endSeg = (r: Room, m: Measure, end: MeasureEnd) => {
  const sides = roomSides(r), b = (e: MeasureEnd, i: number) => (i < 0 ? '' : `<button data-end="${e}" class="${end === e ? 'on' : ''}" aria-pressed="${end === e}">${sideWord(sides[i].n)}</button>`);
  return `<div class="seg size-end" data-key="${m.key}" title="The side that moves; the other one stays">${b('lo', m.lo)}${b('hi', m.hi)}</div>`;
};
/** What goes along when the picked side moves; empty when there is nothing to choose. */
function rows(r: Room, m: Measure, opt: SizeOptions): string {
  const i = infoOf(r, m, opt.end), out: string[] = [];
  if (i.behind.length) out.push(`<div class="size-behind"><span>${esc(names(i.behind))} behind it</span><div class="seg"><button data-push="1" class="${opt.push ? 'on' : ''}" aria-pressed="${opt.push}">Moves along</button><button data-push="0" class="${opt.push ? '' : 'on'}" aria-pressed="${!opt.push}">Changes size</button></div></div>`);
  if (i.goesOn) out.push(`<label class="check"><input type="checkbox" data-o="whole" ${opt.whole ? 'checked' : ''}> The whole wall, also past this room</label>`);
  if (i.floors.length) out.push(`<label class="check"><input type="checkbox" data-o="floors" ${opt.floors ? 'checked' : ''}> The same wall on ${esc(names(i.floors))}</label>`);
  return out.length ? `<div class="size-rows" data-key="${m.key}"><b>${i.label}</b>${out.join('')}</div>` : '';
}
function bindChoices(el: HTMLElement, r: Room, again: () => void) {
  el.querySelectorAll<HTMLButtonElement>('.size-end button').forEach((b) => { b.onclick = () => { ends.set(`${r.id}:${b.parentElement!.dataset.key}`, b.dataset.end as MeasureEnd); again(); }; });
  el.querySelectorAll<HTMLElement>('.size-rows').forEach((box) => {
    const m = measure(r, box.dataset.key!)!, set = (p: Partial<SizeOptions>) => { const k = `${r.id}:${m.key}:${sizeOptions(r, m).end}`; picks.set(k, { ...picks.get(k), ...p }); again(); };
    box.querySelectorAll<HTMLButtonElement>('[data-push]').forEach((b) => { b.onclick = () => set({ push: b.dataset.push === '1' }); });
    box.querySelectorAll<HTMLInputElement>('[data-o]').forEach((c) => { c.onchange = () => set({ [c.dataset.o!]: c.checked }); });
  });
}
const mark = (plan: PlanView, r: Room, key: string | null) => {
  const m = key ? measure(r, key) : undefined, o = m && sizeOptions(r, m);
  plan.showSide(m && o ? { room: r.id, side: o.end === 'lo' ? m.lo : m.hi } : null);
};

/** Width and depth in the panel of a room. */
export function sizeBox(r: Room): string {
  const all = measuresOf(r).filter((m) => (m.key === 'w' || m.key === 'd') && (m.lo >= 0 || m.hi >= 0));
  if (!all.length) return '<p class="muted small">Click a length in the plan to change it.</p>';
  const opts = all.map((m) => sizeOptions(r, m)), more = all.map((m, i) => rows(r, m, opts[i])).join('');
  return `<div class="field size-box"><span>Size between the walls</span>
    <div class="grid2">${all.map((m, i) => `<div><label class="unit-input"><small>${m.key === 'w' ? 'Width' : 'Depth'}</small><input class="size-in" data-key="${m.key}" inputmode="decimal" autocomplete="off" value="${sizeText(m.size)}"><i>m</i></label>
      <span class="size-cap">Moves the side at the</span>${endSeg(r, m, opts[i].end)}</div>`).join('')}</div>
    ${more ? `<details class="size-more" ${moreOpen ? 'open' : ''}><summary>What moves along</summary>${more}</details>` : ''}
    <p class="muted small">Windows, doors, columns and what stands against the wall come along. Millimetres work too, also both at once: 6586 x 4930. In the plan, click a length or drag a side.</p></div>`;
}

export function bindSizeBox(side: HTMLElement, r: Room, plan: PlanView, again: () => void) {
  const box = side.querySelector<HTMLElement>('.size-box');
  if (!box) return;
  bindChoices(box, r, () => { again(); plan.render(); });
  box.querySelector('details')?.addEventListener('toggle', (e) => { moreOpen = (e.target as HTMLDetailsElement).open; });
  box.querySelectorAll<HTMLInputElement>('.size-in').forEach((inp) => {
    const key = inp.dataset.key!;
    const done = (): boolean => {
      if (inp.value === inp.defaultValue) return true;
      const v = typed(key, inp.value), why = typeof v === 'string' ? v : apply(r, v);
      if (why) { toast(why, 5000); inp.value = inp.defaultValue; }
      return !why;
    };
    inp.onfocus = () => { inp.select(); mark(plan, r, key); };
    inp.onblur = () => mark(plan, r, null);
    inp.onchange = done;
    inp.onkeydown = (e) => {
      if (e.key === 'Escape') { inp.value = inp.defaultValue; inp.blur(); }
      if (e.key !== 'Enter' && e.key !== 'Tab') return;
      if (inp.value === inp.defaultValue) return;
      // the panel is made again: go on in the new one
      e.preventDefault();
      const to = e.key === 'Tab' && !e.shiftKey && key === 'w' ? 'd' : e.key === 'Tab' && e.shiftKey && key === 'd' ? 'w' : key;
      done();
      document.querySelector<HTMLInputElement>(`.side .size-in[data-key="${to}"]`)?.focus();
    };
  });
}

let closePop: (() => void) | null = null;
/** A dimension was clicked in the plan: type its new size there. */
export function openSizePop(plan: PlanView, wrap: HTMLElement, roomId: string, key: string, at: { x: number; y: number }) {
  closePop?.();
  const el = document.createElement('div');
  el.className = 'size-pop';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Change this length');
  const room = () => store.floor.rooms.find((r) => r.id === roomId);
  const close = () => { el.remove(); document.removeEventListener('pointerdown', out, true); off(); closePop = null; plan.showSide(null); };
  const out = (e: PointerEvent) => { if (!el.contains(e.target as Node)) close(); };
  const draw = (text?: string, why = '') => {
    const r = room(), m = r && measure(r, key);
    if (!r || !m) { close(); return; }
    const opt = sizeOptions(r, m);
    el.innerHTML = `<div class="size-line"><label class="unit-input"><small>${key === 'w' ? 'Width' : key === 'd' ? 'Depth' : 'Length'}</small><input inputmode="decimal" autocomplete="off" value="${esc(text ?? sizeText(m.size))}"><i>m</i></label><button class="btn small primary ok">Change</button></div>
      <div class="size-behind"><span>Side that moves</span>${endSeg(r, m, opt.end)}</div>${rows(r, m, opt)}${why ? `<p class="size-why" role="alert">${esc(why)}</p>` : ''}`;
    const inp = el.querySelector('input')!;
    const go = () => { const v = typed(key, inp.value), no = typeof v === 'string' ? v : apply(r, v); if (no) draw(inp.value, no); else close(); };
    inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); go(); } else if (e.key === 'Escape') close(); };
    el.querySelector<HTMLButtonElement>('.ok')!.onclick = go;
    bindChoices(el, r, () => draw(inp.value));
    mark(plan, r, key);
    inp.focus(); inp.select();
    const W = wrap.clientWidth, H = wrap.clientHeight;
    el.style.left = `${Math.max(8, Math.min(W - el.offsetWidth - 8, at.x - el.offsetWidth / 2))}px`;
    el.style.top = `${Math.max(8, Math.min(H - el.offsetHeight - 8, at.y + 16))}px`;
  };
  el.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') close(); };
  // undone, another floor, someone else's change: what it is about may be gone
  const off = store.on((why) => { if (why !== 'ui') setTimeout(() => { if (closePop === close && (why === 'floor' || why === 'view' || why === 'open' || !room())) close(); }); });
  closePop = close;
  wrap.append(el);
  document.addEventListener('pointerdown', out, true);
  draw();
}
