// Real 3D models (glTF/GLB) that replace the built-in procedural furniture.
// Models are stored per furniture kind in this browser's IndexedDB, so they survive
// reloads and apply to every project. Any .glb works: the Kenney "Furniture Kit"
// (CC0, kenney.nl) is recognised by file name, other files can be assigned per item.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CATALOG } from './furniture';

export interface ModelRec {
  kind: string;
  name: string;
  data: ArrayBuffer;
  /** Extra turn (degrees) when the file's front doesn't face +z. */
  yaw: number;
  added: number;
}

const DB = 'floorplanner-models';
const STORE = 'models';
const meta = new Map<string, { name: string; yaw: number }>();
const templates = new Map<string, THREE.Object3D>();
const loading = new Map<string, Promise<void>>();
const failed = new Set<string>();
let onChange: () => void = () => {};

function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'kind' });
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

let known = false, knownDone!: () => void;
/** Which kinds have a custom model has been read (or the store does not answer): what is drawn before that may change. */
export const modelsRead = new Promise<void>((r) => { knownDone = () => { known = true; r(); }; });
/** Custom models are still being read, so the scene shows built-in ones in their place. */
export const modelsBusy = () => !known || loading.size > 0;

/** Read which kinds have a custom model. Call once at start-up. */
export async function initModels(changed: () => void) {
  onChange = changed;
  setTimeout(knownDone, 1500);
  try {
    const keys = (await tx('readonly', (s) => s.getAllKeys())) as string[];
    for (const k of keys) {
      const rec = (await tx('readonly', (s) => s.get(k))) as ModelRec | undefined;
      if (rec) meta.set(k, { name: rec.name, yaw: rec.yaw });
    }
  } catch (e) {
    console.warn('3D model store unavailable', e);
  }
  knownDone();
  if (meta.size) onChange();
}

export const modelInfo = (kind: string) => meta.get(kind);
export const modelCount = () => meta.size;

async function load(kind: string) {
  const rec = (await tx('readonly', (s) => s.get(kind))) as ModelRec | undefined;
  if (!rec) return;
  const gltf = await new GLTFLoader().parseAsync(rec.data, '');
  const root = gltf.scene;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
  });
  templates.set(kind, root);
}

/**
 * The custom model for a kind, or null. When the model exists but isn't parsed yet,
 * parsing starts and the scene is rebuilt when it is ready.
 */
export function modelTemplate(kind: string): THREE.Object3D | null {
  if (!meta.has(kind) || failed.has(kind)) return null;
  const t = templates.get(kind);
  if (t) return t;
  if (!loading.has(kind)) {
    loading.set(kind, load(kind).then(onChange, (e) => {
      console.warn(`Could not read the 3D model for ${kind}`, e);
      failed.add(kind);
    }).finally(() => loading.delete(kind)));
  }
  return null;
}

/** Something models need that is fetched on first use, under a name of its own: true once it is there. The scene is rebuilt when it comes. */
const fetched = new Set<string>();
export function fetchedOnce(name: string, get: () => Promise<void>): boolean {
  if (fetched.has(name)) return true;
  if (!loading.has(name) && !failed.has(name)) {
    loading.set(name, get().then(() => { fetched.add(name); onChange(); }, (e) => { console.warn(`Could not load ${name}`, e); failed.add(name); }).finally(() => loading.delete(name)));
  }
  return false;
}
/** Resolves when `name` has come, or could not be loaded. */
export const whenFetched = async (name: string): Promise<void> => { await loading.get(name); };

/** A copy of the model, turned by its yaw, scaled to w × h × d and standing on y = 0. */
export function fittedModel(kind: string, w: number, d: number, h: number): THREE.Group | null {
  const tpl = modelTemplate(kind);
  if (!tpl) return null;
  const inner = tpl.clone(true);
  const turn = new THREE.Group();
  turn.add(inner);
  turn.rotation.y = ((meta.get(kind)?.yaw ?? 0) * Math.PI) / 180;
  const holder = new THREE.Group();
  holder.add(turn);
  holder.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(holder);
  const size = bb.getSize(new THREE.Vector3());
  if (size.x < 1e-6 || size.y < 1e-6 || size.z < 1e-6) return null;
  holder.scale.set(w / size.x, h / size.y, d / size.z);
  const c = bb.getCenter(new THREE.Vector3());
  turn.position.set(-c.x, -bb.min.y, -c.z);
  const out = new THREE.Group();
  out.add(holder);
  return out;
}

function checkGlb(buf: ArrayBuffer, name: string) {
  const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
  const isGlb = head[0] === 0x67 && head[1] === 0x6c && head[2] === 0x54 && head[3] === 0x46; // "glTF"
  if (isGlb) return;
  const text = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(buf.byteLength, 200000)));
  if (!text.trimStart().startsWith('{')) throw new Error(`${name} is not a glTF/GLB file`);
  if (/"uri"\s*:\s*"(?!data:)/.test(text)) throw new Error(`${name} refers to separate .bin/texture files; export it as a single .glb instead`);
}

