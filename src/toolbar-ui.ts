// The tools on the left, each with its name, and the bar at the bottom of the plan for the tool in use:
// what to do next, and what the tool makes (tooloptions.ts).

import { icon } from './icons';
import { designsFor, TYPES, typeOf } from './joinery';
import type { Opening, OpeningKind, Wall } from './model';
import { frontPic, planPic } from './openingpics';
import { paintName, plainColor } from './paint';
import { bindPaints, paintPicker } from './paint-ui';
import type { PlanView } from './plan';
import { itemsOf } from './selection';
import { lineTool } from './scaleline';
import { store, type Tool } from './store';
import { setWallThickness, toolOptions as opt, WALL_THICKNESS, wallThickness, type WallKind } from './tooloptions';

interface Button { id: string; label: string; how: string; key: string; group: string }
const BUTTONS: Button[] = [
  { id: 'select', label: 'Select', how: 'Click to select, drag to move. Shift + click selects more', key: 'V', group: '' },
  { id: 'area', label: 'Select area', how: 'Drag a box around things, or click them one by one. Or hold Shift with Select', key: 'B', group: '' },
  { id: 'pan', label: 'Pan', how: 'Drag to move the view, or hold Space with any tool', key: 'H', group: '' },
  { id: 'wall', label: 'Wall', how: 'Draw inner and outer walls or a railing', key: 'W', group: 'Draw' },
  { id: 'room', label: 'Room', how: 'Click inside walls, or draw the corners', key: 'R', group: 'Draw' },
  { id: 'door', label: 'Door', how: 'Pick a type, then click a wall', key: 'D', group: 'Add' },
  { id: 'window', label: 'Window', how: 'Pick a style, then click a wall', key: 'N', group: 'Add' },
  { id: 'stairs', label: 'Stairs', how: 'Stairs and columns', key: 'S', group: 'Add' },
  { id: 'furniture', label: 'Furniture', how: 'Pick an item, then click where it goes', key: 'U', group: 'Add' },
  { id: 'paint', label: 'Paint', how: 'Pick a colour, then click a wall or a room', key: 'P', group: 'Add' },
  { id: 'measure', label: 'Measure', how: 'The distance between two points', key: 'M', group: 'Check' },
  { id: 'calibrate', label: 'Set scale', how: 'Give a line its real length', key: 'K', group: 'Check' },
];

const SLIM = 'fp.toolsSlim';

export const toolbarHtml = () => BUTTONS.map((b, i) =>
  `${b.group && b.group !== BUTTONS[i - 1]?.group ? `<span class="tool-group">${b.group}</span>` : ''}<button data-tool="${b.id}" aria-label="${b.label}" aria-keyshortcuts="${b.key}">${icon(b.id)}<span>${b.label}</span></button>`).join('')
  + `<button class="tools-slim">${icon('chevron')}<span>Hide names</span></button>`;

/** What is being drawn from point to point. */
interface Draft { readonly steps: number; /** The last length that was measured (m). */ readonly measured: number | null; dropPoint(): void; cancelDraft(): void }
interface Host {
  plan: PlanView;
  /** The line of Set scale in the views other than the plan. */
  line: () => Draft | undefined;
  /** The open shelf of the furniture panel, and opening one. */
  shelf: () => string;
  openShelf: (id: string) => void;
}
let host: Host;
/** What is being drawn in the view that is open. */
export const draft = (): Draft | undefined => (store.ui.view === 'plan' ? host.plan : host.line());

function use(id: string) {
  if (id === 'stairs') host.openShelf('structure');
  else if (id === 'furniture') { if (host.shelf() === 'structure') host.openShelf('all'); else store.setUI({ tool: 'furniture' }, 'tool'); }
  // with walls to click in, that is the quick way to make a room
  else if (id === 'room' && store.floor.walls.length > 2) store.setUI({ tool: 'roomfill' }, 'tool');
  else store.setUI({ tool: id as Tool }, 'tool');
}

