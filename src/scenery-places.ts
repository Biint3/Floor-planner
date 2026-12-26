// The places a home can stand in (locations.ts): what the land looks like and what stands on it.
// Everything is laid out in the home's own frame: its middle at 0,0, +z the side it looks out to, y = 0 its floor.

import * as THREE from 'three';
import type { Entrance, Frame, Place } from './locations';
import type { Pt } from './model';
import { pond } from './scenery-pond';
import { C, dice, fbm, fromBox, Mass, mix, noise, Plants, ridges, rock, step, type Dice, type Ground, type Spot } from './scenery-kit';

/** A place under construction: shapes by what they are made of. */
export class Site {
  /** Near the home: throws shadows. */
  solid = new Mass();
  far = new Mass();
  facade = new Mass();
  brick = new Mass();
  roof = new Mass();
  glass = new Mass();
  lamps = new Mass();
  paving = new Mass();
  /** Bridges and jetties someone can walk on. */
  boards: { poly: Pt[]; y: number }[] = [];
  r: Dice;
  plants: Plants;
  ground!: Ground;
  water?: { y: number; deep?: string; shallow?: string };
  /** How far the shadows around the home reach (m). */
  shadow = 30;
  /** Where the haze starts and where everything is lost in it (m). */
  haze: [number, number] = [90, 460];
  /** Where the outside view is seen from: right, up and towards the front, in home sizes. */
  eye: [number, number, number] = [0.98, 0.24, 1.2];
  /** Height of the ground at the home, below its floor. */
  base = -0.16;
  constructor(public hw: number, public hd: number, public doors: { x: number; z: number; side: number; width: number }[], seed: number, near = 46) { this.r = dice(seed); this.plants = new Plants(this.r, near); }
  /** Distance from the home's outline box. */
  off = (x: number, z: number) => fromBox(x, z, this.hw, this.hd);

  /** Plants `n` of something where `ok` allows it, between two distances from the home. */
  scatter(n: number, r0: number, r1: number, ok: (x: number, z: number) => boolean, put: (x: number, z: number, y: number) => void) {
    for (let i = 0; i < n; i++) {
      const a = this.r.in(0, Math.PI * 2), q = Math.sqrt(mix(r0 * r0, r1 * r1, this.r())), x = Math.cos(a) * q, z = Math.sin(a) * q;
      if (this.off(x, z) > 2 && ok(x, z)) put(x, z, this.ground.height(x, z));
    }
  }
}

export function siteFor(place: Place, fr: Frame, hw: number, hd: number, doors: Entrance[], deck: Pt[][], raised = 0): Site {
  const d = doors.map((e) => { const p = fr.in(e.at); const n = fr.in({ x: fr.c.x + [0, 1, 0, -1][e.side], y: fr.c.y + [1, 0, -1, 0][e.side] }); return { x: p.x, z: p.y, side: Math.round((Math.atan2(n.x, n.y) / Math.PI) * 2 + 4) % 4, width: e.width }; });
  // terraces belong to the home: nothing grows on them
  let w = hw, h = hd;
  for (const poly of deck) for (const p of poly) { const q = fr.in(p); w = Math.max(w, Math.abs(q.x)); h = Math.max(h, Math.abs(q.y)); }
  const s = new Site(w, h, d, 7);
  if (raised) s.base = -raised;
  PLACE[place as Exclude<Place, 'block'>](s);
  return s;
}

const greens = (a: number, b = a, c = a): Spot['tint'] => [a, b, c];
/** Grass with lighter and darker patches. */
export const meadow = (x: number, z: number, k = 1): Spot['tint'] => { const n = fbm(x, z, 26), m = noise(x, z, 5, 4) * 0.08; return greens(k * (1 + n * 0.26 + m), k * (1 + n * 0.16 + m), k * (1 + n * 0.02)); };

