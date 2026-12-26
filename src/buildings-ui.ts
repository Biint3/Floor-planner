// Picking, adding and arranging the buildings on a plot: the button beside the floors with its list, the window with the
// kinds of building one can add, and the panel of the outside view.

import { addBuilding, buildingOf, copyOf, degrees, hasPlot, HOME_NAME, KINDS, nameOf, removeBuilding, setOff, spots } from './buildings';
import { caseOf } from './cases';
import { confirmBox } from './dialogs';
import { icon } from './icons';
import { standing, type Building, type BuildingKey, type Project, type Pt } from './model';
import { esc, toast } from './plan';
import { pickBuilding, turnedTo } from './three-plot';
import { store } from './store';

type Plan = Pick<Building, BuildingKey>;
interface Host {
  /** The best free spot for a building, knowing the land; null when there is none. */
  spot(plan: Plan, turn: number): { at: Pt; turn: number } | null;
  /** Something else is going on (the designer is open): says so and refuses. */
  busy(): boolean;
  /** Look at the building that is picked. */
  look(): void;
}
let host: Host;

const sizeText = (b: Pick<Project, 'floors'>) => `${b.floors.length} floor${b.floors.length === 1 ? '' : 's'}`;

export function go(id: string | null) {
  if (host.busy()) return;
  if (id !== (store.building?.id ?? null)) pickBuilding(id);
  host.look();
}

// ------------------------------------------------------------------ in this variant or not

/** How many variants the open case has: the buildings are the same in all of them (case-buildings.ts). */
const variants = () => caseOf(store.whole, store.listProjects()).variants.length;

function putOff(id: string, off: boolean) {
  if (host.busy()) return;
  const name = nameOf(store.whole, id), picked = store.ui.building === id;
  store.checkpoint();
  setOff(store.whole, id, off);
  if (off && picked) Object.assign(store.ui, { building: null, floorIndex: 0, selection: null, interiorRoomId: null });
  store.changed(off && picked ? 'building' : 'project');
  toast(off ? `“${name}” is left out of this variant.${variants() > 1 ? ' The others keep it.' : ''}` : `“${name}” is back in this variant.`);
}

// ------------------------------------------------------------------ the button beside the floors

export const buildingButton = (): string => {
  const p = store.whole;
  if (!hasPlot(p) || (store.readOnly && !p.buildings?.length)) return '';
  return `<button class="pick-building${store.building ? '' : ' home'}" aria-haspopup="menu" aria-expanded="false" aria-label="Building: ${esc(nameOf(p, store.ui.building))}" title="Pick the building to work on, or add one">${icon('home')}<span>${esc(nameOf(p, store.ui.building))}</span>${icon('chevron')}</button><i class="floors-sep"></i>`;
};

let pop: HTMLElement | null = null;
const close = () => { pop?.remove(); pop = null; document.querySelector('.pick-building')?.setAttribute('aria-expanded', 'false'); };
document.addEventListener('pointerdown', (e) => { if (pop && !pop.contains(e.target as Node) && !(e.target as HTMLElement).closest('.pick-building')) close(); }, true);
document.addEventListener('keydown', (e) => { if (pop && e.key === 'Escape') { e.stopPropagation(); close(); } }, true);

