import * as THREE from 'three';
import { GradedOutput, photoLook } from './grade';
import { DEFAULT_LAT, isSummerTime, planDir, solarHourOf, sunAt } from './sun';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import {
  bboxOf, endpointConnected, pointInPoly, polyArea, polyMiddle, projectOnSegment, SLAB, standing, wallDir, wallLen, wallNormal,
  wallSolidSpans, wallsBBox,
  type BBox, type Building, type Floor, type Furniture, type Project, type Pt, type Room, type Wall,
} from './model';
import { footprintPolygon } from './rooms';
import { store, type ViewMode } from './store';
import { pathsFrom, pushOut, standNear, wallBars, type Bar, type OnStairs, type StairPath } from './stairwalk';
import { isBike, isWallMount } from './bikes';
import { climb, wellsIn, type Well } from './stairwells';
import { buildWell, cutWells } from './three-stairwells';
import { isBeam, isColumn, isFloorArea, isStairs, isStructure, isTerraceSteps } from './structure';
import { bake, lampsAt } from './furn/kit';
import { canMirror } from './mirror';
import { buildFurniture, mat } from './three-furniture';
import { floorOf } from './floors';
import { boxOf, buildingOf, cornersOf, hasPlot, landOf, outlineOf, spots } from './buildings';
import { PlotEdit } from './three-plot';
import { lineTool, ScaleLine } from './scaleline';
import { entrances, placeOf } from './locations';
import { raisedOf, standsOutside, stepsSnap } from './terrace';
import { buildBase } from './three-terrace';
import { lowRoofAt, lowRoofOf } from './lowroof';
import { buildLowRoof } from './three-lowroof';
import { boardTexture, logTexture, brickTexture, floorTexture } from './textures';
import { ceilingAt, slopeZones, type SlopeZone } from './slopes';
import { atticOf, type Attic } from './attic';
import { atticRoof, chimneyTop, isUnder, liningMat, planesOf, ROOF, trimWall, underRoof } from './three-attic';
import { chimneysIn, FLUE, startingOn } from './chimneys';
import { buildChimney } from './three-chimney';
import { chairsAlong } from './chairs';
import { CHAIR_GAP_RANGE, chairGapOf, DEF } from './furniture';
import { lineUp, linesUp } from './unitsnap';
import { isTvMount, mountSnap, resizeTv, withPost } from './tvmount';
import { withHook } from './hammock';
import { isMachine, machineFor, machineHeight, withMachine } from './laundry';
import { isDressing } from './curtains';
import { DressMove } from './windowfit';
import { backToWall, wallSnap } from './wallsnap';
import { WallStop, wallsStop } from './collide';
import { icon } from './icons';
import { toast } from './plan';
import { likeWall } from './stacking';
import { baseOf, hostOf, Riders, standsOn, thingsOn } from './surfaces';
import { aimAt } from './arrange';
import { addPiece, pieceAt, type OnWall, holdPoint } from './placing';
import { selectShown } from './things-ui';
import { putDown, shownAt, shownOn, tall } from './unpack';
import { applyPbr, pbrBusy } from './pbr';
import { modelsBusy } from './models';
import { buildWall, faceGeometry, faceSpan, placeAtWall } from './three-walls';
import { ceilingOf, faceAt, finishOf, outerSide, UNPAINTED, type Face } from './paint';
import { paintClick, paintTargets } from './paint-ui';
import { OpeningEdit } from './three-openings';
import { familyOf } from './joinery';
import { toolOptions } from './tooloptions';
import { Accumulator } from './accumulate';
import { Scenery } from './scenery';
import { RoomLight } from './roomlight';
import { roofOf } from './roof-covers';
import { parapet, pitchedRoof } from './roofs';

const EYE = 1.62;
/** A click paints, puts something down or marks the end of a line: it does not select. */
const picking = () => store.ui.tool === 'paint' || store.ui.tool === 'furniture' || lineTool();
/** Walls and finishes of so many floors are kept, so that going back to a view does not build them again. */
const SHELLS = 6;

/** What stands still on a floor: slabs, finishes, ceilings, walls with their doors and windows. */
interface Shell { g: THREE.Group; lights: THREE.PointLight[]; /** The sides of the walls, only for finding the one under the pointer. */ faces: THREE.Mesh[] }

function elevations(p: Project): number[] {
  const out: number[] = [];
  let e = 0;
  for (const f of p.floors) { out.push(e); e += f.height + SLAB; }
  return out;
}

/** Box geometry with UVs in metres so tiled textures keep their scale. */
function meterBox(w: number, h: number, d: number, u0 = 0, v0 = 0): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let face = 0; face < 6; face++) {
    const [sx, sy] = dims[face];
    for (let k = 0; k < 4; k++) {
      const i = face * 4 + k;
      uv.setXY(i, uv.getX(i) * sx + (face >= 4 ? u0 : 0), uv.getY(i) * sy + v0);
    }
  }
  uv.needsUpdate = true;
  return g;
}

/** Outline around an item in its own frame: blue when selected (with resize handles), red when a wall stops it. */
/** The picture on the turn knob: a round arrow. */
let knobPic: THREE.CanvasTexture | null = null;
function turnPic(color: string): THREE.CanvasTexture {
  if (knobPic) return knobPic;
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 128;
  g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
  g.strokeStyle = color; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke();
  g.lineWidth = 9; g.lineCap = 'round';
  // most of a circle, clockwise, with an arrow head at its end
  const end = 3.9, x = 64 + 27 * Math.cos(end), y = 64 + 27 * Math.sin(end), tx = -Math.sin(end), ty = Math.cos(end);
  g.beginPath(); g.arc(64, 64, 27, -0.8, end); g.stroke();
  g.fillStyle = color; g.beginPath(); g.moveTo(x + tx * 21, y + ty * 21); g.lineTo(x - ty * 15, y + tx * 15); g.lineTo(x + ty * 15, y - tx * 15); g.fill();
  knobPic = new THREE.CanvasTexture(c); knobPic.colorSpace = THREE.SRGBColorSpace;
  return knobPic;
}

/** The knob that turns a piece, on a stem from one of its sides; placeKnob keeps it on the side one looks from. */
function turnKnob(w: number, d: number, y: number, color: string): THREE.Object3D {
  const k = new THREE.Group(), out = 0.3;
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, out), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true }));
  stem.position.z = -out / 2; stem.renderOrder = 10; stem.raycast = () => {};
  const knob = new THREE.Sprite(new THREE.SpriteMaterial({ map: turnPic(color), depthTest: false, transparent: true, toneMapped: false }));
  knob.scale.setScalar(0.24); knob.renderOrder = 13;
  k.add(stem, knob);
  k.userData = { handle: { hx: 0, hy: 0, turn: true }, knob: { w: w / 2 + out, d: d / 2 + out } };
  k.position.set(0, y, d / 2 + out);
  return k;
}

function selectionBox(g: THREE.Group, fu: { kind?: string; w: number; d: number }, color = '#2f6fed', handles = true): THREE.Object3D {
  // a thing on a table gets a close frame, and no handles that would hide it
  const small = !!fu.kind && standsOn(fu.kind), room = small ? 0.016 : 0.06;
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const box = new THREE.Box3();
  g.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh || o.parent?.userData.helper) return;
    const b = new THREE.Box3().setFromObject(o); b.applyMatrix4(inv); box.union(b);
  });
  const h = box.isEmpty() ? 0.8 : box.max.y, y0 = box.isEmpty() ? 0 : Math.max(0, box.min.y);
  const w = fu.w + room, d = fu.d + room, up = small ? 0.012 : 0.04;
  const grp = new THREE.Group();
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h - y0 + up, d)), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 }));
  edges.position.y = y0 + (h - y0 + up) / 2;
  edges.renderOrder = 10;
  edges.raycast = () => {}; // never catches clicks meant for the item (lines get a 1 m pick tolerance)
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false }));
  pad.rotation.x = -Math.PI / 2; pad.position.y = y0 + (small ? 0.004 : 0.012);
  pad.raycast = () => {};
  grp.add(edges, pad);
  if (handles && !small) {
    // grab points on the footprint's sides and corners, as in the plan
    const ring = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
    const dot = new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true });
    for (const hx of [-1, 0, 1]) for (const hy of [-1, 0, 1]) {
      if ((!hx && !hy) || (hy && isDressing(fu.kind ?? ''))) continue;
      const corner = hx && hy;
      const k = new THREE.Group();
      const outer = new THREE.Mesh(new THREE.SphereGeometry(corner ? 0.075 : 0.065, 20, 12), ring);
      const inner = new THREE.Mesh(new THREE.SphereGeometry(corner ? 0.05 : 0.042, 20, 12), dot);
      outer.renderOrder = 11; inner.renderOrder = 12;
      k.add(outer, inner);
      k.position.set((hx * w) / 2, y0 + 0.08, (hy * d) / 2);
      k.userData.handle = { hx, hy };
      grp.add(k);
    }
    if (!isTvMount(fu.kind ?? '')) grp.add(turnKnob(w, d, y0 + 0.08, color));
  }
  grp.userData.helper = true;
  return grp;
}

function shapeFromPoly(poly: Pt[], flipY: boolean): THREE.Shape {
  const s = new THREE.Shape();
  poly.forEach((p, i) => (i ? s.lineTo(p.x, flipY ? -p.y : p.y) : s.moveTo(p.x, flipY ? -p.y : p.y)));
  s.closePath();
  return s;
}

export class ThreeView {
  readonly el: HTMLElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(45, 1, 0.05, 700);
  readonly controls: OrbitControls;
  private root = new THREE.Group();
  private sun = new THREE.DirectionalLight('#ffffff', 2.5);
  private hemi = new THREE.HemisphereLight('#ffffff', '#d8d2c8', 0.9);
  /** White ceilings catch the light thrown up from the whole room; a little glow of their own stands in for that. */
  private ceiling = new THREE.MeshStandardMaterial({ color: '#fbfaf7', roughness: 1, side: THREE.DoubleSide, emissive: '#fff6ea', envMapIntensity: 0.5 });
  private roomLights: THREE.PointLight[] = [];
  private ground: THREE.Mesh;
  /** What is outside (scenery.ts). Not in `root`, which is emptied for every change. */
  private scenery = new Scenery();
  /** What is around the building that is shown: the surroundings and the other buildings. In the outside view everything
   *  stands in the plan of the home; in the other views the building stands still in its own plan and the land is moved. */
  private land = new THREE.Group();
  private others = new THREE.Group();
  private othersKey = '';
  /** Where what is being built goes. */
  private stage = this.root;
  /** Being built only to be looked at from elsewhere: no lamps of its own. */
  private unlit = false;
  /** How far the plan that is shown is turned from the land's own (radians). */
  private turned = 0;
  /** Moving and turning buildings in the outside view. */
  private plot: PlotEdit;
  /** The line of Measure and Set scale. */
  readonly line: ScaleLine;
  private active = false;
  private raf = 0;
  private composer: EffectComposer;
  /** Plain frames for while something moves: no ambient occlusion or glow, and smaller when the computer cannot keep up. */
  private quick: EffectComposer;
  private quickScale = 1;
  private pace: number[] = [];
  private size = { w: 0, h: 0, pr: 0 };
  private shells = new Map<string, Shell>();
  private ao: GTAOPass;
  private bloom: UnrealBloomPass;
  /** Draw frames until then (ms): something changed and textures or models may still be arriving. */
  private dirtyUntil = 0;
  /** Last time the camera moved (ms): while it moves the costly passes are skipped. */
  private lastMotion = -1e9;
  /** The picture on screen is out of date, or was drawn plainly while something moved: a full one is owed. */
  private owed = true;
  /** Nothing is drawn while a newly opened view gets its materials ready. */
  private held = false;
  /** Builds up the photo-like picture while nothing moves. */
  private photo: Accumulator;
  /** Real sky (Poly Haven HDRI): image-based light and reflections, and the sky seen outdoors. */
  private skyBusy = true;
  /** Light thrown around the rooms, in every view but Exterior. */
  private home = new RoomLight((done) => { if (done) this.reflect(); this.invalidate(); });
  private homeTimer = 0;
  /** The room as its shiny things reflect it, and which one that is. */
  private mirror: { cube: THREE.CubeCamera; made: THREE.WebGLRenderTarget | null; env: THREE.Texture | null } | null = null;
  private pmrem: THREE.PMREMGenerator;
  private veil = document.createElement('div');
  private sky: { env: THREE.Texture; bg: THREE.Texture; horizon: THREE.Color } | null = null;
  private bounds: BBox = { minX: 0, minY: 0, maxX: 10, maxY: 10 };
  private maxElev = 3;
  private mode: ViewMode = '3d';
  private framedKey = '';
  // walk state
  private keys = new Set<string>();
  private yaw = 0; private pitch = 0;
  private walkPos = new THREE.Vector3();
  /** Height of the floor being walked on: above 0 there is no way out onto the land. */
  private walkElev = 0;
  private colliders: Bar[] = [];
  /** The stairs one can take from this floor, and where one is on them. */
  private paths: StairPath[] = [];
  private climbing: { path: StairPath; on: OnStairs } | null = null;
  /** The height the eyes are moving to, while on stairs or just off them. */
  private walkY: number | null = null;
  /** The floor was changed by walking there: its light comes in without going dark or even first. */
  private passing = false;
  private lastT = 0;
  private dragLook: { x: number; y: number } | null = null;
  onRoomsChanged: ((rooms: Room[]) => void) | null = null;
  // furniture editing
  private items = new Map<string, THREE.Group>();
  /** Doors and windows (three-openings.ts), and the walls of the current floor, to draw again while one is dragged. */
  private openings = new OpeningEdit();
  private edited: { e: number; mode: ViewMode; shell: Shell; g: THREE.Group } | null = null;
  private redraw = 0;
  /** The sides of the walls of the current floor, and the paint shown on them while aiming. */
  private faces: THREE.Mesh[] = [];
  private aim: { key: string; g: THREE.Group } | null = null;
  /** The new piece under the pointer, as it would be put down, and at what height it was modelled. */
  private ghost: { key: string; g: THREE.Group; z: number } | null = null;
  /** The piece that is being dragged here from the furniture list. */
  carry: { kind: string; bikeId?: string } | null = null;
  private ray = new THREE.Raycaster();
  private drag: {
    id: string; g: THREE.Group; start: { x: number; y: number }; off: THREE.Vector3; plane: THREE.Plane; moved: boolean; rot: number;
    /** set when a resize handle was grabbed */
    handle?: { hx: number; hy: number; turn?: boolean; orig: { x: number; y: number; w: number; d: number; rot: number } };
    stop: WallStop; free: boolean; warn?: THREE.Object3D;
    /** how far (px) from the pointer the spot is that it is held by, and the middle of a piece that hangs on a wall */
    foot?: Pt; middle?: Pt;
    /** what stands on it and moves along */
    riders: Riders; lift?: number; /** How much lower than the floor it stands now, and at first. */ low: number; low0: number;
    /** a small thing: where it was taken hold of, from the middle of its underside, and how high it is */
    grab?: { x: number; y: number; up: number; tall: number };
    /** set when a chair of the selected table or desk was grabbed: slide all its chairs */
    dress?: DressMove;
    chairs?: { axis: THREE.Vector3; grab: THREE.Vector3; gap0: number; gap: number };
    /** the pointer that holds it and where that is now, and how to put the piece back */
    at: PointerEvent; undo: () => void;
  } | null = null;
  /** Where the pointer went down, and the item under it: letting go there without moving is a click. */
  private down: { x: number; y: number; id: string | null; shown?: number; slack: number; opening?: string | null } | null = null;
  /** A held item is being let go in favour of the camera: this press is for the camera alone. */
  private toCamera = false;
  /** The pointer that holds a door or window. */
  private held3d: PointerEvent | null = null;
  private bar: HTMLDivElement;
  /** The angle, shown while a piece is being turned. */
  private angle = Object.assign(document.createElement('div'), { className: 'turn-tag', hidden: true });
  /** Rotate, duplicate or delete the selected item, or change the way a door opens (wired up by the app). */
  onItemAction: ((action: 'left' | 'right' | 'dup' | 'del' | 'flip' | 'mirror') => void) | null = null;