const PLACE: Record<Exclude<Place, 'block'>, (s: Site) => void> = {
  lawn(s) {
    s.ground = { radius: 420, height: (x, z) => s.base + step(90, 320, Math.hypot(x, z)) * (fbm(x, z, 130) + 0.7) * 9, look: (x, z) => ({ tint: meadow(x, z) }) };
    s.shadow = 0; s.haze = [80, 420];
    s.scatter(420, 120, 330, (x, z) => fbm(x, z, 70, 9) > -0.08, (x, z, y) => s.plants.add(s.r() < 0.75 ? 'oak' : 'birch', x, y, z, s.r.in(9, 16)));
    doorSteps(s);
  },

  lake(s) {
    const wy = s.base - 1.15, home = Math.hypot(s.hw, s.hd);
    // the shore as a distance from the home for each direction: close in front and to the left, far on the land side
    const shore = (x: number, z: number) => {
      const a = Math.atan2(z, x), to = Math.abs(Math.atan2(Math.sin(a - 2.15), Math.cos(a - 2.15))); // from the front left
      return home + 9 + step(1.4, 1.95, to) * 420 + fbm(x, z, 24) * 5 + Math.sin(a * 5) * 1.6;
    };
    const beyond = (x: number, z: number) => 205 + fbm(x, z, 90, 4) * 46;
    s.water = { y: wy };
    s.ground = {
      radius: 470, colors: { sand: '#a89a80', soil: '#54492f' },
      height: (x, z) => {
        const d = Math.hypot(x, z), near = shore(x, z), far = beyond(x, z), flat = 1 - step(0, 14, s.off(x, z));
        const land = s.base + (1 - flat) * fbm(x, z, 22) * 0.35 + step(40, 260, d) * (fbm(x, z, 120, 2) + 0.55) * 24 + step(230, 460, d) * ridges(x, z, 210, 6) * 74;
        if (near > 300) return land;
        const inner = near - d, outer = d - far; // how far onto dry land, on this side or across
        const on = Math.max(inner, outer), dip = step(-9, 7, on);
        const bank = wy + (on > 0 ? Math.min(on * 0.2, 1.15) : Math.max(on * 0.3, -5));
        return mix(bank, Math.max(land, wy + 1), dip * step(1, 9, on));
      },
      look: (x, z, h, slope) => {
        const above = h - wy, edge = 1 - step(0.12, 0.6, above + noise(x, z, 4) * 0.15), d = Math.hypot(x, z);
        const wood = step(60, 110, d) * step(1.5, 4, above);
        return { tint: wood ? greens(mix(1, 0.52, wood), mix(1, 0.62, wood), mix(1, 0.6, wood)) : meadow(x, z, 0.98), sand: edge * (1 - step(110, 170, d)), rock: step(0.75, 1.15, slope) * step(20, 40, h), soil: wood * 0.3 };
      },
    };
    const dry = (x: number, z: number, m = 0.9) => s.ground.height(x, z) > wy + m;
    const open = (x: number, z: number) => z > -4 && x > -4 - home * 0.4 && Math.abs(Math.atan2(x, z) - 0.68) < 0.62; // keeps the picture from outside free
    s.scatter(74, home + 7, 44, (x, z) => dry(x, z) && !open(x, z) && (z < s.hd * 0.5 || Math.abs(x) > s.hw + 9), (x, z, y) => { const k = s.r(); s.plants.add(k < 0.4 ? 'birch' : k < 0.72 ? 'spruce' : 'pine', x, y, z, s.r.in(7, 13)); });
    s.scatter(1500, 48, 330, (x, z) => dry(x, z, 1.1) && !(open(x, z) && Math.hypot(x, z) < 85) && fbm(x, z, 40, 8) > -0.32, (x, z, y) => { const k = s.r(); s.plants.add(k < 0.6 ? 'spruce' : k < 0.8 ? 'pine' : 'birch', x, y, z, s.r.in(9, 17)); });
    s.scatter(700, 14, 62, (x, z) => { const h = s.ground.height(x, z) - wy; return h > -0.35 && h < 0.22 && noise(x, z, 9, 3) > -0.12; }, (x, z, y) => s.plants.add('reeds', x, y, z, s.r.in(1.1, 1.8)));
    s.scatter(2600, home, 36, (x, z) => dry(x, z, 0.5) && s.off(x, z) > 3.5 && noise(x, z, 7, 5) > 0.05, (x, z, y) => s.plants.add('grass', x, y, z, s.r.in(0.2, 0.42)));
    s.scatter(16, home + 4, 46, (x, z) => { const h = s.ground.height(x, z) - wy; return h > -0.3 && h < 0.6; }, (x, z, y) => rock(s.solid, x, y, z, s.r.in(0.3, 0.85), s.r));
    jetty(s, wy);
    path(s, 26);
  },

  garden(s) {
    s.eye = [0.8, 0.3, 1.25];
    const street = s.hd + 11.5, plot = Math.max(12.5, s.hw + 6), back = -(s.hd + 17);
    s.ground = { radius: 420, height: (x, z) => s.base + step(110, 330, Math.hypot(x, z)) * (fbm(x, z, 140) + 0.8) * 10, look: (x, z) => ({ tint: meadow(x, z, 1.03) }) };
    const y = s.base, S = s.solid.place(0, 0, 0), F = s.far.place(0, 0, 0);
    flat(F, -230, 230, street, street + 2, y + 0.05, '#a3a19b'); flat(F, -230, 230, street + 2, street + 8.4, y + 0.025, '#4e5052'); flat(F, -230, 230, street + 8.4, street + 10.4, y + 0.05, '#a3a19b');
    for (const z of [street + 2, street + 8.25]) F.box(-230, y, z, 230, y + 0.09, z + 0.15, C('#bdbab2'));
    // hedges around the garden, open to the street at the path and the drive
    const door = s.doors[0], px = door && door.side === 0 ? door.x : 0, drive = px > 0 ? -(plot - 2.6) : plot - 2.6;
    const hedge = (x0: number, z0: number, x1: number, z1: number, h: number) => {
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.62);
      for (let i = 0; i <= n; i++) s.plants.add('bush', mix(x0, x1, i / n), y - 0.1, mix(z0, z1, i / n), h * s.r.in(0.95, 1.08), '#c4dcb4');
    };
    for (let x = -plot; x <= plot; x += 0.62) if (Math.abs(x - px) > 1.1 && Math.abs(x - drive) > 2.1) s.plants.add('bush', x, y - 0.1, street - 0.5, 1.15 * s.r.in(0.95, 1.08), '#c4dcb4');
    hedge(-plot, street - 1.1, -plot, back, 1.7); hedge(plot, street - 1.1, plot, back, 1.7); hedge(-plot + 0.6, back, plot - 0.6, back, 1.7);
    // drive with a car, and paving to the door
    flat(S, drive - 1.6, drive + 1.6, s.hd - 3, street, y + 0.02, '#8f8c86'); car(s, drive, y + 0.02, s.hd + 3.2, Math.PI, '#5b7487');
    if (door?.side === 0) for (let z = door.z + 0.75; z < street; z += 0.62) S.box(px - 0.6, y - 0.05, z, px + 0.6, y + 0.03, z + 0.56, C('#a9a69f'));
    // trees and beds
    const spot = (x: number, z: number, k: 'oak' | 'birch', h: number) => { if (s.off(x, z) > 2.6) s.plants.add(k, x, y, z, h); };
    spot(-plot + 3.2, street - 3.4, 'birch', 7.5); spot(-plot + 4, back + 4.5, 'oak', 6.5); spot(plot - 4.5, back + 5, 'oak', 7.5); spot(plot - 9, back + 3.4, 'birch', 8.5);
    for (let i = 0; i < 26; i++) { const x = s.r.in(-s.hw, s.hw); if (s.doors.every((d) => Math.abs(d.x - x) > 1.4)) s.plants.add(s.r() < 0.4 ? 'bush' : 'grass', x, y, s.hd + s.r.in(0.5, 0.95), s.r.in(0.35, 0.62), s.r.pick(['#ffffff', '#d8e6c8', '#ffd9e6', '#e4dcff'])); }
    // the neighbours, on both sides of the street and behind
    const lot = plot * 2 + 1, look = () => ({ tint: s.r.pick(['#d9b49c', '#e0d6cc', '#d9d0ba', '#c0a090', '#d6d3cd']), brick: s.r() < 0.55, roof: s.r.pick(['#8c5241', '#56534f', '#7d4a3b', '#3f4145']) });
    const villa = (x: number, z: number, turn: number) => house(s, { x, y, z, turn, w: s.r.in(11, 15), d: s.r.in(7.6, 9), storeys: s.r() < 0.5 ? 1 : 2, h: 2.75, pitch: s.r.in(34, 45), ...look() });
    for (let k = -4; k <= 4; k++) {
      if (k) { villa(k * lot + s.r.in(-1.5, 1.5), s.r.in(-2.5, 1.5), 0); for (const e of [-1, 1]) { s.plants.add('oak', k * lot + e * s.r.in(8, 10), y, s.r.in(-16, -9), s.r.in(6, 10)); if (Math.abs(k) < 3) s.plants.add('birch', k * lot + e * 9.5, y, street - 3, s.r.in(5, 8)); } }
      villa(k * lot + 6 + s.r.in(-2, 2), street + 21 + s.r.in(-1, 2), Math.PI); s.plants.add('oak', k * lot - 5, y, street + 17 + s.r.in(-3, 8), s.r.in(7, 11));
      villa(k * lot + s.r.in(-3, 3), back - 15 + s.r.in(-2, 2), s.r() < 0.5 ? 0 : Math.PI); s.plants.add(s.r() < 0.5 ? 'oak' : 'birch', k * lot + 11, y, back - s.r.in(5, 22), s.r.in(7, 11));
      for (let i = 0; i < 9; i++) if (Math.abs(k) < 3) s.plants.add('bush', (k - 0.5) * lot + (i / 9) * lot, y, street + 11, 1.3, '#c4dcb4');
    }
    for (const x of [-34, 4, 42]) lamp(s, x, y, street + 1.4, 5.2);
    car(s, -24, y + 0.02, street + 3.2, -Math.PI / 2, '#8c2f2b'); car(s, 27, y + 0.02, street + 7.2, Math.PI / 2, '#d9dadb');
    s.scatter(650, 70, 310, (x, z) => (z < back - 26 || z > street + 32 || Math.abs(x) > lot * 4.6) && fbm(x, z, 60, 3) > -0.1, (x, z, h) => s.plants.add(s.r() < 0.8 ? 'oak' : 'spruce', x, h, z, s.r.in(8, 15)));
    s.haze = [80, 420];
    doorSteps(s);
  },

  coast(s) {
    s.eye = [1.12, 0.3, 1.02];
    const home = Math.hypot(s.hw, s.hd), sea = s.base - 3.4;
    // the beach runs along the front, turned a little so that the sea also shows beside the home
    const out = (x: number, z: number) => z * 0.5 - x * 0.87 - home * 0.8 - 7 + fbm(x, z, 60, 3) * 5;
    s.water = { y: sea, deep: '#1f5566', shallow: '#7fb0a4' };
    s.ground = {
      radius: 480, colors: { sand: '#c0b8a4' },
      height: (x, z) => {
        const o = out(x, z), flat = 1 - step(0, 9, s.off(x, z));
        const dunes = s.base + (fbm(x, z, 19) * 1.7 + ridges(x, z, 34, 2) * 1.5 - 0.7) * (1 - flat) * (1 - step(6, 20, o)) + step(70, 330, Math.hypot(x, z)) * (1 - step(-40, 10, o)) * (fbm(x, z, 120) + 0.7) * 11;
        return mix(dunes, sea + 0.9 - (o - 22) * 0.055, step(6, 24, o)) ;
      },
      look: (x, z, _h, slope) => {
        const o = out(x, z), bare = step(-0.05, 0.42, noise(x, z, 9, 5) + slope * 0.55 + step(-8, 10, o) * 0.9 - 0.18 * step(40, 80, Math.hypot(x, z)) - 0.35 * (1 - step(8, 22, s.off(x, z))));
        const wet = 1 - 0.3 * step(33, 38.5, o);
        return { tint: o > 12 ? greens(wet, wet, wet) : meadow(x, z, 1.05).map((v, i) => v * [1.18, 1.02, 0.95][i]) as Spot['tint'], sand: bare };
      },
    };
    const dune = (x: number, z: number) => out(x, z) < 11;
    s.scatter(3000, home, 48, (x, z) => dune(x, z) && s.off(x, z) > 2.4 && noise(x, z, 9, 5) < 0.4 && noise(x, z, 9, 5) > -0.3, (x, z, y) => s.plants.add('grass', x, y, z, s.r.in(0.45, 0.85), '#ffeec4'));
    s.scatter(90, home + 4, 44, (x, z) => out(x, z) < -8, (x, z, y) => s.plants.add('bush', x, y, z, s.r.in(0.6, 1.4), '#dfe6c0'));
    s.scatter(9, home + 9, 44, (x, z) => out(x, z) < -16 && z < 0, (x, z, y) => s.plants.add('pine', x, y, z, s.r.in(4.5, 7)));
    s.scatter(520, 70, 330, (x, z) => out(x, z) < -55 && fbm(x, z, 50, 2) > -0.1, (x, z, y) => s.plants.add('pine', x, y, z, s.r.in(6, 11)));
    for (const [x, z, t] of [[-46, -34, 0.3], [40, -38, -0.2], [74, 8, 0.5], [92, -46, 0.1]]) house(s, { x, y: s.ground.height(x, z) - 0.3, z, turn: t, w: 11, d: 6.5, storeys: 1, h: 2.6, pitch: 42, tint: s.r.pick(['#ffffff', '#3a3d40', '#b4553f']), brick: false, roof: '#6d6a66' });
    // boardwalk over the dunes to the beach
    const dir = new THREE.Vector2(-0.8, 0.6), a = new THREE.Vector2(0, s.hd + 1.2);
    s.solid.place(0, 0, 0);
    for (let i = 0; i < 74; i++) {
      const p = a.clone().addScaledVector(dir, i * 0.42);
      if (s.off(p.x, p.y) < 1) continue;
      s.solid.place(p.x, s.ground.height(p.x, p.y) + 0.12, p.y, Math.atan2(dir.x, dir.y)).box(-0.75, -0.05, -0.185, 0.75, 0.02, 0.185, C(i % 3 ? '#a3927a' : '#b1a188'));
    }
    s.scatter(12, 30, 70, (x, z) => out(x, z) > 24 && out(x, z) < 44, (x, z, y) => rock(s.solid, x, y, z, s.r.in(0.25, 0.7), s.r, '#77736c'));
    s.haze = [110, 480];
    path(s, 24);
  },

  pond,

  forest(s) {
    const home = Math.hypot(s.hw, s.hd), clear = home + 7.5, whole = clear + 15;
    // so many trees behind each other are slow to draw: whole ones only in the first rows
    s.plants = new Plants(s.r, whole, clear + 6);
    s.ground = {
      radius: 400, colors: { soil: '#5a4a34' },
      height: (x, z) => s.base + (1 - (1 - step(0, 12, s.off(x, z)))) * fbm(x, z, 26) * 0.9 + step(50, 260, Math.hypot(x, z)) * (fbm(x, z, 110, 2) + 0.6) * 20,
      look: (x, z) => { const w = step(clear - 2, clear + 9, Math.hypot(x, z) + noise(x, z, 6) * 3); return { tint: meadow(x, z, mix(1, 0.7, w)), soil: w * (0.55 + noise(x, z, 5, 2) * 0.35) }; },
    };
    // a gap in the trees where the outside view looks in
    const gap = (x: number, z: number) => Math.abs(Math.atan2(x, z) - 0.68) < 0.42 && Math.hypot(x, z) < 38;
    s.scatter(150, clear, 45, (x, z) => !gap(x, z), (x, z, y) => { const k = s.r(); s.plants.add(k < 0.46 || (k > 0.78 && Math.hypot(x, z) > whole) ? 'spruce' : k < 0.78 ? 'pine' : k < 0.93 ? 'birch' : 'oak', x, y, z, s.r.in(10, 18)); });
    s.scatter(1050, 47, 200, () => true, (x, z, y) => { const k = s.r(); s.plants.add(k < 0.56 ? 'spruce' : k < 0.86 ? 'pine' : 'birch', x, y, z, s.r.in(12, 20)); });
    s.scatter(70, clear - 1, 42, (x, z) => !gap(x, z), (x, z, y) => s.plants.add('bush', x, y, z, s.r.in(0.5, 1.2), '#bcd6a4'));
    s.scatter(1200, home, 34, () => true, (x, z, y) => s.plants.add('grass', x, y, z, s.r.in(0.2, 0.46), '#dcecc0'));
    s.scatter(14, clear - 2, 36, () => true, (x, z, y) => rock(s.solid, x, y, z, s.r.in(0.3, 1), s.r, '#7c7f74'));
    woodpile(s);
    path(s, 30);
    s.haze = [40, 300];
  },

  mountains(s) {
    s.eye = [0.98, 0.2, 1.2];
    const home = Math.hypot(s.hw, s.hd);
    // the peaks stand behind the home and to its left; the valley opens to the front
    const wall = (x: number, z: number) => step(-0.55, 0.75, (-z * 0.86 - x * 0.5) / Math.max(1, Math.hypot(x, z)));
    s.ground = {
      radius: 560, crags: true, colors: { rock: '#86888b', sand: '#eef2f6', soil: '#5a4c38' },
      height: (x, z) => {
        const d = Math.hypot(x, z), w = wall(x, z), pad = step(0, 14, s.off(x, z));
        return s.base + pad * (fbm(x, z, 30) * 0.8 + (-z * 0.04 - x * 0.01) * step(6, 40, s.off(x, z))) + step(90, 440, d) * (0.14 + w * 0.86) * (ridges(x, z, 190, 3) * 112 + fbm(x, z, 90) * 12) - step(60, 300, d) * (1 - w) * 24;
      },
      look: (x, z, h, slope) => {
        const high = h + fbm(x, z, 28) * 9, rocky = Math.max(step(0.5, 0.85, slope + noise(x, z, 14) * 0.18), step(30, 48, high)), snow = step(47, 62, high) * (1 - step(1.15, 1.75, slope));
        const wood = step(70, 120, Math.hypot(x, z)) * (1 - rocky) * 0.55;
        return { tint: snow > 0.02 || rocky > 0.5 ? greens(1) : meadow(x, z, 1.06).map((v) => v * (1 - wood * 0.7)) as Spot['tint'], rock: rocky * (1 - snow), sand: snow };
      },
    };
    const open = (x: number, z: number) => Math.abs(Math.atan2(x, z) - 0.68) < 0.6 && Math.hypot(x, z) < 60, behind = (x: number, z: number) => (-x * 0.7 - z * 0.71) / Math.hypot(x, z) > 0.9;
    s.scatter(46, home + 8, 45, (x, z) => !open(x, z) && !behind(x, z) && noise(x, z, 17, 6) > -0.02, (x, z, y) => s.plants.add('spruce', x, y, z, s.r.in(6, 14)));
    s.scatter(2100, 48, 360, (x, z) => { const h = s.ground.height(x, z); return !open(x, z) && h < 34 && !(behind(x, z) && Math.hypot(x, z) < 150) && fbm(x, z, 55, 6) > -0.12 && Math.abs(s.ground.height(x + 3, z) - h) < 3; }, (x, z, y) => s.plants.add('spruce', x, y, z, s.r.in(8, 16)));
    s.scatter(1300, home, 40, () => true, (x, z, y) => s.plants.add('grass', x, y, z, s.r.in(0.18, 0.4)));
    s.scatter(230, home + 1, 32, (x, z) => noise(x, z, 6, 9) > 0.05, (x, z, y) => s.plants.add('grass', x, y, z, s.r.in(0.18, 0.3), s.r.pick(['#ffe27a', '#ffffff', '#e2a8ff', '#ff9d9d'])));
    s.scatter(16, home + 4, 44, (x, z) => !open(x, z), (x, z, y) => rock(s.solid, x, y, z, s.r.in(0.3, 1.5), s.r, '#8d8f90'));
    fence(s, home + 11);
    path(s, 26);
    s.haze = [160, 900];
  },
};

