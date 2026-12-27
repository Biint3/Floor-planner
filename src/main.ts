import './style.css';
import { designerOpen, openDesigner } from './designer-ui';
import { KEEP_KINDS } from './autofurnish';
import { ROOM_TYPE_LABEL, roomTypeFromName } from './danish';
import { checkBikes } from './bikefit';
import { BIKE, BIKE_COLORS, BIKE_PRESETS, BIKES, bikeFootprint, defaultBikeZ, HOLDER_KIND, holderOf, holdersOf, isBike, isWallMount, MOUNT_LABEL, myBike, myBikes, reloadMyBikes, saveMyBikes, showMyBikes, specFor, type Holder, type MyBike } from './bikes';
import { isDressing, isLong } from './curtains';
import { bindDress, bindWindowRow, dressRows, windowRow } from './curtains-ui';
import { dressAt } from './windowfit';
import { hasMotif, hasOwnHeight, MOTIFS } from './homeware';
import { canMirror, mirror, mirrorGroup } from './mirror';
import { carried, isHob, placesFor, Riders, setSecretary, settle, stackMachines, standsOn, toRoom, unstackMachines, withRiders } from './surfaces';
import { isDryer, isMachine, machineOver, machineToPair, machineUnder } from './laundry';
import { bindThings, thingsPanel } from './things-ui';
import { duplicateThing, putDown } from './unpack';
import { chairsAlong, gather, loosen, looseChairs } from './chairs';
import { CATALOG, CHAIR_GAP, CHAIR_GAP_RANGE, chairGapOf, DEF, defaultColor, hasChairs, mirroredSvg, symbol2D } from './furniture';
import { areaFloor, FLOOR, FLOORS, floorOf, floorsReady, floorSwatch, type FloorKind } from './floors';
import { pbrReady } from './pbr';
import { currentLook, FRAMES, hasFrame, looksFor, sampleCss } from './looks';
import { nextWay, bindOpeningPanel, openingPanel, openingTitle } from './opening-ui';
import { planStyle, setPlanStyle } from './planstyle';
import { onSprites, sprite, spriteComing, spritesIdle, spritesChanged, spriteShadowSvg, spritesReady, spriteSvg, storedSpritesReady, facesFront } from './topview';
import { clearModels, importModelFiles, initModels, modelCount, modelInfo, removeModel, setModel, setModelYaw } from './models';
import { SLAB, bboxOf, polyMiddle } from './model';
import { wellsIn } from './stairwells';
import { COLUMN_TYPES, flightWidth, hasCorner, isBeam, isColumn, isFloorArea, isStairs, isStructure, isTerraceSteps, railSide, STAIR_TYPES, stairFacts, STEPS, structureSymbol, turns } from './structure';
import { isUnit, unitFront, unitWidths } from './units';
import { lineUp, linesUp, nextTo, setWidth } from './unitsnap';
import { goesInCorner, isCornerBench, isCornerSofa, isReadingBench, resizeInCorner, sofaShapeOf } from './corners';
import { CHAISE_SIDES, sofaShape } from './sofashape';
import { isAngled } from './wardrobes';
import { isTvMount, mountSnap, picturedOn, postOf, resizeTv, turnOnPost, TV_INCHES, tvHeight, tvWidth } from './tvmount';
import { wallSnap } from './wallsnap';
import { loadMyItems, showMyItems, type MyItem } from './myitems';
import { DEFAULT_SLOPE, defaultSlopeSide, headroom, lowArea } from './slopes';
import { openMyItemDialog } from './myitems-ui';
import { shopItem, soldSize } from './shops';
import { isTvStand, screenName, screenOn, setScreen, STAND_SCREENS } from './tvstand';
import { favKey, favourites, toggleFavourite } from './favourites';
import { askPiece, initRequests, openQueue, openRequest, requestMenu } from './requests-ui';
import { matches, placeWords, recentItems, searchText, stocked } from './shelves';
import { initSideWidth } from './sidewidth';
import { DEFAULT_MODEL } from './import/defaults';
import {
  type BikeMount, type Furniture, type Floor, type Wall, allFloors, wallDir, cloneProject, emptyFloor, emptyProject, fmtArea, pointInPoly, polyArea, projectStats, standing, ROOM_TYPES,
  uid, wallLen, wallsBBox, type Facade, type Project, type Rail, type StairOpts, type RailColor, type RailStyle, type Surface, type WoodFinish } from './model';
import { bindSizeBox, openSizePop, sizeBox } from './roomsize-ui';
import { embedHint, esc, isTyping, PlanView, toast } from './plan';
import { detectRooms } from './rooms';
import { sampleProject } from './sample';
import { WallMove } from './wallmove';
import { isOutdoor, newRail, RAIL_COLORS, RAIL_HEIGHT, RAIL_STYLES, railingOf, setRailing } from './railings';
import { clipNow, clipOf, keepClip, pasteClip } from './clipboard';
import { copyGroup, deleteGroup, turnGroup } from './groupmove';
import { bindGroupProps, groupProps, type GroupHost } from './group-ui';
import { changeStructure, remount, setHolder } from './groupprops';
import { boundsOf, inBox, itemsOf, selectionOf, type Ref, type RefType } from './selection';
import { store, type ViewMode } from './store';
import { bindRoomPaint, bindWallPaint, roomPaintBox, startPainting, wallPaintBox } from './paint-ui';
import { draft, initToolbar, renderToolBar, toolbarHtml, toolKey } from './toolbar-ui';
import { ThreeView } from './three-view';
import { lineTool } from './scaleline';
import { startSync } from './sync';
import { pointAt, withOthers, type Spot } from './live';
import { initPeople, refreshPeople } from './people-ui';
import { livePointers } from './live-ui';
import { chatLook, startChat } from './chat-ui';
import { refreshShareWindow, tellInvites } from './share-ui';
import { initJoin, takeInvitedHash } from './join-ui';
import { invites, lookNow } from './shares';
import { askShared, EMBED, SHARED, tellParent } from './embed';
import { caseUrl, isAddress } from './flat';
import { caseKey, caseOf, casesOf, freeLabel, variantLabel } from './cases';
import { initSheet, PHONE, setSheet, sheetSize } from './sheet';
import { caseTitle, initCases, newVariant, openCases, refreshCases, renameCase, renderVariants } from './cases-ui';
import { icon } from './icons';
import { bindShoppingBox, bindShoppingRow, initShopping, openShopping, shoppingBox, shoppingRow } from './shopping-ui';
import { ask, askName, confirmBox } from './dialogs';
import { FACADES } from './facades';
import { bindBuildingButton, bindBuildingsPanel, buildingButton, buildingsPanel, initBuildings } from './buildings-ui';
import { bindLocationPanel, locationPanel } from './location-ui';
import { placeOf } from './locations';
import { DOORSTEP, MAX_RAISED, raisedOf } from './terrace';
import { atticOf, setAttic } from './attic';
import { LOW_PITCH, lowRoofPlace, SHEETS, type SheetColor } from './lowroof';
import { ROOF_COVERS, roofOf, type RoofCover } from './roof-covers';
import { DEFAULT_HORIZON, hhmm, SUN_DAYS, sunlight } from './sun';
import { bindRenoPanel, renderRenoPanel } from './reno-ui';

const VIEWS: { id: ViewMode; label: string }[] = [
  { id: 'plan', label: 'Plan' }, { id: '3d', label: '3D' }, { id: 'interior', label: 'Interior' },
  { id: 'exterior', label: 'Exterior' }, { id: 'walk', label: 'Walk' },
];

const COARSE = window.matchMedia('(pointer: coarse)').matches;
/** The hint about moving in the Interior view stays until it was done once. */
let knowsMove = false;
try { knowsMove = !!localStorage.getItem('fp.moved'); } catch { /* shown again next time */ }

document.querySelector('#app')!.innerHTML = `
<header class="topbar">
  <div class="brand">
    <span class="logo" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M3 3h14v14H3zM3 10h7V3M10 10v4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></span>
    <div class="brand-text">
      <div class="title-row"><input class="title" spellcheck="false" aria-label="Case name" title="Case name: click to rename"><button class="icon-btn projects-btn" title="My cases" aria-label="My cases">${icon('chevron')}</button><a class="icon-btn case-link" target="_blank" rel="noopener" title="Open this flat's case in the Apartment analyzer (buy vs rent)" aria-label="Open the financial case" hidden>${icon('chart')}</a></div>
      <div class="subtitle"></div>
    </div>
  </div>
  <div class="seg views">${VIEWS.map((v) => `<button data-view="${v.id}">${v.id === '3d' ? icon('cube') : ''}${v.label}</button>`).join('')}</div>
  <div class="top-right">
    <div class="undo-redo">
      <button class="icon-btn" data-act="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${icon('undo')}</button>
      <button class="icon-btn" data-act="redo" title="Redo (Ctrl+Shift+Z)" aria-label="Redo">${icon('redo')}</button>
    </div>
    <button class="btn requests-btn" hidden></button>
    <span class="sync-host"></span>
    <button class="btn import-btn">${icon('import')}<span>Import plan</span></button>
    <button class="btn primary furnish-top" title="Furnish rooms in a style you choose (Nordic, Cozy, Modern…)">${icon('sparkle')}<span>Furnish &amp; style</span></button>
    <button class="icon-btn menu-btn" title="Menu" aria-label="Menu">${icon('menu')}</button>
  </div>
</header>
<nav class="variants" aria-label="Variants of this case"></nav>
<main class="main">
  <nav class="toolbar" aria-label="Tools">
    ${toolbarHtml()}
  </nav>
  <div class="canvas-wrap">
    <div id="plan" class="view-host"></div>
    <div id="three" class="view-host" hidden></div>
    <div class="overlay scalebar"><div class="bar"></div><div class="ticks"></div></div>
    <div class="overlay north" title="North">
      <svg viewBox="0 0 40 52"><path d="M20 6 L30 40 L20 33 L10 40 Z" fill="none" stroke="#222" stroke-width="1.6"/><path d="M20 6 L20 33 L10 40 Z" fill="#222"/><text x="20" y="5" font-size="7" text-anchor="middle">N</text></svg>
    </div>
    <div class="overlay seg floors"></div>
    <div class="overlay room-chips" hidden></div>
    <div class="overlay layers">
      <label class="toggle"><input type="checkbox" data-ui="showFurniture"><span>Furniture</span></label>
      <label class="toggle plan-only"><input type="checkbox" data-ui="showDimensions"><span>Dimensions</span></label>
      <label class="toggle plan-only underlay-toggle"><input type="checkbox" data-ui="showUnderlay"><span>Original plan</span></label>
      <label class="toggle three-only"><input type="checkbox" data-ui="bothFloors"><span>All floors</span></label>
      <span class="three-only line-tools"><button data-line="measure" title="Measure: the distance between two points, level or straight up (M)">Measure</button><button data-line="calibrate" title="Set scale: give a wall, room or height its real length (K)">Set scale</button></span>
      <button class="plan-only plan-style" title="Switch between a calm drawing and full-colour floors"></button>
    </div>
    <div class="overlay zoom plan-only"><button data-zoom="-" aria-label="Zoom out">−</button><span class="zoom-label">100%</span><button data-zoom="+" aria-label="Zoom in">+</button><button data-zoom="fit" title="Fit to screen" aria-label="Fit to screen">⤢</button></div>
    <div class="overlay item-bar" hidden>
      <button data-a="left" title="Turn left (Shift+E)">${icon('rotl')}</button><button data-a="right" title="Turn right (E)">${icon('rotr')}</button><button data-a="mirror" title="Mirror: left becomes right (Shift+M)">${icon('mirror')}</button><button data-a="dup" title="Duplicate: another one beside it (Ctrl+D)">${icon('duplicate')}</button><button data-a="copy" title="Copy, to paste here, on another floor or in another design (Ctrl+C)">${icon('copy')}</button><button data-a="fix" title="Fixed: part of the home, the designer keeps it">${icon('lock')}</button><button data-a="del" class="danger" title="Delete (Del)">${icon('trash')}</button>
    </div>
    <div class="overlay tool-bar" hidden></div>
    <div class="overlay place-hint" hidden><span></span><button>Cancel</button></div>
    <div class="overlay clip-bar" role="status" hidden></div>
    <div class="overlay embed-zoom-hint">Pinch or Ctrl + scroll to zoom</div>
    <div class="overlay walk-help" hidden><b>Walk</b> · W A S D / arrows to move · drag to look · Shift to run<span class="walk-stairs"> · walk onto stairs to change floor</span></div>
    <div class="overlay walk-help move-help" hidden>${COARSE ? 'Double-tap' : 'Double-click'} the floor to move there</div>
    <div class="overlay empty-hint" hidden>
      <h3>Start your floor plan</h3>
      <p>Import a plan from a brochure, or draw the walls yourself.</p>
      <button class="btn primary hint-import">${icon('import')} Import floor plan</button> <button class="btn hint-wall">${icon('wall')} Draw walls</button>
    </div>
  </div>
  <button class="sheet-grab" aria-label="Show or hide the panel"><i></i><span></span></button>
  <aside class="side"></aside>
</main>
<nav class="views tabbar">${VIEWS.filter((v) => v.id !== 'walk').map((v) => `<button data-view="${v.id}">${icon(v.id === 'plan' ? 'room' : v.id === '3d' ? 'cube' : v.id === 'interior' ? 'furniture' : 'home')}<span>${v.label}</span></button>`).join('')}</nav>
<div class="menu-pop" hidden></div>
<div class="tool-tip" hidden></div>
`;

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const plan = new PlanView($('#plan'));
if (!SHARED) loadMyItems();
let three: ThreeView | null = null;
/** The view the 3D scene was last built for (a selection change alone need not rebuild it). */
let built3d = '';
const getThree = () => {
  if (!three) {
    three = new ThreeView($('#three'));
    three.line.onStep = renderToolBar;
    three.onGo = (at) => {
      if (!knowsMove) { knowsMove = true; try { localStorage.setItem('fp.moved', '1'); } catch { /* full */ } }
      $('.move-help').hidden = true;
      const wrap = $('.canvas-wrap'), r = wrap.getBoundingClientRect(), ring = document.createElement('i');
      ring.className = 'go-ring';
      ring.style.left = `${at.clientX - r.left}px`; ring.style.top = `${at.clientY - r.top}px`;
      ring.onanimationend = () => ring.remove();
      wrap.append(ring);
    };
    three.onItemAction = (a) => {
      const sel = store.ui.selection;
      const door = sel?.type === 'opening' ? store.floor.openings.find((x) => x.id === sel.id) : undefined;
      if (door) { if (a === 'del') deleteSelection(); else if (a === 'flip') store.mutate(() => nextWay(door)); return; }
      const fu = sel?.type === 'furniture' ? store.floor.furniture.find((x) => x.id === sel.id) : undefined;
      if (!fu) return;
      if (a === 'del') deleteSelection();
      else if (a === 'dup') duplicateSelection();
      else if (a === 'mirror') store.mutate(() => mirror(store.floor, fu));
      else turnBy(fu, a === 'right' ? 90 : -90);
    };
  }
  return three;
};

// ------------------------------------------------------------------ top bar

const titleInput = $<HTMLInputElement>('.title');
titleInput.addEventListener('change', () => renameCase(caseOf(store.whole, store.listProjects()), titleInput.value.trim() || 'Untitled house'));
titleInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') titleInput.blur(); });

document.querySelectorAll<HTMLButtonElement>('.views button').forEach((b) => {
  b.onclick = () => store.setUI({ view: b.dataset.view as ViewMode, selection: null }, 'view');
});
// The import wizard pulls in pdf.js, the Anthropic SDK and OCR: load it only when needed
const openImportWizard = async (done: () => void) => (await import('./import/wizard')).openImportWizard(done);
$('.import-btn').onclick = () => openImportWizard(() => plan.requestFit());
$('.projects-btn').onclick = () => openCases();
// On a phone the side panel is a sheet under the canvas (sheet.ts)
if (!EMBED) initSideWidth($('.main'), $('.side'));
/** On a phone: a piece was picked in the furniture list, and the next tap in the plan places it. */
let toPlace = false;
if (!EMBED) initSheet(() => {
  const ui = store.ui;
  // the list was closed without picking anything
  if (!sheetSize() && ui.view === 'plan' && ui.tool === 'furniture' && !toPlace) { store.setUI({ tool: 'select' }, 'tool'); return; }
  if (sheetSize() && ui.view === 'plan' && ui.selection) plan.reveal(boundsOf(store.floor, itemsOf(ui.selection)));
  renderPhone();
});
/** What the phone layout says: what is in the closed sheet, and where a picked piece goes. */
function renderPhone() {
  const ui = store.ui, sel = selectionLabel();
  $('.sheet-grab span').textContent = ui.view === 'plan' ? '' : sel ? `Edit ${sel}` : inRooms() ? 'Furnish, paint and light' : 'Light, place and options';
  const hint = $('.place-hint');
  hint.hidden = !(ui.tool === 'furniture' && (inRooms() ? !(PHONE.matches && sheetSize()) : PHONE.matches && ui.view === 'plan' && toPlace && !sheetSize()));
  if (!hint.hidden) hint.querySelector('span')!.textContent = `${COARSE ? 'Tap' : 'Click'} where it goes: ${myBike(ui.furnitureBikeId ?? undefined)?.name ?? DEF[ui.furnitureKind ?? '']?.label ?? 'item'}`;
}
$('.place-hint button').onclick = () => store.setUI({ tool: 'select' }, 'tool');
$('.furnish-top').onclick = () => {
  if (!store.floor.rooms.length) { toast('Import a plan or draw rooms first.'); return; }
  if (store.ui.view !== 'plan') store.setUI({ view: 'plan', selection: null }, 'view');
  openDesigner();
};
/** The project name field grows with the name, up to the space it has (measured with a hidden copy). */
const titleMeasure = document.createElement('span');
titleMeasure.className = 'title title-measure';
titleInput.after(titleMeasure);
function sizeTitle() {
  titleMeasure.textContent = titleInput.value || ' ';
  titleInput.style.width = `${Math.ceil(titleMeasure.getBoundingClientRect().width) + 4}px`;
}
titleInput.addEventListener('input', sizeTitle);
$('.hint-wall').onclick = () => store.setUI({ tool: 'wall' }, 'tool');
$('.hint-import').onclick = () => openImportWizard(() => plan.requestFit());

function renderFloors() {
  const el = $('.floors');
  const p = store.project;
  el.hidden = EMBED && p.floors.length < 2 && !p.buildings?.length;
  el.innerHTML = buildingButton() + p.floors.map((f, i) => `<button data-floor="${i}" class="${i === store.ui.floorIndex ? 'on' : ''}">${esc(f.name)}</button>`).join('') +
    '<button class="add-floor" title="Add a floor">+ Floor</button>';
  bindBuildingButton(el);
  el.querySelectorAll<HTMLButtonElement>('[data-floor]').forEach((b) => {
    b.onclick = () => { store.setUI({ floorIndex: +b.dataset.floor!, selection: null }, 'floor'); plan.requestFit(); };
    b.ondblclick = async () => {
      const was = store.project.floors[+b.dataset.floor!];
      const name = await askName({ title: 'Rename floor', label: 'Floor name', value: was.name, ok: 'Rename' });
      const f = store.project.floors.find((x) => x.id === was.id);
      if (name && f) store.mutate(() => { f.name = name; }, 'meta');
    };
  });
  el.querySelector<HTMLButtonElement>('.add-floor')!.onclick = async () => {
    const outer = store.floor.walls.some((w) => w.exterior), building = store.ui.building;
    const ans = await ask({
      title: 'New floor', label: 'Floor name', value: p.floors.length === 1 ? 'Upper' : `Floor ${p.floors.length + 1}`, placeholder: 'e.g. Upper, 1. sal, Kælder', ok: 'Add floor',
      check: outer ? { label: `Start with the exterior walls of “${store.floor.name}”`, on: true } : undefined,
    });
    if (!ans || store.project.id !== p.id || store.ui.building !== building) return;
    const { value: name, checked: copyWalls } = ans;
    store.mutate((pp) => {
      const f = emptyFloor(name);
      if (copyWalls) f.walls = store.floor.walls.filter((w) => w.exterior).map((w) => ({ ...w, id: uid('w'), a: { ...w.a }, b: { ...w.b }, paint: undefined }));
      pp.floors.push(f);
      store.ui.floorIndex = pp.floors.length - 1;
    }, 'floor');
  };
}

// ------------------------------------------------------------------ toolbar

initToolbar({
  plan,
  line: () => three?.line,
  shelf: () => shelfOpen,
  openShelf: (id) => {
    shelfOpen = id; catQuery = ''; catScroll = $('.side').scrollTop = 0;
    // the stairs are ready to place at once; other furniture waits until something is picked
    const stairs = isStructure(store.ui.furnitureKind ?? ''), kind = (id === 'structure') === stairs ? {} : { furnitureKind: id === 'structure' ? 'stairs' : null, furnitureBikeId: null };
    store.setUI({ tool: 'furniture', ...kind }, 'tool');
  },
});
// while the designer is open its preview is not a step of its own: Cancel undoes it
const undo = (redo = false) => {
  if (designerOpen()) { toast('Close the designer first: Cancel puts the room back as it was.'); return; }
  if (redo) store.redo(); else store.undo();
};
$('[data-act=undo]').onclick = () => undo();
$('[data-act=redo]').onclick = () => undo(true);

// ------------------------------------------------------------------ bottom bar

