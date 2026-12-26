// The panel of a selected door or window: pictures to pick its type, design, finish, handle and the way it opens.

import { icon } from './icons';
import { designOf, designsFor, familyOf, finishesFor, finishOf, HANDLES, handleOf, openingSpan, TYPES, typeOf } from './joinery';
import { sampleCss } from './looks';
import type { Floor, HandleMetal, Opening, OpeningKind, Wall } from './model';
import { frontPic, planPic } from './openingpics';
import { changeKind, resizeOpening, slideSpace } from './openings';
import { toast } from './plan';
import { store } from './store';

const ONE = { window: 'window', slider: 'glass slider', gap: 'opening', leaf: 'door' } as const;
export const openingTitle = (o?: Opening) => (!o ? 'Door' : o.kind === 'window' ? 'Window' : o.kind === 'gap' ? 'Opening' : 'Door');

/** Openings that can take over this one's looks: same family, and both in outer walls or both inside. */
function likeThis(o: Opening, ext: boolean): Opening[] {
  return store.project.floors.flatMap((f) => f.openings.filter((x) => x !== o && familyOf(x.kind) === familyOf(o.kind) && !!f.walls.find((w) => w.id === x.wallId)?.exterior === ext));
}
/** The ways a door can open: hinge (or sliding) end and side of the wall. */
export function ways(o: Opening): { hinge: 'a' | 'b'; side: 1 | -1 }[] {
  const all = ([1, -1] as const).flatMap((side) => (['a', 'b'] as const).map((hinge) => ({ hinge, side })));
  const wide = o.kind === 'double' || (o.kind === 'folding' && o.width - 0.08 > 1.2);
  return wide ? all.filter((x) => x.hinge === 'a') : o.kind === 'pocket' ? all.filter((x) => x.side === 1) : familyOf(o.kind) === 'leaf' ? all : [];
}
const isWay = (o: Opening, x: { hinge: 'a' | 'b'; side: 1 | -1 }, all: number) => (all === 2 && o.kind !== 'pocket' ? true : (o.hinge ?? 'a') === x.hinge) && (o.kind === 'pocket' || (o.side ?? 1) === x.side);

/** The next way a door can open: the other end, then the other side. */
export function nextWay(o: Opening) {
  const all = ways(o);
  if (all.length < 2) return;
  const x = all[(all.findIndex((y) => isWay(o, y, all.length)) + 1) % all.length];
  o.hinge = x.hinge; o.side = x.side;
}

