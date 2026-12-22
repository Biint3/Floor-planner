import * as THREE from 'three';
import { DEFAULT_LAT, isSummerTime, planDir, solarHourOf, sunAt } from './sun';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import {
  bboxOf, endpointConnected, pointInPoly, polyArea, polyCentroid, projectOnSegment, wallDir, wallLen, wallNormal,
  wallSolidSpans, wallsBBox,
  type BBox, type Floor, type Project, type Pt, type Room, type Wall,
} from './model';
import { footprintPolygon } from './rooms';
import { store, type ViewMode } from './store';
import { buildFurniture, mat } from './three-furniture';
import { floorOf } from './floors';
import { boardTexture, brickTexture, floorTexture, grassTexture, gridTexture, roofTexture } from './textures';
import { slopeZones } from './slopes';
import { CHAIR_GAP_RANGE, chairGapOf, DEF, hasChairs } from './furniture';
import { wallSnap } from './wallsnap';
import { WallStop, wallsStop } from './collide';
import { applyPbr } from './pbr';

const SLAB = 0.25;
const EYE = 1.62;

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
function selectionBox(g: THREE.Group, fu: { w: number; d: number }, color = '#2f6fed', handles = true): THREE.Object3D {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const box = new THREE.Box3();
  g.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh || o.parent?.userData.helper) return;
    const b = new THREE.Box3().setFromObject(o); b.applyMatrix4(inv); box.union(b);
  });
  const h = box.isEmpty() ? 0.8 : box.max.y, y0 = box.isEmpty() ? 0 : Math.max(0, box.min.y);
  const w = fu.w + 0.06, d = fu.d + 0.06;
  const grp = new THREE.Group();
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h - y0 + 0.04, d)), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 }));
  edges.position.y = y0 + (h - y0 + 0.04) / 2;
  edges.renderOrder = 10;
  edges.raycast = () => {}; // never catches clicks meant for the item (lines get a 1 m pick tolerance)
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false }));
  pad.rotation.x = -Math.PI / 2; pad.position.y = y0 + 0.012;
  pad.raycast = () => {};
  grp.add(edges, pad);
  if (handles) {
    // grab points on the footprint's sides and corners, as in the plan
    const ring = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
    const dot = new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true });
    for (const hx of [-1, 0, 1]) for (const hy of [-1, 0, 1]) {
      if (!hx && !hy) continue;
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
  readonly camera = new THREE.PerspectiveCamera(45, 1, 0.05, 500);
  readonly controls: OrbitControls;
  private root = new THREE.Group();
  private sun = new THREE.DirectionalLight('#ffffff', 2.5);
  private hemi = new THREE.HemisphereLight('#ffffff', '#d8d2c8', 0.9);
  private roomLights: THREE.PointLight[] = [];
  private ground: THREE.Mesh;
  private grass: THREE.Mesh;
  private active = false;
  private raf = 0;
  private composer: EffectComposer;
  private ao: GTAOPass;
  private bloom: UnrealBloomPass;
  /** Draw frames until then (ms): something changed and textures or models may still be arriving. */
  private dirtyUntil = 0;
  /** Last time the camera moved (ms): while it moves the costly passes are skipped. */
  private lastMotion = -1e9;
  /** A full-quality frame is owed once the camera stops. */
  private owed = false;
  /** Real sky (Poly Haven HDRI): image-based light and reflections, and the sky seen outdoors. */
  private sky: { env: THREE.Texture; bg: THREE.Texture } | null = null;
  private bounds: BBox = { minX: 0, minY: 0, maxX: 10, maxY: 10 };
  private maxElev = 3;
  private mode: ViewMode = '3d';
  private framedKey = '';
  // walk state
  private keys = new Set<string>();
  private yaw = 0; private pitch = 0;
  private walkPos = new THREE.Vector3();
  private colliders: { a: Pt; b: Pt; r: number }[] = [];
  private lastT = 0;
  private dragLook: { x: number; y: number } | null = null;
  onRoomsChanged: ((rooms: Room[]) => void) | null = null;
  // furniture editing
  private items = new Map<string, THREE.Group>();
  private ray = new THREE.Raycaster();
  private drag: {
    id: string; g: THREE.Group; start: { x: number; y: number }; off: THREE.Vector3; plane: THREE.Plane; moved: boolean; rot: number;
    /** set when a resize handle was grabbed */
    handle?: { hx: number; hy: number; orig: { x: number; y: number; w: number; d: number; rot: number } };
    stop: WallStop; free: boolean; warn?: THREE.Object3D;
    /** set when a chair of the selected table or desk was grabbed: slide all its chairs */
    chairs?: { axis: THREE.Vector3; grab: THREE.Vector3; gap0: number; gap: number };
  } | null = null;
  private down: { x: number; y: number } | null = null;
  private bar: HTMLDivElement;
  /** Rotate, duplicate or delete the selected item (wired up by the app). */
  onItemAction: ((action: 'left' | 'right' | 'dup' | 'del') => void) | null = null;

  constructor(el: HTMLElement) {
    this.el = el;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // the sun's shadows only change with the scene or the hour, not with the camera: draw them on demand
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    el.append(this.renderer.domElement);
    // Soft studio light from every direction, and reflections on glossy surfaces
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    new HDRLoader().load(`${import.meta.env.BASE_URL}hdri/sky_1k.hdr`, (hdr) => {
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      this.sky = { env: pmrem.fromEquirectangular(hdr).texture, bg: hdr };
      this.applyHour(store.ui.hour);
    });
    // Ambient occlusion: contact shadows where furniture meets floors and walls (4× MSAA for clean edges)
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.ao = new GTAOPass(this.scene, this.camera, 512, 512);
    this.ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 0.6, scale: 1.2 });
    this.ao.blendIntensity = 0.9;
    this.composer.addPass(this.ao);
    // a soft glow around lamps, LED strips and bright window light
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.18, 0.45, 1.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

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
    this.scene.add(this.sun, this.sun.target, this.hemi, this.root);

    const gridTex = gridTexture();
    gridTex.repeat.set(100 / 4, 100 / 4);
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({ map: gridTex, roughness: 1, envMapIntensity: 0.6 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.001;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    const gt = grassTexture();
    this.grass = new THREE.Mesh(new THREE.CircleGeometry(120, 64), applyPbr(new THREE.MeshStandardMaterial({ map: gt, roughness: 1 }), 'grass'));
    const uv = this.grass.geometry.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 240, uv.getY(i) * 240);
    this.grass.rotation.x = -Math.PI / 2;
    this.grass.position.y = -0.02;
    this.grass.receiveShadow = true;
    this.scene.add(this.grass);

    new ResizeObserver(() => this.resize()).observe(el);
    this.bindWalk();
    this.bar = document.createElement('div');
    this.bar.className = 'item-bar';
    this.bar.hidden = true;
    this.bar.innerHTML =
      `<button data-a="left" title="Turn left (Shift+E)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg></button>` +
      `<button data-a="right" title="Turn right (E)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg></button>` +
      `<button data-a="dup" title="Duplicate (Ctrl+D)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg></button>` +
      `<button data-a="del" class="del" title="Delete (Del)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg></button>`;
    this.bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.bar.querySelectorAll<HTMLButtonElement>('button').forEach((b) => { b.onclick = () => this.onItemAction?.(b.dataset.a as 'left'); });
    el.append(this.bar);
    this.bindEdit();
    // any pointer or key input may change what is shown (selection, dragging, handles)
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', () => this.invalidate());
    canvas.addEventListener('pointermove', (e) => { if (e.buttons || this.drag) this.invalidate(!!this.drag?.moved); });
    canvas.addEventListener('pointerup', () => this.invalidate(true));
    canvas.addEventListener('wheel', () => this.invalidate(), { passive: true });
    window.addEventListener('keydown', () => { if (this.active) this.invalidate(true); });
  }

  /** Something in the scene changed: draw again (and re-cast the sun's shadows when `shadows`). */
  invalidate(shadows = false, ms = 600) {
    this.dirtyUntil = Math.max(this.dirtyUntil, performance.now() + ms);
    if (shadows) this.renderer.shadowMap.needsUpdate = true;
  }

  setActive(on: boolean) {
    this.active = on;
    this.invalidate(true);
    cancelAnimationFrame(this.raf);
    if (on) { this.resize(); this.lastT = performance.now(); this.loop(); }
  }

  private resize() {
    const r = this.el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    this.renderer.setSize(r.width, r.height, false);
    const pr = Math.min(window.devicePixelRatio, 1.5);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(r.width, r.height);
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
    if (this.mode === 'walk') {
      // walking: draw while a key is held or the view is being turned
      if (this.keys.size || this.dragLook) { this.stepWalk(dt); this.lastMotion = now; }
      if (now - this.lastMotion > 150 && now > this.dirtyUntil) return;
      this.renderer.render(this.scene, this.camera);
      this.placeBar();
      return;
    }
    this.controls.update();
    // only draw when something changed; while the camera moves, skip ambient occlusion and glow
    // (the costly passes), then draw one full-quality frame once it stops
    const moving = now - this.lastMotion < 120;
    if (!moving && !this.owed && now > this.dirtyUntil) return;
    this.ao.enabled = this.bloom.enabled = !moving;
    this.owed = moving;
    this.composer.render();
    this.placeBar();
  };

  // ------------------------------------------------------------ build

  /** Only the selection changed: move the highlight instead of rebuilding the house. */
  updateSelection() {
    const sel = store.ui.selection;
    for (const [id, g] of this.items) {
      for (const c of [...g.children]) if (c.userData.sel) { g.remove(c); disposeTree(c); }
      if (sel?.type === 'furniture' && sel.id === id) {
        const fu = store.floor.furniture.find((x) => x.id === id);
        if (fu) g.add(Object.assign(selectionBox(g, fu), { userData: { helper: true, sel: true } }));
      }
    }
    this.invalidate();
  }

  rebuild() {
    this.invalidate(true, 1200);
    const p = store.project;
    const ui = store.ui;
    this.mode = ui.view;
    disposeTree(this.root);
    this.root.clear();
    this.items.clear();
    this.drag = null;
    this.roomLights = [];
    const elev = elevations(p);
    const mode = ui.view;
    let visible: number[];
    if (mode === 'exterior') visible = p.floors.map((_, i) => i);
    else if (mode === '3d' && ui.bothFloors) visible = p.floors.map((_, i) => i);
    else visible = [Math.min(ui.floorIndex, p.floors.length - 1)];

    const pts: Pt[] = [];
    for (const i of visible) {
      const f = p.floors[i];
      const g = this.buildFloor(f, elev[i], mode, i === visible[visible.length - 1], i === Math.min(ui.floorIndex, p.floors.length - 1));
      this.root.add(g);
      const bb = wallsBBox(f);
      if (bb) pts.push({ x: bb.minX, y: bb.minY }, { x: bb.maxX, y: bb.maxY });
      for (const r of f.rooms) pts.push(...r.poly);
    }
    if (mode === 'exterior') this.buildRoofs(p, elev);
    this.bounds = pts.length ? bboxOf(pts) : { minX: 0, minY: 0, maxX: 10, maxY: 8 };
    const top = visible[visible.length - 1];
    this.maxElev = elev[top] + p.floors[top].height;

    this.ground.visible = mode !== 'exterior';
    this.grass.visible = mode === 'exterior' || mode === 'walk';
    this.applyHour(ui.hour);

    if (mode === 'walk') this.buildColliders(store.floor);
    const key = `${mode}|${ui.floorIndex}|${mode === 'interior' ? ui.interiorRoomId : ''}|${p.id}`;
    if (key !== this.framedKey) { this.frame(); this.framedKey = key; }
  }

  private buildFloor(f: Floor, e: number, mode: ViewMode, isTop: boolean, editable = false): THREE.Group {
    const g = new THREE.Group();
    g.position.y = e;
    const H = f.height;
    const foot = footprintPolygon(f);

    // Slab under the building footprint
    if (foot && foot.length >= 3) {
      const depth = e > 0 ? SLAB : 0.12;
      const geo = new THREE.ExtrudeGeometry(shapeFromPoly(foot, false), { depth, bevelEnabled: false });
      geo.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(geo, mat('#d9d4cc', 0.95));
      m.receiveShadow = true; m.castShadow = true;
      g.add(m);
    }

    // Floor finishes
    for (const r of f.rooms) {
      if (r.poly.length < 3) continue;
      const deck = r.type === 'deck';
      let mesh: THREE.Mesh;
      const material = this.floorMaterial(r);
      if (deck) {
        const geo = new THREE.ExtrudeGeometry(shapeFromPoly(r.poly, false), { depth: 0.12, bevelEnabled: false });
        geo.rotateX(Math.PI / 2);
        mesh = new THREE.Mesh(geo, material);
        mesh.position.y = 0.0;
      } else {
        const geo = new THREE.ShapeGeometry(shapeFromPoly(r.poly, true));
        geo.rotateX(-Math.PI / 2);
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
          const ceil = new THREE.Mesh(cg, mat('#fbfaf8', 1));
          ceil.position.y = H - 0.001;
          g.add(ceil);
        }
      }
      // Room light (used in the evening)
      if (!deck && this.roomLights.length < 14 && polyArea(r.poly) > 2.5) {
        const c = polyCentroid(r.poly);
        const light = new THREE.PointLight('#ffcf94', 0, 9, 1.6);
        light.position.set(c.x, H - 0.35, c.y);
        g.add(light);
        this.roomLights.push(light);
        if (mode === 'interior' || mode === 'walk') {
          const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 20), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffe2b8', emissiveIntensity: 0 }));
          lamp.position.set(c.x, H - 0.03, c.y);
          lamp.userData.lamp = true;
          g.add(lamp);
        }
      }
    }

    // Walls
    const facade = this.facadeMaterial();
    const inner = texMat('wall-inner', null, 0.92, 'plaster', '#f3f1ed');
    const cap = mat('#26272a', 0.85);
    void isTop;
    for (const w of f.walls) this.buildWall(g, f, w, H, foot, facade, inner, cap, mode);
    if (mode !== 'exterior') this.buildSlopes(g, f, mode);

    // Furniture
    if (store.ui.showFurniture) for (const fu of f.furniture) {
      const fg = buildFurniture(fu, H);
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

  /** Sloped ceilings: a panel from the top of the knee wall up to the full ceiling height.
   *  See-through in the dollhouse view so the furniture under it stays visible. */
  private buildSlopes(g: THREE.Group, f: Floor, mode: ViewMode) {
    const zones = slopeZones(f);
    if (!zones.length) return;
    const solid = mode === 'interior' || mode === 'walk';
    const m = solid
      ? new THREE.MeshStandardMaterial({ color: '#f6f4f0', roughness: 0.95, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ color: '#dfe4ee', roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.35, depthWrite: false });
    const edge = new THREE.LineBasicMaterial({ color: '#41506b', transparent: true, opacity: 0.7 });
    for (const z of zones) {
      const top = (p: Pt) => new THREE.Vector3(p.x + z.n.x * z.run, z.H, p.y + z.n.y * z.run);
      const lo = (p: Pt) => new THREE.Vector3(p.x, z.knee, p.y);
      const v = [lo(z.a), lo(z.b), top(z.b), top(z.a)];
      const geo = new THREE.BufferGeometry().setFromPoints([v[0], v[1], v[2], v[0], v[2], v[3]]);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, m);
      mesh.receiveShadow = solid;
      mesh.castShadow = false;
      g.add(mesh);
      if (!solid) g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([v[0], v[1], v[3], v[2]]), edge));
    }
  }

  private floorMaterial(r: Room): THREE.MeshStandardMaterial {
    const kind = floorOf(r);
    const rough = kind.includes('tile') || kind === 'terrazzo' ? 0.55 : kind === 'carpet' ? 1 : kind === 'concrete' ? 0.9 : 0.75;
    return texMat('floor-' + kind, floorTexture(kind), rough, kind);
  }

  private facadeMaterial(): THREE.Material {
    switch (store.project.facade) {
      case 'redbrick': return texMat('brick-red', brickTexture('red'), 0.95, 'brick-red');
      case 'yellowbrick': return texMat('brick-yellow', brickTexture('yellow'), 0.95, 'brick-yellow');
      case 'blackwood': return texMat('boards', boardTexture(), 0.85, 'boards');
      case 'grey': return texMat('render-grey', null, 0.95, 'plaster', '#9fa3a6');
      default: return texMat('render-white', null, 0.95, 'plaster', '#f4f2ee');
    }
  }

  private buildWall(g: THREE.Group, f: Floor, w: Wall, H: number, foot: Pt[] | null, facade: THREE.Material, inner: THREE.Material, cap: THREE.Material, mode: ViewMode) {
    const L = wallLen(w);
    if (L < 0.01) return;
    const d = wallDir(w), n = wallNormal(w), t = w.thickness;
    const ang = -Math.atan2(d.y, d.x);
    const mid = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
    // Which side faces outside?
    let posOutside = false, negOutside = false;
    if (w.exterior && foot) {
      const probe = (k: number) => !pointInPoly({ x: mid.x + n.x * k, y: mid.y + n.y * k }, foot);
      posOutside = probe(t / 2 + 0.12);
      negOutside = probe(-(t / 2 + 0.12));
    }
    const endMat = posOutside || negOutside ? facade : inner;
    const mats = [endMat, endMat, cap, cap, posOutside ? facade : inner, negOutside ? facade : inner];
    const extA = endpointConnected(f, w, 'a') ? t / 2 : 0;
    const extB = endpointConnected(f, w, 'b') ? t / 2 : 0;
    const { spans, holes } = wallSolidSpans(f, w);
    const piece = (s0: number, s1: number, y0: number, y1: number) => {
      const len = s1 - s0;
      if (len < 0.005 || y1 - y0 < 0.005) return;
      const geo = meterBox(len, y1 - y0, t, s0, y0);
      const m = new THREE.Mesh(geo, mats);
      const u = (s0 + s1) / 2;
      m.position.set(w.a.x + d.x * u, (y0 + y1) / 2, w.a.y + d.y * u);
      m.rotation.y = ang;
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
      // skirting boards on the inside faces
      if (y0 === 0 && len > 0.1) for (const side of [1, -1]) {
        if ((side === 1 && posOutside) || (side === -1 && negOutside)) continue;
        const sk = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.012), skirting);
        sk.position.set(w.a.x + d.x * u + n.x * side * (t / 2 + 0.006), 0.035, w.a.y + d.y * u + n.y * side * (t / 2 + 0.006));
        sk.rotation.y = ang;
        sk.receiveShadow = true;
        g.add(sk);
      }
    };
    const skirting = mat('#ffffff', 0.5);
    for (const [s0, s1] of spans) {
      piece(s0 <= 1e-3 ? -extA : s0, s1 >= L - 1e-3 ? L + extB : s1, 0, H);
    }
    const frameMat = mat('#2b2d30', 0.6);
    for (const { o, s, e } of holes) {
      const doorH = Math.min(2.1, H - 0.05);
      const P = (u: number, k: number, y: number) => new THREE.Vector3(w.a.x + d.x * u + n.x * k, y, w.a.y + d.y * u + n.y * k);
      const frameBox = (s0: number, s1: number, y0: number, y1: number, depth: number, material: THREE.Material) => {
        const len = s1 - s0;
        const m = new THREE.Mesh(new THREE.BoxGeometry(len, y1 - y0, depth), material);
        const c = P((s0 + s1) / 2, 0, (y0 + y1) / 2);
        m.position.copy(c);
        m.rotation.y = ang;
        m.castShadow = true;
        g.add(m);
        return m;
      };
      if (o.kind === 'window') {
        const sill = o.sill ?? 0.9;
        const top = Math.min(H - 0.05, sill + (o.height ?? 1.2));
        piece(s, e, 0, sill);
        piece(s, e, top, H);
        const fw = 0.05, fd = Math.min(0.08, t * 0.5);
        frameBox(s, e, sill, sill + fw, fd, frameMat);
        frameBox(s, e, top - fw, top, fd, frameMat);
        frameBox(s, s + fw, sill, top, fd, frameMat);
        frameBox(e - fw, e, sill, top, fd, frameMat);
        if (e - s > 1.3) frameBox((s + e) / 2 - fw / 2, (s + e) / 2 + fw / 2, sill, top, fd, frameMat);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(e - s, top - sill, 0.01), glassMat());
        glass.position.copy(P((s + e) / 2, 0, (sill + top) / 2));
        glass.rotation.y = ang;
        g.add(glass);
        // window sill board outside
        if (w.exterior) {
          const sb = new THREE.Mesh(new THREE.BoxGeometry(e - s + 0.06, 0.03, 0.12), mat('#7d8084', 0.6));
          const side = negOutside ? -1 : 1;
          sb.position.copy(P((s + e) / 2, side * (t / 2 + 0.03), sill - 0.015));
          sb.rotation.y = ang;
          g.add(sb);
        }
      } else {
        const top = o.kind === 'gap' ? Math.min(H, 2.2) : doorH;
        piece(s, e, top, H);
        if (o.kind === 'gap') continue;
        const fd = t + 0.01, fw = 0.04;
        const fm = w.exterior ? frameMat : mat('#ffffff', 0.6);
        frameBox(s, s + fw, 0, top, fd, fm);
        frameBox(e - fw, e, 0, top, fd, fm);
        frameBox(s, e, top - fw, top, fd, fm);
        if (o.kind === 'slider') {
          for (const [a0, a1, k] of [[s + fw, (s + e) / 2 + 0.03, -0.02], [(s + e) / 2 - 0.03, e - fw, 0.02]] as const) {
            const gl = new THREE.Mesh(new THREE.BoxGeometry(a1 - a0, top - fw, 0.02), glassMat());
            gl.position.copy(P((a0 + a1) / 2, k, (top - fw) / 2));
            gl.rotation.y = ang;
            g.add(gl);
            frameBox(a0, a0 + 0.04, 0, top - fw, 0.05, frameMat).position.add(new THREE.Vector3(n.x * k, 0, n.y * k));
            frameBox(a1 - 0.04, a1, 0, top - fw, 0.05, frameMat).position.add(new THREE.Vector3(n.x * k, 0, n.y * k));
          }
          continue;
        }
        // Door leaves, shown open
        const side = o.side ?? 1;
        const leaves: [number, number][] = o.kind === 'double' ? [[s + fw, 1], [e - fw, -1]] : [[o.hinge === 'b' ? e - fw : s + fw, o.hinge === 'b' ? -1 : 1]];
        const lw = (e - s - 2 * fw) / leaves.length;
        const openAngle = mode === 'walk' ? 88 : 72;
        for (const [hu, dirSign] of leaves) {
          const hinge = P(hu, side * (t / 2), 0);
          const a = (openAngle * Math.PI) / 180;
          const dir = { x: Math.cos(a) * dirSign * d.x + Math.sin(a) * side * n.x, y: Math.cos(a) * dirSign * d.y + Math.sin(a) * side * n.y };
          const pivot = new THREE.Group();
          pivot.position.copy(hinge);
          pivot.rotation.y = -Math.atan2(dir.y, dir.x);
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(lw, top - fw - 0.01, 0.04), w.exterior ? mat('#33302c', 0.5) : mat('#f6f4f0', 0.6));
          leaf.position.set(lw / 2, (top - fw) / 2, 0);
          leaf.castShadow = true;
          pivot.add(leaf);
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.02), mat('#b9bcc0', 0.3, 0.8));
          handle.position.set(lw - 0.08, 1.0, 0.04);
          pivot.add(handle);
          g.add(pivot);
        }
      }
    }
  }

  private buildRoofs(p: Project, elev: number[]) {
    const pitch = (p.roofPitch * Math.PI) / 180;
    const roofMat = texMat('roof', roofTexture(), 0.85, 'roof');
    const facade = this.facadeMaterial();
    p.floors.forEach((f, i) => {
      const foot = footprintPolygon(f);
      if (!foot || foot.length < 3) return;
      const top = elev[i] + f.height;
      const above = p.floors[i + 1];
      const isTop = !above;
      const bb = bboxOf(foot);
      const rectangular = polyArea(foot) / ((bb.maxX - bb.minX) * (bb.maxY - bb.minY)) > 0.88;
      if (isTop && p.roof !== 'flat' && rectangular) {
        this.root.add(pitchedRoof(bb, top, pitch, p.roof, roofMat, facade));
      } else {
        // flat roof slab with a small parapet edge
        const geo = new THREE.ExtrudeGeometry(shapeFromPoly(foot, false), { depth: 0.3, bevelEnabled: false });
        geo.rotateX(Math.PI / 2);
        const m = new THREE.Mesh(geo, mat('#4a4c4f', 0.9));
        m.position.y = top + 0.3;
        m.castShadow = true; m.receiveShadow = true;
        this.root.add(m);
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
    const p = store.project;
    if (p.north != null) {
      // the real sun for this place and day, turned to the plan's north (sun.ts)
      const day = store.ui.sunDay;
      const s = sunAt(day, solarHourOf(h, isSummerTime(day)), p.lat ?? DEFAULT_LAT);
      const v = planDir(s.az, p.north);
      el = Math.max(-0.2, (s.el * Math.PI) / 180);
      dir = new THREE.Vector3(v.x * Math.cos(el), Math.sin(el), v.y * Math.cos(el)).normalize();
    }
    const cx = (this.bounds.minX + this.bounds.maxX) / 2, cz = (this.bounds.minY + this.bounds.maxY) / 2;
    const R = Math.max(8, Math.hypot(this.bounds.maxX - this.bounds.minX, this.bounds.maxY - this.bounds.minY));
    this.sun.target.position.set(cx, 0, cz);
    this.sun.position.set(cx + dir.x * 40, Math.max(0.5, dir.y * 40), cz + dir.z * 40);
    const cam = this.sun.shadow.camera;
    cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = 1; cam.far = 120;
    cam.updateProjectionMatrix();
    const day = Math.max(0, Math.sin(el));
    const warm = 1 - Math.min(1, day * 2.2);
    this.sun.color.setRGB(1, 0.95 - warm * 0.35, 0.88 - warm * 0.55);
    this.sun.intensity = el > 0 ? (this.sky ? 0.5 + day * 2.6 : 0.4 + day * 1.7) : 0;
    const night = Math.min(1, Math.max(0, (h - 18.5) / 2.5, (6.5 - h) / 1.5));
    this.hemi.intensity = (0.15 + day * 0.45 + (1 - night) * 0.05) * (this.sky ? (mode === 'exterior' ? 0.6 : 1.1) : 1);
    this.hemi.color.setRGB(1 - night * 0.5, 1 - night * 0.4, 1 - night * 0.1);
    for (const l of this.roomLights) {
      l.intensity = night * 6 + (mode === 'interior' || mode === 'walk' ? 1.5 : 0);
      // a light at zero still costs every pixel its share of the shading: leave it out of the scene
      l.visible = l.intensity > 0;
    }
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).userData?.lamp) ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + night * 1.5;
    });
    let bg: THREE.Color;
    if (mode === 'exterior' || mode === 'walk') {
      const dayC = new THREE.Color('#cfe2f1'), dusk = new THREE.Color('#f0c7a2'), nightC = new THREE.Color('#1b2333');
      bg = dayC.clone().lerp(dusk, warm * (1 - night)).lerp(nightC, night);
    } else {
      bg = new THREE.Color('#efece6').lerp(new THREE.Color('#d9d7e0'), night * 0.6);
    }
    const outdoors = mode === 'exterior' || mode === 'walk';
    this.scene.background = this.sky && outdoors && night < 0.6 ? this.sky.bg : bg;
    this.scene.backgroundIntensity = (0.35 + day * 0.65) * (1 - night * 0.8);
    this.scene.fog = mode === 'exterior' ? new THREE.Fog(bg, 70, 200) : outdoors ? new THREE.Fog(bg, 45, 120) : new THREE.Fog(bg, 30, 70);
    if (this.sky) {
      this.scene.environment = this.sky.env;
      // the sky lights everything softly; indoors less, as walls and ceilings would block most of it
      this.scene.environmentIntensity = (mode === 'interior' ? 0.62 : outdoors ? 0.95 : 0.8) * (0.25 + day * 0.75) * (1 - night * 0.85);
      // turn the sky so its bright side matches the sun
      this.scene.environmentRotation.y = this.scene.backgroundRotation.y = -az;
    } else this.scene.environmentIntensity = 0.22 + day * 0.18;
    this.renderer.toneMappingExposure = mode === 'exterior' ? 0.95 - night * 0.3 : 0.92;
  }

  // ------------------------------------------------------------ cameras

  frame() {
    this.invalidate();
    const b = this.bounds;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minY + b.maxY) / 2;
    // step back on tall, narrow screens (a phone) so the whole house fits across
    const R = Math.max(6, Math.hypot(b.maxX - b.minX, b.maxY - b.minY)) * Math.max(1, 0.95 / Math.max(0.3, this.camera.aspect));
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
      this.camera.position.set(cx + R * 0.85, this.maxElev * 0.6 + R * 0.25, cz + R * 1.05);
    } else if (mode === 'interior') {
      const f = store.floor;
      const r = f.rooms.find((x) => x.id === store.ui.interiorRoomId) ?? largestRoom(f);
      const c = r ? polyCentroid(r.poly) : { x: cx, y: cz };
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
      const c = r ? polyCentroid(r.poly) : { x: cx, y: cz };
      this.walkPos.set(c.x, elev + EYE, c.y);
      this.yaw = 0; this.pitch = 0;
      this.applyWalkCamera();
    }
    this.controls.update();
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

  /** A resize handle of the selected item under a screen point. */
  private pickHandle(cx: number, cy: number): { hx: number; hy: number } | null {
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
    return o ? (o.userData.handle as { hx: number; hy: number }) : null;
  }

  private floorPoint(cx: number, cy: number, plane: THREE.Plane): THREE.Vector3 | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    return this.ray.ray.intersectPlane(plane, new THREE.Vector3());
  }

  private bindEdit() {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      if (this.mode === 'walk' || this.mode === 'exterior' || e.button !== 0 || store.readOnly) return;
      this.down = { x: e.clientX, y: e.clientY };
      const handle = this.pickHandle(e.clientX, e.clientY);
      const sel = store.ui.selection;
      const hit = handle && sel ? { id: sel.id, g: this.items.get(sel.id)!, chair: undefined } : this.pick(e.clientX, e.clientY);
      if (!hit) return;
      const fu = store.floor.furniture.find((x) => x.id === hit.id);
      if (!fu) return;
      // drag on the floor plane of this floor, keeping the grab offset
      const elev = elevations(store.project)[Math.min(store.ui.floorIndex, store.project.floors.length - 1)];
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -elev);
      const p = this.floorPoint(e.clientX, e.clientY, plane);
      if (!p) return;
      const stop = new WallStop(store.floor);
      this.drag = {
        id: hit.id, g: hit.g, start: { x: fu.x, y: fu.y }, off: new THREE.Vector3(fu.x - p.x, 0, fu.y - p.z), plane, moved: false, rot: fu.rot,
        handle: handle ? { ...handle, orig: { x: fu.x, y: fu.y, w: fu.w, d: fu.d, rot: fu.rot } } : undefined,
        stop, free: !wallsStop(fu) || stop.stuck(fu),
      };
      // a chair of the already selected table or desk: slide the chairs in or out instead
      if (!handle && hit.chair && sel?.id === hit.id && hasChairs(fu.kind)) {
        const c = hit.chair.userData.chair as { ax: number; az: number };
        const gap = chairGapOf(fu);
        this.drag.chairs = { axis: new THREE.Vector3(c.ax, 0, c.az), grab: hit.g.worldToLocal(p.clone()), gap0: gap, gap };
      }
      canvas.style.cursor = handle ? 'nwse-resize' : 'grabbing';
      this.controls.enabled = false;
      canvas.setPointerCapture(e.pointerId);
      e.stopImmediatePropagation();
    }, { capture: true });
    canvas.addEventListener('pointermove', (e) => {
      if (this.mode === 'walk' || this.mode === 'exterior') return;
      const d = this.drag;
      if (!d) {
        if (!e.buttons) canvas.style.cursor = this.pickHandle(e.clientX, e.clientY) ? 'nwse-resize' : this.pick(e.clientX, e.clientY) ? 'pointer' : '';
        return;
      }
      if (!d.moved && this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < 4) return;
      if (!d.moved && store.ui.selection?.id !== d.id) this.bar.hidden = true;
      d.moved = true;
      const p = this.floorPoint(e.clientX, e.clientY, d.plane);
      if (!p) return;
      const fu = store.floor.furniture.find((x) => x.id === d.id);
      if (!fu) return;
      if (d.handle) { this.resizeTo(d, fu, { x: p.x, y: p.z }, e); return; }
      if (d.chairs) {
        const c = d.chairs;
        const delta = d.g.worldToLocal(p.clone()).sub(c.grab).dot(c.axis);
        const step = e.shiftKey ? 0.01 : 0.05;
        c.gap = Math.max(CHAIR_GAP_RANGE.min, Math.min(CHAIR_GAP_RANGE.max, Math.round((c.gap0 + delta) / step) * step));
        const dg = c.gap - c.gap0;
        d.g.traverse((o) => {
          const k = o.userData.chair as { ax: number; az: number; along: number; px: number; pz: number } | undefined;
          if (k) o.position.set(k.px + k.ax * (k.along + dg), o.position.y, k.pz + k.az * (k.along + dg));
        });
        canvas.style.cursor = 'grabbing';
        return;
      }
      canvas.style.cursor = 'grabbing';
      const step = e.shiftKey ? 0.01 : 0.05;
      let x = Math.round((p.x + d.off.x) / step) * step, y = Math.round((p.z + d.off.z) / step) * step, rot = d.rot;
      let blocked = false;
      if (DEF[fu.kind]?.wall) {
        const s = wallSnap(store.floor, { x, y }, fu.w, fu.d);
        if (s) { x = s.x; y = s.y; rot = s.rot; }
      } else if (!e.altKey) {
        // a wall is a stopper: the item stops at it and slides along it (Alt lets it through)
        const last = (d.g.userData.to as { x: number; y: number } | undefined) ?? d.start;
        const box = { x: last.x, y: last.y, w: fu.w, d: fu.d, rot };
        if (d.free) d.free = d.stop.stuck(box);
        if (!d.free) { const r = d.stop.move(box, last, { x, y }); x = r.x; y = r.y; blocked = r.blocked; }
      }
      this.showStop(d, fu, blocked);
      d.g.position.set(x, d.g.position.y, y);
      d.g.rotation.y = (-rot * Math.PI) / 180;
      d.g.userData.to = { x, y, rot };
    });
    const up = (e: PointerEvent) => {
      if (this.mode === 'walk' || this.mode === 'exterior') return;
      const d = this.drag;
      const click = this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < 4;
      this.down = null;
      this.controls.enabled = true;
      canvas.style.cursor = '';
      if (d) {
        this.drag = null;
        const to = d.g.userData.to as { x: number; y: number; rot: number; w?: number; d?: number } | undefined;
        if (d.moved && d.chairs) {
          const gap = +d.chairs.gap.toFixed(2);
          store.mutate(() => { const fu = store.floor.furniture.find((x) => x.id === d.id); if (fu) fu.chairGap = gap; });
        } else if (d.moved && to) {
          store.mutate(() => {
            const fu = store.floor.furniture.find((x) => x.id === d.id);
            if (fu) {
              fu.x = +to.x.toFixed(4); fu.y = +to.y.toFixed(4); fu.rot = to.rot;
              if (to.w !== undefined && to.d !== undefined) { fu.w = +to.w.toFixed(3); fu.d = +to.d.toFixed(3); }
            }
            store.ui.selection = { type: 'furniture', id: d.id };
          });
        } else store.setUI({ selection: { type: 'furniture', id: d.id } }, 'select');
      } else if (click && store.ui.selection) store.setUI({ selection: null }, 'select');
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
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
    if (!g || this.drag?.moved) { this.bar.hidden = true; return; }
    const box = new THREE.Box3().setFromObject(g);
    const top = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y + 0.15, (box.min.z + box.max.z) / 2).project(this.camera);
    if (top.z > 1) { this.bar.hidden = true; return; }
    const r = this.el.getBoundingClientRect();
    this.bar.hidden = false;
    this.bar.style.left = `${Math.max(70, Math.min(r.width - 70, ((top.x + 1) / 2) * r.width))}px`;
    this.bar.style.top = `${Math.max(40, ((1 - top.y) / 2) * r.height)}px`;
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
    this.colliders = [];
    for (const w of f.walls) {
      const L = wallLen(w), d = wallDir(w);
      const { spans, holes } = wallSolidSpans(f, w);
      const segs: [number, number][] = [...spans];
      for (const h of holes) if (h.o.kind === 'window') segs.push([h.s, h.e]);
      for (const [s0, s1] of segs) {
        this.colliders.push({ a: { x: w.a.x + d.x * s0, y: w.a.y + d.y * s0 }, b: { x: w.a.x + d.x * s1, y: w.a.y + d.y * s1 }, r: w.thickness / 2 });
      }
      void L;
    }
    for (const fu of f.furniture) {
      if (fu.kind.startsWith('rug') || fu.kind === 'stairs') continue;
      const r = Math.min(fu.w, fu.d) / 2;
      const a = (fu.rot * Math.PI) / 180;
      const along = Math.max(fu.w, fu.d) / 2 - r;
      const dx = fu.w >= fu.d ? Math.cos(a) : -Math.sin(a), dy = fu.w >= fu.d ? Math.sin(a) : Math.cos(a);
      this.colliders.push({ a: { x: fu.x - dx * along, y: fu.y - dy * along }, b: { x: fu.x + dx * along, y: fu.y + dy * along }, r: r * 0.85 });
    }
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
      const p = { x: nx, y: nz };
      const R = 0.22;
      for (let it = 0; it < 3; it++) {
        for (const c of this.colliders) {
          const pr = projectOnSegment(p, c.a, c.b);
          const min = R + c.r;
          if (pr.d < min) {
            const ux = pr.d > 1e-6 ? (p.x - pr.pt.x) / pr.d : 1, uy = pr.d > 1e-6 ? (p.y - pr.pt.y) / pr.d : 0;
            p.x = pr.pt.x + ux * min; p.y = pr.pt.y + uy * min;
          }
        }
      }
      this.walkPos.x = p.x; this.walkPos.z = p.y;
    }
    this.applyWalkCamera();
  }

  screenshot(): string {
    // drawn and read in one go, so the canvas needs no preserved buffer (which slows every frame)
    if (this.mode === 'walk') this.renderer.render(this.scene, this.camera);
    else { this.ao.enabled = this.bloom.enabled = true; this.composer.render(); }
    return this.renderer.domElement.toDataURL('image/png');
  }
}

