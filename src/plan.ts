import { noteUsed } from './shelves';
import { ask, askName } from './dialogs';
import { roomTypeFromName } from './danish';
import { checkBikes } from './bikefit';
import { bikeFootprint, isBike, myBike } from './bikes';
import { CHAIR_GAP_RANGE, chairGapOf, DEF, defaultColor, hasChairs, symbol2D } from './furniture';

/** Chair grip in the plan: this far beyond the chair's centre, on its back rest. */
const CHAIR_GRIP = 0.14;
/** …and a little to the side, so it stays clear of the middle resize handle when tucked in. */
const chairGripX = (fu: { w: number }) => -Math.min(0.18, fu.w * 0.2);
import { ensureSharedDefs, floorFill, floorOf, floorsReady } from './floors';
import { planStyle } from './planstyle';
import { coverHeight, OVERHEAD, stacked } from './stacking';
import { sprite, spriteComing, spriteShadowSvg, spriteSvg, storedSpritesReady } from './topview';
import { wellsOf, wellSvg, type Well } from './stairwells';
import { isColumn, isStairs, isStructure, stairArrow } from './structure';
import { isUpper } from './units';
import { lineUp, linesUp } from './unitsnap';
import { backToWall, wallSnap } from './wallsnap';
import { footprint, placeReach } from './corners';
import { snapDrawing, type Seg, type SnapResult } from './guides';
import { moveItem, WallStop, wallsStop } from './collide';
import {
  dist, endpointConnected, floorBBox, fmtArea, lerp, pointInPoly, polyArea, polyMiddle,
  hiddenOpening, projectOnSegment, snap, splitWall, uid, wallDir, wallLen, wallNormal, wallSolidSpans, wallsBBox,
  type Floor, type Furniture, type Opening, type Pt, type Room, type Surface, type Wall,
} from './model';
import { outOfSight, Riders, settle, standsOn, withRiders } from './surfaces';
import { selectShown } from './things-ui';
import { putDown, shownAt } from './unpack';
import { roomsFromWalls } from './autorooms';
import { roomAtPoint } from './rooms';
import { headroom, slopeZones, type SlopeZone } from './slopes';
import { chimneysIn, chimneySvg } from './chimneys';
import { LEAF, openingSvg } from './openingpics';
import { doorLeaves, OpeningMove, OpeningResize } from './openings';
import { newWall, pickedOpening, toolOptions, wallThickness } from './tooloptions';
import { GroupMove } from './groupmove';
import { hasRef, inBox, itemsOf, selectionOf, toggled, type Ref } from './selection';
import { store, type Tool } from './store';
import { clearances, WallMove } from './wallmove';
import { measuresOf, resizeRoom, roomSides, sizeText, type Measure, type MeasureEnd } from './roomsize';
import { putFloors, sizeOptions } from './roomsize-ui';
import { railSvg } from './railings';
import { faceBand, faceNear, paintSvg, plainColor } from './paint';
import { paintClick, paintTargets } from './paint-ui';

/** Finishes that cover the upholstery, not the wood or cabinet of a drawn symbol. */
const TEXTILE = new Set<Surface>(['leather', 'linen', 'wool', 'boucle', 'velvet', 'knit', 'jute']);

const SVGNS = 'http://www.w3.org/2000/svg';
const ACCENT = '#2f6fed';

/** Tools that draw from point to point. */
const isDrawing = (t: Tool) => t === 'wall' || t === 'room' || t === 'measure' || t === 'calibrate';

interface Box { x: number; y: number; w: number; h: number }

type Drag =
  | { kind: 'pan'; sx: number; sy: number; tx: number; ty: number }
  | { kind: 'furniture'; id: string; off: Pt; moved: boolean; stop?: WallStop; next?: string; shown?: number; riders?: Riders }
  | { kind: 'fuResize'; id: string; hx: number; hy: number; orig: { x: number; y: number; w: number; d: number; rot: number }; moved: boolean; stop?: WallStop; riders?: Riders }
  | { kind: 'fuRotate'; id: string; moved: boolean }
  | { kind: 'fuChairs'; id: string; off: number; moved: boolean }
  | { kind: 'wall'; id: string; start: Pt; orig: { a: Pt; b: Pt }; linked: { w: Wall; end: 'a' | 'b'; orig: Pt }[]; move: WallMove; before: Wall[]; moved: boolean }
  | { kind: 'vertex'; points: { w: Wall; end: 'a' | 'b' }[]; move: WallMove; before: Wall[]; moved: boolean }
  | { kind: 'roomVertex'; roomId: string; index: number; orig: Pt[]; moved: boolean }
  | { kind: 'openingEnd'; id: string; start: Pt; resize: OpeningResize; moved: boolean }
  | { kind: 'opening'; id: string; start: Pt; move: OpeningMove; moved: boolean }
  /** A whole side of a room, with everything in it. `from` is how the floors were. */
  | { kind: 'roomSide'; roomId: string; m: Measure; end: MeasureEnd; start: Pt; from: Floor[]; size: number; moved: boolean }
  /** A dimension of the selected room is pressed: letting go there opens it. */
  | { kind: 'dim'; roomId: string; key: string; start: Pt }
  | { kind: 'underlay'; start: Pt; orig: Pt; moved: boolean }
  /** Several things together. `hit` is what was pressed; a click on it leaves it alone selected, or takes it out. */
  | { kind: 'group'; start: Pt; hit: Ref; move: GroupMove; before: Wall[]; click: 'only' | 'toggle'; moved: boolean }
  /** A box drawn to select what is in it, on top of `base`. A click (`to` is still null) adds or takes out `hit`. */
  | { kind: 'box'; start: Pt; to: Pt | null; hit: Ref | null; base: Ref[]; items: Ref[] };

let measureCtx: CanvasRenderingContext2D | null = null;
let measureFont = '';
/** Width in screen pixels of a label in the app's font. */
function textWidth(text: string, weight: number, size: number): number {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  if (!measureCtx) return text.length * size * 0.6;
  measureFont ||= getComputedStyle(document.documentElement).fontFamily || 'sans-serif';
  measureCtx.font = `${weight} ${size}px ${measureFont}`;
  return measureCtx.measureText(text).width;
}

export class PlanView {
  readonly el: HTMLElement;
  readonly svg: SVGSVGElement;
  private gWorld: SVGGElement;
  private gUnderlay: SVGGElement;
  private gMain: SVGGElement;
  private gOverlay: SVGGElement;
  /** What the others have selected (live-ui.ts). */
  readonly gPeers: SVGGElement;
  private underlayImg: SVGImageElement | null = null;
  s = 60; tx = 0; ty = 0;
  private drag: Drag | null = null;
  /** Furniture currently held back by a wall while dragging (drawn red). */
  private blocked: string | null = null;
  private draft: Pt[] = [];
  private cursor: Pt | null = null;
  private snapInfo: SnapResult | null = null;
  /** Where on screen the last drawn point was placed: pressing there again finishes. */
  private lastPress: { x: number; y: number } | null = null;
  /** A finger is down with a drawing tool: the point is placed where it lifts. */
  private touchDrawing = false;
  private spaceDown = false;
  private needsFit = true;
  /** The design, floor and style last shown: when it changes, the new one appears once its pictures are in place. */
  private shown = '';
  onZoom: (() => void) | null = null;
  /** Called after every render, e.g. to place the floating item bar. */
  onRender: (() => void) | null = null;
  /** Called when a dimension of the selected room is clicked, with its place in the view (px). */
  onDim: ((roomId: string, key: string, at: Pt) => void) | null = null;
  /** The side of a room that is about to move. */
  private marked: { room: string; side: number } | null = null;
  showSide(m: { room: string; side: number } | null) { if (JSON.stringify(m) !== JSON.stringify(this.marked)) { this.marked = m; this.render(); } }
  /** The room names as drawn last, so that a click on one selects the room. */
  private nameTags: { id: string; box: Box }[] = [];
  /** Called when a point is drawn or taken back, or a drawing ends (toolbar-ui.ts). */
  onStep: (() => void) | null = null;
  /** The last distance measured with the tool in use (m). */
  measured: number | null = null;
  get dragging() { return !!this.drag; }
  /** How many points are drawn so far. */
  get steps() { return this.draft.length; }

  constructor(el: HTMLElement) {
    this.el = el;
    this.svg = document.createElementNS(SVGNS, 'svg');
    this.svg.classList.add('plan-svg');
    ensureSharedDefs();
    this.svg.innerHTML = `<defs>
      <pattern id="pat-deck" width="0.14" height="1" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="1" stroke="#d9d4cc" stroke-width="0.012"/></pattern>
      <pattern id="pat-tile" width="0.3" height="0.3" patternUnits="userSpaceOnUse"><path d="M0.3 0 L0 0 0 0.3" fill="none" stroke="#e6e8ec" stroke-width="0.01"/></pattern>
      <pattern id="pat-stairs" width="0.27" height="0.27" patternUnits="userSpaceOnUse"><rect width="0.27" height="0.27" fill="#fafafa"/></pattern>
    </defs>`;
    this.gWorld = document.createElementNS(SVGNS, 'g');
    this.gUnderlay = document.createElementNS(SVGNS, 'g');
    this.gMain = document.createElementNS(SVGNS, 'g');
    this.gOverlay = document.createElementNS(SVGNS, 'g');
    this.gPeers = document.createElementNS(SVGNS, 'g');
    this.gPeers.classList.add('live-sel');
    this.gWorld.append(this.gUnderlay, this.gMain, this.gPeers, this.gOverlay);
    this.svg.append(this.gWorld);
    el.append(this.svg);
    this.bind();
    new ResizeObserver(() => { if (this.needsFit) this.fit(); else this.render(); }).observe(el);
  }

  // ------------------------------------------------------------ coords

  toWorld(cx: number, cy: number): Pt {
    const r = this.svg.getBoundingClientRect();
    return { x: (cx - r.left - this.tx) / this.s, y: (cy - r.top - this.ty) / this.s };
  }

  fit() {
    const f = store.floor;
    const r = this.el.getBoundingClientRect();
    if (r.width < 10) return;
    let bb = floorBBox(f);
    if (f.underlay && f.underlay.visible && (!bb || f.walls.length === 0)) {
      const u = f.underlay;
      bb = { minX: u.x, minY: u.y, maxX: u.x + u.pw * u.mpp, maxY: u.y + u.ph * u.mpp };
    }
    if (!bb) bb = { minX: 0, minY: 0, maxX: 12, maxY: 8 };
    const H = r.height - this.covered;
    const pad = Math.min(96, Math.max(28, Math.min(r.width, H) * 0.1));
    const w = Math.max(1, bb.maxX - bb.minX), h = Math.max(1, bb.maxY - bb.minY);
    this.s = Math.max(8, Math.min(400, Math.min((r.width - pad * 2) / w, (H - pad * 2) / h)));
    this.tx = r.width / 2 - ((bb.minX + bb.maxX) / 2) * this.s;
    // a little lower than centre: the layer switches float over the top of the canvas
    this.ty = H / 2 + 14 - ((bb.minY + bb.maxY) / 2) * this.s;
    this.needsFit = false;
    this.render();
    this.onZoom?.();
  }