export async function setModel(kind: string, file: File, yaw = 0, notify = true) {
  const data = await file.arrayBuffer();
  checkGlb(data, file.name);
  // Parse once now so a broken file is reported immediately.
  await new GLTFLoader().parseAsync(data, '');
  const rec: ModelRec = { kind, name: file.name, data, yaw, added: Date.now() };
  await tx('readwrite', (s) => s.put(rec));
  meta.set(kind, { name: file.name, yaw });
  templates.delete(kind);
  failed.delete(kind);
  if (notify) onChange();
}

export async function setModelYaw(kind: string, yaw: number) {
  const rec = (await tx('readonly', (s) => s.get(kind))) as ModelRec | undefined;
  if (!rec) return;
  rec.yaw = ((yaw % 360) + 360) % 360;
  await tx('readwrite', (s) => s.put(rec));
  meta.set(kind, { name: rec.name, yaw: rec.yaw });
  onChange();
}

export async function removeModel(kind: string) {
  await tx('readwrite', (s) => s.delete(kind));
  meta.delete(kind);
  templates.delete(kind);
  onChange();
}

export async function clearModels() {
  await tx('readwrite', (s) => s.clear());
  meta.clear();
  templates.clear();
  onChange();
}

// Kenney Furniture Kit file names (without extension), best match first.
const KENNEY: Record<string, string[]> = {
  'sofa': ['loungeSofa', 'loungeDesignSofa', 'loungeSofaLong'],
  'sofa-bed': ['loungeSofaLong', 'loungeSofa'],
  'armchair': ['loungeChair', 'loungeDesignChair', 'loungeChairRelax'],
  'coffee-table': ['tableCoffee', 'tableCoffeeSquare'],
  'coffee-round': ['tableCoffeeGlass', 'sideTable'],
  'rug': ['rugRectangle', 'rugRounded', 'rugSquare'],
  'rug-round': ['rugRound'],
  'tv-unit': ['cabinetTelevision', 'cabinetTelevisionDoors'],
  'bookshelf': ['bookcaseOpen', 'bookcaseClosed'],
  'sideboard': ['bookcaseOpenLow', 'cabinetTelevisionDoors'],
  'floor-lamp': ['lampRoundFloor', 'lampSquareFloor'],
  'pendant': ['lampSquareCeiling', 'lampRoundCeiling'],
  'plant': ['pottedPlant', 'plantSmall1'],
  'dining-table': ['table', 'tableCloth'],
  'dining-round': ['tableRound'],
  'chair': ['chair', 'chairCushion', 'chairModernCushion', 'chairRounded'],
  'dining-bench': ['bench', 'benchCushion'],
  'fridge': ['kitchenFridgeLarge', 'kitchenFridge'],
  'stove': ['kitchenStove', 'kitchenStoveElectric'],
  'stool': ['stoolBar', 'stoolBarSquare'],
  'bed-double': ['bedDouble'],
  'bed-single': ['bedSingle'],
  'bunk-bed': ['bedBunk'],
  'nightstand': ['cabinetBedDrawer', 'cabinetBedDrawerTable', 'sideTableDrawers'],
  'dresser': ['sideTableDrawers', 'cabinetBedDrawer'],
  'desk': ['desk', 'deskCorner'],
  'office-chair': ['chairDesk'],
  'toilet': ['toilet', 'toiletSquare'],
  'vanity': ['bathroomSink', 'bathroomSinkSquare'],
  'shower': ['shower', 'showerRound'],
  'bathtub': ['bathtub'],
  'washer': ['washer'],
  'dryer': ['dryer'],
  'coat-hooks': ['coatRack'],
  'stairs': ['stairs'],
};

const norm = (s: string) => s.toLowerCase().replace(/\.(glb|gltf)$/, '').replace(/[^a-z0-9]/g, '');

/** Which catalogue kinds a file name should replace, best first (rank 0 = best). */
export function kindsForFile(fileName: string): { kind: string; rank: number }[] {
  const base = fileName.split(/[\\/]/).pop() ?? fileName;
  const n = norm(base);
  const out: { kind: string; rank: number }[] = [];
  for (const def of CATALOG) if (norm(def.kind) === n) out.push({ kind: def.kind, rank: -1 });
  for (const [kind, names] of Object.entries(KENNEY)) {
    const i = names.findIndex((x) => norm(x) === n);
    if (i >= 0) out.push({ kind, rank: i });
  }
  return out;
}

/**
 * Import many files at once (e.g. the whole "Models/GLB format" folder of a kit).
 * Returns what was assigned and which files were not used.
 */
export async function importModelFiles(files: File[]): Promise<{ assigned: [string, string][]; unused: string[]; errors: string[] }> {
  const best = new Map<string, { file: File; rank: number }>();
  const used = new Set<File>();
  for (const f of files) {
    if (!/\.(glb|gltf)$/i.test(f.name)) continue;
    for (const { kind, rank } of kindsForFile(f.name)) {
      const cur = best.get(kind);
      if (!cur || rank < cur.rank) best.set(kind, { file: f, rank });
    }
  }
  const assigned: [string, string][] = [];
  const errors: string[] = [];
  for (const [kind, { file }] of best) {
    try {
      await setModel(kind, file, 0, false);
      assigned.push([kind, file.name]);
      used.add(file);
    } catch (e) {
      errors.push(`${file.name}: ${(e as Error).message}`);
    }
  }
  if (assigned.length) onChange();
  const unused = files.filter((f) => !used.has(f)).map((f) => f.name);
  return { assigned, unused, errors };
}
