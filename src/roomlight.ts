// Light in the rooms of the 3D views: what roomlight-trace.ts works out is handed to three.js as a light probe grid,
// which every material in the home then reads, and the shiny ones reflect the room itself instead of the sky.
// Outside the home (seen through a window) things keep the light of the sky.

import * as THREE from 'three';
import { VOXEL, type Cloud, type Lamp, type TraceJob, type V3 } from './roomlight-trace';

// ---------------------------------------------------------------- shaders

/** The rooms' light replaces the even light of the sky, where three.js would add the two; reflections are bent to the
 *  walls of the room. The first grid only holds the outline of that room and how far to keep off the
 *  walls; the last one is the light. */
export function patchShaders() {
  const C = THREE.ShaderChunk as Record<string, string>;
  if (C.lights_fragment_begin.includes('HOME_LIGHT')) return;
  const swap = (chunk: string, from: string, to: string) => {
    if (!C[chunk].includes(from)) { console.warn(`three.js changed: ${chunk} has no "${from.slice(0, 40)}"`); return; }
    C[chunk] = C[chunk].replace(from, to);
  };
  const begin = C.lights_fragment_begin, at = begin.indexOf('#if NUM_LIGHT_PROBE_GRIDS > 0'), end = begin.indexOf('#if defined( RE_IndirectSpecular )');
  if (at < 0 || end < 0) { console.warn('three.js changed: no light probe grids'); return; }
  C.lights_fragment_begin = `${begin.slice(0, at)}
	bool HOME_LIGHT = false;
	#if NUM_LIGHT_PROBE_GRIDS > 1 && ! defined( HOME_NONE )
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ 1 ], probesMax[ 1 ], probesResolution[ 1 ] ) ) {
			HOME_LIGHT = true;
			// next to a wall the light is read further into the room, clear of what is on the other side
			vec3 probeAt = ( probeWorldPos + probeWorldNormal * ( probesMax[ 1 ] - probesMin[ 1 ] ) / probesResolution[ 1 ] * 0.5 - probesMin[ 1 ] ) / ( probesMax[ 1 ] - probesMin[ 1 ] );
			probeWorldPos.xz += texture( probesSH[ 0 ], vec3( probeAt.xz, 0.5 ) ).xy;
			irradiance = getLightProbeGridIrradiance( probesSH[ 1 ], probesMin[ 1 ], probesMax[ 1 ], probesResolution[ 1 ], probeWorldPos, probeWorldNormal );
		}
	#endif

#endif

${begin.slice(end)}`;
  swap('lights_fragment_maps', 'iblIrradiance += getIBLIrradiance( geometryNormal );', 'if ( ! HOME_LIGHT ) iblIrradiance += getIBLIrradiance( geometryNormal ) * HOME_OUTSIDE;');
  // the grid's uniforms are needed a little earlier than three.js puts them
  const pars = C.lightprobes_pars_fragment;
  C.lightprobes_pars_fragment = `#ifndef HOME_PARS\n#define HOME_PARS\n${pars}\n#endif`;
  C.envmap_physical_pars_fragment = `#include <lightprobes_pars_fragment>
#if NUM_LIGHT_PROBE_GRIDS > 1 && ! defined( HOME_NONE )
	#define HOME_OUTSIDE 0.0
#else
	#define HOME_OUTSIDE 1.0
#endif
#if NUM_LIGHT_PROBE_GRIDS > 1 && ! defined( HOME_NONE ) && defined( STANDARD )
	// a reflection seen from here ends on a wall of the room; the picture of it was taken in the middle
	vec3 homeBend( vec3 dir ) {
		vec3 at = ( ( vec4( - vViewPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 lo = probesMin[ 0 ], hi = probesMax[ 0 ];
		if ( any( lessThan( at, lo - 0.05 ) ) || any( greaterThan( at, hi + 0.05 ) ) ) return dir;
		vec3 t = max( ( hi - at ) / dir, ( lo - at ) / dir );
		return at + dir * max( 0.0, min( min( t.x, t.y ), t.z ) ) - ( lo + hi ) * 0.5;
	}
#else
	#define homeBend( d ) d
#endif
${C.envmap_physical_pars_fragment}`;
  swap('envmap_physical_pars_fragment', 'envMapRotation * reflectVec, roughnessToMip', 'envMapRotation * homeBend( reflectVec ), roughnessToMip');
}

// ---------------------------------------------------------------- what is in the home, as points

const tone = new WeakMap<object, THREE.Color>();
/** The average colour of a picture (linear), once it has loaded. */
function average(t: THREE.Texture | null): THREE.Color | null {
  const img = t?.image as CanvasImageSource | undefined;
  if (!img) return null;
  let c = tone.get(img as object);
  if (!c) {
    const k = document.createElement('canvas'), n = 16; k.width = k.height = n;
    const g = k.getContext('2d', { willReadFrequently: true })!;
    c = new THREE.Color(1, 1, 1);
    try {
      g.drawImage(img, 0, 0, n, n);
      const d = g.getImageData(0, 0, n, n).data, q = new THREE.Color(); c.setRGB(0, 0, 0);
      for (let i = 0; i < d.length; i += 4) c.add(q.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace));
      c.multiplyScalar(4 / d.length);
    } catch { return null; }
    tone.set(img as object, c);
  }
  return c;
}

