// The TV that hangs on a post (or a wall): where it goes when it is put near one, which post it hangs on, and how it
// follows that post. The link is never stored: a TV whose back touches a post hangs on it. The model is in
// furn/tvmount.ts. Local frame as in furniture.ts: centred, back at y = -d/2.

import { WallStop } from './collide';
import type { Floor, Furniture, HungOn, Pt } from './model';
import { hSection, isColumn, octagon } from './structure';
import { wallSnap } from './wallsnap';

export const TV_MOUNT = 'tv-mount';
export const isTvMount = (kind: string) => kind === TV_MOUNT;

/** Usual screens by their diagonal in inches, and how wide and high (m) they are. */
export const TV_INCHES = [43, 50, 55, 65, 75];
export const tvWidth = (inches: number) => +((inches * 0.0254 * 16) / Math.hypot(16, 9) + 0.012).toFixed(2);
export const tvHeight = (w: number) => +(w * 0.565).toFixed(3);

type Post = Pick<Furniture, 'x' | 'y' | 'rot' | 'w' | 'd' | 'kind'>;
type Spot = { x: number; y: number; rot: number };
const turn = (p: Pt, deg: number): Pt => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }; };
const norm = (deg: number) => +((((deg % 360) + 360) % 360).toFixed(1)) % 360;
const isRound = (p: Post) => p.kind === 'column-round';

/** Half the size of a post in a direction of its own frame. */
function reach(p: Pick<Post, 'kind' | 'w' | 'd'>, n: Pt): number {
  if (p.kind === 'column-round') return Math.hypot((p.w / 2) * n.x, (p.d / 2) * n.y);
  const pts = p.kind === 'column-oct' ? octagon(p.w, p.d) : p.kind === 'column-steel' ? hSection(p.w, p.d) : [{ x: p.w / 2, y: p.d / 2 }, { x: -p.w / 2, y: p.d / 2 }, { x: p.w / 2, y: -p.d / 2 }, { x: -p.w / 2, y: -p.d / 2 }];
  return Math.max(...pts.map((q) => q.x * n.x + q.y * n.y));
}
/** Half the width of the flat side of a post that looks in a direction of its own frame. */
function halfSide(p: Post, deg: number): number {
  if (isRound(p)) return 0;
  const across = Math.abs(Math.round(deg / 90) * 90 - deg) < 1 ? (Math.round(deg / 90) % 2 ? p.w : p.d) : Math.min(p.w, p.d);
  return (p.kind === 'column-oct' ? across * (Math.SQRT2 - 1) : across) / 2;
}

/** The place against the side of a post that looks towards `deg` (in the post's frame, 0 is its +x), `along` it from its middle. */
function against(p: Post, deg: number, d: number, along = 0): Spot {
  const n = turn({ x: 1, y: 0 }, deg), out = reach(p, n) + d / 2;
  const at = turn({ x: n.x * out - n.y * along, y: n.y * out + n.x * along }, p.rot);
  return { x: +(p.x + at.x).toFixed(4), y: +(p.y + at.y).toFixed(4), rot: norm(p.rot + deg - 90) };
}

/** Directions a TV can look from a post: its sides, or every 15° of the room around a round one. */
const sides = (p: Post): number[] => {
  const step = isRound(p) && Math.abs(p.w - p.d) < 0.005 ? 15 : p.kind === 'column-oct' ? 45 : 90, from = step === 15 ? -p.rot : 0;
  return [...Array(360 / step).keys()].map((i) => from + i * step);
};
const apart = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180);
/** Distance (m) from a point to the outside of a post. */
function gapTo(p: Post, at: Pt): number {
  const q = turn({ x: at.x - p.x, y: at.y - p.y }, -p.rot), D = Math.hypot(q.x, q.y);
  if (isRound(p)) return D < 1e-6 ? 0 : Math.max(0, D - reach(p, { x: q.x / D, y: q.y / D }));
  return Math.hypot(Math.max(0, Math.abs(q.x) - p.w / 2), Math.max(0, Math.abs(q.y) - p.d / 2));
}

/** Against the side of `post` nearest to `p` where no wall is in the way. */
function onPost(f: Floor, post: Post, p: Pt, w: number, d: number): Spot | null {
  const q = turn({ x: p.x - post.x, y: p.y - post.y }, -post.rot);
  const deg = isRound(post) ? (Math.atan2(q.y, q.x) * 180) / Math.PI : (Math.atan2(q.y / post.d, q.x / post.w) * 180) / Math.PI;
  const stop = new WallStop(f);
  for (const s of sides(post).sort((a, b) => apart(a, deg) - apart(b, deg))) {
    // on a side wider than the TV it can slide
    const n = turn({ x: 1, y: 0 }, s), room = Math.max(0, halfSide(post, s) - w / 2);
    const at = against(post, s, d, Math.max(-room, Math.min(room, -q.x * n.y + q.y * n.x)));
    if (!stop.hits({ ...at, w, d }, 0.004)) return at;
  }
  return null;
}

