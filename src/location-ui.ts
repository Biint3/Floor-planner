// The Location panel of the outside, walk and interior views: a picture for each place, and for an apartment block the
// floor the home is on.

import { blockOf, MAX_STOREYS, PLACES, placeOf, type HomeLocation, type Place } from './locations';
import { store } from './store';

const sky = '<rect width="64" height="40" fill="#bcd6ea"/>';
const tree = (x: number, y: number, h: number, c = '#3f6b45') => `<path d="M${x} ${y - h}l${h * 0.28} ${h}h${-h * 0.56}z" fill="${c}"/>`;
const round = (x: number, y: number, r: number) => `<path d="M${x} ${y}v${-r * 1.6}" stroke="#6b543f" stroke-width="1.4"/><circle cx="${x}" cy="${y - r * 1.9}" r="${r}" fill="#5c8a4a"/>`;
const home = (x: number, y: number, roof = '#5a5f66') => `<rect x="${x}" y="${y - 7}" width="13" height="7" fill="#fff"/><path d="M${x - 1.5} ${y - 7}l8-5 8 5z" fill="${roof}"/><rect x="${x + 5}" y="${y - 5}" width="4" height="3" fill="#6d8797"/>`;
const PICTURE: Record<Place, string> = {
  lawn: `${sky}<rect y="24" width="64" height="16" fill="#86ab5c"/>${home(25, 31)}`,
  lake: `${sky}<path d="M0 22L14 10l9 8 11-11 14 13 7-5 9 7v8H0z" fill="#8ea6b4"/><rect y="24" width="64" height="16" fill="#4f8ba0"/><path d="M22 40c2-9 16-12 42-11v11z" fill="#86ab5c"/>${home(36, 33)}${tree(56, 33, 13)}${tree(61, 34, 10)}`,
  pond: `<rect width="64" height="40" fill="#cfdcd8"/>${[2, 9, 16, 47, 54, 61].map((x, i) => tree(x, 21, 17 - (i % 3) * 2)).join('')}<rect y="20" width="64" height="20" fill="#86ab5c"/>${home(25, 24, '#a4583e')}<path d="M12 31c4-5 32-6 38-1 4 5-6 9-20 9s-22-3-18-8z" fill="#33484a"/><path d="M43 31h9v2.4h-9z" fill="#b79a78"/><path d="M64 23c-7 0-6 4-12 3" stroke="#33484a" stroke-width="1.6" fill="none"/>`,
  block: `${sky}<rect y="33" width="64" height="7" fill="#7b7f84"/><rect x="8" y="9" width="48" height="25" fill="#e8e2d6"/><path d="M6 9l4-5h44l4 5z" fill="#a4583e"/>${[12, 18, 24].map((y) => [13, 21, 29, 37, 45].map((x) => `<rect x="${x}" y="${y}" width="5" height="4" fill="${x === 29 && y === 18 ? '#2f6fed' : '#7d93a1'}"/>`).join('')).join('')}`,
  garden: `${sky}<rect y="24" width="64" height="16" fill="#86ab5c"/><rect y="35" width="64" height="5" fill="#7b7f84"/>${home(4, 29, '#a4583e')}${home(25, 32)}${home(47, 29, '#a4583e')}<rect y="31.5" width="22" height="3" rx="1.5" fill="#4c7a45"/><rect x="42" y="31.5" width="22" height="3" rx="1.5" fill="#4c7a45"/>`,
  coast: `${sky}<rect y="19" width="64" height="21" fill="#4f93a5"/><path d="M0 40V33c14-5 26-3 34-9 8-4 20-4 30-3v19z" fill="#dfd0ab"/><path d="M34 40c4-9 14-13 30-13v13z" fill="#a0b06d"/>${home(44, 30)}`,
  forest: `<rect width="64" height="40" fill="#cfdcd8"/><rect y="28" width="64" height="12" fill="#7a9a58"/>${[3, 10, 17, 45, 52, 60].map((x, i) => tree(x, 31, 24 - (i % 3) * 3)).join('')}${[24, 31, 38].map((x) => tree(x, 28, 18, '#6d8f78')).join('')}${home(25, 33)}`,
  mountains: `${sky}<path d="M0 26L16 7l9 9 13-13 15 15 5-4 6 6v8H0z" fill="#8b929b"/><path d="M16 7l5 5-4 2-3-1-4 1zM38 3l7 7-5 1-3-2-6 1z" fill="#fff"/><path d="M0 40V26c20-5 40 3 64-1v15z" fill="#86ab5c"/>${home(27, 33)}${tree(8, 32, 11)}${tree(55, 31, 12)}`,
};

export function locationPanel(): string {
  const p = store.project, now = placeOf(p), { storey, storeys } = blockOf(p), n = p.floors.length;
  const options = (from: number, to: number, at: number, label: (i: number) => string) => Array.from({ length: to - from + 1 }, (_, i) => i + from).map((i) => `<option value="${i}" ${i === at ? 'selected' : ''}>${label(i)}</option>`).join('');
  return `<div class="panel location-panel">
    <h4>Location</h4>
    <div class="places">${PLACES.map((x) => `<button data-place="${x.id}" class="${x.id === now ? 'on' : ''}" aria-pressed="${x.id === now}" title="${x.hint}"><svg viewBox="0 0 64 40" aria-hidden="true">${PICTURE[x.id]}</svg><span>${x.label}</span></button>`).join('')}</div>
    ${now === 'block' ? `<div class="grid2">
      <label class="field"><span>Home is on</span><select class="storey">${options(0, MAX_STOREYS - n, storey, (i) => (i ? `Floor ${i}` : 'Ground floor'))}</select></label>
      <label class="field"><span>Floors in the block</span><select class="storeys">${options(storey + n, MAX_STOREYS, storeys, String)}</select></label>
    </div>` : ''}
    ${now === 'lawn' ? '' : '<div class="btn-row"><button class="btn small turn-place" title="Turn what is around the home a quarter turn">Turn the surroundings</button></div>'}
  </div>`;
}

export function bindLocationPanel(side: HTMLElement) {
  const set = (v: Partial<HomeLocation>) => store.mutate((p) => { p.location = { ...p.location, place: placeOf(p), ...v }; });
  side.querySelectorAll<HTMLButtonElement>('.places button').forEach((b) => { b.onclick = () => { const place = b.dataset.place as Place; if (place !== placeOf(store.project)) set({ place }); }; });
  // a block that is too low for the floor picked grows with it
  side.querySelector<HTMLSelectElement>('.storey')?.addEventListener('change', (e) => { const storey = +(e.target as HTMLSelectElement).value, { storeys } = blockOf(store.project); set({ storey, storeys: Math.max(storeys, storey + store.project.floors.length) }); });
  side.querySelector<HTMLSelectElement>('.storeys')?.addEventListener('change', (e) => set({ storeys: +(e.target as HTMLSelectElement).value }));
  side.querySelector<HTMLButtonElement>('.turn-place')?.addEventListener('click', () => set({ turn: ((store.project.location?.turn ?? 0) + 1) % 4 }));
}
