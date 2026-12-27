// Set scale in 3D, Interior, Exterior and Walk: two clicks on the walls or floors of the home make a line, which is then
// given its real length (scale.ts). The line lies level at the height of the first click, as lengths in the plan do.
// It is drawn over the picture, not in it, so that aiming doesn't start the picture anew.

import * as THREE from 'three';
import { dist, pointInPoly, wallDir, wallLen, type Pt } from './model';
import { toast } from './plan';
import { footprintPolygon } from './rooms';
import { askScale } from './scale';
import { store } from './store';

interface Host {
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  ray(e: { clientX: number; clientY: number }): THREE.Raycaster;
  /** What was built for the home, and the frame of its plan in the scene. */
  root(): THREE.Object3D;
  stage(): THREE.Object3D;
  /** The home is about to be scaled around a point in the scene. */
  scaling(about: THREE.Vector3, k: number): void;
}
interface Pointer { clientX: number; clientY: number; shiftKey: boolean; touch?: boolean }
interface Aim { at: THREE.Vector3; corner: boolean }

const on = () => store.ui.tool === 'calibrate' && store.ui.view !== 'plan' && !store.readOnly;

export class ScaleLine {
  /** In the frame of the plan: x and z are those of the plan, y is up. */
  private from: THREE.Vector3 | null = null;
  private to: Aim | null = null;
  private down: { x: number; y: number; touch: boolean; slack: number } | null = null;
  private last: PointerEvent | null = null;
  private frame = 0;
  private svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  /** Called when a point is put down or taken back. */
  onStep: (() => void) | null = null;

  constructor(private host: Host) {
    this.svg.setAttribute('class', 'scale-line');
    host.el.append(this.svg);
    const c = host.canvas;
    c.addEventListener('pointerdown', (e) => {
      // a second finger: this is a pinch
      this.down = on() && e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', slack: e.pointerType === 'touch' ? 10 : 4 } : null;
    }, { capture: true });
    c.addEventListener('pointermove', (e) => {
      if (!on() || e.buttons || e.pointerType === 'touch') return;
      this.last = e;
      this.frame ||= requestAnimationFrame(() => { this.frame = 0; if (this.last && on()) { this.to = this.aim(this.last); this.draw(); } });
    });
    // not on pointerup: a finger's click comes after that, and would land in the window that asks for the length
    c.addEventListener('click', (e) => {
      const d = this.down;
      this.down = null;
      if (on() && d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < d.slack) this.click({ clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey, touch: d.touch });
    });
    c.addEventListener('pointercancel', () => { this.down = null; });
    c.addEventListener('pointerleave', () => { this.last = this.to = null; this.draw(); });
  }

  get steps() { return this.from ? 1 : 0; }
  cancelDraft() { this.from = this.to = this.last = null; this.draw(); this.onStep?.(); }
  dropPoint() { this.cancelDraft(); }

  private click(e: Pointer) {
    const hit = this.aim(e);
    if (!hit) { toast('Click on a wall or a floor of the home.'); return; }
    const a = this.from;
    if (!a) { this.from = hit.at; this.to = null; this.draw(); this.onStep?.(); return; }
    const flat = dist({ x: a.x, y: a.z }, { x: hit.at.x, y: hit.at.z });
    if (flat < 0.1 || Math.abs(hit.at.y - a.y) > flat * 1.5) {
      toast(flat < 0.1 && Math.abs(hit.at.y - a.y) < 0.1 ? 'The two ends are too close together.' : 'Set the scale along a wall or across the floor. The ceiling height is set in the plan, in the Rooms tab.');
      return;
    }
    const b = { x: hit.at.x, y: hit.at.z };
    this.cancelDraft();
    void askScale({ x: a.x, y: a.z }, b, (about, k) => this.host.scaling(this.host.stage().localToWorld(new THREE.Vector3(about.x, a.y, about.y)), k));
  }

  /** The spot on a wall or floor under the pointer, pulled to a corner nearby. Furniture does not get in the way. */
  private aim(e: Pointer): Aim | null {
    const stage = this.host.stage(), ray = this.host.ray(e), root = this.host.root();
    const solid: THREE.Object3D[] = [];
    const look = (o: THREE.Object3D) => {
      if (!o.visible || o.userData.loose !== undefined || o.userData.helper || o.userData.lid || o.userData.lamp) return;
      if ((o as THREE.Mesh).isMesh && ((o as THREE.Mesh).material as THREE.Material).colorWrite !== false) solid.push(o);
      o.children.forEach(look);
    };
    look(root);
    const hit = ray.intersectObjects(solid, false)[0];
    if (!hit) return null;
    const at = stage.worldToLocal(hit.point.clone()), p = { x: at.x, y: at.z };
    const r = this.host.canvas.getBoundingClientRect(), near = e.touch ? 24 : 14;
    if (!e.shiftKey) {
      let best: Pt | null = null, least = near;
      for (const q of this.corners(p, hit)) {
        if (dist(q, p) > 0.6) continue;
        const s = this.screen(new THREE.Vector3(q.x, at.y, q.y)), d = s ? Math.hypot(s.x - (e.clientX - r.left), s.y - (e.clientY - r.top)) : Infinity;
        if (d < least) { least = d; best = q; }
      }
      if (best) return { at: new THREE.Vector3(best.x, at.y, best.y), corner: true };
      const s = this.from && this.straight({ x: this.from.x, y: this.from.z }, p);
      if (s) { at.x = s.x; at.z = s.y; }
    }
    return { at, corner: false };
  }

