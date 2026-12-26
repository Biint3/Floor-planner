// The shopping list window, its box in the Rooms tab, and "I have this" on a selected piece. What is counted and
// priced is in shopping.ts.

import { caseOf } from './cases';
import { ask } from './dialogs';
import { icon } from './icons';
import type { Furniture } from './model';
import { esc, toast } from './plan';
import { COUNTRIES, countryName, countryOf, haveInRoom, lineKey, listText, money, range, shoppingList, shoppingState, totalText, type Line, type RoomGroup, type RoomLine, type ShoppingState } from './shopping';
import type { Country } from './shops';
import { store } from './store';

interface Host {
  /** The picture of a piece, as in the furniture panel. */
  thumb(f: Furniture): string;
  /** Put the photo pictures in where they are ready. */
  fillThumbs(): void;
  caseTitle(): string;
}
let host: Host;
export const initShopping = (h: Host) => { host = h; };

const LAST = 'fp.shopCountry';
const theCase = () => caseOf(store.project, store.listProjects());
function current() {
  const c = theCase(), st = shoppingState(store.project, c.variants);
  let last: string | null = null;
  try { last = localStorage.getItem(LAST); } catch { /* no storage: Denmark */ }
  return { c, list: shoppingList(store.project, st, countryOf(store.project, st, last)) };
}

/** What you have belongs to the home: it is written to every variant of the case, and undo leaves it alone. */
function change(fn: (s: ShoppingState) => void) {
  store.refile(theCase().variants.map((v) => v.id), (p) => fn((p.shopping ??= {})));
}
const setHave = (key: string, n: number) => change((s) => { s.have = { ...s.have, [key]: n }; });

const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// ------------------------------------------------------------------ in the side panel

export function shoppingBox(): string {
  if (store.readOnly) return '';
  const { list } = current();
  const n = list.pieces;
  return `<div class="panel shop-box"><div class="shop-box-text"><b>🛒 Shopping list</b>
    <span class="muted small">${n ? `${n} ${n === 1 ? 'thing' : 'things'} to buy${list.high ? ` · ${totalText(list, list.country)}` : ''}` : list.have.length ? 'You have everything in this design.' : 'What you place in the plan and don’t have yet, with prices.'}</span></div>
    <button class="btn small open-shopping">Open</button></div>`;
}
export const bindShoppingBox = (side: HTMLElement) => side.querySelector('.open-shopping')?.addEventListener('click', openShopping);

const lineOf = (f: Furniture) => {
  const { list } = current(), key = lineKey(f);
  return { country: list.country, line: list.lines.find((l) => l.key === key) };
};
/** On a selected piece: its price, and whether you have it. */
export function shoppingRow(f: Furniture): string {
  if (store.readOnly) return '';
  const { line: l, country } = lineOf(f);
  if (!l) return '';
  const price = !l.each ? 'No price yet' : l.from === 'shop' ? `${range(l.each, country)}${l.pack ? ` for ${l.pack}` : ''} at ${esc(l.shop ?? 'the shop')}, ${countryName(country)} (${day(l.offer!.read)})`
    : l.from === 'own' ? `${range(l.each, country)}, your price` : `About ${range(l.each, country)}`;
  return `<div class="have-row"><label class="check"><input type="checkbox" class="p-have" ${l.need ? '' : 'checked'}> ${l.home ? 'Comes with the home' : l.qty > 1 ? `I have all ${l.qty} of these` : 'I have this'}</label><span class="muted small">${price}</span></div>`;
}
export function bindShoppingRow(side: HTMLElement, f: Furniture) {
  const box = side.querySelector<HTMLInputElement>('.p-have');
  if (box) box.onchange = () => { const l = lineOf(f).line; if (l) setHave(l.key, box.checked ? l.qty : 0); };
}

// ------------------------------------------------------------------ the window

let win: { render(): void } | null = null;

function priceHtml(l: Line, c: Country, need: boolean): string {
  const cost = need ? l.cost : l.each;
  const each = need && l.need > 1 && l.each ? ` · ${range(l.each, c)} ${l.pack && l.from === 'shop' ? `for ${l.pack}` : 'each'}` : '';
  const from = l.from === 'shop' ? `Shop price, ${day(l.offer!.read)}` : l.from === 'own' ? 'Your price' : l.from === 'rough' ? 'Rough estimate' : 'Click to add one';
  return `<button class="sl-price ${l.from ?? 'none'}" data-price title="Fill in a price of your own"><b>${cost ? range(cost, c) : 'No price yet'}</b><small>${from}${each}</small></button>`;
}