  /** Height at the bottom of the view that the bar of a tool covers (px). */
  private covered = 0;
  private moved: { from: number[]; to: string } | null = null;
  /** Something covers the bottom of the view: a plan that is all in view and would go under it makes room,
   *  and goes back when the cover goes, unless the view was changed since. */
  cover(h: number) {
    const view = () => [this.s, this.tx, this.ty];
    if (this.moved && view().join() === this.moved.to) {
      [this.s, this.tx, this.ty] = this.moved.from;
      this.render(); this.onZoom?.();
    }
    this.moved = null;
    const H = this.el.clientHeight, bb = floorBBox(store.floor);
    this.covered = H - h > 240 ? h : 0;
    if (!this.covered || !bb) return;
    const at = (x: number, y: number) => [this.tx + x * this.s, this.ty + y * this.s];
    const [x0, y0] = at(bb.minX, bb.minY), [x1, y1] = at(bb.maxX, bb.maxY);
    if (x0 < 0 || y0 < 0 || x1 > this.el.clientWidth || y1 > H || y1 < H - h - 12) { this.render(); return; }
    const from = view();
    this.fit();
    this.moved = { from, to: view().join() };
  }

  zoomBy(k: number, cx?: number, cy?: number) {
    const r = this.svg.getBoundingClientRect();
    const px = cx ?? r.left + r.width / 2, py = cy ?? r.top + r.height / 2;
    const w = this.toWorld(px, py);
    this.s = Math.max(5, Math.min(800, this.s * k));
    this.tx = px - r.left - w.x * this.s;
    this.ty = py - r.top - w.y * this.s;
    this.render();
    this.onZoom?.();
  }

  requestFit() { this.needsFit = true; this.fit(); }

  // ------------------------------------------------------------ render

  /** Keeps a newly opened plan out of sight for the moment it takes to fetch its floor and furniture pictures, so it is
   *  not seen being put together. Pictures that still have to be made come in afterwards. */
  private async unveil(key: string) {
    this.el.classList.add('opening');
    await Promise.race([Promise.all([floorsReady(), storedSpritesReady()]), new Promise((r) => setTimeout(r, 1500))]);
    if (this.shown === key) this.el.classList.remove('opening');
  }

  render() {
    store.asShown(() => this.draw());
    this.onRender?.();
  }

  private draw() {
    const f = store.floor;
    const { s } = this;
    this.gWorld.setAttribute('transform', `matrix(${s} 0 0 ${s} ${this.tx} ${this.ty})`);
    // Paper grid: 1 m major lines, 25 cm minor lines when zoomed in enough
    const st = this.svg.style;
    const minor = s * 0.25 >= 9 ? s * 0.25 : s >= 9 ? s : 0;
    st.backgroundSize = `${s * 5}px ${s * 5}px, ${s * 5}px ${s * 5}px, ${minor}px ${minor}px, ${minor}px ${minor}px`;
    st.backgroundPosition = `${this.tx}px ${this.ty}px`;
    this.renderUnderlay(f);
    const px = (v: number) => v / s; // screen px → world
    const sel = store.ui.selection;
    // what a box being drawn takes in shows as selected right away
    const picked = this.drag?.kind === 'box' ? this.drag.items : itemsOf(sel);
    const chosen = new Set(picked.map((r) => r.id));
    const out: string[] = [];

    // Ghost of the floor below (helps aligning upper floors)
    const below = store.project.floors[store.ui.floorIndex - 1];
    if (below) {
      out.push('<g class="ghost">');
      for (const w of below.walls) out.push(`<line x1="${w.a.x}" y1="${w.a.y}" x2="${w.b.x}" y2="${w.b.y}" stroke-width="${w.thickness}"/>`);
      out.push('</g>');
    }

    // Rooms, filled with their floor finish; the whole building casts a soft shadow
    out.push('<g class="rooms">');
    for (const r of f.rooms) {
      if (r.poly.length < 3) continue;
      const pts = r.poly.map((p) => `${p.x},${p.y}`).join(' ');
      out.push(`<polygon class="room" points="${pts}" fill="${floorFill(floorOf(r))}" data-room="${r.id}"/>`);
    }
    out.push('</g>');
    for (const selRoom of f.rooms) if (chosen.has(selRoom.id)) out.push(`<polygon class="room-sel" points="${selRoom.poly.map((p) => `${p.x},${p.y}`).join(' ')}"/>`);

    // Sloped ceilings
    const zones = slopeZones(f);
    if (zones.length) out.push(this.slopesSvg(f, zones, sel?.type === 'wall' ? sel.id : null));

    const photo = planStyle() === 'photo';
    // soft shade where the floor meets the walls
    if (photo) out.push(this.wallShade(f));

    // Stairs that come up from the floor below
    for (const w of wellsOf(f)) {
      const k = w.stairs, pic = photo ? sprite(k) : null;
      out.push(wellSvg(f, w, pic ? spriteSvg(pic, k.w, k.d) : photo && spriteComing(k) ? '' : symbol2D(k.kind, k.w, k.d, k.mount, k.bikeId, k.chairGap, k)));
    }

    // Furniture; columns go over the walls they may stand in, and what stairs pass over keeps their outline
    const late: string[] = [];
    {
      const ordered = stacked(f.furniture).filter((k) => (store.ui.showFurniture || isStructure(k.kind)) && (k.id === (sel?.type === 'furniture' ? sel.id : '') || !outOfSight(f, k))), isRug = (k: Furniture) => coverHeight(k) === 0, overhead = (k: Furniture) => coverHeight(k) === OVERHEAD;
      const pics = new Map(photo ? ordered.map((fu) => [fu.id, sprite(fu)] as const) : []);
      let shaded = false;
      const fit = checkBikes(f, store.ui.floorIndex > 0);
      for (const fu of ordered) {
        if (photo && !shaded && !isRug(fu)) {
          // all shadows lie on the floor and the rugs, under every piece
          shaded = true;
          out.push('<g class="fu-shadows" clip-path="url(#shade-clip)">');
          for (const k of ordered) { const p = pics.get(k.id); if (p && !isRug(k) && !isStructure(k.kind)) out.push(`<g transform="translate(${k.x} ${k.y}) rotate(${k.rot})">${spriteShadowSvg(p, k.w, k.d)}</g>`); }
          out.push('</g>');
        }
        const pic = pics.get(fu.id), coming = photo && !pic && spriteComing(fu);
        const shape = footprint(fu.kind, fu.w, fu.d);
        const box = (c: string) => shape ? `<polygon class="${c}" points="${shape.map((q) => `${q.x},${q.y}`).join(' ')}"/>` : `<rect class="${c}" x="${-fu.w / 2}" y="${-fu.d / 2}" width="${fu.w}" height="${fu.d}" rx="0.03"/>`;
        const isSel = chosen.has(fu.id);
        const low = headroom(f, fu, zones);
        const lifted = (fu.z ?? DEF[fu.kind]?.z ?? 0) > 0.3 || DEF[fu.kind]?.ceiling || fu.mount === 'ceiling';
        (isColumn(fu.kind) ? late : out).push(`<g class="fu${pic || coming ? ' ph' : ''}${overhead(fu) ? ' over' : ''}${isSel ? ' sel' : ''}${fu.kind.startsWith('rug') ? ' rug' : ''}${lifted ? ' lifted' : ''}${isUpper(fu.kind) ? ' upper' : ''}${isBike(fu.kind) ? ' bike' : ''}${fu.mat && !TEXTILE.has(fu.mat) ? ' finished' : ''}${fit.get(fu.id)?.ok === false ? ' warn' : ''}${low ? ' too-low' : ''}${this.blocked === fu.id ? ' blocked' : ''}" transform="translate(${fu.x} ${fu.y}) rotate(${fu.rot})" style="--c:${fu.color ?? defaultColor(fu.kind)}">${pic ? spriteSvg(pic, fu.w, fu.d) + box('fu-box') : coming ? box('fu-box coming') : symbol2D(fu.kind, fu.w, fu.d, fu.mount, fu.bikeId, fu.chairGap, fu)}</g>`);
        if (isStairs(fu.kind)) late.push(`<g class="fu stair-over" transform="translate(${fu.x} ${fu.y}) rotate(${fu.rot})">${fu.kind === 'stairs-spiral' ? `<circle r="${Math.min(fu.w, fu.d) / 2}" class="over-line"/>` : `<rect x="${-fu.w / 2}" y="${-fu.d / 2}" width="${fu.w}" height="${fu.d}" class="over-line"/>`}${stairArrow(fu)}</g>`);
        if (low) out.push(`<g class="headroom-badge" transform="translate(${fu.x} ${fu.y})"><title>Too tall here: ${low.top.toFixed(2)} m high, the sloped ceiling is ${low.ceiling.toFixed(2)} m</title><circle r="${px(9)}"/><text y="${px(4)}" font-size="${px(12)}" text-anchor="middle">!</text></g>`);
        if (fu.name) out.push(this.label(fu.name, fu.x, fu.y + Math.max(fu.w, fu.d) / 2 + 0.12));
        if (fu.fixed && isSel && !isBike(fu.kind)) {
          // a small lock in the corner of the selected piece: part of the home, kept by the designer
          const r = px(7), a = (fu.rot * Math.PI) / 180;
          const lx = Math.max(0, fu.w / 2 - r * 1.4), ly = -Math.max(0, fu.d / 2 - r * 1.4);
          const bx = fu.x + lx * Math.cos(a) - ly * Math.sin(a), by = fu.y + lx * Math.sin(a) + ly * Math.cos(a);
          out.push(`<g class="fixed-badge" transform="translate(${bx} ${by})"><title>Part of the home (drawn on the plan): the designer keeps it and furnishes around it</title><circle r="${r}"/><rect x="${-r * 0.42}" y="${-r * 0.05}" width="${r * 0.84}" height="${r * 0.6}" rx="${r * 0.1}"/><path d="M${-r * 0.26} ${-r * 0.05}V${-r * 0.3}A${r * 0.26} ${r * 0.26} 0 0 1 ${r * 0.26} ${-r * 0.3}V${-r * 0.05}" stroke-width="${px(1.4)}"/></g>`);
        }
      }
      // way out for the selected bike
      const sf = sel?.type === 'furniture' ? fit.get(sel.id) : undefined;
      if (sf?.path && sf.path.length > 1) out.push(`<polyline class="bike-route" points="${sf.path.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' ')}"/>`);
    }

    // Walls
    out.push('<g class="walls">');
    // railings first, so the walls they run into cover their ends
    for (const w of [...f.walls].sort((p, q) => Number(!!q.rail) - Number(!!p.rail))) out.push(this.wallPath(f, w, chosen.has(w.id)));
    out.push(paintSvg(f), '</g>');

    // Openings
    for (const o of f.openings) {
      const w = f.walls.find((x) => x.id === o.wallId);
      if (w && !hiddenOpening(w, o)) out.push(openingSvg(w, o, chosen.has(o.id)));
    }

    // Chimneys of the stoves on the floors below
    for (const c of chimneysIn(store.project, store.project.floors.indexOf(f))) out.push(chimneySvg(c, esc));
    out.push(...late);

    // Room labels
    const tags: Box[] = [];
    this.nameTags = [];
    for (const r of f.rooms) {
      if (r.poly.length < 3) continue;
      const c = polyMiddle(r.poly);
      const area = polyArea(r.poly);
      const fs1 = px(12), fs2 = px(10);
      const areaText = store.ui.showDimensions ? `${fmtArea(area)}${r.listedArea ? ` (${r.listedArea} m²)` : ''}` : '';
      // a white label behind the name and area, so they read on any floor
      const wPx = Math.max(textWidth(r.name, 650, 12), areaText ? textWidth(areaText, 400, 10) : 0) + 16;
      const hPx = areaText ? 36 : 22;
      tags.push({ x: c.x - px(wPx / 2), y: c.y - px(15), w: px(wPx), h: px(hPx) });
      this.nameTags.push({ id: r.id, box: tags[tags.length - 1] });
      out.push(`<rect class="room-tag" x="${c.x - px(wPx / 2)}" y="${c.y - px(15)}" width="${px(wPx)}" height="${px(hPx)}" rx="${px(6)}"/>`);
      out.push(`<text class="room-label" x="${c.x}" y="${c.y}" font-size="${fs1}" text-anchor="middle">${esc(r.name)}</text>`);
      if (areaText) out.push(`<text class="room-area" x="${c.x}" y="${c.y + px(14)}" font-size="${fs2}" text-anchor="middle">${fmtArea(area)}${r.listedArea ? ` <tspan class="listed">(${r.listedArea} m²)</tspan>` : ''}</text>`);
    }

    // Dimensions
    if (store.ui.showDimensions) out.push(this.dimensions(f));

    // Selection handles; several things only get an outline each
    if (picked.length > 1 || this.drag?.kind === 'box') {
      for (const fu of f.furniture) if (chosen.has(fu.id)) out.push(`<rect class="fu-outline many" x="${-fu.w / 2}" y="${-fu.d / 2}" width="${fu.w}" height="${fu.d}" transform="translate(${fu.x} ${fu.y}) rotate(${fu.rot})"/>`);
    }
    if (sel?.type === 'wall') {
      const w = f.walls.find((x) => x.id === sel.id);
      if (w) for (const p of [w.a, w.b]) out.push(`<circle class="handle" cx="${p.x}" cy="${p.y}" r="${px(5)}"/>`);
      if (w && !(this.drag?.kind === 'vertex' && this.drag.moved)) {
        const m = lerp(w.a, w.b, 0.5), n = wallNormal(w);
        out.push(this.label(`${wallLen(w).toFixed(2)} m`, m.x + n.x * px(18), m.y + n.y * px(18)));
        tags.push({ x: m.x + n.x * px(18) - px(28), y: m.y + n.y * px(18) - px(8), w: px(56), h: px(16) });
      }
    }
    if (sel?.type === 'opening' && !store.readOnly) {
      const o = f.openings.find((x) => x.id === sel.id), w = o && f.walls.find((x) => x.id === o.wallId);
      if (o && w) {
        const d = wallDir(w), rot = (Math.atan2(d.y, d.x) * 180) / Math.PI, k = px(9);
        for (const p of openingEnds(w, o)) out.push(`<rect class="rs-handle" x="${-k / 2}" y="${-k / 2}" width="${k}" height="${k}" rx="${px(2)}" transform="translate(${p.x} ${p.y}) rotate(${rot})" style="cursor:${resizeCursor(1, 0, rot)}"><title>Drag to change the width</title></rect>`);
      }
    }
    out.push(this.liveDims(f, tags));
    if (sel?.type === 'room') {
      const r = f.rooms.find((x) => x.id === sel.id);
      if (r) out.push(this.roomSizes(r, tags));
      if (r) for (const p of r.poly) out.push(`<rect class="handle sq" x="${p.x - px(4)}" y="${p.y - px(4)}" width="${px(8)}" height="${px(8)}"/>`);
    }
    if (sel?.type === 'furniture') {
      const fu = f.furniture.find((x) => x.id === sel.id);
      if (fu) out.push(this.furnitureDims(fu), this.furnitureHandles(fu));
    }

    this.gMain.innerHTML = out.join('');
    this.renderOverlay();
    const key = `${store.project.id}|${f.id}|${photo}`;
    if (key !== this.shown) {
      this.shown = key;
      if (photo) void this.unveil(key); else this.el.classList.remove('opening');
    }
  }

