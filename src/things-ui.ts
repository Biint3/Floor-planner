// The part of the item panel about what stands on a piece of furniture: a list to select or remove each thing, and
// more small things to add with one click.

import { CATALOG, DEF } from './furniture';
import { letIn, wantsHob } from './hob';
import type { Floor, Furniture } from './model';
import { uid } from './model';
import { baseKind, shopItem } from './shops';
import { store } from './store';
import { machineOver } from './laundry';
import { boardsOf, canBeBare, freeSpot, isHob, settle, standsOn, thingsOn } from './surfaces';
import { shownOn, tall, unpack } from './unpack';

/** What goes well on which piece; everything else is under "All small objects". */
const KITCHEN = ['fruit-bowl', 'coffee-maker', 'kettle', 'toaster', 'cutting-boards', 'jars', 'teapot', 'plant-small'], DESK = ['laptop', 'monitor', 'desk-lamp', 'mug', 'notebook', 'photo-frame', 'book-stack', 'plant-small'];
const SHELF = ['book-row', 'book-stack', 'storage-basket', 'storage-box', 'plant-trailing', 'photo-frame', 'vase', 'globe'], TABLE = ['vase-twigs', 'fruit-bowl', 'candles', 'carafe', 'teapot', 'plates', 'tray', 'bowl'], BED = ['cushion', 'teddy', 'tray', 'book-stack'];
const TOP = ['table-lamp', 'vase-twigs', 'book-stack', 'plant-small', 'photo-frame', 'candles', 'record-player', 'bowl'];
function ideas(kind: string): string[] {
  const k = baseKind(kind);
  if (/^(kitchen|unit|island|utility|dishwasher)/.test(k)) return KITCHEN;
  if (k === 'desk' || k === 'secretary') return DESK;
  if (/shelf|ledge|trolley/.test(k)) return SHELF;
  if (/^dining-(table|round|wall)|^coffee|^tray/.test(k)) return TABLE;
  if (/^(bed|sofa|armchair|pouf|reading-bench)/.test(k)) return BED;
  if (k === 'tv-unit') return ['tv', 'soundbar', 'speaker', ...TOP.slice(2, 7)];
  return TOP;
}

const findOn = (id: string) => store.floor.furniture.find((x) => x.id === id);
/** Selects one of the things a piece is drawn with: from then on they are all objects. Nothing looks different, so it
 *  is not a step of its own for undo. */
export function selectShown(base: Furniture, i: number) {
  if (store.readOnly) return;
  const o = unpack(store.floor, base)[i];
  if (!o) return;
  store.ui.selection = { type: 'furniture', id: o.id };
  store.changed();
}

/** A new small thing on a piece, in a free place. */
export function addThing(baseId: string, kind: string) {
  const f = store.floor, base = findOn(baseId), def = DEF[kind];
  if (!base || !def) return;
  store.mutate(() => {
    unpack(f, base);
    const fu: Furniture = { id: uid('f'), kind, x: base.x, y: base.y, w: def.w, d: def.d, rot: base.rot };
    if (isHob(kind)) { f.furniture.push(fu); letIn(f, base, fu); store.ui.selection = { type: 'furniture', id: fu.id }; return; }
    const at = freeSpot(f, base, { w: def.w, d: def.d, h: tall(fu) });
    f.furniture.push(fu);
    if (at) Object.assign(fu, at); else settle(f, fu);
    store.ui.selection = { type: 'furniture', id: fu.id };
  });
}

type Thumb = (fu: Pick<Furniture, 'kind' | 'w' | 'd' | 'color' | 'mat' | 'style'>) => string;
/** The panel for a piece things can stand on; nothing for others. */
export function thingsPanel(f: Floor, fu: Furniture, thumb: Thumb): string {
  if (standsOn(fu.kind) || machineOver(f, fu) || !boardsOf(fu).length) return '';
  const there = thingsOn(f, fu), drawn = shownOn(fu, f.height) ?? [], label = (k: string) => DEF[k]?.label ?? k;
  const row = (o: Pick<Furniture, 'kind' | 'w' | 'd' | 'color' | 'mat' | 'style'>, at: string) => `<li><button class="thing" ${at} title="Select">${thumb(o)}<span>${label(o.kind)}</span></button><button class="icon-btn thing-del" ${at} title="Remove" aria-label="Remove ${label(o.kind)}">✕</button></li>`;
  const add = (k: string) => `<button class="thing-add" data-kind="${k}" title="Put on it: ${label(k)}">${thumb({ kind: k, w: DEF[k].w, d: DEF[k].d })}<span>${label(k)}</span></button>`;
  const list = [...there.map((o) => row(o, `data-id="${o.id}"`)), ...drawn.map((o, i) => row(o, `data-i="${i}"`))];
  const best = [...(wantsHob(fu) ? ['unit-hob'] : []), ...ideas(fu.kind)], rest = CATALOG.filter((d) => d.onTop && !shopItem(d.kind) && (isHob(d.kind) || !d.kind.startsWith('unit-')) && !d.kind.startsWith('c-') && !best.includes(d.kind)).map((d) => d.kind);
  return `<div class="panel things-panel">
    <h4>On it${list.length ? ` <span class="muted">${list.length}</span>` : ''}</h4>
    ${list.length ? `<ul class="things">${list.join('')}</ul>${list.length > 1 ? '<div class="btn-row"><button class="btn small ghost things-clear">Remove all</button></div>' : ''}` : '<p class="muted small">Nothing yet.</p>'}${fu.bare && !there.length && canBeBare(fu.kind) ? '<div class="btn-row"><button class="btn small ghost things-usual">Put the usual things on it</button></div>' : ''}
    <div class="field"><span>Add</span><div class="things-add">${best.map(add).join('')}</div></div>
    <details class="things-more"><summary>All small objects</summary><div class="things-add">${rest.map(add).join('')}</div></details>
    <p class="muted small">In 3D: click the furniture, then the object on it. Drag it along, or to another shelf. Delete removes it.</p>
  </div>`;
}

export function bindThings(root: HTMLElement, baseId: string) {
  const base = () => findOn(baseId);
  root.querySelectorAll<HTMLButtonElement>('.thing').forEach((b) => {
    b.onclick = () => {
      if (b.dataset.id !== undefined) store.setUI({ selection: { type: 'furniture', id: b.dataset.id } }, 'select');
      else { const p = base(); if (p) selectShown(p, Number(b.dataset.i)); }
    };
  });
  root.querySelectorAll<HTMLButtonElement>('.thing-del').forEach((b) => {
    b.onclick = () => store.mutate(() => {
      const p = base(), f = store.floor;
      if (!p) return;
      const id = b.dataset.id ?? unpack(f, p)[Number(b.dataset.i)]?.id;
      f.furniture = f.furniture.filter((x) => x.id !== id);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('.thing-add').forEach((b) => { b.onclick = () => addThing(baseId, b.dataset.kind!); });
  root.querySelector<HTMLButtonElement>('.things-usual')?.addEventListener('click', () => store.mutate(() => { delete base()?.bare; }));
  const clear = root.querySelector<HTMLButtonElement>('.things-clear');
  if (clear) clear.onclick = () => store.mutate(() => {
    const p = base(), f = store.floor;
    if (!p) return;
    const gone = new Set(thingsOn(f, p));
    f.furniture = f.furniture.filter((x) => !gone.has(x));
    if (shownOn(p, f.height)) p.bare = true;
  });
}