// ------------------------------------------------------------------ things that stand around

/** A flat strip on level ground. */
export const flat = (m: Mass, x0: number, x1: number, z0: number, z1: number, y: number, color: string) => m.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], C(color));

/** A slab in front of each outside door, as the ground is a little lower than the floor. */
export function doorSteps(s: Site) {
  // a step in front of each door, and more down from it when the home stands higher
  const up = -0.03 - s.base, n = Math.max(1, Math.round(up / 0.17));
  for (const d of s.doors) for (let i = 1; i < n; i++) s.solid.place(d.x, 0, d.z, (d.side * Math.PI) / 2).box(-d.width / 2 - 0.2, s.base - 0.1, 0.62 + (i - 1) * 0.3, d.width / 2 + 0.2, -0.03 - (up * i) / n, 0.62 + i * 0.3, C('#a7a39b'));
  for (const d of s.doors) s.solid.place(d.x, 0, d.z, (d.side * Math.PI) / 2).box(-d.width / 2 - 0.2, s.base - 0.1, 0, d.width / 2 + 0.2, -0.03, 0.62, C('#a7a39b'));
}

/** Stepping stones from the front door out into the open. */
function path(s: Site, len: number) {
  doorSteps(s);
  const d = s.doors[0];
  if (!d) return;
  const a = (d.side * Math.PI) / 2, dir = new THREE.Vector2(Math.sin(a), Math.cos(a)), p = new THREE.Vector2(d.x, d.z).addScaledVector(dir, 1);
  let turn = 0;
  const bend = s.r.pick([-1, 1]) * 0.05;
  for (let i = 0; i < len; i++) {
    const h = s.ground.height(p.x, p.y);
    if (s.water && h < s.water.y + 0.3) break;
    s.solid.place(p.x, h, p.y, a + turn + s.r.in(-0.12, 0.12)).box(-0.42, -0.1, -0.26, 0.42, 0.035, 0.26, C(i % 2 ? '#98958d' : '#a6a299'));
    turn += bend;
    p.add(new THREE.Vector2(Math.sin(a + turn), Math.cos(a + turn)).multiplyScalar(0.74));
  }
}

