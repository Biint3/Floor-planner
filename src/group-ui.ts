// The panel of several selected pieces of furniture: the properties they have in common, changed on all at once
// (groupprops.ts). A property they don't agree on says "Mixed" until a value is picked.

import { KEEP_KINDS } from './autofurnish';
import { BIKE, BIKE_COLORS, holderOf, holdersOf, isBike, MOUNT_LABEL } from './bikes';
import { chairsAlong } from './chairs';
import { goesInCorner, isReadingBench } from './corners';
import { closedOf, DRESSINGS, hasSlats, HEADINGS, headingOf, isDressing, isLong, onTrack, opensSideways, setDrape, sideOfDrape, TILTS } from './curtains';
import { areaFloor, FLOOR, type FloorKind } from './floors';
import { CHAIR_GAP, CHAIR_GAP_RANGE, chairGapOf, DEF, defaultColor } from './furniture';
import { allBikes, changeStructure, hasLook, lookGroups, remount, setAngle, setHeights, setHolder, setLift, setLook, setSize, shared, turnEach } from './groupprops';
import { hasMotif, hasOwnHeight, MOTIFS } from './homeware';
import { FRAMES, hasFrame, looksFor, sampleCss } from './looks';
import type { BikeMount, DrapeOpts, Floor, Furniture, Surface, WoodFinish } from './model';
import { esc } from './plan';
import { shopItem } from './shops';
import { store } from './store';
import { COLUMN_TYPES, isBeam, isColumn, isFloorArea, isStructure, isTerraceSteps } from './structure';
import { setSecretary } from './surfaces';
import { isTvStand, screenName, screenOn, setScreen, STAND_SCREENS } from './tvstand';
import { unitWidths } from './units';
import { changeDressing } from './windowfit';

export interface GroupHost {
  /** How high a column or stairs go without a height of their own. */
  reach(fu: Furniture, f: Floor): number;
  floorPicker(now: FloorKind | undefined, labels: boolean): string;
}

const MIXED = '<em class="mixed">Mixed</em>';
const tall = (fu: Furniture) => (isStructure(fu.kind) && !isTerraceSteps(fu.kind) && !isFloorArea(fu.kind)) || hasOwnHeight(fu.kind);
const frameOf = (fu: Furniture) => fu.finish ?? (fu.kind === 'bed-wall' ? 'white-oak' : 'oak');
const ownColour = (fu: Furniture) => fu.kind.startsWith('c-') && !looksFor(fu.kind).length;
const lifted = (fu: Furniture) => { const d = DEF[fu.kind]; return !isBike(fu.kind) && !!(d?.wall || d?.ceiling || d?.onTop || d?.lifts) && !(d.ceiling && d.z === undefined && fu.z === undefined); };
const canFix = (fu: Furniture) => !isBike(fu.kind) && !KEEP_KINDS.has(fu.kind);
const heightNow = (fu: Furniture, f: Floor, host: GroupHost) => +(fu.h ?? (isStructure(fu.kind) ? host.reach(fu, f) : isLong(fu.kind) ? f.height - (fu.z ?? 0) : DEF[fu.kind].h)).toFixed(2);
const CHAIRS: [string, (kind: string) => number][] = [['Tuck in', () => CHAIR_GAP_RANGE.min], ['Normal', (k) => CHAIR_GAP[k]], ['In use', () => 0.45]];
const chairsAt = (fu: Furniture, i: number) => Math.abs(chairGapOf(fu) - CHAIRS[i][1](fu.kind)) < 0.005;
/** What can be up or down, open or closed, with the words for `down` false and true. */
const DOWN: { is: (kind: string) => boolean; label: string; words: [string, string]; now: (fu: Furniture) => boolean }[] = [
  { is: (k) => k === 'projector-screen', label: 'Screens', words: ['▲ Rolled up', '▼ Pulled down'], now: (fu) => fu.down !== false },
  { is: isReadingBench, label: 'Seats', words: ['Bare wood', 'Cushions'], now: (fu) => !!fu.cushions },
  { is: (k) => k === 'secretary', label: 'Writing surface', words: ['Closed', 'Folded down'], now: (fu) => !!fu.down },
];
/** Options of curtains and blinds, each for the kinds that have it. */
const DRAPES: { key: keyof DrapeOpts; label: string; is: (fu: Furniture) => boolean; now: (fu: Furniture) => string; opts: [string, string][] }[] = [
  { key: 'heading', label: 'Top of the curtain', is: (fu) => isLong(fu.kind), now: headingOf, opts: HEADINGS },
  { key: 'metal', label: 'Rod', is: (fu) => fu.kind.startsWith('curtains') && !onTrack(fu), now: (fu) => fu.drape?.metal ?? 'black', opts: [['black', 'Black'], ['brass', 'Brass'], ['steel', 'Steel'], ['white', 'White']] },
  { key: 'side', label: 'Opens to', is: (fu) => opensSideways(fu.kind), now: sideOfDrape, opts: [['left', 'The left'], ['both', 'Both sides'], ['right', 'The right']] },
  { key: 'tilt', label: 'Slats', is: (fu) => hasSlats(fu.kind), now: (fu) => fu.drape?.tilt ?? 'half', opts: TILTS },
];
const mountsOf = (list: Furniture[]) => BIKE[list[0].kind].mounts.filter((m) => list.every((fu) => BIKE[fu.kind].mounts.includes(m)));
const widthsOf = (list: Furniture[]) => unitWidths(list[0].kind).filter((w) => list.every((fu) => unitWidths(fu.kind).includes(w)));

