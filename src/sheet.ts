// The panel on a phone: a sheet under the canvas. Closed it still shows its tabs (or, in 3D, one line that says what is
// in it); a tap or a swipe on its top opens it halfway or almost all the way.

export const PHONE = matchMedia('(max-width: 760px)');

/** Closed, half open, open. */
export type SheetSize = 0 | 1 | 2;
let size: SheetSize = 0;
let after: () => void = () => {};
export const sheetSize = () => size;

const $ = (sel: string) => document.querySelector<HTMLElement>(sel)!;
const parts = () => [$('.sheet-grab'), $('.side')];

export function setSheet(to: SheetSize, from = $('.sheet-grab').getBoundingClientRect().top) {
  size = to;
  document.body.classList.toggle('sheet-open', to > 0);
  document.body.classList.toggle('sheet-full', to > 1);
  $('.sheet-grab').setAttribute('aria-expanded', String(to > 0));
  if (!PHONE.matches) return;
  // the canvas has its new size at once; the sheet slides to its place
  const by = from - $('.sheet-grab').getBoundingClientRect().top;
  if (Math.abs(by) > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    for (const el of parts()) el.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' });
  after();
}

/** `changed` runs after every change of size. */
export function initSheet(changed: () => void) {
  after = changed;
  const main = $('.main'), [grab, side] = parts();
  let held: { id: number; y: number; h: number; to: number; at: number; speed: number; moved: boolean } | null = null, swiped = false;
  const heights = () => {
    const now = side.offsetHeight, was = size, cl = document.body.classList;
    const all = ([0, 1, 2] as const).map((k) => { cl.toggle('sheet-open', k > 0); cl.toggle('sheet-full', k > 1); return side.offsetHeight; });
    cl.toggle('sheet-open', was > 0); cl.toggle('sheet-full', was > 1);
    return { now, all };
  };
  let all: number[] = [];
  const clear = () => { main.style.gridTemplateRows = side.style.height = ''; for (const el of [grab, side]) el.style.transform = ''; };
  const down = (e: PointerEvent) => {
    if (!PHONE.matches || !e.isPrimary || e.button > 0) return;
    if (e.currentTarget === side && !(e.target as HTMLElement).closest('.side-tabs')) return;
    swiped = false;
    const h = heights();
    all = h.all;
    held = { id: e.pointerId, y: e.clientY, h: h.now, to: h.now, at: e.timeStamp, speed: 0, moved: false };
  };
  const move = (e: PointerEvent) => {
    if (!held || e.pointerId !== held.id) return;
    const by = held.y - e.clientY;
    if (!held.moved) {
      if (Math.abs(by) < 8) return;
      held.moved = swiped = true;
      // the canvas keeps its size until the sheet is let go
      main.style.gridTemplateRows = `${$('.canvas-wrap').offsetHeight}px auto auto`;
    }
    const to = Math.max(all[0], Math.min(all[2], held.h + by)), dt = Math.max(1, e.timeStamp - held.at);
    held.speed = 0.6 * ((to - held.to) / dt) + 0.4 * held.speed;
    held.to = to; held.at = e.timeStamp;
    side.style.height = `${Math.max(to, held.h)}px`;
    for (const el of [grab, side]) el.style.transform = `translateY(${held.h - to}px)`;
  };
  const up = (e: PointerEvent) => {
    if (!held || e.pointerId !== held.id) return;
    const h = held;
    held = null;
    if (!h.moved) return;
    // where it was going, not only where it is
    const goal = h.to + (e.timeStamp - h.at < 80 ? h.speed * 180 : 0), from = grab.getBoundingClientRect().top;
    clear();
    setSheet(([0, 1, 2] as const).reduce((a, b) => (Math.abs(all[b] - goal) < Math.abs(all[a] - goal) ? b : a)), from);
  };
  for (const el of [grab, side]) el.addEventListener('pointerdown', down);
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  // a swipe that ends on a tab is not a tap on it
  for (const el of [grab, side]) el.addEventListener('click', (e) => { if (swiped) { swiped = false; e.stopPropagation(); e.preventDefault(); } }, { capture: true });
  grab.addEventListener('click', () => setSheet(size ? 0 : 1));
}