  /** The piece about to be placed, under the pointer. */
  private ghost(kind: string, w: number, d: number, rot: number): string {
    const bikeId = store.ui.furnitureBikeId ?? undefined;
    const pic = planStyle() === 'photo' ? sprite({ id: 'ghost-' + kind, kind, x: 0, y: 0, rot, w, d, bikeId } as Furniture) : null;
    return pic ? spriteSvg(pic, w, d) : symbol2D(kind, w, d, 'floor', bikeId);
  }

  private renderUnderlay(f: Floor) {
    const u = f.underlay;
    if (!u || !u.visible || !store.ui.showUnderlay) {
      if (this.underlayImg) { this.underlayImg.remove(); this.underlayImg = null; }
      return;
    }
    if (!this.underlayImg) {
      this.underlayImg = document.createElementNS(SVGNS, 'image');
      this.underlayImg.setAttribute('preserveAspectRatio', 'none');
      this.gUnderlay.append(this.underlayImg);
    }
    const img = this.underlayImg;
    if (img.getAttribute('href') !== u.src) img.setAttribute('href', u.src);
    img.setAttribute('x', String(u.x));
    img.setAttribute('y', String(u.y));
    img.setAttribute('width', String(u.pw * u.mpp));
    img.setAttribute('height', String(u.ph * u.mpp));
    img.setAttribute('opacity', String(u.opacity));
  }

  private wallShade(f: Floor): string {
    let d = 'M0 0';
    for (const w of f.walls) if (!w.rail) { const u = wallDir(w); for (const [a, b] of wallSolidSpans(f, w).spans) d += `M${(w.a.x + u.x * a).toFixed(3)} ${(w.a.y + u.y * a).toFixed(3)}L${(w.a.x + u.x * b).toFixed(3)} ${(w.a.y + u.y * b).toFixed(3)}`; }
    const t = f.walls.length ? f.walls.reduce((s, w) => s + w.thickness, 0) / f.walls.length : 0.12;
    const rooms = f.rooms.filter((r) => r.poly.length >= 3);
    if (!rooms.length) return '<clipPath id="shade-clip"><rect x="-500" y="-500" width="1000" height="1000"/></clipPath>';
    // many thin steps read as one soft gradient, and it stays inside the rooms
    return `<clipPath id="shade-clip">${rooms.map((r) => `<polygon points="${r.poly.map((p) => `${p.x},${p.y}`).join(' ')}"/>`).join('')}</clipPath><g class="wall-shade" clip-path="url(#shade-clip)">${[...Array(12).keys()].map((i) => `<path d="${d}" stroke-width="${(t + 0.7 * ((i + 1) / 12) ** 1.7).toFixed(3)}"/>`).join('')}</g>`;
  }

  private wallPath(f: Floor, w: Wall, selected: boolean): string {
    const L = wallLen(w);
    if (L < 1e-6) return '';
    if (w.rail) return railSvg(f, w, wallSolidSpans(f, w).spans, selected);
    const d = wallDir(w), n = wallNormal(w), t = w.thickness / 2;
    const extA = endpointConnected(f, w, 'a') ? t : 0;
    const extB = endpointConnected(f, w, 'b') ? t : 0;
    const { spans } = wallSolidSpans(f, w);
    let s = '';
    for (const [s0, s1] of spans) {
      const a0 = s0 <= 1e-3 ? -extA : s0;
      const a1 = s1 >= L - 1e-3 ? L + extB : s1;
      const p = (u: number, k: number) => `${w.a.x + d.x * u + n.x * k},${w.a.y + d.y * u + n.y * k}`;
      s += `<polygon class="wall${w.exterior ? ' ext' : ''}${w.remove ? ` remove ${w.remove}` : ''}${selected ? ' sel' : ''}" points="${p(a0, -t)} ${p(a1, -t)} ${p(a1, t)} ${p(a0, t)}"/>`;
    }
    return s;
  }