  constructor(el: HTMLElement) {
    this.el = el;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); // the composers smooth the edges
    // asking for errors makes the page wait for every shader; without it they are made side by side (see ready())
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // the sun's shadows only change with the scene or the hour, not with the camera: draw them on demand
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    el.append(this.renderer.domElement);
    // Soft studio light from every direction, and reflections on glossy surfaces
    const pmrem = this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    new HDRLoader().load(`${import.meta.env.BASE_URL}hdri/sky_1k.hdr`, (hdr) => {
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      this.sky = { env: pmrem.fromEquirectangular(hdr).texture, bg: hdr, horizon: horizonOf(hdr) };
      this.skyBusy = false;
      this.applyHour(store.ui.hour);
    }, undefined, () => { this.skyBusy = false; });
    const scenery = this.scenery.group;
    // Ambient occlusion: contact shadows where furniture meets floors and walls (4× MSAA for clean edges)
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.ao = new GTAOPass(this.scene, this.camera, 512, 512);
    this.ao.normalMaterial.side = THREE.DoubleSide; // lamp shades and leaves are one sheet thick
    // at half size: soft shade needs no more, and at full size it took three times as long as the rest of the frame
    const aoSize = this.ao.setSize.bind(this.ao);
    this.ao.setSize = (w, h) => aoSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.ao.updateGtaoMaterial({ radius: 0.4, distanceExponent: 1.6, thickness: 0.5, scale: 1 });
    this.ao.blendIntensity = 0.75;
    // cut-out leaves would count as whole cards here: leave them out
    const ao = this.ao as unknown as { _overrideVisibility(): void; _visibilityCache: THREE.Object3D[] }, hide = ao._overrideVisibility, knob = () => this.knob();
    ao._overrideVisibility = function () {
      hide.call(this);
      for (const o of scenery.children) if (o.userData.leaves && o.visible) { o.visible = false; this._visibilityCache.push(o); }
      // and the turn knob would get a shadow across it
      const k = knob();
      if (k?.visible) { k.visible = false; this._visibilityCache.push(k); }
    };
    this.composer.addPass(this.ao);
    // a soft glow around lamps, LED strips and bright window light
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.18, 0.45, 1.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new GradedOutput());
    this.quick = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    this.quick.addPass(new RenderPass(this.scene, this.camera));
    this.quick.addPass(new GradedOutput());

    this.photo = new Accumulator(this.renderer, this.scene, this.camera, this.sun);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = true;
    this.controls.addEventListener('change', () => { this.lastMotion = performance.now(); });
    // textures and models load in the background: keep drawing (and re-cast shadows) as they arrive
    const mgr = THREE.DefaultLoadingManager, prev = mgr.onProgress;
    mgr.onProgress = (...a) => { prev?.(...a); this.invalidate(true); };

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.radius = 4;
    this.scene.add(this.sun, this.sun.target, this.hemi, this.root, this.home.group);

    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), Object.assign(new THREE.MeshStandardMaterial({ color: '#e4e0d8', roughness: 1, envMapIntensity: 0.6 }), { defines: { STANDARD: '', HOME_NONE: '' } }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.001;
    this.ground.receiveShadow = true;
    this.ground.renderOrder = 1; // after the house, so what the house covers is not shaded for nothing
    this.scene.add(this.ground);
    this.land.matrixAutoUpdate = false;
    this.land.add(this.scenery.group, this.others);
    this.scene.add(this.land);

    new ResizeObserver(() => this.resize()).observe(el);
    this.bindWalk();
    this.bar = document.createElement('div');
    this.bar.className = 'item-bar';
    this.bar.hidden = true;
    this.bar.innerHTML =
      `<button data-a="left" title="Turn left (Shift+E)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg></button>` +
      `<button data-a="right" title="Turn right (E)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg></button>` +
      `<button data-a="mirror" title="Mirror: left becomes right (Shift+M)">${icon('mirror')}</button>` +
      `<button data-a="dup" title="Duplicate (Ctrl+D)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg></button>` +
      `<button data-a="flip" title="Change the way it opens"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h13M14 4l3 3-3 3"/><path d="M20 17H7M10 14l-3 3 3 3"/></svg></button>` +
      `<button data-a="del" class="del" title="Delete (Del)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg></button>`;
    this.bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.bar.querySelectorAll<HTMLButtonElement>('button').forEach((b) => { b.onclick = () => this.onItemAction?.(b.dataset.a as 'left'); });
    el.append(this.bar, this.angle);
    this.veil.className = 'three-veil';
    this.veil.hidden = true;
    this.veil.innerHTML = '<span role="status">Preparing the 3D view…</span>';
    el.append(this.veil);
    const tapped = this.bindGoTo();
    this.bindEdit();
    this.plot = new PlotEdit({ canvas: this.renderer.domElement, camera: this.camera, controls: this.controls, on: () => this.mode === 'exterior' && !lineTool(), ray: (e) => this.rayAt(e), land: (q) => this.scenery.land(q), place: (b) => this.placeOnLand(b), redraw: () => { this.lastMotion = performance.now(); this.invalidate(true); } });
    this.line = new ScaleLine({
      el, canvas: this.renderer.domElement, camera: this.camera, ray: (e) => this.rayAt(e), root: () => this.root, stage: () => this.stage,
      ground: () => (this.mode === '3d' ? [this.ground] : this.scenery.group.visible && this.scenery.soil && placeOf(store.whole) !== 'block' ? [this.scenery.soil] : []),
      scaling: (about, k) => this.scaleAround(about, k),
      raised: (up) => {
        if (!up || this.mode === 'exterior') return;
        this.camera.position.y += up; this.controls.target.y += up; this.walkPos.y += up; this.walkElev += up;
      },
    });
    this.renderer.domElement.addEventListener('pointerup', tapped); // after the selection has had its turn
    // looking around needs no more than the camera's own movement; a held piece moves with its shadow
    this.renderer.domElement.addEventListener('pointermove', () => { if (this.drag?.moved) { this.lastMotion = performance.now(); this.invalidate(true); } });
  }

  /** Something in the scene changed: draw again (and re-cast the sun's shadows when `shadows`). */
  invalidate(shadows = false, ms = 600) {
    this.photo.reset();
    this.owed = true;
    this.dirtyUntil = Math.max(this.dirtyUntil, performance.now() + ms);
    if (shadows) this.renderer.shadowMap.needsUpdate = true;
  }

  setActive(on: boolean) {
    if (on === this.active) return;
    this.active = on;
    this.invalidate(true);
    cancelAnimationFrame(this.raf);
    if (on) { this.resize(); this.lastT = performance.now(); this.raf = requestAnimationFrame(this.loop); }
  }

  private resize() {
    const r = this.el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const pr = Math.min(window.devicePixelRatio, 1.5), was = this.size;
    if (was.w === r.width && was.h === r.height && was.pr === pr) return;
    this.size = { w: r.width, h: r.height, pr };
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(r.width, r.height, false);
    this.quick.setSize(r.width, r.height);
    this.setQuick(this.quickScale);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(r.width, r.height);
    this.photo.setSize(Math.round(r.width * pr), Math.round(r.height * pr));
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = r.width / r.height;
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  private loop = () => {
    if (!this.active) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastT) / 1000);
    this.lastT = now;
    // walking: move while a key is held or the view is being turned
    if (this.mode === 'walk') { if (this.keys.size || this.dragLook || this.walkY !== null) { this.stepWalk(dt); this.lastMotion = now; } } else { if (this.going) this.go(now); this.controls.update(); }
    if (this.held) return;
    this.line.draw();
    this.placeKnob();
    // while something moves, draw plain frames without the costly passes; then one with ambient occlusion and
    // glow; then, as long as nothing changes, build up the picture with real soft shadows (accumulate.ts)
    const moving = now - this.lastMotion < 120;
    if (moving) {
      this.photo.reset();
      this.owed = true;
      this.quick.render();
      this.keepPace(dt);
    } else {
      this.pace.length = 0;
      if (this.owed) {
        this.owed = false;
        if (this.mode === 'walk') this.quick.render(); else this.composer.render();
      } else if (now <= this.dirtyUntil || !this.lit || !this.photo.step()) return;
    }
    this.placeBar();
  };

  private setQuick(scale: number) {
    this.quickScale = scale;
    this.pace.length = 0;
    this.quick.setPixelRatio(this.size.pr * scale);
  }
  /** Draws moving frames smaller, in two steps, when they take too long to look smooth. The still picture stays full size. */
  private keepPace(dt: number) {
    if (this.pace.push(dt) < 14) return;
    const mid = this.pace.splice(0).slice(2).sort((a, b) => a - b)[6]; // the first ones wait for shadows and uploads
    if (mid > 0.024 && this.quickScale > 0.75) this.setQuick(this.quickScale - 0.15);
  }

  /** Nothing left to draw: the picture on screen is finished. */
  get idle() { return performance.now() > this.dirtyUntil && this.lit && this.photo.done; }
  /** The light in the rooms is worked out for what is shown now. */
  private get lit() { return this.mode === 'exterior' || (!this.homeTimer && this.home.ready); }

  // ------------------------------------------------------------ build

  /** Only the selection changed: move the highlight instead of rebuilding the house. */
  updateSelection() {
    const sel = store.ui.selection;
    this.openings.show(sel?.type === 'opening' ? sel.id : null);
    for (const [id, g] of this.items) {
      for (const c of [...g.children]) if (c.userData.sel) { g.remove(c); disposeTree(c); }
      if (sel?.type === 'furniture' && sel.id === id) {
        const fu = store.floor.furniture.find((x) => x.id === id);
        if (fu) g.add(Object.assign(selectionBox(g, fu), { userData: { helper: true, sel: true } }));
      }
    }
    this.invalidate();
  }

  /** A view that is framed anew when any of this changes. */
  private viewKey(floor: number): string {
    const ui = store.ui, p = store.project, mode = ui.view;
    return `${mode}|${floor}|${mode === 'interior' ? ui.interiorRoomId : ''}|${p.id}|${mode === 'exterior' ? `${placeOf(p)}${p.location?.turn ?? 0}` : ui.building ?? ''}`;
  }

  /** From the plan of a building to that of the home, up and down too. */
  private placeOnLand(b: Pick<Building, 'id' | 'at' | 'turn'>): THREE.Matrix4 {
    const { x, y } = this.scenery.middle, up = new THREE.Vector3(0, 1, 0);
    return new THREE.Matrix4().makeTranslation(x, 0, y).multiply(new THREE.Matrix4().makeRotationY(this.scenery.angle))
      .multiply(new THREE.Matrix4().compose(new THREE.Vector3(b.at.x, this.scenery.levelOf(b.id), b.at.y), new THREE.Quaternion().setFromAxisAngle(up, (-b.turn * Math.PI) / 180), new THREE.Vector3(1, 1, 1)));
  }

  /** Everything of a building as it is seen from elsewhere. */
  private buildWhole(p: Project, mode: ViewMode, near: boolean) {
    const elev = elevations(p), foot = outlineOf(p.floors[0]).foot;
    p.floors.forEach((_, i) => {
      // from indoors one doesn't see into the others: only what stands outside them counts
      this.stage.add(this.buildFloor(p, i, elev[i], mode, false, near ? undefined : (fu) => isStructure(fu.kind) || !foot || !pointInPoly(fu, foot)));
    });
    this.buildRoofs(p, elev);
  }

  /** The other buildings of the plot. Kept until one of them, or the building one is in, is changed. */
  private buildOthers(whole: Project, mode: ViewMode) {
    const ids = mode === '3d' || !hasPlot(whole) || !standing(whole).length ? [] : [null, ...standing(whole).map((b) => b.id)].filter((id) => id !== (store.building?.id ?? null));
    const near = mode === 'exterior', key = ids.length ? JSON.stringify([near, store.ui.showFurniture, whole.location, this.scenery.middle, this.scenery.angle, ids.map((id) => { const b = buildingOf(whole, id); return b ? { ...b, floors: b.floors.map((f) => ({ ...f, underlay: 0 })), level: this.scenery.levelOf(id) } : [whole.floors.map((f) => ({ ...f, underlay: 0 })), whole.facade, whole.roof, whole.roofPitch, whole.roofCover, whole.roofInside, whole.lowRoof, whole.raised, whole.location]; })]) : '';
    if (key === this.othersKey) return;
    this.othersKey = key;
    for (const s of this.shells.values()) if (within(s.g, this.others)) s.g.removeFromParent(); // kept
    disposeTree(this.others);
    this.others.clear();
    const stage = this.stage;
    this.unlit = true;
    for (const id of ids) {
      const g = this.stage = new THREE.Group(), b = buildingOf(whole, id);
      g.userData.building = id;
      g.matrixAutoUpdate = false;
      if (b) g.matrix.copy(this.placeOnLand(b));
      store.as(id, () => this.buildWhole(store.project, 'exterior', near));
      this.others.add(g);
    }
    this.unlit = false;
    this.stage = stage;
    // indoors nothing outside throws shadows (scenery.ts)
    this.others.traverse((o) => { o.userData.cast ??= o.castShadow; o.castShadow = mode !== 'interior' && o.userData.cast; });
  }

  /** The best free spot on the land for a new building, or null when nothing is free. */
  freeSpot(plan: Parameters<typeof spots>[1], turn = 0): { at: Pt; turn: number } | null {
    const p = store.whole;
    if (placeOf(p) !== 'lawn') store.as(null, () => this.scenery.update(p, this.facadeMaterial()));
    let best: { at: Pt; turn: number } | null = null, least = Infinity;
    for (const s of spots(p, plan, turn)) { const k = placeOf(p) === 'lawn' ? Math.hypot(s.at.x, s.at.y) : this.scenery.suits(s.corners); if (k !== null && k < least) { least = k; best = s; } }
    return best;
  }

  rebuild() {
    this.invalidate(true, 1200);
    const p = store.project;
    const ui = store.ui;
    this.mode = ui.view;
    // indoors the outer side of the walls stops the sun too: the inner side alone lets a thin line of it into the corners
    this.facadeMaterial().shadowSide = this.mode === 'exterior' ? null : THREE.DoubleSide;
    for (const s of this.shells.values()) if (within(s.g, this.root)) s.g.removeFromParent(); // kept
    disposeTree(this.root);
    this.root.clear();
    this.items.clear();
    this.faces = [];
    this.aim = null;
    this.over = null;
    this.aimPiece(null);
    this.drag = null;
    this.roomLights = [];
    cancelAnimationFrame(this.redraw); this.redraw = 0;
    if (this.edited && !this.isKept(this.edited.shell)) this.edited.shell.faces.forEach((m) => m.geometry.dispose());
    this.edited = null;
    this.openings.build(null);
    const elev = elevations(p);
    const mode = ui.view;
    // the land first: how high the buildings stand depends on it
    const whole = store.whole, here = hasPlot(whole) ? store.building : null;
    const moved = mode !== '3d' && store.as(null, () => this.scenery.update(whole, this.facadeMaterial()));
    const at = here && mode !== '3d' ? this.placeOnLand(here) : new THREE.Matrix4(), outside = mode === 'exterior';
    this.turned = here && !outside ? landOf(whole).angle - (here.turn * Math.PI) / 180 : 0;
    this.land.matrix.copy(outside ? new THREE.Matrix4() : at.clone().invert());
    this.stage = new THREE.Group();
    this.stage.matrixAutoUpdate = false;
    if (outside) this.stage.matrix.copy(at);
    this.stage.userData.building = here?.id ?? null;
    this.root.add(this.stage);
    let visible: number[];
    if (mode === 'exterior') visible = p.floors.map((_, i) => i);
    else if (mode === '3d' && ui.bothFloors) visible = p.floors.map((_, i) => i);
    else visible = [Math.min(ui.floorIndex, p.floors.length - 1)];

    const pts: Pt[] = [];
    for (const i of visible) {
      const f = p.floors[i];
      const g = this.buildFloor(p, i, elev[i], mode, i === Math.min(ui.floorIndex, p.floors.length - 1));
      this.stage.add(g);
      const bb = wallsBBox(f);
      if (bb) pts.push({ x: bb.minX, y: bb.minY }, { x: bb.maxX, y: bb.maxY });
      for (const r of f.rooms) pts.push(...r.poly);
    }
    this.buildBeyond(p, elev, mode, visible);
    this.buildOthers(whole, mode);
    for (const [k, s] of this.shells) {
      if (this.shells.size <= SHELLS) break;
      if (s.g.parent) continue;
      disposeTree(s.g); s.faces.forEach((m) => m.geometry.dispose());
      this.shells.delete(k);
    }
    if (mode === 'exterior' && placeOf(p) !== 'block') this.buildRoofs(p, elev);
    // indoors its eaves show through the windows of its own floor, and the whole roof from the floor above
    if (mode === 'interior' || mode === 'walk') for (const i of [visible[0] - 1, visible[0]]) this.buildLow(p, i, elev, false);
    this.bounds = pts.length ? bboxOf(pts) : { minX: 0, minY: 0, maxX: 10, maxY: 8 };
    const top = visible[visible.length - 1];
    this.maxElev = elev[top] + p.floors[top].height;
    if (outside && here) {
      this.bounds = bboxOf(cornersOf(this.bounds).map((q) => { const v = new THREE.Vector3(q.x, 0, q.y).applyMatrix4(at); return { x: v.x, y: v.z }; }));
      this.maxElev += this.scenery.levelOf(here.id);
    }
    this.plot.show(outside && !store.readOnly ? here : null, this.stage);

    // the dollhouse stands on a plain sheet; the other views look outside
    this.ground.visible = mode === '3d';
    this.ground.position.y = -Math.max(0.001, raisedOf(p));
    this.scenery.group.visible = mode !== '3d';
    this.scenery.indoors(mode === 'interior');
    this.applyHour(ui.hour);

    if (mode === 'walk') this.buildColliders(store.floor);
    const key = this.viewKey(ui.floorIndex);
    if (key !== this.framedKey) { this.frame(); this.framedKey = key; void this.unveil(key); }
    else if (moved) void this.unveil(key); // another place seen from where one stands: its materials first
  }

  /** Covers a newly opened view while its materials, sky and 3D files arrive, so it is not seen in plain colours first.
   *  Nothing is drawn under the cover: that would make every shader twice, plain and then with its maps. */
  private async unveil(key: string) {
    const busy = () => pbrBusy() || this.skyBusy || modelsBusy();
    this.held = true;
    if (this.quickScale < 1) this.setQuick(1); // this view may be a lighter one
    if (busy()) this.veil.hidden = false;
    const t = performance.now(), wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    // what has arrived goes to the graphics card while the rest is on its way
    for (const sent = new Set<THREE.Texture>(); busy() && performance.now() - t < 12000;) {
      const next = [...texturesOf(this.root)].find((x) => !sent.has(x));
      if (next) { sent.add(next); this.renderer.initTexture(next); }
      await wait(next ? 0 : 15);
      if (this.framedKey !== key) return;
    }
    if (this.framedKey !== key) return; // another view was opened meanwhile, and looks after the cover itself
    await Promise.race([this.ready(), wait(5000)]).catch(() => {});
    if (this.framedKey !== key) return;
    this.held = false;
    this.invalidate(true);
    if (this.veil.hidden) return;
    // two frames, so the finished picture is on screen before the cover goes
    await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), wait(1000)]);
    if (this.framedKey === key) this.veil.hidden = true;
  }

  /** Has the graphics card make the shaders of this scene, and of the passes after it, side by side, without holding up the page. */
  private ready(): Promise<unknown> {
    const r = this.renderer, passes = new THREE.Scene(), all = [this.ao, this.bloom].flatMap((p) => Object.values(p).flat()) as THREE.Material[];
    for (const m of new Set(all)) if (m?.isMaterial) (m === this.ao.normalMaterial ? this.scene : passes).add(new THREE.Mesh(NOTHING, m));
    r.setRenderTarget(this.quick.readBuffer); // shaders differ between the screen and a buffer; the scene is always drawn to one
    try { return Promise.all([r.compileAsync(this.scene, this.camera), r.compileAsync(passes, this.camera)]); } finally {
      r.setRenderTarget(null);
      for (const o of [...this.scene.children]) if ((o as THREE.Mesh).geometry === NOTHING) o.removeFromParent();
    }
  }

  /** While the plan is shown: models the pieces of a floor, makes the shaders and hands over the textures, a little at a
   *  time when the page has nothing else to do, so that 3D opens at once. Stops when 3D is opened before it is done. */
  async ahead(f: Floor) {
    const free = () => new Promise<void>((r) => requestIdleCallback(() => r())), stop = () => this.active;
    const some = new THREE.Group(), sheet = new THREE.PlaneGeometry();
    // the finishes of the floors and walls first: only their materials count here
    for (const m of new Set([...f.rooms.map((r) => this.floorMaterial(r)), this.facadeMaterial(), innerMat(), glassMat()])) { const k = new THREE.Mesh(sheet, m); k.receiveShadow = true; some.add(k); }
    for (const fu of f.furniture.map((x) => ({ ...x }))) {
      await free();
      if (stop()) return;
      try { some.add(buildFurniture(withMachine(f, withHook(f, withPost(f, fu))), isTerraceSteps(fu.kind) ? raisedOf(store.project) : isStairs(fu.kind) ? climb(store.project, Math.max(0, store.project.floors.indexOf(f))) : f.height)); } catch (e) { console.warn('Could not model ahead', fu.kind, e); }
    }
    for (let i = 0; i < 100 && (pbrBusy() || this.skyBusy); i++) { await new Promise((r) => setTimeout(r, 100)); if (stop()) return; }
    await free();
    if (stop()) return;
    this.scene.add(some);
    const made = this.ready();
    some.removeFromParent();
    await made;
    for (const t of texturesOf(some)) { await free(); if (stop()) return; this.renderer.initTexture(t); }
    // the first time something is drawn takes the graphics card far longer than later on: do it now, piece by piece and out of sight
    some.traverse((o) => { o.frustumCulled = false; });
    for (const o of [...some.children]) {
      await free();
      if (stop()) return;
      this.scene.add(o);
      this.renderer.shadowMap.needsUpdate = true;
      this.quick.render();
      o.removeFromParent();
    }
    await free();
    if (!stop()) this.composer.render();
  }

  /** What can be seen through the openings for stairs of the one floor that is shown: the stairs that come up through
   *  it, and indoors also the floors they lead to, with the furniture near them. */
  private buildBeyond(p: Project, elev: number[], mode: ViewMode, visible: number[]) {
    if (visible.length !== 1) return;
    const at = visible[0], down = wellsIn(p, at), up = wellsIn(p, at + 1);
    const near = (fu: Furniture, ws: Well[]) => ws.some((w) => w.stairs !== fu && Math.hypot(fu.x - w.stairs.x, fu.y - w.stairs.y) < 1.5 + (Math.hypot(fu.w, fu.d) + Math.hypot(w.stairs.w, w.stairs.d)) / 2);
    if (mode === '3d') {
      for (const w of down) { const k = buildFurniture(w.stairs, climb(p, at - 1)); k.position.y = elev[at - 1]; this.stage.add(k); }
      return;
    }
    if (down.length) this.stage.add(this.buildFloor(p, at - 1, elev[at - 1], mode, false, (fu) => down.some((w) => w.stairs === fu) || near(fu, down)));
    if (up.length) this.stage.add(this.buildFloor(p, at + 1, elev[at + 1], mode, false, (fu) => near(fu, up)));
  }

  /** The parts of the chimneys above the rooms of their stoves, on this floor; from the top floor they go out through the roof. */
  private buildChimneys(g: THREE.Group, p: Project, i: number, mode: ViewMode, attic: Attic | null) {
    const last = i === p.floors.length - 1, H = p.floors[i].height, up = chimneysIn(p, i), own = last && mode !== '3d' ? startingOn(p, i) : [];
    if (!up.length && !own.length) return;
    const foot = footprintPolygon(p.floors[i]), box = foot && bboxOf(foot), out = mode !== '3d' && placeOf(p) !== 'block';
    const low = out && i > 0 ? lowRoofOf(p, i - 1) : null;
    for (const c of [...up, ...own]) {
      const over = low && !own.includes(c) ? lowRoofAt(low, c.at) : null;
      if (over !== null) {
        // out through the low roof below: from the ceiling of that floor to well above it
        const y = over - SLAB;
        g.add(buildChimney(c.at, -SLAB, y + 1.7, { cap: true, collars: [{ y, slant: low!.look.top === 'flat' ? 0 : low!.k }] }));
        continue;
      }
      const from = own.includes(c) ? H : 0, collars = from ? [] : [{ y: 0.01, slant: 0 }];
      let top = last ? H : H + SLAB, cap = false;
      if (last && foot && !pointInPoly(c.at, foot)) { top = H + 0.1; cap = true; } // a terrace: up over the heads of those who sit there
      else if (last && attic && isUnder(attic, c.at)) {
        const under = ceilingAt(p.floors[i], c.at), slant = attic.slopes[1].k ? Math.abs(attic.slopes[c.at.x * attic.n.x + c.at.y * attic.n.y < attic.ridge.t ? 0 : 1].k) : 0;
        top = under;
        if (out) { top = chimneyTop(attic, c.at); cap = true; collars.push({ y: Math.min(...attic.slopes.map((s) => s.y0 + s.k * (c.at.x * attic.n.x + c.at.y * attic.n.y))) + ROOF, slant }); }
      } else if (last && out && box) {
        const half = Math.min(box.maxX - box.minX, box.maxY - box.minY) / 2, side = box.maxX - box.minX >= box.maxY - box.minY ? Math.abs(c.at.y - (box.minY + box.maxY) / 2) : Math.abs(c.at.x - (box.minX + box.maxX) / 2), t = p.roof === 'flat' ? 0 : Math.tan((p.roofPitch * Math.PI) / 180);
        top = p.roof === 'flat' ? H + 1.2 : Math.max(H + half * t + 0.6, H + (half - side) * t + 1);
        cap = true; collars.push({ y: H + (p.roof === 'flat' ? 0.1 : (half - side) * t + 0.15), slant: t });
      }
      if (top > from + 0.05) g.add(buildChimney(c.at, from, top, { cap, collars }));
    }
  }

  private buildFloor(p: Project, i: number, e: number, mode: ViewMode, editable = false, only?: (fu: Furniture) => boolean): THREE.Group {
    const f = p.floors[i], wells = wellsIn(p, i), above = wellsIn(p, i + 1), attic = atticOf(p, i);
    const g = new THREE.Group();
    g.position.y = e;
    const H = f.height;
    // moving furniture leaves the walls as they are: only build them again when something about them changed
    const key = JSON.stringify([{ ...f, furniture: 0, underlay: 0 }, f.rooms.map((r) => (ceilingOf(r) ? boardsAlong(f, r) : 0)), e, mode, store.project.facade, this.roomLights.length, wells.map((w) => [w.poly, w.stairs.stairs?.guard]), above.map((w) => w.poly), attic, attic && [p.roofInside, p.roofCover], i ? 0 : raisedOf(p), this.unlit]);
    const shell = this.shells.get(key) ?? this.buildShell(f, e, mode, wells, above, attic);
    this.shells.delete(key); this.shells.set(key, shell); // the last used ones stay
    g.add(shell.g);
    this.roomLights.push(...shell.lights);
    if (editable) {
      this.faces.push(...shell.faces);
      this.edited = { e, mode, shell, g };
      if (mode === '3d' || mode === 'interior') {
        this.openings.build(f, e, this.faces);
        this.root.add(this.openings.outline);
      }
      this.openings.show(store.ui.selection?.type === 'opening' ? store.ui.selection.id : null);
    }

    this.buildChimneys(g, p, i, mode, attic);

    // Furniture
    const low = this.lowIn(p, i, mode);
    if (editable) this.low = low;
    for (const fu of f.furniture) {
      if ((!store.ui.showFurniture && !isStructure(fu.kind)) || (only && !only(fu))) continue;
      const fg = buildFurniture(withMachine(f, withHook(f, withPost(f, fu))), this.roomFor(p, i, fu, low));
      fg.position.y += low(fu);
      fg.userData.loose = !likeWall(fu); // for the light in the rooms
      if (editable && mode !== 'exterior') {
        fg.userData.fid = fu.id;
        this.items.set(fu.id, fg);
        const sel = store.ui.selection;
        if (sel?.type === 'furniture' && sel.id === fu.id) fg.add(Object.assign(selectionBox(fg, fu), { userData: { helper: true, sel: true } }));
      }
      g.add(fg);
    }
    return g;
  }

  private isKept(s: Shell) { return [...this.shells.values()].includes(s); }

  /** While a door or window is dragged: only the walls of its floor again, at most once a frame. */
  private redrawWalls() {
    this.redraw ||= requestAnimationFrame(() => {
      this.redraw = 0;
      const x = this.edited;
      if (!x) return;
      const lamp = (g: THREE.Object3D) => { const out: THREE.MeshStandardMaterial[] = []; g.traverse((o) => { if (o.userData.lamp) out.push((o as THREE.Mesh).material as THREE.MeshStandardMaterial); }); return out; };
      store.asShown(() => {
        const f = store.floor, p = store.project, i = p.floors.indexOf(f);
        const shell = this.buildShell(f, x.e, x.mode, wellsIn(p, i), wellsIn(p, i + 1), atticOf(p, i)), glow = lamp(x.shell.g)[0]?.emissiveIntensity ?? 0;
        for (const m of lamp(shell.g)) m.emissiveIntensity = glow;
        for (const l of shell.lights) l.visible = false;
        x.shell.g.removeFromParent();
        // the first one is kept for going back to it
        if (!this.isKept(x.shell)) { disposeTree(x.shell.g); x.shell.faces.forEach((m) => m.geometry.dispose()); }
        x.shell = shell;
        x.g.add(shell.g);
        this.roomLights = this.roomLights.filter((l) => l.parent);
        this.faces.splice(0, Infinity, ...shell.faces);
        this.openings.build(f, x.e, this.faces);
        this.openings.show(store.ui.selection?.type === 'opening' ? store.ui.selection.id : null);
      });
      this.invalidate(true);
    });
  }

  /** Everything on a floor but the furniture, joined by material into a few large pieces. `wells` are the openings for
   *  stairs in the floor, `above` those in the ceiling. */
  private buildShell(f: Floor, e: number, mode: ViewMode, wells: Well[], above: Well[], attic: Attic | null): Shell {
    const lights: THREE.PointLight[] = [], faces: THREE.Mesh[] = [];
    const g = new THREE.Group();
    const H = f.height;
    const foot = footprintPolygon(f);

    // Slab under the building footprint, and one that carries on under the balconies
    const balconies = f.walls.some((w) => w.rail) ? footprintPolygon(f, true) : null;
    if (balconies && balconies.length >= 3) {
      const geo = new THREE.ExtrudeGeometry(shapeFromPoly(balconies, false), { depth: (e > 0 ? SLAB : 0.12) - 0.004, bevelEnabled: false });
      geo.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(cutWells(geo, wells), mat('#cfcac1', 0.95));
      m.position.y = -0.002;
      m.receiveShadow = true; m.castShadow = true;
      g.add(m);
    }
    if (foot && foot.length >= 3) {
      const depth = e > 0 ? SLAB : 0.12;
      const geo = new THREE.ExtrudeGeometry(shapeFromPoly(foot, false), { depth, bevelEnabled: false });
      geo.rotateX(Math.PI / 2);
      // outside, the edge between two storeys is part of the facade; it lies flush with the flat roof below, so it is drawn in front
      let edge: THREE.Material = mat('#d9d4cc', 0.95);
      if (mode === 'exterior' && e > 0) { edge = this.facadeMaterial().clone(); edge.polygonOffset = true; edge.polygonOffsetFactor = edge.polygonOffsetUnits = -2; }
      const m = new THREE.Mesh(cutWells(geo, wells), edge);
      m.receiveShadow = true; m.castShadow = true;
      g.add(m);
    }

    const raised = store.project.floors.indexOf(f) === 0 ? raisedOf(store.project) : 0;
    if (raised) g.add(buildBase(f, foot, raised));

    // Floor finishes
    for (const r of f.rooms) {
      if (r.poly.length < 3) continue;
      const deck = r.type === 'deck';
      let mesh: THREE.Mesh;
      const material = this.floorMaterial(r);
      if (deck) {
        const geo = new THREE.ExtrudeGeometry(shapeFromPoly(r.poly, false), { depth: 0.12, bevelEnabled: false });
        geo.rotateX(Math.PI / 2);
        mesh = new THREE.Mesh(cutWells(geo, wells), material);
        mesh.position.y = 0.0;
      } else {
        const geo = cutWells(new THREE.ShapeGeometry(shapeFromPoly(r.poly, true)).rotateX(-Math.PI / 2), wells);
        // world-metre UVs
        const uv = geo.attributes.uv as THREE.BufferAttribute;
        const pos = geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
        mesh = new THREE.Mesh(geo, material);
        mesh.position.y = 0.004;
      }
      mesh.receiveShadow = true;
      g.add(mesh);

      if (mode === 'interior' || mode === 'walk') {
        if (!deck) {
          const cg = new THREE.ShapeGeometry(shapeFromPoly(r.poly, false));
          cg.rotateX(Math.PI / 2);
          cg.translate(0, H - 0.001, 0);
          const own = ceilingOf(r), along = own ? boardsAlong(f, r) : null;
          if (along) { const at = cg.attributes.position, uv = cg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) * along.x + at.getZ(i) * along.y, at.getZ(i) * along.x - at.getX(i) * along.y); }
          const ceil = new THREE.Mesh(attic ? underRoof(cg, attic) : cutWells(cg, above), own ? paintMat(own) : attic && store.project.roofInside === 'wood' ? liningMat() : this.ceiling);
          this.blocksSun(ceil);
          g.add(ceil);
          if (own) for (const z of slopeZones(f)) { const s = slopeUnder(r.poly, z); if (s) { const m = new THREE.Mesh(s, paintMat(own)); m.receiveShadow = true; g.add(m); } }
        }
      }
      // Room light (used in the evening)
      if (!deck && !this.unlit && this.roomLights.length + lights.length < 14 && polyArea(r.poly) > 2.5) {
        const c = polyMiddle(r.poly);
        const light = new THREE.PointLight('#ffcf94', 0, 9, 1.6);
        const under = attic ? ceilingAt(f, c) : H, drop = under < H - 0.02 || (attic && attic.ridge.y < H + 0.05) ? 0.45 : 0; // under a slope it hangs down
        light.position.set(c.x, under - drop - 0.35, c.y);
        g.add(light);
        lights.push(light);
        if (mode === 'interior' || mode === 'walk') {
          const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 20), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffe2b8', emissiveIntensity: 0 }));
          lamp.position.set(c.x, under - drop - 0.03, c.y);
          lamp.userData.lamp = true;
          if (drop) { const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, drop, 8), mat('#2a2a2c', 0.6)); cord.position.set(c.x, under - drop / 2, c.y); g.add(cord); }
          g.add(lamp);
        }
      }
    }

    for (const w of wells) g.add(buildWell(f, w, balconies && balconies.length >= 3 ? balconies : foot));

    // The ceilings end at the walls: a lid over the whole floor closes that edge, to the eye and to the sun
    if (foot && foot.length >= 3 && (mode === 'interior' || mode === 'walk')) {
      const lg = new THREE.ShapeGeometry(shapeFromPoly(foot, false));
      lg.rotateX(Math.PI / 2);
      // under a roof it is not seen, and only keeps the light of the sky out of the rooms
      const lid = new THREE.Mesh(cutWells(lg, above), attic ? unseen() : this.ceiling);
      if (attic) lid.userData.lid = true;
      lid.position.y = H + 0.05;
      if (!attic) this.blocksSun(lid);
      g.add(lid);
    }

    // Walls
    const facade = this.facadeMaterial();
    const inner = innerMat();
    const cap = mat(mode === 'exterior' ? '#26272a' : '#d9d5cd', 0.9);
    if (mode !== 'exterior') cap.shadowSide = THREE.DoubleSide; // as the outer side, see rebuild
    for (const w of f.walls) {
      const wg = buildWall(f, w, H, foot, { facade, inner, cap, glass: glassMat(), paint: paintMat }, mode === 'walk' ? 88 : mode === 'exterior' && (w.exterior || outerSide(w, foot)) ? 0 : 72);
      if (!wg) continue;
      if (attic && !w.rail) trimWall(wg, w, H, attic, cap);
      g.add(wg);
      wg.traverse((o) => { if (o.userData.face) faces.push(o as THREE.Mesh); });
    }
    if (mode !== 'exterior' && !(attic && mode !== '3d' && store.project.roofInside === 'wood')) this.buildSlopes(g, f, mode);
    if (attic && mode !== '3d' && !(mode === 'exterior' && placeOf(store.project) === 'block')) {
      const p = store.project, i = p.floors.indexOf(f), below = i > 0 ? footprintPolygon(p.floors[i - 1]) : null, cover = roofOf(p);
      const roof = atticRoof(attic, { cover: cover.id, color: cover.color, facade, H, e, open: p.roofInside === 'wood', clear: (q) => !below || !pointInPoly(q, below) });
      // indoors only the sun is stopped by it, as by the other ceilings
      if (mode !== 'exterior') roof.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.castShadow) this.blocksSun(m); });
      g.add(roof);
    }

    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (o === g || o.type === 'Group') return;
      // see-through parts are sorted by distance, and lamps and ceilings are special: these stay separate
      if (!m.isMesh || (m.material as THREE.Material).transparent || m.customDepthMaterial || o.userData.lamp) o.userData.keep = true;
    });
    const out = bake(g), at = new THREE.Group();
    // joining moved the shapes of the walls to the frame of the floor
    for (const m of faces) { const k = new THREE.Mesh(m.geometry, m.material); k.userData.face = m.userData.face; at.add(k); }
    at.position.y = e;
    at.updateMatrixWorld(true);
    return { g: out, lights, faces: at.children as THREE.Mesh[] };
  }

  /** Ceilings stop the sun, so it only comes in through windows; the soft light from above passes, as light bouncing around the room would. */
  private blocksSun(m: THREE.Mesh) {
    m.castShadow = true;
    m.customDepthMaterial = CEILING_DEPTH;
    m.onBeforeShadow = (_r, _o, _c, shadowCam, geo) => geo.setDrawRange(0, shadowCam === this.sun.shadow.camera ? Infinity : 0);
    m.onAfterShadow = (_r, _o, _c, _s, geo) => geo.setDrawRange(0, Infinity);
  }

  /** Sloped ceilings: a panel from the top of the knee wall up to the full ceiling height.
   *  See-through in the dollhouse view so the furniture under it stays visible. */
  private buildSlopes(g: THREE.Group, f: Floor, mode: ViewMode) {
    const zones = slopeZones(f);
    if (!zones.length) return;
    const solid = mode === 'interior' || mode === 'walk';
    const m = solid
      ? this.ceiling
      : new THREE.MeshStandardMaterial({ color: '#dfe4ee', roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.16, depthWrite: false });
    const edge = new THREE.LineBasicMaterial({ color: '#41506b', transparent: true, opacity: 0.7 });
    for (const z of zones) {
      const top = (p: Pt) => new THREE.Vector3(p.x + z.n.x * z.run, z.knee + z.run * z.rise, p.y + z.n.y * z.run);
      const lo = (p: Pt) => new THREE.Vector3(p.x, z.knee, p.y);
      const v = [lo(z.a), lo(z.b), top(z.b), top(z.a)];
      const geo = new THREE.BufferGeometry().setFromPoints([v[0], v[1], v[2], v[0], v[2], v[3]]);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, m);
      mesh.receiveShadow = solid;
      if (solid) this.blocksSun(mesh);
      g.add(mesh);
      if (!solid) g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([v[0], v[1], v[3], v[2]]), edge));
    }
  }

  private floorMaterial(r: Room): THREE.MeshStandardMaterial {
    const kind = floorOf(r);
    const rough = kind.includes('tile') || kind.startsWith('mosaic') || kind === 'terrazzo' ? 0.55 : kind === 'carpet' || kind === 'mat' ? 1 : kind === 'concrete' ? 0.9 : 0.75;
    return texMat('floor-' + kind, floorTexture(kind), rough, kind);
  }

  private facadeMaterial(): THREE.Material {
    switch (store.project.facade) {
      case 'redbrick': return texMat('brick-red', brickTexture('red'), 0.95, 'brick-red');
      case 'yellowbrick': return texMat('brick-yellow', brickTexture('yellow'), 0.95, 'brick-yellow');
      case 'blackwood': return texMat('boards', boardTexture(), 0.85, 'boards');
      case 'redwood': return texMat('red-boards', null, 0.93, 'red-boards');
      case 'logs': return texMat('logs', logTexture(), 0.65, 'logs');
      case 'grey': return texMat('render-grey', null, 0.95, 'plaster', '#9fa3a6');
      default: return texMat('render-white', null, 0.95, 'plaster', '#f4f2ee');
    }
  }

  /** The low roof on floor `i`, if there is one. */
  private buildLow(p: Project, i: number, elev: number[], outside: boolean) {
    const r = placeOf(p) === 'block' ? null : lowRoofOf(p, i);
    if (!r) return null;
    const g = buildLowRoof(r, p.floors[i].height, 0.02);
    g.matrix.elements[13] += elev[i];
    if (!outside) g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.castShadow) this.blocksSun(m); });
    this.stage.add(g);
    return r;
  }

  private buildRoofs(p: Project, elev: number[]) {
    const pitch = (p.roofPitch * Math.PI) / 180;
    const facade = this.facadeMaterial();
    p.floors.forEach((f, i) => {
      const foot = footprintPolygon(f);
      if (!foot || foot.length < 3) return;
      const top = elev[i] + f.height;
      const isTop = i === p.floors.length - 1;
      if (isTop && atticOf(p, i)) return; // built with its floor
      const bb = bboxOf(foot);
      const rectangular = polyArea(foot) / ((bb.maxX - bb.minX) * (bb.maxY - bb.minY)) > 0.88;
      if (isTop && p.roof !== 'flat' && rectangular) this.stage.add(pitchedRoof(bb, top, 0, pitch, p.roof, roofOf(p).color, facade, f.height));
      else if (isTop) this.stage.add(parapet(foot, top, facade, f.height));
      else {
        // where the storey above is smaller
        const low = this.buildLow(p, i, elev, true);
        if (low) {
          for (const q of low.flat) { const m = new THREE.Mesh(new THREE.BoxGeometry(q.x1 - q.x0, SLAB, q.y1 - q.y0), mat('#4a4c4f', 0.9)); m.position.set((q.x0 + q.x1) / 2, top + SLAB / 2, (q.y0 + q.y1) / 2); m.castShadow = m.receiveShadow = true; this.stage.add(m); }
          return;
        }
        const geo = new THREE.ExtrudeGeometry(shapeFromPoly(foot, false), { depth: SLAB - 0.002, bevelEnabled: false });
        geo.rotateX(Math.PI / 2);
        const m = new THREE.Mesh(cutWells(geo, wellsIn(p, i + 1)), mat('#4a4c4f', 0.9));
        m.position.y = top + SLAB - 0.002;
        m.castShadow = true; m.receiveShadow = true;
        this.stage.add(m);
      }
    });
  }

  // ------------------------------------------------------------ lighting

  applyHour(h: number) {
    this.invalidate(true);
    const mode = store.ui.view;
    let el = Math.max(-0.2, Math.sin((Math.PI * (h - 5)) / 16)) * (58 * Math.PI) / 180;
    const az = (Math.PI * (h - 5)) / 16;
    let dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();
    const p = store.whole;
    if (p.north != null) {
      // the real sun for this place and day, turned to the plan's north (sun.ts)
      const day = store.ui.sunDay;
      const s = sunAt(day, solarHourOf(h, isSummerTime(day)), p.lat ?? DEFAULT_LAT);
      const v = planDir(s.az, p.north);
      el = Math.max(-0.2, (s.el * Math.PI) / 180);
      dir = new THREE.Vector3(v.x * Math.cos(el), Math.sin(el), v.y * Math.cos(el)).normalize();
    }
    if (this.turned) dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.turned);
    const cx = (this.bounds.minX + this.bounds.maxX) / 2, cz = (this.bounds.minY + this.bounds.maxY) / 2;
    // outside, what stands near the home throws shadows too
    const R = Math.max(8, Math.hypot(this.bounds.maxX - this.bounds.minX, this.bounds.maxY - this.bounds.minY), mode === 'exterior' || mode === 'walk' ? this.scenery.shadow : 0), away = Math.max(40, R * 2);
    this.sun.target.position.set(cx, 0, cz);
    this.sun.position.set(cx + dir.x * away, Math.max(0.5, dir.y * away), cz + dir.z * away);
    const cam = this.sun.shadow.camera;
    cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = 1; cam.far = away * 3;
    cam.updateProjectionMatrix();
    const day = Math.max(0, Math.sin(el));
    const warm = 1 - Math.min(1, day * 2.2);
    this.sun.color.setRGB(1, 0.95 - warm * 0.35, 0.88 - warm * 0.55);
    this.sun.intensity = el > 0 ? (this.sky ? 0.5 + day * 2.6 : 0.4 + day * 1.7) : 0;
    const night = Math.min(1, Math.max(0, (h - 18.5) / 2.5, (6.5 - h) / 1.5));
    this.hemi.intensity = (0.15 + day * 0.45 + (1 - night) * 0.05) * (this.sky ? (mode === 'exterior' ? 1.5 : mode === '3d' ? 2.1 : 3.4) : 1);
    // rooms are mostly lit by light thrown back from floors and walls, so indoors it comes from below as well, slightly warm
    this.hemi.groundColor.set(mode === 'exterior' ? '#d8d2c8' : mode === '3d' ? '#e6dccf' : '#f7efe6').multiplyScalar(1 - night * 0.5);
    this.hemi.color.setRGB(1 - night * 0.5, 1 - night * 0.4, 1 - night * 0.1);
    for (const l of this.roomLights) {
      l.intensity = mode === 'exterior' ? night * 6 : 0;
      // a light at zero still costs every pixel its share of the shading: leave it out of the scene
      l.visible = l.intensity > 0;
    }
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).userData?.lamp) ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + night * 1.5;
    });
    this.ceiling.emissiveIntensity = 0.32 * Math.min(1, day * 1.6) * (1 - night);
    this.scenery.night(night);
    const outdoors = mode === 'exterior' || mode === 'walk', outside = mode !== '3d';
    const glow = outside ? (0.75 + day * 0.85) * (1 - night * 0.8) : 1;
    let bg = new THREE.Color('#efece6').lerp(new THREE.Color('#d9d7e0'), night * 0.6);
    // far away the land fades into the sky just above the horizon
    if (outside) bg = night < 0.6 && this.sky ? this.sky.horizon.clone().multiplyScalar(glow).lerp(new THREE.Color('#f0c7a2'), warm * (1 - night) * 0.12) : new THREE.Color('#1b2333').lerp(new THREE.Color('#f0c7a2'), warm * (1 - night) * 0.6);
    this.scene.background = this.sky && outside && night < 0.6 ? this.sky.bg : bg;
    this.scene.backgroundIntensity = glow;
    this.scene.fog = outside ? new THREE.Fog(bg, ...this.scenery.haze) : new THREE.Fog(bg, 30, 70);
    if (this.sky) {
      this.scene.environment = this.sky.env;
      // the sky lights everything softly; indoors less, as walls and ceilings would block most of it
      this.scene.environmentIntensity = (mode === 'interior' ? 0.5 : outdoors ? 0.8 : 0.6) * (0.25 + day * 0.75) * (1 - night * 0.85);
      // turn the sky so its bright side matches the sun
      this.scene.environmentRotation.y = this.scene.backgroundRotation.y = -az - this.turned;
    } else this.scene.environmentIntensity = 0.22 + day * 0.18;
    this.photo.gain = mode === 'interior' || mode === 'walk' ? 1.14 : 1.05;
    lampsAt(night);
    this.home.group.visible = mode !== 'exterior';
    this.photo.shade = mode === 'exterior' ? null : this.ao;
    this.photo.light(this.hemi, mode !== 'exterior');
    if (mode !== 'exterior') this.lightRooms(dir, el, day, night, glow);
    photoLook.value = mode === 'interior' || mode === 'walk' ? 1 : 0;
    this.renderer.toneMappingExposure = mode === 'exterior' ? 0.95 - night * 0.3 : mode === '3d' ? 1 : 1.12;
  }

  /** The rooms get the light that comes in and is thrown around in them; the sky's even light is left for what is outside. */
  private lightRooms(dir: THREE.Vector3, el: number, day: number, night: number, glow: number) {
    const mode = this.mode, open = mode === '3d', p = store.project, b = this.bounds;
    this.photo.gain = 1;
    this.ceiling.emissiveIntensity = 0;
    this.hemi.intensity = open ? 1.2 : 0.25 + day * 2.4;
    if (!open) {
      this.hemi.groundColor.set('#b9b49c').multiplyScalar(1 - night * 0.5);
      this.scene.environment = this.mirror?.env ?? this.scene.environment;
      this.scene.environmentIntensity = this.mirror?.env ? 1 : 0.5;
      if (this.mirror?.env) this.scene.environmentRotation.set(0, 0, 0);
    }
    const shown = p.floors.map((f, i) => ({ f, i })).filter(({ i }) => (open && store.ui.bothFloors) || i === Math.min(store.ui.floorIndex, p.floors.length - 1));
    const elev = elevations(p), first = shown[0], last = shown[shown.length - 1], out = open ? 0.35 : 0;
    const half = Math.max(0, ...shown.flatMap(({ f }) => f.walls.map((w) => w.thickness / 2)));
    const box = new THREE.Box3(
      new THREE.Vector3(b.minX - half - out, elev[first.i] - 0.02, b.minY - half - out),
      new THREE.Vector3(b.maxX + half + out, elev[last.i] + last.f.height + (open ? 0.35 : 0.02), b.maxY + half + out));
    if (!open) this.sun.intensity *= 1.5; // rooms are pictured brighter than the outside, and the sun in them with it
    const k = open ? 0.85 + day * 0.35 - night * 0.6 : glow * (1 - night) + 0.05;
    const up = el > 0 ? this.sun.intensity : 0;
    const key = JSON.stringify([shown.map(({ f }) => ({ ...f, underlay: 0, name: 0 })), mode === '3d', store.ui.showFurniture, p.facade, p.roof, p.roofInside, p.floors.map((_, i) => chimneysIn(p, i).map((c) => c.at)), store.ui.hour, p.north, this.turned, store.ui.sunDay]);
    const go = () => {
      this.homeTimer = 0;
      if (!this.active && !this.held) return;
      if (pbrBusy() || modelsBusy()) { this.homeTimer = window.setTimeout(go, 120); return; }
      this.home.update(this.root, box, {
        sun: { dir: dir.toArray(), rgb: this.sun.color.clone().multiplyScalar(up).toArray() as [number, number, number] },
        sky: open ? { up: [k, k, k], horizon: [k * 0.9, k * 0.9, k * 0.9], ground: [k * 0.5, k * 0.48, k * 0.45] } : { up: [k * 0.7, k * 0.82, k], horizon: [k * 1.25, k * 1.22, k * 1.15], ground: [k * 0.34, k * 0.36, k * 0.24] },
        rooms: open ? null : shown.flatMap(({ f }) => f.rooms.map((r) => r.poly.map((q): [number, number] => [q.x, q.y]))),
        slopes: open ? undefined : shown.flatMap(({ i }) => { const a = atticOf(p, i); return a ? planesOf(a, elev[i]) : []; }),
        adapt: open ? 0.6 : 0.62, target: open ? 2 : 3.7 - night * 1.4, lampPower: 0.3 + night * 0.7,
      }, key, this.passing);
      if (this.home.ready) this.reflect();
    };
    clearTimeout(this.homeTimer);
    this.homeTimer = window.setTimeout(go, this.home.box.equals(box) ? 220 : 0);
  }

  /** Takes a picture all around from the middle of the room, for its shiny things to reflect. */
  private reflect() {
    if (this.mode === '3d' || this.mode === 'exterior') { this.home.setRoom(NOWHERE); return; }
    const f = store.floor, at = this.camera.position, here = f.rooms.find((r) => pointInPoly({ x: at.x, y: at.z }, r.poly)) ?? largestRoom(f);
    if (!here) return;
    const e = elevations(store.project)[Math.min(store.ui.floorIndex, store.project.floors.length - 1)], bb = bboxOf(here.poly);
    const m = this.mirror ??= (() => {
      const t = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false });
      return { cube: new THREE.CubeCamera(0.1, 200, t), made: null, env: null };
    })();
    const box = new THREE.Box3(new THREE.Vector3(bb.minX, e, bb.minY), new THREE.Vector3(bb.maxX, e + f.height, bb.maxY));
    box.getCenter(m.cube.position);
    this.home.setRoom(NOWHERE);
    const items = [...this.items.values()].flatMap((g) => g.children.filter((c) => c.userData.helper && c.visible));
    items.push(this.openings.outline);
    items.forEach((c) => { c.visible = false; });
    m.cube.update(this.renderer, this.scene);
    items.forEach((c) => { c.visible = true; });
    m.made?.dispose();
    m.made = this.pmrem.fromCubemap(m.cube.renderTarget.texture);
    m.env = m.made.texture;
    this.scene.environment = m.env; this.scene.environmentIntensity = 1; this.scene.environmentRotation.set(0, 0, 0);
    this.home.setRoom(box);
  }

  // ------------------------------------------------------------ cameras

  frame() {
    this.going = null;
    this.invalidate();
    const b = this.bounds;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minY + b.maxY) / 2;
    // step back on tall, narrow screens (a phone) so the whole house fits across
    const across = Math.hypot(b.maxX - b.minX, b.maxY - b.minY), long = across ? (b.maxX - b.minX) / across : 0;
    const R = Math.max(6, across) * Math.max(1, Math.max(0.95, 1.28 * long) / Math.max(0.3, this.camera.aspect));
    const mode = store.ui.view;
    const elev = elevations(store.project)[Math.min(store.ui.floorIndex, store.project.floors.length - 1)];
    this.controls.enabled = mode !== 'walk';
    this.controls.enableZoom = mode !== 'interior';
    this.controls.enablePan = mode !== 'interior';
    this.controls.rotateSpeed = mode === 'interior' ? -0.35 : 0.8;
    this.controls.minDistance = mode === 'interior' ? 0.01 : 1;
    this.controls.maxDistance = mode === 'interior' ? 0.02 : 150;
    this.controls.maxPolarAngle = mode === 'interior' ? Math.PI : Math.PI * 0.495;
    this.camera.fov = mode === 'interior' || mode === 'walk' ? 70 : 40;
    this.camera.updateProjectionMatrix();
    if (mode === '3d') {
      const ty = store.ui.bothFloors ? this.maxElev / 2 : elev + 0.8;
      this.controls.target.set(cx, ty, cz);
      this.camera.position.set(cx + R * 0.22, ty + R * 0.95, cz + R * 1.0);
    } else if (mode === 'exterior') {
      this.controls.target.set(cx, this.maxElev * 0.45, cz);
      this.camera.position.copy(this.eyeOn(R) ?? this.scenery.eye(R)).add(this.controls.target);
    } else if (mode === 'interior') {
      const f = store.floor;
      const r = f.rooms.find((x) => x.id === store.ui.interiorRoomId) ?? largestRoom(f);
      const c = r ? polyMiddle(r.poly) : { x: cx, y: cz };
      // stand back toward one wall and look along the room's longest open view, not into a corner
      let dir = { x: 1, y: -0.66 }, at = c;
      if (r) {
        let best = -1;
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2, d = { x: Math.cos(a), y: Math.sin(a) };
          const ahead = rayToEdge(r.poly, c, d), back = rayToEdge(r.poly, c, { x: -d.x, y: -d.y });
          const span = ahead + Math.min(back * 0.6, 1.6);
          if (span > best) { best = span; dir = d; at = { x: c.x - d.x * Math.min(back * 0.6, 1.6), y: c.y - d.y * Math.min(back * 0.6, 1.6) }; }
        }
      }
      const n = Math.hypot(dir.x, dir.y);
      this.controls.target.set(at.x, elev + 1.45, at.y);
      this.camera.position.set(at.x - (dir.x / n) * 0.015, elev + 1.45, at.y - (dir.y / n) * 0.015);
    } else if (mode === 'walk') {
      const f = store.floor;
      const r = f.rooms.find((x) => x.type === 'entry') ?? f.rooms.find((x) => x.type === 'hall') ?? largestRoom(f);
      const c = r ? polyMiddle(r.poly) : { x: cx, y: cz };
      this.walkElev = elev;
      this.climbing = null; this.walkY = null; this.passing = false;
      // not in the opening of stairs
      const well = wellsIn(store.project, store.project.floors.indexOf(f)).find((w) => pointInPoly(c, w.poly));
      const at = well ? well.poly.map((q) => ({ x: q.x + (q.x - well.stairs.x) * 0.5, y: q.y + (q.y - well.stairs.y) * 0.5 })).find((q) => f.rooms.some((k) => pointInPoly(q, k.poly))) ?? c : c;
      this.walkPos.set(at.x, elev + EYE, at.y);
      this.yaw = 0; this.pitch = 0;
      this.applyWalkCamera();
    }
    this.controls.update();
  }

  /** Where one stands and looks right now, for the others in a shared case (live.ts): the point the view turns around or the
   *  eye, the point looked from or to, and how wide the view is for its height. Null while the view is not there yet. */
  stand(): number[] | null {
    if (!this.active || this.mode !== store.ui.view || !this.framedKey) return null;
    const c = this.camera.position, t = this.controls.target, inside = this.mode === 'interior' || this.mode === 'walk';
    const a = this.mode === 'interior' ? t : inside ? this.walkPos : t;
    const b = inside ? this.camera.getWorldDirection(new THREE.Vector3()) : c;
    return [a.x, a.y, a.z, b.x, b.y, b.z, this.camera.aspect].map((n) => +n.toFixed(3));
  }

  /** Stand where someone else does (their `stand`), in the view and on the floor that are open. */
  standAt(q: number[]) {
    const a = new THREE.Vector3(q[0], q[1], q[2]), b = new THREE.Vector3(q[3], q[4], q[5]), mode = this.mode;
    this.going = null;
    if (mode === 'interior' || mode === 'walk') {
      if (b.lengthSq() < 0.01) return;
      b.normalize();
      if (mode === 'interior') { this.controls.target.copy(a); this.camera.position.copy(a).addScaledVector(b, -0.015); } else {
        this.walkPos.copy(a);
        this.yaw = Math.atan2(-b.x, -b.z);
        this.pitch = Math.max(-1.2, Math.min(1.2, Math.asin(b.y)));
        this.applyWalkCamera();
      }
    } else {
      // a narrower screen steps back, so that what they see fits here too
      const far = Math.max(1, Math.min(1.8, q[6]) / Math.max(0.3, this.camera.aspect));
      this.controls.target.copy(a);
      this.camera.position.copy(b).sub(a).multiplyScalar(far).add(a);
    }
    if (mode !== 'walk') this.controls.update();
    this.invalidate();
  }

  /** The home is scaled: the camera goes along, so that one sees the same as before. */
  private scaleAround(about: THREE.Vector3, k: number) {
    const far = (v: THREE.Vector3) => v.set(about.x + (v.x - about.x) * k, v.y, about.z + (v.z - about.z) * k);
    this.going = null;
    if (this.mode === 'walk') { far(this.walkPos); this.applyWalkCamera(); return; }
    const c = this.camera.position, t = this.controls.target, off = c.clone().sub(t);
    far(t);
    c.copy(t).add(this.mode === 'interior' ? off : off.multiplyScalar(k));
    this.controls.update();
  }

  /** Another building is seen from the side its door is on, a little from the left. */
  private eyeOn(R: number): THREE.Vector3 | null {
    const b = hasPlot(store.whole) ? store.building : null;
    if (!b) return null;
    const side = entrances(b.floors[0], outlineOf(b.floors[0]).foot)[0]?.side ?? 0, a = (side * Math.PI) / 2 - 0.55;
    return new THREE.Vector3(Math.sin(a) * R * 1.5, R * 0.5, Math.cos(a) * R * 1.5).transformDirection(this.placeOnLand(b)).multiplyScalar(R * 1.75);
  }

  /** Camera presets for the dollhouse and exterior views: the usual angle, or straight down. */
  cameraPreset(preset: 'angle' | 'top') {
    if (store.ui.view !== '3d' && store.ui.view !== 'exterior') return;
    if (preset === 'angle') { this.frame(); return; }
    const b = this.bounds;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minY + b.maxY) / 2;
    const R = Math.max(6, Math.hypot(b.maxX - b.minX, b.maxY - b.minY));
    const t = this.controls.target;
    t.set(cx, t.y, cz);
    this.camera.position.set(cx, t.y + R * 1.45, cz + 0.02);
    this.controls.update();
    this.invalidate();
  }

  // ------------------------------------------------------------ walk mode

  // ------------------------------------------------------------ editing furniture

  /** The furniture item under a screen point (current floor only). */
  private pick(cx: number, cy: number): { id: string; g: THREE.Group; point: THREE.Vector3; chair?: THREE.Object3D } | null {
    if (!this.items.size) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    const hits = this.ray.intersectObjects([...this.items.values()], true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object, chair: THREE.Object3D | undefined;
      while (o && o.userData.fid === undefined) { if (o.userData.chair) chair = o; o = o.parent; }
      if (o) return { id: o.userData.fid, g: o as THREE.Group, point: h.point, chair };
    }
    return null;
  }

  /** What a click at a screen point is about. The things on a piece of furniture come second: the first click takes the
   *  piece, and once that (or something on it) is selected the next one takes the thing under the pointer. `shown` is
   *  the number of one the piece is only drawn with. */
  private target(cx: number, cy: number): { id: string; g: THREE.Group; point: THREE.Vector3; chair?: THREE.Object3D; shown: number; whole?: boolean } | null {
    const hit = this.pick(cx, cy), f = store.floor, sel = store.ui.selection?.type === 'furniture' ? store.ui.selection.id : null;
    const fu = hit && f.furniture.find((x) => x.id === hit.id);
    if (!hit || !fu) return null;
    const near = sel ? f.furniture.find((x) => x.id === sel) : undefined, at = near && standsOn(near.kind) ? hostOf(f, near)?.id : sel;
    if (standsOn(fu.kind)) {
      const on = hostOf(f, fu), g = on && this.items.get(on.id);
      return !on || !g || sel === fu.id || at === on.id ? { ...hit, shown: -1 } : { ...hit, id: on.id, g, chair: undefined, shown: -1, whole: true };
    }
    const elev = this.elev();
    return { ...hit, shown: at === fu.id && !store.readOnly ? shownAt(fu, f.height, { x: hit.point.x, y: hit.point.z, up: hit.point.y - elev - this.low(fu) }) : -1 };
  }
  private elev() { return elevations(store.project)[Math.min(store.ui.floorIndex, store.project.floors.length - 1)]; }

  /** The frame around the thing a click would take. */
  private over: { key: string; o: THREE.Object3D } | null = null;
  private showOver(t: { id: string; shown: number } | null) {
    const f = store.floor, sel = store.ui.selection, fu = t && f.furniture.find((x) => x.id === t.id);
    const it = !fu || (sel?.type === 'furniture' && sel.id === fu.id && t.shown < 0) ? null : t.shown >= 0 ? shownOn(fu, f.height)?.[t.shown] : standsOn(fu.kind) ? fu : null;
    const key = it ? `${t!.id}|${t!.shown}` : '';
    if (key === (this.over?.key ?? '')) return;
    if (this.over) { this.over.o.removeFromParent(); disposeTree(this.over.o); this.over = null; }
    if (it) {
      const h = tall(it) + 0.012, o = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(it.w + 0.016, h, it.d + 0.016)), new THREE.LineBasicMaterial({ color: '#2f6fed', depthTest: false, transparent: true, opacity: 0.55 }));
      o.position.set(it.x, this.elev() + this.low(fu!) + baseOf(it) + h / 2, it.y); o.rotation.y = (-it.rot * Math.PI) / 180;
      o.renderOrder = 10; o.raycast = () => {};
      this.root.add(o);
      this.over = { key, o };
    }
    this.invalidate();
  }

  /** A resize handle of the selected item under a screen point. */
  private pickHandle(cx: number, cy: number): { hx: number; hy: number; turn?: boolean } | null {
    const sel = store.ui.selection;
    const g = sel?.type === 'furniture' ? this.items.get(sel.id) : undefined;
    if (!g) return null;
    const handles: THREE.Object3D[] = [];
    g.traverse((o) => { if (o.userData.handle) handles.push(o); });
    if (!handles.length) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    const hit = this.ray.intersectObjects(handles, true)[0];
    let o: THREE.Object3D | null = hit?.object ?? null;
    while (o && !o.userData.handle) o = o.parent;
    return o ? (o.userData.handle as { hx: number; hy: number; turn?: boolean }) : null;
  }

  private rayAt(e: { clientX: number; clientY: number }): THREE.Raycaster {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    return this.ray;
  }

  /** The door or window under the pointer, unless furniture is in front of it. */
  private openingAt(e: PointerEvent, piece: { point: THREE.Vector3 } | null): string | null {
    return this.openings.pick(this.rayAt(e), piece ? piece.point.distanceTo(this.camera.position) : Infinity);
  }

  // ------------------------------------------------------------ going somewhere in the Interior view

  /** On the way to a spot: from where, how far, and how much of it is done. */
  private going: { by: Pt; t0: number; ms: number; done: number } | null = null;
  /** Called when a double tap took the camera somewhere, with where it was on screen. */
  onGo: ((at: { clientX: number; clientY: number }) => void) | null = null;

  /** Watches for two quick taps on the floor. Returns what is to be done when a pointer lifts. */
  private bindGoTo(): (e: PointerEvent) => void {
    const canvas = this.renderer.domElement;
    let down: { x: number; y: number; id: number } | null = null, last: { x: number; y: number; at: number; sel: typeof store.ui.selection } | null = null, before = store.ui.selection;
    canvas.addEventListener('pointerdown', (e) => {
      // more fingers: no tap
      if (!e.isPrimary) { down = last = null; return; }
      if (this.toCamera || e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY, id: e.pointerId };
      before = store.ui.selection;
    }, { capture: true });
    return (e) => {
      const d = down, near = e.pointerType === 'touch' ? 30 : 8;
      if (!d || e.pointerId !== d.id) return;
      down = null;
      if (this.mode !== 'interior' || picking() || Math.hypot(e.clientX - d.x, e.clientY - d.y) > (e.pointerType === 'touch' ? 10 : 4)) { last = null; return; }
      const first = last;
      last = { x: e.clientX, y: e.clientY, at: e.timeStamp, sel: before };
      if (!first || e.timeStamp - first.at > 400 || Math.hypot(e.clientX - first.x, e.clientY - first.y) > near) return;
      last = null;
      if (!this.goTo(e)) return;
      // the first tap may have selected the rug or door it was on
      if (store.ui.selection !== first.sel) store.setUI({ selection: first.sel }, 'select');
      this.onGo?.(e);
    };
  }

  /** Move to the floor under a screen point (or up to the wall there), looking the same way. Furniture is for selecting. */
  private goTo(e: PointerEvent): boolean {
    const f = store.floor, elev = this.elev(), piece = this.target(e.clientX, e.clientY), fu = piece && f.furniture.find((x) => x.id === piece.id);
    if (fu && !fu.kind.startsWith('rug') && !isFloorArea(fu.kind)) return false;
    const op = f.openings.find((x) => x.id === this.openingAt(e, piece));
    if (op?.kind === 'window') return false;
    const eye = this.camera.position, wall = this.rayAt(e).intersectObjects(this.faces, false)[0];
    const floor = this.floorPoint(e.clientX, e.clientY, new THREE.Plane(new THREE.Vector3(0, 1, 0), -elev));
    const to = floor && (!wall || floor.distanceTo(eye) < wall.distance + 0.05) ? floor : wall?.point;
    if (!to) return false;
    this.buildColliders(f);
    const roomAt = (p: Pt) => f.rooms.find((r) => r.poly.length > 2 && pointInPoly(p, r.poly));
    const from = { x: eye.x, y: eye.z }, spot = standNear(from, { x: to.x, y: to.z }, this.colliders, (p) => !!roomAt(p));
    if (!spot) return false;
    const by = { x: spot.x - from.x, y: spot.y - from.y }, far = Math.hypot(by.x, by.y);
    if (far < 0.05) return false;
    this.going = { by, t0: performance.now(), ms: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1000, 350 + far * 110), done: 0 };
    // the button of the room one comes to lights up; the view is not framed anew for it
    const room = roomAt(spot)!;
    if (room.type !== 'deck' && room.id !== store.ui.interiorRoomId) {
      store.ui.interiorRoomId = room.id;
      this.framedKey = this.viewKey(store.ui.floorIndex);
      store.setUI({}, 'select');
    }
    return true;
  }
  private go(now: number) {
    const g = this.going!, k = Math.min(1, Math.max(0, (now - g.t0) / g.ms)), q = k * k * (3 - 2 * k), step = new THREE.Vector3(g.by.x, 0, g.by.y).multiplyScalar(q - g.done);
    // where one looks may be turned on the way
    this.camera.position.add(step); this.controls.target.add(step);
    g.done = q;
    this.lastMotion = now;
    if (k === 1) { this.going = null; this.invalidate(); }
  }

  private floorPoint(cx: number, cy: number, plane: THREE.Plane): THREE.Vector3 | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    return this.ray.ray.intersectPlane(plane, new THREE.Vector3());
  }

  /** A drag turns the view, also when it starts on furniture. Only the item that is already selected (clicked before)
   *  follows the pointer, so looking around never moves anything by accident. */
  private bindEdit() {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      if (this.toCamera || this.mode === 'walk' || this.mode === 'exterior') return;
      if (!e.isPrimary) {
        // a second finger: this is a pinch, not a click, and the camera gets both fingers
        this.down = null;
        this.dropToCamera();
        return;
      }
      if (e.button !== 0 || store.readOnly) return;
      if (picking()) { this.down = { x: e.clientX, y: e.clientY, id: null, slack: e.pointerType === 'touch' ? 10 : 4 }; this.aimPaint(null); this.aimPiece(null); return; }
      const handle = this.pickHandle(e.clientX, e.clientY);
      const sel = store.ui.selection;
      const piece = handle ? null : this.target(e.clientX, e.clientY);
      const part = sel?.type === 'opening' ? this.openings.handle(this.rayAt(e)) : null;
      const opening = handle ? null : part ? sel!.id : this.openingAt(e, piece);
      const hit = handle && sel ? { id: sel.id, g: this.items.get(sel.id)!, chair: undefined, point: null, shown: -1 } : opening ? null : piece;
      // a finger is less steady than a mouse
      this.down = { x: e.clientX, y: e.clientY, id: hit?.id ?? null, shown: hit?.shown ?? -1, slack: e.pointerType === 'touch' ? 10 : 4, opening };
      this.showOver(null);
      if (opening && sel?.type === 'opening' && sel.id === opening && this.openings.start(this.rayAt(e), opening, part ?? 'move')) {
        this.held3d = e;
        canvas.style.cursor = part === 'top' || part === 'bottom' ? 'ns-resize' : part ? 'ew-resize' : 'grabbing';
        this.controls.enabled = false;
        canvas.setPointerCapture(e.pointerId);
        e.stopImmediatePropagation();
        return;
      }
      // the selected piece is taken hold of by the things on it too
      const by = hit && sel?.type === 'furniture' && sel.id !== hit.id ? store.floor.furniture.find((x) => x.id === hit.id) : undefined;
      if (hit && by && standsOn(by.kind) && hostOf(store.floor, by)?.id === (sel as { id: string }).id) { hit.id = (sel as { id: string }).id; hit.g = this.items.get(hit.id) ?? hit.g; hit.chair = undefined; }
      if (!hit || sel?.type !== 'furniture' || sel.id !== hit.id) return;
      const fu = store.floor.furniture.find((x) => x.id === hit.id);
      if (!fu) return;
      // dragged over a level plane, keeping the grab offset: the floor for a handle, and for the piece the height it is taken by.
      // From inside a room that height is often at eye level or above, where the pointer never meets it. The plane then lies as much
      // lower as it takes to look down on it, and the spot below the pointer goes over it
      const low = this.low(fu), elev = this.elev() + low, eye = this.camera.position;
      const under = handle || !hit.point ? null : new THREE.Vector3().copy(holdPoint(eye, hit.point, elev));
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(under?.y ?? elev)), foot = under && this.onScreen(under);
      const p = foot ? under : this.floorPoint(e.clientX, e.clientY, plane);
      if (!p) return;
      const hangs = !handle && this.mode === 'interior' && !isTvMount(fu.kind) && (DEF[fu.kind]?.wall || (isBike(fu.kind) && isWallMount(fu.mount)));
      const middle = hangs ? this.onScreen(new THREE.Vector3(fu.x, new THREE.Box3().setFromObject(this.items.get(fu.id) ?? hit.g).getCenter(new THREE.Vector3()).y, fu.y)) : null;
      const stop = new WallStop(store.floor);
      const g = hit.g, pos = g.position.clone(), turn = g.rotation.y, size = g.scale.clone();
      const riders = new Riders(store.floor, fu), along = (handle && !handle.turn ? [] : riders.ids).flatMap((id) => this.items.get(id) ?? []).map((o) => ({ o, pos: o.position.clone(), turn: o.rotation.y }));
      this.drag = {
        riders, low, low0: low, at: e, undo: () => { for (const a of along) { a.o.position.copy(a.pos); a.o.rotation.y = a.turn; } g.position.copy(pos); g.rotation.y = turn; g.scale.copy(size); delete g.userData.to; },
        id: hit.id, g: hit.g, start: { x: fu.x, y: fu.y }, off: new THREE.Vector3(fu.x - p.x, 0, fu.y - p.z), plane, moved: false, rot: fu.rot,
        foot: foot ? { x: foot.x - e.clientX, y: foot.y - e.clientY } : undefined, middle: middle ? { x: middle.x - e.clientX, y: middle.y - e.clientY } : undefined,
        handle: handle ? { ...handle, orig: { x: fu.x, y: fu.y, w: fu.w, d: fu.d, rot: fu.rot } } : undefined,
        stop, free: !wallsStop(fu) || stop.stuck(fu),
        grab: standsOn(fu.kind) && hit.point ? { x: hit.point.x - fu.x, y: hit.point.z - fu.y, up: hit.point.y - elev - baseOf(fu), tall: tall(fu) } : undefined,
      };
      // a chair of the already selected table or desk: slide the chairs in or out instead
      if (!handle && hit.chair && chairsAlong(fu)) {
        const c = hit.chair.userData.chair as { ax: number; az: number };
        const gap = chairGapOf(fu);
        this.drag.chairs = { axis: new THREE.Vector3(fu.mirrored ? -c.ax : c.ax, 0, c.az), grab: hit.g.worldToLocal(p.clone()), gap0: gap, gap };
      }
      canvas.style.cursor = handle && !handle.turn ? 'nwse-resize' : 'grabbing';
      this.controls.enabled = false;
      canvas.setPointerCapture(e.pointerId);
      e.stopImmediatePropagation();
    }, { capture: true });
    canvas.addEventListener('pointermove', (e) => {
      if (this.mode === 'walk' || this.mode === 'exterior') return;
      const d = this.drag;
      if (store.ui.tool === 'paint') {
        if (!e.buttons && e.pointerType !== 'touch') { this.aimPaint(e); canvas.style.cursor = this.aim ? 'pointer' : ''; }
        return;
      }
      if (store.ui.tool === 'furniture') {
        if (!e.buttons && e.pointerType !== 'touch') { this.aimPiece(e); canvas.style.cursor = this.ghost ? 'copy' : 'not-allowed'; }
        return;
      }
      if (lineTool()) { canvas.style.cursor = ''; return; }
      if (this.openings.dragging) {
        this.held3d = e;
        if (!this.openings.moved && this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < this.down.slack) return;
        this.lastMotion = performance.now();
        if (this.openings.to(this.rayAt(e), e.shiftKey ? 0.01 : 0.05, () => store.checkpoint())) this.redrawWalls();
        return;
      }
      if (!d) {
        if (!e.buttons) {
          const sel = store.ui.selection, part = sel?.type === 'opening' && !store.readOnly ? this.openings.handle(this.rayAt(e)) : null;
          if (part) { this.showOver(null); canvas.style.cursor = part === 'top' || part === 'bottom' ? 'ns-resize' : 'ew-resize'; return; }
          const handle = this.pickHandle(e.clientX, e.clientY), t = handle ? null : this.target(e.clientX, e.clientY);
          const opening = handle ? null : this.openingAt(e, t), over = handle ? null : opening ?? t?.id;
          this.showOver(opening ? null : t);
          canvas.style.cursor = over === null ? (handle!.turn ? 'grab' : 'nwse-resize') : !over ? '' : over === store.ui.selection?.id && !store.readOnly ? 'move' : 'pointer';
        }
        return;
      }
      d.at = e;
      if (!d.moved && this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < this.down.slack) return;
      d.moved = true;
      const p = this.floorPoint(e.clientX + (d.foot?.x ?? 0), e.clientY + (d.foot?.y ?? 0), d.plane);
      const fu = store.floor.furniture.find((x) => x.id === d.id);
      if (!fu) return;
      // what hangs on a wall goes along the walls one sees
      const wall = d.middle && this.wallUnder({ clientX: e.clientX + d.middle.x, clientY: e.clientY + d.middle.y }, isDressing(fu.kind));
      if (wall) {
        const x = wall.p.x + (wall.n.x * fu.d) / 2, y = wall.p.y + (wall.n.y * fu.d) / 2, to = isBike(fu.kind) ? wallSnap(store.floor, { x, y }, fu.w, fu.d) : null;
        this.slideTo(d, fu, to ?? { x, y }, e, !!to);
        return;
      }
      canvas.style.cursor = d.handle && !d.handle.turn ? 'nwse-resize' : 'grabbing';
      if (d.grab && !d.handle) {
        // a small thing goes where the pointer aims: along its shelf, to another one, to another piece or the floor
        const { origin: o, direction: v } = this.rayAt(e).ray, elev = this.elev();
        const s = aimAt(store.floor, fu, { x: o.x, y: o.z, up: o.y - elev, dx: v.x, dy: v.z, du: v.y, low: this.low }, d.grab, d.grab.tall);
        if (!s) return;
        d.lift ??= d.g.position.y;
        d.g.position.set(s.x, d.lift + s.z - baseOf(fu) + (s.on ? this.low(s.on) : 0) - d.low0, s.y);
        d.g.rotation.y = (-s.rot * Math.PI) / 180;
        d.g.userData.to = { x: s.x, y: s.y, rot: s.rot, z: s.z };
        return;
      }
      if (!p) return;
      if (d.handle?.turn) { this.turnTo(d, { x: p.x, y: p.z }, e); return; }
      if (d.handle) { this.resizeTo(d, fu, { x: p.x, y: p.z }, e); return; }
      if (d.chairs) {
        const c = d.chairs;
        const delta = d.g.worldToLocal(p.clone()).sub(c.grab).dot(c.axis);
        const step = e.shiftKey ? 0.01 : 0.05;
        c.gap = Math.max(CHAIR_GAP_RANGE.min, Math.min(CHAIR_GAP_RANGE.max, Math.round((c.gap0 + delta) / step) * step));
        slideChairs(d.g, c.gap - c.gap0);
        return;
      }
      this.slideTo(d, fu, { x: p.x + d.off.x, y: p.z + d.off.z }, e);
    });
    const up = (e: PointerEvent) => {
      if (this.mode === 'walk' || this.mode === 'exterior') return;
      const d = this.drag;
      const at = this.down;
      const click = at && e.type === 'pointerup' && Math.hypot(e.clientX - at.x, e.clientY - at.y) < at.slack;
      this.down = null;
      this.controls.enabled = true;
      canvas.style.cursor = '';
      if (store.ui.tool === 'paint') {
        if (click) { const p = this.paintAt(e.clientX, e.clientY); paintClick(p.face, p.room); }
        return;
      }
      if (store.ui.tool === 'furniture') {
        if (click) this.putPiece(e, { kind: store.ui.furnitureKind ?? '', bikeId: store.ui.furnitureBikeId ?? undefined });
        return;
      }
      if (lineTool()) return;
      if (this.openings.dragging) {
        // taken away by the system: back to where it was
        if (e.type === 'pointercancel') this.dropOpening();
        else if (this.openings.end()) store.changed('project');
        return;
      }
      if (d && !d.moved) this.drag = null; // held but not moved: a click, which may be about something that stands on it
      if (d?.moved) {
        this.drag = null;
        this.invalidate(true);
        const to = d.g.userData.to as { x: number; y: number; rot: number; z?: number; w?: number; d?: number } | undefined;
        if (d.chairs) {
          const gap = +d.chairs.gap.toFixed(2);
          store.mutate(() => { const fu = store.floor.furniture.find((x) => x.id === d.id); if (fu) fu.chairGap = gap; });
        } else if (to) {
          store.mutate(() => {
            const fu = store.floor.furniture.find((x) => x.id === d.id);
            if (fu) {
              const put = () => {
                fu.x = +to.x.toFixed(4); fu.y = +to.y.toFixed(4); fu.rot = to.rot;
                if (to.w !== undefined && to.d !== undefined) { fu.w = +to.w.toFixed(3); fu.d = +to.d.toFixed(3); }
              };
              if (d.handle && isTvMount(fu.kind)) resizeTv(store.floor, fu, put); else put();
              if (to.z !== undefined) fu.z = to.z;
              if (d.dress && !d.handle) Object.assign(fu, d.dress.to(to)); // the size of the window it came to
              d.riders.follow(); putDown(store.floor, fu, true);
            }
            store.ui.selection = { type: 'furniture', id: d.id };
          });
        }
      } else if (click && at.opening) store.setUI({ selection: { type: 'opening', id: at.opening } }, 'select');
      else if (click && at.id && (at.shown ?? -1) >= 0) {
        const on = store.floor.furniture.find((x) => x.id === at.id);
        if (on) selectShown(on, at.shown!);
      } else if (click && at.id) store.setUI({ selection: { type: 'furniture', id: at.id } }, 'select');
      else if (click && store.ui.selection) store.setUI({ selection: null }, 'select');
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', () => { this.aimPaint(null); this.aimPiece(null); this.showOver(null); });
    // drag & drop from the furniture list
    const taken = () => !!this.carry && !store.readOnly && (this.mode === '3d' || this.mode === 'interior');
    canvas.addEventListener('dragover', (e) => {
      if (!taken()) return;
      this.aimPiece(e, this.carry!);
      e.preventDefault();
      e.dataTransfer!.dropEffect = 'copy';
    });
    canvas.addEventListener('dragleave', () => this.aimPiece(null));
    canvas.addEventListener('drop', (e) => {
      if (!taken()) return;
      e.preventDefault();
      this.putPiece(e, this.carry!);
    });
  }

  /** Moves a held piece to a point of the plan, or as near as walls and neighbours let it. `put`: it goes right there. */
  private slideTo(d: NonNullable<ThreeView['drag']>, fu: Furniture, at: Pt & { rot?: number }, e: PointerEvent, put = false) {
    const step = e.shiftKey ? 0.01 : 0.05;
    let x = Math.round(at.x / step) * step, y = Math.round(at.y / step) * step, rot = at.rot ?? d.rot;
    let blocked = false;
    const row = linesUp(fu.kind) && !e.altKey && !e.shiftKey ? lineUp(store.floor, { ...fu, rot }, { x, y }, DEF[fu.kind]?.wall ? 0.9 : 0.35) : null;
    if (row) { x = row.x; y = row.y; rot = row.rot; d.free = false; }
    else if (DEF[fu.kind]?.wall) {
      const s = isTvMount(fu.kind) ? (e.altKey || e.shiftKey ? null : mountSnap(store.floor, { x, y }, fu.w, fu.d)) : isDressing(fu.kind) ? (d.dress ??= new DressMove(store.floor, fu)).to({ x, y }) : wallSnap(store.floor, { x, y }, fu.w, fu.d);
      if (s) { x = s.x; y = s.y; rot = s.rot; }
    } else if (!e.altKey && !put) {
      // a wall is a stopper: the item stops at it and slides along it (Alt lets it through)
      const now = d.g.userData.to as { x: number; y: number; rot: number } | undefined, last = now ?? d.start;
      if (now) rot = now.rot; // a wall may have turned it on the way
      const box = { x: last.x, y: last.y, w: fu.w, d: fu.d, rot };
      if (d.free) d.free = d.stop.stuck(box);
      if (!d.free) { const r = d.stop.move(box, last, { x, y }); x = r.x; y = r.y; blocked = r.blocked; }
      const back = isTerraceSteps(fu.kind) && !e.shiftKey ? stepsSnap(store.floor, { x, y }, fu.w, fu.d, 0.3) : DEF[fu.kind]?.against && !e.shiftKey ? backToWall(store.floor, d.stop, { x, y, w: fu.w, d: fu.d, rot }) : null;
      if (back) { x = back.x; y = back.y; rot = back.rot; blocked = false; d.free = false; }
    }
    // a washer or dryer goes on another one it is held over
    const low = machineFor(store.floor, fu, { x, y });
    if (low) { ({ x, y, rot } = low); blocked = false; }
    this.showStop(d, fu, blocked);
    d.lift ??= d.g.position.y;
    // over the edge of the terrace it goes down to the ground, with what stands on it
    const down = this.low({ ...fu, x, y }), by = down - d.low;
    d.low = down;
    const height = isMachine(fu.kind) ? d.lift + (low ? machineHeight(low) : 0) - baseOf(fu) + down - d.low0 : d.g.position.y + by;
    d.g.position.set(x, height, y);
    d.g.rotation.y = (-rot * Math.PI) / 180;
    d.g.userData.to = { x, y, rot };
    // what stands on it comes along
    this.takeAlong(d, { x, y, rot });
    if (isMachine(fu.kind)) for (const id of d.riders.ids) { const o = this.items.get(id); if (o) o.position.y = height; }
    else if (by) for (const id of d.riders.ids) { const o = this.items.get(id); if (o) o.position.y += by; }
  }

  /** Where a point in the scene is on screen, or null when it is not in front of the camera. */
  private onScreen(q: THREE.Vector3): Pt | null {
    if (q.clone().applyMatrix4(this.camera.matrixWorldInverse).z > -0.1) return null;
    const v = q.clone().project(this.camera), r = this.renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  /** The side of a wall under a screen point, or the room whose floor is there. Furniture does not get in the way. */
  private paintAt(cx: number, cy: number): { face: Face | null; room: Room | null } {
    const f = store.floor, r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    const hit = this.ray.intersectObjects(this.faces, false)[0];
    if (hit) {
      const { wall, side } = hit.object.userData.face as { wall: string; side: 1 | -1 }, w = f.walls.find((x) => x.id === wall);
      if (!w) return { face: null, room: null };
      const d = wallDir(w);
      return { face: faceAt(f, w, side, (hit.point.x - w.a.x) * d.x + (hit.point.z - w.a.y) * d.y), room: null };
    }
    const elev = elevations(store.project)[Math.min(store.ui.floorIndex, store.project.floors.length - 1)];
    const p = this.floorPoint(cx, cy, new THREE.Plane(new THREE.Vector3(0, 1, 0), -elev));
    return { face: null, room: (p && f.rooms.find((x) => x.poly.length > 2 && pointInPoly({ x: p.x, y: p.z }, x.poly))) || null };
  }

  /** Shows the paint on what a click there would paint; null takes it away. */
  aimPaint(at: { clientX: number; clientY: number } | null) {
    const p = at && this.paintAt(at.clientX, at.clientY);
    const to = p ? paintTargets(p.face, p.room) : [];
    const key = to.length ? `${toolOptions.paint}|${to.map((x) => `${x.w.id}${x.side}${x.s0}`).join()}` : '';
    if (key === (this.aim?.key ?? '')) return;
    if (this.aim) { this.aim.g.removeFromParent(); disposeTree(this.aim.g); this.aim = null; }
    if (key) {
      const f = store.floor, g = new THREE.Group();
      g.position.y = elevations(store.project)[Math.min(store.ui.floorIndex, store.project.floors.length - 1)];
      for (const x of to) {
        const m = new THREE.Mesh(faceGeometry(f, x.w, f.height, x.side, ...faceSpan(f, x), 0.003), toolOptions.paint ? paintMat(toolOptions.paint) : innerMat());
        m.receiveShadow = true;
        placeAtWall(m, x.w);
        g.add(m);
      }
      this.root.add(g);
      this.aim = { key, g };
    }
    this.invalidate();
  }

  /** The wall under a screen point; furniture does not get in the way. `doors`: doors count as part of it. */
  private wallUnder(at: { clientX: number; clientY: number }, doors: boolean): OnWall | null {
    const f = store.floor, ray = this.rayAt(at), { origin: o, direction: v } = ray.ray, dist = (h: THREE.Vector3) => h.distanceTo(o);
    const face = ray.intersectObjects(this.faces, false)[0], away = (w: Wall): Pt => { const n = wallNormal(w), s = n.x * v.x + n.y * v.z > 0 ? -1 : 1; return { x: n.x * s, y: n.y * s }; };
    const w = face && f.walls.find((x) => x.id === (face.object.userData.face as { wall: string }).wall);
    let wall: OnWall | null = face && w ? { t: dist(face.point), p: { x: face.point.x, y: face.point.z }, n: away(w) } : null;
    // windows are holes in the walls: nothing goes through one, so they count as wall; for a curtain a door does too
    const id = this.openings.pick(ray, Infinity), op = id && f.openings.find((x) => x.id === id), ow = op && f.walls.find((x) => x.id === op.wallId);
    if (op && ow && (op.kind === 'window' || doors)) {
      const n = away(ow), k = ow.thickness / 2, t = ((ow.a.x + n.x * k - o.x) * n.x + (ow.a.y + n.y * k - o.z) * n.y) / (v.x * n.x + v.z * n.y);
      if (t > 0 && (!wall || t < wall.t)) wall = { t, p: { x: o.x + v.x * t, y: o.z + v.z * t }, n };
    }
    return wall;
  }

  /** The new piece as it would stand where a screen point is. */
  private pieceUnder(at: { clientX: number; clientY: number }, what: { kind: string; bikeId?: string }): Furniture | null {
    const { origin: o, direction: v } = this.rayAt(at).ray, elev = this.elev(), wall = this.wallUnder(at, isDressing(what.kind));
    return pieceAt(store.floor, what.kind, what.bikeId, { x: o.x, y: o.z, up: o.y - elev, dx: v.x, dy: v.z, du: v.y, low: this.low }, wall, this.mode === '3d');
  }

  /** Shows the picked piece where a click would put it; null takes it away. */
  aimPiece(at: { clientX: number; clientY: number } | null, what: { kind: string; bikeId?: string } = { kind: store.ui.furnitureKind ?? '', bikeId: store.ui.furnitureBikeId ?? undefined }) {
    const fu = at && this.pieceUnder(at, what);
    if (!fu) {
      if (this.ghost) { this.scene.remove(this.ghost.g); disposeTree(this.ghost.g); this.ghost = null; this.invalidate(true); }
      return;
    }
    const f = store.floor, p = store.project, small = standsOn(fu.kind), shown = withHook(f, withPost(f, fu)), high = this.roomFor(p, p.floors.indexOf(f), fu, this.low);
    const { id: _i, x: _x, y: _y, rot: _r, z, ...look } = shown, key = JSON.stringify([look, small || z, +high.toFixed(1)]);
    if (key !== this.ghost?.key) {
      if (this.ghost) { this.scene.remove(this.ghost.g); disposeTree(this.ghost.g); }
      const g = buildFurniture(shown, high);
      g.add(selectionBox(g, fu, '#2f6fed', false));
      this.scene.add(g); // not in the house itself: its light is not worked out anew for it
      this.ghost = { key, g, z: baseOf(fu) };
    }
    const { g, z: made } = this.ghost!;
    g.position.set(fu.x, this.elev() + this.low(fu) + baseOf(fu) - made, fu.y);
    g.rotation.y = (-fu.rot * Math.PI) / 180;
    this.lastMotion = performance.now();
    this.invalidate(true);
  }

  private putPiece(at: { clientX: number; clientY: number }, what: { kind: string; bikeId?: string }) {
    const item = this.pieceUnder(at, what);
    this.aimPiece(null);
    this.carry = null;
    if (!item) { toast(DEF[what.kind]?.onTop ? 'Aim at a table, a shelf or the floor.' : DEF[what.kind]?.ceiling ? 'Aim at the ceiling or the floor of a room.' : 'Aim at the floor or a wall of a room.'); return; }
    store.mutate(() => { addPiece(store.floor, item); store.ui.selection = { type: 'furniture', id: item.id }; store.ui.tool = 'select'; store.ui.showFurniture = true; }, 'place');
  }

  /** How much lower than the floor the pieces of the shown floor stand. */
  private low: (fu: Furniture) => number = () => 0;
  /** For the pieces of a floor: how far below (or over) that floor they stand, which is not 0 for those outside on the ground. */
  private lowIn(p: Project, i: number, mode: ViewMode): (fu: Furniture) => number {
    if (i > 0 || placeOf(p) === 'block') return () => 0;
    const f = p.floors[i], id = store.building?.id ?? null, raised = raisedOf(p);
    let out: Pt[] | null | undefined;
    const foot = () => (out === undefined ? (out = footprintPolygon(f)) : out);
    return (fu) => {
      if (!standsOutside(f, fu, foot)) return 0;
      const at = hostOf(f, fu) ?? fu;
      return mode === '3d' ? -raised : this.scenery.groundAt(id, at);
    };
  }

  /** The height a piece is made for: that of the room over it, or what stairs climb. */
  private roomFor(p: Project, i: number, fu: Furniture, low: (fu: Furniture) => number): number {
    const f = p.floors[i];
    if (isColumn(fu.kind)) { const down = low(fu); if (down < 0) return f.height - down; } // from the ground to what it holds up
    return isTerraceSteps(fu.kind) ? raisedOf(p) : isStairs(fu.kind) ? climb(p, i) : atticOf(p, i) ? ceilingAt(f, fu) : f.height;
  }

  /** Puts a door or window that is being dragged back where it was. */
  private dropOpening() {
    if (!this.openings.cancel()) return;
    store.undoDiscard();
    this.redrawWalls();
  }

  /** Puts a held item back where it was and gives the finger that held it to the camera. */
  private dropToCamera() {
    const d = this.drag, held = d?.at ?? (this.openings.dragging ? this.held3d : null);
    if (!held) return;
    if (d) {
      this.drag = null;
      d.undo();
      if (d.chairs) slideChairs(d.g, 0);
      this.showStop(d, { w: 0, d: 0 }, false);
    } else this.dropOpening();
    this.controls.enabled = true;
    this.invalidate(true);
    const { pointerId, pointerType, clientX, clientY } = held;
    this.toCamera = true;
    this.renderer.domElement.dispatchEvent(new PointerEvent('pointerdown', { pointerId, pointerType, clientX, clientY, isPrimary: true, button: 0, buttons: 1 }));
    this.toCamera = false;
  }

  /** Turning by the knob: steps of 15°, or 1° with Shift. */
  private turnTo(d: NonNullable<ThreeView['drag']>, p: { x: number; y: number }, e: PointerEvent) {
    const o = d.handle!.orig, step = e.shiftKey ? 1 : 15;
    // d.off is from where it was taken hold of to the middle
    const from = Math.atan2(-d.off.z, -d.off.x), by = ((Math.atan2(p.y - o.y, p.x - o.x) - from) * 180) / Math.PI;
    const rot = (((Math.round((o.rot + by) / step) * step) % 360) + 360) % 360;
    d.g.rotation.y = (-rot * Math.PI) / 180;
    d.g.userData.to = { x: o.x, y: o.y, rot };
    this.takeAlong(d, { x: o.x, y: o.y, rot });
  }

  /** What stands on a held piece comes along with it. */
  private takeAlong(d: NonNullable<ThreeView['drag']>, at: { x: number; y: number; rot: number }) {
    for (const r of d.riders.places(at)) {
      const o = this.items.get(r.id);
      if (o) { o.position.x = r.x; o.position.z = r.y; o.rotation.y = (-r.rot * Math.PI) / 180; }
    }
  }

  /** The turn knob of the selected piece. */
  private knob(): THREE.Object3D | undefined {
    const sel = store.ui.selection, g = sel?.type === 'furniture' ? this.items.get(sel.id) : undefined;
    return g?.children.find((c) => c.userData.sel)?.children.find((c) => c.userData.knob) ?? this.plot.knob();
  }

  /** The turn knob stands on the side of the selected piece that one looks from, so that the piece does not get in its way. */
  private placeKnob() {
    const sel = store.ui.selection, g = sel?.type === 'furniture' && !this.drag ? this.items.get(sel.id) : undefined, k = this.knob();
    if (!g || !k) return;
    const { w, d } = k.userData.knob as { w: number; d: number }, a = g.rotation.y, x = this.camera.position.x - g.position.x, z = this.camera.position.z - g.position.z;
    const lx = x * Math.cos(a) - z * Math.sin(a), lz = x * Math.sin(a) + z * Math.cos(a);
    if (Math.abs(lx) > Math.abs(lz)) { k.position.x = Math.sign(lx) * w; k.position.z = 0; k.rotation.y = (Math.sign(lx) * Math.PI) / 2; }
    else { const s = lz < 0 ? -1 : 1; k.position.x = 0; k.position.z = s * d; k.rotation.y = s < 0 ? Math.PI : 0; }
  }

  /** Resizing from a handle: the opposite side stays put, as in the plan; walls stop it. */
  private resizeTo(d: NonNullable<ThreeView['drag']>, fu: { kind: string; w: number; d: number }, p: { x: number; y: number }, e: PointerEvent) {
    const h = d.handle!, o = h.orig, a = (o.rot * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
    const dx = p.x - o.x, dy = p.y - o.y;
    const lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
    const step = e.shiftKey ? 0.01 : 0.05;
    const sn = (v: number) => Math.round(v / step) * step;
    let cx = 0, cy = 0, w = o.w, dd = o.d;
    if (h.hx) { const fixed = (-h.hx * o.w) / 2; w = Math.max(0.1, sn((lx - fixed) * h.hx)); cx = fixed + (h.hx * w) / 2; }
    if (h.hy) { const fixed = (-h.hy * o.d) / 2; dd = Math.max(0.1, sn((ly - fixed) * h.hy)); cy = fixed + (h.hy * dd) / 2; }
    let next = { x: o.x + cx * ca - cy * sa, y: o.y + cx * sa + cy * ca, w, d: dd, rot: o.rot };
    let blocked = false;
    if (!e.altKey && !d.free) {
      const last = (d.g.userData.to as typeof next | undefined) ?? o;
      const r = d.stop.resize({ ...last, rot: o.rot }, next);
      next = r.box; blocked = r.blocked;
    }
    this.showStop(d, fu, blocked);
    // preview by stretching the model; the real one is rebuilt at the new size on release
    d.g.scale.set(next.w / o.w, 1, next.d / o.d);
    d.g.position.set(next.x, d.g.position.y, next.y);
    d.g.userData.to = { ...next };
  }

  /** Red outline while a wall holds the item back. */
  private showStop(d: NonNullable<ThreeView['drag']>, fu: { w: number; d: number }, on: boolean) {
    if (on && !d.warn) { d.warn = selectionBox(d.g, fu, '#d64532', false); d.g.add(d.warn); }
    if (d.warn) d.warn.visible = on;
    d.g.traverse((o) => { if (o.userData.handle) o.visible = !on; });
  }

  /** Keeps the little toolbar above the selected item. */
  private placeBar() {
    const sel = store.ui.selection;
    const g = sel?.type === 'furniture' && this.mode !== 'walk' && this.mode !== 'exterior' ? this.items.get(sel.id) : undefined;
    const opening = sel?.type === 'opening' && this.mode !== 'walk' && this.mode !== 'exterior' && !this.openings.moved ? this.openings.top() : null;
    this.angle.hidden = !(g && this.drag?.moved && this.drag.handle?.turn);
    if (!this.angle.hidden) {
      const at = new THREE.Vector3(g!.position.x, new THREE.Box3().setFromObject(g!).max.y, g!.position.z).project(this.camera), r = this.el.getBoundingClientRect();
      this.angle.textContent = `${+((this.drag!.g.userData.to as { rot: number } | undefined)?.rot ?? this.drag!.rot).toFixed(1)}°`;
      this.angle.style.left = `${((at.x + 1) / 2) * r.width}px`;
      this.angle.style.top = `${Math.max(34, ((1 - at.y) / 2) * r.height - 12)}px`;
    }
    if ((!g && !opening) || this.drag?.moved || store.readOnly) { this.bar.hidden = true; return; }
    const door = opening ? familyOf(store.floor.openings.find((o) => o.id === sel!.id)?.kind ?? 'gap') === 'leaf' : false;
    this.bar.querySelectorAll<HTMLElement>('button').forEach((b) => { b.hidden = b.dataset.a !== 'del' && (b.dataset.a === 'flip' ? !door : !!opening); });
    const piece = g && store.floor.furniture.find((x) => x.id === sel!.id);
    this.bar.querySelector<HTMLElement>('[data-a=mirror]')!.hidden = !piece || !canMirror(piece);
    let top = opening;
    if (g) {
      const box = new THREE.Box3().setFromObject(g), fu = store.floor.furniture.find((x) => x.id === sel!.id);
      // clear of what stands on it too
      for (const o of fu ? thingsOn(store.floor, fu) : []) { const t = this.items.get(o.id); if (t) box.expandByObject(t); }
      top = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2);
    }
    if (!top) return;
    top.project(this.camera);
    if (top.z > 1) { this.bar.hidden = true; return; }
    const r = this.el.getBoundingClientRect();
    this.bar.hidden = false;
    this.bar.style.left = `${Math.max(70, Math.min(r.width - 70, ((top.x + 1) / 2) * r.width))}px`;
    // all of it above the piece, so that it never covers a small one
    this.bar.style.top = `${Math.max(8, ((1 - top.y) / 2) * r.height - this.bar.offsetHeight - 14)}px`;
  }

  private bindWalk() {
    const canvas = this.renderer.domElement;
    window.addEventListener('keydown', (e) => {
      if (this.mode !== 'walk' || !this.active) return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      this.keys.add(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'walk') return;
      this.dragLook = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.mode !== 'walk' || !this.dragLook) return;
      this.yaw -= (e.clientX - this.dragLook.x) * 0.004;
      this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch - (e.clientY - this.dragLook.y) * 0.004));
      this.dragLook = { x: e.clientX, y: e.clientY };
      this.applyWalkCamera();
    });
    canvas.addEventListener('pointerup', () => { this.dragLook = null; });
  }

  private applyWalkCamera() {
    this.camera.position.copy(this.walkPos);
    const look = new THREE.Vector3(
      this.walkPos.x - Math.sin(this.yaw) * Math.cos(this.pitch),
      this.walkPos.y + Math.sin(this.pitch),
      this.walkPos.z - Math.cos(this.yaw) * Math.cos(this.pitch),
    );
    this.camera.lookAt(look);
  }

  private buildColliders(f: Floor) {
    const at = store.project.floors.indexOf(f);
    this.paths = pathsFrom(store.project, at);
    // something on the stairs changed while one stands on them
    if (this.climbing) { const path = this.paths.find((k) => k.stairs.id === this.climbing!.path.stairs.id); if (path) this.climbing.path = path; else { this.climbing = null; this.walkY = EYE + this.walkElev; } }
    this.colliders = [...wallBars(f), ...this.paths.flatMap((k) => (k.i === at ? k.under() : k.edges())), ...chimneysIn(store.project, at).map((c) => ({ a: c.at, b: c.at, r: FLUE }))];
    for (const fu of f.furniture) {
      if (fu.kind.startsWith('rug') || isFloorArea(fu.kind) || isStairs(fu.kind) || standsOn(fu.kind)) continue;
      const r = Math.min(fu.w, fu.d) / 2;
      const a = (fu.rot * Math.PI) / 180;
      const along = Math.max(fu.w, fu.d) / 2 - r;
      const dx = fu.w >= fu.d ? Math.cos(a) : -Math.sin(a), dy = fu.w >= fu.d ? Math.sin(a) : Math.cos(a);
      this.colliders.push({ a: { x: fu.x - dx * along, y: fu.y - dy * along }, b: { x: fu.x + dx * along, y: fu.y + dy * along }, r: r * 0.85 });
    }
  }

  /** On the way up or down, the floor one comes to becomes the open one. The camera stays where it is. */
  private passTo(floor: number) {
    if (floor === store.ui.floorIndex) return;
    this.passing = true;
    this.framedKey = this.viewKey(floor);
    store.setUI({ floorIndex: floor, selection: null }, 'floor');
  }

  private stepWalk(dt: number) {
    const k = this.keys;
    let fwd = 0, side = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) fwd += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) fwd -= 1;
    if (k.has('KeyA')) side -= 1;
    if (k.has('KeyD')) side += 1;
    if (k.has('ArrowLeft') || k.has('KeyQ')) this.yaw += dt * 1.8;
    if (k.has('ArrowRight') || k.has('KeyE')) this.yaw -= dt * 1.8;
    const speed = (k.has('ShiftLeft') || k.has('ShiftRight') ? 3.2 : 1.5) * dt;
    if (fwd || side) {
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      const len = Math.hypot(fwd, side);
      const nx = this.walkPos.x + ((fx * fwd + rx * side) / len) * speed;
      const nz = this.walkPos.z + ((fz * fwd + rz * side) / len) * speed;
      this.walkTo({ x: nx, y: nz });
    }
    if (this.walkY !== null) {
      // steps are taken smoothly
      const d = this.walkY - this.walkPos.y;
      this.walkPos.y += d * Math.min(1, dt * 12);
      if (Math.abs(d) < 0.003) { this.walkPos.y = this.walkY; this.walkY = null; }
    }
    this.applyWalkCamera();
  }

  /** Goes to a spot, as far as what stands there lets one, on the floor or on stairs. */
  private walkTo(to: Pt) {
    const from = { x: this.walkPos.x, y: this.walkPos.z }, elev = elevations(store.project), floor = store.ui.floorIndex;
    if (!this.climbing) for (const path of this.paths) {
      const on = path.enter(path.i === floor ? 'bottom' : 'top', from, to);
      if (on) { this.climbing = { path, on }; break; }
    }
    if (this.climbing) {
      const { path } = this.climbing, r = path.move(this.climbing.on, to), base = elev[path.i];
      this.walkPos.x = r.p.x; this.walkPos.z = r.p.y;
      this.walkY = EYE + base + r.y;
      if (r.off) { this.climbing = null; this.walkElev = elev[path.i + (r.off === 'top' ? 1 : 0)]; this.passTo(path.i + (r.off === 'top' ? 1 : 0)); return; }
      this.climbing.on = r;
      // half way, with some slack so that turning around there does not switch to and fro
      if (floor === path.i ? r.y > path.height * 0.6 : r.y < path.height * 0.4) this.passTo(floor === path.i ? path.i + 1 : path.i);
      return;
    }
    const p = pushOut(to, this.colliders);
    // out of the door: up and down with the land, and no further than one can go
    const y = this.walkElev ? EYE + this.walkElev : this.landAt(p);
    if (y === null) return;
    this.walkPos.x = p.x; this.walkPos.z = p.y;
    if (this.walkY === null) this.walkPos.y = y; else this.walkY = y;
  }

  /** The height of the eyes at a spot outside in the plan of the building one is in, or null where one can't go. */
  private landAt(q: Pt): number | null {
    const b = hasPlot(store.whole) ? store.building : null;
    if (!b) return this.scenery.walkAt(q.x, q.y);
    const v = new THREE.Vector3(q.x, 0, q.y).applyMatrix4(this.placeOnLand(b)), y = this.scenery.walkAt(v.x, v.z, b.id);
    return y === null ? null : y - this.scenery.levelOf(b.id);
  }

  screenshot(): string {
    // drawn and read in one go, so the canvas needs no preserved buffer (which slows every frame)
    this.photo.reset();
    this.plot.hide(true);
    this.photo.finish();
    const url = this.renderer.domElement.toDataURL('image/png');
    this.plot.hide(false);
    this.photo.reset();
    return url;
  }
}

