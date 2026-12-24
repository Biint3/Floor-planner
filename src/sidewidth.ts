// The width of the side panel: drag its left edge, or focus the edge and use the arrow keys.
// Double-click goes back to the standard width. Kept per browser.

const KEY = 'fp.sideWidth';
const MIN = 280, MAX = 760, STEP = 20;
/** Leaves the plan at least this much of the window. */
const maxNow = () => Math.max(MIN, Math.min(MAX, window.innerWidth - 420));

export function initSideWidth(main: HTMLElement, side: HTMLElement) {
  const grip = document.createElement('div');
  grip.className = 'side-grip';
  grip.tabIndex = 0;
  grip.title = 'Drag to change the width of the panel · double-click to reset';
  grip.setAttribute('role', 'separator');
  grip.setAttribute('aria-orientation', 'vertical');
  grip.setAttribute('aria-label', 'Width of the panel');
  main.append(grip);

  /** The width the user picked; null = the standard one. */
  let picked: number | null = Number(localStorage.getItem(KEY)) || null;
  const apply = () => {
    if (picked === null) main.style.removeProperty('--side-w');
    else main.style.setProperty('--side-w', `${Math.round(Math.max(MIN, Math.min(maxNow(), picked)))}px`);
    grip.setAttribute('aria-valuemin', String(MIN));
    grip.setAttribute('aria-valuemax', String(maxNow()));
    grip.setAttribute('aria-valuenow', String(Math.round(side.offsetWidth)));
  };
  const save = () => {
    try { if (picked === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, String(Math.round(picked))); } catch { /* storage full: it lasts until reload */ }
  };
  const set = (w: number) => { picked = Math.max(MIN, Math.min(maxNow(), w)); apply(); };

  grip.onpointerdown = (e) => {
    if (e.button) return;
    e.preventDefault();
    grip.focus({ preventScroll: true });
    grip.setPointerCapture(e.pointerId);
    const x0 = e.clientX, w0 = side.offsetWidth;
    let x = x0, frame = 0;
    document.body.classList.add('sizing-side');
    grip.onpointermove = (m) => {
      x = m.clientX;
      frame ||= requestAnimationFrame(() => { frame = 0; set(w0 + x0 - x); });
    };
    grip.onlostpointercapture = () => {
      cancelAnimationFrame(frame);
      grip.onpointermove = grip.onlostpointercapture = null;
      document.body.classList.remove('sizing-side');
      if (x !== x0) { set(w0 + x0 - x); save(); }
    };
  };
  grip.ondblclick = () => { picked = null; apply(); save(); };
  grip.onkeydown = (e) => {
    const by = e.key === 'ArrowLeft' ? STEP : e.key === 'ArrowRight' ? -STEP : 0;
    if (!by) return;
    // the arrow keys also nudge the selected item
    e.preventDefault(); e.stopPropagation();
    set(side.offsetWidth + by); save();
  };
  window.addEventListener('resize', apply);
  apply();
}
