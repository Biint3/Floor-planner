// The Location panel of the outside, walk and interior views: a picture for each place (public/places, taken in the app
// itself), and for an apartment block the floor the home is on.

import { blockOf, MAX_STOREYS, pickSide, PLACES, placeOf, type HomeLocation, type Place } from './locations';
import type { Project } from './model';
import { keepPlaces } from './buildings';
import { store } from './store';

export function locationPanel(): string {
  const p = store.whole, now = placeOf(p), { storey, storeys } = blockOf(p), n = p.floors.length;
  const options = (from: number, to: number, at: number, label: (i: number) => string) => Array.from({ length: to - from + 1 }, (_, i) => i + from).map((i) => `<option value="${i}" ${i === at ? 'selected' : ''}>${label(i)}</option>`).join('');
  return `<div class="panel location-panel">
    <h4>Location</h4>
    <div class="places">${PLACES.map((x) => `<button data-place="${x.id}" class="${x.id === now ? 'on' : ''}" aria-pressed="${x.id === now}" title="${x.hint}"><img src="${import.meta.env.BASE_URL}places/${x.id}.webp" width="480" height="300" alt="" decoding="async"><span>${x.label}</span></button>`).join('')}</div>
    ${now === 'block' ? `<div class="grid2">
      <label class="field"><span>Home is on</span><select class="storey">${options(0, MAX_STOREYS - n, storey, (i) => (i ? `Floor ${i}` : 'Ground floor'))}</select></label>
      <label class="field"><span>Floors in the block</span><select class="storeys">${options(storey + n, MAX_STOREYS, storeys, String)}</select></label>
    </div>` : ''}
    ${now === 'lawn' ? '' : '<div class="btn-row"><button class="btn small turn-place" title="Turn what is around the home a quarter turn">Turn the surroundings</button></div>'}
  </div>`;
}

export function bindLocationPanel(side: HTMLElement) {
  const put = (p: Project, v: Partial<HomeLocation>) => { p.location = { ...p.location, place: placeOf(p), ...v }; };
  const set = (v: Partial<HomeLocation>) => store.mutate((p) => put(p, v));
  side.querySelectorAll<HTMLButtonElement>('[data-place]').forEach((b) => { b.onclick = () => { const place = b.dataset.place as Place; if (place !== placeOf(store.whole)) store.mutate(() => { const p = store.whole; keepPlaces(p, () => put(p, { place, side: pickSide(p.floors[0], place) })); }); }; });
  // a block that is too low for the floor picked grows with it
  side.querySelector<HTMLSelectElement>('.storey')?.addEventListener('change', (e) => { const storey = +(e.target as HTMLSelectElement).value, { storeys } = blockOf(store.whole); set({ storey, storeys: Math.max(storeys, storey + store.whole.floors.length) }); });
  side.querySelector<HTMLSelectElement>('.storeys')?.addEventListener('change', (e) => set({ storeys: +(e.target as HTMLSelectElement).value }));
  side.querySelector<HTMLButtonElement>('.turn-place')?.addEventListener('click', () => set({ turn: ((store.whole.location?.turn ?? 0) + 1) % 4 }));
}