// ---------------------------------------------------------------- helpers

function within(o: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let k = o.parent; k; k = k.parent) if (k === root) return true;
  return false;
}

/** Shows the chairs of a table or desk `by` metres further out than they were built. */
function slideChairs(g: THREE.Group, by: number) {
  g.traverse((o) => {
    const k = o.userData.chair as { ax: number; az: number; along: number; px: number; pz: number } | undefined;
    if (k) o.position.set(k.px + k.ax * (k.along + by), o.position.y, k.pz + k.az * (k.along + by));
  });
}

/** The average colour of a sky picture a little above the horizon. */
function horizonOf(hdr: THREE.DataTexture): THREE.Color {
  const { data, width, height } = hdr.image as unknown as { data: Uint16Array | Float32Array; width: number; height: number }, c = new THREE.Color(0, 0, 0), k = data.length / (width * height);
  const v = (i: number) => (data instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(data[i]) : data[i]);
  let n = 0;
  // 1 to 5 degrees up; the first row of the picture is the top of the sky
  for (let y = Math.round(height * 0.472); y < height * 0.495; y += 2) for (let x = 0; x < width; x += 8) { const i = (y * width + x) * k; c.r += Math.min(4, v(i)); c.g += Math.min(4, v(i + 1)); c.b += Math.min(4, v(i + 2)); n++; }
  return c.multiplyScalar(1 / n);
}