interface Points { pts: Float32Array; area: number }
/** Points all over a shape, close enough together to leave no voxel out; kept with the shape. */
function pointsOf(g: THREE.BufferGeometry): Points {
  if (g.userData.points) return g.userData.points as Points;
  const p = g.getAttribute('position').array as Float32Array, idx = g.index?.array, n = idx ? idx.length : p.length / 3, s = VOXEL * 0.6;
  const out: number[] = [], seen = new Set<number>();
  let area = 0;
  const put = (x: number, y: number, z: number) => {
    const key = (Math.floor(x / s) + 4096) + 8192 * ((Math.floor(y / s) + 4096) + 8192 * (Math.floor(z / s) + 4096));
    if (!seen.has(key)) { seen.add(key); out.push(x, y, z); }
  };
  for (let t = 0; t < n; t += 3) {
    const a = (idx ? idx[t] : t) * 3, b = (idx ? idx[t + 1] : t + 1) * 3, c = (idx ? idx[t + 2] : t + 2) * 3;
    const ax = p[a], ay = p[a + 1], az = p[a + 2], ux = p[b] - ax, uy = p[b + 1] - ay, uz = p[b + 2] - az, vx = p[c] - ax, vy = p[c + 1] - ay, vz = p[c + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    area += Math.sqrt(nx * nx + ny * ny + nz * nz) / 2;
    const i1 = Math.ceil(Math.hypot(ux, uy, uz) / s), j1 = Math.ceil(Math.hypot(vx, vy, vz) / s);
    if (i1 <= 1 && j1 <= 1) { put(ax + (ux + vx) / 3, ay + (uy + vy) / 3, az + (uz + vz) / 3); continue; }
    for (let i = 0; i <= i1; i++) for (let j = 0; j <= Math.ceil(j1 * (1 - i / i1)); j++) {
      let u = i / i1, v = j / j1; if (u + v > 1) v = 1 - u; if (v < 0) u = v = 0;
      put(ax + ux * u + vx * v, ay + uy * u + vy * v, az + uz * u + vz * v);
    }
  }
  return (g.userData.points = { pts: new Float32Array(out), area });
}

/** Everything that stops or gives light under `root`. */
export function survey(root: THREE.Object3D, lampPower: number): { clouds: Cloud[]; lamps: Lamp[] } {
  const clouds: Cloud[] = [], lamps: Lamp[] = [], v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  const walk = (o: THREE.Object3D, loose: boolean) => {
    if (!o.visible || o.userData.helper) return;
    loose ||= !!o.userData.loose;
    const mesh = o as THREE.Mesh, m = mesh.material as THREE.MeshStandardMaterial;
    if (mesh.isMesh && m && !Array.isArray(m) && !(m.transparent && !o.userData.lid)) {
      const { pts, area } = pointsOf(mesh.geometry), c = new THREE.Color(1, 1, 1), avg = average(m.map);
      if (m.color) c.copy(m.color);
      if (avg) c.multiply(avg);
      const lamp = !!m.userData.lamp || !!o.userData.lamp, cap = (x: number) => Math.max(0.02, Math.min(0.88, x));
      const e = mesh.matrixWorld.elements;
      clouds.push({ pts, m: Array.from(e), rgb: [cap(c.r), cap(c.g), cap(c.b)], lamp, loose });
      if (lamp && lampPower > 0) {
        // one light for each half metre or so of it (a strip under a row of cabinets is many)
        const cells = new Map<string, { s: THREE.Vector3; n: number; r: number; first: THREE.Vector3 }>();
        for (let i = 0; i < pts.length; i += 3) {
          v.set(pts[i], pts[i + 1], pts[i + 2]).applyMatrix4(mesh.matrixWorld);
          let q: { s: THREE.Vector3; n: number; r: number; first: THREE.Vector3 } | undefined;
          for (const k of cells.values()) if (k.first.distanceToSquared(v) < 0.2) { q = k; break; }
          if (!q) cells.set(`${cells.size}`, (q = { s: new THREE.Vector3(), n: 0, r: 0, first: v.clone() }));
          q.s.add(v); q.n++; q.r = Math.max(q.r, q.first.distanceTo(v));
        }
        const power = (o.userData.lamp ? 1.5 : Math.min(0.55, 0.1 + area * 1.4)) * lampPower;
        for (const q of cells.values()) {
          const share = (q.n / (pts.length / 3)) * power, at = q.s.divideScalar(q.n);
          lamps.push({ at: [at.x, at.y - (o.userData.lamp ? 0.06 : 0), at.z], rgb: [share, share * 0.7, share * 0.42], r: Math.min(0.3, q.r + 0.08) });
        }
      }
    }
    for (const c of o.children) walk(c, loose);
  };
  walk(root, false);
  lamps.sort((a, b) => b.rgb[0] - a.rgb[0]);
  return { clouds, lamps: lamps.slice(0, 48) };
}

// ---------------------------------------------------------------- the light itself

/** What three.js takes for a light probe grid. */
class Grid extends THREE.Light {
  readonly isLightProbeGrid = true;
  boundingBox = new THREE.Box3();
  resolution = new THREE.Vector3(1, 1, 1);
  texture: THREE.Data3DTexture | null = null;
  constructor(public priority: number) { super(0xffffff, 1); this.name = 'home-light'; }
}
const gridTexture = (data: Float32Array, x: number, y: number, z: number) => {
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.max(-60000, Math.min(60000, data[i])));
  const t = new THREE.Data3DTexture(half, x, y, 7 * (z + 2));
  t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
};

