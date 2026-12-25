// Where the names of rooms and things go in the plan, so that they never cover each other: a name that does not fit
// loses its area, then moves a little, then gets smaller, and at last waits until the plan is zoomed in.

import { pointInPoly, type Pt } from './model';

export interface Box { x: number; y: number; w: number; h: number }
export interface TagRoom { id: string; poly: Pt[]; middle: Pt; name: string; area: string; /** Placed before the others. */ first?: boolean }
/** A name at its place: the middle of the text, and the box around it (m). */
export interface Tag { id: string; at: Pt; box: Box; size: number; area: boolean }

export const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Places for a name (px from the middle of the room). */
const NUDGES = [[0, 0], [0, -14], [0, 14], [0, -26], [0, 26], [-18, 0], [18, 0], [-18, -20], [18, -20], [-18, 20], [18, 20], [-36, 0], [36, 0], [0, -40], [0, 40]];

/** `px` is the size of a screen pixel in metres; `width` measures a text (px); names keep clear of `taken`. */
export function placeTags(rooms: TagRoom[], px: number, width: (text: string, weight: number, size: number) => number, taken: Box[] = []): Tag[] {
  const spans = rooms.map((r) => {
    const xs = r.poly.map((p) => p.x), ys = r.poly.map((p) => p.y);
    return { r, x: Math.min(...xs), y: Math.min(...ys), w: (Math.max(...xs) - Math.min(...xs)) / px, h: (Math.max(...ys) - Math.min(...ys)) / px };
  }).sort((a, b) => Number(!!b.r.first) - Number(!!a.r.first) || b.w * b.h - a.w * a.h);
  const placed: Tag[] = [];
  for (const { r, x, y, w: roomW, h: roomH } of spans) {
    const shapes = [
      ...(r.area ? [{ size: 12, area: true, w: Math.max(width(r.name, 650, 12), width(r.area, 400, 10)) + 16, h: 36 }] : []),
      { size: 12, area: false, w: width(r.name, 650, 12) + 16, h: 22 },
      { size: 10, area: false, w: width(r.name, 650, 10) + 10, h: 17 },
    ];
    const find = (): Tag | null => {
      for (const s of shapes) {
        // a name may stick out of its room a little; the smallest one may stick out further
        if (s.size > 10 && !r.first && (s.w > roomW * 1.3 || s.h > roomH * 1.3)) continue;
        let best: Tag | null = null, cost = Infinity;
        for (const [dx, dy] of NUDGES) {
          const at = { x: r.middle.x + dx * px, y: r.middle.y + dy * px };
          if ((dx || dy) && !pointInPoly(at, r.poly)) continue;
          const top = s.size > 10 ? 15 : 12, box = { x: at.x - (s.w / 2) * px, y: at.y - top * px, w: s.w * px, h: s.h * px };
          if (placed.some((t) => overlaps(t.box, box)) || taken.some((b) => overlaps(b, box))) continue;
          // near the middle, and not out over the next room
          const out = (Math.max(0, x - box.x) + Math.max(0, box.x + box.w - x - roomW * px) + Math.max(0, y - box.y) + Math.max(0, box.y + box.h - y - roomH * px)) / px, c = Math.hypot(dx, dy) + out * 3;
          if (dx === 0 && dy === 0) return { id: r.id, at, box, size: s.size, area: s.area };
          if (c < cost) { cost = c; best = { id: r.id, at, box, size: s.size, area: s.area }; }
        }
        if (best) return best;
      }
      return null;
    };
    const tag = find();
    if (tag) placed.push(tag);
  }
  return placed;
}
