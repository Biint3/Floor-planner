// Hammock chairs hang from the ceiling, or from the beam over them: which beam that is, and their symbol in the plan.
// The link is never stored. The model is in furn/hammock.ts. Local frame as in furniture.ts: the back is at y = -d/2.

import type { Floor, Furniture } from './model';
import { isBeam, STRUCTURE } from './structure';

export const HAMMOCK_CHAIR = 'hammock-chair';
export const SUNSET_ARC = 's-decorum-sunset-arc-hammock';
export const isHammock = (kind: string) => kind === HAMMOCK_CHAIR || kind === SUNSET_ARC;

/** The striped cotton of the Sunset Arc, in the order the stripes repeat. */
export const SUNSET_STRIPES = ['#c96a34', '#b3323a', '#45202e', '#5b4684', '#7d8f74', '#dcb458'];

const beamHeight = (kind: string) => STRUCTURE.find((s) => s.kind === kind)!.h;
/** How far under the ceiling the hook is: the height of the deepest beam right over it, 0 without one. */
export function hookDrop(f: Floor, fu: Pick<Furniture, 'x' | 'y'>): number {
  let drop = 0;
  for (const b of f.furniture) {
    if (!isBeam(b.kind)) continue;
    const a = (-b.rot * Math.PI) / 180, dx = fu.x - b.x, dy = fu.y - b.y;
    const x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(x) <= b.w / 2 && Math.abs(y) <= b.d / 2) drop = Math.max(drop, b.h ?? beamHeight(b.kind));
  }
  return drop;
}
/** The hammock with the hook where it is, for drawing. Any other piece as it is. */
export function withHook(f: Floor, fu: Furniture): Furniture {
  const hook = isHammock(fu.kind) ? hookDrop(f, fu) : 0;
  return hook ? { ...fu, hook } : fu;
}

/** From above: the cloth with its two gathered sides, a cushion, and the bar over it. */
export function hammockSymbol(w: number, d: number, stripes?: string[]): string {
  const n = (v: number) => +v.toFixed(3), a = w * 0.36, b = d / 2;
  const half = (t: number) => a * (0.86 + 0.14 * Math.sin(Math.PI * t));
  let s = `<path d="M${n(-half(0))} ${n(-b)}Q0 ${n(-b + d * 0.09)} ${n(half(0))} ${n(-b)}Q${n(a * 1.12)} 0 ${n(half(1))} ${n(b)}Q0 ${n(b - d * 0.04)} ${n(-half(1))} ${n(b)}Q${n(-a * 1.12)} 0 ${n(-half(0))} ${n(-b)}Z" class="m-c"/>`;
  const k = 12;
  for (let i = 1; i < k; i++) {
    const y = -b + (d * i) / k, h = half(i / k) * 0.98;
    s += stripes ? `<line x1="${n(-h)}" y1="${n(y)}" x2="${n(h)}" y2="${n(y)}" style="stroke:${stripes[i % stripes.length]};stroke-width:${n((d / k) * 0.92)};vector-effect:none"/>`
      : `<line x1="${n(-h)}" y1="${n(y)}" x2="${n(h)}" y2="${n(y)}" class="soft"/>`;
  }
  return s + `<rect x="${n(-w / 2)}" y="-0.014" width="${n(w)}" height="0.028" rx="0.014" class="m-wood-l"/><circle cx="0" cy="0" r="0.025" class="dark"/>`;
}
