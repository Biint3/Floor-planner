// The surroundings of the home in the outside, walk and interior views. Made once for a place and an outline of the
// home, and kept until one of them changes: editing furniture costs nothing here.

import * as THREE from 'three';
import { away, between, boxOf, cornersOf, landOf, outlineOf, toLand } from './buildings';
import { entrances, placeOf, type Frame, type Place } from './locations';
import { bboxOf, pointInPoly, standing, type Building, type Furniture, type Project, type Pt } from './model';
import { roofOf } from './roof-covers';
import { blockSite } from './scenery-block';
import { Mass, groundMesh, lit, panes, plain, scanned, setNight, step, tiles, waterMesh } from './scenery-kit';
import { siteFor, type Site } from './scenery-places';
import { DOORSTEP, raisedOf, stepsAt } from './terrace';

const EYES = 1.62;

/** What walking around and the land need to know of a building. */
interface Stand {
  /** Its floor above that of the home (m), and how far the ground is below it. */
  level: number; up: number;
  /** Outline and terraces in the plan of the home. */
  foot: Pt[] | null; decks: Pt[][];
  pieces: Furniture[]; to: (q: Pt) => Pt;
  /** From the plan of the building to that of the home. */
  out: (q: Pt) => Pt;
}

export class Scenery {
  readonly group = new THREE.Group();
  place: Place = 'lawn';
  private key = '';
  private site: Site | null = null;
  private frame: Frame | null = null;
  /** The home (null) and the other buildings. */
  private stands = new Map<string | null, Stand>();
  /** The ground as it was before the buildings were put on it. */
  private natural: (x: number, z: number) => number = () => 0;
  private reach = 0;

  /** How far around the home things throw shadows: also as far as the buildings around it. */
  get shadow() { return Math.max(this.site?.shadow ?? 0, this.reach); }
  get haze() { return this.site?.haze ?? [80, 420]; }