function jetty(s: Site, wy: number) {
  // out from the shore straight in front of the home
  let z = s.hd + 3;
  while (z < 60 && s.ground.height(-s.hw * 0.4, z) > wy + 0.35) z += 0.25;
  const x = -s.hw * 0.4, S = s.solid.place(x, 0, z), y = wy + 0.42, wood = ['#9a8770', '#a69379', '#8f7d67'];
  for (let i = 0; i < 44; i++) S.box(-0.85, y - 0.045, i * 0.25 - 1, 0.85, y, i * 0.25 - 0.77, C(wood[i % 3]), true);
  for (const e of [-0.72, 0.72]) { S.box(e - 0.05, y - 0.2, -1, e + 0.05, y - 0.045, 10, C('#7a6a56'), true); for (const k of [0.6, 3.6, 6.6, 9.8]) S.add(new THREE.CylinderGeometry(0.075, 0.075, 3, 8), C('#75654f'), new THREE.Matrix4().makeTranslation(e * 1.14, y - 1.1, k)); }
  // a rowing boat tied up beside it
  S.place(x + 1.95, wy, z + 6.2, 0.1);
  const ring = (t: number): [number, number] => [Math.pow(1 - Math.pow(Math.abs(t), 2.6), 0.7) * 0.68 * (t < 0 ? 0.92 : 1), 0.36 + t * t * 0.17], N = 12, hull = C('#e8e4da'), inside = C('#a27b50');
  for (let i = 0; i < N; i++) {
    const t0 = (i / N) * 2 - 1, t1 = ((i + 1) / N) * 2 - 1, [w0, h0] = ring(t0), [w1, h1] = ring(t1), z0 = t0 * 1.9, z1 = t1 * 1.9, b0 = w0 * 0.55, b1 = w1 * 0.55;
    S.quad([b0, -0.12, z0], [b1, -0.12, z1], [w1, h1, z1], [w0, h0, z0], hull); S.quad([-b1, -0.12, z1], [-b0, -0.12, z0], [-w0, h0, z0], [-w1, h1, z1], hull);
    S.quad([w0 * 0.93, h0, z0], [w1 * 0.93, h1, z1], [b1, 0.06, z1], [b0, 0.06, z0], inside); S.quad([-w1 * 0.93, h1, z1], [-w0 * 0.93, h0, z0], [-b0, 0.06, z0], [-b1, 0.06, z1], inside);
    S.quad([-b0, 0.06, z0], [-b1, 0.06, z1], [b1, 0.06, z1], [b0, 0.06, z0], inside);
    S.quad([w0, h0, z0], [w1, h1, z1], [w1 * 0.93, h1, z1], [w0 * 0.93, h0, z0], C('#7b4a31')); S.quad([-w1, h1, z1], [-w0, h0, z0], [-w0 * 0.93, h0, z0], [-w1 * 0.93, h1, z1], C('#7b4a31'));
  }
  for (const k of [-0.75, 0.35]) S.box(-0.6, 0.24, k, 0.6, 0.28, k + 0.24, C('#b08a5e'), true);
}