// ---------------------------------------------------------------- helpers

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

function pitchedRoof(bb: BBox, top: number, pitch: number, kind: 'gable' | 'hip' | 'flat', roofMat: THREE.Material, gableMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const ov = 0.45;
  const alongX = bb.maxX - bb.minX >= bb.maxY - bb.minY;
  // Local frame: ridge along u (x), span along v (z)
  const Lw = alongX ? bb.maxX - bb.minX : bb.maxY - bb.minY;
  const Sw = alongX ? bb.maxY - bb.minY : bb.maxX - bb.minX;
  const L = Lw + ov * 2, S = Sw + ov * 2;
  const tan = Math.tan(pitch);
  const rise = (S / 2) * tan;
  const hip = kind === 'hip' ? S / 2 : 0;
  const u0 = -L / 2, u1 = L / 2, v0 = -S / 2, v1 = S / 2;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const ridgeA = V(Math.min(0, u0 + hip), rise, 0), ridgeB = V(Math.max(0, u1 - hip), rise, 0);
  const c00 = V(u0, 0, v0), c10 = V(u1, 0, v0), c11 = V(u1, 0, v1), c01 = V(u0, 0, v1);
  const slopes: THREE.Vector3[][] = [[c00, ridgeA, ridgeB], [c00, ridgeB, c10], [c01, c11, ridgeB], [c01, ridgeB, ridgeA]];
  if (kind === 'hip') slopes.push([c00, c01, ridgeA], [c10, ridgeB, c11]);
  const roof = new THREE.Mesh(trisGeometry(slopes), roofMat);
  roof.castShadow = true; roof.receiveShadow = true;
  g.add(roof);
  // underside (soffit)
  const under = new THREE.Mesh(trisGeometry(slopes.map((t) => t.map((p) => p.clone().add(V(0, -0.1, 0))))), mat('#ece9e4', 0.9));
  (under.material as THREE.Material).side = THREE.DoubleSide;
  g.add(under);
  if (kind === 'gable') {
    // gable triangles flush with the end walls; the wall top sits at y = ov * tan locally
    const ue = Lw / 2, ve = Sw / 2, y0 = ov * tan;
    const ends: THREE.Vector3[][] = [
      [V(-ue, y0, -ve), V(-ue, y0, ve), V(-ue, rise, 0)],
      [V(ue, y0, -ve), V(ue, rise, 0), V(ue, y0, ve)],
    ];
    const endMat = gableMat.clone();
    endMat.side = THREE.DoubleSide;
    const endMesh = new THREE.Mesh(trisGeometry(ends, false), endMat);
    endMesh.castShadow = true;
    g.add(endMesh);
  }
  g.position.set((bb.minX + bb.maxX) / 2, top - ov * tan, (bb.minY + bb.maxY) / 2);
  if (!alongX) g.rotation.y = Math.PI / 2;
  return g;
}

function trisGeometry(tris: THREE.Vector3[][], orientUp = true): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [];
  for (const t of tris) {
    // ensure upward/outward normal: compute and flip if pointing down
    const n = new THREE.Vector3().subVectors(t[1], t[0]).cross(new THREE.Vector3().subVectors(t[2], t[0]));
    const tri = orientUp && n.y < -1e-6 ? [t[0], t[2], t[1]] : t;
    for (const p of tri) {
      pos.push(p.x, p.y, p.z);
      uv.push(orientUp ? p.x : p.z, orientUp ? p.z : p.y);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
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