document.querySelectorAll<HTMLInputElement>('[data-ui]').forEach((inp) => {
  inp.onchange = () => store.setUI({ [inp.dataset.ui!]: inp.checked } as never, 'toggle');
});
/** 19.5 → "7:30 PM" */
function hourText(h: number) {
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh >= 12 ? 'PM' : 'AM'}`;
}
function applyPlanStyle() {
  document.body.classList.toggle('plan-drawing', planStyle() === 'drawing');
  $('.plan-style').textContent = planStyle() === 'drawing' ? 'Drawing' : 'Photo';
}
/** Measure or Set scale in the 3D views, or put it away again. */
const lineIn3d = (tool: 'measure' | 'calibrate') => store.setUI(store.ui.tool === tool ? { tool: 'select' } : { tool, selection: null }, 'tool');
document.querySelectorAll<HTMLButtonElement>('[data-line]').forEach((b) => { b.onclick = () => lineIn3d(b.dataset.line as 'measure'); });
$('.plan-style').onclick = () => {
  setPlanStyle(planStyle() === 'drawing' ? 'photo' : 'drawing');
  applyPlanStyle();
  plan.render();
  renderSide();
};
// pictures of the furniture from above arrive one by one
onSprites(() => { if (store.ui.view === 'plan' && !plan.dragging) plan.render(); fillThumbs(); });
applyPlanStyle();
document.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((b) => {
  b.onclick = () => {
    const z = b.dataset.zoom;
    if (z === 'fit') plan.requestFit(); else plan.zoomBy(z === '+' ? 1.25 : 0.8);
  };
});
// ------------------------------------------------------------------ quick actions above a selected item (plan)

const itemBar = $('.item-bar');
function placeItemBar() {
  const sel = store.ui.selection;
  itemBar.querySelectorAll<HTMLElement>('[data-a=left], [data-a=right], [data-a=dup]').forEach((b) => { b.hidden = false; });
  const mirrorButton = itemBar.querySelector<HTMLElement>('[data-a=mirror]')!;
  mirrorButton.hidden = true;
  if (sel?.type === 'many') { placeGroupBar(sel.items); return; }
  const fu = sel?.type === 'furniture' && store.ui.view === 'plan' && !store.readOnly ? store.floor.furniture.find((x) => x.id === sel.id && (store.ui.showFurniture || isStructure(x.kind))) : undefined;
  if (!fu || plan.dragging) { itemBar.hidden = true; return; }
  // the item's bounding box on screen, turned with the item
  const a = (fu.rot * Math.PI) / 180, c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a));
  const hd = (fu.w * sn + fu.d * c) / 2;
  const x = plan.tx + fu.x * plan.s, top = plan.ty + (fu.y - hd) * plan.s, bottom = plan.ty + (fu.y + hd) * plan.s;
  itemBar.hidden = false;
  mirrorButton.hidden = !canMirror(fu);
  itemBar.querySelector('[data-a=fix]')!.classList.toggle('on', !!fu.fixed);
  itemBar.querySelector<HTMLElement>('[data-a=fix]')!.hidden = isBike(fu.kind) || KEEP_KINDS.has(fu.kind);
  const h = itemBar.offsetHeight, wrap = $('.canvas-wrap').getBoundingClientRect();
  // above the item, clear of the turning knob; below it when there is no room above
  let y = top - 46 - h;
  if (y < 56) y = bottom + 40;
  itemBar.style.left = `${Math.max(8 + itemBar.offsetWidth / 2, Math.min(wrap.width - 8 - itemBar.offsetWidth / 2, x))}px`;
  itemBar.style.top = `${Math.max(8, Math.min(wrap.height - h - 8, y))}px`;
}
/** The bar above several things: turning and copying is for furniture. */
function placeGroupBar(items: Ref[]) {
  const b = store.ui.view === 'plan' && !store.readOnly && !plan.dragging ? boundsOf(store.floor, items) : null;
  itemBar.hidden = !b;
  if (!b) return;
  itemBar.querySelector<HTMLElement>('[data-a=fix]')!.hidden = true;
  const fus = items.filter((r) => r.type === 'furniture').length;
  itemBar.querySelectorAll<HTMLElement>('[data-a=left], [data-a=right]').forEach((x) => { x.hidden = fus < items.length; });
  itemBar.querySelector<HTMLElement>('[data-a=mirror]')!.hidden = fus < items.length;
  itemBar.querySelector<HTMLElement>('[data-a=dup]')!.hidden = !fus;
  const h = itemBar.offsetHeight, half = itemBar.offsetWidth / 2, wrap = $('.canvas-wrap').getBoundingClientRect();
  let y = plan.ty + b.y0 * plan.s - 14 - h;
  if (y < 56) y = plan.ty + b.y1 * plan.s + 14;
  itemBar.style.left = `${Math.max(8 + half, Math.min(wrap.width - 8 - half, plan.tx + ((b.x0 + b.x1) / 2) * plan.s))}px`;
  itemBar.style.top = `${Math.max(56, Math.min(wrap.height - h - 60, y))}px`;
}
const drawPointers = livePointers(plan);
plan.onDim = (room, key, at) => openSizePop(plan, $('.canvas-wrap'), room, key, at);
plan.onRender = () => { placeItemBar(); drawPointers(); };
store.display = withOthers;
plan.svg.addEventListener('pointermove', (e) => { pointer = e.pointerType === 'touch' ? null : { x: e.clientX, y: e.clientY }; });
plan.svg.addEventListener('pointerleave', () => { pointer = null; });
plan.svg.addEventListener('pointermove', (e) => pointAt(plan.toWorld(e.clientX, e.clientY)));
for (const t of ['pointerleave', 'pointercancel'] as const) plan.svg.addEventListener(t, () => pointAt(null));
plan.svg.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') pointAt(null); });
/** Others moved their pointer, or (`changed`) something in the plan. */
let liveFrame = 0, liveTimer = 0, planChanged = false;
function drawLive(changed: boolean) {
  planChanged ||= changed;
  if (store.ui.view !== 'plan') {
    if (planChanged && !liveTimer) liveTimer = window.setTimeout(() => {
      liveTimer = 0;
      if (store.ui.view !== 'plan' && holding()) { drawLive(true); return; } // a rebuild would drop what is being dragged
      planChanged = false;
      if (store.ui.view !== 'plan') store.asShown(() => three?.rebuild());
    }, 400);
    return;
  }
  liveFrame ||= requestAnimationFrame(() => {
    liveFrame = 0;
    if (planChanged) { planChanged = false; plan.render(); } else drawPointers();
  });
}
itemBar.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
  b.onclick = () => {
    const sel = store.ui.selection;
    const a = b.dataset.a;
    if (a === 'copy') { copySelection(); return; }
    if (sel?.type === 'many') { if (a === 'del') deleteSelection(); else if (a === 'dup') duplicateSelection(); else if (a === 'mirror') mirrorSelection(); else turnSelection(a === 'right'); return; }
    const fu = sel?.type === 'furniture' ? store.floor.furniture.find((x) => x.id === sel.id) : undefined;
    if (!fu) return;
    if (a === 'del') deleteSelection();
    else if (a === 'dup') duplicateSelection();
    else if (a === 'mirror') store.mutate(() => mirror(store.floor, fu));
    else if (a === 'fix') store.mutate(() => { if (fu.fixed) delete fu.fixed; else fu.fixed = true; });
    else turnBy(fu, a === 'right' ? 90 : -90);
  };
});

plan.onZoom = () => {
  $('.zoom-label').textContent = `${Math.round((plan.s / 60) * 100)}%`;
  updateScaleBar();
};

function updateScaleBar() {
  const target = 140; // px
  const steps = [0.5, 1, 2, 3, 5, 10, 20, 50];
  const m = steps.find((s) => s * plan.s >= target * 0.6) ?? 50;
  const w = m * plan.s;
  const bar = $('.scalebar');
  bar.querySelector<HTMLElement>('.bar')!.style.width = `${w}px`;
  bar.querySelector<HTMLElement>('.ticks')!.innerHTML = `<span>0</span><span style="left:${w / 2}px">${m / 2}</span><span style="left:${w}px">${m} m</span>`;
}

// ------------------------------------------------------------------ side panel

function renderSide() {
  const side = $('.side');
  const ui = store.ui;
  const f = store.floor;
  const sel = ui.selection;
  if (inRooms()) { renderSide3d(side); return; }
  if (ui.view !== 'plan') {
    side.innerHTML = (ui.view === 'walk' ? '' : `<p class="muted small hint-3d">${COARSE ? 'Drag to orbit · pinch to zoom' : 'Drag to orbit · scroll to zoom'}.</p>`) + renderViewPanel();
    bindViewPanel(side);
    lastTab = '';
    return;
  }
  const tab: SideTab = ui.tool === 'furniture' ? 'furniture' : sel ? 'item' : 'rooms';
  // placing an item opens its own tab: back in the furniture, the list is where it was left
  if (lastTab === 'furniture') catScroll = side.scrollTop;
  const scroll = tab === 'furniture' ? catScroll : tab === lastTab ? side.scrollTop : 0;
  const body = tab === 'furniture' ? renderCatalog() : tab === 'item' ? renderProps() : renderRoomsPanel();
  side.innerHTML = sideTabs(tab) + `<div class="side-body${tab !== lastTab ? ' enter' : ''}">${body}</div>`;
  lastTab = tab;
  side.querySelectorAll<HTMLButtonElement>('.side-tabs button').forEach((b) => {
    b.onclick = () => {
      const t = b.dataset.tab as SideTab;
      if (PHONE.matches && !sheetSize()) setSheet(1);
      if (t === 'furniture') store.setUI({ tool: 'furniture' }, 'tool');
      else if (t === 'rooms') store.setUI({ tool: 'select', selection: null }, 'tool');
      else store.setUI({ tool: 'select' }, 'tool');
    };
  });
  if (tab === 'furniture') bindCatalog(side);
  else if (tab === 'item') bindProps(side);
  else bindDefaultPanel(side);
  side.scrollTop = scroll;
}

/** The views in which rooms are furnished and painted in 3D. */
const inRooms = () => store.ui.view === '3d' || store.ui.view === 'interior';

type Tab3d = 'room' | 'furniture' | 'view' | 'item';
/** The open tab in 3D and Interior, the one before the selected thing's own tab came up, and what that was. */
let tab3d: Tab3d = 'room', backTo: Tab3d = 'room', tabFor = '';

/** In 3D and Interior: the room one is in, the furniture list, the light and place, and what is selected. */
function renderSide3d(side: HTMLElement) {
  const ui = store.ui, sel = ui.selection, f = store.floor;
  const item = (sel?.type === 'furniture' ? f.furniture : sel?.type === 'opening' ? f.openings : []).some((x) => x.id === sel!.id);
  // what is newly selected shows its properties; once it is let go, the tab that was open comes back
  if (item && tabFor !== sel!.id) { if (tab3d !== 'item') backTo = tab3d; tab3d = 'item'; }
  else if (!item && tab3d === 'item') tab3d = backTo;
  tabFor = item ? sel!.id : '';
  if (lastTab === 'furniture') catScroll = side.scrollTop;
  const scroll = tab3d === 'furniture' ? catScroll : `3d-${tab3d}` === lastTab ? side.scrollTop : 0, name = tab3d === 'furniture' ? tab3d : `3d-${tab3d}`;
  const tabs: [Tab3d, string, string][] = [['room', 'Room', 'room'], ['furniture', 'Furniture', 'furniture'], ['view', 'View', 'sun']];
  if (item) tabs.push(['item', selectionLabel(), 'select']);
  side.innerHTML = `<div class="side-tabs in-3d">${tabs.map(([t, label, ic]) => `<button data-tab="${t}" class="${t === tab3d ? 'on' : ''}">${icon(ic)}<span>${esc(label)}</span></button>`).join('')}</div>
    <div class="side-body${name !== lastTab ? ' enter' : ''}">${tab3d === 'furniture' ? renderCatalog() : tab3d === 'item' ? renderProps() : tab3d === 'view' ? renderViewPanel() : renderRoom3d()}</div>`;
  lastTab = name;
  side.querySelectorAll<HTMLButtonElement>('.side-tabs button').forEach((b) => { b.onclick = () => openTab3d(b.dataset.tab as Tab3d); });
  if (tab3d === 'furniture') bindCatalog(side);
  else if (tab3d === 'item') bindProps(side);
  else if (tab3d === 'view') bindViewPanel(side);
  else bindRoom3d(side);
  side.scrollTop = scroll;
}
function openTab3d(t: Tab3d) {
  tab3d = t;
  if (PHONE.matches && !sheetSize()) setSheet(1);
  // another tab: what was picked to paint or to put down is put away
  if (store.ui.tool !== 'select') store.setUI({ tool: 'select' }, 'tool'); else renderSide();
}

/** The room the Room tab is about: the one one stands in. */
const roomNow = () => { const rooms = store.floor.rooms.filter((r) => r.poly.length > 2); return rooms.find((r) => r.id === store.ui.interiorRoomId) ?? [...rooms].sort((a, b) => polyArea(b.poly) - polyArea(a.poly))[0]; };
function renderRoom3d(): string {
  const f = store.floor, r = roomNow(), look = `<p class="muted small hint-3d">${store.ui.view === 'interior' ? `Drag to look around · ${COARSE ? 'double-tap' : 'double-click'} the floor to move there` : COARSE ? 'Drag to orbit · pinch to zoom' : 'Drag to orbit · scroll to zoom'}. Click a piece, a door or a window to select it; then drag it to move it, or its round handles to resize it.</p>`;
  if (!r) return `${look}<div class="panel"><h4>${icon('paint')} Wall paint</h4>${f.walls.length ? '<div class="btn-row"><button class="btn small paint-walls">Paint walls…</button></div>' : '<p class="muted small">There are no walls yet. Draw them in the plan first.</p>'}</div>`;
  const fk = floorOf(r);
  return `${look}<div class="panel room-3d">
    ${store.ui.view === '3d' && f.rooms.length > 1 ? `<label class="field"><span>Room</span><select class="r3-room">${f.rooms.filter((x) => x.poly.length > 2).map((x) => `<option value="${x.id}" ${x === r ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : `<h4>${esc(r.name)}</h4>`}
    <div class="btn-row"><button class="btn small primary r3-furnish">${icon('furniture')} Add furniture</button></div>
    ${roomPaintBox(r)}
    <div class="field"><span>Floor · <b>${FLOOR[fk].label}</b></span>${floorPicker(fk, true)}</div>
    <div class="btn-row"><button class="btn small p-floor-all">Use this floor in every room</button></div></div>`;
}
function bindRoom3d(side: HTMLElement) {
  const f = store.floor, r = roomNow();
  side.querySelector('.paint-walls')?.addEventListener('click', () => startPainting(false));
  if (!r) return;
  side.querySelector<HTMLSelectElement>('.r3-room')?.addEventListener('change', (e) => store.setUI({ interiorRoomId: (e.target as HTMLSelectElement).value }, 'select'));
  side.querySelector<HTMLButtonElement>('.r3-furnish')!.onclick = () => openTab3d('furniture');
  bindRoomPaint(side, r);
  side.querySelectorAll<HTMLButtonElement>('.fl').forEach((b) => { b.onclick = () => store.mutate(() => { r.floor = b.dataset.floor as FloorKind; }); });
  side.querySelector<HTMLButtonElement>('.p-floor-all')!.onclick = () => store.mutate(() => { const k = floorOf(r); for (const o of f.rooms) if (o.type !== 'deck') o.floor = k; });
}

type SideTab = 'rooms' | 'furniture' | 'item';
let lastTab = '';
/** The open shelf of the furniture panel ('all' = everything), the search, and how far down it was left. */
let shelfOpen = 'all';
let catQuery = '';
let catScroll = 0;
let openFloorRoom: string | null = null;

function selectionLabel(): string {
  const sel = store.ui.selection;
  const f = store.floor;
  if (!sel) return '';
  if (sel.type === 'many') return `${sel.items.length} selected`;
  if (sel.type === 'furniture') { const fu = f.furniture.find((x) => x.id === sel.id); return fu ? fu.name ?? DEF[fu.kind]?.label ?? 'Item' : 'Item'; }
  if (sel.type === 'room') return f.rooms.find((x) => x.id === sel.id)?.name ?? 'Room';
  if (sel.type === 'opening') return openingTitle(f.openings.find((x) => x.id === sel.id));
  return 'Wall';
}

function sideTabs(active: SideTab): string {
  const tabBtn = (t: SideTab, label: string, ic: string) => `<button data-tab="${t}" class="${active === t ? 'on' : ''}">${icon(ic)}<span>${esc(label)}</span></button>`;
  return `<div class="side-tabs">${tabBtn('rooms', 'Rooms', 'room')}${tabBtn('furniture', 'Furniture', 'furniture')}${store.ui.selection ? tabBtn('item', selectionLabel(), 'select') : ''}</div>`;
}

/** The finishes an item comes in, as samples with their names; my items without a built-in look keep the colour picker. */
function finishRow(fu: Furniture): string {
  const looks = looksFor(fu.kind);
  const tile = (cls: string, data: string, name: string, css: string, on: boolean) => `<button class="${cls}${on ? ' on' : ''}" ${data} aria-pressed="${on}"><i style="${esc(css)}"></i><span>${esc(name)}</span></button>`;
  if (!looks.length) {
    if (!fu.kind.startsWith('c-')) return '';
    return `<div class="field"><span>Colour</span><div class="swatches"><input type="color" class="p-color" value="${fu.color ?? defaultColor(fu.kind)}" title="Colour">${fu.color ? '<button class="linklike p-color-reset">Reset</button>' : ''}</div></div>`;
  }
  // rows that come out even
  const across = (n: number) => (n === 6 ? 3 : n > 6 ? 4 : Math.max(3, n));
  const now = currentLook(fu), own = !now && fu.color ? `<div class="look own on"><i style="${esc(sampleCss({ mat: fu.mat, color: fu.color }))}"></i><span>Current</span></div>` : '';
  const frames = hasFrame(fu.kind) ? `<div class="field"><span>Frame</span><div class="looks" style="--n:${across(FRAMES.length)}">${FRAMES.map(([id, n, c]) => tile('frame-look', `data-finish="${id}"`, n, sampleCss({ mat: id === 'black' ? 'black-oak' : id === 'white' ? 'paint' : id as Surface, color: c }), (fu.finish ?? (fu.kind === 'bed-wall' ? 'white-oak' : 'oak')) === id)).join('')}</div></div>` : '';
  return `<div class="field"><span>${frames ? 'Bedding' : 'Finish'}</span><div class="looks" style="--n:${across(looks.length + (own ? 1 : 0))}">${own}${looks.map((l, i) => tile('look', `data-look="${i}"`, l.name, sampleCss(l), l === now || (!!now && l.name === now.name))).join('')}</div></div>${frames}`;
}

/** Catalogue thumbnail of an item, in its default colours. */
function thumb(kind: string, w: number, d: number, bikeId?: string, color?: string, own: Pick<Furniture, 'mat' | 'finish' | 'accent' | 'stairs' | 'trim' | 'h' | 'bare' | 'loose' | 'floor' | 'motif' | 'screen' | 'down' | 'drape' | 'style' | 'mirrored' | 'holder'> = {}): string {
  const front = unitFront(kind, w, d);
  if (front) return `<svg viewBox="${front.box}" class="fu-thumb"><g class="fu" style="--c:${color ?? defaultColor(kind)}">${own.mirrored ? mirroredSvg(front.svg) : front.svg}</g></svg>`;
  const pad = Math.max(w, d) * 0.08 + 0.06;
  const want = planStyle() === 'photo' || own.holder ? ` data-photo="${esc(JSON.stringify({ kind, w, d, bikeId, color, ...own, front: facesFront(kind) }))}"` : '';
  return `<svg viewBox="${-w / 2 - pad} ${-d / 2 - pad} ${w + pad * 2} ${d + pad * 2}" class="fu-thumb"${want}><g class="fu${isBike(kind) ? ' bike' : ''}" style="--c:${color ?? defaultColor(kind)}">${symbol2D(kind, w, d, 'floor', bikeId, undefined, { ...own, kind, w, d } as Furniture)}</g></svg>`;
}

/** Pictures of the types of curtains and blinds; the one that hangs there in its own colour. */
const dressThumb = (now?: Furniture) => (kind: string) => { const d = DEF[kind]; return thumb(kind, d.w, d.d, undefined, now?.kind === kind ? now.color : undefined, now?.kind === kind ? { mat: now.mat } : {}); };

/** What holds a stored bike, or which holder this is, as pictures to choose from. */
function holderRow(fu: Furniture): string {
  const all = holdersOf(fu.kind, fu.mount), now = holderOf(fu);
  if (all.length < 2) return '';
  const kind = Object.keys(HOLDER_KIND).find((k) => HOLDER_KIND[k] === (fu.mount === 'floor' || !fu.mount ? 'rack' : fu.mount)) ?? 'bike-stand', d = DEF[isBike(fu.kind) ? kind : fu.kind];
  const pic = (h: Holder) => (h.shape === 'kickstand' ? '<svg viewBox="0 0 24 24" class="fu-thumb"><path d="M6 18 18 6" stroke="#9a968d" stroke-width="1.2" stroke-linecap="round"/></svg>' : thumb(d.kind, d.w, d.d, undefined, undefined, { holder: h.id }));
  return `<div class="field"><span>Holder</span><div class="type-row dress-row holder-row">${all.map((h) => `<button class="p-holder${h === now ? ' on' : ''}" data-holder="${h.id}" aria-pressed="${h === now}">${pic(h)}<span>${h.label}</span></button>`).join('')}</div></div>`;
}

/** Swaps the drawn thumbnails that are on screen for pictures of the furniture, as they come into view. */
const thumbSeen = new IntersectionObserver((es) => {
  for (const e of es) (e.target as SVGElement).toggleAttribute('data-seen', e.isIntersecting);
  fillThumbs();
}, { rootMargin: '120px' });
function fillThumbs() {
  document.querySelectorAll<SVGSVGElement>('.fu-thumb[data-photo]').forEach((t) => {
    const o = JSON.parse(t.dataset.photo!) as { kind: string; w: number; d: number; bikeId?: string; color?: string; mat?: Surface; front?: boolean };
    // a picture that is already there goes in at once; others are asked for when they come into view
    const { front, ...look } = o, f = { id: '', x: 0, y: 0, rot: 0, ...look, ...(isTvMount(o.kind) ? { on: picturedOn(o.d) } : {}) }, seen = t.hasAttribute('data-seen');
    const s = sprite(f, { small: true, front, peek: !seen });
    if (!s && !spriteComing(f, { small: true, front })) { thumbSeen.unobserve(t); t.removeAttribute('data-photo'); return; }
    if (!s) { if (!seen) thumbSeen.observe(t); return; }
    thumbSeen.unobserve(t);
    t.removeAttribute('data-photo');
    const { x, y, w, h } = s.box, p = Math.max(w, h) * 0.05;
    t.setAttribute('viewBox', `${x - p} ${y - p} ${w + 2 * p} ${h + 2 * p}`);
    t.innerHTML = `<g opacity=".5">${spriteShadowSvg(s, o.w, o.d)}</g>` + spriteSvg(s, o.w, o.d);
  });
}

new MutationObserver(() => fillThumbs()).observe($('.side'), { childList: true });

type Tile = { kind: string; label: string; da: string; w: number; d: number };
/** One piece in the furniture list, with its star. */
function catTile(c: Tile, place: string, o: { bikeId?: string; name?: string; sub?: string; color?: string } = {}): string {
  const ui = store.ui, s = shopItem(c.kind), sub = o.sub ?? (s ? s.finish : c.da), name = o.name ?? c.label, key = favKey(c.kind, o.bikeId);
  return `<div class="fu-cell">
    <button class="fu-item ${(ui.tool === 'furniture' || !inRooms()) && ui.furnitureKind === c.kind && (ui.furnitureBikeId ?? undefined) === o.bikeId ? 'on' : ''}" draggable="true" data-kind="${c.kind}" ${o.bikeId ? `data-bike="${o.bikeId}"` : ''}
      data-search="${esc(searchText(c, `${o.name ?? ''} ${sub} ${s?.shop ?? ''}`))}" data-place="${esc(place)}" style="--tint:${o.color ?? defaultColor(c.kind)}" title="${esc(name)} · ${esc(c.da)} – ${c.w.toFixed(2)} × ${c.d.toFixed(2)} m${modelInfo(c.kind) ? ' (real 3D model)' : ''}">
      <div class="thumb-wrap">${thumb(c.kind, c.w, c.d, o.bikeId, o.color)}${s ? `<i class="shop-tag">${esc(s.shop)}</i>` : ''}</div>
      <span class="nm">${esc(name)}</span><span class="da">${esc(sub)}</span>${modelInfo(c.kind) ? '<i class="glb" title="Uses a real 3D model">3D</i>' : ''}${c.kind.startsWith('c-') ? `<i class="edit-mine" data-edit="${c.kind}" title="Edit">✎</i>` : ''}</button>
    <button class="fav" data-fav="${esc(key)}" aria-label="Favourite: ${esc(name)}">${icon('star')}</button></div>`;
}
function bikeTile(m: MyBike, place: string): string {
  const sp = specFor(m.base, m.id);
  return catTile({ kind: m.base, label: m.name, da: m.model, w: sp.len, d: sp.bar }, place, { bikeId: m.id, name: m.name, sub: m.model.replace(/\s*\(.*\)$/, ''), color: m.color });
}

/** How many favourites stand above the whole list; their own shelf has them all. */
const FAV_TOP = 12;
/** The favourites that can be placed now: a piece or bike that was deleted since is left out. */
function favTiles(): string[] {
  const kinds = new Map(CATALOG.map((d) => [d.kind, d])), bikes = myBikes();
  return favourites().flatMap((key) => {
    const [kind, bikeId] = key.split('/'), m = bikeId ? bikes.find((b) => b.id === bikeId) : undefined, d = kinds.get(kind);
    return m ? bikeTile(m, '') : bikeId || !d ? [] : catTile(d, '');
  });
}
function favSection(): string {
  const tiles = favTiles();
  return `<button class="cat" data-shelf="fav" title="Show only this"><span>★ Favourites</span><em>${tiles.length || ''}</em></button>
    ${tiles.length ? `<div class="fu-grid">${tiles.join('')}</div>` : `<p class="fav-empty muted">${icon('star')}No favourites yet. Press the star on any piece and it is kept here.</p>`}`;
}

function renderCatalog(): string {
  const n = modelCount();
  const mine = myBikes();
  const recent = recentItems().flatMap((r) => {
    const m = r.bikeId ? mine.find((b) => b.id === r.bikeId) : undefined;
    return m ? bikeTile(m, '') : r.bikeId || !DEF[r.kind] ? [] : catTile(DEF[r.kind], '');
  });
  const shelves = stocked();
  const sections = shelves.map(({ shelf, groups }) => {
    const note = shelf.id === 'mine' ? `<div class="my-bikes-row"><span class="muted small">${groups.length ? 'Your own furniture, at its real size.' : 'Add furniture from IKEA or any shop link, a 3D file or a photo.'}</span><button class="btn small primary add-my-item">＋ Add</button></div>`
      : shelf.id === 'bikes' ? `<div class="my-bikes-row"><span class="muted small">${mine.length ? 'My bikes come first, at their real size.' : 'Add your own bikes with their real sizes.'}</span><button class="btn small my-bikes">${mine.length ? 'Edit my bikes' : 'Add my bikes'}</button></div>` : '';
    return `<section class="cat-sec" data-shelf="${shelf.id}"><button class="cat" data-shelf="${shelf.id}" title="Show only this"><span>${shelf.icon} ${esc(shelf.label)}</span><em></em></button>${note}
      <div class="fu-grid">${groups.map((g) => {
        const place = placeWords(shelf, g.label);
        return `${g.label ? `<h5>${esc(g.label)}</h5>` : ''}${shelf.id === 'bikes' && g.label === 'Bikes' ? mine.map((m) => bikeTile(m, place)).join('') : ''}${g.items.map((c) => catTile(c, place)).join('')}`;
      }).join('')}</div></section>`;
  }).join('');
  return `<div class="panel cat-panel">
    <label class="search">${icon('search').replace('class="ic"', 'class="ic search-ic"')}<input class="cat-search" type="search" placeholder="Search all furniture: sofa, seng, cykel…" value="${esc(catQuery)}"></label>
    ${askPiece()}
    <div class="cat-body">
      <nav class="shelves" aria-label="Kinds of furniture">${[{ id: 'all', label: 'All', icon: '✦' }, { id: 'fav', label: 'Favourites', icon: '★' }, ...shelves.map((s) => s.shelf)].map((s) => `<button data-shelf="${s.id}"><i>${s.icon}</i><span>${esc(s.label)}</span></button>`).join('')}</nav>
      <div class="cat-list">
        <p class="drag-hint">${inRooms() ? (PHONE.matches ? 'Pick an item, then tap where it should go.' : 'Drag an item into the room, or pick it and click where it should go.') : PHONE.matches ? 'Pick an item, then tap where it should go.' : 'Drag an item onto the plan, or pick it and click where it should go.'} Wall items snap to the nearest wall, kitchen units line up along it.</p>
        <section class="cat-fav">${favSection()}</section>
        ${recent.length ? `<section class="cat-recent"><div class="cat"><span>🕘 Recently used</span></div><div class="fu-grid">${recent.join('')}</div></section>` : ''}
        ${sections}
        <div class="no-results muted" hidden><p>Nothing matches “<span></span>”.</p><button class="btn small ask-this">Request this piece</button></div>
      </div>
    </div>
  </div>
  <details class="panel models-panel"><summary><b>Real 3D models</b>${n ? ` <span class="pill">${n}</span>` : ''}</summary>
    <p class="muted small">Replace the built-in shapes with real glTF/GLB models. Select the <b>GLB</b> files of a kit at once: the free Kenney <i>Furniture Kit</i> (CC0, kenney.nl) is matched by file name. Any file named after an item (e.g. <code>bike-city.glb</code>) is used for that item. Models are stored in this browser.</p>
    <label class="btn small file-btn">Import model files…<input type="file" class="m-import" accept=".glb,.gltf" multiple hidden></label>
    ${n ? `<p class="muted small">${n} item type${n > 1 ? 's' : ''} use a real model. <button class="linklike m-clear">Remove all</button></p>` : ''}
  </details>`;
}

/** Shows the open shelf with its groups, or everything (each item once), or what the search finds on any shelf. */
function applyCatalogFilter(side: HTMLElement) {
  const q = catQuery.trim();
  const one = !q && shelfOpen !== 'all';
  const seen = new Set<string>();
  side.querySelectorAll<HTMLElement>('.cat-sec').forEach((sec) => {
    const open = !one || sec.dataset.shelf === shelfOpen;
    let any = 0;
    sec.querySelectorAll<HTMLElement>('.fu-item').forEach((it) => {
      const id = `${it.dataset.kind}/${it.dataset.bike ?? ''}`;
      const ok = open && (one || !seen.has(id)) && (!q || matches(q, it.dataset.search!, it.dataset.place!));
      it.parentElement!.hidden = !ok;
      if (ok) { any++; seen.add(id); }
    });
    sec.querySelector('.cat em')!.textContent = any ? String(any) : '';
    // these two have a button to add your own, also while they are empty
    sec.hidden = !any && !(open && !q && (sec.dataset.shelf === 'bikes' || sec.dataset.shelf === 'mine'));
  });
  side.querySelector('.cat-list')!.classList.toggle('grouped', one);
  const fav = side.querySelector<HTMLElement>('.cat-fav')!, favs = fav.querySelectorAll<HTMLElement>('.fu-cell'), alone = shelfOpen === 'fav';
  fav.hidden = !!q || (one ? !alone : !favs.length);
  favs.forEach((c, i) => { c.hidden = !alone && i >= FAV_TOP; });
  const recent = side.querySelector<HTMLElement>('.cat-recent');
  if (recent) recent.hidden = !!q || one;
  side.querySelector<HTMLElement>('.drag-hint')!.hidden = !!q || one;
  side.querySelectorAll<HTMLElement>('.shelves button').forEach((b) => {
    const on = !q && b.dataset.shelf === shelfOpen;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
  const nr = side.querySelector<HTMLElement>('.no-results')!;
  nr.hidden = seen.size > 0 || !q;
  nr.querySelector('span')!.textContent = catQuery;
}

/** Fills in the stars, in every place a piece is shown. */
function showStars(side: HTMLElement) {
  const now = new Set(favourites());
  side.querySelectorAll<HTMLElement>('.fav').forEach((b) => {
    const on = now.has(b.dataset.fav!);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    b.title = on ? 'Remove from favourites' : 'Add to favourites';
  });
}

/** Stars a piece or takes its star away. Only the favourites are drawn again, and what is being looked at stays where it is. */
function starTile(side: HTMLElement, b: HTMLElement) {
  const inFavs = !!b.closest('.cat-fav'), top = b.getBoundingClientRect().top;
  toggleFavourite(b.dataset.fav!);
  const fav = side.querySelector<HTMLElement>('.cat-fav')!;
  fav.innerHTML = favSection();
  bindTiles(side, fav);
  applyCatalogFilter(side);
  showStars(side);
  fillThumbs();
  if (!inFavs) side.scrollTop += b.getBoundingClientRect().top - top;
}

/** The shelves' names and the pieces in a part of the furniture list. */
function bindTiles(side: HTMLElement, part: HTMLElement) {
  part.querySelectorAll<HTMLButtonElement>('.shelves button, button.cat').forEach((c) => {
    c.onclick = () => {
      shelfOpen = c.dataset.shelf!;
      side.querySelector<HTMLInputElement>('.cat-search')!.value = catQuery = '';
      applyCatalogFilter(side);
      side.scrollTop = 0;
      // stairs are a tool of their own: they are let go on the way to other furniture
      if (store.ui.view === 'plan' && shelfOpen !== 'structure' && isStructure(store.ui.furnitureKind ?? '')) store.setUI({ furnitureKind: null });
      else renderToolBar();
    };
  });
  part.querySelectorAll<HTMLButtonElement>('.fu-item').forEach((b) => {
    b.onclick = () => { toPlace = true; store.setUI({ furnitureKind: b.dataset.kind!, furnitureBikeId: b.dataset.bike ?? null, ...(PHONE.matches || inRooms() ? { selection: null } : {}), ...(inRooms() ? { tool: 'furniture' as const } : {}) }, 'furniture-kind'); };
    b.ondragstart = (e) => {
      e.dataTransfer!.setData('application/x-fp-kind', b.dataset.kind!);
      if (b.dataset.bike) e.dataTransfer!.setData('application/x-fp-bike', b.dataset.bike);
      if (inRooms()) getThree().carry = { kind: b.dataset.kind!, bikeId: b.dataset.bike };
      e.dataTransfer!.effectAllowed = 'copy';
      const t = b.querySelector('.thumb-wrap') as HTMLElement | null;
      if (t) e.dataTransfer!.setDragImage(t, t.offsetWidth / 2, t.offsetHeight / 2);
      document.body.classList.add('dragging-fu');
    };
    b.ondragend = () => { document.body.classList.remove('dragging-fu'); if (three) three.carry = null; };
  });
  part.querySelectorAll<HTMLElement>('.fav').forEach((b) => { b.onclick = () => starTile(side, b); });
  part.querySelectorAll<HTMLElement>('.edit-mine').forEach((e) => e.addEventListener('click', (ev) => { ev.stopPropagation(); openMyItemDialog(e.dataset.edit); }));
}

function bindCatalog(side: HTMLElement) {
  applyCatalogFilter(side);
  const search = side.querySelector<HTMLInputElement>('.cat-search')!;
  search.oninput = () => { catQuery = search.value; applyCatalogFilter(side); side.scrollTop = 0; };
  bindTiles(side, side);
  showStars(side);
  side.querySelector<HTMLElement>('.cat-panel')!.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('.ask-piece, .ask-this'); if (b) openRequest(b.matches('.ask-this') ? catQuery.trim() : ''); });
  side.querySelector('.my-bikes')?.addEventListener('click', openMyBikes);
  side.querySelector('.add-my-item')?.addEventListener('click', () => openMyItemDialog());
  const inp = side.querySelector<HTMLInputElement>('.m-import')!;
  inp.onchange = async () => {
    const files = [...(inp.files ?? [])];
    if (!files.length) return;
    toast(`Reading ${files.length} file(s)…`);
    const res = await importModelFiles(files);
    const msg = res.assigned.length
      ? `Using ${res.assigned.length} model(s): ${res.assigned.map(([k]) => DEF[k]?.label ?? k).join(', ')}.`
      : 'No file matched an item. Name files after an item (e.g. sofa.glb) or assign one from the item\'s properties.';
    toast(msg + (res.errors.length ? ` ${res.errors.length} file(s) could not be read.` : ''));
    if (res.errors.length) console.warn(res.errors.join('\n'));
  };
  side.querySelector('.m-clear')?.addEventListener('click', async () => { await clearModels(); toast('Back to the built-in models.'); });
}

function floorPicker(current: FloorKind | undefined, withLabels = false): string {
  return `<div class="floor-pick${withLabels ? ' labelled' : ''}">${FLOORS.map((fl) => `<button class="fl ${fl.kind === current ? 'on' : ''}" data-floor="${fl.kind}" title="${fl.label} · ${fl.da}">${floorSwatch(fl.kind, withLabels ? 40 : 30)}${withLabels ? `<span>${fl.label}</span>` : ''}</button>`).join('')}</div>`;
}

function renderRoomsPanel(): string {
  const f = store.floor;
  const rooms = f.rooms;
  const total = rooms.filter((r) => r.type !== 'deck' && r.type !== 'garage').reduce((s, r) => s + polyArea(r.poly), 0);
  const bb = wallsBBox(f);
  return `
  <div class="panel">
    <div class="stat-cards">
      <div><b>${fmtArea(total)}</b><span>living area</span></div>
      <div><b>${rooms.length}</b><span>rooms</span></div>
      <div><b>${f.furniture.length}</b><span>items</span></div>
    </div>
    <div class="panel-head"><h4>Rooms · ${esc(f.name)}</h4></div>
    ${rooms.length ? `<ul class="room-list">${rooms.map((r) => {
      const fk = floorOf(r);
      return `
      <li data-room="${r.id}" class="${openFloorRoom === r.id ? 'open' : ''}">
        <button class="floor-btn" title="Floor: ${FLOOR[fk].label} – click to change">${floorSwatch(fk, 30)}</button>
        <input class="rname" value="${esc(r.name)}" spellcheck="false">
        <select class="rtype">${ROOM_TYPES.map((t) => `<option value="${t}" ${t === r.type ? 'selected' : ''}>${ROOM_TYPE_LABEL[t].en}</option>`).join('')}</select>
        <span class="rarea" title="Select room">${polyArea(r.poly).toFixed(1)} m²</span>
        ${openFloorRoom === r.id ? floorPicker(fk) : ''}
      </li>`; }).join('')}</ul>` : '<p class="muted small">No rooms yet. Use “Detect rooms” after drawing walls, or the Room tools.</p>'}
    <div class="btn-row">
      <button class="btn small detect-rooms" ${f.walls.length ? '' : 'disabled'}>Detect rooms</button>
      <button class="btn small primary furnish-all" ${rooms.length ? '' : 'disabled'} title="Furnish every room in a style you choose (Nordic, Cozy, Modern…)">✦ Furnish &amp; style…</button>
      <button class="btn small ghost clear-fu" ${f.furniture.some((x) => !isStructure(x.kind)) ? '' : 'disabled'}>Clear furniture</button>
    </div>
  </div>
  ${renderBikeCheck()}
  ${renderSunPanel()}
  ${renderRenoPanel()}
  ${shoppingBox()}
  <details class="panel" ${f.walls.length ? '' : 'open'}>
    <summary><b>Floor settings</b></summary>
    <div class="grid2">
      <label class="field"><span>Name</span><input class="floor-name" value="${esc(f.name)}"></label>
      <label class="field"><span>Ceiling height (m)</span><input class="floor-h" type="number" step="0.05" min="2" max="6" value="${f.height}"></label>
      <label class="field"><span>New wall thickness</span><select class="wall-t">${[0.1, 0.12, 0.15, 0.2, 0.3, 0.35, 0.4].map((t) => `<option ${Number(localStorage.getItem('fp.wallT') || 0.12) === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="field"><span>Footprint</span><input disabled value="${bb ? `${(bb.maxX - bb.minX).toFixed(2)} × ${(bb.maxY - bb.minY).toFixed(2)} m` : '–'}"></label>
    </div>
    <details class="move-floor"><summary>Move whole floor</summary>
      <div class="grid2"><label class="field"><span>Δx (m)</span><input class="dx" type="number" step="0.05" value="0"></label><label class="field"><span>Δy (m)</span><input class="dy" type="number" step="0.05" value="0"></label></div>
      <button class="btn small do-move">Move</button>
    </details>
    ${store.project.floors.length > 1 ? '<button class="btn small ghost danger del-floor">Delete floor</button>' : ''}
  </details>
  ${f.underlay ? `
  <div class="panel">
    <h4>Original plan (underlay)</h4>
    <label class="field"><span>Opacity</span><input type="range" class="ul-op" min="0" max="1" step="0.05" value="${f.underlay.opacity}"></label>
    <p class="muted small">Alt + drag on empty space moves the image. Use Set scale (K) to fix the scale.</p>
    <div class="btn-row"><button class="btn small ghost danger ul-del">Remove image</button></div>
  </div>` : ''}
  <details class="panel help">
    <summary><b>Shortcuts</b></summary>
    <p class="muted small">V select · Shift+click or Shift+drag select several · B select area · Ctrl+A select all · H pan · W wall · R room by its corners · F room inside walls · D door · N window · S stairs · U furniture · P paint · M measure · K set scale · Backspace last point · Esc stop · E rotate · Del delete · Ctrl+D duplicate · Ctrl+C copy · Ctrl+V paste at the pointer · Ctrl+Shift+V paste in the same place · Space+drag pan</p>
  </details>`;
}

function bindDefaultPanel(side: HTMLElement) {
  const f = store.floor;
  bindSunPanel(side);
  bindRenoPanel(side);
  bindShoppingBox(side);
  side.querySelectorAll<HTMLLIElement>('.bike-list li').forEach((li) => {
    li.onclick = () => store.setUI({ selection: { type: 'furniture', id: li.dataset.fu! } }, 'select');
  });
  side.querySelectorAll<HTMLLIElement>('.room-list li').forEach((li) => {
    const r = f.rooms.find((x) => x.id === li.dataset.room)!;
    const name = li.querySelector<HTMLInputElement>('.rname')!;
    const type = li.querySelector<HTMLSelectElement>('.rtype')!;
    name.onchange = () => store.mutate(() => {
      r.name = name.value.trim() || r.name;
      const t = roomTypeFromName(r.name);
      if (t !== 'other') r.type = t;
    });
    name.onfocus = () => { store.ui.selection = null; };
    type.onchange = () => store.mutate(() => { r.type = type.value as typeof r.type; });
    li.querySelector('.rarea')!.addEventListener('click', () => store.setUI({ selection: { type: 'room', id: r.id } }, 'select'));
    li.querySelector('.floor-btn')!.addEventListener('click', () => { openFloorRoom = openFloorRoom === r.id ? null : r.id; renderSide(); });
    li.querySelectorAll<HTMLButtonElement>('.fl').forEach((b) => b.addEventListener('click', () => {
      openFloorRoom = null;
      store.mutate(() => { r.floor = b.dataset.floor as FloorKind; });
    }));
  });
  side.querySelector<HTMLButtonElement>('.detect-rooms')!.onclick = () => {
    const polys = detectRooms(f, 1.0);
    if (!polys.length) { toast('No enclosed rooms found. Make sure walls meet at corners.'); return; }
    store.mutate(() => {
      const kept = f.rooms;
      let n = kept.length;
      for (const poly of polys) {
        const c = poly.reduce((s, p) => ({ x: s.x + p.x / poly.length, y: s.y + p.y / poly.length }), { x: 0, y: 0 });
        if (kept.some((r) => pointInPoly(c, r.poly))) continue;
        f.rooms.push({ id: uid('r'), name: `Room ${++n}`, type: 'other', poly });
      }
    });
    toast(`Found ${polys.length} enclosed areas. Name them to set their type.`);
  };
  side.querySelector<HTMLButtonElement>('.furnish-all')!.onclick = () => openDesigner();
  side.querySelector<HTMLButtonElement>('.clear-fu')!.onclick = () => store.mutate(() => { f.furniture = f.furniture.filter((x) => isStructure(x.kind)); });
  side.querySelector<HTMLInputElement>('.floor-name')!.onchange = (e) => store.mutate(() => { f.name = (e.target as HTMLInputElement).value || f.name; }, 'meta');
  side.querySelector<HTMLInputElement>('.floor-h')!.onchange = (e) => store.mutate(() => { f.height = Math.max(2, Math.min(6, +(e.target as HTMLInputElement).value || 2.6)); });
  side.querySelector<HTMLSelectElement>('.wall-t')!.onchange = (e) => { localStorage.setItem('fp.wallT', (e.target as HTMLSelectElement).value); renderToolBar(); };
  side.querySelector<HTMLButtonElement>('.do-move')!.onclick = () => {
    const dx = +side.querySelector<HTMLInputElement>('.dx')!.value || 0, dy = +side.querySelector<HTMLInputElement>('.dy')!.value || 0;
    store.mutate(() => {
      const mv = (p: { x: number; y: number }) => { p.x += dx; p.y += dy; };
      for (const w of f.walls) { mv(w.a); mv(w.b); }
      for (const r of f.rooms) r.poly.forEach(mv);
      for (const fu of f.furniture) mv(fu);
      if (f.underlay) mv(f.underlay);
    });
  };
  side.querySelector<HTMLButtonElement>('.del-floor')?.addEventListener('click', async () => {
    if (!(await confirmBox({ title: `Delete the floor “${f.name}”?`, text: 'Everything on it goes too. Undo brings it back.', ok: 'Delete floor', danger: true }))) return;
    const at = store.project.floors.findIndex((x) => x.id === f.id);
    if (at < 0 || store.project.floors.length < 2) return;
    store.mutate((p) => { p.floors.splice(at, 1); store.ui.floorIndex = Math.max(0, store.ui.floorIndex - 1); }, 'floor');
  });
  const op = side.querySelector<HTMLInputElement>('.ul-op');
  if (op) {
    op.onpointerdown = () => store.checkpoint();
    op.oninput = () => { f.underlay!.opacity = +op.value; plan.render(); };
    op.onchange = () => store.changed('underlay');
  }
  side.querySelector<HTMLButtonElement>('.ul-del')?.addEventListener('click', () => store.mutate(() => { delete f.underlay; }));
}

/** Section drawing of a sloped ceiling: knee wall, slope, full height and the 1.5 m line. */
function slopeDiagram(H: number, knee: number, pitch: number): string {
  const rise = Math.tan((pitch * Math.PI) / 180), run = (H - knee) / rise;
  const W = 300, Ht = 74, k = Math.min((Ht - 14) / H, (W - 70) / (run + 0.8));
  const x0 = 24, y0 = Ht - 8, X = (m: number) => x0 + m * k, Y = (m: number) => y0 - m * k;
  const d15 = (1.5 - knee) / rise;
  let s = `<svg class="slope-diagram" viewBox="0 0 ${W} ${Ht}">`;
  s += `<path d="M${X(0)} ${Y(0)} L${X(0)} ${Y(knee)} L${X(run)} ${Y(H)} L${W - 6} ${Y(H)} L${W - 6} ${Y(0)} Z" fill="#eef1f6"/>`;
  if (d15 > 0 && 1.5 < H) s += `<path d="M${X(0)} ${Y(0)} L${X(0)} ${Y(knee)} L${X(d15)} ${Y(1.5)} L${X(d15)} ${Y(0)} Z" fill="#41506b" fill-opacity=".16"/><line x1="${X(d15)}" y1="${Y(0)}" x2="${X(d15)}" y2="${Y(1.5)}" stroke="#41506b" stroke-dasharray="4 2"/><text x="${X(d15) + 3}" y="${Y(0) - 3}" font-size="9" fill="#41506b">1.5 m at ${d15.toFixed(2)} m</text>`;
  s += `<path d="M${X(0)} ${Y(0)} L${X(0)} ${Y(knee)} L${X(run)} ${Y(H)} L${W - 6} ${Y(H)}" fill="none" stroke="#2f3b55" stroke-width="2.5" stroke-linejoin="round"/>`;
  s += `<line x1="8" y1="${Y(0)}" x2="${W - 6}" y2="${Y(0)}" stroke="#9aa1ad"/>`;
  s += `<text x="${X(0) - 4}" y="${Y(knee / 2) + 3}" font-size="9" text-anchor="end" fill="#2f3b55">${knee.toFixed(2)}</text>`;
  s += `<text x="${X(run) + 6}" y="${Y(H) + 11}" font-size="9" fill="#2f3b55">${H.toFixed(2)} m at ${run.toFixed(2)} m · ${pitch}°</text>`;
  return s + '</svg>';
}

function slopeBox(f: Floor, w: Wall): string {
  const sl = w.slope;
  const head = `<div class="slope-head"><div><b>Sloped ceiling</b> <span class="muted small">· skråvæg</span></div><label class="switch"><input type="checkbox" class="p-slope" ${sl ? 'checked' : ''}><span></span></label></div>`;
  if (!sl) return `<div class="slope-box">${head}<p class="muted small" style="margin:6px 0 0">For attic rooms under the roof: shows where the ceiling is low and flags furniture that does not fit.</p></div>`;
  return `<div class="slope-box on">${head}
    ${slopeDiagram(f.height, sl.knee, sl.pitch)}
    <div class="grid2">
      <label class="field"><span>Knee wall height (m)</span><input class="p-knee" type="number" step="0.05" min="0" max="${f.height}" value="${sl.knee}"></label>
      <label class="field"><span>Roof pitch (°)</span><input class="p-pitch" type="number" step="5" min="10" max="80" value="${sl.pitch}"></label>
    </div>
    <div class="btn-row"><span class="seg">${[30, 40, 45, 50].map((p) => `<button class="p-pitch-pre ${sl.pitch === p ? 'on' : ''}" data-p="${p}">${p}°</button>`).join('')}</span>
      <button class="btn small p-slope-flip" title="Put the slope on the other side of the wall">⇄ Other side</button></div>
    <div class="btn-row"><button class="btn small p-slope-par">Same on parallel walls</button></div>
  </div>`;
}

/** A small front view of each kind of railing, and of a full wall. */
function railIcon(style: RailStyle | 'wall'): string {
  const line = (d: string, w = 1.4, c = '#2a2b2e') => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
  const frame = line('M4 12H56', 2.4) + line('M6 12V35M30 12V35M54 12V35', 2);
  const xs = (from: number, to: number, step: number) => { const o: number[] = []; for (let x = from; x < to; x += step) o.push(x); return o; };
  const body = {
    wall: '<rect x="0" y="0" width="60" height="35" fill="#c9c4ba"/>',
    parapet: '<rect x="0" y="14" width="60" height="21" fill="#c9c4ba"/><rect x="0" y="12" width="60" height="3" fill="#8d9093"/>',
    bars: frame + line('M6 32H54') + line(xs(10, 54, 4).filter((x) => x !== 30).map((x) => `M${x} 12V32`).join(''), 0.9),
    glass: '<rect x="8" y="14" width="20" height="19" fill="#a9d3e2"/><rect x="32" y="14" width="20" height="19" fill="#a9d3e2"/>' + frame,
    rails: frame + line('M6 17H54M6 21.5H54M6 26H54M6 30.5H54', 1),
    wood: xs(5, 54, 5).map((x) => `<rect x="${x}" y="14" width="4" height="19" fill="#b98550"/>`).join('') + line('M4 12H56', 2.8, '#8f6236'),
  }[style];
  return `<svg viewBox="0 0 60 40" preserveAspectRatio="none" aria-hidden="true">${body}<path d="M0 36H60" stroke="#9aa1ad" stroke-width="1.5"/></svg>`;
}

/** Pick a railing or a full wall: for one wall, or for all outer sides of a balcony. */
function railBox(now: Rail | 'wall' | 'open' | 'mixed', title: string, hint: string): string {
  const rail = typeof now === 'object' ? now : null;
  const tile = (id: RailStyle | 'wall', label: string) => { const on = rail ? rail.style === id : now === id; return `<button class="rail-look${on ? ' on' : ''}" data-rail="${id}" aria-pressed="${on}">${railIcon(id)}<span>${label}</span></button>`; };
  return `<div class="field"><span>${title}</span><div class="looks" style="--n:3">${tile('wall', 'Full wall')}${RAIL_STYLES.map((s) => tile(s.id, s.label)).join('')}</div></div>
    ${rail ? `<div class="grid2"><label class="field"><span>Height (m)</span><input class="p-rail-h" type="number" step="0.05" min="0.3" max="2" value="${rail.height}"></label>
      ${rail.style === 'parapet' ? '' : `<label class="field"><span>Metal</span><select class="p-rail-c">${RAIL_COLORS.map((c) => `<option value="${c.id}" ${(rail.color ?? 'black') === c.id ? 'selected' : ''}>${c.label}</option>`).join('')}</select></label>`}</div>` : ''}
    <p class="muted small">${hint}</p>`;
}

function bindRailBox(side: HTMLElement, now: Rail | 'wall' | 'open' | 'mixed', set: (rail: Rail | null) => void) {
  const rail = typeof now === 'object' ? now : null;
  side.querySelectorAll<HTMLButtonElement>('.rail-look').forEach((b) => { b.onclick = () => set(b.dataset.rail === 'wall' ? null : newRail(b.dataset.rail as RailStyle, rail)); });
  side.querySelector<HTMLInputElement>('.p-rail-h')?.addEventListener('change', (e) => set({ ...rail!, height: Math.max(0.3, Math.min(2, +(e.target as HTMLInputElement).value || RAIL_HEIGHT)) }));
  side.querySelector<HTMLSelectElement>('.p-rail-c')?.addEventListener('change', (e) => set({ ...rail!, color: (e.target as HTMLSelectElement).value as RailColor }));
}

const GROUP_TYPES: { type: RefType; one: string; more: string; ic: string }[] = [
  { type: 'furniture', one: 'piece of furniture', more: 'pieces of furniture', ic: 'furniture' }, { type: 'wall', one: 'wall', more: 'walls', ic: 'wall' },
  { type: 'opening', one: 'door or window', more: 'doors and windows', ic: 'door' }, { type: 'room', one: 'room', more: 'rooms', ic: 'room' },
];
/** The panel of several selected things: how many of each kind, to keep or leave out a kind, and what can be done with all. */
function renderGroup(items: Ref[]): string {
  const rows = GROUP_TYPES.map((t) => ({ ...t, n: items.filter((r) => r.type === t.type).length })).filter((t) => t.n);
  const fus = items.filter((r) => r.type === 'furniture').length;
  return `<div class="panel group-panel"><div class="panel-head"><h4>${items.length} selected</h4><button class="icon-btn deselect" title="Close">✕</button></div>
    <ul class="group-kinds">${rows.map((t) => `<li>${icon(t.ic)}<span><b>${t.n}</b> ${t.n === 1 ? t.one : t.more}</span>${rows.length > 1 ? `<button class="btn small g-only" data-type="${t.type}">Only these</button><button class="icon-btn g-out" data-type="${t.type}" title="Leave out" aria-label="Leave out the ${t.more}">✕</button>` : ''}</li>`).join('')}</ul>
    <p class="muted small">Drag any of them in the plan to move them all, or use the arrow keys. Shift + click adds one more or leaves one out.</p>
    <div class="btn-row">${fus === items.length ? `<button class="btn small g-turn">${icon('rotr')} Turn</button><button class="btn small g-mirror" title="Mirror them as a whole, left to right in the plan (Shift+M)">${icon('mirror')} Mirror</button>` : ''}${fus ? `<button class="btn small g-dup">${icon('duplicate')} ${fus < items.length ? 'Duplicate furniture' : 'Duplicate'}</button>` : ''}<button class="btn small p-copy" title="Copy, to paste here, on another floor or in another design (Ctrl+C)">${icon('copy')} Copy</button><button class="btn small danger p-del">${icon('trash')} Delete</button></div></div>${groupProps(store.floor, piecesOf(items), groupHost)}`;
}
const piecesOf = (items: Ref[]) => { const ids = new Set(items.filter((r) => r.type === 'furniture').map((r) => r.id)); return store.floor.furniture.filter((x) => ids.has(x.id)); };
const groupHost: GroupHost = { reach: (fu, f) => reachOf(fu, f), floorPicker };

function renderProps(): string {
  const f = store.floor;
  const sel = store.ui.selection!;
  if (sel.type === 'many') return renderGroup(sel.items);
  const head = (t: string) => `<div class="panel-head"><h4>${t}</h4><button class="icon-btn deselect" title="Close">✕</button></div>`;
  if (sel.type === 'wall') {
    const w = f.walls.find((x) => x.id === sel.id);
    if (!w) return '';
    return `<div class="panel">${head(w.rail ? 'Railing' : 'Wall')}
      <div class="grid2">
        <label class="field"><span>Length (m)</span><input class="p-len" type="number" step="0.01" value="${wallLen(w).toFixed(2)}"></label>
        <label class="field"><span>Thickness (m)</span><input class="p-th" type="number" step="0.01" min="0.05" max="0.8" value="${w.thickness}"></label>
      </div>
      ${railBox(w.rail ?? 'wall', 'Shown as', w.rail ? 'To change the whole balcony at once, select the balcony instead.' : 'For a balcony or an open stairwell, pick a railing.')}
      ${w.rail ? '' : wallPaintBox(w)}
      <label class="check"><input type="checkbox" class="p-ext" ${w.exterior ? 'checked' : ''}> Exterior wall (facade material)</label>
      ${w.rail ? '' : `<label class="field"><span>Renovation</span><select class="p-remove"><option value="">Keep this wall</option><option value="light" ${w.remove === 'light' ? 'selected' : ''}>Take it down (partition)</option><option value="bearing" ${w.remove === 'bearing' ? 'selected' : ''}>Open it up (load-bearing, needs a beam)</option></select></label>
      ${slopeBox(f, w)}`}
      <div class="btn-row"><button class="btn small add-door">+ ${w.rail ? 'Gate' : 'Door'}</button>${w.rail ? '' : '<button class="btn small add-window">+ Window</button>'}</div>
      <div class="btn-row"><button class="btn small p-copy" title="Copy it with its doors and windows (Ctrl+C)">${icon('copy')} Copy</button><button class="btn small ghost danger p-del">Delete ${w.rail ? 'railing' : 'wall'}</button></div>
      <p class="muted small">Drag the wall to move it, drag its end points to reshape.</p></div>`;
  }
  if (sel.type === 'opening') {
    const o = f.openings.find((x) => x.id === sel.id);
    const w = o && f.walls.find((x) => x.id === o.wallId);
    return o && w ? openingPanel(f, w, o, head) + windowRow(f, o, dressThumb()) : '';
  }
  if (sel.type === 'room') {
    const r = f.rooms.find((x) => x.id === sel.id);
    if (!r) return '';
    return `<div class="panel">${head('Room')}
      <label class="field"><span>Name</span><input class="p-name" value="${esc(r.name)}"></label>
      <label class="field"><span>Type</span><select class="p-type">${ROOM_TYPES.map((t) => `<option value="${t}" ${t === r.type ? 'selected' : ''}>${ROOM_TYPE_LABEL[t].en} · ${ROOM_TYPE_LABEL[t].da}</option>`).join('')}</select></label>
      ${sizeBox(r)}
      <div class="grid2"><label class="field"><span>Area</span><input disabled value="${fmtArea(polyArea(r.poly))}"></label>
      <label class="field"><span>Brochure area (m²)</span><input class="p-listed" type="number" step="0.1" value="${r.listedArea ?? ''}"></label></div>
      ${(() => { const low = lowArea(f, r.poly); return low > 0.05 ? `<p class="muted small">Sloped ceiling: <b>${fmtArea(low)}</b> has less than 1.5 m headroom, so <b>${fmtArea(Math.max(0, polyArea(r.poly) - low))}</b> is usable at full height.</p>` : ''; })()}
      ${isOutdoor(r) ? railBox(railingOf(f, r), 'Railing', 'Goes on every outer side; the walls of the house stay. To change one side, select that side.') : ''}
      ${roomPaintBox(r)}
      <div class="field"><span>Floor · ${FLOOR[floorOf(r)].label} <span class="muted">(${FLOOR[floorOf(r)].da})</span></span>${floorPicker(floorOf(r), true)}</div>
      <div class="btn-row"><button class="btn small p-floor-all">Use this floor in every room</button><button class="btn small p-floor-part" title="Tiles around a stove, for example">Other floor in a part…</button></div>
      <div class="btn-row"><button class="btn small primary p-furnish" title="Furnish this room in a style you choose">✦ Furnish room…</button><button class="btn small ghost danger p-del">Delete room</button></div>
      <p class="muted small">Drag the square handles on the corners to reshape only the floor, without its walls.</p></div>`;
  }
  const fu = f.furniture.find((x) => x.id === sel.id);
  if (!fu) return '';
  const def = DEF[fu.kind];
  const bike = BIKE[fu.kind];
  const model = modelInfo(fu.kind);
  const flush = !!def?.ceiling && def.z === undefined && fu.z === undefined;
  let extra = '';
  if (bike) {
    const mount = fu.mount ?? 'floor';
    const fit = checkBikes(f, store.ui.floorIndex > 0).get(fu.id);
    extra += `<div class="fit ${fit?.ok === false ? 'bad' : 'good'}">${fit?.ok === false ? '' : `<b>✓ Fits${fit?.path ? ' and can get out' : ''}</b>`}${(fit?.issues ?? []).map((i) => `<p class="${i.level}">${i.level === 'error' ? '✕' : '!'} ${esc(i.text)}</p>`).join('')}
      ${fit?.path ? '<p class="muted small">The green line shows the way out.</p>' : ''}</div>
      <label class="field"><span>My bike</span><select class="p-mybike"><option value="">– generic ${esc(bike.label.toLowerCase())} –</option>${myBikes().map((m) => `<option value="${m.id}" ${m.id === fu.bikeId ? 'selected' : ''}>${esc(m.name)} · ${esc(m.model)}</option>`).join('')}</select></label>`;
    extra += `<label class="field"><span>Name (shown in plan)</span><input class="p-name" placeholder="e.g. Anna's cargo bike" value="${esc(fu.name ?? '')}"></label>
      <label class="field" ${fu.bikeId ? 'hidden' : ''}><span>Bike type</span><select class="p-bike">${BIKES.map((b) => `<option value="${b.kind}" ${b.kind === fu.kind ? 'selected' : ''}>${b.label} · ${b.da}</option>`).join('')}</select></label>
      <label class="field"><span>Storage</span><select class="p-mount">${bike.mounts.map((m) => `<option value="${m}" ${m === mount ? 'selected' : ''}>${MOUNT_LABEL[m].en} · ${MOUNT_LABEL[m].da}</option>`).join('')}</select></label>
      <div class="field"><span>Frame colour</span><div class="swatches">${BIKE_COLORS.map(([c, n]) => `<button class="sw ${(fu.color ?? bike.color) === c ? 'on' : ''}" data-c="${c}" title="${n}" style="background:${c}"></button>`).join('')}<input type="color" class="p-color" value="${fu.color ?? bike.color}" title="Custom colour"></div></div>`;
    if (mount === 'wall-vertical' || mount === 'wall-horizontal')
      extra += `<label class="field"><span>Lowest point above floor (m)</span><input class="p-z" type="number" step="0.05" min="0" value="${fu.z ?? defaultBikeZ(mount)}"></label>`;
    extra += holderRow(fu);
  } else if (def?.wall || def?.ceiling || def?.onTop || def?.lifts) {
    if (fu.kind === 'projector-screen') {
      const down = fu.down !== false;
      extra += `<div class="field"><span>Screen</span><div class="seg p-screen"><button data-down="1" class="${down ? 'on' : ''}">▼ Pulled down</button><button data-down="0" class="${down ? '' : 'on'}">▲ Rolled up</button></div></div>`;
    }
    if (isDressing(fu.kind)) extra += dressRows(f, fu, dressThumb(fu));
    extra += holderRow(fu);
    if (standsOn(fu.kind)) extra += standRow(f, fu);
    const zLabel: Record<string, string> = { pendant: 'Bottom of lamp above floor (m)', 'projector-screen': 'Case height above floor (m)', projector: 'Stands at (m above floor: the table or shelf top)', 'projector-ceiling': 'Bottom of projector above floor (m)' };
    if (flush) extra += '<p class="muted small">It sits against the ceiling.</p>';
    else extra += `<label class="field"><span>${zLabel[fu.kind] ?? (def.ceiling ? 'Bottom above floor (m)' : 'Height above floor (m)')}</span><input class="p-z" type="number" step="0.05" min="0" value="${fu.z ?? def.z ?? 0}"></label>`;
  }
  if (hasMotif(fu.kind) || shopItem(fu.kind)?.like === 'wall-art') extra += `<label class="field"><span>Picture</span><select class="p-motif">${MOTIFS.map((m, i) => `<option value="${i}" ${i === (fu.motif ?? 0) ? 'selected' : ''}>${m}</option>`).join('')}</select></label>`;
  if (isTvMount(fu.kind)) {
    const post = postOf(f, fu);
    extra += `<div class="field"><span>Screen (inches)</span><div class="btn-row">${TV_INCHES.map((v) => `<button class="btn small p-tv-in${Math.abs(fu.w - tvWidth(v)) < 0.006 ? ' on' : ''}" data-w="${tvWidth(v)}">${v}″</button>`).join('')}</div></div>
      <p class="muted small">${post ? `Hangs on the ${esc((DEF[post.kind]?.label ?? 'post').toLowerCase())} and moves with it. Drag it around the post, or press Turn for the next side.` : 'Drag it near a post (a column) or a wall, and it hangs itself on it. Shift leaves it free.'}</p>`;
  }
  if (isTvStand(fu.kind)) extra += `<div class="field"><span>TV on it (inches)</span><div class="seg p-stand-tv">${STAND_SCREENS.map((v) => `<button data-v="${v}" class="${v === screenOn(fu) ? 'on' : ''}" aria-pressed="${v === screenOn(fu)}">${screenName(v)}</button>`).join('')}</div></div>`;
  if (fu.kind === 'secretary') extra += `<div class="field"><span>Writing surface</span><div class="seg p-secretary"><button data-down="0" class="${fu.down ? '' : 'on'}" aria-pressed="${!fu.down}">Closed</button><button data-down="1" class="${fu.down ? 'on' : ''}" aria-pressed="${!!fu.down}">Folded down</button></div></div>`;
  if (isReadingBench(fu.kind)) extra += `<div class="field"><span>Seat</span><div class="seg p-cushions"><button data-v="0" class="${fu.cushions ? '' : 'on'}" aria-pressed="${!fu.cushions}">Bare wood</button><button data-v="1" class="${fu.cushions ? 'on' : ''}" aria-pressed="${!!fu.cushions}">Cushions</button></div></div>`;
  if (isMachine(fu.kind)) extra += stackRow(f, fu);
  const tall = (isStructure(fu.kind) && !isTerraceSteps(fu.kind) && !isFloorArea(fu.kind)) || hasOwnHeight(fu.kind);
  const cornered = goesInCorner(fu.kind);
  const wallish = def?.wall || def?.against || (bike && isWallMount(fu.mount));
  const color = fu.color ?? defaultColor(fu.kind);
  const shop = shopItem(fu.kind);
  const sold = shop && soldSize(shop, fu.w, fu.d), resized = shop && !sold, otherWay = resized && cornered && !!soldSize(shop, fu.d, fu.w);
  const colorRow = bike || shop ? '' : finishRow(fu);
  const room = f.rooms.find((r) => r.poly.length > 2 && pointInPoly({ x: fu.x, y: fu.y }, r.poly));
  const canFix = !bike && !KEEP_KINDS.has(fu.kind);
  const act = (cls: string, ic: string, label: string, extraCls = '', title = '') => `<button class="${cls}${extraCls}"${title ? ` title="${title}"` : ''}><b>${ic}</b>${label}</button>`;
  const rot = ((fu.rot % 360) + 360) % 360;
  return `<div class="panel item-panel">
    <div class="item-head" style="--tint:${color}">
      <div class="item-thumb">${thumb(fu.kind, fu.w, fu.d, fu.bikeId, fu.color, { mat: fu.mat, finish: fu.finish, accent: fu.accent, stairs: fu.stairs, trim: fu.trim, h: fu.h, bare: fu.bare, loose: fu.loose, floor: fu.floor, motif: fu.motif, screen: fu.screen, down: fu.down, drape: fu.drape, style: fu.style, mirrored: fu.mirrored })}</div>
      <div class="item-title"><h4>${esc(fu.name ?? def?.label ?? fu.kind)}</h4><span>${def && !fu.name ? `${esc(def.da)} · ` : ''}${room ? `in ${esc(room.name)} · ` : ''}${fu.w.toFixed(2)} × ${fu.d.toFixed(2)} m</span></div>
      <button class="icon-btn deselect" title="Close (Esc)">✕</button>
    </div>
    <div class="item-acts">
      ${act('p-rotl', icon('rotl'), 'Turn', '', 'Turn 90° left (Shift+E)')}${act('p-rotr', icon('rotr'), 'Turn', '', 'Turn 90° right (E)')}${canMirror(fu) ? act('p-mirror', icon('mirror'), 'Mirror', '', 'Mirror: left becomes right (Shift+M)') : ''}${act('p-dup', icon('duplicate'), 'Duplicate', '', 'Duplicate: another one beside it (Ctrl+D)')}${act('p-copy', icon('copy'), 'Copy', '', 'Copy, to paste here, on another floor or in another design (Ctrl+C)')}
      ${canFix ? act('p-fix', icon('lock'), fu.fixed ? 'Fixed' : 'Fix', fu.fixed ? ' on' : '', 'Fixed: part of the home as drawn on the plan. The designer keeps it and furnishes around it.') : ''}
      ${act('p-del', icon('trash'), 'Delete', ' danger', 'Delete (Del)')}
    </div>
    ${shop ? `<p class="muted small">${esc(shop.finish)}. ${esc(shop.note ?? '')}</p>
    ${resized && !otherWay ? '<div class="headroom-warn"><b>Not the size it is sold in.</b></div>' : ''}
    ${otherWay || fu.mirrored ? `<div class="headroom-warn"><b>Mirrored.</b> Check that ${esc(shop.shop)} sells it this way round.</div>` : ''}
    ${shop.positions ? `<div class="field"><span>Position (${shop.opensToFront ? 'depth' : 'length'} in cm)</span><div class="seg p-position">${shop.positions.map((p, i) => { const on = sold?.w === p.w && sold.d === p.d; return `<button data-i="${i}" class="${on ? 'on' : ''}" aria-pressed="${on}"><span>${esc(p.name)}<br>${Math.round((shop.opensToFront ? p.d : p.w) * 100)}</span></button>`; }).join('')}</div></div>` : ''}
    <div class="btn-row shop-row"><a class="btn small" href="${esc((sold ?? shop).url)}" target="_blank" rel="noopener">See it at ${esc(shop.shop)} ↗</a>${resized ? '<button class="btn small p-shop-size">Back to real size</button>' : ''}</div>` : ''}
    ${shoppingRow(fu)}
    ${fu.kind.startsWith('c-') ? `<div class="btn-row"><button class="btn small p-edit-mine">✎ Edit item (size, photo, shape)</button></div>` : ''}
    ${(() => { const hr = headroom(f, fu); return hr ? `<div class="headroom-warn"><b>Too tall for the sloped ceiling.</b> It is ${hr.top.toFixed(2)} m high, the ceiling above it is only ${hr.ceiling.toFixed(2)} m. Move it away from the low wall or pick a lower piece.</div>` : ''; })()}
  </div>
  <div class="panel">
    ${extra}
    ${isStructure(fu.kind) && !isBeam(fu.kind) && !isTerraceSteps(fu.kind) && !isFloorArea(fu.kind) ? structureTypeRow(fu) : ''}
    ${colorRow}
    <div class="field"><span>Size</span><div class="grid3">
      <label class="unit-input"><small>${cornered ? 'Right side' : 'Width'}</small><input class="p-fw" type="number" step="0.05" min="0.1" value="${fu.w}"><i>m</i></label>
      <label class="unit-input"><small>${cornered ? 'Left side' : sofaShapeOf(fu.kind) ? 'Chaise' : 'Depth'}</small><input class="p-fd" type="number" step="0.05" min="0.1" value="${fu.d}"><i>m</i></label>
      <label class="unit-input${tall ? '' : ' ro'}"><small>Height</small>${tall ? `<input class="p-fh" type="number" step="0.05" min="${isBeam(fu.kind) ? 0.05 : 0.2}" max="8" value="${+(fu.h ?? (isStructure(fu.kind) ? reachOf(fu, f) : isLong(fu.kind) ? f.height - (fu.z ?? 0) : def.h)).toFixed(2)}">` : `<input disabled value="${isTerraceSteps(fu.kind) ? (raisedOf(store.project) || DOORSTEP).toFixed(2) : isTvMount(fu.kind) ? tvHeight(fu.w).toFixed(2) : def?.h ? def.h.toFixed(2) : '–'}">`}<i>m</i></label>
    </div></div>
    ${isStructure(fu.kind) ? structureRows(fu, reachOf(fu, f)) : ''}
    ${sofaShape(fu.kind) && !cornered ? `<div class="field"><span>Chaise, as you face the sofa</span><div class="seg p-chaise">${CHAISE_SIDES.map(([k, n]) => `<button data-kind="${k}" class="${k === fu.kind ? 'on' : ''}" aria-pressed="${k === fu.kind}">${n}</button>`).join('')}</div></div>` : ''}
    ${cornered ? `${Math.abs(fu.w - fu.d) > 0.001 ? '<div class="btn-row"><button class="btn small p-swap">⇄ Swap the sides</button></div>' : ''}<p class="muted small">Left and right as you face the corner.${isAngled(fu.kind) ? '' : isReadingBench(fu.kind) ? ' The left end comes 60 cm out from the wall and the right end 30 cm, in proportion when you change the sides.' : isCornerBench(fu.kind) ? ' Each side can be as long as the wall allows. The height is that of the back rest: the upper seat is 50 cm below it.' : isCornerSofa(fu.kind) ? ' Each side can be as long as you like; seats are about 75 cm.' : ' Each side can be as long as the wall allows; doors are about 50 cm.'}</p>` : ''}
    ${unitWidths(fu.kind).length > 1 ? `<div class="field"><span>Standard widths (cm)</span><div class="btn-row">${unitWidths(fu.kind).map((v) => `<button class="btn small p-unit-w${Math.abs(fu.w - v) < 0.002 ? ' on' : ''}" data-w="${v}">${Math.round(v * 100)}</button>`).join('')}</div></div>` : ''}
    <div class="field"><span>Angle</span><div class="rot-row">
      <label class="unit-input"><input class="p-rot" type="number" step="1" value="${+rot.toFixed(1)}" aria-label="Angle in degrees"><i>°</i></label>
      <input class="p-rot-range" type="range" min="0" max="355" step="5" value="${rot}" aria-label="Angle">
    </div>
    <div class="turn-row">${[-45, -15, -5, 5, 15, 45].map((v) => `<button class="btn small p-turn" data-by="${v}" title="Turn ${Math.abs(v)}° ${v < 0 ? 'left' : 'right'}">${v < 0 ? `↺ ${-v}°` : `${v}° ↻`}</button>`).join('')}</div></div>
    ${hasChairs(fu.kind) ? chairRow(f, fu) : ''}
    ${wallish || linesUp(fu.kind) ? `<div class="btn-row"><button class="btn small p-snap">${isTvMount(fu.kind) ? 'Hang on the nearest post or wall' : 'Snap to wall'}</button></div>` : ''}
    <p class="muted small item-help">Drag to move · handles resize · the round knob turns (Shift = fine)${isStructure(fu.kind) ? isTerraceSteps(fu.kind) ? '. Shift or Alt leaves it free of the terrace. It stays when you hide or clear the furniture.' : isFloorArea(fu.kind) ? '. It lies on the floor of the room, under rugs and furniture, and stays when you hide or clear the furniture.' : isBeam(fu.kind) ? '. It lies under the ceiling, over everything else, and stays when you hide or clear the furniture.' : '. It can stand in a wall, and stays when you hide or clear the furniture.' : ' · walls stop it; drag on into the next room and it hops over. Alt ignores walls.'}</p>
  </div>
  ${thingsPanel(f, fu, (o) => thumb(o.kind, o.w, o.d, undefined, o.color, { mat: o.mat, style: o.style }))}
  <details class="panel model-panel"${model ? ' open' : ''}><summary>3D model <span class="muted">· ${model ? esc(model.name) : 'built-in'}</span></summary>
    <p class="muted small">${model ? `Real model <b>${esc(model.name)}</b> for every ${esc(def?.label ?? fu.kind)}${model.yaw ? `, turned ${model.yaw}°` : ''}.` : 'Upload a .glb to use a real model for every item of this type.'}</p>
    <div class="btn-row"><label class="btn small file-btn">${model ? 'Replace' : 'Upload'} .glb<input type="file" class="p-glb" accept=".glb,.gltf" hidden></label>
    ${model ? '<button class="btn small p-yaw">Turn model 90°</button><button class="btn small ghost p-unglb">Use built-in</button>' : ''}</div>
    ${bike ? '<p class="muted small">Bike models should be modelled along their length with wheels on the ground; they are then hung or hoisted like the built-in bike.</p>' : ''}
  </details>`;
}

/** A washer and a dryer on top of each other: make the pair, or put them side by side. */
function stackRow(f: Floor, fu: Furniture): string {
  const under = machineUnder(f, fu), other = under ?? machineOver(f, fu), label = (o: Furniture) => (DEF[o.kind]?.label ?? 'machine').toLowerCase();
  if (other) return `<div class="field"><span>Stacked</span><p class="muted small">${under ? 'Stands on' : 'Under'} the ${esc(label(other))}. They move and turn together when you move the lower one.</p><div class="btn-row"><button class="btn small p-stack-other">Select the ${esc(label(other))}</button><button class="btn small p-unstack">Put side by side</button></div></div>`;
  const kind = isDryer(fu.kind) ? 'washer' : 'dryer', near = machineToPair(f, fu);
  return `<div class="field"><span>Stack</span><div class="btn-row"><button class="btn small p-stack">${near ? `Stack with the ${esc(label(near))}` : kind === 'dryer' ? '＋ Dryer on top' : '＋ Washer under it'}</button></div><p class="muted small">Or drag one onto the other.</p></div>`;
}

/** What a small piece stands on: every top or shelf at its place, and the floor. */
function standRow(f: Floor, fu: Furniture): string {
  const at = fu.z ?? DEF[fu.kind].z ?? 0, places = placesFor(f, fu), n = new Map<string, number>();
  for (const p of places) n.set(p.on.id, (n.get(p.on.id) ?? 0) + 1);
  const name = (p: (typeof places)[number]) => `${p.on.name ?? DEF[p.on.kind]?.label ?? 'Piece'}${n.get(p.on.id)! > 1 ? `, ${Math.round(p.z * 100)} cm` : ''}`;
  const button = (z: number, label: string) => `<button class="btn small p-stand${Math.abs(z - at) < 0.012 ? ' on' : ''}" data-z="${z}">${esc(label)}</button>`;
  return `<div class="field"><span>Stands on</span><div class="btn-row">${button(0, 'Floor')}${places.map((p) => button(p.z, name(p))).join('')}</div></div>`;
}

/** Pictures of the kinds of column or stairs, to switch between them. */
function structureTypeRow(fu: Furniture): string {
  const column = isColumn(fu.kind), s = column ? 0.2 : 2, p = s * 0.62;
  const pic = (kind: string) => `<svg viewBox="${-p} ${-p} ${2 * p} ${2 * p}" class="fu-thumb"><g class="fu" style="--c:#8b8e92">${structureSymbol({ kind, w: kind === 'stairs' ? 0.9 : s, d: s, stairs: { turn: fu.stairs?.turn, corner: fu.stairs?.corner } })}</g></svg>`;
  return `<div class="field"><span>Type</span><div class="type-row">${(column ? COLUMN_TYPES : STAIR_TYPES).map(([k, n]) => `<button class="p-st-kind${k === fu.kind ? ' on' : ''}" data-kind="${k}" aria-pressed="${k === fu.kind}">${pic(k)}${n}</button>`).join('')}</div></div>`;
}

/** The floor above the one shown. */
const floorAbove = () => store.project.floors[store.ui.floorIndex + 1];
/** How high a column or stairs go when they have no height of their own. */
/** (A beam only goes down, by its own height.) */
const reachOf = (fu: Furniture, f: Floor) => (isBeam(fu.kind) ? DEF[fu.kind].h : isStairs(fu.kind) && floorAbove() ? f.height + SLAB : f.height);

/** The options of a column or stairs. */
function structureRows(fu: Furniture, floorHeight: number): string {
  const seg = (label: string, key: string, now: string, opts: [string, string][]) => `<div class="field"><span>${label}</span><div class="seg p-st" data-key="${key}">${opts.map(([v, n]) => `<button data-v="${v}" class="${v === now ? 'on' : ''}">${n}</button>`).join('')}</div></div>`;
  const reach = `<div class="field"><span>Goes up</span><div class="seg p-st-full"><button data-v="1" class="${fu.h ? '' : 'on'}">${isStairs(fu.kind) && floorAbove() ? 'To the floor above' : 'To the ceiling'}</button><button data-v="0" class="${fu.h ? 'on' : ''}">Own height</button></div></div>`;
  if (isTerraceSteps(fu.kind)) return '<p class="muted small">Goes from the terrace down to the ground: drag it near the edge of a terrace and it turns to it. More depth gives more steps. How high the house stands is set in the Exterior view.</p>';
  if (isFloorArea(fu.kind)) return `<div class="field"><span>Floor · ${FLOOR[areaFloor(fu)].label} <span class="muted">(${FLOOR[areaFloor(fu)].da})</span></span>${floorPicker(areaFloor(fu), true)}</div>`;
  if (isBeam(fu.kind)) return '<p class="muted small">Width is how long the beam is, height how far it comes down from the ceiling.</p>';
  if (isColumn(fu.kind)) {
    const size = (v: number) => Math.abs(fu.w - v) < 0.002 && Math.abs(fu.d - v) < 0.002;
    return `${reach}<div class="field"><span>Usual sizes (cm)</span><div class="btn-row">${[0.1, 0.15, 0.2, 0.25, 0.3, 0.4].map((v) => `<button class="btn small p-col-size${size(v) ? ' on' : ''}" data-v="${v}">${Math.round(v * 100)}</button>`).join('')}</div></div>
      <label class="check"><input type="checkbox" class="p-trim" ${fu.trim ? 'checked' : ''}> ${fu.kind === 'column-steel' ? 'Foot and top plates' : 'With a base and a top'}</label>`;
  }
  const o = fu.stairs ?? {}, spiral = fu.kind === 'stairs-spiral', a = stairFacts(fu, floorHeight), rail = railSide(fu);
  const up = wellsIn(store.project, store.ui.floorIndex + 1).some((w) => w.stairs.id === fu.id) ? `<div class="field"><span>Comes up on ${esc(floorAbove().name)}</span><div class="btn-row"><button class="btn small p-st-up">Show it there</button></div></div>
    <label class="check"><input type="checkbox" class="p-guard" ${o.guard === false ? '' : 'checked'}> Railing around the opening upstairs</label>` : '';
  return `${reach}${up}
    ${turns(fu.kind) ? seg('Turns, going up', 'turn', o.turn ?? 'right', [['left', '↰ Left'], ['right', '↱ Right']]) : ''}
    ${hasCorner(fu.kind) ? seg('Corner', 'corner', o.corner ?? 'landing', [['landing', 'Landing'], ['winders', 'Turning steps']]) : ''}
    ${seg('Steps', 'under', o.under ?? 'closed', [['closed', 'Closed'], ['open', 'Open'], ['solid', 'Boxed in']])}
    ${seg('Handrail, going up', 'rail', spiral ? (rail === 'none' ? 'none' : 'both') : rail, spiral ? [['none', 'None'], ['both', 'Outside']] : [['none', 'None'], ['left', 'Left'], ['right', 'Right'], ['both', 'Both']])}
    <div class="field"><span>Measures</span><div class="grid3">
      <label class="unit-input"><small>Steps</small><input class="p-st-steps" type="number" step="1" min="${STEPS.min}" max="${STEPS.max}" value="${a.steps}"></label>
      ${hasCorner(fu.kind) ? `<label class="unit-input"><small>Flight</small><input class="p-st-flight" type="number" step="0.05" min="0.4" value="${+flightWidth(fu).toFixed(2)}"><i>m</i></label>` : ''}
    </div></div>
    <p class="muted small">Each step is ${(a.rise * 100).toFixed(1)} cm high and ${(a.going * 100).toFixed(1)} cm deep: ${a.words} (${Math.round(a.angle)}°).</p>
    <label class="check"><input type="checkbox" class="p-runner" ${o.runner ?? (fu.kind === 'stairs' && (o.under ?? 'closed') === 'closed') ? 'checked' : ''} ${spiral ? 'disabled' : ''}> Carpet on the steps</label>`;
}

function bindStructure(side: HTMLElement, fu: Furniture, floorHeight: number) {
  const all = (s: string, fn: (b: HTMLElement) => void) => side.querySelectorAll<HTMLElement>(s).forEach((b) => b.addEventListener('click', () => store.mutate(() => fn(b))));
  const num = (s: string, lo: number, hi: number, fn: (v: number) => void) => side.querySelector<HTMLInputElement>(s)?.addEventListener('change', (e) => { const v = parseFloat((e.target as HTMLInputElement).value); store.mutate(() => { if (Number.isFinite(v)) fn(Math.max(lo, Math.min(hi, v))); }); });
  // always a new object: a copy of the item may share the old one
  const set = (o: Partial<StairOpts>) => { fu.stairs = { ...fu.stairs, ...o }; };
  all('.p-st-kind', (b) => changeStructure(fu, b.dataset.kind!));
  all('.p-st button', (b) => set({ [b.parentElement!.dataset.key!]: b.dataset.v }));
  all('.p-st-full button', (b) => { if (b.dataset.v === '1') delete fu.h; else fu.h ??= isColumn(fu.kind) ? Math.max(0.2, +(floorHeight - 0.2).toFixed(2)) : floorHeight; });
  all('.fl', (b) => { fu.floor = b.dataset.floor as FloorKind; });
  all('.p-col-size', (b) => { fu.w = fu.d = +b.dataset.v!; });
  num('.p-fh', isBeam(fu.kind) ? 0.05 : 0.2, isBeam(fu.kind) ? 1 : 8, (v) => { if (Math.abs(v - floorHeight) < 0.001) delete fu.h; else fu.h = v; });
  num('.p-st-steps', STEPS.min, STEPS.max, (v) => set({ steps: Math.round(v) }));
  num('.p-st-flight', 0.4, 3, (v) => set({ flight: v }));
  side.querySelector('.p-trim')?.addEventListener('change', (e) => store.mutate(() => { if ((e.target as HTMLInputElement).checked) fu.trim = true; else delete fu.trim; }));
  side.querySelector('.p-st-up')?.addEventListener('click', () => store.setUI({ floorIndex: store.ui.floorIndex + 1, selection: null }, 'floor'));
  side.querySelector('.p-guard')?.addEventListener('change', (e) => store.mutate(() => { const { guard: _g, ...rest } = fu.stairs ?? {}; fu.stairs = (e.target as HTMLInputElement).checked ? rest : { ...rest, guard: false }; }));
  side.querySelector('.p-runner')?.addEventListener('change', (e) => store.mutate(() => set({ runner: (e.target as HTMLInputElement).checked })));
}

/** How far the chairs of a table or desk stand out, as words. */
function chairWords(gap: number): string {
  return gap < 0 ? 'tucked in' : gap < 0.3 ? 'set at the table' : 'pulled out, in use';
}

function chairRow(f: Floor, fu: Furniture): string {
  if (!chairsAlong(fu)) {
    const n = looseChairs(f, fu).length;
    return `<div class="field"><span>Chairs: <b>${n ? 'each on its own' : 'none'}</b></span>
      <p class="muted small">${n ? 'Click a chair to turn or move it. They stay where they are when the table moves.' : 'This one is shown without chairs.'}</p>
      <div class="btn-row"><button class="btn small p-chairs-back">${n ? 'Put them back around it' : 'Add its chairs'}</button></div></div>`;
  }
  const gap = chairGapOf(fu), def = CHAIR_GAP[fu.kind];
  const presets: [string, number][] = [['Tuck in', CHAIR_GAP_RANGE.min], ['Normal', def], ['In use', 0.45]];
  return `<div class="field chair-gap"><span>Chairs: <b class="p-chair-words">${chairWords(gap)}</b> <span class="muted p-chair-cm">(${Math.round(gap * 100)} cm)</span></span>
      <input class="p-chair" type="range" min="${CHAIR_GAP_RANGE.min}" max="${CHAIR_GAP_RANGE.max}" step="0.01" value="${gap}">
      <div class="range-ends"><span>Tucked in</span><span>Pulled out</span></div>
      <div class="btn-row">${presets.map(([n, v]) => `<button class="btn small p-chair-set${Math.abs(gap - v) < 0.005 ? ' on' : ''}" data-gap="${v}">${n}</button>`).join('')}</div>
      <div class="btn-row"><button class="btn small p-chairs-loose" title="Makes each chair a piece of its own">${icon('rotr')} ${fu.kind === 'desk' ? 'Turn or move the chair' : 'Turn chairs one by one'}</button></div></div>`;
}

function bindProps(side: HTMLElement) {
  const f = store.floor;
  const sel = store.ui.selection!;
  const q = <T extends HTMLElement>(s: string) => side.querySelector(s) as T | null;
  q('.deselect')?.addEventListener('click', () => store.setUI({ selection: null }, 'select'));
  q('.p-del')?.addEventListener('click', deleteSelection);
  q('.p-copy')?.addEventListener('click', copySelection);
  if (sel.type === 'many') {
    const keep = (fn: (t: string) => boolean) => store.setUI({ selection: selectionOf(sel.items.filter((r) => fn(r.type))) }, 'select');
    side.querySelectorAll<HTMLElement>('.g-only').forEach((b) => { b.onclick = () => keep((t) => t === b.dataset.type); });
    side.querySelectorAll<HTMLElement>('.g-out').forEach((b) => { b.onclick = () => keep((t) => t !== b.dataset.type); });
    q('.g-turn')?.addEventListener('click', () => turnSelection(true));
    q('.g-mirror')?.addEventListener('click', mirrorSelection);
    q('.g-dup')?.addEventListener('click', duplicateSelection);
    bindGroupProps(side, f, piecesOf(sel.items), groupHost);
    return;
  }
  q('.p-edit-mine')?.addEventListener('click', () => { const fu = f.furniture.find((x) => x.id === sel.id); if (fu) openMyItemDialog(fu.kind); });
  q('.p-fix')?.addEventListener('click', () => store.mutate(() => {
    const fu = f.furniture.find((x) => x.id === sel.id);
    if (!fu) return;
    if (fu.fixed) delete fu.fixed; else fu.fixed = true;
  }));
  if (sel.type === 'wall') {
    const w = f.walls.find((x) => x.id === sel.id)!;
    q<HTMLInputElement>('.p-len')!.onchange = (e) => {
      const L = +(e.target as HTMLInputElement).value;
      if (!(L > 0.05)) return;
      store.mutate(() => {
        const old = wallLen(w);
        const ox = w.b.x, oy = w.b.y;
        const nb = { x: w.a.x + ((w.b.x - w.a.x) / old) * L, y: w.a.y + ((w.b.y - w.a.y) / old) * L };
        const ends = f.walls.flatMap((o) => (['a', 'b'] as const).filter((k) => (o === w ? k === 'b' : Math.abs(o[k].x - ox) < 1e-3 && Math.abs(o[k].y - oy) < 1e-3)).map((end) => ({ w: o, end })));
        const move = new WallMove(f, ends);
        for (const e of ends) e.w[e.end] = { ...nb };
        move.follow();
      });
    };
    q<HTMLInputElement>('.p-th')!.onchange = (e) => store.mutate(() => { w.thickness = Math.max(0.05, Math.min(0.8, +(e.target as HTMLInputElement).value)); });
    q<HTMLInputElement>('.p-ext')!.onchange = (e) => store.mutate(() => { w.exterior = (e.target as HTMLInputElement).checked; });
    bindWallPaint(side, w, renderSide);
    bindRailBox(side, w.rail ?? 'wall', (rail) => store.mutate(() => { if (rail) w.rail = rail; else delete w.rail; }));
    q<HTMLSelectElement>('.p-remove')?.addEventListener('change', (e) => store.mutate((p) => {
      const v = (e.target as HTMLSelectElement).value as 'light' | 'bearing' | '';
      if (v) w.remove = v; else delete w.remove;
      // marking a wall switches its job on in the renovation budget
      if (v) { p.reno ??= { jobs: {} }; const id = v === 'light' ? 'walls' : 'bearing'; p.reno.jobs[id] = { ...(p.reno.jobs[id] ?? {}), on: true }; }
    }));
    q<HTMLInputElement>('.p-slope')?.addEventListener('change', (e) => store.mutate(() => {
      if ((e.target as HTMLInputElement).checked) w.slope = { side: defaultSlopeSide(f, w), ...DEFAULT_SLOPE };
      else delete w.slope;
    }));
    q<HTMLInputElement>('.p-knee')?.addEventListener('change', (e) => store.mutate(() => { w.slope!.knee = Math.max(0, Math.min(f.height - 0.1, +(e.target as HTMLInputElement).value)); }));
    q<HTMLInputElement>('.p-pitch')?.addEventListener('change', (e) => store.mutate(() => { w.slope!.pitch = Math.max(10, Math.min(80, +(e.target as HTMLInputElement).value)); }));
    side.querySelectorAll<HTMLButtonElement>('.p-pitch-pre').forEach((b) => { b.onclick = () => store.mutate(() => { w.slope!.pitch = +b.dataset.p!; }); });
    q('.p-slope-flip')?.addEventListener('click', () => store.mutate(() => { w.slope!.side = w.slope!.side === 1 ? -1 : 1; }));
    q('.p-slope-par')?.addEventListener('click', () => {
      const d = wallDir(w);
      let n = 0;
      store.mutate(() => {
        for (const o of f.walls) {
          if (o === w || wallLen(o) < 1) continue;
          const od = wallDir(o);
          if (Math.abs(d.x * od.x + d.y * od.y) < 0.995) continue;
          if (!o.exterior) continue;
          o.slope = { side: defaultSlopeSide(f, o), knee: w.slope!.knee, pitch: w.slope!.pitch };
          n++;
        }
      });
      toast(n ? `Sloped ceiling added to ${n} parallel wall${n > 1 ? 's' : ''}.` : 'No parallel outer walls found.');
    });
    q('.add-door')!.addEventListener('click', () => store.mutate(() => {
      const o = { id: uid('o'), wallId: w.id, t: 0.5, width: Math.min(0.9, wallLen(w) - 0.1), kind: 'door' as const, hinge: 'a' as const, side: 1 as const };
      f.openings.push(o); store.ui.selection = { type: 'opening', id: o.id };
    }));
    q('.add-window')?.addEventListener('click', () => store.mutate(() => {
      const o = { id: uid('o'), wallId: w.id, t: 0.5, width: Math.min(1.2, wallLen(w) - 0.1), kind: 'window' as const, sill: 0.9, height: 1.2 };
      f.openings.push(o); store.ui.selection = { type: 'opening', id: o.id };
    }));
  } else if (sel.type === 'opening') {
    const o = f.openings.find((x) => x.id === sel.id), w = o && f.walls.find((x) => x.id === o.wallId);
    if (o && w) { bindOpeningPanel(side, f, w, o); bindWindowRow(side, f, o); }
  } else if (sel.type === 'room') {
    const r = f.rooms.find((x) => x.id === sel.id)!;
    q<HTMLInputElement>('.p-name')!.onchange = (e) => store.mutate(() => {
      r.name = (e.target as HTMLInputElement).value || r.name;
      const t = roomTypeFromName(r.name);
      if (t !== 'other') r.type = t;
    });
    q<HTMLSelectElement>('.p-type')!.onchange = (e) => store.mutate(() => { r.type = (e.target as HTMLSelectElement).value as typeof r.type; });
    side.querySelectorAll<HTMLButtonElement>('.fl').forEach((b) => b.addEventListener('click', () => store.mutate(() => { r.floor = b.dataset.floor as FloorKind; })));
    if (isOutdoor(r)) bindRailBox(side, railingOf(f, r), (rail) => {
      let n = 0;
      store.mutate(() => { n = setRailing(f, r, rail); });
      if (!n) toast('This room has no outer sides.');
    });
    bindRoomPaint(side, r);
    bindSizeBox(side, r, plan, renderSide);
    q('.p-floor-part')!.addEventListener('click', () => store.mutate(() => {
      const b = bboxOf(r.poly), c = polyMiddle(r.poly), side = (len: number) => +Math.max(0.3, Math.min(2.4, len / 2)).toFixed(2);
      const fu: Furniture = { id: uid('f'), kind: 'floor-area', x: +c.x.toFixed(3), y: +c.y.toFixed(3), w: side(b.maxX - b.minX), d: side(b.maxY - b.minY), rot: 0 };
      f.furniture.push(fu); store.ui.selection = { type: 'furniture', id: fu.id };
    }));
    q('.p-floor-all')!.addEventListener('click', () => store.mutate(() => { const k = floorOf(r); for (const o of f.rooms) if (o.type !== 'deck') o.floor = k; }));
    q<HTMLInputElement>('.p-listed')!.onchange = (e) => store.mutate(() => { const v = +(e.target as HTMLInputElement).value; r.listedArea = v > 0 ? v : undefined; });
    q('.p-furnish')!.addEventListener('click', () => {
      if (r.type === 'other') { toast('Set a room type first (e.g. name it "Soveværelse").'); return; }
      openDesigner({ roomId: r.id });
    });
  } else {
    const fu = f.furniture.find((x) => x.id === sel.id)!;
    bindShoppingRow(side, fu);
    if (isDressing(fu.kind)) bindDress(side, f, fu);
    const cornered = goesInCorner(fu.kind); // its corner stays in the corner of the room
    // what stands on it, and on the kitchen units that make room, goes along
    const sized = (change: () => void) => store.mutate(() => {
      const on = (isUnit(fu.kind) ? f.furniture : [fu]).map((x) => new Riders(f, x));
      if (isTvMount(fu.kind)) resizeTv(f, fu, change); else change();
      for (const r of on) r.follow();
      if (isHob(fu.kind)) putDown(f, fu); // still all of it in the worktop
    });
    q<HTMLInputElement>('.p-fw')!.onchange = (e) => sized(() => { const v = Math.max(0.1, +(e.target as HTMLInputElement).value); if (isUnit(fu.kind)) setWidth(f, fu, v); else if (cornered) resizeInCorner(fu, v, fu.d); else fu.w = v; });
    side.querySelectorAll<HTMLButtonElement>('.p-unit-w').forEach((b) => (b.onclick = () => sized(() => setWidth(f, fu, +b.dataset.w!))));
    q<HTMLInputElement>('.p-fd')!.onchange = (e) => sized(() => { const v = Math.max(0.1, +(e.target as HTMLInputElement).value); if (cornered) resizeInCorner(fu, fu.w, v); else fu.d = v; });
    side.querySelectorAll<HTMLButtonElement>('.p-chaise button').forEach((b) => (b.onclick = () => store.mutate(() => { fu.kind = b.dataset.kind!; })));
    side.querySelectorAll<HTMLButtonElement>('.p-tv-in').forEach((b) => (b.onclick = () => sized(() => { fu.w = +b.dataset.w!; })));
    q('.p-mirror')?.addEventListener('click', () => store.mutate(() => mirror(f, fu)));
    q('.p-swap')?.addEventListener('click', () => sized(() => resizeInCorner(fu, fu.d, fu.w)));
    q<HTMLInputElement>('.p-rot')!.onchange = (e) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      store.mutate(() => { if (Number.isFinite(v)) withRiders(f, fu, () => { fu.rot = ((v % 360) + 360) % 360; }); });
    };
    side.querySelectorAll<HTMLButtonElement>('.p-turn').forEach((b) => (b.onclick = () => turnBy(fu, +b.dataset.by!)));
    q('.p-chairs-loose')?.addEventListener('click', () => {
      store.mutate(() => { const [first] = loosen(f, fu); if (first) store.ui.selection = { type: 'furniture', id: first.id }; });
      toast(fu.kind === 'desk' ? 'The chair is a piece of its own now: turn it with the round knob or type an angle.' : 'Each chair is a piece of its own now. Click one, then turn it with the round knob or type an angle.', 5000);
    });
    q('.p-chairs-back')?.addEventListener('click', () => store.mutate(() => gather(f, fu)));
    q('.p-rotl')!.addEventListener('click', () => turnBy(fu, -90));
    q('.p-rotr')!.addEventListener('click', () => turnBy(fu, 90));
    if (isStructure(fu.kind)) bindStructure(side, fu, reachOf(fu, f));
    else q<HTMLInputElement>('.p-fh')?.addEventListener('change', (e) => { const v = parseFloat((e.target as HTMLInputElement).value); store.mutate(() => { if (v >= 0.2) withRiders(f, fu, () => { fu.h = Math.min(8, v); }); }); });
    side.querySelectorAll<HTMLButtonElement>('.p-stand').forEach((b) => b.addEventListener('click', () => store.mutate(() => {
      if (b.dataset.z) fu.z = +b.dataset.z; else fu.z = 0;
    })));
    q('.p-stack')?.addEventListener('click', () => store.mutate(() => {
      let other = machineToPair(f, fu);
      if (!other) {
        const d = DEF[isDryer(fu.kind) ? 'washer' : 'dryer'];
        other = { id: uid('f'), kind: d.kind, x: fu.x, y: fu.y, w: fu.w, d: fu.d, rot: fu.rot, ...(fu.color ? { color: fu.color, mat: fu.mat } : {}) };
        f.furniture.push(other);
      }
      stackMachines(f, fu, other);
    }));
    q('.p-unstack')?.addEventListener('click', () => store.mutate(() => unstackMachines(f, fu)));
    q('.p-stack-other')?.addEventListener('click', () => { const o = machineUnder(f, fu) ?? machineOver(f, fu); if (o) store.setUI({ selection: { type: 'furniture', id: o.id } }, 'select'); });
    bindThings(side, fu.id);
    q<HTMLSelectElement>('.p-motif')?.addEventListener('change', (e) => store.mutate(() => { fu.motif = +(e.target as HTMLSelectElement).value; }));
    q('.p-shop-size')?.addEventListener('click', () => sized(() => { const s = shopItem(fu.kind)!; if (cornered) resizeInCorner(fu, s.w, s.d); else { fu.w = s.w; fu.d = s.d; } }));
    side.querySelectorAll<HTMLButtonElement>('.p-position button').forEach((b) => (b.onclick = () => sized(() => { const s = shopItem(fu.kind)!, p = s.positions![+b.dataset.i!];
      if (s.opensToFront) { const back = toRoom(fu, { x: 0, y: (p.d - fu.d) / 2 }); fu.x = +back.x.toFixed(4); fu.y = +back.y.toFixed(4); }
      fu.w = p.w; fu.d = p.d;
    })));
    side.querySelectorAll<HTMLButtonElement>('.p-stand-tv button').forEach((b) => (b.onclick = () => store.mutate(() => setScreen(fu, +b.dataset.v!))));
    side.querySelectorAll<HTMLButtonElement>('.p-cushions button').forEach((b) => (b.onclick = () => store.mutate(() => withRiders(f, fu, () => { if (b.dataset.v === '1') fu.cushions = true; else delete fu.cushions; }))));
    side.querySelectorAll<HTMLButtonElement>('.p-secretary button').forEach((b) => (b.onclick = () => store.mutate(() => setSecretary(f, fu, b.dataset.down === '1'))));
    q('.p-dup')!.addEventListener('click', duplicateSelection);
    q<HTMLInputElement>('.p-name')?.addEventListener('change', (e) => store.mutate(() => { fu.name = (e.target as HTMLInputElement).value.trim() || undefined; }));
    side.querySelectorAll<HTMLButtonElement>('.p-screen button').forEach((b) => b.addEventListener('click', () => store.mutate(() => { fu.down = b.dataset.down === '1'; })));
    q<HTMLInputElement>('.p-z')?.addEventListener('change', (e) => store.mutate(() => withRiders(f, fu, () => { fu.z = Math.max(0, +(e.target as HTMLInputElement).value); })));
    const setColor = (c: string) => store.mutate(() => { fu.color = c; fu.mat = undefined; });
    side.querySelectorAll<HTMLButtonElement>('.look').forEach((b) => b.addEventListener('click', () => {
      const l = looksFor(fu.kind)[Number(b.dataset.look)];
      if (l) store.mutate(() => { fu.color = l.color; fu.mat = l.mat; });
    }));
    side.querySelectorAll<HTMLButtonElement>('.frame-look').forEach((b) => b.addEventListener('click', () => store.mutate(() => { fu.finish = b.dataset.finish as WoodFinish; })));
    side.querySelectorAll<HTMLButtonElement>('.sw').forEach((b) => b.addEventListener('click', () => setColor(b.dataset.c!)));
    q<HTMLInputElement>('.p-color')?.addEventListener('change', (e) => setColor((e.target as HTMLInputElement).value));
    q('.p-color-reset')?.addEventListener('click', () => store.mutate(() => { fu.color = undefined; fu.mat = undefined; }));
    const cg = q<HTMLInputElement>('.p-chair');
    if (cg) {
      const show = () => {
        const g = chairGapOf(fu);
        q<HTMLElement>('.p-chair-words')!.textContent = chairWords(g);
        q<HTMLElement>('.p-chair-cm')!.textContent = `(${Math.round(g * 100)} cm)`;
      };
      cg.onpointerdown = () => store.checkpoint();
      cg.oninput = () => { fu.chairGap = +(+cg.value).toFixed(2); show(); store.changed('drag'); };
      cg.onchange = () => store.changed('project');
      side.querySelectorAll<HTMLButtonElement>('.p-chair-set').forEach((b) => {
        b.onclick = () => store.mutate(() => { fu.chairGap = +b.dataset.gap!; });
      });
    }
    const rr = q<HTMLInputElement>('.p-rot-range');
    if (rr) {
      rr.onpointerdown = () => store.checkpoint();
      rr.oninput = () => { withRiders(f, fu, () => { fu.rot = +rr.value; }); q<HTMLInputElement>('.p-rot')!.value = rr.value; plan.render(); };
      rr.onchange = () => store.changed('project');
    }
    q<HTMLSelectElement>('.p-mount')?.addEventListener('change', (e) => store.mutate(() => remount(f, fu, (e.target as HTMLSelectElement).value as BikeMount)));
    side.querySelectorAll<HTMLElement>('.p-holder').forEach((b) => b.addEventListener('click', () => store.mutate(() => setHolder(fu, b.dataset.holder!))));
    q<HTMLSelectElement>('.p-bike')?.addEventListener('change', (e) => store.mutate(() => {
      fu.kind = (e.target as HTMLSelectElement).value;
      const spec = BIKE[fu.kind];
      remount(f, fu, spec.mounts.includes(fu.mount ?? 'floor') ? fu.mount ?? 'floor' : 'floor');
    }));
    q<HTMLSelectElement>('.p-mybike')?.addEventListener('change', (e) => store.mutate(() => {
      const m = myBike((e.target as HTMLSelectElement).value);
      fu.bikeId = m?.id;
      if (m) { fu.kind = m.base; fu.name = m.name; fu.color = m.color; }
      const spec = BIKE[fu.kind];
      remount(f, fu, spec.mounts.includes(fu.mount ?? 'floor') ? fu.mount ?? 'floor' : 'floor');
    }));
    q('.p-snap')?.addEventListener('click', () => {
      const ws = linesUp(fu.kind) ? lineUp(f, fu, fu, 3) : isTvMount(fu.kind) ? mountSnap(f, fu, fu.w, fu.d, 3, 3) : isDressing(fu.kind) ? dressAt(f, fu, fu) ?? wallSnap(f, fu, fu.w, fu.d, 3) : wallSnap(f, fu, fu.w, fu.d, 3);
      if (!ws) { toast(isTvMount(fu.kind) ? 'No post or wall within 3 m.' : 'No wall within 3 m.'); return; }
      store.mutate(() => Object.assign(fu, ws));
    });
    const glb = q<HTMLInputElement>('.p-glb');
    if (glb) glb.onchange = async () => {
      const file = glb.files?.[0];
      if (!file) return;
      try { await setModel(fu.kind, file); toast(`${file.name} is now used for every ${DEF[fu.kind]?.label ?? fu.kind}.`); }
      catch (e) { toast(`Could not use ${file.name}: ${e instanceof Error ? e.message : e}`); }
    };
    q('.p-yaw')?.addEventListener('click', () => { void setModelYaw(fu.kind, (modelInfo(fu.kind)?.yaw ?? 0) + 90); });
    q('.p-unglb')?.addEventListener('click', () => { void removeModel(fu.kind); });
  }
}

// ------------------------------------------------------------------ sunlight (sun.ts)

const kr = (n: number) => `${Math.round(n).toLocaleString('da-DK')} kr`;
const krk = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 2).replace(/\.?0+$/, '')}m` : `${Math.round(n / 1000)}k`);
let sunOpen = false;

function renderSunPanel(): string {
  const p = store.project;
  const sun = sunlight(p, store.ui.floorIndex);
  const cell = (d?: { hours: number; from: number | null; to: number | null }) => (!d || !d.hours ? '<td class="none">–</td>' : `<td title="${d.from != null ? `${hhmm(d.from)}–${hhmm(d.to!)}` : ''}"><b>${d.hours.toFixed(d.hours < 10 ? 1 : 0)} h</b><small>${d.from != null ? `${hhmm(d.from)}–${hhmm(d.to!)}` : ''}</small></td>`);
  return `<details class="panel sun-panel" ${sunOpen ? 'open' : ''}>
    <summary><b>☀ Sunlight</b>${p.north == null ? ' <span class="muted small">set north first</span>' : ''}</summary>
    <p class="muted small">Turn the arrow to where north is on the plan (most brochure plans print a compass; or compare with the map). The table then gives each room's hours of direct sun through its windows on the shortest day, the equinox and midsummer, with the times. Buildings across the street are counted as a horizon.</p>
    <div class="north-set">
      <div class="dial" title="North on the plan"><svg viewBox="-20 -20 40 40" style="transform:rotate(${p.north ?? 0}deg)"><circle r="18" fill="none" stroke="currentColor" stroke-opacity=".25"/><path d="M0 -16 L6 6 L0 2 L-6 6 Z" fill="${p.north == null ? '#aaa' : '#c0392b'}"/><text y="-8" font-size="7" text-anchor="middle" fill="#fff">N</text></svg></div>
      <div class="north-ctl">
        <div class="btn-row"><button class="btn small n-rot" data-d="-90">↺ 90°</button><button class="btn small n-rot" data-d="-15">↺ 15°</button><button class="btn small n-rot" data-d="15">↻ 15°</button><button class="btn small n-rot" data-d="90">↻ 90°</button></div>
        <label class="field inline"><span>North (° clockwise from up)</span><input class="n-deg" type="number" min="0" max="359" step="1" value="${p.north ?? ''}" placeholder="not set"></label>
        <label class="field inline"><span title="5° is an open view; across a street of five-storey blocks 15–20°. In December the sun never climbs above 11° in Copenhagen.">Horizon (buildings opposite, °)</span><input class="n-hor" type="number" min="0" max="45" step="1" value="${p.horizon ?? DEFAULT_HORIZON}"></label>
      </div>
    </div>
    ${sun ? (sun.length ? `<table class="sun-table"><thead><tr><th>Room</th><th>Faces</th>${SUN_DAYS.map((d) => `<th>${d.label}</th>`).join('')}</tr></thead><tbody>${sun.map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.facing)}</td>${SUN_DAYS.map((d) => cell(r.days[d.key])).join('')}</tr>`).join('')}</tbody></table>
      <p class="muted small">Direct sun on the window, from at least ${p.horizon ?? DEFAULT_HORIZON}° above the horizon. Trees, balconies above and the building's own corners are not counted.</p>` : '<p class="muted small">No room has a window to the outside on this floor yet: add windows on the outer walls.</p>') : ''}
  </details>`;
}
function bindSunPanel(side: HTMLElement) {
  const box = side.querySelector<HTMLDetailsElement>('.sun-panel');
  if (!box) return;
  box.ontoggle = () => { sunOpen = box.open; };
  const set = (v: number | null) => store.mutate((p) => { if (v == null || !isFinite(v)) delete p.north; else p.north = ((Math.round(v) % 360) + 360) % 360; });
  box.querySelectorAll<HTMLButtonElement>('.n-rot').forEach((b) => { b.onclick = () => set((store.project.north ?? 0) + +b.dataset.d!); });
  box.querySelector<HTMLInputElement>('.n-deg')!.onchange = (e) => { const t = (e.target as HTMLInputElement).value.trim(); set(t === '' ? null : +t); };
  box.querySelector<HTMLInputElement>('.n-hor')!.onchange = (e) => store.mutate((p) => { p.horizon = Math.max(0, Math.min(45, +(e.target as HTMLInputElement).value || 0)); });
}

function renderBikeCheck(): string {
  const f = store.floor;
  const bikes = f.furniture.filter((x) => isBike(x.kind));
  if (!bikes.length) return '';
  const fit = checkBikes(f, store.ui.floorIndex > 0);
  const bad = bikes.filter((b) => fit.get(b.id)?.ok === false).length;
  return `<div class="panel">
    <div class="panel-head"><h4>Bike check</h4><span class="${bad ? 'bad-n' : 'muted'}">${bad ? `${bad} problem${bad > 1 ? 's' : ''}` : `all ${bikes.length} fit`}</span></div>
    <ul class="bike-list">${bikes.map((b) => {
      const r = fit.get(b.id);
      const first = r?.issues.find((i) => i.level === 'error') ?? r?.issues[0];
      return `<li data-fu="${b.id}" class="${r?.ok === false ? 'bad' : r?.issues.length ? 'warn' : 'good'}">
        <span class="dot"></span><b>${esc(b.name || DEF[b.kind]?.label || b.kind)}</b> <span class="muted">${esc(MOUNT_LABEL[b.mount ?? 'floor'].en.toLowerCase())}</span>
        ${first ? `<div class="small">${esc(first.text)}</div>` : ''}</li>`;
    }).join('')}</ul>
    <p class="muted small">Checks the way out through doors (handlebar width), ceiling height, handlebar clashes between hung bikes and overlaps. Click a bike to see its route.</p>
  </div>`;
}

/** Re-size and rename every bike in the project that is linked to one of my bikes. */
function syncMyBikes(list: MyBike[]) {
  store.mutate(() => {
    for (const fl of allFloors(store.whole)) for (const fu of fl.furniture) {
      if (!fu.bikeId) continue;
      const m = list.find((x) => x.id === fu.bikeId);
      if (!m) { fu.bikeId = undefined; continue; }
      fu.kind = m.base; fu.name = m.name; fu.color = m.color;
      if (!BIKE[fu.kind].mounts.includes(fu.mount ?? 'floor')) fu.mount = 'floor';
      Object.assign(fu, bikeFootprint(fu.kind, fu.mount ?? 'floor', fu.bikeId));
    }
  });
}

function openMyBikes() {
  const root = document.createElement('div');
  root.className = 'modal-backdrop';
  let list: MyBike[] = myBikes().map((b) => ({ ...b }));
  const mm = (m: number) => Math.round(m * 1000);
  const draw = () => {
    root.innerHTML = `<div class="modal small my-bikes-modal"><header><div><h2>My bikes</h2><p class="muted small">Your own bikes with their real sizes. They are kept in this browser and used in every project.</p></div><button class="icon-btn close">✕</button></header>
      ${list.map((b, i) => `<div class="mb" data-i="${i}">
        <div class="grid2">
          <label class="field"><span>Name</span><input data-k="name" value="${esc(b.name)}"></label>
          <label class="field"><span>Model</span><input data-k="model" value="${esc(b.model)}"></label>
          <label class="field"><span>Looks like</span><select data-k="base">${BIKES.filter((x) => x.style !== 'trailer').map((x) => `<option value="${x.kind}" ${x.kind === b.base ? 'selected' : ''}>${x.label}</option>`).join('')}</select></label>
          <label class="field"><span>Frame colour</span><input type="color" data-k="color" value="${b.color}"></label>
          <label class="field"><span>Wheelbase (mm)</span><input type="number" data-k="wb" data-mm value="${mm(b.wb)}"></label>
          <label class="field"><span>Wheel diameter incl. tyre (mm)</span><input type="number" data-k="wheel" data-mm value="${mm(b.wheel)}"></label>
          <label class="field"><span>Tyre width (mm)</span><input type="number" data-k="tyre" data-mm value="${mm(b.tyre)}"></label>
          <label class="field"><span>Handlebar width (mm)</span><input type="number" data-k="bar" data-mm value="${mm(b.bar)}"></label>
          <label class="field"><span>Frame size (cm)</span><input type="number" data-k="frame" data-cm value="${Math.round(b.frame * 100)}"></label>
          <label class="field"><span>Rim depth (mm)</span><input type="number" data-k="rimDepth" data-mm value="${mm(b.rimDepth)}"></label>
        </div>
        <p class="muted small">Length ${(b.wb + b.wheel + 0.04).toFixed(2)} m · hung vertically needs ${(b.wb + b.wheel + 0.04 + 0.12).toFixed(2)} m of wall height. <button class="linklike del">Remove</button></p>
      </div>`).join('') || '<p class="muted small">No bikes yet.</p>'}
      <h4>Add a bike</h4>
      <div class="presets">${BIKE_PRESETS.map((p, i) => `<div class="preset"><div><b>${esc(p.model)}</b><div class="muted small">${esc(p.note)} ${p.sources.map((u, j) => `<a href="${u}" target="_blank" rel="noopener">source${p.sources.length > 1 ? ' ' + (j + 1) : ''}</a>`).join(' · ')}</div></div><button class="btn small add-preset" data-p="${i}">Add</button></div>`).join('')}
        <div class="preset"><div><b>Other bike</b><div class="muted small">Start from a generic road bike and enter your measurements (from the maker's geometry chart).</div></div><button class="btn small add-blank">Add</button></div></div>
      <div class="btn-row"><button class="btn primary save">Save</button><button class="btn ghost close2">Cancel</button></div></div>`;
    const close = () => root.remove();
    root.querySelector<HTMLButtonElement>('.close')!.onclick = close;
    root.querySelector<HTMLButtonElement>('.close2')!.onclick = close;
    root.querySelectorAll<HTMLElement>('.mb').forEach((row) => {
      const b = list[+row.dataset.i!];
      row.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-k]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const k = inp.dataset.k as keyof MyBike;
          const v = inp.value;
          if ('mm' in inp.dataset) (b as unknown as Record<string, number>)[k] = Math.max(0, +v) / 1000;
          else if ('cm' in inp.dataset) (b as unknown as Record<string, number>)[k] = Math.max(0, +v) / 100;
          else (b as unknown as Record<string, string>)[k] = v;
          draw();
        });
      });
      row.querySelector('.del')!.addEventListener('click', () => { list = list.filter((x) => x !== b); draw(); });
    });
    const used = (n: string) => list.some((b) => b.name === n);
    root.querySelectorAll<HTMLButtonElement>('.add-preset').forEach((btn) => btn.addEventListener('click', () => {
      const { note: _n, sources: _s, ...p } = BIKE_PRESETS[+btn.dataset.p!];
      const base = p.model.split(' ').slice(0, 2).join(' ');
      list.push({ ...p, id: uid('bike'), name: used(base) ? `${base} ${list.length + 1}` : base });
      draw();
    }));
    root.querySelector('.add-blank')!.addEventListener('click', () => {
      list.push({ id: uid('bike'), name: `Bike ${list.length + 1}`, model: '', base: 'bike-road', wb: 1.0, wheel: 0.68, tyre: 0.028, bar: 0.42, frame: 0.56, rimDepth: 0, color: '#2c3e57' });
      draw();
    });
    root.querySelector<HTMLButtonElement>('.save')!.onclick = () => {
      saveMyBikes(list);
      syncMyBikes(list);
      if (inRooms()) renderSide(); else if (list.length) store.setUI({ tool: 'furniture' }, 'tool');
      toast(list.length ? 'Saved. Pick a bike under “My bikes” and click where it goes.' : 'Saved.');
      close();
    };
  };
  draw();
  document.body.append(root);
}

const TODAY = Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 864e5);
function renderViewPanel(): string {
  const p = store.project;
  const view = store.ui.view;
  const s = projectStats(p);
  const h = store.ui.hour;
  const times: [string, number][] = [['Morning', 8], ['Midday', 13], ['Evening', 19]];
  const house = `<div class="panel">
    <h4>${esc(store.building?.name ?? 'House')}</h4>
    <div class="stat-grid"><div><b>${s.floors}</b><span>floors</span></div><div><b>${s.bedrooms}</b><span>bedrooms</span></div><div><b>${s.baths}</b><span>baths</span></div><div><b>${s.area.toFixed(0)}</b><span>m² net</span></div></div>
  </div>`;
  const topFloor = p.floors[p.floors.length - 1], under = atticOf(p, p.floors.length - 1);
  const exterior = `<div class="panel">
    <h4>Exterior${store.building ? ` · ${esc(store.building.name)}` : ''}</h4>
    <div class="places facades" role="group" aria-label="Facade">${FACADES.map((x) => `<button data-facade="${x.id}" class="${p.facade === x.id ? 'on' : ''}" aria-pressed="${p.facade === x.id}"><img src="${import.meta.env.BASE_URL}facades/${x.id}.webp" width="480" height="300" alt="" decoding="async"><span>${x.label}</span></button>`).join('')}</div>
    <div class="grid2">
      <label class="field"><span>Roof</span><select class="roof">${['gable', 'hip', 'flat'].map((r) => `<option ${p.roof === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
      <label class="field"><span>Pitch (°)</span><input class="pitch" type="number" min="5" max="55" step="5" value="${under ? Math.round((Math.atan(under.slopes[0].k) * 180) / Math.PI) : p.roofPitch}"></label>
    </div>
    ${p.roof === 'flat' ? '' : `<label class="field"><span>Roof covering</span><select class="roof-cover">${ROOF_COVERS.map((c) => `<option value="${c.id}" ${roofOf(p) === c ? 'selected' : ''}>${c.label}</option>`).join('')}</select></label>`}
    ${p.roof !== 'gable' ? '' : `<label class="check"><input type="checkbox" class="roof-attic" ${under ? 'checked' : ''}> Rooms right under the roof (${esc(p.floors[p.floors.length - 1].name)})</label>`}
    ${under ? `<div class="grid2">
      <label class="field"><span>Low walls (m)</span><input class="roof-knee" type="number" min="0" max="${topFloor.height - 0.1}" step="0.05" value="${topFloor.walls.find((w) => w.slope)?.slope?.knee ?? 1}"></label>
      <label class="field"><span>Inside of the roof</span><select class="roof-inside"><option value="">No rafters</option><option value="wood" ${p.roofInside === 'wood' ? 'selected' : ''}>Wood and rafters</option></select></label>
    </div>` : ''}
    ${placeOf(p) !== 'block' && p.floors.some((_, i) => lowRoofPlace(p, i)) ? `<div class="grid2">
      <label class="field"><span>Roof over the lower part</span><select class="low-roof"><option value="">Plain and flat</option><option value="flat" ${p.lowRoof?.top === 'flat' ? 'selected' : ''}>Flat, with sloping edges</option><option value="ridge" ${p.lowRoof && p.lowRoof.top !== 'flat' ? 'selected' : ''}>Low slope to a ridge</option></select></label>
      ${p.lowRoof ? `<label class="field"><span>${p.lowRoof.top === 'flat' ? 'Slope of the edge (°)' : 'Its pitch (°)'}</span><input class="low-pitch" type="number" min="${LOW_PITCH.min}" max="${LOW_PITCH.max}" step="1" value="${p.lowRoof.pitch}"></label>
      <label class="field"><span>Its covering</span><select class="low-color">${SHEETS.map((c) => `<option value="${c.id}" ${p.lowRoof!.color === c.id ? 'selected' : ''}>${c.label}</option>`).join('')}</select></label>` : ''}
    </div>` : ''}
    ${placeOf(p) === 'block' ? '' : `<label class="field"><span>Floor above the ground (cm)</span><input class="raised" type="number" min="${DOORSTEP * 100}" max="${MAX_RAISED * 100}" step="5" value="${Math.round((raisedOf(p) || DOORSTEP) * 100)}"></label>
    <p class="muted small">Terraces on the ground floor stand as high, with boards down to the ground. Steps are on the <i>Stairs, columns & beams</i> shelf: <i>Terrace steps</i>.</p>`}
  </div>`;
  const light = `<div class="panel light-panel">
    <h4>${icon('sun')} Daylight <span class="hour-label">${hourText(h)}</span></h4>
    <input type="range" min="5" max="23.5" step="0.25" class="hour" value="${h}" aria-label="Time of day">
    <div class="seg times">${times.map(([n, t]) => `<button data-h="${t}" class="${Math.abs(h - t) < 0.01 ? 'on' : ''}">${n}</button>`).join('')}</div>
    ${p.north != null ? `<div class="seg days">${[['21 Dec', 355], ['20 Mar', 79], ['21 Jun', 172], ['Today', TODAY]].map(([n, d]) => `<button data-day="${d}" class="${store.ui.sunDay === d ? 'on' : ''}">${n}</button>`).join('')}</div><p class="muted small">The real sun for this day, with north as set under Sunlight.</p>` : '<p class="muted small">Set north under Sunlight (Rooms tab, plan view) to see the real sun for a day of the year.</p>'}
  </div>`;
  const camera = `<div class="panel">
    <h4>${icon('camera')} Camera</h4>
    <div class="btn-row">${view === '3d' || view === 'exterior' ? '<button class="btn small cam" data-cam="angle">Angle</button><button class="btn small cam" data-cam="top">Top down</button>' : ''}<button class="btn small snap">Save image (PNG)</button></div>
  </div>`;
  if (view === 'exterior') return buildingsPanel() + locationPanel() + exterior + light + camera;
  if (view === '3d') return house + light + camera;
  return light + locationPanel() + camera;
}

function bindViewPanel(side: HTMLElement) {
  bindBuildingsPanel(side);
  bindLocationPanel(side);
  side.querySelectorAll<HTMLButtonElement>('[data-facade]').forEach((b) => { b.onclick = () => { const facade = b.dataset.facade as Facade; if (facade !== store.project.facade) store.mutate((p) => { p.facade = facade; }); }; });
  side.querySelector<HTMLSelectElement>('.roof')?.addEventListener('change', (e) => store.mutate((p) => { p.roof = (e.target as HTMLSelectElement).value as Project['roof']; }));
  side.querySelector<HTMLSelectElement>('.roof-cover')?.addEventListener('change', (e) => store.mutate((p) => { p.roofCover = (e.target as HTMLSelectElement).value as RoofCover; }));
  side.querySelector<HTMLInputElement>('.pitch')?.addEventListener('change', (e) => store.mutate((p) => { p.roofPitch = Math.max(5, Math.min(55, +(e.target as HTMLInputElement).value)); if (atticOf(p, p.floors.length - 1)) for (const w of p.floors[p.floors.length - 1].walls) if (w.slope) w.slope.pitch = p.roofPitch; }));
  side.querySelector<HTMLSelectElement>('.low-roof')?.addEventListener('change', (e) => store.mutate((p) => {
    const v = (e.target as HTMLSelectElement).value, color = p.lowRoof?.color ?? 'red';
    if (v === 'flat') p.lowRoof = { pitch: LOW_PITCH.edge, color, top: 'flat' }; else if (v) p.lowRoof = { pitch: LOW_PITCH.usual, color }; else delete p.lowRoof;
  }));
  side.querySelector<HTMLSelectElement>('.low-color')?.addEventListener('change', (e) => store.mutate((p) => { if (p.lowRoof) p.lowRoof.color = (e.target as HTMLSelectElement).value as SheetColor; }));
  side.querySelector<HTMLInputElement>('.low-pitch')?.addEventListener('change', (e) => store.mutate((p) => { if (p.lowRoof) p.lowRoof.pitch = Math.max(LOW_PITCH.min, Math.min(LOW_PITCH.max, +(e.target as HTMLInputElement).value || LOW_PITCH.usual)); }));
  side.querySelector<HTMLInputElement>('.raised')?.addEventListener('change', (e) => store.mutate((p) => { const v = Math.min(MAX_RAISED, +(e.target as HTMLInputElement).value / 100); if (v > DOORSTEP + 0.005) p.raised = +v.toFixed(3); else delete p.raised; }));
  side.querySelector<HTMLInputElement>('.roof-attic')?.addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked, i = store.project.floors.length - 1;
    store.mutate((p) => { setAttic(p.floors[i], on, Math.min(1.2, p.floors[i].height - 0.4), p.roofPitch); });
    if (on && !atticOf(store.project, i)) { store.mutate((p) => { setAttic(p.floors[i], false, 0, 0); }); toast('This needs two long outer walls that face each other.'); }
  });
  side.querySelector<HTMLInputElement>('.roof-knee')?.addEventListener('change', (e) => store.mutate((p) => { const f = p.floors[p.floors.length - 1], v = +(e.target as HTMLInputElement).value; for (const w of f.walls) if (w.slope) w.slope.knee = Math.max(0, Math.min(f.height - 0.1, v)); }));
  side.querySelector<HTMLSelectElement>('.roof-inside')?.addEventListener('change', (e) => store.mutate((p) => { if ((e.target as HTMLSelectElement).value) p.roofInside = 'wood'; else delete p.roofInside; }));
  const hour = side.querySelector<HTMLInputElement>('.hour')!;
  const setHour = (h: number) => {
    store.ui.hour = h;
    hour.value = String(h);
    side.querySelector('.hour-label')!.textContent = hourText(h);
    side.querySelectorAll<HTMLButtonElement>('.times button').forEach((b) => b.classList.toggle('on', Math.abs(+b.dataset.h! - h) < 0.01));
    three?.applyHour(h);
  };
  hour.oninput = () => setHour(+hour.value);
  side.querySelectorAll<HTMLButtonElement>('.times button').forEach((b) => { b.onclick = () => setHour(+b.dataset.h!); });
  side.querySelectorAll<HTMLButtonElement>('.days button').forEach((b) => {
    b.onclick = () => {
      store.ui.sunDay = +b.dataset.day!;
      side.querySelectorAll<HTMLButtonElement>('.days button').forEach((x) => x.classList.toggle('on', x === b));
      three?.applyHour(store.ui.hour);
    };
  });
  side.querySelectorAll<HTMLButtonElement>('.cam').forEach((b) => { b.onclick = () => getThree().cameraPreset(b.dataset.cam as 'angle' | 'top'); });
  side.querySelector<HTMLButtonElement>('.snap')!.onclick = () => {
    const url = getThree().screenshot();
    download(url, `${fileName()}-${store.ui.view}.png`);
  };
}