/** The textures that have arrived for the materials in here. */
function texturesOf(root: THREE.Object3D): Set<THREE.Texture> {
  const all = new Set<THREE.Texture>();
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    for (const t of [m?.map, m?.normalMap, m?.roughnessMap]) if (t?.image) all.add(t);
  });
  return all;
}

/** The way the boards of a ceiling run: along the longest side of the room. */
function alongRoom(poly: Pt[]): Pt {
  let best = { x: 1, y: 0 }, len = 0;
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l > len + 0.01) { len = l; best = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }; } });
  return best;
}

/** The boards of a ceiling lie along the room, but where beams carry them, across those. */
function boardsAlong(f: Floor, r: Room): Pt {
  const u = alongRoom(r.poly);
  let across = 0;
  for (const b of f.furniture) if (isBeam(b.kind) && pointInPoly(b, r.poly)) {
    const a = (b.rot * Math.PI) / 180, k = Math.abs(Math.cos(a) * u.x + Math.sin(a) * u.y);
    across += b.w * (k > 0.7 ? -1 : 1);
  }
  return across < 0 ? { x: -u.y, y: u.x } : u;
}

/** The part of a sloped ceiling over one room, a hair under the slope itself, its boards along the wall it rises from. */
function slopeUnder(poly: Pt[], z: SlopeZone): THREE.BufferGeometry | null {
  const L = Math.hypot(z.b.x - z.a.x, z.b.y - z.a.y), d = { x: (z.b.x - z.a.x) / L, y: (z.b.y - z.a.y) / L };
  // in the frame of the slope: s along the wall, t away from it
  let q = poly.map((p) => ({ s: (p.x - z.a.x) * d.x + (p.y - z.a.y) * d.y, t: (p.x - z.a.x) * z.n.x + (p.y - z.a.y) * z.n.y }));
  for (const over of [(p: { s: number; t: number }) => -p.s, (p: { s: number; t: number }) => p.s - L, (p: { s: number; t: number }) => -p.t, (p: { s: number; t: number }) => p.t - z.run])
    q = q.flatMap((a, i) => {
      const b = q[(i + 1) % q.length], u = over(a), v = over(b), out = u <= 0 ? [a] : [];
      if ((u < 0 && v > 0) || (u > 0 && v < 0)) { const k = u / (u - v); out.push({ s: a.s + (b.s - a.s) * k, t: a.t + (b.t - a.t) * k }); }
      return out;
    });
  if (q.length < 3) return null;
  const g = new THREE.ShapeGeometry(new THREE.Shape(q.map((p) => new THREE.Vector2(p.s, p.t)))), at = g.attributes.position, uv = g.attributes.uv, up = Math.hypot(1, z.rise);
  if (g.index!.count === 0) return null;
  for (let i = 0; i < at.count; i++) {
    const s = at.getX(i), t = at.getY(i);
    uv.setXY(i, s, t * up);
    at.setXYZ(i, z.a.x + d.x * s + z.n.x * t, z.knee + t * z.rise - 0.004, z.a.y + d.y * s + z.n.y * t);
  }
  g.computeVertexNormals();
  // seen from below
  if (g.attributes.normal.getY(0) > 0) { g.setIndex([...g.index!.array].reverse()); g.computeVertexNormals(); }
  return g;
}