function woodpile(s: Site) {
  const S = s.solid.place(-s.hw - 1.5, s.base, -s.hd * 0.4, Math.PI / 2), end = ['#d9b98a', '#c9a676', '#e0c49a'];
  for (let row = 0; row < 7; row++) for (let i = 0; i < 17 - (row % 2); i++) {
    const g = new THREE.CylinderGeometry(0.075, 0.075, 0.42, 7);
    S.add(g, C(end[(row + i * 2) % 3]), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(-1.25 + i * 0.152 + (row % 2) * 0.076, 0.14 + row * 0.132, 0));
  }
  for (const e of [-1.42, 1.38]) S.box(e, 0, -0.2, e + 0.06, 1.35, 0.2, C('#6b573f'));
  S.quad([-1.6, 1.28, 0.42], [1.6, 1.28, 0.42], [1.6, 1.45, -0.4], [-1.6, 1.45, -0.4], C('#4c4a47')); S.quad([-1.6, 1.26, 0.42], [-1.6, 1.43, -0.4], [1.6, 1.43, -0.4], [1.6, 1.26, 0.42], C('#4c4a47'));
}

/** Split-rail fence around the back and the left. */
function fence(s: Site, r: number) {
  const S = s.solid, pts: [number, number, number][] = [];
  for (let a = 2.2; a < 5.2; a += 2.3 / r) { const x = Math.sin(a) * r, z = Math.cos(a) * r; pts.push([x, s.ground.height(x, z), z]); }
  pts.forEach((p, i) => {
    S.place(...p).box(-0.06, -0.3, -0.06, 0.06, 1.15, 0.06, C('#7f6d57'));
    const q = pts[i + 1];
    if (!q) return;
    for (const h of [0.5, 0.95]) { const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]); S.place(0, 0, 0).add(new THREE.CylinderGeometry(0.045, 0.05, d.length() + 0.3, 6), C('#8d7a62'), new THREE.Matrix4().compose(new THREE.Vector3(...p).addScaledVector(d, 0.5).add(new THREE.Vector3(0, h, 0)), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1))); }
  });
}

