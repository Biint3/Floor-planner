// Doors and windows as drawings: from above for the plan, and from the front for the pictures in their panel.

import { designOf, familyOf, finishOf, frameOf, handleOf, leafParts, openingSpan, sashes } from './joinery';
import { wallDir, wallLen, type Opening, type Wall } from './model';
import { doorLeaves, foldRuns, FRAME } from './openings';

/** Thickness of a door leaf on the plan (m). */
export const LEAF = 0.045;
const n4 = (v: number) => v.toFixed(4);
const box = (cls: string, x: number, y: number, w: number, h: number, rx = 0, style = '') => `<rect class="${cls}" x="${n4(x)}" y="${n4(y)}" width="${n4(w)}" height="${n4(h)}"${rx ? ` rx="${rx}"` : ''}${style ? ` style="${style}"` : ''}/>`;

/** An opening on the plan, in the wall it sits in. */
export function openingSvg(w: Wall, o: Opening, selected: boolean): string {
  const L = wallLen(w), d = wallDir(w), t = w.thickness / 2;
  const c = o.t * L, s0 = c - o.width / 2, s1 = c + o.width / 2, W = o.width;
  // drawn in the wall's own frame: x along the wall, y across it
  const frame = `transform="translate(${w.a.x} ${w.a.y}) rotate(${(Math.atan2(d.y, d.x) * 180) / Math.PI})"`;
  const line = (cls: string, x1: number, y1: number, x2: number, y2: number) => `<line class="${cls}" x1="${n4(x1)}" y1="${n4(y1)}" x2="${n4(x2)}" y2="${n4(y2)}"/>`;
  const jambs = line('jamb', s0, -t, s0, t) + line('jamb', s1, -t, s1, t);
  // the frame stands a little proud of the wall on both faces
  const lip = 0.012, lining = [s0, s1 - FRAME].map((x) => box('frame', x, -t - lip, FRAME, 2 * (t + lip), 0.006)).join('');
  const threshold = box('threshold', s0, -t, W, 2 * t);
  const color = finishOf(o, !!w.exterior).color, fill = `fill:${color}`, metal = `stroke:${handleOf(o).id === 'chrome' ? '#6b7078' : handleOf(o).color}`;
  const side = o.side ?? 1, to = o.hinge === 'b' ? 1 : -1;
  let g = '', leaves = '';
  if (o.kind === 'window') {
    g = jambs + box('glass', s0, -t * 0.35, W, t * 0.7) + line('', s0, 0, s1, 0);
    const fw = frameOf(o), at = new Set(sashes('window', designOf(o), W - 2 * fw, 1).map((s) => +(s0 + fw + s.x).toFixed(3)));
    for (const x of at) if (x > s0 + 0.1) g += line('', x, -t * 0.35, x, t * 0.35);
  } else if (o.kind === 'door' || o.kind === 'double') {
    g = threshold + line('sill', s0, -side * t * 0.3, s1, -side * t * 0.3) + lining;
    for (const l of doorLeaves(w, o)) {
      const r = l.width, y = side * t, tip = y + side * r, end = l.x + l.dir * r;
      const arc = `M${n4(l.x)} ${n4(tip)}A${n4(r)} ${n4(r)} 0 0 ${side * l.dir > 0 ? 0 : 1} ${n4(end)} ${n4(y)}`;
      g += `<path class="sweep" d="${arc}L${n4(l.x)} ${n4(y)}Z"/><path class="swing" d="${arc}"/>`;
      // the leaf standing open, with a lever on both faces and its hinge at the frame
      const lx = Math.min(l.x, l.x + l.dir * LEAF), hy = y + side * (r - 0.07), back = hy - side * 0.1;
      for (const [face, out] of [[lx, -1], [lx + LEAF, 1]]) leaves += `<path class="lever" style="${metal}" d="M${n4(face)} ${n4(hy)}h${out * 0.035}V${n4(back)}"/>`;
      leaves += box('leaf', lx, Math.min(y, tip), LEAF, r, 0.008, fill);
      leaves += `<circle class="hinge" cx="${n4(l.x)}" cy="${n4(y)}" r="0.016"/>`;
    }
  } else if (o.kind === 'pocket') {
    const r = W - 2 * FRAME, x = s0 + FRAME + to * r * 0.6, far = to < 0 ? s0 - r : s1 + r;
    // half way into its slot in the wall
    g = threshold + lining + [-1, 1].map((k) => line('slot', to < 0 ? s0 : s1, k * LEAF * 0.75, far, k * LEAF * 0.75)).join('');
    leaves = box('leaf', x, -LEAF / 2, r, LEAF, 0.006, fill);
  } else if (o.kind === 'barn') {
    const r = W + 0.08, y = side * (t + 0.05), x = c - r / 2 + to * r * 0.7;
    g = threshold + lining + line('rail', to < 0 ? s0 - r : s0 - 0.04, y, to < 0 ? s1 + 0.04 : s1 + r, y);
    leaves = box('leaf', x, y - LEAF / 2, r, LEAF, 0.006, fill);
  } else if (o.kind === 'folding') {
    g = threshold + lining + line('sill', s0, side * t * 0.4, s1, side * t * 0.4);
    const A = (68 * Math.PI) / 180;
    for (const l of foldRuns(s0 + FRAME, s1 - FRAME, o)) {
      const u = l.width / 2, y = side * t * 0.4, tx = l.x + l.dir * Math.cos(A) * u, ty = y + side * Math.sin(A) * u;
      const leaf = (px: number, py: number, dx: number, dy: number) => `<g transform="translate(${n4(px)} ${n4(py)}) rotate(${n4((Math.atan2(dy, dx) * 180) / Math.PI)})">${box('leaf', 0, -LEAF * 0.4, u, LEAF * 0.8, 0.006, fill)}</g>`;
      leaves += leaf(l.x, y, l.dir * Math.cos(A), side * Math.sin(A)) + leaf(tx, ty, l.dir * Math.cos(A), -side * Math.sin(A));
      leaves += `<circle class="hinge" cx="${n4(tx)}" cy="${n4(ty)}" r="0.016"/>`;
    }
  } else if (o.kind === 'slider') {
    const p = Math.min(0.05, t * 0.7);
    g = threshold + line('sill', s0, 0, s1, 0) + lining;
    for (const s of sashes('slider', designOf(o), W - 2 * FRAME, 2)) {
      const x = s0 + FRAME + s.x, y = s.track < 0 ? -p - 0.004 : 0.004;
      leaves += box('pane', x, y, s.w, p) + box('stile', x, y, 0.05, p, 0, fill) + box('stile', x + s.w - 0.05, y, 0.05, p, 0, fill);
    }
  } else g = jambs;
  return `<g class="opening ${o.kind}${selected ? ' sel' : ''}"><g ${frame}>${g}</g>${leaves ? `<g class="leaves"><g ${frame}>${leaves}</g></g>` : ''}</g>`;
}