function largestRoom(f: Floor): Room | undefined {
  return [...f.rooms].filter((r) => r.type !== 'deck').sort((a, b) => polyArea(b.poly) - polyArea(a.poly))[0];
}

const texMats = new Map<string, THREE.MeshStandardMaterial>();
/** A textured material: the procedural `map` at first, the photo-scanned set `pbr` once loaded. */
function texMat(key: string, map: THREE.Texture | null, rough: number, pbr?: string, color?: string) {
  let m = texMats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map, roughness: rough, color: color ?? '#ffffff' });
    if (pbr) applyPbr(m, pbr, { color });
    texMats.set(key, m);
  }
  return m;
}

const innerMat = () => texMat('wall-inner', null, 0.92, 'plaster', UNPAINTED);
/** Average brightness of the plaster photo (linear), so that a paint comes out in the colour picked. */
const PLASTER = 0.887;
const paints = new Map<string, THREE.MeshStandardMaterial>();
function paintMat(color: string) {
  const f = finishOf(color);
  if (f) {
    let m = texMats.get('wall-' + f.id);
    // the colour only stands in until the photo has loaded: the photo has its own
    if (!m) texMats.set('wall-' + f.id, m = applyPbr(new THREE.MeshStandardMaterial({ color: f.color, roughness: f.rough }), f.tex));
    // long logs run on over a wall that was drawn in pieces
    m.userData.runsOn = f.id === 'logs';
    return m;
  }
  let m = paints.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.92 });
    applyPbr(m, 'plaster', { exact: new THREE.Color(color).multiplyScalar(1 / PLASTER) });
    paints.set(color, m);
  }
  return m;
}