/** The tool of a key; true when there is one. */
export function toolKey(key: string): boolean {
  const k = key.toUpperCase();
  if (k === 'R' || k === 'F') { store.setUI({ tool: k === 'R' ? 'room' : 'roomfill' }, 'tool'); return true; }
  const b = BUTTONS.find((x) => x.key === k);
  if (b) use(b.id);
  return !!b;
}

const inUse = () => {
  const t = store.ui.tool;
  return t === 'roomfill' ? 'room' : t === 'furniture' && host.shelf() === 'structure' ? 'stairs' : t;
};

export function initToolbar(h: Host) {
  host = h;
  const rail = document.querySelector<HTMLElement>('.toolbar')!, tip = document.querySelector<HTMLElement>('.tool-tip')!;
  const slim = rail.querySelector<HTMLButtonElement>('.tools-slim')!;
  const setSlim = (on: boolean) => {
    document.body.classList.toggle('slim-tools', on);
    slim.setAttribute('aria-label', on ? 'Show names' : 'Hide names');
    slim.setAttribute('aria-expanded', String(!on));
  };
  setSlim(localStorage.getItem(SLIM) === '1');
  let wait = 0;
  const hide = () => { clearTimeout(wait); tip.hidden = true; };
  slim.onclick = () => {
    const on = !document.body.classList.contains('slim-tools');
    setSlim(on); hide();
    try { if (on) localStorage.setItem(SLIM, '1'); else localStorage.removeItem(SLIM); } catch { /* storage full: it lasts until reload */ }
  };
  // how a tool works and its key, for who stays on it a moment
  const show = (b: HTMLElement) => {
    const t = BUTTONS.find((x) => x.id === b.dataset.tool), r = b.getBoundingClientRect();
    tip.innerHTML = t ? `<b>${t.label}</b><span>${t.how}</span><kbd>${t.key}</kbd>` : `<b>${b.getAttribute('aria-label')}</b>`;
    tip.style.left = `${r.right + 8}px`;
    tip.style.top = `${r.top + r.height / 2}px`;
    tip.hidden = false;
  };
  rail.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    if (b.dataset.tool) b.onclick = () => { hide(); use(b.dataset.tool!); };
    b.onpointerenter = (e) => {
      if (e.pointerType === 'touch' || (b === slim && !document.body.classList.contains('slim-tools'))) return;
      clearTimeout(wait);
      wait = window.setTimeout(() => show(b), document.body.classList.contains('slim-tools') ? 80 : 450);
    };
    b.onpointerleave = hide;
    b.onfocus = () => { if (b.matches(':focus-visible')) show(b); };
    b.onblur = hide;
  });
  h.plan.onStep = renderToolBar;
}

const tile = (data: string, on: boolean, pic: string, label: string, title = '') =>
  `<button class="op-tile${on ? ' on' : ''}" ${data} aria-pressed="${on}"${title ? ` title="${title}"` : ''}>${pic}<span>${label}</span></button>`;
const seg = (attr: string, items: [string, string][], now: string) =>
  `<div class="seg">${items.map(([v, l]) => `<button data-${attr}="${v}" class="${v === now ? 'on' : ''}" aria-pressed="${v === now}">${l}</button>`).join('')}</div>`;
const widths = (attr: string, vals: number[], now: number) =>
  `<div class="op-chips">${vals.map((v) => `<button data-${attr}="${v}" class="${Math.abs(v - now) < 0.005 ? 'on' : ''}" aria-pressed="${Math.abs(v - now) < 0.005}">${Math.round(v * 100)}</button>`).join('')}<small>cm</small></div>`;

const IN_WALL: Wall = { id: '', a: { x: 0, y: 0 }, b: { x: 1, y: 0 }, thickness: 0.14, exterior: false };
const doorPic = (kind: OpeningKind) => planPic(IN_WALL, { id: '', wallId: '', t: 0.5, kind, width: typeOf(kind).width, side: -1, hinge: 'a' });
const windowPic = (style: string) => frontPic({ id: '', wallId: '', t: 0.5, kind: 'window', width: 1.2, height: 1.2, sill: 0.9, style } as Opening, true, 2.6);