function row(l: RoomLine, c: Country, part: 'buy' | 'have' | 'home'): string {
  const n = part === 'buy' ? l.need : l.have;
  const away = l.shop && !l.sold ? `<span class="sl-warn">Not found at ${esc(l.shop)} in ${countryName(c)}; the price is for something like it.</span>` : '';
  const link = l.url && part !== 'home' || l.need ? `<a href="${esc(l.url)}" target="_blank" rel="noopener">${l.shop && l.url ? `See it at ${esc(l.shop)}` : 'Look for one at IKEA'} ↗</a>` : '';
  const have = l.qty === 1
    ? `<label class="check"><input type="checkbox" data-have ${l.have ? 'checked' : ''}> ${l.home ? 'In the home' : 'I have it'}</label>`
    : `<label class="sl-have">${l.home ? 'In the home' : 'I have'} <select data-have>${Array.from({ length: l.qty + 1 }, (_, i) => `<option value="${i}" ${i === l.have ? 'selected' : ''}>${i}</option>`).join('')}</select> of ${l.qty}</label>`;
  return `<li data-key="${esc(`${l.key}|${l.room}`)}"><div class="sl-pic">${host.thumb(l.piece)}</div>
    <div class="sl-what"><b>${n > 1 ? `${n} × ` : ''}${esc(l.label)}</b>
      <span class="muted small">${[l.shop, l.sizes.length > 3 ? `${l.sizes.length} sizes` : l.sizes.join(' / '), l.finishes.join(' / ')].filter((x): x is string => !!x).map(esc).join(' · ')}</span>
      ${part === 'buy' ? '' : `<span class="muted small">${esc(l.room)}</span>`}${away}${link}</div>
    ${priceHtml(l, c, part === 'buy')}<div class="sl-ctl">${have}</div></li>`;
}

/** A room with what it still needs and what that costs; it folds up. */
function roomHtml(r: RoomGroup, c: Country, floors: boolean, shut: boolean): string {
  return `<details class="sl-room" data-room="${esc(r.name)}" ${shut ? '' : 'open'}><summary><span class="sl-room-name"><b>${esc(r.name)}</b>
      <span class="muted small">${floors && r.floor && !r.name.includes(`(${r.floor})`) ? `${esc(r.floor)} · ` : ''}${r.pieces} ${r.pieces === 1 ? 'thing' : 'things'}</span></span><b class="sl-room-sum">${r.high ? totalText(r, c) : 'No prices yet'}</b></summary>
    <ul class="sl-list">${r.buy.map((l) => row(l, c, 'buy')).join('')}</ul></details>`;
}

