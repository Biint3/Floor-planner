// The people of the open shared case, beside its variants: their faces, with a green mark on who is online, and a list that
// says where each of them is and goes there: the same variant, building, floor and view, and in 3D the same spot.

import { nameOf as buildingName, seenFrom } from './buildings';
import { caseOf, variantLabel, type Case } from './cases';
import { icon } from './icons';
import { liveOn, livePeers, type Peer, type Spot } from './live';
import type { Project } from './model';
import { esc, toast } from './plan';
import { colorOf, face } from './share-ui';
import { me, refreshShares, type Person } from './shares';
import { store, type ViewMode } from './store';

interface Host {
  /** Show that floor and view of a variant; false when it was not opened. */
  go(p: Project, floor: string | undefined, to: Spot | undefined): boolean;
  views: Record<ViewMode, string>;
}
let host: Host;
export const initPeople = (h: Host) => { host = h; };

const short = (email: string) => email.split('@')[0];
const isOpen = (c: Case) => c.variants.some((v) => v.id === store.whole.id);
/** Where someone is over the live connection. With the case open twice, the page that moved last. */
const peerOf = (email: string): Peer | undefined => livePeers().filter((x) => x.email === email).sort((a, b) => b.heard - a.heard)[0];

export type Status = 'here' | 'online' | 'off';
/** In this case right now, in the app with something else open, or away. The live connection knows best about the open case. */
export function statusOf(p: Person, c: Case): Status {
  if (isOpen(c) && liveOn() ? peerOf(p.email) : p.here) return 'here';
  return p.online && p.email !== me() ? 'online' : 'off';
}
const WORD: Record<Status, string> = { here: 'in this case now', online: 'online, not in this case', off: 'not online' };

/** A face with a green mark when they are online, and pale when they are not. */
export function markedFace(p: Person, c: Case): string {
  if (p.email === me() || p.state === 'invited') return face(p);
  const s = statusOf(p, c);
  return `<span class="who ${s}">${face(p, `${p.email}: ${WORD[s]}`)}</span>`;
}

const others = (c: Case) => (c.share?.people ?? []).filter((p) => p.state !== 'invited' && p.email !== me());
const ORDER: Status[] = ['here', 'online', 'off'];
const sorted = (c: Case) => others(c).map((p) => ({ p, s: statusOf(p, c) })).sort((a, b) => ORDER.indexOf(a.s) - ORDER.indexOf(b.s));

/** The faces of the others in a case, who is there first. */
export function facesOf(c: Case, max: number, onlineOnly = false): string {
  const all = sorted(c).filter((x) => !onlineOnly || x.s !== 'off');
  if (!all.length) return '';
  const cut = all.length > max ? max - 1 : max;
  return `<span class="faces">${all.slice(0, cut).map((x) => markedFace(x.p, c)).join('')}${all.length > cut ? `<i class="face more">+${all.length - cut}</i>` : ''}</span>`;
}

/** Beside the variants tabs, in a shared case. */
export function peopleButton(c: Case): string {
  const all = sorted(c);
  if (!all.length) return '';
  const on = all.filter((x) => x.s !== 'off');
  const title = on.length ? `Online: ${on.map((x) => short(x.p.email)).join(', ')}. Click to see where they are and go there` : 'Nobody else is online';
  return `<button class="vpeople" title="${esc(title)}" aria-label="${esc(title)}" aria-haspopup="dialog" aria-expanded="${!!pop}">${facesOf(c, 4)}</button>`;
}

/** On the tab of a variant: who else is in it. */
export function othersOn(id: string): string {
  const here = [...new Set(livePeers().filter((x) => x.project === id && x.email !== me()).map((x) => x.email))];
  return here.length ? `<span class="vhere" title="${esc(`${here.map(short).join(', ')} ${here.length === 1 ? 'is' : 'are'} here now`)}">${here.slice(0, 3).map((e) => `<i style="background:${colorOf(e)}"></i>`).join('')}</span>` : '';
}

/** A variant of the case, as it is open or stored. */
const planOf = (c: Case, id?: string) => (id === store.whole.id ? store.whole : c.variants.find((v) => v.id === id));