export function lamp(s: Site, x: number, y: number, z: number, h: number, turn = 0) {
  const S = s.solid.place(x, y, z, turn), c = C('#3b3e41');
  S.add(new THREE.CylinderGeometry(0.045, 0.075, h, 8), c, new THREE.Matrix4().makeTranslation(0, h / 2, 0));
  S.box(-0.03, h - 0.06, 0, 0.03, h, 1.1, c, true); S.box(-0.13, h - 0.05, 0.75, 0.13, h + 0.05, 1.3, c);
  s.lamps.place(x, y, z, turn).quad([-0.1, h - 0.055, 0.8], [0.1, h - 0.055, 0.8], [0.1, h - 0.055, 1.25], [-0.1, h - 0.055, 1.25], C('#fff4dc'));
}

export interface HouseSpec { x: number; y: number; z: number; turn: number; w: number; d: number; storeys: number; h: number; pitch: number; tint: string; brick: boolean; roof: string; /** Width of a window and the wall beside it (m). */ bay?: number; /** Nothing on the short sides. */ row?: boolean }
/** A neighbour: walls, windows, a door and a roof, light enough to have many. */
export function house(s: Site, o: HouseSpec) {
  const near = Math.hypot(o.x, o.z) < 62, W = o.brick ? s.brick : s.far, H = o.storeys * o.h + 0.25, hw = o.w / 2, hd = o.d / 2, wall = C(o.brick ? o.tint : o.tint === '#ffffff' ? '#e9e6df' : o.tint);
  const all = [W, s.far, s.glass, s.lamps, s.roof];
  for (const m of all) m.place(o.x, o.y, o.z, o.turn);
  W.box(-hw, -0.4, -hd, hw, H, hd, wall);
  s.far.box(-hw - 0.03, -0.5, -hd - 0.03, hw + 0.03, 0.3, hd + 0.03, C('#6b6a68'));
  const white = C('#eceae5'), bay = o.bay ?? 2.6, door = Math.floor(o.w / bay / 2);
  const window = (side: number, u: number, y: number, w: number, h: number, isDoor = false) => {
    const pane = s.r() < 0.3 ? s.lamps : s.glass, tone = C(s.r.pick(['#4d5a63', '#5d6b74', '#6d7a82', '#434e56']));
    const at = (du: number, dy: number, k: number): [number, number, number] => (side === 0 ? [u + du, y + dy, hd + k] : side === 2 ? [u - du, y + dy, -hd - k] : side === 1 ? [hw + k, y + dy, u - du] : [-hw - k, y + dy, u + du]);
    const f = 0.07;
    s.far.quad(at(-w / 2 - f, -f, 0.02), at(w / 2 + f, -f, 0.02), at(w / 2 + f, h + f, 0.02), at(-w / 2 - f, h + f, 0.02), isDoor ? C('#4a5a50') : white);
    if (isDoor) return;
    if (near) for (const e of [-1, 1]) { const m = (e * w) / 4, q = w / 4 - 0.03; pane.quad(at(m - q, 0, 0.03), at(m + q, 0, 0.03), at(m + q, h, 0.03), at(m - q, h, 0.03), tone); }
    else pane.quad(at(-w / 2, 0, 0.03), at(w / 2, 0, 0.03), at(w / 2, h, 0.03), at(-w / 2, h, 0.03), tone);
  };
  for (let k = 0; k < o.storeys; k++) {
    const y = k * o.h + 1.15;
    const n = Math.max(2, Math.round(o.w / bay));
    for (let i = 0; i < n; i++) { const u = -hw + ((i + 0.5) / n) * o.w; for (const side of [0, 2]) if (!k && side === 0 && i === door) window(side, u, 0.3, 0.95, 2.1, true); else window(side, u, y, Math.min(1.5, bay * 0.55), 1.25); }
    if (!o.row) for (const side of [1, 3]) for (const u of o.d > 7 ? [-o.d / 4, o.d / 4] : [0]) window(side, u, y, 1.05, 1.25);
  }
  gable(s.roof, o.brick ? s.brick : s.far, hw, hd, H, o.pitch, C(o.roof), wall, 0.4);
  for (let k = -1; k <= 1; k += o.w > 24 ? 1 : 2) if (o.w > 24 || k > 0) { const t = Math.tan((o.pitch * Math.PI) / 180) * hd; (o.brick ? s.brick : s.far).box(k * hw * 0.6 - 0.3, H + t * 0.6, -0.3, k * hw * 0.6 + 0.3, H + t + 0.75, 0.3, wall); }
}

