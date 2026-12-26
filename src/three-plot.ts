// The plot in the outside view: a click picks the building to work on. The one that is picked, when it is not the home
// itself, has a frame on the ground: drag the building to move it, or the round knob to turn it. While it is held only
// the building moves; the land under it is made level, and cleared, when it is let go.

import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { boxOf, buildingOf, degrees, hasPlot, heightOf, isClear, cornersOf, tidy, toLand } from './buildings';
import { standing, type Building, type Pt } from './model';
import { DOORSTEP } from './terrace';
import { store } from './store';

interface Host {
  canvas: HTMLCanvasElement;
  camera: THREE.Camera;
  controls: OrbitControls;
  /** The outside view is shown. */
  on(): boolean;
  ray(e: { clientX: number; clientY: number }): THREE.Raycaster;
  /** From the plan of the home to the land. */
  land(q: Pt): Pt;
  place(b: Pick<Building, 'id' | 'at' | 'turn'>): THREE.Matrix4;
  redraw(): void;
}
const BLUE = '#2f6fed', RED = '#d64532';

export class PlotEdit {
  private frame: THREE.Group | null = null;
  private hover: { id: string; o: THREE.Object3D } | null = null;
  private stage: THREE.Group | null = null;
  private held: { e: PointerEvent; b: Building; turn: boolean; from: Pt; plane: THREE.Plane; to: { at: Pt; turn: number }; moved: boolean; mid: Pt } | null = null;
  private down: { x: number; y: number; id: string | null | undefined; slack: number } | null = null;

  constructor(private host: Host) {
    const c = host.canvas;
    // ahead of the camera's own handling of the pointer
    c.addEventListener('pointerdown', (e) => this.press(e), { capture: true });
    c.addEventListener('pointermove', (e) => this.move(e), { capture: true });
    c.addEventListener('pointerup', (e) => this.lift(e), { capture: true });
    c.addEventListener('pointercancel', () => this.cancel(), { capture: true });
    c.addEventListener('pointerleave', () => { if (!this.held) this.point(null); });
  }

  /** Frames the building that is picked; `stage` is what it was built in. */
  show(b: Building | null, stage: THREE.Group) {
    this.held = null; this.hover = null; this.frame = null;
    this.stage = stage;
    if (b) stage.add((this.frame = outline(b, BLUE, true)));
  }
  /** The frame is left out of saved pictures. */
  hide(on: boolean) { if (this.frame) this.frame.visible = !on; if (this.hover) this.hover.o.visible = !on; }
  knob(): THREE.Object3D | undefined { return this.frame?.children.find((o) => o.userData.knob); }

  private get many() { return this.host.on() && !store.readOnly && hasPlot(store.whole) && !!standing(store.whole).length; }

  /** The building under the pointer (null: the home), or undefined. */
  private under(e: PointerEvent): string | null | undefined {
    const ray = this.host.ray(e).ray, hits: { id: string | null; d: number }[] = [];
    for (const b of [null, ...standing(store.whole)]) {
      const floors = b ? b.floors : store.whole.floors, box = boxOf(floors), m = b ? this.host.place(b) : new THREE.Matrix4();
      const roof = (b ?? store.whole).roof === 'flat' ? 0.3 : Math.min(box.maxX - box.minX, box.maxY - box.minY) * 0.3;
      const at = ray.clone().applyMatrix4(m.clone().invert()).intersectBox(new THREE.Box3(new THREE.Vector3(box.minX, -0.4, box.minY), new THREE.Vector3(box.maxX, heightOf(floors) + roof, box.maxY)), new THREE.Vector3());
      if (at) hits.push({ id: b?.id ?? null, d: at.applyMatrix4(m).distanceTo(ray.origin) });
    }
    return hits.sort((a, b) => a.d - b.d)[0]?.id;
  }