// ------------------------------------------------------------------ actions

function deleteSelection() {
  const sel = store.ui.selection;
  if (!sel) return;
  const f = store.floor;
  store.mutate(() => {
    if (sel.type === 'many') deleteGroup(f, sel.items);
    if (sel.type === 'wall') { f.walls = f.walls.filter((w) => w.id !== sel.id); f.openings = f.openings.filter((o) => o.wallId !== sel.id); }
    if (sel.type === 'opening') f.openings = f.openings.filter((o) => o.id !== sel.id);
    if (sel.type === 'room') f.rooms = f.rooms.filter((r) => r.id !== sel.id);
    if (sel.type === 'furniture') {
      const gone = f.furniture.find((x) => x.id === sel.id), riders = gone && new Riders(f, gone);
      f.furniture = f.furniture.filter((x) => x.id !== sel.id);
      riders?.drop(f);
    }
    store.ui.selection = null;
  });
}

/** Turns a piece, with what stands on it. */
function turnBy(fu: Furniture, by: number) {
  store.mutate(() => { if (!turnOnPost(store.floor, fu, by)) withRiders(store.floor, fu, () => { fu.rot = (((fu.rot + by) % 360) + 360) % 360; }); });
}

/** Turn several pieces together, around their middle. */
function turnSelection(right: boolean) {
  const items = itemsOf(store.ui.selection);
  if (items.length && items.every((r) => r.type === 'furniture')) store.mutate(() => turnGroup(store.floor, items, right));
}