/** A pitched roof with its ridge along x, over walls of height `y`. */
export function gable(R: Mass, W: Mass, hw: number, hd: number, y: number, pitch: number, roof: THREE.Color, wall: THREE.Color, over = 0.45, B = W, v0 = 0) {
  const t = Math.tan((pitch * Math.PI) / 180), top = y + hd * t, e = hd + over, ye = y - over * t, x = hw + over * 0.6, l = Math.hypot(e, top - ye), th = 0.14, white = C('#dedbd4');
  for (const s of [1, -1]) {
    const a: [number, number, number] = [-x * s, ye + th, e * s], b: [number, number, number] = [x * s, ye + th, e * s];
    R.quad(a, b, [x * s, top + th, 0], [-x * s, top + th, 0], roof, 2 * x, l);
    B.quad([x * s, ye - 0.03, e * s], [-x * s, ye - 0.03, e * s], [-x * s, top - 0.03, 0], [x * s, top - 0.03, 0], white); // underside
    B.quad([-x * s, ye - 0.05, e * s], [x * s, ye - 0.05, e * s], [x * s, ye + th, e * s], [-x * s, ye + th, e * s], white); // eaves board
    // gable wall, and the board along the roof's edge
    W.tri([hw * s, y, hd * s], [hw * s, y, -hd * s], [hw * s, top, 0], wall, v0);
    for (const k of [1, -1]) {
      const p: [number, number, number] = [x * s, ye - 0.05, e * k], q: [number, number, number] = [x * s, top - 0.05, 0], q2: [number, number, number] = [x * s, top + th, 0], p2: [number, number, number] = [x * s, ye + th, e * k];
      if (s * k > 0) B.quad(p, q, q2, p2, white); else B.quad(q, p, p2, q2, white);
    }
  }
}