/** The opening from above in a short piece of its wall, turned as it is on the plan. */
export function planPic(w: Wall, o: Opening): string {
  const d = wallDir(w), slides = o.kind === 'pocket' || o.kind === 'barn';
  const half = o.width / 2 + (slides ? o.width * 0.85 : 0.3), t = w.thickness;
  const stub: Wall = { ...w, a: { x: -d.x * half, y: -d.y * half }, b: { x: d.x * half, y: d.y * half } };
  const swing = o.kind === 'door' ? o.width : o.kind === 'double' || o.kind === 'folding' ? o.width / 2 : 0.12;
  // room for the swing on both sides, so the pictures of one door all have the same scale
  const across = t / 2 + swing + 0.12, X = Math.abs(d.x) * half + Math.abs(d.y) * across, Y = Math.abs(d.y) * half + Math.abs(d.x) * across;
  const deg = (Math.atan2(d.y, d.x) * 180) / Math.PI, k = o.width / 2;
  return `<svg class="op-pic" viewBox="${n4(-X)} ${n4(-Y)} ${n4(2 * X)} ${n4(2 * Y)}" aria-hidden="true"><g transform="rotate(${deg})">${box('stub', -half, -t / 2, half - k, t)}${box('stub', k, -t / 2, half - k, t)}</g>${openingSvg(stub, { ...o, t: 0.5 }, false)}</svg>`;
}