/** The name of the tool, what to do next, and its choices. */
function content(): { title: string; step: string; options?: string; canFinish?: boolean } | null {
  const n = draft()?.steps ?? 0, walls = store.floor.walls.length;
  switch (store.ui.tool) {
    case 'wall': {
      const kind = opt.wall;
      return {
        title: 'Wall', canFinish: n > 1,
        step: n === 0 ? 'Click where the wall starts.' : n === 1 ? 'Click where it ends. Hold Shift for any angle.' : n > 2 ? 'Click on for more walls, the first point to close a room, or double-click to finish.' : 'Click on for more walls, or double-click to finish.',
        options: seg('wall', [['inner', 'Inner wall'], ['outer', 'Outer wall'], ['rail', 'Railing']], kind)
          + (kind === 'rail' ? '' : widths('thick', [...new Set([...WALL_THICKNESS[kind], wallThickness()])].sort((a, b) => a - b), wallThickness())),
      };
    }
    case 'room':
    case 'roomfill': {
      const fill = store.ui.tool === 'roomfill';
      return {
        title: 'Room', canFinish: n > 2,
        step: fill ? (walls ? 'Click inside an area closed by walls.' : 'There are no walls yet. Draw the corners instead.')
          : n === 0 ? 'Click the first corner of the room.' : n < 3 ? 'Click the next corner.' : 'Click the next corner, or the first one again to close the room.',
        options: seg('mode', [['roomfill', 'Inside walls'], ['room', 'Draw corners']], store.ui.tool),
      };
    }
    case 'door': {
      const t = typeOf(opt.door);
      return {
        title: 'Door', step: walls ? 'Click a wall to place it. Click again for more.' : 'Doors go on walls. Draw a wall first.',
        options: `<div class="op-tiles">${TYPES.filter((x) => x.kind !== 'window').map((x) => tile(`data-door="${x.kind}"`, x.kind === opt.door, doorPic(x.kind), x.label, x.hint)).join('')}</div>${widths('door-w', t.widths, opt.doorWidth ?? t.width)}`,
      };
    }
    case 'window': {
      const all = designsFor('window'), now = opt.design ?? all[0].id;
      return {
        title: 'Window', step: walls ? 'Click a wall to place it. Click again for more.' : 'Windows go on walls. Draw a wall first.',
        options: `<div class="op-tiles">${all.map((d) => tile(`data-design="${d.id}"`, d.id === now, windowPic(d.id), d.label)).join('')}</div>${widths('win-w', typeOf('window').widths, opt.windowWidth)}`,
      };
    }
    case 'area': {
      const k = itemsOf(store.ui.selection).length;
      return { title: 'Select area', step: k ? `<b class="measured">${k} selected.</b> Drag one of them to move them all, or click to add or leave out.` : 'Drag a box around everything you want, or click things one by one.' };
    }
    case 'paint':
      return {
        title: 'Paint',
        step: !walls ? 'There are no walls yet. Draw a wall first.' : opt.paintRoom ? 'Click in a room to paint all its walls.' : store.ui.view === 'plan' ? 'Click a wall, on the side you want to paint.' : 'Click the wall you want to paint.',
        options: `${seg('paint-what', [['wall', 'One wall'], ['room', 'Whole room']], opt.paintRoom ? 'room' : 'wall')}<span class="paint-now"><i style="background:${plainColor(opt.paint)}"></i>${paintName(opt.paint)}</span>${paintPicker(opt.paint)}`,
      };
    case 'measure': {
      const last = draft()?.measured ?? null, up = store.ui.view === 'plan' ? '' : ' Lines go level, or straight up and down.';
      return { title: 'Measure', step: n ? 'Click the second point.' : last === null ? `Click the first point.${up}` : `<b class="measured">${last.toFixed(2)} m</b> Click a point to measure again.` };
    }
    case 'calibrate':
      return { title: 'Set scale', step: n ? 'Click the other end of the line.' : store.ui.view === 'plan' ? 'Click one end of a line whose real length you know.' : 'Click one end of a wall, room or height whose real length you know.' };
    default: return null;
  }
}