const cars = new Map<string, THREE.BufferGeometry>();
/** A parked car, its nose towards its own +z. */
export function car(s: Site, x: number, y: number, z: number, turn: number, color: string) {
  const near = Math.hypot(x, z) < 50, S = near ? s.solid : s.far;
  const side = (key: string, pts: [number, number][], w: number, bevel: number) => {
    let g = cars.get(key);
    if (!g) {
      const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
      g = new THREE.ExtrudeGeometry(sh, { depth: w - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
      g.translate(0, 0, -(w - 2 * bevel) / 2).rotateY(-Math.PI / 2);
      cars.set(key, g);
    }
    return g;
  };
  S.place(x, y, z, turn); s.glass.place(x, y, z, turn);
  S.add(side('body', [[-1.98, 0.32], [1.95, 0.32], [2.02, 0.55], [1.92, 0.74], [0.95, 0.9], [-1.9, 0.94], [-2.04, 0.7]], 1.76, 0.09), C(color));
  s.glass.add(side('cabin', [[-1.75, 0.92], [0.98, 0.88], [0.22, 1.34], [-1.25, 1.36]], 1.5, 0.08), C('#1c2226'));
  S.add(side('top', [[-1.2, 1.4], [0.18, 1.38], [0.1, 1.43], [-1.1, 1.45]], 1.36, 0.04), C(color));
  for (const [k, e] of [[-1.22, -1], [-1.22, 1], [1.24, -1], [1.24, 1]]) {
    S.add(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14), C('#17181a'), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(e * 0.78, 0.33, k));
    S.add(new THREE.CylinderGeometry(0.2, 0.2, 0.25, 10), C('#a7abae'), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(e * 0.785, 0.33, k));
  }
  for (const e of [-0.62, 0.62]) { S.box(e - 0.2, 0.6, 2.02, e + 0.2, 0.72, 2.1, C('#e8ecee')); S.box(e - 0.2, 0.62, -2.13, e + 0.2, 0.76, -2.04, C('#8a1f1c')); }
}
