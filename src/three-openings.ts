// Doors and windows in the 3D views: finding the one under the pointer, the outline and handles of the selected one,
// and dragging it along its wall, to another wall, or by its sides to change its size.

import * as THREE from 'three';
import { openingSpan } from './joinery';
import { hiddenOpening, snap, wallDir, wallLen, wallNormal, type Floor, type Opening, type Wall } from './model';
import { doorLeaves, OpeningMove, OpeningResize } from './openings';
import { store } from './store';
import { placeAtWall } from './three-walls';

type Part = 'move' | 'a' | 'b' | 'top' | 'bottom';
interface Drag {
  id: string; part: Part; orig: Opening; move?: OpeningMove; resize?: OpeningResize;
  /** The upright plane along the wall that the pointer is followed on, and the height it was picked up at. */
  plane: THREE.Plane; y: number;
  /** Its height above the floor when it was picked up; it comes to another wall at that height. */
  sill: number;
  /** It was pulled up or down far enough to mean it. */
  lifted: boolean; moved: boolean;
}

const COLOR = '#2f6fed';
/** How far a window has to be pulled up or down before it leaves its height (m). */
const LIFT = 0.15;
/** A curtain or blind hangs close to its window, partly inside the box that catches the pointer: it is in front all the same (m). */
const BEFORE = 0.15;
const LOWEST = { window: 0.2, door: 1.8 };

/** Where a point on a wall's plane is: metres from its start. */
const along = (w: Wall, p: THREE.Vector3) => { const d = wallDir(w); return (p.x - w.a.x) * d.x + (p.z - w.a.y) * d.y; };

export class OpeningEdit {
  /** Shapes that catch the pointer. A doorway can be looked through (`soft`): furniture seen there comes first. */
  private solids: THREE.Mesh[] = [];
  /** The floor as it is shown, which may have changes of others in it; what is dragged is changed in the plan itself. */
  private f: Floor | null = null;
  private elev = 0;
  private faces: THREE.Mesh[] = [];
  readonly outline = new THREE.Group();
  private drag: Drag | null = null;

  constructor() { this.outline.userData.helper = true; }