let shown = '';
/** The tool the plan has made room for. */
let roomFor: Tool | null = null;
/** Show which tool is in use, and its bar. */
export function renderToolBar() {
  const now = inUse();
  document.querySelectorAll<HTMLButtonElement>('.toolbar [data-tool]').forEach((b) => {
    b.classList.toggle('on', b.dataset.tool === now);
    b.setAttribute('aria-pressed', String(b.dataset.tool === now));
  });
  const el = document.querySelector<HTMLElement>('.tool-bar')!;
  // walls can be painted in 3D too, and lengths can be measured and set in every view
  const inPlan = store.ui.view === 'plan', in3d = lineTool() || (store.ui.tool === 'paint' && (store.ui.view === '3d' || store.ui.view === 'interior'));
  const c = (inPlan || in3d) && !store.readOnly ? content() : null;
  el.hidden = !c;
  document.body.classList.toggle('has-tool-bar', !!c);
  document.body.classList.toggle('scaling', !!c && lineTool());
  document.body.classList.toggle('painting', !!c && store.ui.tool === 'paint');
  if (!c) {
    shown = '';
    if (roomFor) { roomFor = null; host.plan.cover(0); }
    return;
  }
  const drawing = (draft()?.steps ?? 0) > 0;
  const html = `<div class="tb-head"><b>${c.title}</b><span class="tb-step" aria-live="polite">${c.step}</span>${drawing ? '<button class="btn small ghost tb-back" title="Remove the last point (Backspace)">Undo point</button>' : ''}${drawing && c.canFinish !== undefined
    ? `<button class="btn small primary tb-finish" ${c.canFinish ? '' : 'disabled'}>Finish <kbd>Enter</kbd></button>` : '<button class="btn small tb-done">Done <kbd>Esc</kbd></button>'}</div>${c.options ? `<div class="tb-options">${c.options}</div>` : ''}`;
  if (`${inPlan}${html}` === shown) return;
  shown = `${inPlan}${html}`;
  // a choice made with the keyboard keeps the focus on it
  const at = el.contains(document.activeElement) ? [...el.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement) : -1;
  el.innerHTML = html;
  // the plan stays where it is while the tool is in use
  if (!inPlan) { if (roomFor) { roomFor = null; host.plan.cover(0); } }
  else if (roomFor !== store.ui.tool) {
    roomFor = store.ui.tool;
    host.plan.cover(el.offsetHeight ? el.parentElement!.getBoundingClientRect().bottom - el.getBoundingClientRect().top : 0);
  }
  if (at >= 0) el.querySelectorAll('button')[at]?.focus();

  const on = (attr: string, fn: (v: string) => void) => el.querySelectorAll<HTMLButtonElement>(`[data-${attr}]`).forEach((b) => {
    b.onclick = () => { fn(b.getAttribute(`data-${attr}`)!); renderToolBar(); host.plan.redraw(); };
  });
  on('wall', (v) => { opt.wall = v as WallKind; });
  on('thick', (v) => { if (opt.wall !== 'rail') setWallThickness(opt.wall, +v); store.setUI({}); }); // also shown in the Rooms tab
  on('mode', (v) => store.setUI({ tool: v as Tool }, 'tool'));
  on('door', (v) => { opt.door = v as OpeningKind; opt.doorWidth = null; });
  on('door-w', (v) => { opt.doorWidth = +v; });
  on('design', (v) => { opt.design = v; });
  on('win-w', (v) => { opt.windowWidth = +v; });
  on('paint-what', (v) => { opt.paintRoom = v === 'room'; });
  bindPaints(el, (c) => { opt.paint = c; renderToolBar(); host.plan.redraw(); });
  el.querySelector<HTMLButtonElement>('.tb-back')?.addEventListener('click', () => draft()?.dropPoint());
  el.querySelector<HTMLButtonElement>('.tb-finish')?.addEventListener('click', () => host.plan.finishDraft());
  el.querySelector<HTMLButtonElement>('.tb-done')?.addEventListener('click', () => store.setUI({ tool: 'select' }, 'tool'));
}