export function bindBuildingButton(root: HTMLElement) {
  root.querySelector<HTMLButtonElement>('.pick-building')?.addEventListener('click', (e) => (pop ? close() : open(e.currentTarget as HTMLElement)));
}
function open(from: HTMLElement) {
  const p = store.whole, now = store.building, choose = !store.readOnly && (variants() > 1 || !!p.buildingsOff), r = from.getBoundingClientRect();
  pop = document.createElement('div');
  pop.className = 'building-pop';
  pop.setAttribute('role', 'menu');
  const row = (id: string | null, name: string, b: Pick<Project, 'floors'>) => `<button role="menuitemradio" aria-checked="${id === (now?.id ?? null)}" data-b="${esc(id ?? '')}" class="${id === (now?.id ?? null) ? 'on' : ''}"><b>${esc(name)}</b><span>${sizeText(b)}</span></button>`;
  const other = (b: Building) => {
    const off = !!p.buildingsOff?.[b.id];
    return !choose ? row(b.id, b.name, b) : `<div class="b-row${off ? ' off' : ''}">${row(b.id, b.name, b).replace('<button', `<button${off ? ' disabled' : ''}`)}
      <label class="switch" title="${off ? 'Left out of this variant' : 'In this variant'}"><input type="checkbox" role="switch" data-off="${esc(b.id)}" aria-label="${esc(b.name)} in this variant" ${off ? '' : 'checked'}><span></span></label></div>`;
  };
  pop.innerHTML = `${row(null, HOME_NAME, p)}${(store.readOnly ? standing(p) : p.buildings ?? []).map(other).join('')}
    ${choose && p.buildings?.length ? '<p class="muted small">Buildings are the same in all variants. Switch one off to leave it out of this variant.</p>' : ''}
    ${store.readOnly ? '' : `<hr><button role="menuitem" class="b-add">${icon('plus')} Add a building…</button>${p.buildings?.length ? `<button role="menuitem" class="b-plot">${icon('sun')} Arrange them outside</button>` : ''}`}`;
  document.body.append(pop);
  pop.style.left = `${Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, r.left - 3))}px`;
  pop.style.top = `${r.bottom + 7}px`;
  from.setAttribute('aria-expanded', 'true');
  pop.querySelectorAll<HTMLButtonElement>('[data-b]').forEach((b) => { b.onclick = () => { close(); go(b.dataset.b || null); }; });
  pop.querySelectorAll<HTMLInputElement>('[data-off]').forEach((x) => { x.onchange = () => { close(); putOff(x.dataset.off!, !x.checked); const again = document.querySelector<HTMLElement>('.pick-building'); if (again) open(again); }; });
  pop.querySelector<HTMLButtonElement>('.b-add')?.addEventListener('click', () => { close(); openAdd(); });
  pop.querySelector<HTMLButtonElement>('.b-plot')?.addEventListener('click', () => { close(); if (!host.busy()) store.setUI({ view: 'exterior', selection: null }, 'view'); });
  pop.querySelector<HTMLButtonElement>('.on')?.focus({ preventScroll: true });
}

// ------------------------------------------------------------------ adding one

function openAdd() {
  if (host.busy()) return;
  const root = document.createElement('div');
  root.className = 'modal-backdrop';
  root.innerHTML = `<div class="modal add-building" role="dialog" aria-modal="true" aria-label="Add a building"><header><h2>Add a building</h2><button class="icon-btn close" aria-label="Close">✕</button></header>
    <div class="add-body"><p class="muted">It gets a plan of its own, to change like the house. In the Exterior view you drag it to its place.${variants() > 1 ? ' It is added to all variants, and each can leave it out.' : ''}</p>
    <div class="places kinds">${KINDS.map((k) => `<button data-k="${k.id}"><img src="${import.meta.env.BASE_URL}buildings/${k.id}.webp" width="480" height="300" alt="" decoding="async"><b>${esc(k.label)}</b><small>${esc(k.hint)}</small></button>`).join('')}</div></div></div>`;
  const back = document.activeElement as HTMLElement | null;
  const end = () => { root.remove(); document.removeEventListener('keydown', key, true); if (back?.isConnected) back.focus(); };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); end(); } };
  document.addEventListener('keydown', key, true);
  root.onpointerdown = (e) => { if (e.target === root) end(); };
  root.querySelector<HTMLButtonElement>('.close')!.onclick = end;
  root.querySelectorAll<HTMLButtonElement>('[data-k]').forEach((b) => { b.onclick = () => { const k = KINDS.find((x) => x.id === b.dataset.k)!; end(); add(k.id === 'empty' ? 'Building' : k.label, k.make()); }; });
  document.body.append(root);
  root.querySelector<HTMLButtonElement>('[data-k]')!.focus();
}

function add(name: string, plan: Plan, turn = 0) {
  const at = host.spot(plan, turn) ?? spots(store.whole, plan, turn)[0] ?? { at: { x: 25, y: 0 }, turn };
  store.checkpoint();
  const id = addBuilding(store.whole, name, plan, at).id;
  Object.assign(store.ui, { building: id, floorIndex: 0, selection: null, interiorRoomId: null, tool: 'select' });
  store.changed('building');
  host.look();
  toast(store.ui.view === 'exterior' ? 'Drag it to its place, and turn it with the round knob.' : `“${nameOf(store.whole, id)}” is added, and this is its plan. In the Exterior view you can move it.`, 5000);
}