  /** Makes the surroundings if anything they depend on is different. `facade`: what the home's outside walls are made of. */
  update(p: Project, facade: THREE.Material): boolean {
    const f = p.floors[0], place = placeOf(p), block = place === 'block', raised = raisedOf(p), others = block ? [] : standing(p);
    const at = [p.location, raised, others.map((b) => [b.id, b.at, b.turn, b.raised, outlineOf(b.floors[0])]), f.walls.map((w) => [w.a, w.b, w.thickness, w.exterior, !!w.rail]), f.openings.map((o) => [o.wallId, o.t, o.width, o.kind, block && [o.sill, o.height, o.style]]), f.rooms.filter((r) => r.type === 'deck' || r.type === 'entry').map((r) => r.poly)];
    const key = JSON.stringify([place, at, block && [p.facade, p.roof, p.roofPitch, p.roofCover, p.name, p.floors.map((x) => [x.name, x.height, x.walls.some((w) => w.slope)])]]);
    if (key === this.key) { this.keepPieces(p); return false; }
    this.key = key; this.place = place;
    this.clear();
    const own = outlineOf(f), foot = own.foot ?? [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 6 }, { x: 0, y: 6 }];
    const doors = entrances(f, foot);
    const fr = (this.frame = landOf(p));
    const box = bboxOf(foot.map((q) => fr.in(q))), decks = own.decks;
    const s = (this.site = block ? blockSite(p, foot, fr, doors, roofOf(p).color) : siteFor(place, fr, box.maxX, box.maxY, doors, decks, raised));
    this.stands = new Map([[null, { level: 0, up: raised, foot, decks, pieces: f.furniture, to: (q: Pt) => q, out: (q: Pt) => q }]]);
    this.natural = s.ground.height;
    this.build(p, others, s);
    const g = this.group;
    g.position.set(fr.c.x, 0, fr.c.y); g.rotation.y = fr.angle;
    g.add((this.soil = groundMesh(s.ground, s.plants.shade)));
    if (s.water) g.add(waterMesh(s.ground, s.water.y, s.water.deep, s.water.shallow));
    s.solid.place(0, 0, 0);
    s.plants.build(g, s.solid);
    const put = (m: Mass, mat: () => THREE.Material, cast: boolean) => { if (!m.empty) g.add(m.mesh(mat(), cast)); };
    put(s.solid, plain, true); put(s.far, plain, false); put(s.facade, () => facade, true); put(s.brick, () => scanned('brick-red'), false);
    put(s.roof, tiles, block); put(s.paving, () => scanned('concrete'), false); put(s.glass, panes, false); put(s.lamps, lit, false);
    return true;
  }

  private keepPieces(p: Project) {
    for (const [id, s] of this.stands) { const floors = id ? p.buildings?.find((b) => b.id === id)?.floors : p.floors; if (floors) s.pieces = floors[0].furniture; }
  }

  /** Levels the ground under the other buildings, and clears what grew there. */
  private build(p: Project, others: Building[], s: Site) {
    this.reach = 0;
    if (!others.length) return;
    const natural = this.natural;
    const pads = others.map((b) => {
      const { foot, decks } = outlineOf(b.floors[0]), box = cornersOf(boxOf(b.floors.slice(0, 1))), polys = (foot || decks.length ? [...(foot ? [foot] : []), ...decks] : [box]).map((poly) => poly.map((q) => toLand(b, q)));
      const all = polys.flat(), up = raisedOf({ raised: b.raised } as Project) || DOORSTEP, bb = bboxOf(all), c = { x: (bb.minX + bb.maxX) / 2, y: (bb.minY + bb.maxY) / 2 };
      // as high as the highest ground it stands on, and never in the water
      const y = Math.max(...[...all, c].map((q) => natural(q.x, q.y)), s.water ? s.water.y + 0.35 : -Infinity);
      const out = between(p, b.id, null);
      this.stands.set(b.id, { level: y + up, up: raisedOf({ raised: b.raised } as Project), foot: foot && foot.map(out), decks: decks.map((d) => d.map(out)), pieces: b.floors[0]?.furniture ?? [], to: between(p, null, b.id), out });
      const r = Math.max(...all.map((q) => Math.hypot(q.x - c.x, q.y - c.y)));
      this.reach = Math.max(this.reach, Math.min(75, Math.hypot(c.x, c.y) + r + 6));
      return { polys, y, c, r };
    });
    const off = (k: (typeof pads)[number], x: number, z: number) => { const q = { x, y: z }; return Math.min(...k.polys.map((poly) => away(q, poly, pointInPoly(q, poly)))); };
    s.ground.height = (x, z) => {
      let h = natural(x, z);
      for (const k of pads) if (Math.hypot(x - k.c.x, z - k.c.y) < k.r + 4) { const t = 1 - step(0.7, 3.6, off(k, x, z)); h += (k.y - h) * t; }
      return h;
    };
    s.plants.refit((x, z, h, small) => pads.every((k) => { const room = small ? 0.35 : 0.7 + Math.min(1.6, h * 0.11); return Math.hypot(x - k.c.x, z - k.c.y) > k.r + room || off(k, x, z) > room; }), (x, z) => s.ground.height(x, z) - natural(x, z));
  }

  /** The ground itself, for finding the spot under the pointer. */
  soil: THREE.Mesh | null = null;

  /** How high the ground lies at a spot in the plan of a building, over the floor of that building (so mostly below 0). */
  groundAt(id: string | null, q: Pt): number {
    const b = this.stands.get(id);
    if (!b || !this.site || !this.frame || this.place === 'block') return 0;
    const l = this.frame.in(b.out(q)), board = this.site.boards.find((x) => pointInPoly(l, x.poly));
    return (board ? board.y : this.site.ground.height(l.x, l.y)) - b.level;
  }

  /** How much higher the floor of a building is than that of the home. */
  levelOf(id: string | null): number { return this.stands.get(id)?.level ?? 0; }

  /** How good a spot is to build on, from its corners on the land: lower is better, null where one can't. */
  suits(corners: Pt[]): number | null {
    const s = this.site;
    if (!s) return 0;
    const c = { x: corners.reduce((a, q) => a + q.x, 0) / corners.length, y: corners.reduce((a, q) => a + q.y, 0) / corners.length }, r = Math.max(...corners.map((q) => Math.hypot(q.x - c.x, q.y - c.y)));
    const at = [c, ...corners, ...corners.map((q, i) => { const n = corners[(i + 1) % corners.length]; return { x: (q.x + n.x) / 2, y: (q.y + n.y) / 2 }; })].map((q) => this.natural(q.x, q.y)), low = Math.min(...at), high = Math.max(...at);
    if ((s.water && low < s.water.y + 0.4) || high - low > 1.2 || s.boards.some((b) => b.poly.some((q) => Math.hypot(q.x - c.x, q.y - c.y) < r + 1.5))) return null;
    return Math.hypot(c.x, c.y) + s.plants.treesBy(c.x, c.y, r) * 5 + (high - low) * 12;
  }

  /** From the plan of the home to the land. */
  land(q: Pt): Pt { return this.frame?.in(q) ?? q; }
  get angle() { return this.frame?.angle ?? 0; }
  get middle(): Pt { return this.frame?.c ?? { x: 0, y: 0 }; }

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

  /** Someone walking at a spot in the plan of the home, out of the building `from`: the height of their eyes there above
   *  the floor of the home, or null where they can't go. */
  walkAt(x: number, y: number, from: string | null = null): number | null {
    if (!this.site || !this.frame) return EYES;
    for (const [id, b] of this.stands) {
      if (b.foot && pointInPoly({ x, y }, b.foot)) return id === from ? b.level + EYES : null; // pick a building to go into it
      if (b.decks.some((d) => pointInPoly({ x, y }, d))) return b.level + EYES;
      const step = b.up ? stepsAt(b.pieces, b.to({ x, y }), b.up) : null;
      if (step !== null) return b.level + step + EYES;
    }
    if (this.place === 'block') return null;
    const q = this.frame.in({ x, y }), board = this.site.boards.find((b) => pointInPoly(q, b.poly));
    if (board) return board.y + EYES;
    const h = this.site.ground.height(q.x, q.y);
    if (this.site.water && h < this.site.water.y + 0.1) return null;
    return Math.hypot(q.x, q.y) > 120 ? null : Math.max(h, -40) + EYES;
  }
}