const mix = (c: string, k: number) => `color-mix(in srgb, ${c} ${Math.round((1 - Math.abs(k)) * 100)}%, ${k > 0 ? '#fff' : '#000'})`;
const GLASS = '#cfe3ea', EDGE = 'rgba(0,0,0,.28)';
const flat = (x: number, y: number, w: number, h: number, fill: string, edge = true, rx = 0) => `<rect x="${n4(x)}" y="${n4(y)}" width="${n4(w)}" height="${n4(h)}"${rx ? ` rx="${rx}"` : ''} style="fill:${fill};stroke:${edge ? EDGE : 'none'};stroke-width:.7"/>`;
const pane = (x: number, y: number, w: number, h: number) => flat(x, y, w, h, GLASS)
  + `<path d="M${n4(x + w * 0.12)} ${n4(y + h * 0.42)}L${n4(x + w * 0.62)} ${n4(y + h * 0.06)}h${n4(w * 0.16)}L${n4(x + w * 0.12)} ${n4(y + h * 0.54)}Z" style="fill:#fff;opacity:.45"/>`;

/** The opening seen from the front, shut. With `room`, on a wall with the floor in front of it. */
export function frontPic(o: Opening, exterior: boolean, H: number, room = false): string {
  const [y0, y1] = openingSpan(o, H), W = o.width, h = y1 - y0, look = finishOf(o, exterior), c = look.color, metal = handleOf(o).color;
  const wood = look.mat === 'oak' || look.mat === 'walnut' || look.mat === 'stained';
  let s = '';
  // y runs down in the picture: `top` is the height of the upper edge above the opening's bottom
  const at = (x: number, y: number, w: number, ph: number) => [x, h - y - ph, w, ph] as const;
  if (familyOf(o.kind) === 'leaf') {
    const barn = o.kind === 'barn', pairs = o.kind === 'folding' ? foldRuns(FRAME, W - FRAME, o) : null;
    s += flat(-0.06, -0.06, W + 0.12, h + 0.06, look.mat === 'stained' ? c : '#fbfaf7') + flat(0, 0, W, h, look.mat === 'stained' ? c : '#efece5');
    const x0 = barn ? -0.04 : FRAME, cw = barn ? W + 0.08 : W - 2 * FRAME, lh = barn ? h + 0.03 : h - FRAME, right = o.hinge === 'b';
    const runs: { x: number; w: number; handle: -1 | 0 | 1 }[] = o.kind === 'double' ? [{ x: x0, w: cw / 2, handle: 1 }, { x: x0 + cw / 2, w: cw / 2, handle: -1 }]
      : pairs ? pairs.flatMap((p) => [0, 1].map((i) => ({ x: p.dir > 0 ? p.x + (i * p.width) / 2 : p.x - ((i + 1) * p.width) / 2, w: p.width / 2, handle: i ? (p.dir > 0 ? -1 : 1) : 0 }) as const))
      : [{ x: x0, w: cw, handle: right ? -1 : 1 }];
    for (const r of runs) {
      for (const p of leafParts(designOf(o), r.w, lh)) {
        const [x, y, w, ph] = at(r.x + p.x, p.y, p.w, p.h);
        s += p.as === 'glass' ? pane(x, y, w, ph) : flat(x, y, w, ph, p.as === 'field' ? mix(c, -0.14) : p.as === 'raised' ? mix(c, 0.08) : c, p.w > 0.06 || p.as === 'bar');
        if (wood && p.as !== 'glass' && ph > p.w && p.w > 0.08) for (let i = 1; i * 0.05 < p.w; i++) s += `<path d="M${n4(x + i * 0.05)} ${n4(y + 0.01)}V${n4(y + ph - 0.01)}" style="stroke:rgba(60,30,10,.16);stroke-width:.6"/>`;
      }
      s += flat(r.x, h - lh, r.w, lh, 'none');
      if (!r.handle) continue;
      const inset = designOf(o) === 'steel' ? 0.02 : 0.055, hx = r.handle > 0 ? r.x + r.w - inset : r.x + inset, hy = h - 1;
      if (barn || o.kind === 'pocket') s += flat(hx - 0.012, hy - 0.15, 0.024, 0.3, metal, true, 0.01);
      else if (pairs) s += `<circle cx="${n4(hx)}" cy="${n4(hy)}" r="0.025" style="fill:${metal};stroke:${EDGE};stroke-width:.7"/>`;
      else s += `<circle cx="${n4(hx)}" cy="${n4(hy)}" r="0.028" style="fill:${metal};stroke:${EDGE};stroke-width:.7"/>` + flat(r.handle > 0 ? hx - 0.13 : hx, hy - 0.011, 0.13, 0.022, metal, true, 0.01);
    }
    if (barn) {
      const x1 = right ? 0 : -W * 0.35, x2 = right ? W * 1.35 : W;
      s += flat(x1 - 0.05, -0.17, x2 - x1 + 0.1, 0.045, '#2a2b2e');
      for (const k of [0.2, 0.8]) s += flat(k * W - 0.022, -0.2, 0.044, 0.36, '#2a2b2e') + `<circle cx="${n4(k * W)}" cy="-0.19" r="0.045" style="fill:#2a2b2e"/>`;
    }
  } else if (o.kind === 'window' || o.kind === 'slider') {
    const fw = frameOf(o);
    s += flat(0, 0, W, h, c);
    // the pane in front last
    for (const q of sashes(o.kind, designOf(o), W - 2 * fw, h - 2 * fw).sort((p, r) => p.track - r.track)) {
      const [x, y, w, ph] = at(fw + q.x, fw + q.y, q.w, q.h), k = q.k, bar = Math.min(0.024, k * 0.75), iw = w - 2 * k, ih = ph - 2 * k;
      s += flat(x, y, w, ph, c) + pane(x + k, y + k, iw, ih);
      for (let i = 1; i < q.cols; i++) s += flat(x + k + (iw * i) / q.cols - bar / 2, y + k, bar, ih, c);
      for (let i = 1; i < q.rows; i++) s += flat(x + k, y + k + (ih * i) / q.rows - bar / 2, iw, bar, c);
      if (q.handle) { const hx = q.handle > 0 ? x + w - k / 2 : x + k / 2, hh = o.kind === 'slider' ? 0.26 : 0.11; s += flat(hx - 0.01, y + ph * 0.55 - hh / 2, 0.02, hh, metal, true, 0.008); }
    }
    if (o.kind === 'window') s += flat(-0.05, h, W + 0.1, 0.03, '#fbfaf7');
  } else s += flat(0, 0, W, h, '#d5cdbf');
  // the picture: the opening alone, or on its wall from floor to ceiling
  const top = o.kind === 'barn' ? 0.26 : 0.09;
  if (!room) return `<svg class="op-pic" viewBox="${n4(-0.09 - (o.kind === 'barn' ? W * 0.3 : 0))} ${n4(-top)} ${n4(W + 0.18 + (o.kind === 'barn' ? W * 0.6 : 0))} ${n4(h + top + 0.04)}" aria-hidden="true">${s}</svg>`;
  const floor = h + y0, wide = Math.max(W + 0.7, (H + 0.25) * 1.05);
  return `<svg class="op-pic" viewBox="${n4(W / 2 - wide / 2)} ${n4(floor - H)} ${n4(wide)} ${n4(H + 0.22)}" aria-hidden="true">`
    + flat(-20, floor - H - 5, 40 + W, H + 5, '#e9e4db', false) + flat(-20, floor - 0.09, 40 + W, 0.09, '#fbfaf7') + flat(-20, floor, 40 + W, 5, '#c9a67c', false) + (o.kind === 'gap' ? flat(0, 0, W, h, '#d5cdbf') : s) + '</svg>';
}
