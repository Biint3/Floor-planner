// Photo-like top views for the plan: each piece's 3D model is rendered straight from above under soft
// light, once per look, and kept as a picture (in memory and in IndexedDB). The plan and the catalogue
// leave a piece's place empty until its picture is ready; the drawn symbol is for pieces that get no picture
// (and for browsers without WebGL).

import * as THREE from 'three';
import { DEF } from './furniture';
import type { Furniture } from './model';
import { fittedModel, modelInfo, modelsRead } from './models';
import { myItem } from './myitems';
import { isBike, specFor } from './bikes';
import { whenShapes } from './furn/bike-parts';
import { pbrReady } from './pbr';
import { baseKind } from './shops';
import { buildModel, pieceKey } from './three-furniture';
import { isTvStand } from './tvstand';
import { isUpper } from './units';
import { isBeam, isFloorArea } from './structure';

/** Raise when models, materials or the light below change, so stored pictures are made again. */
const REV = import.meta.env.DEV ? `dev${Date.now()}` : '9';
const SAMPLES = 16;
const H = 2.5;

interface Box { x: number; y: number; w: number; h: number }
interface Pic { box: Box; img: Blob; sbox: Box; shadow: Blob }
export interface Sprite { id: number; box: Box; sbox: Box; w: number; d: number }

const ready = new Map<string, Sprite>();
/** The last picture of an item, shown stretched while a new one is being made. */
const last = new Map<string, Sprite>();
interface Job { key: string; f: Furniture; quarter: number; small: boolean; front?: boolean }
const queue = new Map<string, Job>();
const failed = new Set<string>();
/** Looked for in the browser's storage: what is not `ready` by then has to be made. */
const missing = new Set<string>();
let modelsKnown = false;
let listener: (() => void) | null = null, busy = false, dead = false, nextId = 1;

/** Called when new pictures are ready. */
export const onSprites = (fn: () => void) => { listener = fn; };
/** True when nothing is waiting to be drawn (used by the screenshot checks). */
export const spritesIdle = () => !busy && !queue.size;

/** Photo items have no model to look at from above: they keep their picture symbol. */
function drawable(f: Furniture, front = false): boolean {
  // wall cabinets stay an outline, so the worktop under them can be seen
  if (isUpper(f.kind)) return false;
  if (isFloorArea(f.kind)) return false; // drawn with the pattern of its floor
  if (isBeam(f.kind) && !front) return false; // over everything: in the plan only its outline
  const it = myItem(f.kind);
  if (!f.kind.startsWith('c-')) return f.kind in DEF;
  return !!it && (!!(it.like && DEF[it.like]) || !!modelInfo(f.kind));
}

const quarterOf = (f: Furniture) => ((Math.round(f.rot / 90) % 4) + 4) % 4;
const keyOf = (f: Furniture, o: { small?: boolean; front?: boolean }) => `${pieceKey(f, 0, true)}|${quarterOf(f)}${o.small ? '|s' : ''}${o.front ? '|f' : ''}${f.mirrored ? '|m' : ''}`;

const SHOWN = /^(bookshelf|cube-shelf|shelf-system|open-shelf|trolley|plant|floor-lamp|secretary)/;
/** Pieces that say little from above (lamps, shelves, plants, what hangs on a wall): the catalogue shows them from the front. */
export function facesFront(kind: string): boolean {
  const d = DEF[kind];
  return !!d && !isUpper(kind) && (!!d.wall || !!d.ceiling || !!d.onTop || d.cat === 'Lighting' || SHOWN.test(baseKind(kind)) || isTvStand(kind));
}

// which pieces have a 3D file of their own is read at start-up: no pictures are asked for before that
void modelsRead.then(() => { modelsKnown = true; listener?.(); });

/** The picture of this item is on its way: leave its place empty rather than draw the symbol first. */
export function spriteComing(f: Furniture, o: { small?: boolean; front?: boolean } = {}): boolean {
  if (dead || !drawable(f, o.front)) return false;
  return !modelsKnown || !failed.has(keyOf(f, o));
}

/** The picture of an item turned by `f.rot`, or null (and it is queued, unless `peek`) when there is none yet. */
export function sprite(f: Furniture, o: { small?: boolean; front?: boolean; peek?: boolean } = {}): Sprite | null {
  if (dead || !modelsKnown || !drawable(f, o.front)) return null;
  const quarter = quarterOf(f), key = keyOf(f, o);
  const s = ready.get(key), who = o.small ? key : f.id;
  if (s) { last.set(who, s); queue.delete(who); return s; }
  if (!failed.has(key) && !o.peek) { queue.set(who, { key, f: { ...f }, quarter, small: !!o.small, front: o.front }); void run(); }
  return last.get(who) ?? null;
}