/** Where a TV goes near `p`: on the post or the wall that is closest, and rather on a post when it is close to both. */
export function mountSnap(f: Floor, p: Pt, w: number, d: number, post = 0.6, wall = 0.9): Spot | null {
  const near = f.furniture.filter((c) => isColumn(c.kind) && (c.h ?? 9) >= 1).map((c) => ({ c, gap: gapTo(c, p) })).filter((c) => c.gap <= post).sort((a, b) => a.gap - b.gap);
  const ws = wallSnap(f, p, w, d, wall);
  // how far the wall face is: the snapped place is half the depth in front of it
  const n = ws && turn({ x: 0, y: 1 }, ws.rot), toWall = ws && n ? (p.x - ws.x) * n.x + (p.y - ws.y) * n.y + d / 2 : Infinity;
  for (const { c, gap } of near) {
    if (gap > toWall + 0.15) break;
    const at = onPost(f, c, p, w, d);
    if (at) return at;
  }
  return ws;
}

/** The post a TV hangs on: the one its back touches. */
export function postOf(f: Floor, tv: Furniture): Furniture | null {
  if (!isTvMount(tv.kind)) return null;
  const n = turn({ x: 0, y: 1 }, tv.rot), back = { x: tv.x - (n.x * tv.d) / 2, y: tv.y - (n.y * tv.d) / 2 };
  return f.furniture.find((c) => {
    if (!isColumn(c.kind)) return false;
    const m = turn(n, -c.rot), q = turn({ x: back.x - c.x, y: back.y - c.y }, -c.rot);
    return Math.abs(q.x * m.x + q.y * m.y - reach(c, m)) < 0.02 && Math.abs(q.y * m.x - q.x * m.y) < reach(c, { x: -m.y, y: m.x }) + 0.02;
  }) ?? null;
}
/** The TVs on a post. */
export const tvsOn = (f: Floor, post: Furniture): Furniture[] => (isColumn(post.kind) ? f.furniture.filter((x) => isTvMount(x.kind) && postOf(f, x) === post) : []);

/** How much further out the side of a post is, where a TV turned by `rel` from it hangs, once the post has another size. */
export const grown = (post: Post, was: { w: number; d: number }, rel: number): Pt => {
  const n = turn({ x: 0, y: 1 }, rel), by = reach(post, n) - reach({ ...post, ...was }, n);
  return { x: n.x * by, y: n.y * by };
};

/** Changes the size of a TV; one on a post stays against it, with its middle where it was. */
export function resizeTv(f: Floor, tv: Furniture, change: () => void) {
  const post = postOf(f, tv), { x, y, rot, d } = tv;
  change();
  if (!post) return;
  const n = turn({ x: 0, y: 1 }, rot), by = (tv.d - d) / 2;
  tv.x = +(x + n.x * by).toFixed(4); tv.y = +(y + n.y * by).toFixed(4);
}

/** Takes a TV on a post round to its next side (`by` about 90°) that is free of walls. False when it is not on a post. */
export function turnOnPost(f: Floor, tv: Furniture, by: number): boolean {
  const post = postOf(f, tv);
  if (!post) return false;
  const stop = new WallStop(f), now = tv.rot + 90 - post.rot;
  for (let i = 1; i < 4; i++) {
    const at = against(post, now + by * i, tv.d);
    if (!stop.hits({ ...at, w: tv.w, d: tv.d }, 0.004)) { Object.assign(tv, at); break; }
  }
  return true;
}

/** The post it is pictured on in the furniture panel. */
export const picturedOn = (d: number): HungOn => ({ kind: 'column', w: 0.2, d: 0.2, x: 0, y: -d / 2 - 0.1, rot: 0, shown: true });

/** The TV with the post it hangs on as it sees it, so that the model can put its straps around it. Any other piece as it is. */
export function withPost(f: Floor, fu: Furniture): Furniture {
  const c = postOf(f, fu);
  if (!c) return fu;
  const q = turn({ x: c.x - fu.x, y: c.y - fu.y }, -fu.rot), on: HungOn = { kind: c.kind, w: c.w, d: c.d, x: +q.x.toFixed(3), y: +q.y.toFixed(3), rot: norm(c.rot - fu.rot) };
  return { ...fu, on };
}
