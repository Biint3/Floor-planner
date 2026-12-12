// The "Interior designer" panel: pick a style, how full the rooms get and which rooms, and the plan
// (and 3D) re-furnish live underneath. Keep commits it as one undo step, Cancel puts everything back.

import { furnishable, furnishRoom, keepOnRefurnish } from './autofurnish';
import { pointInPoly, type Floor, type Furniture, type Room } from './model';
import { esc, toast } from './plan';
import { store } from './store';
import { DENSITY, dress, STYLES, styleById, type Density } from './styles';

type Scope = 'room' | 'floor' | 'house';
type Mode = 'replace' | 'empty' | 'restyle';

const MODES: { id: Mode; name: string; hint: string }[] = [
  { id: 'replace', name: 'Re-furnish', hint: 'Replace the furniture in these rooms with a new layout' },
  { id: 'empty', name: 'Fill empty', hint: 'Keep rooms you have furnished, fill the empty ones' },
  { id: 'restyle', name: 'Recolour', hint: 'Keep every piece where it is, change colours and wood to the style' },
];

let open: HTMLElement | null = null;

const inRoom = (fu: Furniture, r: Room) => pointInPoly(fu, r.poly);

export function openDesigner(start: { roomId?: string } = {}) {
  open?.querySelector<HTMLButtonElement>('.d-cancel')?.click();
  const p = store.project;
  const sel = store.ui.selection;
  const floor = () => p.floors[store.ui.floorIndex];
  const room = start.roomId ? floor().rooms.find((r) => r.id === start.roomId) : sel?.type === 'room' ? floor().rooms.find((r) => r.id === sel.id) : undefined;
  if (sel && sel.type !== 'room') store.ui.selection = null;

  let styleId = p.style ?? 'nordic';
  let density: Density = styleById(styleId).density;
  let densityTouched = false;
  let scope: Scope = room ? 'room' : 'floor';
  let mode: Mode = 'replace';
  const hasFurniture = p.floors.some((f) => f.furniture.some((fu) => !keepOnRefurnish(fu)));
  if (hasFurniture && !room && p.style) mode = 'restyle';

  // everything is restored from here on each change, and on Cancel
  const original = JSON.stringify(p.floors.map((f) => f.furniture));
  store.checkpoint();
  const restore = () => { const saved = JSON.parse(original) as Furniture[][]; p.floors.forEach((f, i) => { f.furniture = saved[i]; }); };

  const el = document.createElement('div');
  el.className = 'designer';
  open = el;
  document.querySelector('.main')!.append(el);

  const targets = (): [Floor, Room[]][] => {
    if (scope === 'room' && room) return [[floor(), [room]]];
    const fs = scope === 'house' ? p.floors : [floor()];
    return fs.map((f) => [f, f.rooms]);
  };

  const apply = () => {
    restore();
    const s = styleById(styleId);
    let added = 0, rooms = 0, recoloured = 0;
    const untyped: string[] = [];
    for (const [f, rs] of targets()) {
      for (const r of rs) {
        if (mode === 'restyle') {
          for (const fu of f.furniture) if (inRoom(fu, r) && !keepOnRefurnish(fu)) { dress(fu, s); recoloured++; }
          continue;
        }
        if (!furnishable(r)) { untyped.push(r.name); continue; }
        const mine = f.furniture.filter((fu) => inRoom(fu, r) && !keepOnRefurnish(fu));
        if (mode === 'empty' && mine.length) continue;
        f.furniture = f.furniture.filter((fu) => !mine.includes(fu));
        const items = furnishRoom(r, f, { style: s, density });
        f.furniture.push(...items);
        added += items.length; rooms++;
      }
    }
    store.changed('drag');
    const sum = el.querySelector('.d-sum')!;
    sum.innerHTML = mode === 'restyle'
      ? `Recoloured <b>${recoloured}</b> pieces in the ${esc(s.name)} palette.`
      : `<b>${added}</b> pieces in <b>${rooms}</b> room${rooms === 1 ? '' : 's'}.` + (untyped.length ? ` <span class="warn">${untyped.length} room${untyped.length === 1 ? ' has' : 's have'} no type (${esc(untyped.slice(0, 3).join(', '))}${untyped.length > 3 ? '…' : ''}) – set it in the room list to furnish ${untyped.length === 1 ? 'it' : 'them'}.</span>` : '');
  };

  const close = () => { el.remove(); if (open === el) open = null; document.removeEventListener('keydown', onKey, true); };
  const keep = () => {
    p.style = styleId;
    close();
    store.changed('project');
    toast(`${styleById(styleId).name} look applied · Ctrl+Z to undo`);
  };
  const cancel = () => {
    restore();
    store.undoDiscard();
    close();
    store.changed('project');
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); cancel(); }
    else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) { e.stopPropagation(); keep(); }
  };
  document.addEventListener('keydown', onKey, true);

  const seg = <T extends string>(cls: string, items: { id: T; name: string; hint: string; disabled?: boolean }[], cur: T) =>
    `<div class="seg ${cls}">${items.map((i) => `<button data-id="${i.id}" class="${i.id === cur ? 'on' : ''}" title="${esc(i.hint)}" ${i.disabled ? 'disabled' : ''}>${esc(i.name)}</button>`).join('')}</div>`;

  const render = () => {
    const s = styleById(styleId);
    const scopes: { id: Scope; name: string; hint: string; disabled?: boolean }[] = [
      ...(room ? [{ id: 'room' as Scope, name: esc(room.name), hint: 'Only the selected room' }] : []),
      { id: 'floor', name: p.floors.length > 1 ? esc(floor().name) : 'Whole home', hint: 'Every room on this floor' },
      ...(p.floors.length > 1 ? [{ id: 'house' as Scope, name: 'All floors', hint: 'Every room in the house' }] : []),
    ];
    el.innerHTML = `
      <header>
        <div><h3>✦ Interior designer</h3><p class="muted small">Choose a style and the plan is furnished live – try a few, then keep the one you like.</p></div>
        <button class="icon-btn d-x" title="Cancel (Esc)">✕</button>
      </header>
      <div class="style-cards">${STYLES.map((st) => `
        <button class="style-card ${st.id === styleId ? 'on' : ''}" data-id="${st.id}" title="${esc(st.blurb)}">
          <span class="strip">${st.swatches.map((c) => `<i style="background:${c}"></i>`).join('')}</span>
          <b>${esc(st.name)}</b><span class="da">${esc(st.da)}</span>
        </button>`).join('')}</div>
      <p class="style-blurb"><b>${esc(s.name)}.</b> ${esc(s.blurb)}</p>
      <div class="d-grid">
        <span class="lbl">How full</span>${seg('d-dens', DENSITY, density)}
        <span class="lbl">Rooms</span>${seg('d-scope', scopes, scope)}
        <span class="lbl">Furniture</span>${seg('d-mode', MODES, mode)}
      </div>
      <p class="d-sum small"></p>
      <div class="btn-row"><button class="btn primary d-keep">Keep this look</button><button class="btn ghost d-cancel">Cancel</button>
</div>
      <details class="d-rules"><summary class="muted small">How the designer lays out rooms</summary><ul class="small muted">
        <li>Sofa on a solid wall, coffee table 45 cm in front, rug under its front legs, TV 2–4 m away on the facing wall</li>
        <li>90 cm walkways, door swings kept clear, 60 cm beside beds, 75–90 cm behind dining chairs, 1.1 m in front of the kitchen</li>
        <li>Headboard on a solid wall with nightstands and a rug under the lower two thirds</li>
        <li>Desks get daylight from the side; tall pieces stay clear of windows; plants go in the brightest corners</li>
        <li>Pendants over dining tables and islands, floor lamps by the sofa and reading chairs</li></ul></details>`;
    el.querySelectorAll<HTMLButtonElement>('.style-card').forEach((b) => (b.onclick = () => {
      styleId = b.dataset.id!;
      if (!densityTouched) density = styleById(styleId).density;
      render(); apply();
    }));
    el.querySelectorAll<HTMLButtonElement>('.d-dens button').forEach((b) => (b.onclick = () => { density = b.dataset.id as Density; densityTouched = true; render(); apply(); }));
    el.querySelectorAll<HTMLButtonElement>('.d-scope button').forEach((b) => (b.onclick = () => { scope = b.dataset.id as Scope; render(); apply(); }));
    el.querySelectorAll<HTMLButtonElement>('.d-mode button').forEach((b) => (b.onclick = () => { mode = b.dataset.id as Mode; render(); apply(); }));
    el.querySelector<HTMLButtonElement>('.d-keep')!.onclick = keep;
    el.querySelector<HTMLButtonElement>('.d-cancel')!.onclick = cancel;
    el.querySelector<HTMLButtonElement>('.d-x')!.onclick = cancel;
  };
  render();
  apply();
}