export function openShopping() {
  if (win || store.readOnly) return;
  const back = document.activeElement as HTMLElement | null;
  const root = document.createElement('div');
  root.className = 'modal-backdrop';
  root.innerHTML = `<div class="modal shopping" role="dialog" aria-modal="true" aria-labelledby="shop-title">
    <header><div><h2 id="shop-title">Shopping list</h2><p class="muted small"></p></div><button class="icon-btn close" aria-label="Close">✕</button></header>
    <div class="sl-body"></div></div>`;
  const body = root.querySelector<HTMLElement>('.sl-body')!;
  const off = store.on((reason) => { if (reason !== 'ui' && reason !== 'drag') render(); });
  const close = () => { off(); win = null; root.remove(); document.removeEventListener('keydown', key, true); if (back?.isConnected) back.focus(); };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.ask')) { e.stopPropagation(); close(); } };
  const open = new Set<string>(), shut = new Set<string>();

  function render() {
    const { list, c: cs } = current(), c = list.country;
    root.querySelector('header p')!.textContent = `${host.caseTitle()}${cs.variants.length > 1 ? `. What is in the open variant; what you have counts for all ${cs.variants.length}.` : ''}`;
    // the control that was just used keeps the focus, also when its line moves to another part
    const had = body.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
    const at = had?.closest<HTMLElement>('[data-key]')?.dataset.key, what = had?.matches('[data-price]') ? '[data-price]' : '[data-have]', land = had?.dataset.country;
    const part = (id: 'have' | 'home', title: string, note: string) => (list[id].length ? `<details class="sl-more" data-part="${id}" ${open.has(id) ? 'open' : ''}><summary><b>${title}</b> <span class="pill">${list[id].reduce((s, l) => s + l.have, 0)}</span></summary>
      <p class="muted small">${note}</p><ul class="sl-list">${list[id].map((l) => row(l, c, id)).join('')}</ul></details>` : '');
    const facts = [
      list.rough && list.known ? `${money(list.known, c)} of it is real prices; the rest is rough estimates` : list.rough ? 'Rough estimates, from an ordinary piece to a good one' : list.known ? 'All real prices' : '',
      list.unpriced.length ? `${list.unpriced.length} without a price ${list.unpriced.length === 1 ? 'is' : 'are'} not counted` : '', 'delivery is not included'].filter(Boolean).join(' · ');
    body.innerHTML = `<div class="sl-top"><div class="seg" role="group" aria-label="Prices for">${COUNTRIES.map((x) => `<button data-country="${x.id}" class="${x.id === c ? 'on' : ''}" aria-pressed="${x.id === c}">${x.name}</button>`).join('')}</div>
        <button class="btn small sl-copy" ${list.rooms.length ? '' : 'disabled'}>${icon('copy')} Copy list</button></div>
      ${list.rooms.length ? `<div class="sl-total"><span>${list.pieces} ${list.pieces === 1 ? 'thing' : 'things'} to buy</span><b>${list.high ? totalText(list, c).replace(/^a/, 'A') : 'No prices yet'}</b><small class="muted">${facts}</small></div>
      ${list.rooms.map((r) => roomHtml(r, c, new Set(list.rooms.map((x) => x.floor).filter(Boolean)).size > 1, shut.has(r.name))).join('')}`
        : `<p class="sl-empty">${list.have.length ? 'You have everything in this design.' : 'Nothing to buy yet. Place furniture in the plan and it shows up here.'}</p>`}
      ${part('have', 'You have', 'Not counted in the total.')}
      ${part('home', 'Comes with the home', 'Kitchen, bathroom, radiators and what is marked Fixed. Untick what you want to buy new. A new kitchen or bathroom that you ticked in the Renovation budget is already counted there.')}`;
    host.fillThumbs();
    body.querySelectorAll<HTMLDetailsElement>('.sl-more').forEach((d) => { d.ontoggle = () => { if (d.open) open.add(d.dataset.part!); else open.delete(d.dataset.part!); }; });
    body.querySelectorAll<HTMLDetailsElement>('.sl-room').forEach((d) => { d.ontoggle = () => { if (d.open) shut.delete(d.dataset.room!); else shut.add(d.dataset.room!); }; });
    body.querySelectorAll<HTMLButtonElement>('[data-country]').forEach((b) => {
      b.onclick = () => { const v = b.dataset.country as Country; try { localStorage.setItem(LAST, v); } catch { /* full */ } change((s) => { s.country = v; }); };
    });
    body.querySelector<HTMLButtonElement>('.sl-copy')!.onclick = async () => {
      try { await navigator.clipboard.writeText(listText(host.caseTitle(), current().list)); toast('Copied. Paste it in a message or a note.'); } catch { toast('The browser did not allow copying.'); }
    };
    const lines = [...list.rooms.flatMap((r) => r.buy), ...list.have, ...list.home];
    body.querySelectorAll<HTMLLIElement>('[data-key]').forEach((li) => {
      const l = lines.find((x) => `${x.key}|${x.room}` === li.dataset.key)!, have = li.querySelector<HTMLInputElement | HTMLSelectElement>('[data-have]')!;
      have.onchange = () => { const n = have instanceof HTMLInputElement ? Number(have.checked) : +have.value, now = current().list; change((s) => haveInRoom(s, now, l.key, l.room, n)); };
      li.querySelector<HTMLButtonElement>('[data-price]')!.onclick = () => void ownPrice(l, c);
    });
    if (had) body.querySelector<HTMLElement>(land ? `[data-country=${land}]` : at ? `[data-key="${CSS.escape(at)}"] ${what}` : '.sl-copy')?.focus({ preventScroll: true });
  }

  async function ownPrice(l: Line, c: Country) {
    const num = (v: string) => { const s = v.replace(/\s|kr\.?|€/gi, ''); return Number(/,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/[.,](?=\d{3}(\D|$))/g, '')); };
    const a = await ask({
      title: `Your price: ${l.label}`, text: `For one, in ${countryName(c)}.`, label: 'Price', unit: c === 'dk' ? 'kr' : '€', ok: 'Save',
      value: l.each ? String(l.from === 'rough' ? Math.round((l.each.low + l.each.high) / 2) : l.each.low).replace('.', ',') : '', valid: (v) => num(v) >= 0,
      ...(l.from === 'own' ? { check: { label: `Go back to the ${l.offer ? 'shop’s price' : 'estimate'}`, on: false } } : {}),
    });
    if (a) change((s) => { s.prices = { ...s.prices, [`${c}:${l.key}`]: a.checked ? null : num(a.value) }; });
  }

  root.querySelector<HTMLButtonElement>('.close')!.onclick = close;
  root.onpointerdown = (e) => { if (e.target === root) close(); };
  document.addEventListener('keydown', key, true);
  document.body.append(root);
  win = { render };
  render();
  root.querySelector<HTMLButtonElement>('.close')!.focus();
}
