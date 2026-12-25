// Picking paint: the colours in the bar of the Paint tool and in the panels of a wall and a room, and the tool's
// clicks, which are the same in the plan and in 3D.

import { esc, toast } from './plan';
import type { Room, Wall } from './model';
import { ceilingOf, CEILINGS, facesOf, finishOf, FINISHES, ownPaints, paintFace, paintName, paintOf, paintRoom, PAINTS, plainColor, roomFaces, UNPAINTED, wholeFace, type Face } from './paint';
import { PBR } from './pbr';
import { isOutdoor } from './railings';
import { store } from './store';
import { toolOptions } from './tooloptions';

/** The colours to pick from, with `now` marked (undefined: none, or several). */
export function paintPicker(now: string | null | undefined, finishes = FINISHES): string {
  const own = ownPaints(store.project.floors);
  if (now && !finishOf(now) && !own.includes(now) && !PAINTS.some((p) => p.color === now)) own.push(now);
  const sw = (c: string | null, label: string) => `<button class="paint-sw${c === now ? ' on' : ''}${c ? '' : ' bare'}" data-paint="${c ?? ''}" style="--p:${c ?? UNPAINTED}" title="${label}" aria-label="${label}" aria-pressed="${c === now}"></button>`;
  return `<div class="paints">${sw(null, paintName(null))}${PAINTS.map((p) => sw(p.color, p.label)).join('')}${own.map((c) => sw(c, `Own colour ${c}`)).join('')}<label class="paint-own" title="Pick any colour"><input type="color" value="${now ? plainColor(now) : '#aab59c'}" aria-label="Pick any colour"><span aria-hidden="true">+</span></label></div>
    <div class="paints finishes">${finishes.map((x) => `<button class="paint-sw${x.id === now ? ' on' : ''}" data-paint="${x.id}" style="--p:${x.color} url(${import.meta.env.BASE_URL}tex/${x.tex}_c.webp) 0 0 / ${Math.round((PBR[x.tex].size / x.sample) * 34)}px" title="${x.label} · ${x.da}" aria-label="${x.label}" aria-pressed="${x.id === now}"></button>`).join('')}</div>`;
}

export function bindPaints(root: HTMLElement, pick: (color: string | null) => void) {
  root.querySelectorAll<HTMLButtonElement>('.paint-sw').forEach((b) => { b.onclick = () => pick(b.dataset.paint || null); });
  const own = root.querySelector<HTMLInputElement>('.paint-own input');
  if (own) own.onchange = () => pick(own.value.toLowerCase());
}

// ------------------------------------------------------------------ the tool

/** What a click on this face, or in this room, paints. */
export function paintTargets(face: Face | null, room: Room | null): Face[] {
  const f = store.floor;
  if (!toolOptions.paintRoom) return face && !face.outside ? wholeFace(f, face).filter((x) => !x.outside) : [];
  const r = face && !face.outside ? face.room : room;
  return r && !isOutdoor(r) ? roomFaces(f, r) : face && !face.outside ? wholeFace(f, face) : [];
}

export function paintClick(face: Face | null, room: Room | null) {
  const f = store.floor, color = toolOptions.paint, at = paintTargets(face, room);
  if (!at.length) {
    toast(face?.outside ? 'That is the outside of the house. Its material is the facade, in the Exterior view.' : toolOptions.paintRoom ? 'Click inside a room, or on one of its walls.' : 'Click on a wall.');
    return;
  }
  if (at.every((x) => paintOf(x) === color)) return;
  const all = toolOptions.paintRoom ? at[0].room : null;
  store.mutate(() => { if (all) paintRoom(f, all, color); else paintFace(f, at[0], color); });
}

export const startPainting = (all: boolean) => { toolOptions.paintRoom = all; store.setUI({ tool: 'paint', selection: null }, 'tool'); };

// ------------------------------------------------------------------ the panels

let shown = { wall: '', face: 0 };

export function wallPaintBox(w: Wall): string {
  const faces = facesOf(store.floor, w).filter((x) => !x.outside);
  if (!faces.length) return '';
  if (shown.wall !== w.id || shown.face >= faces.length) shown = { wall: w.id, face: 0 };
  const names = faces.map((x) => x.room?.name ?? (faces.length > 1 ? 'No room' : ''));
  // the same room on both sides
  const label = (i: number) => (names.indexOf(names[i]) === names.lastIndexOf(names[i]) ? names[i] : `${names[i]} ${names.slice(0, i + 1).filter((n) => n === names[i]).length}`);
  const face = faces[shown.face], now = paintOf(face);
  return `<div class="field paint-box"><span>Paint · <b>${paintName(now)}</b></span>
    ${faces.length > 1 ? `<div class="seg paint-side" role="group" aria-label="Side of the wall">${faces.map((x, i) => `<button data-face="${i}" class="${i === shown.face ? 'on' : ''}" aria-pressed="${i === shown.face}"><i style="background:${plainColor(paintOf(x))}"></i>${esc(label(i))}</button>`).join('')}</div>` : ''}
    ${paintPicker(now)}
    ${face.room && !isOutdoor(face.room) ? `<div class="btn-row"><button class="btn small paint-all">Paint all of ${esc(face.room.name)} like this</button></div>` : ''}</div>`;
}

export function bindWallPaint(side: HTMLElement, w: Wall, redraw: () => void) {
  const box = side.querySelector<HTMLElement>('.paint-box');
  if (!box) return;
  const f = store.floor, face = facesOf(f, w).filter((x) => !x.outside)[shown.face];
  box.querySelectorAll<HTMLButtonElement>('[data-face]').forEach((b) => { b.onclick = () => { shown.face = +b.dataset.face!; redraw(); }; });
  bindPaints(box, (c) => store.mutate(() => paintFace(f, face, c)));
  box.querySelector<HTMLButtonElement>('.paint-all')?.addEventListener('click', () => { const c = paintOf(face); store.mutate(() => paintRoom(f, face.room!, c)); });
}

export function roomPaintBox(r: Room): string {
  if (isOutdoor(r)) return '';
  const colors = new Set(roomFaces(store.floor, r).map(paintOf)), now = colors.size > 1 ? undefined : colors.size ? [...colors][0] : r.paint ?? null;
  return `<div class="field paint-box"><span>Walls · <b>${now === undefined ? 'Several colours' : paintName(now)}</b></span>${paintPicker(now)}
    <div class="btn-row"><button class="btn small paint-one">Paint one wall…</button></div></div>
    <div class="field paint-box ceiling-box"><span>Ceiling · <b>${paintName(ceilingOf(r))}</b></span>${paintPicker(ceilingOf(r), CEILINGS)}</div>`;
}

export function bindRoomPaint(side: HTMLElement, r: Room) {
  const box = side.querySelector<HTMLElement>('.paint-box');
  if (!box) return;
  const f = store.floor;
  bindPaints(box, (c) => store.mutate(() => paintRoom(f, r, c)));
  box.querySelector<HTMLButtonElement>('.paint-one')!.onclick = () => { if (r.paint) toolOptions.paint = r.paint; startPainting(false); };
  bindPaints(side.querySelector<HTMLElement>('.ceiling-box')!, (c) => store.mutate(() => { if (c) r.ceiling = c; else delete r.ceiling; }));
}