/** "Variant 2 · Interior · Living room, Upper", as far as it is known. */
function whereIs(p: Person, c: Case): string {
  const x = isOpen(c) ? peerOf(p.email) : undefined, whole = planOf(c, x?.project ?? p.open), out: string[] = [];
  if (!whole) return 'In this case now';
  if (c.variants.length > 1) out.push(variantLabel(whole, c));
  if (x?.spot) out.push(host.views[x.spot.view]);
  if (x) {
    const b = x.spot?.building ?? null, plan = seenFrom(whole, b), f = plan.floors.find((q) => q.id === x.floor), room = f?.rooms.find((r) => r.id === x.spot?.room);
    const at = [room?.name, f && plan.floors.length > 1 && x.spot?.view !== 'exterior' ? f.name : '', b ? buildingName(whole, b) : ''].filter(Boolean).join(', ');
    if (at) out.push(at);
  }
  return out.join(' · ') || 'In this case now';
}

/** Go where they are at this moment. */
async function goTo(email: string) {
  const c = () => caseOf(store.whole, store.listProjects());
  const seek = () => { const now = c(), x = peerOf(email), p = now.share?.people.find((q) => q.email === email); return { now, x, p, plan: planOf(now, x?.project ?? p?.open) }; };
  let at = seek();
  // a variant they have only just made may still be on its way
  if (!at.plan && (at.x?.project || at.p?.open)) { await refreshShares(); at = seek(); }
  if (!at.p || statusOf(at.p, at.now) !== 'here') { toast(`${short(email)} is not in this case any more.`); return; }
  if (!at.plan) { toast(`The variant ${short(email)} is in has not arrived here yet. Try again in a moment.`); return; }
  const where = whereIs(at.p, at.now);
  if (host.go(at.plan, at.x?.floor, at.x?.spot)) toast(`You are where ${short(email)} is: ${where}`);
}

// ------------------------------------------------------------------ the list

let pop: { el: HTMLElement; close(): void } | null = null;
const button = () => document.querySelector<HTMLElement>('.vpeople');

function draw() {
  if (!pop) return;
  const c = caseOf(store.whole, store.listProjects()), all = c.share ? sorted(c) : [];
  if (!all.length) { pop.close(); return; }
  const mine = c.share!.people.find((p) => p.email === me());
  // one's own other device, when the case is open there too
  const rows = [...all, ...(mine && peerOf(me()) ? [{ p: mine, s: 'here' as Status }] : [])];
  const html = rows.map(({ p, s }) => {
    const own = p.email === me();
    return `<li>${own ? `<span class="who here">${face(p)}</span>` : markedFace(p, c)}<span class="who-text"><b title="${esc(p.email)}">${esc(own ? 'You, on another device' : short(p.email))}</b>
      <span class="${s === 'off' ? 'muted' : 'who-on'}">${s === 'here' ? 'Here now' : s === 'online' ? 'Online, not in this case' : 'Not online'}</span>${s === 'here' ? `<span class="muted">${esc(whereIs(p, c))}</span>` : ''}</span>
      ${s === 'here' ? `<button class="btn small primary" data-go="${esc(p.email)}">${icon('goto')}Go there</button>` : ''}</li>`;
  }).join('');
  const list = pop.el.querySelector<HTMLElement>('ul')!;
  if (list.dataset.html === html) return;
  const had = (document.activeElement as HTMLElement | null)?.dataset.go;
  list.dataset.html = html;
  list.innerHTML = html;
  list.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => {
    b.onclick = () => { pop?.close(); void goTo(b.dataset.go!); };
    if (b.dataset.go === had) b.focus({ preventScroll: true });
  });
}
/** Someone came, went or moved. */
export const refreshPeople = draw;

export function togglePeople() {
  if (pop) { pop.close(); return; }
  const at = button();
  if (!at) return;
  const el = document.createElement('div');
  el.className = 'menu-pop people-pop';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Who is online');
  el.innerHTML = '<h3>Who is online</h3><ul></ul>';
  const out = (e: Event) => { if (!el.contains(e.target as Node) && !button()?.contains(e.target as Node)) pop?.close(); };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); pop?.close(); button()?.focus(); } };
  pop = {
    el,
    close() {
      el.remove(); pop = null;
      document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', key, true);
      button()?.setAttribute('aria-expanded', 'false');
    },
  };
  document.addEventListener('pointerdown', out, true);
  document.addEventListener('keydown', key, true);
  document.body.append(el);
  draw();
  if (!pop) return;
  const r = at.getBoundingClientRect();
  el.style.top = `${r.bottom + 6}px`;
  el.style.right = 'auto';
  el.style.left = `${Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, r.right - el.offsetWidth))}px`;
  at.setAttribute('aria-expanded', 'true');
  el.querySelector<HTMLElement>('[data-go]')?.focus({ preventScroll: true });
}