const NOWHERE = new THREE.Box3(new THREE.Vector3(9e4, 9e4, 9e4), new THREE.Vector3(9e4, 9e4, 9e4));
let UNSEEN: THREE.Material | null = null;
const unseen = () => (UNSEEN ??= new THREE.MeshStandardMaterial({ color: '#c9a77c', transparent: true, opacity: 0, colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
const CEILING_DEPTH = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
/** Stands in for a shape where only the material counts. */
const NOTHING = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(6, 2));
let glass: THREE.MeshPhysicalMaterial | null = null;
function glassMat() {
  if (!glass) glass = new THREE.MeshPhysicalMaterial({ color: '#cfe6ee', transparent: true, opacity: 0.22, roughness: 0.04, metalness: 0, depthWrite: false });
  return glass;
}

function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
  });
}


/** Distance from p along the unit direction d to the nearest edge of the polygon (0 when outside). */
function rayToEdge(poly: { x: number; y: number }[], p: { x: number; y: number }, d: { x: number; y: number }): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ex = b.x - a.x, ey = b.y - a.y;
    const den = d.x * ey - d.y * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((a.x - p.x) * ey - (a.y - p.y) * ex) / den;
    const u = ((a.x - p.x) * d.y - (a.y - p.y) * d.x) / den;
    if (t > 1e-6 && u >= 0 && u <= 1) best = Math.min(best, t);
  }
  return Number.isFinite(best) ? best : 0;
}