/** "Base cabinet, Sink cabinet and 2 more kinds" */
function kindNames(list: Furniture[]): string {
  const names = [...new Set(list.map((fu) => DEF[fu.kind]?.label ?? fu.name ?? fu.kind))];
  return names.length < 4 ? names.join(', ') : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more kinds`;
}

const number = (cls: string, label: string, unit: string, v: number | undefined, step: number, min?: number) =>
  `<label class="unit-input"><small>${label}</small><input class="${cls}" type="number" step="${step}"${min === undefined ? '' : ` min="${min}"`} value="${v === undefined ? '' : +v.toFixed(3)}" placeholder="Mixed"><i>${unit}</i></label>`;
const seg = (cls: string, label: string, opts: { v: string; name: string; on: boolean }[]) =>
  `<div class="field"><span>${label}${opts.some((o) => o.on) ? '' : ` · ${MIXED}`}</span><div class="seg ${cls}">${opts.map((o) => `<button data-v="${o.v}" class="${o.on ? 'on' : ''}" aria-pressed="${o.on}">${o.name}</button>`).join('')}</div></div>`;
const check = (cls: string, label: string, n: number, all: number) => `<label class="check"><input type="checkbox" class="${cls}" ${n === all ? 'checked' : ''}${n && n < all ? ' data-some' : ''}> ${label}</label>`;
/** A sample: chosen on all of them, on some, or on none. */
const tile = (cls: string, data: string, name: string, css: string, n: number, all: number) =>
  `<button class="${cls}${n === all ? ' on' : n ? ' some' : ''}" ${data} aria-pressed="${n === all ? 'true' : n ? 'mixed' : 'false'}"${n && n < all ? ` title="${n} of ${all} have this"` : ''}><i style="${esc(css)}"></i><span>${esc(name)}</span></button>`;
const samples = (label: string, tiles: string[], mixed: boolean) =>
  `<div class="field"><span>${label}${mixed ? ` · ${MIXED}` : ''}</span><div class="looks" style="--n:${tiles.length === 6 ? 3 : tiles.length > 6 ? 4 : Math.max(3, tiles.length)}">${tiles.join('')}</div></div>`;

/** The properties the pieces share, as a panel; empty for a single piece. */
export function groupProps(f: Floor, list: Furniture[], host: GroupHost): string {
  if (list.length < 2) return '';
  const every = (is: (fu: Furniture) => boolean) => list.every(is), n = list.length, rows: string[] = [];
  const groups = lookGroups(list);
  groups.forEach((g, i) => {
    const used = g.looks.map((l) => g.pieces.filter((fu) => hasLook(fu, l)).length), all = g.pieces.length;
    rows.push(samples(all === n ? 'Finish' : `Finish · ${esc(kindNames(g.pieces))} (${all})`, g.looks.map((l, k) => tile('look g-look', `data-group="${i}" data-look="${k}"`, l.name, sampleCss(l.look), used.includes(all) && used[k] < all ? 0 : used[k], all)), !used.includes(all)));
  });
  const beds = list.filter((fu) => hasFrame(fu.kind) && !shopItem(fu.kind));
  if (beds.length > 1) {
    const now = shared(beds, frameOf);
    rows.push(samples('Bed frame', FRAMES.map(([id, name, color]) => tile('frame-look g-frame', `data-finish="${id}"`, name, sampleCss({ mat: id === 'black' ? 'black-oak' : id === 'white' ? 'paint' : id as Surface, color }), beds.filter((fu) => frameOf(fu) === id).length, beds.length)), !now));
  }
  if (allBikes(list)) {
    const colour = shared(list, (fu) => fu.color ?? BIKE[fu.kind].color), mount = shared(list, (fu) => fu.mount ?? 'floor'), mounts = mountsOf(list);
    rows.push(`<div class="field"><span>Frame colour${colour ? '' : ` · ${MIXED}`}</span><div class="swatches">${BIKE_COLORS.map(([c, name]) => `<button class="sw g-sw ${colour === c ? 'on' : ''}" data-c="${c}" title="${name}" style="background:${c}"></button>`).join('')}<input type="color" class="g-color" value="${colour ?? '#888888'}" title="Custom colour"></div></div>`);
    if (mounts.length > 1) rows.push(`<label class="field"><span>Storage</span><select class="g-mount">${mount && mounts.includes(mount) ? '' : '<option value="" selected disabled>Mixed</option>'}${mounts.map((m) => `<option value="${m}" ${m === mount ? 'selected' : ''}>${MOUNT_LABEL[m].en} · ${MOUNT_LABEL[m].da}</option>`).join('')}</select></label>`);
    const held = mount ? list.map((fu) => holdersOf(fu.kind, mount)).reduce((a, b) => (b.length < a.length ? b : a)) : [], now = shared(list, (fu) => holderOf(fu)?.id);
    if (held.length > 1) rows.push(`<label class="field"><span>Holder</span><select class="g-holder">${now ? '' : '<option value="" selected disabled>Mixed</option>'}${held.map((h) => `<option value="${h.id}" ${h.id === now ? 'selected' : ''}>${h.label}</option>`).join('')}</select></label>`);
  } else if (every(ownColour)) {
    const colour = shared(list, (fu) => fu.color ?? defaultColor(fu.kind));
    rows.push(`<div class="field"><span>Colour${colour ? '' : ` · ${MIXED}`}</span><div class="swatches"><input type="color" class="g-color" value="${colour ?? '#888888'}" title="Colour"></div></div>`);
  }
  if (every((fu) => isFloorArea(fu.kind))) { const now = shared(list, areaFloor); rows.push(`<div class="field"><span>Floor · ${now ? FLOOR[now].label : MIXED}</span>${host.floorPicker(now, true)}</div>`); }
  if (every((fu) => isColumn(fu.kind))) {
    const kind = shared(list, (fu) => fu.kind), up = shared(list, (fu) => !fu.h);
    rows.push(`<label class="field"><span>Type</span><select class="g-column">${kind ? '' : '<option value="" selected disabled>Mixed</option>'}${COLUMN_TYPES.map(([k, name]) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`,
      seg('g-full', 'Goes up', [{ v: '1', name: 'To the ceiling', on: up === true }, { v: '0', name: 'Own height', on: up === false }]),
      check('g-trim', 'With a base and a top', list.filter((fu) => fu.trim).length, n));
  }
  for (const d of DOWN) if (every((fu) => d.is(fu.kind))) { const now = shared(list, d.now); rows.push(seg('g-down', d.label, d.words.map((name, i) => ({ v: String(i), name, on: now === !!i })))); }
  if (every((fu) => isTvStand(fu.kind))) { const now = shared(list, screenOn); rows.push(seg('g-stand-tv', 'TV on it (inches)', STAND_SCREENS.map((v) => ({ v: String(v), name: screenName(v), on: v === now })))); }
  if (every((fu) => isDressing(fu.kind))) {
    const kind = shared(list, (fu) => fu.kind), sideways = every((fu) => opensSideways(fu.kind)), closed = shared(list, closedOf);
    rows.push(`<label class="field"><span>Type</span><select class="g-dress">${kind ? '' : '<option value="" selected disabled>Mixed</option>'}${DRESSINGS.map((d) => `<option value="${d.kind}" ${d.kind === kind ? 'selected' : ''}>${d.label} · ${d.da}</option>`).join('')}</select></label>`,
      `<div class="field"><span>${sideways ? 'Drawn' : 'Pulled down'}</span><div class="btn-row">${([[0, sideways ? 'Open' : 'Up'], [0.5, 'Half'], [1, sideways ? 'Closed' : 'Down']] as const).map(([v, name]) => `<button class="btn small g-closed${closed === v ? ' on' : ''}" data-v="${v}">${name}</button>`).join('')}</div></div>`);
    for (const o of DRAPES) if (every(o.is)) { const now = shared(list, o.now); rows.push(seg(`g-drape" data-key="${o.key}`, o.label, o.opts.map(([v, name]) => ({ v, name, on: v === now })))); }
  }
  if (every((fu) => hasMotif(fu.kind) || shopItem(fu.kind)?.like === 'wall-art')) {
    const now = shared(list, (fu) => fu.motif ?? 0);
    rows.push(`<label class="field"><span>Picture</span><select class="g-motif">${now === undefined ? '<option value="" selected disabled>Mixed</option>' : ''}${MOTIFS.map((m, i) => `<option value="${i}" ${i === now ? 'selected' : ''}>${m}</option>`).join('')}</select></label>`);
  }
  if (every(chairsAlong)) rows.push(`<div class="field"><span>Chairs</span><div class="btn-row">${CHAIRS.map(([name], i) => `<button class="btn small g-chairs${every((fu) => chairsAt(fu, i)) ? ' on' : ''}" data-v="${i}">${name}</button>`).join('')}</div></div>`);
  if (!list.some((fu) => isBike(fu.kind))) {
    const corner = every((fu) => goesInCorner(fu.kind)), widths = widthsOf(list), w = shared(list, (fu) => fu.w);
    rows.push(`<div class="field"><span>Size of each</span><div class="grid3">${number('g-w', corner ? 'Right side' : 'Width', 'm', w, 0.05, 0.1)}${number('g-d', corner ? 'Left side' : 'Depth', 'm', shared(list, (fu) => fu.d), 0.05, 0.1)}${every(tall) ? number('g-h', 'Height', 'm', shared(list, (fu) => heightNow(fu, f, host)), 0.05, 0.05) : ''}</div></div>`);
    if (widths.length) rows.push(`<div class="field"><span>Standard widths (cm)</span><div class="btn-row">${widths.map((v) => `<button class="btn small g-unit-w${every((fu) => Math.abs(fu.w - v) < 0.002) ? ' on' : ''}" data-v="${v}">${Math.round(v * 100)}</button>`).join('')}</div></div>`);
  }
  rows.push(`<div class="field"><span>${every(lifted) ? 'Height above the floor and angle' : 'Angle of each'}</span><div class="grid3">${every(lifted) ? number('g-z', 'Above floor', 'm', shared(list, (fu) => fu.z ?? DEF[fu.kind].z ?? 0), 0.05, 0) : ''}${number('g-rot', 'Angle', '°', shared(list, (fu) => +((((fu.rot % 360) + 360) % 360).toFixed(1))), 1)}</div>
    <div class="turn-row">${[-90, -45, -15, 15, 45, 90].map((v) => `<button class="btn small g-by" data-v="${v}" title="Turn each piece ${Math.abs(v)}° ${v < 0 ? 'left' : 'right'}, where it stands">${v < 0 ? `↺ ${-v}°` : `${v}° ↻`}</button>`).join('')}</div></div>`);
  if (every(canFix)) rows.push(check('g-fix', 'Fixed: part of the home, the designer furnishes around it', list.filter((fu) => fu.fixed).length, n));
  return `<div class="panel group-props"><h4>${n === 2 ? 'Change both together' : `Change all ${n} together`}</h4>${rows.join('')}</div>`;
}

export function bindGroupProps(side: HTMLElement, f: Floor, list: Furniture[], host: GroupHost) {
  if (list.length < 2) return;
  const click = (s: string, fn: (b: HTMLElement) => void) => side.querySelectorAll<HTMLElement>(s).forEach((b) => b.addEventListener('click', () => store.mutate(() => fn(b))));
  const change = (s: string, fn: (i: HTMLInputElement) => void) => side.querySelector<HTMLInputElement>(s)?.addEventListener('change', (e) => { const i = e.target as HTMLInputElement; store.mutate(() => fn(i)); });
  /** A number that was left empty changes nothing. */
  const num = (s: string, lo: number, hi: number, fn: (v: number) => void) => side.querySelector<HTMLInputElement>(s)?.addEventListener('change', (e) => { const v = parseFloat((e.target as HTMLInputElement).value); if (Number.isFinite(v)) store.mutate(() => fn(Math.max(lo, Math.min(hi, v)))); });
  const each = (fn: (fu: Furniture) => void) => list.forEach(fn);
  const groups = lookGroups(list);
  side.querySelectorAll<HTMLInputElement>('input[data-some]').forEach((i) => { i.indeterminate = true; });

  click('.g-look', (b) => { const g = groups[+b.dataset.group!]; setLook(g.pieces, g.looks[+b.dataset.look!]); });
  click('.g-frame', (b) => each((fu) => { if (hasFrame(fu.kind) && !shopItem(fu.kind)) fu.finish = b.dataset.finish as WoodFinish; }));
  const paint = (c: string) => each((fu) => { fu.color = c; fu.mat = undefined; });
  click('.g-sw', (b) => paint(b.dataset.c!));
  change('.g-color', (i) => paint(i.value));
  change('.g-mount', (i) => each((fu) => remount(f, fu, i.value as BikeMount)));
  change('.g-holder', (i) => each((fu) => setHolder(fu, i.value)));
  click('.group-props .fl', (b) => each((fu) => { fu.floor = b.dataset.floor as FloorKind; }));
  change('.g-column', (i) => each((fu) => changeStructure(fu, i.value)));
  click('.g-full button', (b) => each((fu) => { if (b.dataset.v === '1') delete fu.h; else fu.h ??= Math.max(0.2, +(host.reach(fu, f) - 0.2).toFixed(2)); }));
  change('.g-trim', (i) => each((fu) => { if (i.checked) fu.trim = true; else delete fu.trim; }));
  click('.g-down button', (b) => each((fu) => { const down = b.dataset.v === '1'; if (fu.kind === 'secretary') setSecretary(f, fu, down); else if (isReadingBench(fu.kind)) setHeights(f, [fu], () => { if (down) fu.cushions = true; else delete fu.cushions; }); else fu.down = down; }));
  click('.g-stand-tv button', (b) => each((fu) => setScreen(fu, +b.dataset.v!)));
  change('.g-dress', (i) => each((fu) => changeDressing(f, fu, i.value, (x) => !x.color || looksFor(x.kind).some((l) => l.color === x.color && l.mat === x.mat))));
  click('.g-closed', (b) => each((fu) => setDrape(fu, { closed: +b.dataset.v! })));
  click('.g-drape button', (b) => each((fu) => setDrape(fu, { [b.parentElement!.dataset.key!]: b.dataset.v })));
  change('.g-motif', (i) => each((fu) => { fu.motif = +i.value; }));
  click('.g-chairs', (b) => each((fu) => { fu.chairGap = CHAIRS[+b.dataset.v!][1](fu.kind); }));
  num('.g-w', 0.1, 30, (v) => setSize(f, list, 'w', v));
  num('.g-d', 0.1, 30, (v) => setSize(f, list, 'd', v));
  click('.g-unit-w', (b) => setSize(f, list, 'w', +b.dataset.v!));
  num('.g-h', 0.05, 8, (v) => setHeights(f, list, (fu) => {
    const h = isBeam(fu.kind) ? Math.min(1, v) : Math.max(0.2, v);
    if (isStructure(fu.kind) && Math.abs(h - host.reach(fu, f)) < 0.001) delete fu.h; else fu.h = h;
  }));
  num('.g-z', 0, 20, (v) => setLift(f, list, v));
  num('.g-rot', -3600, 3600, (v) => setAngle(f, list, v));
  click('.g-by', (b) => turnEach(f, list, +b.dataset.v!));
  change('.g-fix', (i) => each((fu) => { if (i.checked) fu.fixed = true; else delete fu.fixed; }));
}
