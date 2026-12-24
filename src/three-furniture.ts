// Puts an item in the room: a real model (GLB) when there is one, a bike, or the built-in piece.

import * as THREE from 'three';
import { isBike, specFor } from './bikes';
import { bake, boxGeo, turnedGeo } from './furn/kit';
import { buildPiece, elevation } from './furn';
import { PLAN } from './furn/piece';
import { DEF, defaultColor } from './furniture';
import { buildMyItem, myItem } from './myitems';
import type { Furniture } from './model';
import { fittedModel, modelInfo } from './models';
import { buildBike, buildBikeGear } from './three-bikes';
import { buildShopItem } from './three-shops';

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, rough = 0.8, metal = 0): THREE.MeshStandardMaterial {
  const k = `${color}|${rough}|${metal}`;
  let m = matCache.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); matCache.set(k, m); }
  return m;
}

/** Block with lightly rounded edges, underside at y. */
export function box(g: THREE.Object3D, w: number, h: number, d: number, m: string | THREE.Material, x = 0, y = 0, z = 0, rough = 0.8, metal = 0) {
  const k = new THREE.Mesh(boxGeo(w, h, d, { r: Math.min(0.004, w / 4, h / 4, d / 4) }), typeof m === 'string' ? mat(m, rough, metal) : m);
  k.position.set(x, y + h / 2, z);
  k.castShadow = true; k.receiveShadow = true;
  g.add(k);
  return k;
}
/** Upright cylinder, underside at y. */
export function cyl(g: THREE.Object3D, rt: number, rb: number, h: number, m: string | THREE.Material, x = 0, y = 0, z = 0, seg = 24, rough = 0.8, metal = 0) {
  const b = Math.min(0.003, h / 4, rt / 3, rb / 3);
  const k = new THREE.Mesh(turnedGeo([[0, -h / 2], [rb - b, -h / 2], [rb, -h / 2 + b], [rt, h / 2 - b], [rt - b, h / 2], [0, h / 2]], Math.max(16, seg)), typeof m === 'string' ? mat(m, rough, metal) : m);
  k.position.set(x, y + h / 2, z);
  k.castShadow = true; k.receiveShadow = true;
  g.add(k);
  return k;
}

/**
 * The 3D object for a furniture item: a real model (GLB) when one has been added
 * for its kind, otherwise the built-in procedural model.
 */
function myItem3D(f: Furniture, h: number, floorHeight: number): THREE.Group | null {
  const it = myItem(f.kind);
  if (it?.like && DEF[it.like]) {
    // drawn as the built-in piece it is, in its own size and colour
    const like: Furniture = { ...f, kind: it.like, color: f.color ?? it.color, mat: f.color ? f.mat : undefined };
    const inner = buildPiece(like, floorHeight);
    inner.position.set(0, 0, 0); inner.rotation.set(0, 0, 0);
    const box = new THREE.Box3().setFromObject(inner);
    const bh = box.max.y - box.min.y;
    if (!PLAN.on && bh > 0.05 && Math.abs(bh - it.h) > 0.02) inner.scale.y = it.h / box.max.y;
    const outer = new THREE.Group();
    outer.add(inner);
    if (DEF[f.kind]?.wall) inner.position.y = elevation(f);
    return outer;
  }
  const g = buildMyItem(f.kind, f.w, f.d, h, f.color ?? defaultColor(f.kind));
  if (g && DEF[f.kind]?.wall) g.position.y = elevation(f);
  if (!g) return null;
  g.userData.keep = true;
  const outer = new THREE.Group();
  outer.add(g);
  return outer;
}

/** Finished pieces by everything that shapes them, so moving a sofa does not model it again. Clones share geometry. */
const made = new Map<string, THREE.Group>();
const KEEP = 160;
/** What a piece looks like depends on this, and on nothing else about the item. */
export function pieceKey(f: Furniture, floorHeight: number, plan = PLAN.on): string {
  const it = myItem(f.kind), m = modelInfo(f.kind);
  return [f.kind, f.w.toFixed(3), f.d.toFixed(3), f.color, f.mat, f.finish, f.accent, f.z, f.mount, f.chairGap, f.down, f.h, f.trim, f.stairs && JSON.stringify(f.stairs), floorHeight, f.bikeId && JSON.stringify(specFor(f.kind, f.bikeId)), it && `${it.like}${it.h}${it.color}`, m && `${m.name}${m.yaw}`, plan].join('|');
}

/** The item's model at the origin (not turned). `plan` builds it as the top view sees it (see PLAN). */
export function buildModel(f: Furniture, floorHeight: number, plan = false): THREE.Group {
  PLAN.on = plan;
  try {
    const def = DEF[f.kind], h = def?.h ?? 0.8, bike = isBike(f.kind) ? specFor(f.kind, f.bikeId) : null;
    // GLB models and photo items are cheap to place and may still be loading: never kept
    const custom = bike ? fittedModel(f.kind, bike.len, bike.bar, bike.h) : fittedModel(f.kind, f.w, f.d, h);
    if (custom) {
      if (bike) return buildBike(f, floorHeight, custom);
      custom.position.y = f.kind === 'bike-hoist' ? floorHeight - h : def?.wall || def?.ceiling || def?.onTop ? elevation(f) : 0;
      return new THREE.Group().add(custom);
    }
    const it = myItem(f.kind);
    if (it && !(it.like && DEF[it.like])) return myItem3D(f, h, floorHeight) ?? buildPiece(f, floorHeight);
    const key = pieceKey(f, floorHeight);
    let g = made.get(key);
    if (g) made.delete(key);
    else {
      g = bake(bike ? buildBike(f, floorHeight) : buildShopItem(f.kind, { w: f.w, d: f.d, h }) ?? buildBikeGear(f, floorHeight) ?? (it ? myItem3D(f, h, floorHeight) : null) ?? buildPiece(f, floorHeight));
      g.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.userData.shared = true; });
      if (made.size >= KEEP) { const [k, old] = made.entries().next().value!; made.delete(k); old.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); }
    }
    made.set(key, g);
    return g.clone(true);
  } finally { PLAN.on = false; }
}

/** Models these items ahead of time, one whenever the page has nothing else to do, so that 3D opens sooner. */
export function modelAhead(items: Furniture[], floorHeight: number, go: () => boolean) {
  const left = items.map((f) => ({ ...f }));
  const next = () => {
    const f = left.pop();
    if (!f || !go()) return;
    try { buildModel(f, floorHeight); } catch (e) { console.warn('Could not model ahead', f.kind, e); }
    requestIdleCallback(next);
  };
  requestIdleCallback(next);
}

/** The 3D object for a furniture item, standing in its place in the room. */
export function buildFurniture(f: Furniture, floorHeight: number): THREE.Group {
  const g = buildModel(f, floorHeight);
  g.position.set(f.x, 0, f.y);
  g.rotation.y = (-f.rot * Math.PI) / 180;
  return g;
}