  /** Bands along sloped walls: shaded where the ceiling is low, with height lines. */
  private slopesSvg(f: Floor, zones: SlopeZone[], selWall: string | null): string {
    const px = (v: number) => v / this.s;
    const rooms = f.rooms.filter((r) => r.poly.length >= 3);
    let s = '<g class="slopes">';
    if (rooms.length) s += `<clipPath id="slope-clip">${rooms.map((r) => `<polygon points="${r.poly.map((p) => `${p.x},${p.y}`).join(' ')}"/>`).join('')}</clipPath>`;
    s += `<g ${rooms.length ? 'clip-path="url(#slope-clip)"' : ''}>`;
    const at = (z: SlopeZone, p: Pt, d: number) => ({ x: p.x + z.n.x * d, y: p.y + z.n.y * d });
    const pts = (...ps: Pt[]) => ps.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' ');
    zones.forEach((z, i) => {
      const a2 = at(z, z.a, z.run), b2 = at(z, z.b, z.run);
      const on = !!selWall && z.walls.includes(selWall), top = z.knee + z.run * z.rise;
      s += `<linearGradient id="slope-g${i}" gradientUnits="userSpaceOnUse" x1="${z.a.x}" y1="${z.a.y}" x2="${a2.x}" y2="${a2.y}"><stop offset="0" stop-color="#2f3b55" stop-opacity="${on ? 0.42 : 0.32}"/><stop offset="1" stop-color="#2f3b55" stop-opacity="0.02"/></linearGradient>`;
      s += `<polygon class="slope-band${on ? ' on' : ''}" points="${pts(z.a, z.b, b2, a2)}" fill="url(#slope-g${i})"/>`;
      // hatch where you cannot stand upright (below 1.5 m)
      const d15 = Math.min(z.run, Math.max(0, (1.5 - z.knee) / z.rise));
      if (d15 > 0.01) s += `<polygon class="slope-hatch" points="${pts(z.a, z.b, at(z, z.b, d15), at(z, z.a, d15))}" fill="url(#slope-hatch)"/>`;
      for (const h of [1.0, 1.5, 2.0]) {
        if (h <= z.knee + 0.05 || h >= top - 0.05) continue;
        const d = (h - z.knee) / z.rise;
        const p1 = at(z, z.a, d), p2 = at(z, z.b, d);
        s += `<line class="slope-line${h === 1.5 ? ' key' : ''}" x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}"/>`;
      }
      s += `<line class="slope-end" x1="${a2.x}" y1="${a2.y}" x2="${b2.x}" y2="${b2.y}"/>`;
    });
    s += '</g>';
    // labels on top, unclipped
    for (const z of zones) {
      const L = Math.hypot(z.b.x - z.a.x, z.b.y - z.a.y);
      if (L * this.s < 60) continue;
      let ang = (Math.atan2(z.b.y - z.a.y, z.b.x - z.a.x) * 180) / Math.PI;
      if (ang > 90) ang -= 180; else if (ang <= -90) ang += 180;
      const m = { x: (z.a.x + z.b.x) / 2, y: (z.a.y + z.b.y) / 2 };
      const lab = (p: Pt, text: string, cls: string) => `<text class="${cls}" transform="translate(${p.x} ${p.y}) rotate(${ang})" font-size="${px(9.5)}" text-anchor="middle" dy="${px(3.3)}">${text}</text>`;
      s += lab(at(z, m, Math.min(z.run * 0.5, Math.max(px(12), z.run * 0.25))), `Skråvæg · ${z.knee.toFixed(2)} m`, 'slope-title');
      for (const h of [1.5, 2.0]) {
        if (h <= z.knee + 0.05 || h >= z.knee + z.run * z.rise - 0.05) continue;
        const d = (h - z.knee) / z.rise;
        const q = { x: z.a.x + (z.b.x - z.a.x) * 0.82, y: z.a.y + (z.b.y - z.a.y) * 0.82 };
        if (d * this.s > 14) s += lab(at(z, q, d), `${h.toFixed(1)} m`, 'slope-h');
      }
    }
    return s + '</g>';
  }

  private label(text: string, x: number, y: number): string {
    const fs = 10.5 / this.s;
    const w = (text.length * 6.2 + 10) / this.s, h = 16 / this.s;
    return `<g class="tag"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}"/><text x="${x}" y="${y + fs * 0.35}" font-size="${fs}" text-anchor="middle">${esc(text)}</text></g>`;
  }

  /** The dimensions that change while a wall, a wall end or a room corner is dragged, with the difference so far. */
  private liveDims(f: Floor, tags: Box[]): string {
    const d = this.drag;
    if (!d || !('moved' in d) || !d.moved) return '';
    const px = (v: number) => v / this.s;
    const text = (now: number, before: number) => {
      const k = Math.round((now - before) * 100) / 100;
      return `${now.toFixed(2)} m${k ? ` (${k > 0 ? '+' : '−'}${Math.abs(k).toFixed(2)})` : ''}`;
    };
    let s = '';
    if (d.kind === 'wall') {
      const w = f.walls.find((x) => x.id === d.id);
      if (!w) return '';
      const dir = wallDir(w), n = wallNormal(w), shift = d.move.shift(w);
      for (const c of clearances(f, w)) {
        const t = text(c.d, c.d + shift * c.side);
        const line = (k: number) => {
          const u = c.from + (c.to - c.from) * k, v0 = w.thickness / 2, v1 = v0 + c.d;
          const at = (v: number): Pt => ({ x: w.a.x + dir.x * u + n.x * v * c.side, y: w.a.y + dir.y * u + n.y * v * c.side });
          return { a: at(v0), b: at(v1), m: at((v0 + v1) / 2) };
        };
        // beside the room names where there is space
        const hw = px(t.length * 3.1 + 7), hh = px(10);
        const free = (m: Pt) => !tags.some((b) => m.x + hw > b.x && m.x - hw < b.x + b.w && m.y + hh > b.y && m.y - hh < b.y + b.h);
        const l = [0.3, 0.7, 0.18, 0.82, 0.08, 0.92].map(line).find((x) => free(x.m)) ?? line(0.3);
        const tk = px(5);
        s += `<g class="live-dim"><line x1="${l.a.x}" y1="${l.a.y}" x2="${l.b.x}" y2="${l.b.y}"/>${[l.a, l.b].map((p) => `<line x1="${p.x - dir.x * tk}" y1="${p.y - dir.y * tk}" x2="${p.x + dir.x * tk}" y2="${p.y + dir.y * tk}"/>`).join('')}</g>`;
        s += this.label(t, l.m.x, l.m.y);
        tags.push({ x: l.m.x - hw, y: l.m.y - hh, w: hw * 2, h: hh * 2 });
      }
    } else if (d.kind === 'openingEnd') {
      const o = f.openings.find((x) => x.id === d.id), w = o && f.walls.find((x) => x.id === o.wallId);
      if (o && w) {
        // on the side a door doesn't swing to
        const t = text(o.width, d.resize.before), n = wallNormal(w), k = -(o.side ?? 1), c = lerp(w.a, w.b, o.t);
        const off = w.thickness / 2 + px(Math.abs(n.x) * (t.length * 3.1 + 12) + Math.abs(n.y) * 18);
        s += this.label(t, c.x + n.x * k * off, c.y + n.y * k * off);
      }
    } else if (d.kind === 'vertex') {
      for (const w of new Set(d.points.map((x) => x.w))) {
        const m = lerp(w.a, w.b, 0.5), n = wallNormal(w), off = w.thickness / 2 + px(14);
        s += this.label(text(wallLen(w), d.move.lengthBefore(w)), m.x + n.x * off, m.y + n.y * off);
      }
    } else if (d.kind === 'roomVertex') {
      const r = f.rooms.find((x) => x.id === d.roomId), N = d.orig.length;
      if (r) for (const i of [(d.index + N - 1) % N, d.index]) {
        const j = (i + 1) % N, m = lerp(r.poly[i], r.poly[j], 0.5);
        s += this.label(text(dist(r.poly[i], r.poly[j]), dist(d.orig[i], d.orig[j])), m.x, m.y);
      }
    }
    return s;
  }

  /** Where the dimensions of a room are drawn: just inside its sides, clear of the names. */
  private roomDims(r: Room, tags: Box[]): { m: Measure; a: Pt; b: Pt; box: Box; text: string }[] {
    const px = (v: number) => v / this.s, d = this.drag?.kind === 'roomSide' && this.drag.moved ? this.drag : null;
    const all = measuresOf(r), square = all.length === 2, taken = [...tags];
    return all.flatMap((m) => {
      const k = d?.m.key === m.key ? Math.round((m.size - d.m.size) * 100) / 100 : 0;
      const text = `${sizeText(m.size)} m${k ? ` (${k > 0 ? '+' : '−'}${Math.abs(k).toFixed(2)})` : ''}`, w = px(textWidth(text, 600, 11.5) + 18), h = px(22);
      if (m.size < (Math.abs(m.u.x) > 0.7 ? w : h) + px(16)) return [];
      // the overall size of a room that is not a rectangle goes outside it
      const off = !square && (m.key === 'w' || m.key === 'd') ? px(-34) : Math.abs(m.into.x) * w / 2 + Math.abs(m.into.y) * h / 2 + px(13), at = (p: Pt): Pt => ({ x: p.x + m.into.x * off, y: p.y + m.into.y * off });
      const a = at(m.a), b = at(m.b);
      const boxes = [0.5, 0.35, 0.65, 0.22, 0.78].map((t): Box => { const c = lerp(a, b, t); return { x: c.x - w / 2, y: c.y - h / 2, w, h }; });
      const free = (q: Box) => !taken.some((o) => q.x < o.x + o.w && q.x + q.w > o.x && q.y < o.y + o.h && q.y + q.h > o.y);
      const box = boxes.find(free);
      if (!box) return [];
      taken.push(box);
      return [{ m, a, b, box, text }];
    });
  }
  /** The sides of a room that can be dragged, with the measure that changes. */
  private roomGrips(r: Room): { m: Measure; end: MeasureEnd; at: Pt; n: Pt }[] {
    const all = measuresOf(r);
    return roomSides(r).flatMap((s, i) => {
      const m = all.find((x) => x.lo === i || x.hi === i);
      return m && dist(s.p, s.q) * this.s > 44 ? [{ m, end: m.lo === i ? 'lo' as const : 'hi' as const, at: lerp(s.p, s.q, 0.5), n: s.n }] : [];
    });
  }
  /** The selected room: its sizes, to click, and a grip on each side. */
  private roomSizes(r: Room, tags: Box[]): string {
    if (store.readOnly || r.poly.length < 3) return '';
    const px = (v: number) => v / this.s, dims = this.roomDims(r, tags);
    let s = '';
    const side = this.marked?.room === r.id ? roomSides(r)[this.marked.side] : undefined;
    if (side) s += `<line class="side-mark" x1="${side.p.x}" y1="${side.p.y}" x2="${side.q.x}" y2="${side.q.y}"/>`;
    for (const { m, a, b, box, text } of dims) {
      const t = px(5), v = { x: -m.u.y * t, y: m.u.x * t };
      s += `<g class="room-dim"><title>Click to type another length</title><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>${[a, b].map((p) => `<line x1="${p.x - v.x}" y1="${p.y - v.y}" x2="${p.x + v.x}" y2="${p.y + v.y}"/>`).join('')}
        <rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="${box.h / 2}"/><text x="${box.x + box.w / 2}" y="${box.y + box.h / 2 + px(4)}" font-size="${px(11.5)}" text-anchor="middle">${text}</text></g>`;
    }
    for (const g of this.roomGrips(r)) {
      const rot = (Math.atan2(g.n.y, g.n.x) * 180) / Math.PI;
      s += `<g class="side-grip-plan" transform="translate(${g.at.x} ${g.at.y}) rotate(${rot})" style="cursor:${resizeCursor(1, 0, rot)}"><title>Drag to move this whole side</title><rect x="${-px(5)}" y="${-px(15)}" width="${px(10)}" height="${px(30)}" rx="${px(5)}"/><path d="M${-px(1.5)} ${-px(5)}V${px(5)}M${px(1.5)} ${-px(5)}V${px(5)}"/></g>`;
    }
    return s;
  }

  private dimLine(a: Pt, b: Pt, offN: number, text: string): string {
    const L = dist(a, b);
    if (L < 0.3) return '';
    const dx = (b.x - a.x) / L, dy = (b.y - a.y) / L;
    const nx = -dy, ny = dx;
    const A = { x: a.x + nx * offN, y: a.y + ny * offN }, B = { x: b.x + nx * offN, y: b.y + ny * offN };
    const tk = 4 / this.s;
    const fs = 9 / this.s;
    const m = lerp(A, B, 0.5);
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const rot = ang > 90 || ang < -90 ? ang + 180 : ang;
    const ext = (p: Pt, q: Pt) => `<line class="ext" x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/>`;
    return `<g class="dim">${ext(a, { x: A.x + nx * tk, y: A.y + ny * tk })}${ext(b, { x: B.x + nx * tk, y: B.y + ny * tk })}
      <line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>
      <line x1="${A.x - (dx - nx) * tk}" y1="${A.y - (dy - ny) * tk}" x2="${A.x + (dx - nx) * tk}" y2="${A.y + (dy - ny) * tk}"/>
      <line x1="${B.x - (dx - nx) * tk}" y1="${B.y - (dy - ny) * tk}" x2="${B.x + (dx - nx) * tk}" y2="${B.y + (dy - ny) * tk}"/>
      <text x="${m.x}" y="${m.y}" font-size="${fs}" text-anchor="middle" dy="${-3 / this.s}" transform="rotate(${rot} ${m.x} ${m.y})">${text}</text></g>`;
  }

  private dimensions(f: Floor): string {
    const bb = wallsBBox(f);
    if (!bb) return '';
    const px = (v: number) => v / this.s;
    let s = '';
    const W = bb.maxX - bb.minX, H = bb.maxY - bb.minY;
    // Overall
    s += this.dimLine({ x: bb.minX, y: bb.minY }, { x: bb.maxX, y: bb.minY }, -px(52), `${W.toFixed(2)} m`);
    s += this.dimLine({ x: bb.maxX, y: bb.minY }, { x: bb.maxX, y: bb.maxY }, -px(52), `${H.toFixed(2)} m`);
    // Chains: interior walls meeting the top / right exterior faces
    const tol = 0.4;
    const xs = new Set<number>([bb.minX, bb.maxX]);
    const ys = new Set<number>([bb.minY, bb.maxY]);
    for (const w of f.walls) {
      const vertical = Math.abs(w.a.x - w.b.x) < 0.02;
      const horizontal = Math.abs(w.a.y - w.b.y) < 0.02;
      if (vertical && Math.min(w.a.y, w.b.y) < bb.minY + tol) xs.add(+w.a.x.toFixed(2));
      if (horizontal && Math.max(w.a.x, w.b.x) > bb.maxX - tol) ys.add(+w.a.y.toFixed(2));
    }
    const chain = (vals: number[]) => vals.sort((a, b) => a - b).filter((v, i, arr) => i === 0 || v - arr[i - 1] > 0.3);
    const cx = chain([...xs]);
    const cy = chain([...ys]);
    if (cx.length > 2) for (let i = 0; i < cx.length - 1; i++) s += this.dimLine({ x: cx[i], y: bb.minY }, { x: cx[i + 1], y: bb.minY }, -px(28), `${(cx[i + 1] - cx[i]).toFixed(2)} m`);
    if (cy.length > 2) for (let i = 0; i < cy.length - 1; i++) s += this.dimLine({ x: bb.maxX, y: cy[i] }, { x: bb.maxX, y: cy[i + 1] }, -px(28), `${(cy[i + 1] - cy[i]).toFixed(2)} m`);
    return s;
  }

  /** Resize handles on the corners and edge midpoints, and a rotation knob above the back. */
  private furnitureHandles(fu: Furniture): string {
    const px = (v: number) => v / this.s;
    const hw = fu.w / 2, hd = fu.d / 2, k = px(9);
    let s = `<g class="fu-handles" transform="translate(${fu.x} ${fu.y}) rotate(${fu.rot})">`;
    s += `<rect class="fu-outline" x="${-hw}" y="${-hd}" width="${fu.w}" height="${fu.d}"/>`;
    const knobY = -hd - px(26);
    s += `<line class="rot-stem" x1="0" y1="${-hd}" x2="0" y2="${knobY}"/><circle class="rot-knob" cx="0" cy="${knobY}" r="${px(7)}"/>`;
    if (hasChairs(fu.kind)) {
      // round grip on the front chairs: drag it to tuck the chairs in or pull them out
      const cy = hd + chairGapOf(fu) + CHAIR_GRIP;
      s += `<circle class="chair-grip" cx="${chairGripX(fu)}" cy="${cy}" r="${px(7)}" style="cursor:${resizeCursor(0, 1, fu.rot)}"><title>Drag to tuck the chairs in or pull them out</title></circle>`;
    }
    for (const [hx, hy] of HANDLES) {
      const cur = resizeCursor(hx, hy, fu.rot);
      s += `<rect class="rs-handle" x="${hx * hw - k / 2}" y="${hy * hd - k / 2}" width="${k}" height="${k}" rx="${px(2)}" style="cursor:${cur}"/>`;
    }
    return s + '</g>';
  }

  /** A point's distance along the item's own y axis (towards its front). */
  private localY(fu: Furniture, p: Pt): number {
    const a = (fu.rot * Math.PI) / 180;
    return -(p.x - fu.x) * Math.sin(a) + (p.y - fu.y) * Math.cos(a);
  }

  /** Which furniture handle (if any) is under the pointer. */
  private hitHandle(fu: Furniture, p: Pt): { hx: number; hy: number } | 'rotate' | 'chairs' | null {
    const a = (-fu.rot * Math.PI) / 180;
    const dx = p.x - fu.x, dy = p.y - fu.y;
    const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    const tol = 9 / this.s;
    if (Math.hypot(lx, ly - (-fu.d / 2 - 26 / this.s)) < tol * 1.2) return 'rotate';
    if (hasChairs(fu.kind) && Math.hypot(lx - chairGripX(fu), ly - (fu.d / 2 + chairGapOf(fu) + CHAIR_GRIP)) < tol * 1.2) return 'chairs';
    for (const [hx, hy] of HANDLES) if (Math.abs(lx - hx * fu.w / 2) < tol && Math.abs(ly - hy * fu.d / 2) < tol) return { hx, hy };
    return null;
  }

  private furnitureDims(fu: Furniture): string {
    return this.label(`${fu.w.toFixed(2)} × ${fu.d.toFixed(2)} m`, fu.x, fu.y + Math.max(fu.w, fu.d) / 2 + 22 / this.s);
  }

  /** Why the point lands where it does: dashed lines to the corners it lines up with, and
   *  how far along a wall it sits. */
  private guideLines(g: SnapResult): string {
    const px = (v: number) => v / this.s;
    let s = '';
    for (const { from, to } of g.guides) {
      // a little past the point, so the line shows beside the wall being drawn
      const L = dist(from, to), k = L ? 1 + px(18) / L : 1;
      s += `<line class="guide" x1="${from.x}" y1="${from.y}" x2="${from.x + (to.x - from.x) * k}" y2="${from.y + (to.y - from.y) * k}"/>`;
      s += `<circle class="guide-pt" cx="${from.x}" cy="${from.y}" r="${px(3.5)}"/>`;
    }
    if (g.on && !this.draft.length) {
      const n = wallNormal(g.on as Wall), off = g.on.thickness / 2 + px(14);
      for (const end of [g.on.a, g.on.b]) {
        const L = dist(end, g.pt), m = lerp(end, g.pt, 0.5);
        if (px(56) < L) s += this.label(`${L.toFixed(2)} m`, m.x + n.x * off, m.y + n.y * off);
      }
    }
    return s;
  }

  private renderOverlay() {
    const px = (v: number) => v / this.s;
    const tool = store.ui.tool;
    let s = '';
    const pts = this.draft;
    const cur = this.cursor;
    const info = this.drag?.kind === 'vertex' || this.drag?.kind === 'roomVertex' || (isDrawing(tool) && cur) ? this.snapInfo : null;
    if (info) s += this.guideLines(info);
    if (this.drag?.kind === 'box' && this.drag.to) {
      const { start: a, to: b } = this.drag;
      s += `<rect class="select-box" x="${Math.min(a.x, b.x)}" y="${Math.min(a.y, b.y)}" width="${Math.abs(a.x - b.x)}" height="${Math.abs(a.y - b.y)}"/>`;
    }
    if (isDrawing(tool) && pts.length) {
      const all = cur ? [...pts, cur] : pts;
      if (tool === 'room' && all.length > 2) s += `<polygon class="draft-fill" points="${all.map((p) => `${p.x},${p.y}`).join(' ')}"/>`;
      s += `<polyline class="draft${tool === 'measure' || tool === 'calibrate' ? ' measure' : ''}" points="${all.map((p) => `${p.x},${p.y}`).join(' ')}" ${tool === 'wall' ? `stroke-width="${wallThickness()}"` : ''}/>`;
      for (const p of pts) s += `<circle class="draft-pt" cx="${p.x}" cy="${p.y}" r="${px(3.5)}"/>`;
      if (cur) {
        const last = pts[pts.length - 1];
        const L = dist(last, cur);
        const m = lerp(last, cur, 0.5);
        if (L > 0.005) s += this.label(`${L.toFixed(2)} m${info?.like ? ' · same length' : ''}`, m.x, m.y - px(16));
      }
    }
    if ((tool === 'door' || tool === 'window') && cur) {
      const hit = this.nearestWall(cur, 30);
      if (hit) {
        // exactly what a click would place
        const o = pickedOpening(store.floor, hit.w, cur, tool, 'ghost');
        if (o) s += `<g class="ghost-opening">${openingSvg(hit.w, o, true)}</g>`;
      }
    }
    if (tool === 'paint' && cur) {
      // what a click would paint, in its colour
      const at = this.paintAt(cur), fill = plainColor(toolOptions.paint);
      s += `<g class="paint-aim">${paintTargets(at.face, at.room).map((x) => faceBand(store.floor, x, `fill="${fill}" stroke-width="${px(1.5)}"`, px(3))).join('')}</g>`;
    }
    if (tool === 'furniture' && cur) {
      const def = DEF[store.ui.furnitureKind];
      if (def) {
        const ws = linesUp(def.kind) ? lineUp(store.floor, def, cur, placeReach(def)) : def.wall ? wallSnap(store.floor, cur, def.w, def.d) : def.against ? backToWall(store.floor, new WallStop(store.floor), { ...cur, w: def.w, d: def.d, rot: 0 }, true) : null;
        const at = ws ?? { x: cur.x, y: cur.y, rot: 0 };
        const sz = isBike(def.kind) ? bikeFootprint(def.kind, 'floor', store.ui.furnitureBikeId ?? undefined) : def;
        s += `<g class="fu ghost-fu" transform="translate(${at.x} ${at.y}) rotate(${at.rot})" style="--c:${defaultColor(def.kind)}">${this.ghost(def.kind, sz.w, sz.d, at.rot)}</g>`;
      }
    }
    if (info?.like) s += `<line class="guide-like" x1="${info.like.a.x}" y1="${info.like.a.y}" x2="${info.like.b.x}" y2="${info.like.b.y}"/>`;
    if (info?.kind) {
      const p = info.pt;
      s += `<circle class="snap ${info.kind}" cx="${p.x}" cy="${p.y}" r="${px(6)}"/>`;
      if (info.kind === 'mid') s += this.label('Middle', p.x, p.y + px(20));
    }
    this.gOverlay.innerHTML = s;
  }

  // ------------------------------------------------------------ hit testing

  private nearestWall(p: Pt, pxTol: number): { w: Wall; t: number; pt: Pt; d: number } | null {
    let best: { w: Wall; t: number; pt: Pt; d: number } | null = null;
    for (const w of store.floor.walls) {
      const pr = projectOnSegment(p, w.a, w.b);
      const lim = w.thickness / 2 + pxTol / this.s;
      if (pr.d <= lim && (!best || pr.d < best.d)) best = { w, ...pr };
    }
    return best;
  }

  /** The side of a wall, and the room, at a point. */
  private paintAt(p: Pt) {
    const f = store.floor;
    return { face: faceNear(f, p, 26 / this.s), room: f.rooms.find((r) => r.poly.length > 2 && pointInPoly(p, r.poly)) ?? null };
  }

  /** The pieces at a point, the one on top first. */
  private furnitureAt(p: Pt): Furniture[] {
    return stacked(store.floor.furniture).reverse().filter((fu) => {
      if (!store.ui.showFurniture && !isStructure(fu.kind)) return false;
      if (standsOn(fu.kind) && !(store.ui.selection?.type === 'furniture' && store.ui.selection.id === fu.id) && outOfSight(store.floor, fu)) return false;
      const a = (-fu.rot * Math.PI) / 180;
      const dx = p.x - fu.x, dy = p.y - fu.y;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) > fu.w / 2 || Math.abs(ly) > fu.d / 2) return false;
      // the floor in the inner corner of an L is free
      const shape = footprint(fu.kind, fu.w, fu.d);
      return !shape || pointInPoly({ x: lx, y: ly }, shape);
    });
  }

  private hitOpening(p: Pt): Opening | null {
    const f = store.floor;
    for (const o of f.openings) {
      const w = f.walls.find((x) => x.id === o.wallId);
      if (!w || hiddenOpening(w, o)) continue;
      const L = wallLen(w);
      const pr = projectOnSegment(p, w.a, w.b);
      if (pr.d <= w.thickness / 2 + 4 / this.s && Math.abs(pr.t * L - o.t * L) <= o.width / 2) return o;
      // a door can also be picked up by its open leaf
      const d = wallDir(w), n = wallNormal(w), side = o.side ?? 1;
      const x = (p.x - w.a.x) * d.x + (p.y - w.a.y) * d.y, y = ((p.x - w.a.x) * n.x + (p.y - w.a.y) * n.y) * side - w.thickness / 2;
      for (const l of doorLeaves(w, o)) if (y > 0 && y < l.width && Math.abs(x - l.x - l.dir * LEAF / 2) < LEAF / 2 + 4 / this.s) return o;
    }
    return null;
  }

  /** Where a point being drawn or dragged lands (guides.ts). `moving` is what is being dragged, if anything. */
  private snapPoint(p: Pt, from: Pt | null, free: boolean, moving: { walls?: Wall[]; fixed?: Pt[]; corner?: Pt } = {}): Pt {
    const f = store.floor;
    const tool = store.ui.tool;
    const draft = this.draft;
    const px = 1 / this.s;
    const thickness = wallThickness();
    const walls: Seg[] = f.walls.filter((w) => !moving.walls?.includes(w));
    if (tool === 'wall') for (let i = 1; i < draft.length; i++) walls.push({ a: draft[i - 1], b: draft[i], thickness });
    const ends = walls.flatMap((w) => [w.a, w.b]);
    const rooms = f.rooms.flatMap((r) => r.poly).filter((q) => q !== moving.corner);
    const below = store.project.floors[store.ui.floorIndex - 1]?.walls.flatMap((w) => [w.a, w.b]) ?? [];
    const outline = tool === 'room' || !!moving.corner;
    const own = tool === 'measure' || tool === 'calibrate' ? [] : draft;
    this.snapInfo = snapDrawing({
      p, from, free, px, walls,
      // walls go to the corners of walls first, room outlines to whichever corner is nearest
      corners: outline ? [[...own, ...ends, ...rooms], below] : [[...own, ...ends], rooms, below],
      // calibrating follows the picture underneath, not the walls
      align: tool === 'calibrate' ? [] : [...own, ...ends, ...(outline ? rooms : []), ...(moving.fixed ?? []), ...below],
      sameLength: tool === 'wall',
      step: this.s > 120 ? 0.01 : this.s > 40 ? 0.05 : 0.1,
    });
    return { ...this.snapInfo.pt };
  }

  /** Whether the pointer is still where the last point was placed. */
  private atLastPress(e: PointerEvent): boolean {
    const q = this.lastPress;
    return !!q && this.draft.length > 0 && Math.hypot(e.clientX - q.x, e.clientY - q.y) < (e.pointerType === 'touch' ? 16 : 5);
  }

  /** Move the free end of what is being drawn to the pointer. */
  private aim(e: PointerEvent) {
    const last = this.draft[this.draft.length - 1] ?? null;
    if (last && this.atLastPress(e)) { this.cursor = { ...last }; this.snapInfo = null; }
    else this.cursor = this.snapPoint(this.toWorld(e.clientX, e.clientY), last, e.shiftKey || e.altKey);
    this.renderOverlay();
  }

  /** Place a point of what is being drawn. */
  private drawPoint(e: PointerEvent) {
    const tool = store.ui.tool;
    const draft = this.draft;
    const last = draft[draft.length - 1] ?? null;
    if (last && this.atLastPress(e)) {
      // a second press on the same spot finishes, whatever the point had snapped to
      if (tool === 'wall' || (tool === 'room' && draft.length > 2)) this.finishDraft();
      return;
    }
    const q = this.snapPoint(this.toWorld(e.clientX, e.clientY), last, e.shiftKey || e.altKey);
    const closes = draft.length > 2 && dist(q, draft[0]) < 1e-6;
    if (tool === 'room' && closes) { this.finishDraft(); return; }
    if (last && dist(last, q) < 0.02) { if (tool === 'wall') this.finishDraft(); return; }
    draft.push(q);
    this.lastPress = { x: e.clientX, y: e.clientY };
    // back at the first point: the outline is closed
    if ((tool === 'wall' && closes) || ((tool === 'measure' || tool === 'calibrate') && draft.length === 2)) this.finishDraft();
    this.render();
    this.onStep?.();
  }

  // ------------------------------------------------------------ events

  private bind() {
    const svg = this.svg;
    svg.addEventListener('wheel', (e) => {
      // shown inside another page: plain scrolling scrolls that page; pinch or Ctrl + scroll zooms
      if (store.readOnly && !e.ctrlKey) { embedHint(); return; }
      e.preventDefault();
      if (e.ctrlKey || Math.abs(e.deltaY) > 0 && !e.shiftKey && Math.abs(e.deltaX) < Math.abs(e.deltaY) * 0.5 && e.deltaMode === 0 && Math.abs(e.deltaY) >= 4) {
        this.zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX, e.clientY);
      } else {
        this.tx -= e.deltaX; this.ty -= e.deltaY; this.render();
      }
    }, { passive: false });

    svg.addEventListener('pointerdown', (e) => this.onDown(e));
    svg.addEventListener('pointermove', (e) => this.onMove(e));
    svg.addEventListener('pointerup', (e) => this.onUp(e));
    svg.addEventListener('pointercancel', () => { this.dropBox(); if (this.touchDrawing) { this.touchDrawing = false; this.cursor = null; this.renderOverlay(); } });
    // on a Mac, Ctrl + click also asks for the menu
    svg.addEventListener('contextmenu', (e) => { if (e.ctrlKey && !store.readOnly) e.preventDefault(); });
    svg.addEventListener('dblclick', (e) => this.onDbl(e));
    // drag & drop from the furniture catalogue
    svg.addEventListener('dragover', (e) => {
      if (!e.dataTransfer?.types.includes('application/x-fp-kind')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    });
    svg.addEventListener('drop', (e) => {
      const kind = e.dataTransfer?.getData('application/x-fp-kind');
      if (!kind) return;
      e.preventDefault();
      this.placeFurniture(kind, e.dataTransfer?.getData('application/x-fp-bike') || undefined, this.toWorld(e.clientX, e.clientY));
    });
    svg.addEventListener('pointerleave', () => { this.cursor = null; this.renderOverlay(); });
    window.addEventListener('keydown', (e) => { if (e.code === 'Space' && !isTyping(e)) { this.spaceDown = true; svg.style.cursor = 'grab'; } });
    window.addEventListener('keyup', (e) => { if (e.code === 'Space') { this.spaceDown = false; svg.style.cursor = ''; } });
  }

  private onDown(e: PointerEvent) {
    const p = this.toWorld(e.clientX, e.clientY);
    const tool = store.ui.tool;
    this.svg.setPointerCapture(e.pointerId);
    if (e.button === 1 || e.button === 2 || this.spaceDown || tool === 'pan' || store.readOnly) {
      this.drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, tx: this.tx, ty: this.ty };
      return;
    }
    const f = store.floor;
    switch (tool) {
      case 'select':
      case 'area': return this.selectDown(p, e);
      case 'wall':
      case 'room':
      case 'measure':
      case 'calibrate':
        // with a finger there is no pointer to aim with first: slide to aim, lift to place
        if (e.pointerType === 'touch') { this.touchDrawing = true; this.aim(e); } else this.drawPoint(e);
        return;
      case 'roomfill': {
        const poly = roomAtPoint(f, p);
        if (!poly) { toast('No enclosed area here – close the walls first, or draw the room with the Room tool.'); return; }
        void this.addRoom(poly);
        return;
      }
      case 'door':
      case 'window': {
        const hit = this.nearestWall(p, 30);
        if (!hit) { toast('Click on a wall to place an opening.'); return; }
        if (hit.w.rail && tool === 'window') { toast('A railing has no windows. Pick a wall.'); return; }
        const o = pickedOpening(f, hit.w, p, tool, uid('o'));
        if (!o) { toast(`No space for a ${tool} on this wall.`); return; }
        store.mutate(() => { f.openings.push(o); store.ui.selection = { type: 'opening', id: o.id }; });
        return;
      }
      case 'paint': {
        const at = this.paintAt(p);
        paintClick(at.face, at.room);
        return;
      }
      case 'furniture':
        this.placeFurniture(store.ui.furnitureKind, store.ui.furnitureBikeId ?? undefined, p);
        return;
    }
  }

  /** Add a catalogue item at a plan point (click with the furniture tool, or drop from the panel). */
  placeFurniture(kind: string, bikeId: string | undefined, p: Pt) {
    const f = store.floor;
    const def = DEF[kind];
    if (!def) return;
    const item: Furniture = { id: uid('f'), kind: def.kind, x: snap(p.x, def.onTop ? 0.01 : 0.05), y: snap(p.y, def.onTop ? 0.01 : 0.05), w: def.w, d: def.d, rot: 0 };
    if (isBike(def.kind)) {
      const mb = myBike(bikeId);
      item.mount = 'floor';
      if (mb) { item.bikeId = mb.id; item.name = mb.name; item.color = mb.color; }
      Object.assign(item, bikeFootprint(def.kind, 'floor', item.bikeId));
    }
    const ws = linesUp(def.kind) ? lineUp(f, def, p, placeReach(def)) : def.wall ? wallSnap(f, p, item.w, item.d) : def.against ? backToWall(f, new WallStop(f), { ...item, x: p.x, y: p.y }, true) : null;
    if (ws) Object.assign(item, ws);
    noteUsed(def.kind, item.bikeId);
    store.mutate(() => { f.furniture.push(item); putDown(f, item); store.ui.selection = { type: 'furniture', id: item.id }; store.ui.tool = 'select'; }, 'tool');
  }

  private selectDown(p: Pt, e: PointerEvent) {
    const f = store.floor;
    const sel = store.ui.selection;
    const tol = 8 / this.s;
    // Handles of the current selection
    if (sel?.type === 'wall') {
      const w = f.walls.find((x) => x.id === sel.id);
      if (w) for (const end of ['a', 'b'] as const) {
        if (dist(p, w[end]) < tol) {
          const q = w[end];
          const points = f.walls.flatMap((o) => (['a', 'b'] as const).filter((k) => dist(o[k], q) < 1e-3).map((k) => ({ w: o, end: k })));
          store.checkpoint();
          this.drag = { kind: 'vertex', points, move: new WallMove(f, points), before: copyWalls(f), moved: false };
          return;
        }
      }
    }
    if (sel?.type === 'opening') {
      const o = f.openings.find((x) => x.id === sel.id), w = o && f.walls.find((x) => x.id === o.wallId);
      if (o && w) {
        // a finger needs more room; a narrow one keeps its middle for moving it
        const reach = Math.min((e.pointerType === 'touch' ? 16 : 8) / this.s, o.width * 0.3);
        const ds = openingEnds(w, o).map((q) => dist(p, q)), i = ds[0] <= ds[1] ? 0 : 1;
        if (ds[i] < reach) {
          store.checkpoint();
          this.drag = { kind: 'openingEnd', id: o.id, start: p, resize: new OpeningResize(f, o, i ? 'b' : 'a', p), moved: false };
          return;
        }
      }
    }
    if (sel?.type === 'furniture') {
      const fu = f.furniture.find((x) => x.id === sel.id);
      const h = fu && this.hitHandle(fu, p);
      if (fu && h) {
        store.checkpoint();
        this.drag = h === 'rotate'
          ? { kind: 'fuRotate', id: fu.id, moved: false }
          : h === 'chairs'
          ? { kind: 'fuChairs', id: fu.id, off: this.localY(fu, p) - (fu.d / 2 + chairGapOf(fu)), moved: false }
          : { kind: 'fuResize', id: fu.id, hx: h.hx, hy: h.hy, orig: { x: fu.x, y: fu.y, w: fu.w, d: fu.d, rot: fu.rot }, moved: false };
        return;
      }
    }
    if (sel?.type === 'room') {
      const r = f.rooms.find((x) => x.id === sel.id);
      if (r) {
        const idx = r.poly.findIndex((q) => dist(q, p) < tol);
        if (idx >= 0) { store.checkpoint(); this.drag = { kind: 'roomVertex', roomId: r.id, index: idx, orig: [...r.poly], moved: false }; return; }
        const more = (e.pointerType === 'touch' ? 9 : 2) / this.s;
        const grip = this.roomGrips(r).find((g) => { const d = { x: p.x - g.at.x, y: p.y - g.at.y }; return Math.abs(d.x * g.n.x + d.y * g.n.y) < 5 / this.s + more && Math.abs(d.y * g.n.x - d.x * g.n.y) < 15 / this.s + more; });
        if (grip) { store.checkpoint(); this.drag = { kind: 'roomSide', roomId: r.id, m: grip.m, end: grip.end, start: p, from: structuredClone(store.project.floors.map(({ underlay: _, ...x }) => x)), size: grip.m.size, moved: false }; return; }
        const dim = this.roomDims(r, this.nameTags.map((x) => x.box)).find(({ box }) => inside(box, p, more));
        if (dim) { this.drag = { kind: 'dim', roomId: r.id, key: dim.m.key, start: p }; return; }
      }
    }
    if (this.severalDown(p, e)) return;
    // a room's name lies on top of the furniture: clicking it takes the room
    const named = this.nameTags.find((t) => inside(t.box, p));
    if (named && !(sel?.type === 'furniture' && this.furnitureAt(p).some((k) => k.id === sel.id))) {
      store.setUI({ selection: { type: 'room', id: named.id } }, 'select');
      this.drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, tx: this.tx, ty: this.ty };
      return;
    }
    const o = this.furnitureAt(p).some((k) => isColumn(k.kind)) ? null : this.hitOpening(p);
    if (o) {
      store.checkpoint();
      store.setUI({ selection: { type: 'opening', id: o.id } }, 'select');
      this.drag = { kind: 'opening', id: o.id, start: p, move: new OpeningMove(f, o, p), moved: false };
      return;
    }
    // the selected piece can be dragged from any part of it, also from under a table; a second click there without
    // moving selects the next piece below (onUp)
    const pile = this.furnitureAt(p), cur = pile.findIndex((k) => store.ui.selection?.type === 'furniture' && store.ui.selection.id === k.id);
    const fu = pile[Math.max(0, cur)];
    if (fu && !(fu.kind.startsWith('rug') && this.nearestWall(p, 4))) {
      store.checkpoint();
      store.setUI({ selection: { type: 'furniture', id: fu.id } }, 'select');
      this.drag = { kind: 'furniture', id: fu.id, off: { x: p.x - fu.x, y: p.y - fu.y }, moved: false, shown: cur >= 0 ? shownAt(fu, f.height, p) : -1, next: cur >= 0 && pile.length > 1 ? pile[(cur + 1) % pile.length].id : undefined };
      return;
    }
    const hw = this.nearestWall(p, 3);
    if (hw) {
      const w = hw.w;
      const linked: { w: Wall; end: 'a' | 'b'; orig: Pt }[] = [];
      for (const other of f.walls) {
        if (other === w) continue;
        for (const end of ['a', 'b'] as const) {
          if (dist(other[end], w.a) < 1e-3 || dist(other[end], w.b) < 1e-3) linked.push({ w: other, end, orig: { ...other[end] } });
        }
      }
      store.checkpoint();
      store.setUI({ selection: { type: 'wall', id: w.id } }, 'select');
      this.drag = { kind: 'wall', id: w.id, start: p, orig: { a: { ...w.a }, b: { ...w.b } }, linked, move: new WallMove(f, [{ w, end: 'a' }, { w, end: 'b' }, ...linked]), before: copyWalls(f), moved: false };
      return;
    }
    const well = this.wellAt(p), room = [...f.rooms].reverse().find((r) => pointInPoly(p, r.poly));
    if (well) {
      // the drawing is made again on the first press, so the browser does not see a double click here
      const now = performance.now(), again = this.lastWell?.id === well.stairs.id && now - this.lastWell.at < 500;
      this.lastWell = again ? null : { id: well.stairs.id, at: now };
      if (again) { store.setUI({ floorIndex: store.ui.floorIndex - 1, selection: { type: 'furniture', id: well.stairs.id } }, 'floor'); return; }
      toast(`These stairs stand on “${well.from.name}”. Double-click to go to them.`);
    }
    if (room) { store.setUI({ selection: { type: 'room', id: room.id } }, 'select'); }
    else if (e.altKey && f.underlay) {
      store.checkpoint();
      this.drag = { kind: 'underlay', start: p, orig: { x: f.underlay.x, y: f.underlay.y }, moved: false };
      return;
    } else store.setUI({ selection: null }, 'select');
    this.drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, tx: this.tx, ty: this.ty };
  }

  /** What a click at a point selects; of pieces on top of each other, one that is in `prefer`. */
  private refAt(p: Pt, prefer: Ref[] = []): Ref | null {
    const pile = this.furnitureAt(p), o = pile.some((k) => isColumn(k.kind)) ? null : this.hitOpening(p);
    if (o) return { type: 'opening', id: o.id };
    const refs = pile.map((k): Ref => ({ type: 'furniture', id: k.id })), at = Math.max(0, refs.findIndex((r) => hasRef(prefer, r)));
    if (refs[at] && !(pile[at].kind.startsWith('rug') && this.nearestWall(p, 4))) return refs[at];
    const w = this.nearestWall(p, 3)?.w;
    if (w) return { type: 'wall', id: w.id };
    const room = [...store.floor.rooms].reverse().find((r) => pointInPoly(p, r.poly));
    return room ? { type: 'room', id: room.id } : null;
  }

  /** Shift, Ctrl or ⌘ + click adds to the selection or takes out of it, and draws a box when dragged; the Select area
   *  tool does the same without a key. Pressing on one of several selected things moves them all. */
  private severalDown(p: Pt, e: PointerEvent): boolean {
    const items = itemsOf(store.ui.selection), area = store.ui.tool === 'area', add = area || e.shiftKey || e.ctrlKey || e.metaKey;
    if (!add && items.length < 2) return false;
    const held = this.refAt(p, items);
    // with a key or the tool, the floor of a selected room is a place to start a box
    if (held && hasRef(items, held) && !(add && held.type === 'room')) {
      const move = new GroupMove(store.floor, items);
      if (move.canMove) {
        store.checkpoint();
        this.drag = { kind: 'group', start: p, hit: held, move, before: copyWalls(store.floor), click: add ? 'toggle' : 'only', moved: false };
        return true;
      }
    }
    if (!add) return false;
    this.drag = { kind: 'box', start: p, to: null, hit: this.refAt(p), base: items, items };
    return true;
  }

  /** Stop drawing a box, and select nothing new. */
  private dropBox(): boolean {
    if (this.drag?.kind !== 'box') return false;
    this.drag = null;
    this.render();
    return true;
  }

  private onMove(e: PointerEvent) {
    const p = this.toWorld(e.clientX, e.clientY);
    const tool = store.ui.tool;
    const d = this.drag;
    const f = store.floor;
    if (d) {
      switch (d.kind) {
        case 'pan':
          this.tx = d.tx + e.clientX - d.sx; this.ty = d.ty + e.clientY - d.sy; this.render(); return;
        case 'furniture': {
          const fu = f.furniture.find((x) => x.id === d.id);
          if (!fu) return;
          d.riders ??= new Riders(f, fu);
          const step = e.shiftKey ? 0.001 : standsOn(fu.kind) ? 0.01 : 0.05, to = { x: snap(p.x - d.off.x, step), y: snap(p.y - d.off.y, step) };
          // walls stop the item (hold Alt to pass through)
          if (e.altKey) { fu.x = to.x; fu.y = to.y; this.blocked = null; }
          else this.blocked = moveItem((d.stop ??= new WallStop(f)), fu, to) ? fu.id : null;
          // kitchen units go against the wall and each other, a wall-facing table against the wall (Shift or Alt: free)
          const row = e.altKey || e.shiftKey ? null : linesUp(fu.kind) ? lineUp(f, fu, fu, 0.3) : DEF[fu.kind]?.against ? backToWall(f, (d.stop ??= new WallStop(f)), fu) : null;
          if (row) { Object.assign(fu, row); this.blocked = null; }
          d.riders.follow(); settle(f, fu);
          d.moved = true; store.changed('drag'); return;
        }
        case 'fuResize': {
          const fu = f.furniture.find((x) => x.id === d.id);
          if (!fu) return;
          const o = d.orig, a = (o.rot * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
          // pointer in the item's own frame (before the drag)
          const dx = p.x - o.x, dy = p.y - o.y;
          const lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
          const step = e.shiftKey ? 0.005 : 0.05;
          let cx = 0, cy = 0, w = o.w, dd = o.d;
          if (d.hx) { const fixed = -d.hx * o.w / 2; w = Math.max(0.1, snap((lx - fixed) * d.hx, step)); cx = fixed + d.hx * w / 2; }
          if (d.hy) { const fixed = -d.hy * o.d / 2; dd = Math.max(0.1, snap((ly - fixed) * d.hy, step)); cy = fixed + d.hy * dd / 2; }
          let next = { x: o.x + cx * ca - cy * sa, y: o.y + cx * sa + cy * ca, w, d: dd, rot: o.rot };
          this.blocked = null;
          if (!e.altKey && wallsStop(fu)) {
            const r = (d.stop ??= new WallStop(f)).resize({ x: fu.x, y: fu.y, w: fu.w, d: fu.d, rot: fu.rot }, next);
            next = r.box; if (r.blocked) this.blocked = fu.id;
          }
          d.riders ??= new Riders(f, fu);
          fu.w = +next.w.toFixed(3); fu.d = +next.d.toFixed(3);
          fu.x = +next.x.toFixed(4); fu.y = +next.y.toFixed(4);
          d.riders.follow();
          d.moved = true; store.changed('drag'); return;
        }
        case 'fuChairs': {
          const fu = f.furniture.find((x) => x.id === d.id);
          if (!fu) return;
          const step = e.shiftKey ? 0.01 : 0.05;
          const g = snap(this.localY(fu, p) - d.off - fu.d / 2, step);
          fu.chairGap = +Math.max(CHAIR_GAP_RANGE.min, Math.min(CHAIR_GAP_RANGE.max, g)).toFixed(2);
          d.moved = true; store.changed('drag'); return;
        }
        case 'fuRotate': {
          const fu = f.furniture.find((x) => x.id === d.id);
          if (!fu) return;
          const deg = (Math.atan2(p.x - fu.x, -(p.y - fu.y)) * 180) / Math.PI;
          withRiders(f, fu, () => { fu.rot = ((Math.round(deg / (e.shiftKey ? 1 : 15)) * (e.shiftKey ? 1 : 15)) + 360) % 360; });
          d.moved = true; store.changed('drag'); return;
        }
        case 'wall': {
          const w = f.walls.find((x) => x.id === d.id);
          if (!w) return;
          let dx = p.x - d.start.x, dy = p.y - d.start.y;
          // Constrain to wall normal
          const n = wallNormal({ ...w, a: d.orig.a, b: d.orig.b });
          const k = dx * n.x + dy * n.y;
          dx = snap(n.x * k, 0.01); dy = snap(n.y * k, 0.01);
          w.a = { x: d.orig.a.x + dx, y: d.orig.a.y + dy }; w.b = { x: d.orig.b.x + dx, y: d.orig.b.y + dy };
          for (const l of d.linked) l.w[l.end] = { x: l.orig.x + dx, y: l.orig.y + dy };
          d.move.follow();
          d.moved = true; store.changed('drag'); return;
        }
        case 'vertex': {
          const moving = d.points.map((x) => x.w);
          const q = this.snapPoint(p, null, e.shiftKey, { walls: moving, fixed: d.points.map((x) => x.w[x.end === 'a' ? 'b' : 'a']) });
          for (const pt of d.points) pt.w[pt.end] = { ...q };
          d.move.follow();
          d.moved = true; store.changed('drag'); return;
        }
        case 'roomVertex': {
          const r = f.rooms.find((x) => x.id === d.roomId);
          if (!r) return;
          r.poly[d.index] = this.snapPoint(p, null, e.shiftKey, { corner: r.poly[d.index] });
          d.moved = true; store.changed('drag'); return;
        }
        case 'dim': return;
        case 'roomSide': {
          if (!d.moved && dist(p, d.start) < 3 / this.s) return;
          const step = e.shiftKey ? 0.01 : 0.05, by = ((p.x - d.start.x) * d.m.u.x + (p.y - d.start.y) * d.m.u.y) * (d.end === 'hi' ? 1 : -1);
          const size = +snap(d.m.size + by, step).toFixed(4), r = d.from[store.ui.floorIndex]?.rooms.find((x) => x.id === d.roomId);
          if (size === d.size || !r) return;
          const res = resizeRoom(d.from, store.ui.floorIndex, d.roomId, d.m.key, size, sizeOptions(r, d.m, d.end));
          // as far as it goes: something is in the way
          if (!res.ok) { if (this.refused !== res.why) toast(this.refused = res.why); return; }
          this.refused = '';
          putFloors(res.floors);
          d.size = size; d.moved = true; store.changed('drag'); return;
        }
        case 'openingEnd': {
          if (!d.moved && dist(p, d.start) < 3 / this.s) return;
          d.resize.to(p, e.shiftKey ? 0.01 : 0.05);
          d.moved = true; store.changed('drag'); return;
        }
        case 'opening': {
          // a click with a shaky hand only selects it
          if (!d.moved && dist(p, d.start) < 3 / this.s) return;
          d.move.to(p, 14 / this.s, e.shiftKey ? 0.01 : 0.05);
          d.moved = true; store.changed('drag'); return;
        }
        case 'group': {
          if (!d.moved && dist(p, d.start) < 3 / this.s) return;
          // walls move by the centimetre, furniture in the same steps as a single piece
          const step = d.move.hasWalls ? 0.01 : e.shiftKey ? 0.001 : 0.05, o = d.move.from(d.hit.id) ?? { x: 0, y: 0 };
          const by = d.move.hasWalls ? { x: snap(p.x - d.start.x, step), y: snap(p.y - d.start.y, step) } : { x: snap(o.x + p.x - d.start.x, step) - o.x, y: snap(o.y + p.y - d.start.y, step) - o.y };
          this.blocked = d.move.to(by, e.altKey);
          d.moved = true; store.changed('drag'); return;
        }
        case 'box': {
          if (!d.to && dist(p, d.start) < 4 / this.s) return;
          d.to = p;
          const items = [...d.base, ...inBox(f, d.start, p, store.ui.showFurniture).filter((r) => !hasRef(d.base, r))];
          const same = items.length === d.items.length && items.every((r) => hasRef(d.items, r));
          d.items = items;
          if (same) this.renderOverlay(); else this.render();
          return;
        }
        case 'underlay': {
          if (!f.underlay) return;
          f.underlay.x = d.orig.x + p.x - d.start.x; f.underlay.y = d.orig.y + p.y - d.start.y;
          d.moved = true; store.changed('drag'); return;
        }
      }
    }
    if (isDrawing(tool)) {
      this.aim(e);
    } else if (tool === 'door' || tool === 'window' || tool === 'furniture' || (tool === 'paint' && e.pointerType !== 'touch')) {
      this.cursor = p; this.renderOverlay();
    }
  }

  private onUp(e: PointerEvent) {
    this.svg.releasePointerCapture?.(e.pointerId);
    if (this.touchDrawing) {
      this.touchDrawing = false;
      if (isDrawing(store.ui.tool)) { this.drawPoint(e); this.cursor = null; this.renderOverlay(); }
      return;
    }
    const d = this.drag;
    this.drag = null;
    if (d?.kind === 'vertex' || d?.kind === 'roomVertex') { this.snapInfo = null; this.renderOverlay(); }
    if (this.blocked) { this.blocked = null; this.render(); }
    if (d?.kind === 'dim') {
      if (dist(this.toWorld(e.clientX, e.clientY), d.start) < 6 / this.s) this.onDim?.(d.roomId, d.key, { x: d.start.x * this.s + this.tx, y: d.start.y * this.s + this.ty });
      return;
    }
    if (d?.kind === 'box') {
      const items = d.to ? d.items : d.hit ? toggled(d.base, d.hit) : d.base;
      store.setUI({ selection: selectionOf(items) }, 'select');
      return;
    }
    if (d && d.kind !== 'pan' && 'moved' in d && !d.moved) {
      // nothing changed – drop the checkpoint we created
      store.undoDiscard();
      if (d.kind === 'group') store.setUI({ selection: selectionOf(d.click === 'only' ? [d.hit] : toggled(itemsOf(store.ui.selection), d.hit)) }, 'select');
      const held = d.kind === 'furniture' && d.shown !== undefined && d.shown >= 0 && !store.readOnly && store.floor.furniture.find((x) => x.id === d.id);
      if (held) selectShown(held, (d as { shown: number }).shown); // a second click on something that stands on it takes that
      else if (d.kind === 'furniture' && d.next) store.setUI({ selection: { type: 'furniture', id: d.next } }, 'select');
    } else if (d && d.kind !== 'pan') {
      const put = d.kind === 'furniture' && store.floor.furniture.find((x) => x.id === d.id);
      if (put) putDown(store.floor, put);
      // a wall pulled up to another one can close a room too
      if (d.kind === 'vertex' || d.kind === 'wall' || (d.kind === 'group' && d.move.hasWalls)) this.closeRooms(d.before);
      if (d.kind === 'group') d.move.drop();
      store.changed('project');
    }
  }

  /** Why a side could not be dragged further, so that it is said once. */
  private refused = '';
  /** The opening last pressed, and when (ms). */
  private lastWell: { id: string; at: number } | null = null;

  /** The opening of stairs from the floor below at a point, unless something stands over it. */
  private wellAt(p: Pt): Well | undefined {
    return this.furnitureAt(p).length ? undefined : wellsOf(store.floor).find((w) => pointInPoly(p, w.poly));
  }

  private onDbl(_e: MouseEvent) {
    if (store.ui.tool === 'wall' || store.ui.tool === 'room') this.finishDraft();
  }

  cancelDraft() { this.dropBox(); this.draft = []; this.cursor = null; this.snapInfo = null; this.lastPress = null; this.touchDrawing = false; this.render(); this.onStep?.(); }

  /** Take back the last point of what is being drawn. */
  dropPoint() { this.draft.pop(); this.lastPress = null; this.snapInfo = null; this.renderOverlay(); this.onStep?.(); }

  /** Show the preview again, after a choice for the tool. */
  redraw() { this.renderOverlay(); }

  finishDraft() {
    const tool = store.ui.tool;
    const pts = dedupe(this.draft);
    this.draft = [];
    const f = store.floor;
    if (tool === 'wall' && pts.length >= 2) {
      const before = copyWalls(f);
      store.mutate(() => {
        for (let i = 0; i < pts.length - 1; i++) {
          f.walls.push(newWall(pts[i], pts[i + 1]));
        }
        splitAtJunctions(f);
        const made = this.closeRooms(before, toolOptions.wall === 'rail');
        // its panel is where it gets its name
        if (made.length) store.ui.selection = { type: 'room', id: made[0].id };
      });
    } else if (tool === 'room' && pts.length >= 3) {
      void this.addRoom(pts);
    } else if (tool === 'measure' && pts.length === 2) {
      this.measured = dist(pts[0], pts[1]);
    } else if (tool === 'calibrate' && pts.length === 2) {
      void this.calibrate(pts[0], pts[1]);
    }
    this.render();
    this.onStep?.();
  }

  /** Move everything that is selected by a step. */
  nudge(dx: number, dy: number) {
    const f = store.floor, move = new GroupMove(f, itemsOf(store.ui.selection));
    if (!move.canMove) return;
    const before = copyWalls(f);
    store.mutate(() => { move.to({ x: dx, y: dy }, true); move.drop(); if (move.hasWalls) this.closeRooms(before); });
  }

  /** Add the rooms that the walls close in now and did not `before`. */
  private closeRooms(before: Wall[], rail = false): Room[] {
    const made = roomsFromWalls(store.floor, before, rail);
    if (made.length) toast(made.length === 1 ? `${made[0].name} added. ${store.ui.tool === 'select' ? 'Click in it' : 'Use the panel on the right'} to name it.` : `${made.length} rooms added: ${made.map((r) => r.name).join(', ')}.`);
    return made;
  }

  /** Ask for the new room's name and add it. */
  private async addRoom(poly: Pt[]) {
    const id = store.floor.id;
    const name = await askName({ title: 'New room', label: 'Room name', value: 'Room', placeholder: 'e.g. Stue, Køkken, Værelse, Bad', ok: 'Add room' });
    const f = store.project.floors.find((x) => x.id === id);
    if (!name || !f) return;
    store.mutate(() => {
      const r = { id: uid('r'), name, type: roomTypeFromName(name), poly };
      f.rooms.push(r);
      store.ui.selection = { type: 'room', id: r.id };
    });
  }

  private async calibrate(a: Pt, b: Pt) {
    const id = store.floor.id;
    const measured = dist(a, b);
    const metres = (v: string) => parseFloat(v.replace(',', '.'));
    const ans = await ask({
      title: 'Set the scale', text: `The line measures ${measured.toFixed(3)} m now. How long is it really, for example by a dimension printed on the plan?`,
      label: 'Real length', unit: 'm', value: measured.toFixed(2), valid: (v) => metres(v) > 0, ok: 'Set scale',
      check: store.floor.walls.length ? { label: 'Also scale the walls, rooms and furniture positions', on: true } : undefined,
    });
    const f = store.project.floors.find((x) => x.id === id);
    if (!ans || !f || !(measured > 0)) return;
    const k = metres(ans.value) / measured;
    const scaleGeometry = ans.checked;
    store.mutate(() => {
      const sp = (p: Pt) => ({ x: a.x + (p.x - a.x) * k, y: a.y + (p.y - a.y) * k });
      if (f.underlay) {
        const tl = sp({ x: f.underlay.x, y: f.underlay.y });
        f.underlay.x = tl.x; f.underlay.y = tl.y; f.underlay.mpp *= k;
      }
      if (scaleGeometry) {
        for (const w of f.walls) { w.a = sp(w.a); w.b = sp(w.b); }
        for (const r of f.rooms) r.poly = r.poly.map(sp);
        for (const fu of f.furniture) { const q = sp(fu); fu.x = q.x; fu.y = q.y; }
      }
    });
    toast(`Scale calibrated (×${k.toFixed(3)}).`);
    store.setUI({ tool: 'select' }, 'tool');
  }

  setTool(t: Tool) {
    this.draft = []; this.cursor = null; this.snapInfo = null; this.lastPress = null; this.touchDrawing = false; this.measured = null;
    this.svg.dataset.tool = t;
    this.render();
  }
}