const n4 = (v: number) => +v.toFixed(4);
const use = (id: string, s: Sprite, w: number, d: number) => {
  const kx = w / s.w, kd = d / s.d;
  return `<use href="#${id}"${Math.abs(kx - 1) + Math.abs(kd - 1) > 1e-3 ? ` transform="scale(${n4(kx)} ${n4(kd)})"` : ''}/>`;
};
export const spriteSvg = (s: Sprite, w: number, d: number) => use(`sp${s.id}`, s, w, d);
export const spriteShadowSvg = (s: Sprite, w: number, d: number) => use(`sh${s.id}`, s, w, d);

async function register(job: Job, p: Pic) {
  const s: Sprite = { id: nextId++, box: p.box, sbox: p.sbox, w: job.f.w, d: job.f.d };
  const defs = document.querySelector('#shared-defs defs');
  if (!defs) return;
  // decoded first, so the picture is there in the same frame as the piece
  const urls = await Promise.all([p.img, p.shadow].map(async (b) => { const i = new Image(); i.src = URL.createObjectURL(b); await i.decode().catch(() => {}); return i.src; }));
  for (const [id, b, href] of [['sp', p.box, urls[0]], ['sh', p.sbox, urls[1]]] as const) {
    const i = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    i.id = id + s.id;
    for (const [k, v] of Object.entries({ href, x: b.x, y: b.y, width: b.w, height: b.h, preserveAspectRatio: 'none' })) i.setAttribute(k, String(v));
    defs.append(i);
  }
  ready.set(job.key, s);
}

/** Queued pictures that have not been looked for in the browser's storage yet, one job per picture. */
const unchecked = () => [...new Map([...queue.values()].filter((j) => !ready.has(j.key) && !missing.has(j.key)).map((j) => [j.key, j])).values()];

/** Every picture kept from an earlier visit is in place; the ones left have to be made. */
export async function storedSpritesReady() { await modelsRead; while (unchecked().length) await new Promise((r) => setTimeout(r, 10)); }

async function run() {
  if (busy) return;
  busy = true;
  await new Promise((r) => setTimeout(r)); // let one render ask for all its pieces
  let shown = performance.now();
  try {
    while (queue.size) {
      // everything kept from earlier visits at once, so a known plan appears whole
      const look = unchecked();
      if (look.length) {
        await Promise.all(look.map(async (job) => { const p = await load(job.key).catch(() => null); missing.add(job.key); if (p) await register(job, p); }));
        listener?.(); shown = performance.now();
        continue;
      }
      // then make the missing ones: the plan first, then the catalogue
      const [who, job] = [...queue].find(([, j]) => !j.small) ?? queue.entries().next().value!;
      queue.delete(who);
      if (ready.has(job.key)) continue;
      try {
        const pic = await studio.shoot(job);
        if (pic) { await register(job, pic); void save(job.key, pic); } else failed.add(job.key);
      } catch (e) {
        console.warn('No top view for', job.f.kind, e);
        failed.add(job.key);
        if (!studio.works) { dead = true; queue.clear(); }
      }
      if (performance.now() - shown > 250 || !queue.size) { listener?.(); shown = performance.now(); }
      await new Promise((r) => setTimeout(r));
    }
  } finally { busy = false; studio.rest(); listener?.(); }
}

/** Everything asked for is ready (or failed). */
export async function spritesReady(ms = 15000) { const t = performance.now(); while (!spritesIdle() && performance.now() - t < ms) await new Promise((r) => setTimeout(r, 60)); }

/** A custom model arrived or changed: pictures that failed or used the old one are made again. */
export function spritesChanged() { failed.clear(); }

// ---------------------------------------------------------------- the photo studio

/** Low-discrepancy numbers for spreading light directions evenly. */
const halton = (i: number, b: number) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };

class Studio {
  works = true;
  private r: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private sky = new THREE.DirectionalLight('#eef3ff', 1.5);
  private sun = new THREE.DirectionalLight('#fff0dc', 1.7);
  private floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 1 }));
  private cam = new THREE.OrthographicCamera();
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private add = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, k: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 u; void main(){ gl_FragColor = texture2D(t, u) * k; }',
  });
  private out = new THREE.ShaderMaterial({
    uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D t; varying vec2 u;
      void main(){ vec4 c = texture2D(t, u); gl_FragColor = vec4(c.rgb / max(c.a, 1e-4), c.a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb *= gl_FragColor.a; }`,
  });
  private timer = 0;

  private open(): THREE.WebGLRenderer {
    clearTimeout(this.timer);
    if (this.r) return this.r;
    let r: THREE.WebGLRenderer;
    try { r = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' }); } catch (e) { this.works = false; throw e; }
    this.r = r;
    r.setClearColor(0, 0);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.2;
    r.autoClear = false;
    // a pale room with a window on one side and a dimmer ceiling, so glass and steel do not blow out from above
    const room = new THREE.Scene(), dome = new THREE.SphereGeometry(5, 32, 24), pos = dome.getAttribute('position'), col: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 5, x = pos.getX(i) / 5, z = pos.getZ(i) / 5;
      const v = (y > 0 ? 0.95 - 0.62 * y ** 1.5 : 0.62 + 0.3 * (1 + y)) + Math.max(0, -x * 0.8 - z * 0.5) ** 3 * 3 * (1 - Math.abs(y - 0.3));
      col.push(v, v * 0.985, v * 0.96);
    }
    dome.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    room.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(room, 0.02).texture;
    this.scene.environmentIntensity = 0.62;
    pm.dispose();
    for (const l of [this.sun, this.sky]) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.006; l.shadow.radius = 1.5; this.scene.add(l, l.target); }
    this.floor.receiveShadow = true;
    this.quad.frustumCulled = false;
    return r;
  }

  /** Done for now: give the graphics memory back after a while. */
  rest() {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      if (!this.r) return;
      for (const l of [this.sun, this.sky]) { l.shadow.map?.dispose(); l.shadow.map = null; }
      this.scene.environment?.dispose(); this.scene.environment = null;
      this.r.dispose(); this.r.forceContextLoss(); this.r = null;
    }, 8000);
  }

  private aim(l: THREE.DirectionalLight, dir: THREE.Vector3, o: THREE.Vector3, R: number) {
    l.position.copy(o).addScaledVector(dir, R * 2); l.target.position.copy(o); l.target.updateMatrixWorld();
    const c = l.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = R * 0.5; c.far = R * 4; c.updateProjectionMatrix();
  }

  async shoot(job: Job): Promise<Pic | null> {
    const { f } = job;
    if (isBike(f.kind) && specFor(f.kind, f.bikeId).look) await whenShapes();
    let m = buildModel({ ...f, x: 0, y: 0, rot: 0 }, H, true);
    if (modelInfo(f.kind) && !fittedModel(f.kind, f.w, f.d, DEF[f.kind]?.h ?? 0.8)) {
      // a custom 3D file that is still being read
      await new Promise((r) => setTimeout(r, 1500));
      if (!fittedModel(f.kind, f.w, f.d, 1)) return null;
      return this.shoot(job);
    }
    const r = this.open();
    await pbrReady();
    if (job.front) {
      // laid on its back and turned a little, so the camera above sees its front
      const turned = new THREE.Group().add(m), laid = new THREE.Group().add(turned);
      turned.rotation.y = -0.42; laid.rotation.x = -Math.PI / 2 + 0.3;
      laid.updateMatrixWorld(true);
      laid.position.y = -new THREE.Box3().setFromObject(laid).min.y;
      m = laid;
    }
    m.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(m), o = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3());
    if (bb.isEmpty()) return null;
    this.scene.add(m);
    const turn = (job.quarter * Math.PI) / 2, N = SAMPLES;
    const dirs = [...Array(N).keys()].map((i) => {
      const a = halton(i + 1, 2) * Math.PI * 2, u = halton(i + 1, 3), sin = Math.sqrt(u) * 0.93; // light from all over the ceiling
      const b = -2.35 + (halton(i + 1, 5) - 0.5) * 0.5, e = 0.95 + (halton(i + 1, 7) - 0.5) * 0.3; // and from the top left of the sheet
      const up = new THREE.Vector3(0, 1, 0);
      return {
        sky: new THREE.Vector3(Math.cos(a) * sin, Math.sqrt(1 - sin * sin), Math.sin(a) * sin),
        sun: new THREE.Vector3(Math.cos(b) * Math.cos(e), Math.sin(e), Math.sin(b) * Math.cos(e)).applyAxisAngle(up, turn),
      };
    });
    try {
      // the piece itself
      const pad = 0.012, box: Box = { x: bb.min.x - pad, y: bb.min.z - pad, w: s.x + 2 * pad, h: s.z + 2 * pad };
      const R = s.length() / 2 + 0.05, most = job.small ? 220 : 1100, ppm = Math.min(job.small ? 400 : Math.max(230, Math.min(520, 420 / Math.max(box.w, box.h))), most / Math.max(box.w, box.h));
      this.floor.removeFromParent();
      const img = await this.expose(r, box, ppm, bb.max.y + 1, 0.5, N, (i) => { this.aim(this.sky, dirs[i].sky, o, R); this.aim(this.sun, dirs[i].sun, o, R); });
      // its soft shadow on the floor: the model is pressed flat so tall pieces do not throw it far
      const k = Math.min(0.55, 0.42 / Math.max(bb.max.y, 0.01)), low = Math.max(0, bb.min.y * k - 0.1);
      m.scale.y *= k; m.position.y = 0.004 - low; m.updateMatrixWorld(true);
      if (job.front) m.visible = false; else this.scene.add(this.floor);
      const g = 0.34, sbox: Box = { x: bb.min.x - g, y: bb.min.z - g, w: s.x + 2 * g, h: s.z + 2 * g }, oo = new THREE.Vector3(o.x, 0.2, o.z), RR = Math.hypot(sbox.w, sbox.h, 0.5) / 2 + 0.1;
      this.sky.visible = false;
      const shadow = await this.expose(r, sbox, Math.min(90, 420 / Math.max(sbox.w, sbox.h)), 1, 0.9995, N, (i) => this.aim(this.sun, i % 5 < 2 ? dirs[i].sun : dirs[i].sky, oo, RR));
      this.sky.visible = true;
      return { box, img, sbox, shadow };
    } finally {
      m.removeFromParent();
      // custom models are cloned with their own geometry; built pieces share theirs
      m.traverse((x) => { const h = x as THREE.Mesh; if (h.geometry && !h.geometry.userData.shared) h.geometry.dispose(); });
    }
  }

  /** Average of `n` renders of the scene from above, each under its own light. */
  private async expose(r: THREE.WebGLRenderer, b: Box, ppm: number, top: number, near: number, n: number, light: (i: number) => void): Promise<Blob> {
    const w = Math.max(8, Math.round(b.w * ppm)), h = Math.max(8, Math.round(b.h * ppm)), opt = { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter };
    const one = new THREE.WebGLRenderTarget(w, h, { ...opt, samples: 4 }), sum = new THREE.WebGLRenderTarget(w, h, { ...opt, depthBuffer: false });
    const c = this.cam;
    c.left = -b.w / 2; c.right = b.w / 2; c.top = b.h / 2; c.bottom = -b.h / 2; c.near = near; c.far = top + 1;
    c.position.set(b.x + b.w / 2, top, b.y + b.h / 2); c.up.set(0, 0, -1); c.lookAt(c.position.x, 0, c.position.z);
    r.setRenderTarget(sum); r.clear();
    this.add.uniforms.t.value = one.texture; this.add.uniforms.k.value = 1 / n;
    for (let i = 0; i < n; i++) {
      light(i);
      c.setViewOffset(w, h, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, w, h);
      r.setRenderTarget(one); r.clear(); r.render(this.scene, c);
      this.quad.material = this.add;
      r.setRenderTarget(sum); r.render(this.quad, this.flat);
    }
    c.clearViewOffset();
    r.setRenderTarget(null); r.setPixelRatio(1); r.setSize(w, h, false); r.clear();
    this.out.uniforms.t.value = sum.texture; this.quad.material = this.out;
    r.render(this.quad, this.flat);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d')!.drawImage(r.domElement, 0, 0);
    one.dispose(); sum.dispose();
    const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/webp', 0.9));
    if (!blob) throw new Error('no picture');
    return blob;
  }
}
const studio = new Studio();

// ---------------------------------------------------------------- kept between visits

let dbp: Promise<IDBDatabase | null> | null = null;
function db(): Promise<IDBDatabase | null> {
  return dbp ??= new Promise((ok) => {
    try {
      const q = indexedDB.open('fp-topviews', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('p');
      q.onsuccess = () => {
        // start afresh when the look changed, or when a lot has piled up
        const s = q.result.transaction('p', 'readwrite').objectStore('p'), rev = s.get('rev'), n = s.count();
        n.onsuccess = () => { if (rev.result !== REV || n.result > 900) { s.clear(); s.put(REV, 'rev'); } ok(q.result); };
        n.onerror = () => ok(null);
      };
      q.onerror = q.onblocked = () => ok(null);
    } catch { ok(null); }
  });
}
async function load(key: string): Promise<Pic | null> {
  const d = await db();
  return d ? new Promise((ok) => { const q = d.transaction('p').objectStore('p').get(key); q.onsuccess = () => ok((q.result as Pic | undefined) ?? null); q.onerror = () => ok(null); }) : null;
}
async function save(key: string, p: Pic) {
  try { (await db())?.transaction('p', 'readwrite').objectStore('p').put(p, key); } catch { /* storage full or blocked: made again next time */ }
}