export function openingPanel(f: Floor, w: Wall, o: Opening, head: (t: string) => string): string {
  const ext = !!w.exterior, t = typeOf(o.kind), fam = familyOf(o.kind), H = f.height;
  const tile = (data: string, on: boolean, pic: string, label: string, title = '') => `<button class="op-tile${on ? ' on' : ''}" ${data} aria-pressed="${on}"${title ? ` title="${title}"` : ''}>${pic}${label ? `<span>${label}</span>` : ''}</button>`;
  const swatch = (cls: string, data: string, on: boolean, css: string, label: string) => `<button class="look ${cls}${on ? ' on' : ''}" ${data} aria-pressed="${on}"><i style="${css.replace(/"/g, '&quot;')}"></i><span>${label}</span></button>`;
  const types = TYPES.map((k) => {
    // each type in its usual size, standing in this wall
    const like: Opening = { ...o, kind: k.kind, width: k.width, ...(familyOf(k.kind) === fam ? {} : { style: undefined, color: undefined, mat: undefined }) };
    return tile(`data-kind="${k.kind}"`, k.kind === o.kind, planPic({ ...w, a: { x: 0, y: 0 }, b: { x: 1, y: 0 }, thickness: 0.14 }, { ...like, side: -1, hinge: 'a' }), k.label, k.hint);
  }).join('');
  // designs are shown at a size that reads well in a tile
  const sample: Opening = fam === 'window' ? { ...o, width: 1.2, height: 1.2 } : fam === 'slider' ? { ...o, width: 2.4, height: 2.1 } : { ...o, kind: 'door', width: 0.9, height: 2.1 };
  const designs = designsFor(o.kind), now = designOf(o);
  const looks = finishesFor(o.kind), look = finishOf(o, ext), dir = ways(o);
  const [y0, y1] = openingSpan(o, H), height = +(y1 - y0).toFixed(2);
  const space = slideSpace(f, o, o.hinge ?? 'a'), tight = (o.kind === 'pocket' || o.kind === 'barn') && space < o.width - 0.05;
  const peers = fam === 'gap' ? 0 : likeThis(o, ext).length;
  const chips = (cls: string, vals: number[], cur: number) => `<div class="op-chips">${vals.map((v) => `<button class="${cls}${Math.abs(v - cur) < 0.005 ? ' on' : ''}" data-v="${v}">${Math.round(v * 100)} cm</button>`).join('')}</div>`;
  return `<div class="panel op-panel">${head(openingTitle(o))}
    <div class="op-hero"><figure>${frontPic(o, ext, H, true)}<figcaption>Front</figcaption></figure><figure>${planPic(w, o)}<figcaption>From above</figcaption></figure></div>
    <div class="field"><span>Type</span><div class="op-tiles">${types}</div></div>
    ${designs.length ? `<div class="field"><span>Design</span><div class="op-tiles${fam === 'leaf' ? ' tall' : ''}" style="--n:${fam === 'leaf' ? 4 : 3}">${designs.map((d) => tile(`data-design="${d.id}"`, d.id === now, frontPic({ ...sample, style: d.id }, ext, 2.6), d.label)).join('')}</div></div>` : ''}
    ${looks.length ? `<div class="field"><span>Colour</span><div class="looks">${looks.map((l, i) => swatch('op-look', `data-look="${i}"`, l.color === look.color && l.mat === look.mat, sampleCss(l), l.name)).join('')}</div>
      <div class="swatches"><input type="color" class="op-color" value="${look.color}" title="Own colour" aria-label="Own colour"><span class="muted small">${look.name === 'Own colour' ? 'Own colour' : 'or pick your own'}</span></div></div>` : ''}
    ${fam === 'gap' ? '' : `<div class="field"><span>Handles</span><div class="looks" style="--n:3">${HANDLES.map((h) => swatch('op-handle', `data-handle="${h.id}"`, h === handleOf(o), sampleCss(h), h.label)).join('')}</div></div>`}
    ${dir.length ? `<div class="field"><span>${o.kind === 'pocket' || o.kind === 'barn' ? 'Slides' : 'Opens'} (as on the plan)</span><div class="op-tiles way" style="--n:${dir.length}">${dir.map((x) => tile(`data-hinge="${x.hinge}" data-side="${x.side}"`, isWay(o, x, dir.length), planPic(w, { ...o, ...x }), '', 'Open this way')).join('')}</div>${tight ? `<span class="op-tight">Needs ${Math.round(o.width * 100)} cm of free wall on that side; there is ${Math.round(space * 100)} cm.</span>` : ''}</div>` : ''}
    <div class="${fam === 'window' ? 'grid3' : 'grid2'}"><label class="field"><span>Width (m)</span><input class="p-w" type="number" step="0.05" min="0.3" value="${o.width}"></label>
      <label class="field"><span>Height (m)</span><input class="p-oh" type="number" step="0.05" min="${fam === 'window' ? 0.2 : 1.8}" value="${height}"></label>
      ${fam === 'window' ? `<label class="field"><span>Above floor (m)</span><input class="p-sill" type="number" step="0.05" min="0" value="${y0}"></label>` : ''}</div>
    ${chips('op-w', t.widths, o.width)}
    ${peers ? `<div class="btn-row"><button class="btn small op-all">Use this look on ${peers === 1 ? `the other ${ext ? 'outer' : 'inside'} ${ONE[fam]}` : `all ${peers + 1} ${ext ? 'outer' : 'inside'} ${ONE[fam]}s`}</button></div>` : ''}
    <div class="btn-row"><button class="btn small p-copy" title="Copy, to paste on another wall, floor or design (Ctrl+C)">${icon('copy')} Copy</button><button class="btn small ghost danger p-del">Delete</button></div>
    <p class="muted small">Drag it along its wall, or to another wall. Drag its end handles to change the width (Shift = fine).</p></div>`;
}

export function bindOpeningPanel(side: HTMLElement, f: Floor, w: Wall, o: Opening) {
  const each = (sel: string, fn: (b: HTMLElement) => void) => side.querySelectorAll<HTMLElement>(sel).forEach((b) => b.addEventListener('click', () => store.mutate(() => fn(b))));
  const number = (sel: string, fn: (v: number) => void) => side.querySelector<HTMLInputElement>(sel)?.addEventListener('change', (e) => {
    const v = parseFloat((e.target as HTMLInputElement).value);
    store.mutate(() => { if (Number.isFinite(v)) fn(v); });
  });
  each('[data-kind]', (b) => changeKind(f, o, b.dataset.kind as OpeningKind));
  each('[data-design]', (b) => { o.style = b.dataset.design; });
  each('[data-look]', (b) => { const l = finishesFor(o.kind)[+b.dataset.look!]; o.mat = l.mat; o.color = l.color; });
  each('[data-handle]', (b) => { o.handle = b.dataset.handle as HandleMetal; });
  each('[data-hinge]', (b) => { o.hinge = b.dataset.hinge as 'a' | 'b'; o.side = b.dataset.side === '1' ? 1 : -1; });
  each('.op-w', (b) => resizeOpening(f, o, +b.dataset.v!));
  side.querySelector<HTMLInputElement>('.op-color')?.addEventListener('change', (e) => store.mutate(() => { o.mat = 'paint'; o.color = (e.target as HTMLInputElement).value; }));
  number('.p-w', (v) => resizeOpening(f, o, v));
  number('.p-oh', (v) => { o.height = o.kind === 'window' ? Math.max(0.2, v) : Math.max(1.8, v); });
  number('.p-sill', (v) => { o.sill = Math.max(0, Math.min(f.height - 0.3, v)); });
  side.querySelector('.op-all')?.addEventListener('click', () => {
    const others = likeThis(o, !!w.exterior), look = finishOf(o, !!w.exterior), design = designOf(o);
    store.mutate(() => { for (const x of others) { x.style = design; x.mat = look.mat; x.color = look.color; x.handle = o.handle; } });
    toast(`Look copied to ${others.length} more.`);
  });
}
