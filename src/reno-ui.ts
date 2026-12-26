// The Renovation budget panel in the Rooms tab: jobs to tick for every room at once, and under them the rooms, each
// with its own jobs and sum. The budget itself is in reno.ts.

import type { Project } from './model';
import { esc } from './plan';
import { DEFAULT_BUFFER, HOME, RENO_JOBS, jobParts, renoBudget, setJob, setQty, type JobPart, type RenoJob, type RenoRoom } from './reno';
import { store } from './store';

const kr = (n: number) => `${Math.round(n).toLocaleString('da-DK')} kr`;
const krk = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 2).replace(/\.?0+$/, '')}m` : n > 0 && n < 9500 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : `${Math.round(n / 1000)}k`);
const span = (x: { low: number; high: number }) => `${krk(x.low)}–${krk(x.high)}`;
const qtyText = (n: number) => String(Math.round(n * 10) / 10);
const perUnit = (j: RenoJob) => `${j.low < 10000 ? `${j.low.toLocaleString('da-DK')}–${j.high.toLocaleString('da-DK')} kr` : span(j)} / ${esc(j.unit.replace(' of floor', ''))}`;

let panelOpen = false;
/** The rooms that are folded out; the panel is drawn again after every change. */
const open = new Set<string>();

/** A job for every room at once. */
function jobRow(p: Project, j: RenoJob): string {
  const parts = jobParts(p, j), on = parts.filter((x) => x.on), some = on.length > 0 && on.length < parts.length;
  const sum = { low: on.reduce((s, x) => s + x.low, 0), high: on.reduce((s, x) => s + x.high, 0) };
  return `<li class="${on.length ? 'on' : ''}" data-job="${j.id}" title="${esc(j.note)}">
    <label class="check"><input type="checkbox" class="rj-on" ${on.length ? 'checked' : ''} ${some ? 'data-some' : ''}> <span>${esc(j.label)}${some ? ` <span class="muted small">${on.length} of ${parts.length} rooms</span>` : ''}</span></label>
    <span class="rj-p">${on.length ? span(sum) : perUnit(j)}</span></li>`;
}
/** A job in one room. */
function partRow({ job: j, on, qty, low, high }: JobPart): string {
  return `<li class="${on ? 'on' : ''}" data-job="${j.id}" title="${esc(j.note)}">
    <label class="check"><input type="checkbox" class="rj-on" ${on ? 'checked' : ''}> <span>${esc(j.label)}</span></label>
    <span class="rj-q"><input class="rj-qty" type="number" min="0" step="any" value="${qtyText(qty)}" aria-label="${esc(j.label)}: ${esc(j.unit)}" ${on ? '' : 'disabled'}> ${esc(j.unit)}</span>
    <span class="rj-p">${qty > 0 ? span({ low, high }) : perUnit(j)}</span></li>`;
}
function roomBox(r: RenoRoom): string {
  return `<details class="reno-room" data-room="${esc(r.id)}" ${open.has(r.id) ? 'open' : ''}>
    <summary><span class="rr-name">${esc(r.name)}</span>${r.high > 0 ? `<b class="rr-sum">${span(r)}</b>` : '<span class="rr-sum muted small">Nothing yet</span>'}</summary>
    ${r.parts.length ? `<ul class="reno-jobs">${r.parts.map(partRow).join('')}</ul>` : ''}
    <div class="reno-extra">${r.extra.map((x) => `<div class="rx" data-i="${x.i}"><input class="rx-name" value="${esc(x.name)}" placeholder="Other job"><input class="rx-low" type="number" step="1000" min="0" value="${x.low || ''}" placeholder="from kr"><input class="rx-high" type="number" step="1000" min="0" value="${x.high || ''}" placeholder="to kr"><button class="icon-btn rx-del" title="Remove">✕</button></div>`).join('')}
      <button class="btn small ghost rx-add">＋ Other job</button></div>
  </details>`;
}

export function renderRenoPanel(): string {
  const p = store.whole, b = renoBudget(p), buffer = p.reno?.buffer ?? DEFAULT_BUFFER;
  return `<details class="panel reno-panel" ${panelOpen ? 'open' : ''}>
    <summary><b>🔨 Renovation budget</b>${b.lines.length ? ` <span class="pill">${span(b)} kr</span>` : ''}</summary>
    <p class="muted small">Tick what you would do after buying, for every room here or room by room below. Quantities come from the plan (rooms, windows, walls you mark to take down: select a wall). Prices are rough Copenhagen figures for tradespeople, moms included; hover a job for what it covers. The total shows on the flat's page in the Apartment analyzer.</p>
    <ul class="reno-jobs reno-all">${RENO_JOBS.filter((j) => !j.whole).map((j) => jobRow(p, j)).join('')}</ul>
    <p class="reno-by"><b>By room</b> <span class="muted small">kr, before the buffer</span></p>
    ${b.rooms.map(roomBox).join('')}
    <label class="field inline"><span>Buffer for surprises</span><select class="reno-buf">${[0, 0.1, 0.15, 0.2, 0.3].map((v) => `<option value="${v}" ${buffer === v ? 'selected' : ''}>${v * 100} %</option>`).join('')}</select></label>
    ${b.lines.length ? `<p class="reno-total">Total <b>${kr(b.low)} – ${kr(b.high)}</b><span class="muted small"> with ${Math.round(b.buffer * 100)} % buffer</span></p>` : ''}
  </details>`;
}

export function bindRenoPanel(side: HTMLElement) {
  const box = side.querySelector<HTMLDetailsElement>('.reno-panel');
  if (!box) return;
  box.ontoggle = () => { panelOpen = box.open; };
  const st = (p: Project) => (p.reno ??= { jobs: {} });
  const jobOf = (li: HTMLLIElement) => RENO_JOBS.find((j) => j.id === li.dataset.job)!;
  box.querySelectorAll<HTMLInputElement>('[data-some]').forEach((c) => { c.indeterminate = true; });
  box.querySelectorAll<HTMLLIElement>('.reno-all li').forEach((li) => {
    const c = li.querySelector<HTMLInputElement>('.rj-on')!, some = c.indeterminate;
    // from some of the rooms, a tick goes to all of them
    c.onchange = () => store.mutate(() => setJob(store.whole, jobOf(li), some || c.checked));
  });
  box.querySelectorAll<HTMLDetailsElement>('.reno-room').forEach((d) => {
    const room = d.dataset.room!;
    d.ontoggle = () => { if (d.open) open.add(room); else open.delete(room); };
    d.querySelectorAll<HTMLLIElement>('.reno-jobs li').forEach((li) => {
      li.querySelector<HTMLInputElement>('.rj-on')!.onchange = (e) => store.mutate(() => setJob(store.whole, jobOf(li), (e.target as HTMLInputElement).checked, room));
      li.querySelector<HTMLInputElement>('.rj-qty')!.onchange = (e) => store.mutate(() => { const { value } = e.target as HTMLInputElement; setQty(store.whole, jobOf(li), room, value.trim() && +value >= 0 ? +value : undefined); });
    });
    d.querySelector<HTMLButtonElement>('.rx-add')!.onclick = () => store.mutate((p) => { (st(p).extra ??= []).push({ name: '', low: 0, high: 0, ...(room === HOME ? {} : { room }) }); });
  });
  box.querySelector<HTMLSelectElement>('.reno-buf')!.onchange = (e) => store.mutate((p) => { st(p).buffer = +(e.target as HTMLSelectElement).value; });
  box.querySelectorAll<HTMLDivElement>('.rx').forEach((row) => {
    const i = +row.dataset.i!;
    const upd = () => store.mutate((p) => {
      const x = st(p).extra![i];
      x.name = row.querySelector<HTMLInputElement>('.rx-name')!.value.trim();
      x.low = Math.max(0, +row.querySelector<HTMLInputElement>('.rx-low')!.value || 0);
      x.high = Math.max(0, +row.querySelector<HTMLInputElement>('.rx-high')!.value || 0);
    });
    row.querySelectorAll('input').forEach((inp) => { inp.onchange = upd; });
    row.querySelector<HTMLButtonElement>('.rx-del')!.onclick = () => store.mutate((p) => { st(p).extra!.splice(i, 1); });
  });
}