  /** The corners of the room one points into; from outside, those of the building. */
  private corners(p: Pt, hit: THREE.Intersection): Pt[] {
    const floors = store.ui.view === 'exterior' || (store.ui.view === '3d' && store.ui.bothFloors) ? store.project.floors : [store.floor];
    const feet = () => floors.flatMap((f) => footprintPolygon(f) ?? []);
    if (store.ui.view === 'exterior') return feet();
    // a little off the surface, on the side one looks from: a corner of the next room is behind the wall
    const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3();
    if (n.dot(this.host.camera.position.clone().sub(hit.point)) < 0) n.negate();
    const q = { x: p.x + n.x * 0.06, y: p.y + n.z * 0.06 }, rooms = floors.flatMap((f) => f.rooms.filter((r) => r.poly.length > 2));
    const room = rooms.find((r) => pointInPoly(q, r.poly));
    return room ? room.poly : [...feet(), ...rooms.flatMap((r) => r.poly)];
  }

  /** Nearly along or square to a wall: exactly so. */
  private straight(a: Pt, p: Pt): Pt | null {
    const far = dist(a, p);
    if (far < 0.3) return null;
    let best: Pt | null = null, least = Math.sin((3 * Math.PI) / 180);
    for (const w of store.floor.walls) {
      if (wallLen(w) < 0.3) continue;
      const d = wallDir(w);
      for (const v of [d, { x: -d.y, y: d.x }]) {
        const off = Math.abs((p.x - a.x) * v.y - (p.y - a.y) * v.x) / far;
        if (off < least) { least = off; const t = (p.x - a.x) * v.x + (p.y - a.y) * v.y; best = { x: a.x + v.x * t, y: a.y + v.y * t }; }
      }
    }
    return best;
  }

  /** Where a point of the plan is in the picture (px), or null behind the camera. */
  private screen(q: THREE.Vector3): Pt | null {
    const v = this.host.stage().localToWorld(q.clone()).applyMatrix4(this.host.camera.matrixWorldInverse);
    return v.z > -NEAR ? null : this.project(v);
  }
  private project(v: THREE.Vector3): Pt {
    const { clientWidth: w, clientHeight: h } = this.host.canvas, q = v.clone().applyMatrix4(this.host.camera.projectionMatrix);
    return { x: ((q.x + 1) / 2) * w, y: ((1 - q.y) / 2) * h };
  }

  /** Draws the line as it is seen right now; also called while the camera moves. */
  draw() {
    let s = '';
    if (on()) {
      const { from: a, to } = this, b = to?.at;
      const dot = (q: THREE.Vector3, corner = false) => { const p = this.screen(q); return p ? `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${corner ? 8 : 5}" class="${corner ? 'corner' : ''}"/>` : ''; };
      if (a && b) {
        const end = new THREE.Vector3(b.x, a.y, b.z), stage = this.host.stage(), eye = this.host.camera.matrixWorldInverse;
        const u = stage.localToWorld(a.clone()).applyMatrix4(eye), v = stage.localToWorld(end.clone()).applyMatrix4(eye);
        if (u.z < -NEAR || v.z < -NEAR) {
          // one end can be behind the camera: up to there it is seen
          if (u.z > -NEAR) u.lerp(v, (-NEAR - u.z) / (v.z - u.z)); else if (v.z > -NEAR) v.lerp(u, (-NEAR - v.z) / (u.z - v.z));
          const p = this.project(u), q = this.project(v), x = (p.x + q.x) / 2, y = (p.y + q.y) / 2, line = `x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}"`;
          s += `<line class="under" ${line}/><line ${line}/>${dot(end)}<text x="${x.toFixed(1)}" y="${(y - 12).toFixed(1)}">${dist({ x: a.x, y: a.z }, { x: b.x, y: b.z }).toFixed(2)} m</text>`;
        }
      }
      if (a) s += dot(a);
      if (b) s += dot(b, to.corner);
    }
    if (s !== this.shown) this.svg.innerHTML = this.shown = s;
  }
  private shown = '';
}

/** How far before the eye a line is cut off (m). */
const NEAR = 0.06;