  private ground(e: { clientX: number; clientY: number }, plane: THREE.Plane): Pt | null {
    const v = this.host.ray(e).ray.intersectPlane(plane, new THREE.Vector3());
    // near the horizon a finger's width is a hundred metres
    return v && v.distanceTo(this.host.camera.position) < 200 ? this.host.land({ x: v.x, y: v.z }) : null;
  }

  private press(e: PointerEvent) {
    if (!this.many) return;
    if (!e.isPrimary) { this.down = null; this.cancel(); return; }
    if (e.button !== 0) return;
    this.point(null);
    const b = store.building, knob = this.knob(), turn = !!b && !!knob && this.host.ray(e).intersectObject(knob, true).length > 0, id = turn ? b!.id : this.under(e);
    this.down = { x: e.clientX, y: e.clientY, id, slack: e.pointerType === 'touch' ? 10 : 4 };
    if (!b || id !== b.id) return;
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, new THREE.Vector3().setFromMatrixPosition(this.host.place(b)).y + (turn ? 0 : 1), 0));
    const from = this.ground(e, plane);
    if (!from) return;
    const box = boxOf(b.floors), mid = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
    this.held = { e, b, turn, from, plane, to: { at: b.at, turn: b.turn }, moved: false, mid };
    this.host.controls.enabled = false;
    this.host.canvas.setPointerCapture(e.pointerId);
    this.host.canvas.style.cursor = 'grabbing';
    e.stopImmediatePropagation();
  }

  private move(e: PointerEvent) {
    const h = this.held;
    if (!h) {
      if (this.many && !e.buttons && e.pointerType !== 'touch') {
        const b = store.building, knob = this.knob(), on = knob && this.host.ray(e).intersectObject(knob, true).length > 0, id = on ? b!.id : this.under(e);
        this.host.canvas.style.cursor = on ? 'grab' : id === undefined ? '' : id !== null && id === b?.id ? 'move' : id === (b?.id ?? null) ? '' : 'pointer';
        this.point(id !== undefined && id !== (b?.id ?? null) ? id : null, id === null && !!b);
      }
      return;
    }
    if (e.pointerId !== h.e.pointerId) return;
    e.stopImmediatePropagation();
    if (!h.moved && Math.hypot(e.clientX - h.e.clientX, e.clientY - h.e.clientY) < (e.pointerType === 'touch' ? 8 : 3)) return;
    const q = this.ground(e, h.plane);
    if (!q) return;
    h.moved = true;
    if (h.turn) {
      const c = toLand(h.b, h.mid), step = e.shiftKey ? 1 : 5, by = ((Math.atan2(q.y - c.y, q.x - c.x) - Math.atan2(h.from.y - c.y, h.from.x - c.x)) * 180) / Math.PI;
      h.to = turnedTo(h.b, Math.round((h.b.turn + by) / step) * step);
    } else h.to = { at: tidy({ x: h.b.at.x + q.x - h.from.x, y: h.b.at.y + q.y - h.from.y }), turn: h.b.turn };
    const now = { ...h.b, ...h.to };
    this.stage?.matrix.copy(this.host.place(now));
    this.stage?.updateMatrixWorld(true);
    const free = isClear(store.whole, cornersOf(boxOf(h.b.floors)).map((p) => toLand(now, p)), h.b.id);
    this.frame?.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (o.userData.tint) m!.color.set(free ? BLUE : RED); });
    this.host.redraw();
  }

  private lift(e: PointerEvent) {
    const h = this.held, d = this.down;
    this.down = null;
    if (h && e.pointerId === h.e.pointerId) {
      this.release();
      e.stopImmediatePropagation();
      if (!h.moved) return;
      store.mutate((p) => { const b = buildingOf(p, h.b.id); if (b) { b.at = h.to.at; b.turn = h.to.turn; } });
      return;
    }
    if (d && d.id !== undefined && d.id !== (store.building?.id ?? null) && this.many && Math.hypot(e.clientX - d.x, e.clientY - d.y) < d.slack) pickBuilding(d.id);
  }

  private release() { this.held = null; this.host.controls.enabled = true; this.host.canvas.style.cursor = ''; }
  private cancel() {
    const h = this.held;
    if (!h) return;
    this.release();
    this.stage?.matrix.copy(this.host.place(h.b));
    this.host.redraw();
  }

  /** A thin frame around the building a click would pick. */
  private point(id: string | null, home = false) {
    const key = home ? 'home' : id ?? '';
    if (key === (this.hover?.id ?? '')) return;
    if (this.hover) { this.hover.o.removeFromParent(); this.hover.o.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); this.hover = null; }
    const b = buildingOf(store.whole, id);
    if (key && this.stage?.parent) {
      const o = new THREE.Group();
      o.add(outline(b ?? store.whole, BLUE, false));
      o.matrixAutoUpdate = false;
      if (b) o.matrix.copy(this.host.place(b));
      this.stage.parent.add(o);
      this.hover = { id: key, o };
    }
    this.host.redraw();
  }
}