// ------------------------------------------------------------------ the panel of the outside view

export function buildingsPanel(): string {
  const p = store.whole;
  if (!hasPlot(p)) return '';
  const now = store.building, row = (id: string | null, name: string) => `<button data-b="${esc(id ?? '')}" class="${id === (now?.id ?? null) ? 'on' : ''}" aria-pressed="${id === (now?.id ?? null)}">${esc(name)}</button>`;
  const left = (p.buildings ?? []).filter((b) => p.buildingsOff?.[b.id]), many = variants() > 1;
  return `<div class="panel buildings-panel">
    <h4>Buildings</h4>
    <div class="b-list">${row(null, HOME_NAME)}${standing(p).map((b) => row(b.id, b.name)).join('')}${store.readOnly ? '' : left.map((b) => `<button data-back="${esc(b.id)}" class="off" title="Left out of this variant: click to put it back">${esc(b.name)}</button>`).join('')}${store.readOnly ? '' : '<button class="b-add">+ Building</button>'}</div>
    ${now && !store.readOnly ? `<div class="grid2">
      <label class="field"><span>Name</span><input class="b-name" value="${esc(now.name)}" maxlength="60"></label>
      <label class="field"><span>Turned (°)</span><input class="b-turn" type="number" step="5" value="${+now.turn.toFixed(1)}"></label>
    </div>
    <p class="muted small">Drag the building to move it, or its round knob to turn it.${many ? ' What you change in it changes in all variants.' : ''}</p>
    <div class="btn-row"><button class="btn small b-plan">Edit its plan</button><button class="btn small b-copy">Duplicate</button>${many ? '<button class="btn small b-off">Leave out of this variant</button>' : ''}<button class="btn small ghost danger b-del">Delete</button></div>`
    : p.buildings?.length ? '<p class="muted small">Click a building to work on it. What you set below is for the one that is picked.</p>' : ''}
  </div>`;
}

export function bindBuildingsPanel(side: HTMLElement) {
  const box = side.querySelector<HTMLElement>('.buildings-panel'), now = store.building;
  if (!box) return;
  box.querySelectorAll<HTMLButtonElement>('[data-b]').forEach((b) => { b.onclick = () => go(b.dataset.b || null); });
  box.querySelector<HTMLButtonElement>('.b-add')?.addEventListener('click', openAdd);
  box.querySelectorAll<HTMLButtonElement>('[data-back]').forEach((b) => { b.onclick = () => putOff(b.dataset.back!, false); });
  if (!now) return;
  const change = (fn: (b: Building) => void) => store.mutate((p) => { const b = buildingOf(p, now.id); if (b) fn(b); });
  box.querySelector<HTMLInputElement>('.b-name')?.addEventListener('change', (e) => { const name = (e.target as HTMLInputElement).value.trim(); if (name) change((b) => { b.name = name; }); });
  box.querySelector<HTMLInputElement>('.b-turn')?.addEventListener('change', (e) => change((b) => Object.assign(b, turnedTo(b, degrees(+(e.target as HTMLInputElement).value || 0)))));
  box.querySelector<HTMLButtonElement>('.b-plan')?.addEventListener('click', () => store.setUI({ view: 'plan', selection: null }, 'view'));
  box.querySelector<HTMLButtonElement>('.b-copy')?.addEventListener('click', () => add(now.name.replace(/ \d+$/, ''), copyOf(now), now.turn));
  box.querySelector<HTMLButtonElement>('.b-off')?.addEventListener('click', () => putOff(now.id, true));
  box.querySelector<HTMLButtonElement>('.b-del')?.addEventListener('click', () => void removeNow(now.id));
}

async function removeNow(id: string) {
  const b = buildingOf(store.whole, id);
  if (!b || !(await confirmBox({ title: `Delete “${b.name}”?`, text: `Its plan and everything in it go too${variants() > 1 ? ', in all variants. To take it out of this one only, leave it out instead' : ''}. Undo brings it back.`, ok: 'Delete building', danger: true })) || !buildingOf(store.whole, id)) return;
  store.checkpoint();
  removeBuilding(store.whole, id);
  Object.assign(store.ui, { building: null, floorIndex: 0, selection: null, interiorRoomId: null });
  store.changed('building');
}

export function initBuildings(h: Host) { host = h; }