/** Mirror several pieces as a whole, left to right in the plan. */
function mirrorSelection() {
  const items = itemsOf(store.ui.selection);
  if (items.length && items.every((r) => r.type === 'furniture')) store.mutate(() => mirrorGroup(store.floor, items));
}

function duplicateSelection() {
  const sel = store.ui.selection;
  if (sel?.type === 'many') {
    if (sel.items.some((r) => r.type === 'furniture')) store.mutate(() => { store.ui.selection = selectionOf(copyGroup(store.floor, sel.items)); });
    return;
  }
  if (sel?.type !== 'furniture') return;
  const f = store.floor;
  const fu = f.furniture.find((x) => x.id === sel.id);
  if (!fu) return;
  store.mutate(() => {
    if (standsOn(fu.kind)) { store.ui.selection = { type: 'furniture', id: duplicateThing(f, fu).id }; return; }
    const c = { ...fu, id: uid('f'), x: fu.x + 0.3, y: fu.y + 0.3, ...nextTo(f, fu) }; // a kitchen unit goes next to the first
    // with what stands on it, and then clear of the first one, so that it stays plain what stands on which
    const riders = new Riders(f, fu);
    if (riders.ids.length && c.x === fu.x + 0.3) {
      const inRoom = (p: { x: number; y: number }) => f.rooms.some((r) => r.poly.length > 2 && pointInPoly(p, r.poly));
      const to = [[fu.w + 0.05, 0], [-fu.w - 0.05, 0], [0, fu.d + 0.05], [0, -fu.d - 0.05]].map(([x, y]) => toRoom(fu, { x, y })), at = to.find(inRoom) ?? to[0];
      c.x = +at.x.toFixed(4); c.y = +at.y.toFixed(4);
    }
    const places = riders.places(c), on = carried(f, fu).map((o, i) => { const { x, y, rot } = places[i]; return { ...o, id: uid('f'), x, y, rot }; });
    f.furniture.push(c, ...on);
    settle(f, c); // the copy of a machine that stood on another one is on the floor
    store.ui.selection = { type: 'furniture', id: c.id };
  });
}

