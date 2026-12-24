// The others' pointers and selections over the plan (live.ts), each in the colour of their face on the Share button.

import { livePeers, type Peer } from './live';
import type { PlanView } from './plan';
import { itemsOf, type Ref } from './selection';
import { colorOf } from './share-ui';
import { store } from './store';

const first = (email: string) => email.split('@')[0];

/** An outline around everything someone has selected. The numbers come from the plan as it is drawn here. */
const outline = (x: Peer) => itemsOf(x.sel).map((r) => around(r, colorOf(x.email))).join('');
function around(r: Ref, c: string): string {
  const f = store.floor, id = r.id;
  const line = (a: { x: number; y: number }, b: { x: number; y: number }) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${c}"/>`;
  if (r.type === 'furniture') {
    const q = f.furniture.find((i) => i.id === id);
    return q ? `<rect x="${-q.w / 2 - 0.04}" y="${-q.d / 2 - 0.04}" width="${q.w + 0.08}" height="${q.d + 0.08}" rx=".05" transform="translate(${q.x} ${q.y}) rotate(${q.rot})" stroke="${c}"/>` : '';
  }
  if (r.type === 'wall') { const w = f.walls.find((i) => i.id === id); return w ? line(w.a, w.b) : ''; }
  if (r.type === 'opening') {
    const o = f.openings.find((i) => i.id === id), w = o && f.walls.find((i) => i.id === o.wallId);
    if (!o || !w) return '';
    const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y, l = Math.hypot(dx, dy) || 1, at = (d: number) => ({ x: w.a.x + dx * (o.t + d / l), y: w.a.y + dy * (o.t + d / l) });
    return line(at(-o.width / 2), at(o.width / 2));
  }
  if (r.type === 'room') { const m = f.rooms.find((i) => i.id === id); return m ? `<polygon points="${m.poly.map((q) => `${q.x},${q.y}`).join(' ')}" stroke="${c}"/>` : ''; }
  return '';
}

export function livePointers(plan: PlanView) {
  const host = document.createElement('div');
  host.className = 'live-pointers';
  host.setAttribute('aria-hidden', 'true');
  plan.el.append(host);
  const marks = new Map<string, HTMLElement>();
  let view = '';
  /** Draw them where they are now. */
  return () => {
    const here = livePeers().filter((x) => x.project === store.project.id && x.floor === store.floor.id);
    plan.gPeers.innerHTML = store.asShown(() => here.map(outline).join(''));
    // the plan itself was moved or zoomed: they go with it at once, and glide otherwise
    const now = `${plan.s} ${plan.tx} ${plan.ty}`;
    host.classList.toggle('still', now !== view);
    view = now;
    for (const [id, el] of marks) if (!here.some((x) => x.id === id && x.at)) { el.remove(); marks.delete(id); }
    for (const x of here) {
      if (!x.at) continue;
      let el = marks.get(x.id);
      if (!el) {
        el = document.createElement('div');
        el.innerHTML = '<svg viewBox="0 0 16 18"><path d="M1.5 1.5l12.5 6-5.5 1.8L5.7 15z"/></svg><span></span>';
        el.style.setProperty('--c', colorOf(x.email));
        el.querySelector('span')!.textContent = first(x.email);
        marks.set(x.id, el);
        host.append(el);
      }
      el.style.transform = `translate(${plan.tx + x.at.x * plan.s}px, ${plan.ty + x.at.y * plan.s}px)`;
    }
  };
}