// ---------------------------------------------------------------- helpers

const HANDLES: [number, number][] = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];

/** The two ends of a door or window, on the middle line of its wall. */
const inside = (b: Box, p: Pt, more = 0) => p.x >= b.x - more && p.x <= b.x + b.w + more && p.y >= b.y - more && p.y <= b.y + b.h + more;

function openingEnds(w: Wall, o: Opening): [Pt, Pt] {
  const h = o.width / 2 / wallLen(w);
  return [lerp(w.a, w.b, o.t - h), lerp(w.a, w.b, o.t + h)];
}

/** Resize cursor that matches a handle's direction on screen, whatever the item's rotation. */
function resizeCursor(hx: number, hy: number, rot: number): string {
  const ang = ((Math.atan2(hy, hx) * 180) / Math.PI + rot + 360) % 180;
  const k = Math.round(ang / 45) % 4;
  return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][k];
}

/** Split walls where another wall's endpoint lands on them so joints stay editable. */
export function splitAtJunctions(f: Floor) {
  let changed = true, guard = 0;
  while (changed && guard++ < 50) {
    changed = false;
    for (const w of [...f.walls]) {
      for (const o of f.walls) {
        if (o === w) continue;
        for (const p of [o.a, o.b]) {
          const pr = projectOnSegment(p, w.a, w.b);
          const L = wallLen(w);
          if (pr.d < 0.01 && pr.t * L > 0.05 && (1 - pr.t) * L > 0.05) {
            const rest = splitWall(f, w, pr.t);
            w.b = { ...p }; rest.a = { ...p };
            changed = true;
            break;
          }
        }
        if (changed) break;
      }
      if (changed) break;
    }
  }
}

const copyWalls = (f: Floor): Wall[] => f.walls.map((w) => ({ ...w, a: { ...w.a }, b: { ...w.b } }));

function dedupe(pts: Pt[]): Pt[] {
  return pts.filter((p, i) => i === 0 || dist(p, pts[i - 1]) > 0.01);
}

const round = (p: Pt): Pt => ({ x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 });

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

/** Embed mode: a short hint that Ctrl + scroll zooms, shown when someone scrolls over the view. */
let hintTimer = 0;
export function embedHint() {
  const el = document.querySelector<HTMLElement>('.embed-zoom-hint');
  if (!el) return;
  el.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = window.setTimeout(() => el.classList.remove('show'), 1200);
}

export function isTyping(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}

let toastTimer = 0;
export function toast(msg: string, ms = 3200) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.append(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el!.classList.remove('show'), ms);
}

export { ACCENT };