// ------------------------------------------------------------------ copy and paste

/** Where the pointer is over the plan, to paste there. */
let pointer: { x: number; y: number } | null = null;
const hereNow = () => `${store.project.id}/${store.floor.id}`;
/** The bar that offers to paste; it stays until it is closed, also on another floor or in another design. */
let clipShown = false;

function copySelection() {
  const sel = store.ui.selection;
  if (!sel) return;
  const clip = clipOf(store.floor, itemsOf(sel), hereNow(), sel.type === 'many' ? '' : selectionLabel());
  if (!clip) { toast('To copy a room, hold Shift and drag a box around it: its walls and furniture come along.', 5000); return; }
  const n = clip.walls.length + clip.loose.length + clip.rooms.length + clip.furniture.length;
  clip.label ||= `${n} thing${n === 1 ? '' : 's'}`;
  keepClip(clip);
  clipShown = true;
  renderClipBar();
  if (store.ui.view !== 'plan') toast(`${clip.label} copied. Go to Plan to paste.`);
}

/** Paste at a point of the plan, or (null) in the place it was copied from. */
function pasteCopied(at: { x: number; y: number } | null) {
  const clip = clipNow();
  if (!clip) { toast('Nothing copied yet. Select something and press Copy (Ctrl+C).'); return; }
  if (store.ui.view !== 'plan') { toast('Go to Plan to paste.'); return; }
  if (designerOpen()) { toast('Close the designer first.'); return; }
  plan.cancelDraft();
  let done!: ReturnType<typeof pasteClip>;
  store.mutate(() => {
    done = pasteClip(store.floor, clip, at, at ? 0.5 : 0.3);
    if (!done.items.length) return;
    store.ui.selection = selectionOf(done.items);
    store.ui.tool = 'select';
    // what is pasted has to be seen
    if (clip.furniture.length) store.ui.showFurniture = true;
  }, 'tool');
  if (!done.items.length) store.undoDiscard();
  if (done.noWall) toast(clip.loose.length === 1 ? 'No wall with room for it there. Point at a wall and press Ctrl+V.' : `${done.noWall} of the doors and windows found no wall with room for them.`, 4500);
  else if (!done.items.length) toast('It is in that place already.');
  else plan.reveal(boundsOf(store.floor, done.items));
}
/** Paste without a pointer to say where: in the middle of the screen, or a door or window on the wall it came from. */
function pasteInView() {
  const clip = clipNow(), onWall = clip && clip.loose.length > 0 && !clip.walls.length && !clip.furniture.length;
  pasteCopied(onWall ? clip.mid : plan.middle());
}

