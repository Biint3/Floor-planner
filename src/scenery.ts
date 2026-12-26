// The surroundings of the home in the outside, walk and interior views. Made once for a place and an outline of the
// home, and kept until one of them changes: editing furniture costs nothing here.

import * as THREE from 'three';
import { entrances, facing, Frame, placeOf, type Place } from './locations';
import { bboxOf, pointInPoly, type Furniture, type Project, type Pt } from './model';
import { roofOf } from './roof-covers';
import { footprintPolygon } from './rooms';
import { blockSite } from './scenery-block';
import { Mass, groundMesh, lit, panes, plain, scanned, setNight, tiles, waterMesh } from './scenery-kit';
import { siteFor, type Site } from './scenery-places';
import { raisedOf, stepsAt } from './terrace';

const EYES = 1.62;

export class Scenery {
  readonly group = new THREE.Group();
  place: Place = 'lawn';
  private key = '';
  private site: Site | null = null;
  private frame: Frame | null = null;
  private homes: Pt[][] = [];
  private pieces: Furniture[] = [];
  private raised = 0;

  get shadow() { return this.site?.shadow ?? 0; }
  get haze() { return this.site?.haze ?? [80, 420]; }

  /** Makes the surroundings if anything they depend on is different. `facade`: what the home's outside walls are made of. */
  update(p: Project, facade: THREE.Material): boolean {
    this.pieces = p.floors[0].furniture; this.raised = raisedOf(p);
    const f = p.floors[0], place = placeOf(p), block = place === 'block';
    const at = [p.location, this.raised, f.walls.map((w) => [w.a, w.b, w.thickness, w.exterior, !!w.rail]), f.openings.map((o) => [o.wallId, o.t, o.width, o.kind, block && [o.sill, o.height, o.style]]), f.rooms.filter((r) => r.type === 'deck' || r.type === 'entry').map((r) => r.poly)];
    const key = JSON.stringify([place, at, block && [p.facade, p.roof, p.roofPitch, p.roofCover, p.name, p.floors.map((x) => [x.name, x.height, x.walls.some((w) => w.slope)])]]);
    if (key === this.key) return false;
    this.key = key; this.place = place;
    this.clear();
    const foot = footprintPolygon(f) ?? [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 6 }, { x: 0, y: 6 }];
    const doors = entrances(f, foot);
    const fr = (this.frame = new Frame(foot, facing(p)));
    const box = bboxOf(foot.map((q) => fr.in(q))), decks = f.rooms.filter((r) => r.type === 'deck' && r.poly.length > 2).map((r) => r.poly);
    const s = (this.site = block ? blockSite(p, foot, fr, doors, roofOf(p).color) : siteFor(place, fr, box.maxX, box.maxY, doors, decks, this.raised));
    this.homes = [foot, ...decks];
    const g = this.group;
    g.position.set(fr.c.x, 0, fr.c.y); g.rotation.y = fr.angle;
    g.add(groundMesh(s.ground, s.plants.shade));
    if (s.water) g.add(waterMesh(s.ground, s.water.y, s.water.deep, s.water.shallow));
    s.solid.place(0, 0, 0);
    s.plants.build(g, s.solid);
    const put = (m: Mass, mat: () => THREE.Material, cast: boolean) => { if (!m.empty) g.add(m.mesh(mat(), cast)); };
    put(s.solid, plain, true); put(s.far, plain, false); put(s.facade, () => facade, true); put(s.brick, () => scanned('brick-red'), false);
    put(s.roof, tiles, block); put(s.paving, () => scanned('concrete'), false); put(s.glass, panes, false); put(s.lamps, lit, false);
    return true;
  }

  /** Indoors nothing outside throws shadows: they are all drawn again for every step a piece of furniture is dragged. */
  indoors(on: boolean) { for (const o of this.group.children) { o.userData.cast ??= o.castShadow; o.castShadow = !on && o.userData.cast; } }

  private clear() {
    for (const o of [...this.group.children]) {
      const m = o as THREE.InstancedMesh;
      if (!m.geometry.userData.shared) m.geometry.dispose();
      if (m.isInstancedMesh) m.dispose();
      this.group.remove(o);
    }
  }

  night(k: number) { setNight(k); }

  /** Where the outside view is seen from, for a home `R` across. */
  eye(R: number): THREE.Vector3 {
    const [x, y, z] = this.site?.eye ?? [0.85, 0.3, 1.05];
    return new THREE.Vector3(x * R, y * R, z * R).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.frame?.angle ?? 0);
  }

  /** Someone walking at a spot on the ground floor: the height of their eyes there, or null where they can't go. */
  walkAt(x: number, y: number): number | null {
    if (!this.site || !this.frame) return EYES;
    if (this.homes.some((h) => pointInPoly({ x, y }, h))) return EYES;
    const step = this.raised ? stepsAt(this.pieces, { x, y }, this.raised) : null;
    if (step !== null) return step + EYES;
    if (this.place === 'block') return null;
    const q = this.frame.in({ x, y }), board = this.site.boards.find((b) => pointInPoly(q, b.poly));
    if (board) return board.y + EYES;
    const h = this.site.ground.height(q.x, q.y);
    if (this.site.water && h < this.site.water.y + 0.1) return null;
    return Math.hypot(q.x, q.y) > 120 ? null : Math.max(h, -40) + EYES;
  }
}