/** How far to keep off the walls, over the floor of the home. */
const awayTexture = (d: Float32Array, w: number, h: number) => {
  const half = new Uint16Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { half[i * 4] = THREE.DataUtils.toHalfFloat(d[i * 2]); half[i * 4 + 1] = THREE.DataUtils.toHalfFloat(d[i * 2 + 1]); }
  const t = new THREE.Data3DTexture(half, w, h, 1);
  t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
};

/** The most points the light is worked out at. */
const POINTS = 5000;
export interface Surroundings { sun: TraceJob['sun']; sky: TraceJob['sky']; rooms: TraceJob['rooms']; slopes?: TraceJob['slopes']; adapt: number; target: number; lampPower: number }

export class RoomLight {
  readonly group = new THREE.Group();
  private room = new Grid(-1);
  private light = new Grid(0);
  private worker: Worker | null = null;
  private busy = false;
  private next: TraceJob | null = null;
  private id = 0;
  private key = '';
  /** The light on screen is the finished one. */
  ready = false;
  private waiting: (() => void)[] = [];

  /** `changed` is told when better light has come in. */
  constructor(private changed: (done: boolean) => void) {
    patchShaders();
    this.group.add(this.room, this.light);
    this.even();
  }

  /** Even light, for as long as there is nothing better. */
  private even() {
    const d = new Float32Array(4 * 7 * 3); for (let z = 0; z < 3; z++) d.set([2.6, 2.5, 2.35, 0], z * 4);
    this.set(d, [1, 1, 1], new Float32Array(2), [1, 1]);
  }
  private set(data: Float32Array, res: V3, away: Float32Array, across: [number, number]) {
    this.light.texture?.dispose(); this.room.texture?.dispose();
    this.light.texture = gridTexture(data, ...res); this.room.texture = awayTexture(away, ...across);
    this.light.resolution.set(...res);
  }

  /** The room whose walls are seen in shiny things. */
  setRoom(b: THREE.Box3) { this.room.boundingBox.copy(b); }
  get box() { return this.light.boundingBox; }

  /** Works out the light for what stands under `root` inside `box`, unless nothing has changed since the last time.
   *  `keep`: what is shown stays as it is until the new light is there. */
  update(root: THREE.Object3D, box: THREE.Box3, s: Surroundings, key: string, keep = false) {
    if (key === this.key) return;
    const first = !this.light.boundingBox.equals(box);
    this.key = key;
    this.ready = false;
    if (first && !keep) { this.even(); this.light.boundingBox.copy(box); }
    const size = box.getSize(new THREE.Vector3());
    const h = Math.max(0.3, Math.cbrt((size.x * size.y * size.z) / POINTS));
    const res = [size.x, size.y, size.z].map((v) => Math.max(2, Math.round(v / h))) as V3;
    this.next = { id: ++this.id, min: box.min.toArray(), max: box.max.toArray(), res, ...survey(root, s.lampPower), sun: s.sun, sky: s.sky, rooms: s.rooms, slopes: s.slopes, adapt: s.adapt, target: s.target };
    this.start();
  }
  private start() {
    if (this.busy || !this.next) return;
    const job = this.next; this.next = null; this.busy = true;
    if (!this.worker) {
      try { this.worker = new Worker(new URL('./roomlight-worker.ts', import.meta.url), { type: 'module' }); } catch (e) { console.warn('No room light', e); this.finish(); return; }
      this.worker.onerror = (e) => { console.warn('Room light failed', e.message); this.busy = false; this.finish(); };
    }
    this.worker.onmessage = ({ data }: MessageEvent<{ id: number; grid: Float32Array; away: Float32Array; across: [number, number]; done: boolean }>) => {
      if (data.done) this.busy = false;
      if (data.id === this.id) {
        this.light.boundingBox.min.fromArray(job.min); this.light.boundingBox.max.fromArray(job.max);
        this.set(data.grid, job.res, data.away, data.across);
        this.ready = data.done;
        this.changed(data.done);
        if (data.done) this.finish();
      }
      if (data.done) this.start();
    };
    this.worker.postMessage(job);
  }
  private finish() { this.ready = true; for (const f of this.waiting.splice(0)) f(); }
  /** Resolves when the light is finished. */
  settled(): Promise<void> { return this.ready ? Promise.resolve() : new Promise((r) => this.waiting.push(r)); }
}