function renderClipBar() {
  const el = $('.clip-bar'), clip = clipShown && !store.readOnly && store.ui.view === 'plan' && store.ui.tool === 'select' && !designerOpen() ? clipNow() : null;
  el.hidden = !clip;
  if (!clip) return;
  const away = clip.from !== hereNow();
  el.innerHTML = `<span><b>${esc(clip.label)}</b> copied</span>${away ? '<button class="btn small primary c-same" title="Where it was on the floor it was copied from (Ctrl+Shift+V)">Paste in the same place</button>' : ''}<button class="btn small${away ? '' : ' primary'} c-paste" title="Ctrl+V pastes it at the pointer">Paste${away ? ' in view' : ''} <kbd>Ctrl V</kbd></button><button class="icon-btn c-close" title="Close" aria-label="Close">✕</button>`;
  el.querySelector<HTMLElement>('.c-same')?.addEventListener('click', () => pasteCopied(null));
  el.querySelector<HTMLElement>('.c-paste')!.onclick = pasteInView;
  el.querySelector<HTMLElement>('.c-close')!.onclick = () => { clipShown = false; renderClipBar(); };
}

function download(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
}

// ------------------------------------------------------------------ menu

function openMenu() {
  const pop = $('.menu-pop');
  if (!pop.hidden) { pop.hidden = true; return; }
  pop.innerHTML = `
    <button data-m="projects">My cases…</button>
    <button data-m="variant">New variant of this case</button>
    <button data-m="new">New case</button>
    <button data-m="sample">New case from the sample (Garden House)</button>
    ${isAddress(store.project.name) ? `<a href="${esc(caseUrl(store.project))}" target="_blank" rel="noopener">Open the flat's financial case ↗</a>` : ''}
    <hr>
    <button data-m="shopping">Shopping list…</button>
    ${requestMenu()}
    <button data-m="import">Import floor plan (PDF / image)…</button>
    <button data-m="json-in">Open plan file (.json)…</button>
    <button data-m="json-out">Save plan file (.json)</button>
    <button data-m="png">Export plan as PNG</button>
    <hr>
    <button data-m="settings">Settings (AI key)…</button>`;
  pop.hidden = false;
  pop.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.onclick = () => { pop.hidden = true; menuAction(b.dataset.m!); }));
  pop.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { pop.hidden = true; }));
}
$('.menu-btn').onclick = (e) => { e.stopPropagation(); openMenu(); };
document.addEventListener('pointerdown', (e) => {
  const pop = $('.menu-pop');
  if (!pop.hidden && !pop.contains(e.target as Node) && !(e.target as HTMLElement).closest('.menu-btn')) pop.hidden = true;
});

function menuAction(m: string) {
  switch (m) {
    case 'new': void newCase(); break;
    case 'request': openRequest(); break;
    case 'requests': openQueue(); break;
    case 'sample': store.open(sampleProject()); plan.requestFit(); break;
    case 'projects': openCases(); break;
    case 'shopping': openShopping(); break;
    case 'variant': newVariant(store.whole); break;
    case 'import': openImportWizard(() => plan.requestFit()); break;
    case 'json-out': {
      const blob = new Blob([JSON.stringify(store.whole, null, 1)], { type: 'application/json' });
      download(URL.createObjectURL(blob), `${fileName()}.json`);
      break;
    }
    case 'json-in': {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'application/json,.json';
      inp.onchange = async () => {
        const file = inp.files?.[0];
        if (!file) return;
        try {
          const p = JSON.parse(await file.text()) as Project;
          if (!Array.isArray(p.floors)) throw new Error('Not a floor planner project');
          // a file saved from a case that is still here comes back as another variant of it
          const from = casesOf(store.listProjects()).find((c) => c.variants.some((v) => caseKey(v) === caseKey(p)));
          p.id = uid('proj');
          delete p.caseId;
          if (from) { p.caseId = from.id; p.name = from.name; p.variant = freeLabel(p.variant?.trim() || 'From file', from); }
          if (!store.open(p)) return;
          plan.requestFit();
          if (from) toast(`Added to “${from.name}” as the variant “${p.variant}”.`);
        } catch (e) { toast(`Could not open file: ${e instanceof Error ? e.message : e}`); }
      };
      inp.click();
      break;
    }
    case 'png': exportPlanPng(); break;
    case 'settings': openSettings(); break;
  }
}

async function newCase(): Promise<boolean> {
  if (designerOpen()) { toast('Close the designer first: keep the look or cancel it.'); return false; }
  const name = await askName({ title: 'New case', label: 'Case name', placeholder: 'A flat’s address, a house, a room…', ok: 'Create case' });
  if (!name) return false;
  if (!store.open(emptyProject(name))) return false;
  store.save(); plan.requestFit();
  return true;
}

/** For files saved from the open design: the case, and the variant when there are several. */
function fileName() {
  const c = caseOf(store.whole, store.listProjects());
  return `${c.name}${c.variants.length > 1 ? ` ${variantLabel(store.whole, c)}` : ''}`.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
}

/** The link in the top bar to a flat's case in the analyzer. */
function renderFlatLink() {
  const p = store.project, flat = isAddress(p.name);
  const cl = $<HTMLAnchorElement>('.case-link');
  cl.hidden = !flat;
  if (flat) cl.href = caseUrl(p);
}

function openSettings() {
  const root = document.createElement('div');
  root.className = 'modal-backdrop';
  root.innerHTML = `<div class="modal small"><header><h2>Settings</h2><button class="icon-btn close">✕</button></header>
    <label class="field"><span>Anthropic API key (for AI plan extraction)</span><input class="key" type="password" placeholder="sk-ant-…" value="${esc(localStorage.getItem('fp.apiKey') ?? '')}" autocomplete="off"></label>
    <label class="field"><span>Model</span><input class="model" value="${esc(localStorage.getItem('fp.model') ?? DEFAULT_MODEL)}"></label>
    <p class="muted small">The key is stored only in this browser and sent only to api.anthropic.com when you run an AI import. Create one at console.anthropic.com.</p>
    <div class="btn-row"><button class="btn primary save">Save</button><button class="btn ghost clear">Remove key</button></div></div>`;
  document.body.append(root);
  const close = () => root.remove();
  root.querySelector<HTMLButtonElement>('.close')!.onclick = close;
  root.querySelector<HTMLButtonElement>('.save')!.onclick = () => {
    const k = root.querySelector<HTMLInputElement>('.key')!.value.trim();
    const m = root.querySelector<HTMLInputElement>('.model')!.value.trim();
    if (k) localStorage.setItem('fp.apiKey', k); else localStorage.removeItem('fp.apiKey');
    if (m && m !== DEFAULT_MODEL) localStorage.setItem('fp.model', m); else localStorage.removeItem('fp.model');
    toast('Settings saved'); close();
  };
  root.querySelector<HTMLButtonElement>('.clear')!.onclick = () => { localStorage.removeItem('fp.apiKey'); toast('API key removed'); close(); };
}

async function exportPlanPng() {
  if (planStyle() === 'photo') { plan.render(); await Promise.all([floorsReady(), spritesReady()]); plan.render(); }
  const svg = plan.svg.cloneNode(true) as SVGSVGElement;
  const r = plan.svg.getBoundingClientRect();
  svg.setAttribute('width', String(r.width)); svg.setAttribute('height', String(r.height));
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const css = [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules].map((c) => c.cssText); } catch { return []; } }).filter((t) => /plan-svg|\.wall|\.room|\.fu|\.dim|\.opening|\.tag|\.ghost/.test(t)).join('\n');
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = css;
  svg.prepend(style);
  // the shared patterns and furniture pictures, with every picture inside the file
  const shared = document.querySelector('#shared-defs defs')!.cloneNode(true) as SVGDefsElement;
  const used = new XMLSerializer().serializeToString(svg);
  for (const c of [...shared.children]) if (!used.includes(`#${c.id}"`) && !used.includes(`#${c.id})`)) c.remove();
  for (const im of [...shared.querySelectorAll('image')]) {
    const blob = await fetch(im.getAttribute('href')!).then((x) => x.blob());
    im.setAttribute('href', await new Promise<string>((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result as string); fr.readAsDataURL(blob); }));
  }
  svg.prepend(shared);
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('width', '100%'); bg.setAttribute('height', '100%'); bg.setAttribute('fill', '#fff');
  svg.insertBefore(bg, style.nextSibling);
  const data = new XMLSerializer().serializeToString(svg);
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = r.width * 2; c.height = r.height * 2;
    const g = c.getContext('2d')!;
    g.scale(2, 2); g.drawImage(img, 0, 0);
    download(c.toDataURL('image/png'), `${fileName()}-${store.floor.name}.png`);
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(data)}`;
}

// ------------------------------------------------------------------ keyboard

window.addEventListener('keydown', (e) => {
  if (isTyping(e) || document.querySelector('.modal-backdrop') || store.readOnly) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(e.shiftKey); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); undo(true); return; }
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelection(); return; }
  // text that is selected on the page is copied as usual
  if (mod && !e.altKey && e.key.toLowerCase() === 'c' && store.ui.selection && !getSelection()?.toString()) { e.preventDefault(); copySelection(); return; }
  if (mod && !e.altKey && e.key.toLowerCase() === 'v' && clipNow()) {
    e.preventDefault();
    if (e.shiftKey) pasteCopied(null); else if (pointer) pasteCopied(plan.toWorld(pointer.x, pointer.y)); else pasteInView();
    return;
  }
  if (mod && e.key.toLowerCase() === 'a' && store.ui.view === 'plan') {
    e.preventDefault();
    const far = 1e6;
    store.setUI({ selection: selectionOf(inBox(store.floor, { x: -far, y: -far }, { x: far, y: far }, store.ui.showFurniture)), ...(store.ui.tool === 'area' ? {} : { tool: 'select' as const }) }, 'tool');
    return;
  }
  if (mod) return;
  if (store.ui.view !== 'plan') {
    if (e.key.toLowerCase() === 'k') { lineIn3d('calibrate'); return; }
    if (e.key.toLowerCase() === 'm' && !e.shiftKey) { lineIn3d('measure'); return; }
    if (lineTool() && draft()?.steps && (e.key === 'Escape' || e.key === 'Backspace')) { e.preventDefault(); draft()!.cancelDraft(); return; }
    if (store.ui.view === 'walk' && lineTool() && e.key === 'Escape') { store.setUI({ tool: 'select' }, 'tool'); return; }
  }
  if (store.ui.view === 'walk') return;
  if (e.key === 'Escape') {
    // what is being drawn goes first; the tool stays for another try
    if (plan.steps) { plan.cancelDraft(); return; }
    plan.cancelDraft();
    if (!store.ui.selection && store.ui.tool === 'select') clipShown = false;
    store.setUI({ selection: null, tool: store.ui.tool === 'select' ? 'select' : store.ui.tool }, 'select');
    if (store.ui.tool !== 'select') store.setUI({ tool: 'select' }, 'tool');
    return;
  }
  if (e.key === 'Enter' && !plan.steps && (e.target as HTMLElement).closest?.('button, a')) return; // it presses that button
  if (e.key === 'Enter') { e.preventDefault(); plan.finishDraft(); return; } // else it also answers the name window this may open
  if (e.key === 'Backspace' && plan.steps) { e.preventDefault(); plan.dropPoint(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && store.ui.selection) { e.preventDefault(); deleteSelection(); return; }
  const sel = store.ui.selection;
  if (sel?.type === 'many' && store.ui.view === 'plan') {
    const step = e.shiftKey ? 0.25 : 0.05, by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (by) { e.preventDefault(); plan.nudge(by[0], by[1]); return; }
    if (e.key.toLowerCase() === 'e') { turnSelection(!e.shiftKey); return; }
    if (e.shiftKey && e.key.toLowerCase() === 'm') { mirrorSelection(); return; }
  }
  if (sel?.type === 'furniture') {
    const fu = store.floor.furniture.find((x) => x.id === sel.id);
    if (fu) {
      if (e.key.toLowerCase() === 'e') { turnBy(fu, e.shiftKey ? -90 : 90); return; }
      if (e.shiftKey && e.key.toLowerCase() === 'm' && canMirror(fu)) { store.mutate(() => mirror(store.floor, fu)); return; }
      const step = (e.shiftKey ? 0.25 : 0.05) * (standsOn(fu.kind) ? 0.2 : 1);
      const mv: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (mv[e.key]) { e.preventDefault(); store.mutate(() => { withRiders(store.floor, fu, () => { fu.x += mv[e.key][0]; fu.y += mv[e.key][1]; }); putDown(store.floor, fu); }); return; }
    }
  }
  if (store.ui.view !== 'plan') {
    if (e.key.toLowerCase() === 'p' && store.ui.view !== 'exterior') { startPainting(false); return; }
    if (e.key.toLowerCase() === 'u' && inRooms()) { openTab3d('furniture'); return; }
    const v = { '1': 'plan', '2': '3d', '3': 'interior', '4': 'exterior', '5': 'walk' }[e.key];
    if (v) store.setUI({ view: v as ViewMode }, 'view');
    return;
  }
  if (toolKey(e.key)) return;
  const v = { '1': 'plan', '2': '3d', '3': 'interior', '4': 'exterior', '5': 'walk' }[e.key];
  // several things are selected in the plan only
  if (v) store.setUI({ view: v as ViewMode, ...(sel?.type === 'many' && v !== 'plan' ? { selection: null } : {}) }, 'view');
});

// ------------------------------------------------------------------ sync

let threeTimer = 0;
function syncAll(reason: string) {
  const ui = store.ui;
  // from the plan with the furniture list open: the list stays open, and nothing is about to be put down
  if (reason === 'view' && ui.view !== 'plan' && ui.tool === 'furniture') { ui.tool = 'select'; ui.furnitureKind = ui.furnitureBikeId = null; tab3d = 'furniture'; plan.setTool(); }
  const p = store.project;
  if (reason === 'open') lookNow();
  if (/^(init|open|meta|projects|sync|undo|redo|import|building)$/.test(reason)) { renderVariants(); renderFlatLink(); refreshCases(); }
  if (document.activeElement !== titleInput) { titleInput.value = caseTitle(); sizeTitle(); }
  const s = projectStats(p);
  $('.subtitle').textContent = `${s.floors} floor${s.floors === 1 ? '' : 's'} · ${s.bedrooms} bedroom${s.bedrooms === 1 ? '' : 's'} · ${s.baths} bath${s.baths === 1 ? '' : 's'}`;
  if (ui.floorIndex >= p.floors.length) ui.floorIndex = p.floors.length - 1;
  renderFloors();
  document.querySelectorAll<HTMLButtonElement>('.views button').forEach((b) => b.classList.toggle('on', b.dataset.view === ui.view));
  document.querySelectorAll<HTMLInputElement>('[data-ui]').forEach((inp) => { inp.checked = !!(ui as unknown as Record<string, unknown>)[inp.dataset.ui!]; });
  const isPlan = ui.view === 'plan';
  document.body.dataset.view = ui.view;
  $('#plan').hidden = !isPlan;
  $('#three').hidden = isPlan;
  $('.toolbar').hidden = !isPlan;
  $<HTMLButtonElement>('[data-act=undo]').disabled = !store.canUndo;
  $<HTMLButtonElement>('[data-act=redo]').disabled = !store.canRedo;
  $<HTMLButtonElement>('.furnish-top').disabled = !store.floor.rooms.length;
  $('.underlay-toggle').hidden = !store.floor.underlay;
  { const n = $('.north'); n.querySelector('svg')!.style.transform = `rotate(${p.north ?? 0}deg)`; n.classList.toggle('unset', p.north == null); n.title = p.north == null ? 'North is not set: set it under Sunlight in the Rooms tab' : `North, ${p.north}° clockwise from up`; }
  const f = store.floor;
  const bb = wallsBBox(f);
  $('.empty-hint').hidden = EMBED || !(isPlan && !f.walls.length && !f.underlay && ui.tool === 'select');

  if (PHONE.matches) {
    // the plan and the 3D views get the screen; the sheet opens when asked for (before the views measure themselves)
    if (ui.tool !== 'furniture') toPlace = false;
    if (reason === 'view' || (reason === 'tool' && ui.tool !== 'furniture' && ui.tool !== 'select') || reason === 'furniture-kind') { if (sheetSize()) setSheet(0); }
    else if (reason === 'tool' && ui.tool === 'furniture' && !toPlace && !sheetSize()) setSheet(1);
  }
  renderPhone();
  if (reason === 'tool' || reason === 'building' || reason === 'place' || (reason === 'furniture-kind' && !isPlan)) plan.setTool();
  if (three && (three.line.steps || three.line.measured !== null) && (!lineTool() || /^(tool|view|floor|building|open|undo|redo)$/.test(reason))) three.line.cancelDraft();
  document.querySelectorAll<HTMLButtonElement>('[data-line]').forEach((b) => { b.classList.toggle('on', b.dataset.line === ui.tool); b.setAttribute('aria-pressed', String(b.dataset.line === ui.tool)); });
  renderToolBar();
  renderClipBar();
  if (isPlan) {
    three?.setActive(false);
    built3d = '';
    if (reason === 'floor' || reason === 'building' || reason === 'open' || reason === 'import') plan.requestFit(); else plan.render();
  } else {
    const t = getThree();
    t.setActive(true);
    clearTimeout(threeTimer);
    const rebuild = () => store.asShown(() => t.rebuild());
    if (reason === 'drag') threeTimer = window.setTimeout(rebuild, 150);
    else if (reason === 'select' && built3d === ui.view) t.updateSelection();
    else if ((reason === 'tool' || reason === 'furniture-kind') && built3d === ui.view) { t.aimPaint(null); t.aimPiece(null); t.updateSelection(); }
    else { rebuild(); built3d = ui.view; }
  }
  // interior room chips / walk help
  const chips = $('.room-chips');
  chips.hidden = ui.view !== 'interior';
  if (ui.view === 'interior') {
    const rooms = f.rooms.filter((r) => r.type !== 'deck' && polyArea(r.poly) > 2);
    const cur = ui.interiorRoomId ?? [...rooms].sort((a, b) => polyArea(b.poly) - polyArea(a.poly))[0]?.id;
    chips.innerHTML = rooms.map((r) => `<button data-room="${r.id}" class="${r.id === cur ? 'on' : ''}">${esc(r.name)}</button>`).join('');
    chips.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.onclick = () => { if (b.dataset.room === cur) three?.frame(); else store.setUI({ interiorRoomId: b.dataset.room! }, 'interior'); }));
    const on = chips.querySelector<HTMLElement>('.on');
    if (on) chips.scrollLeft = on.offsetLeft - (chips.clientWidth - on.offsetWidth) / 2; // on a phone they are one row to swipe through
  }
  $('.walk-help').hidden = ui.view !== 'walk' || lineTool();
  $('.move-help').hidden = ui.view !== 'interior' || knowsMove || ui.tool === 'paint' || ui.tool === 'furniture' || lineTool();
  $('.walk-stairs').hidden = !p.floors.some((_, i) => wellsIn(p, i).length);
  $('.scalebar').hidden = !isPlan;
  if (reason !== 'drag') renderSide();
  else if (ui.selection?.type === 'wall') {
    // the length field follows the wall being dragged
    const id = ui.selection.id, w = f.walls.find((x) => x.id === id), len = document.querySelector<HTMLInputElement>('.p-len');
    if (w && len) len.value = wallLen(w).toFixed(2);
  } else if (ui.selection?.type === 'opening') {
    // and the width field a door or window being resized
    const id = ui.selection.id, o = f.openings.find((x) => x.id === id), width = document.querySelector<HTMLInputElement>('.op-panel .p-w');
    if (o && width) width.value = String(o.width);
  }
  placeItemBar();
}

// While something is dragged, typed or previewed, changes from others wait: they would replace what it works on.
let pressed = false, touched = 0;
for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'keydown', 'input'] as const) addEventListener(t, (e) => {
  touched = Date.now();
  if (e.type.startsWith('pointer')) pressed = e.type === 'pointerdown';
}, true);
addEventListener('blur', () => { pressed = false; });
const holding = () => {
  if (pressed || plan.dragging || designerOpen()) return true;
  const el = document.activeElement;
  if (!el?.matches('.size-pop input, .side input:not([type=checkbox]), .side select, .side textarea, .title, .vedit')) return false;
  const typed = el instanceof HTMLInputElement && el.value !== el.defaultValue && !el.matches('.title'); // not taken over yet
  return Date.now() - touched < (typed ? 60000 : 8000);
};
/** Where one is, for the others in a shared case. */
function spot(): Spot {
  const { view, building } = store.ui, camera = view === 'plan' ? null : three?.stand() ?? null;
  const room = view === 'interior' ? roomNow() : view === 'walk' && camera ? store.floor.rooms.find((r) => r.poly.length > 2 && pointInPoly({ x: camera[0], y: camera[2] }, r.poly)) : undefined;
  return { view, building, room: room?.id ?? null, camera };
}
/** Go where someone else in the case is: their variant, building, floor and view, and in 3D the same spot. */
function goTo(project: Project, floor: string | undefined, to: Spot | undefined): boolean {
  if (designerOpen()) { toast('Close the designer first: keep the look or cancel it.'); return false; }
  plan.cancelDraft();
  const { ui } = store;
  // walking takes a keyboard: with a finger one looks around from the same spot
  const view = to?.view === 'walk' && COARSE ? 'interior' : to?.view ?? ui.view;
  const stand = () => {
    ui.view = view; ui.tool = 'select'; ui.selection = null;
    if (to) { ui.building = standing(store.whole).some((b) => b.id === to.building) ? to.building : null; ui.interiorRoomId = to.room; }
    const i = store.project.floors.findIndex((f) => f.id === floor);
    ui.floorIndex = i < 0 ? 0 : i;
  };
  if (project.id !== store.whole.id) { if (!store.open(project, true, false, stand)) return false; } else { stand(); store.setUI({}, 'building'); }
  plan.setTool();
  if (PHONE.matches && sheetSize()) setSheet(0);
  if (view === 'plan') plan.requestFit(); else if (to?.camera) three?.standAt(to.camera);
  return true;
}
if (!EMBED && !SHARED) initPeople({ go: goTo, views: Object.fromEntries(VIEWS.map((v) => [v.id, v.label])) as Record<ViewMode, string> });
function sharesChanged() {
  renderVariants(); refreshPeople(); refreshCases(); refreshShareWindow(); tellInvites(); chatLook();
  $('.projects-btn').classList.toggle('news', invites().length > 0);
}
if (!EMBED && !SHARED) startChat($('.canvas-wrap'), renderVariants);

initBuildings({
  // the land is known to the 3D views; without them any spot beside the house will do
  spot: (p, turn) => { try { return getThree().freeSpot(p, turn); } catch (e) { console.warn(e); return null; } },
  busy: () => { if (designerOpen()) toast('Close the designer first: keep the look or cancel it.'); return designerOpen(); },
  look: () => { if (store.ui.view === 'exterior') three?.frame(); },
});
initShopping({ thumb: (f) => thumb(f.kind, f.w, f.d, undefined, f.color, { mat: f.mat, finish: f.finish, accent: f.accent }), fillThumbs, caseTitle });
initCases({
  bar: $('.variants'),
  fit: () => plan.requestFit(),
  newCase,
  importPlan: () => void openImportWizard(() => plan.requestFit()),
  account: () => ({ configured: !!sync?.state.configured, email: sync?.state.email ?? null }),
  signIn: () => $('.sync-host .syncx-btn').click(),
  sync: async () => { await sync?.sync(); return !!sync?.state.email && !sync.state.error; },
  where: () => (sync?.state.email ? `Synced to ${sync.state.email}: the same on every device where you sign in.`
    : `Stored in this browser. ${sync?.state.configured ? 'Sign in with your email (top right) to keep your cases on every device, or use' : 'Use'} “Save plan file” in the menu to back one up.`),
});
store.onUnsaved = async (go) => {
  const yes = await confirmBox({ title: 'Leave without your latest changes?', text: `Your latest changes to “${store.project.name}” could not be saved, because this browser’s storage is full. Opening another plan loses them.`, ok: 'Open anyway', danger: true });
  if (yes) go();
};
store.on(syncAll);
void initModels(() => { spritesChanged(); store.setUI({}, 'models'); });
// Embed mode (embed.ts): a view-only plan and 3D for the Apartment analyzer. It keeps up with the
// designs (sync, or another tab of the planner saving) and tells the analyzer what there is.
const showEmbedded = () => { store.showEmbedded(); const all = store.listProjects(); tellParent(all, all.some((p) => p.id === store.project.id) ? store.project.id : null); };
const sync = SHARED ? null : EMBED
  ? startSync(document.createElement('span'), (what) => { store.setUI({}, what === 'catalog' ? 'models' : 'projects'); showEmbedded(); })
  : startSync($('.sync-host'), (what) => { store.setUI({}, what === 'catalog' ? 'models' : 'projects'); tellDeleted(); takeHash(); }, { hold: holding, shares: sharesChanged, draw: drawLive, spot });
// the open project was deleted in another tab or on another device: say so, once
let told = '';
function tellDeleted() {
  if (!store.deletedElsewhere || told === store.project.id) return;
  told = store.project.id;
  toast(`“${store.project.name}” is no longer in your cases: it was deleted, or is not shared with you any more. It is only kept if you change it here.`, 8000);
}
if (!EMBED) {
  // several tabs share this browser's storage: take over what another one saves (or a sync there brings in)
  addEventListener('storage', (e) => {
    if (e.key === 'fp.projects.v1') { store.reloadStored(); tellDeleted(); }
    else if (e.key === 'fp.cases') refreshCases();
    else if (e.key === 'fp.myItems') { loadMyItems(); store.setUI({}, 'models'); }
    else if (e.key === 'fp.myBikes') { reloadMyBikes(); store.setUI({}, 'models'); }
  });
  // a tab the browser had put to sleep may have missed that
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') store.reloadStored(); });
  // changes that could not be stored: say so until a save works again
  let warn: HTMLElement | null = null;
  store.on((reason) => {
    if (reason !== 'save-error' || warn) return;
    warn = document.createElement('div');
    warn.className = 'save-warning';
    warn.setAttribute('role', 'alert');
    warn.textContent = 'Your latest changes are not saved: this browser’s storage is full. Save the plan as a file (menu ⋯), then delete cases you no longer need.';
    document.body.append(warn);
  });
  addEventListener('fp:saved', () => { warn?.remove(); warn = null; });
}
if (EMBED) {
  document.body.classList.add('embed');
  addEventListener('hashchange', showEmbedded);
  if (!SHARED) addEventListener('storage', (e) => { if (e.key === 'fp.projects.v1') showEmbedded(); });
  // plain scrolling over the 3D view scrolls the page around it; pinch or Ctrl + scroll zooms
  $('#three').addEventListener('wheel', (e) => { if (!e.ctrlKey) { e.stopPropagation(); embedHint(); } }, { capture: true });
}
syncAll('init');
plan.setTool();
if (SHARED) {
  // the first answer comes with the designs: before that there is nothing to tell
  askShared((d) => {
    showMyItems(d.items as MyItem[]);
    showMyBikes(d.bikes as MyBike[]);
    store.shared = d.projects;
    store.setUI({}, 'models');
    showEmbedded();
  });
} else if (EMBED) showEmbedded();

// Links from the Apartment analyzer: #open=<project id> opens that design, #new=<address> starts one from
// a brochure with the flat's address as its name (or opens the design that already has that name).
let pendingOpen: string | null = null;
function takeHash() {
  if (EMBED) return;
  const open = /^#open=([\w-]+)/.exec(location.hash)?.[1];
  const name = /^#new=(.+)$/.exec(location.hash)?.[1];
  if (open || name) history.replaceState(null, '', location.pathname + location.search);
  const id = open ?? pendingOpen;
  if (id) {
    const p = store.listProjects().find((x) => x.id === id);
    if (p) { pendingOpen = null; if (p.id !== store.project.id) store.open(p); store.setUI({ view: 'plan' }, 'view'); plan.requestFit(); }
    else if (open) { pendingOpen = open; toast('Looking for that design… sign in (top right) to bring it from your other devices.', 6000); }
  }
  if (name) {
    let n = name;
    try { n = decodeURIComponent(name); } catch { /* keep as is */ }
    const same = store.listProjects().find((x) => x.name.trim().toLowerCase() === n.trim().toLowerCase());
    if (same) { store.open(same); plan.requestFit(); toast(`“${n}” already has a case: here it is.`); }
    else void import('./import/wizard').then((m) => m.openImportWizard(() => plan.requestFit(), { name: n }));
  }
}
addEventListener('hashchange', takeHash);
takeHash();
if (!EMBED) {
  sharesChanged();
  if (sync) initJoin({
    ready: sync.ready,
    account: () => ({ configured: sync.state.configured, email: sync.state.email }),
    sendCode: (email) => sync.start(email), verify: (email, code) => sync.verify(email, code),
    show: (p) => { const ok = store.open(p); if (ok) { store.setUI({ view: 'plan' }, 'view'); plan.requestFit(); } return ok; },
  });
  if (sync) initRequests({ account: () => ({ configured: sync.state.configured, email: sync.state.email }), signIn: () => $('.sync-host .syncx-btn').click() }, $<HTMLButtonElement>('.requests-btn'), $('.menu-btn'));
  takeInvitedHash();
  addEventListener('hashchange', takeInvitedHash);
}
requestAnimationFrame(() => plan.requestFit());
window.addEventListener('beforeunload', () => store.save());
// 3D is usually looked at next: once the plan stands, get it ready while nothing else happens. Only on computers with
// memory to spare (browsers that don't tell are left alone), and not again for every plan that is opened.
const machine = navigator as { deviceMemory?: number; connection?: { saveData?: boolean } };
if (!EMBED && !PHONE.matches && (machine.deviceMemory ?? 0) >= 8 && !machine.connection?.saveData && 'requestIdleCallback' in window)
  void storedSpritesReady().then(() => new Promise((r) => setTimeout(r, 800))).then(() => requestIdleCallback(() => { if (store.ui.view === 'plan') void getThree().ahead(store.floor); }));
(window as unknown as { fp: unknown }).fp = { store, plan, spritesIdle, pbrReady, get three() { return three; } };