  /** The floor that is shown and can be edited, with the sides of its walls; null when there is none. */
  build(f: Floor | null, elev = 0, faces: THREE.Mesh[] = []) {
    for (const m of this.solids) m.geometry.dispose();
    this.solids = [];
    this.f = f; this.elev = elev; this.faces = faces;
    if (!f) return;
    for (const o of f.openings) {
      const w = f.walls.find((x) => x.id === o.wallId);
      if (!w || hiddenOpening(w, o)) continue;
      const at = new THREE.Group(), [y0, y1] = openingSpan(o, f.height), c = o.t * wallLen(w);
      placeAtWall(at, w);
      at.position.y = elev;
      const solid = (dx: number, dy: number, dz: number, x: number, y: number, z: number, turn = 0, soft = false) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(dx, dy, dz));
        m.position.set(x, y, z); m.rotation.y = turn;
        m.userData = { opening: o.id, soft };
        at.add(m); this.solids.push(m);
      };
      const through = o.kind !== 'window' && o.kind !== 'slider';
      solid(o.width, y1 - y0, w.thickness + 0.06, c, (y0 + y1) / 2, 0, 0, through);
      if (through) for (const s of [-1, 1]) solid(0.08, y1, w.thickness + 0.06, c + (s * o.width) / 2, y1 / 2, 0);
      const side = o.side ?? 1, A = (LEAF_ANGLE * Math.PI) / 180;
      for (const l of doorLeaves(w, o)) {
        solid(l.width, y1, 0.06, l.x + (l.dir * Math.cos(A) * l.width) / 2, y1 / 2, side * (w.thickness / 2 + (Math.sin(A) * l.width) / 2), -Math.atan2(Math.sin(A) * side, Math.cos(A) * l.dir));
      }
      at.updateMatrixWorld(true);
    }
  }

  /** Put an outline with handles around this one, or around nothing. */
  show(id: string | null) {
    this.outline.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.outline.clear();
    const f = this.f, o = f?.openings.find((x) => x.id === id), w = o && f!.walls.find((x) => x.id === o.wallId);
    if (!f || !o || !w) return;
    placeAtWall(this.outline, w);
    this.outline.position.y = this.elev;
    const [y0, y1] = openingSpan(o, f.height), c = o.t * wallLen(w), k = o.width + 0.04, h = y1 - y0 + 0.04, m = (y0 + y1) / 2;
    const flat = { color: COLOR, depthTest: false, transparent: true };
    const box = new THREE.BoxGeometry(k, h, w.thickness + 0.08);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ ...flat, opacity: 0.9 }));
    box.dispose();
    edges.position.set(c, m, 0); edges.renderOrder = 10;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(k, h), new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }));
    pane.position.set(c, m, 0);
    this.outline.add(edges, pane);
    const ring = new THREE.MeshBasicMaterial(flat), dot = new THREE.MeshBasicMaterial({ ...flat, color: '#ffffff' });
    const handle = (part: Part, x: number, y: number) => {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 12), ring), inner = new THREE.Mesh(new THREE.SphereGeometry(0.046, 20, 12), dot);
      outer.renderOrder = 11; inner.renderOrder = 12;
      // easier to hit than it looks
      const reach = new THREE.Mesh(new THREE.SphereGeometry(Math.min(0.16, o.width * 0.2), 10, 8), ring);
      reach.visible = false;
      g.add(outer, inner, reach); g.position.set(x, y, 0); g.userData.part = part;
      this.outline.add(g);
    };
    handle('a', c - k / 2, m); handle('b', c + k / 2, m); handle('top', c, y1 + 0.02);
    if (o.kind === 'window') handle('bottom', c, y0 - 0.02);
    this.outline.updateMatrixWorld(true);
  }

  /** The middle of the top of the outline, for the little toolbar. */
  top(): THREE.Vector3 | null {
    const h = this.outline.children.find((c) => c.userData.part === 'top');
    return h ? h.getWorldPosition(new THREE.Vector3()).setY(h.position.y + this.elev + 0.12) : null;
  }

  /** The door or window under the pointer. `furniture` is how far the nearest piece there is (Infinity for none). */
  pick(ray: THREE.Raycaster, furniture: number): string | null {
    if (!this.solids.length) return null;
    const wall = (ray.intersectObjects(this.faces, false)[0]?.distance ?? Infinity) + 0.05;
    const hit = ray.intersectObjects(this.solids, false).find((h) => h.distance < wall && (h.object.userData.soft ? furniture === Infinity : h.distance < furniture - BEFORE));
    return hit ? (hit.object.userData.opening as string) : null;
  }

  /** The handle under the pointer. */
  handle(ray: THREE.Raycaster): Part | null {
    const hit = ray.intersectObjects(this.outline.children.filter((c) => c.userData.part), true)[0];
    return (hit?.object.parent?.userData.part as Part) ?? null;
  }

  get dragging() { return !!this.drag; }
  get moved() { return !!this.drag?.moved; }

  /** Pick up the selected one, by a handle or by itself. False when the wall is seen from its end. */
  start(ray: THREE.Raycaster, id: string, part: Part): boolean {
    const f = store.floor, o = f.openings.find((x) => x.id === id), w = o && f.walls.find((x) => x.id === o.wallId);
    if (!this.f || !o || !w) return false;
    const plane = this.planeOf(w), p = this.on(ray, plane);
    if (!p) return false;
    const at = { x: p.x, y: p.z };
    this.drag = {
      id, part, orig: structuredClone(o), plane, y: p.y, sill: openingSpan(o, f.height)[0], lifted: false, moved: false,
      move: part === 'move' ? new OpeningMove(f, o, at) : undefined,
      resize: part === 'a' || part === 'b' ? new OpeningResize(f, o, part, at) : undefined,
    };
    return true;
  }

  /** Follow the pointer. `before` is called once, ahead of the first change. True when something changed. */
  to(ray: THREE.Raycaster, step: number, before: () => void): boolean {
    const d = this.drag, f = store.floor, o = d && f.openings.find((x) => x.id === d.id);
    if (!d || !o) return false;
    if (!d.moved) { d.moved = true; before(); }
    const was = JSON.stringify(o), H = f.height, p = this.on(ray, d.plane);
    if (d.move) this.slide(d, f, o, ray, p, step);
    else if (p && d.resize) d.resize.to({ x: p.x, y: p.z }, step);
    else if (p) {
      const [y0, y1] = openingSpan(d.orig, H), dy = p.y - d.y, win = o.kind === 'window';
      if (d.part === 'top') {
        const least = y0 + (win ? LOWEST.window : LOWEST.door), most = H - (o.kind === 'gap' ? 0 : 0.05);
        o.height = +(Math.max(least, Math.min(most, snap(y1 + dy, step))) - y0).toFixed(3);
      } else {
        o.sill = +Math.max(0, Math.min(y1 - LOWEST.window, snap(y0 + dy, step))).toFixed(3);
        o.height = +(y1 - o.sill).toFixed(3);
      }
    }
    return JSON.stringify(o) !== was;
  }

  private slide(d: Drag, f: Floor, o: Opening, ray: THREE.Raycaster, p: THREE.Vector3 | null, step: number) {
    const w = f.walls.find((x) => x.id === o.wallId)!, near = 0.3;
    const own = !!p && along(w, p) > -near && along(w, p) < wallLen(w) + near && p.y > this.elev - near && p.y < this.elev + f.height + near;
    // past its own wall it goes to the one that is under the pointer
    const other = own ? undefined : ray.intersectObjects(this.faces, false)[0];
    const at = other && (other.object.userData.face as { wall: string }).wall !== w.id ? other.point : p;
    if (!at) return;
    d.move!.to({ x: at.x, y: at.z }, 0.4, step);
    if (o.wallId !== w.id) { d.plane = this.planeOf(f.walls.find((x) => x.id === o.wallId)!); d.y = at.y; d.lifted = false; if (o.kind === 'window') o.sill = d.sill; }
    if (o.kind !== 'window') return;
    const dy = at.y - d.y, [y0, y1] = openingSpan(d.orig, f.height);
    d.lifted ||= Math.abs(dy) > LIFT;
    if (d.lifted) o.sill = +Math.max(0, Math.min(f.height - 0.05 - (y1 - y0), snap(d.sill + dy, step))).toFixed(3);
  }

  /** Let go. True when it was moved. */
  end(): boolean { const moved = this.moved; this.drag = null; return moved; }

  /** Put it back as it was. True when it had been moved. */
  cancel(): boolean {
    const d = this.drag, o = d && store.floor.openings.find((x) => x.id === d.id);
    this.drag = null;
    if (!d?.moved || !o) return false;
    for (const k of Object.keys(o)) delete (o as unknown as Record<string, unknown>)[k];
    Object.assign(o, d.orig);
    return true;
  }

  private planeOf(w: Wall): THREE.Plane {
    const n = wallNormal(w);
    return new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(n.x, 0, n.y), new THREE.Vector3(w.a.x, 0, w.a.y));
  }
  /** Where the pointer is on a plane; nowhere when that is seen almost from its edge, where a pixel is metres. */
  private on(ray: THREE.Raycaster, plane: THREE.Plane): THREE.Vector3 | null {
    return Math.abs(ray.ray.direction.dot(plane.normal)) < 0.05 ? null : ray.ray.intersectPlane(plane, new THREE.Vector3());
  }
}

/** How far doors stand open in the views where they can be edited (degrees, see buildShell). */
const LEAF_ANGLE = 72;