/** Go on working on another building (null: the home). */
export function pickBuilding(id: string | null) {
  store.setUI({ building: id, floorIndex: 0, selection: null, interiorRoomId: null, tool: 'select' }, 'building');
}

/** A building turned around its own middle. */
export function turnedTo(b: Building, turn: number): { at: Pt; turn: number } {
  const box = boxOf(b.floors), mid = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 }, c = toLand(b, mid), to = { ...b, turn: degrees(turn) }, d = toLand(to, mid);
  return { at: tidy({ x: b.at.x + c.x - d.x, y: b.at.y + c.y - d.y }), turn: to.turn };
}

/** A frame on the ground around a building, with a knob to turn it. */
function outline(b: Pick<Building, 'floors' | 'raised'>, color: string, knob: boolean): THREE.Group {
  const g = new THREE.Group(), box = boxOf(b.floors), m = 0.55, w = box.maxX - box.minX + 2 * m, d = box.maxY - box.minY + 2 * m, y = 0.07 - Math.max(DOORSTEP, b.raised ?? 0), k = knob ? 0.1 : 0.06;
  const flat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: knob ? 0.95 : 0.6, depthWrite: false, toneMapped: false });
  const bar = (x: number, z: number, bw: number, bd: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.02, bd), flat); o.position.set(x, y, z); o.userData.tint = true; o.raycast = () => {}; g.add(o); };
  for (const s of [-1, 1]) { bar(0, (s * d) / 2, w + k, k); bar((s * w) / 2, 0, k, d + k); }
  if (knob) {
    const at = new THREE.Group(), out = 1.1;
    const stem = new THREE.Mesh(new THREE.BoxGeometry(k, 0.02, out), flat);
    stem.position.z = -out / 2; stem.userData.tint = true;
    const ball = new THREE.Sprite(new THREE.SpriteMaterial({ map: arrow(color), depthTest: false, transparent: true, toneMapped: false }));
    ball.scale.setScalar(0.95); ball.position.y = 0.25; ball.renderOrder = 13;
    at.add(stem, ball);
    at.position.set(0, y, d / 2 + out);
    at.userData.knob = true;
    g.add(at);
  }
  g.position.set((box.minX + box.maxX) / 2, 0, (box.minY + box.maxY) / 2);
  g.userData.helper = true;
  return g;
}

let pic: THREE.CanvasTexture | null = null;
function arrow(color: string): THREE.CanvasTexture {
  if (pic) return pic;
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 128;
  g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
  g.strokeStyle = g.fillStyle = color; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke();
  const end = 3.9, x = 64 + 27 * Math.cos(end), y = 64 + 27 * Math.sin(end), tx = -Math.sin(end), ty = Math.cos(end);
  g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.arc(64, 64, 27, -0.8, end); g.stroke();
  g.beginPath(); g.moveTo(x + tx * 21, y + ty * 21); g.lineTo(x - ty * 15, y + tx * 15); g.lineTo(x + ty * 15, y - tx * 15); g.fill();
  pic = new THREE.CanvasTexture(c); pic.colorSpace = THREE.SRGBColorSpace;
  return pic;
}
