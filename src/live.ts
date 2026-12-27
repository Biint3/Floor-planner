// The others in a shared case, live: a connection to everybody who has it open (worker/room.js), over which each says
// where their pointer is, what they have selected and what they are changing right now. Nothing that comes in here is
// saved or put in this browser's plan: it is only drawn over it, until the change itself arrives with the sync.

import { clean } from './clean';
import { DEF } from './furniture';
import { isEmpty, patched, patchedIds, planDiff, type Patch } from './livepatch';
import { same } from './merge';
import type { Project, Pt } from './model';
import { refreshShares, shareOf } from './shares';
import { itemsOf, listOf, selectionOf, type Ref } from './selection';
import { store, type Selection, type ViewMode } from './store';

/** Where someone is, besides the variant and the floor. */
export interface Spot {
  view: ViewMode;
  /** One of the other buildings on the plot, or null in the home. */
  building: string | null;
  /** The room they stand in, inside. */
  room: string | null;
  /** In 3D: from where and to where they look (three-view.ts, `stand`). */
  camera: number[] | null;
}
export interface Peer {
  id: string;
  email: string;
  /** The variant and floor they are looking at. */
  project?: string;
  floor?: string;
  /** Not told by a page that was opened before the app knew this. */
  spot?: Spot;
  /** When they last said where they are. */
  heard: number;
  at: Pt | null;
  sel: Selection;
  /** Changes not saved yet, and saved ones that this browser is still fetching. */
  patch: Patch;
  settling: Patch[];
}
type Said = { k: 'at'; p: string; f: string; at: Pt | null; sel: Selection; s?: Spot } | { k: 'edit'; p: string; saved: boolean; patch: Patch } | { k: 'typing' };

interface Host {
  email(): string | null;
  /** The version of a plan the server and this browser last agreed on. */
  agreed(id: string): Project | null;
  /** Fetch what was saved; resolves when that is through. */
  fetch(): Promise<void>;
  /** Pointers or selections moved (false), or a plan looks different (true). */
  draw(plan: boolean): void;
  /** The view of this browser, and where in it one is. */
  spot(): Spot;
  /** Someone came or went, or is in another place now. */
  people(): void;
  /** There is a new chat message. */
  chat(): void;
  /** Someone is writing one. */
  typing(email: string): void;
}
let host: Host | null = null;
let ws: WebSocket | null = null, room = '', tries = 0, retry = 0;
const peers = new Map<string, Peer>();

/** The others who are in the open case right now. */
export const livePeers = () => [...peers.values()];
export const liveOn = () => !!ws && ws.readyState === WebSocket.OPEN;

// ------------------------------------------------------------------ what this browser says

const EVERY = 60; // ms between two messages of a kind
let pointer: Pt | null = null, said = '', sent: Patch = {}, timer = 0, savedNow = false;
const say = (m: Said) => { if (liveOn() && ws!.bufferedAmount < 200000) ws!.send(JSON.stringify(m)); };

function tellWhere() {
  const p = store.whole;
  const at: Said = { k: 'at', p: p.id, f: store.floor.id, at: store.ui.view === 'plan' ? pointer : null, sel: store.ui.selection, s: host!.spot() };
  const text = JSON.stringify(at);
  if (text !== said) { said = text; say(at); }
}
function tell() {
  timer = 0;
  if (!liveOn() || !peers.size) return;
  tellWhere();
  const p = store.whole;
  const base = host!.agreed(p.id), patch = base ? planDiff(base, p) : {};
  if (!same(patch, sent)) { sent = structuredClone(patch); say({ k: 'edit', p: p.id, saved: savedNow, patch }); }
  savedNow = false;
}
const soon = () => { if (!timer && peers.size) timer = window.setTimeout(tell, EVERY); };
/** Say everything again, for someone who just came. */
const again = () => { said = ''; sent = { '': {} }; soon(); };

/** The pointer in the plan, in metres; null when it left. */
export function pointAt(q: Pt | null) {
  pointer = q && { x: +q.x.toFixed(3), y: +q.y.toFixed(3) };
  soon();
}
/** This person is writing a chat message. */
export const sayTyping = () => { if (peers.size) say({ k: 'typing' }); };
/** A plan and the server agree on a new version. */
export function agreedNow(id: string) {
  if (id !== store.whole.id || !peers.size) return;
  savedNow = true;
  soon();
}

// ------------------------------------------------------------------ what the others say

const num = (x: unknown): x is number => typeof x === 'number' && isFinite(x);
const point = (q: unknown): q is Pt => !!q && num((q as Pt).x) && num((q as Pt).y);
/** Enough of an entry to draw it. */
function drawable(l: string, x: Record<string, unknown>): boolean {
  if (l === 'walls') return point(x.a) && point(x.b) && num(x.thickness);
  if (l === 'openings') return num(x.t) && num(x.width) && typeof x.kind === 'string';
  if (l === 'rooms') return Array.isArray(x.poly) && x.poly.length > 2 && x.poly.every(point);
  return ['x', 'y', 'w', 'd', 'rot'].every((k) => num(x[k])) && typeof x.kind === 'string' && !!DEF[x.kind];
}

/** The plan as it looks with what the others are doing to it. */
export function withOthers(p: Project): Project {
  let out = p;
  let mine: Set<string> | null = null;
  for (const x of peers.values()) {
    if (x.project !== p.id) continue;
    for (const patch of [...x.settling, x.patch]) if (!isEmpty(patch)) out = patched(out, patch, mine ??= patchedIds(sent), drawable);
  }
  return out;
}

/** What they say is selected, as far as it can be read. */
function selected(sel: Selection): Selection {
  if (!sel || typeof sel !== 'object' || (sel.type === 'many' && !Array.isArray(sel.items))) return null;
  return selectionOf(itemsOf(sel).filter((r: Ref) => r && typeof r.id === 'string' && !!listOf(store.floor, r.type)).slice(0, 500));
}

const VIEWS: ViewMode[] = ['plan', '3d', 'interior', 'exterior', 'walk'];
function spotOf(s: Spot | undefined): Spot | undefined {
  if (!s || !VIEWS.includes(s.view)) return undefined;
  const id = (v: unknown) => (typeof v === 'string' ? v : null);
  return { view: s.view, building: id(s.building), room: id(s.room), camera: Array.isArray(s.camera) && s.camera.length === 7 && s.camera.every((n) => num(n) && Math.abs(n) < 1e4) ? s.camera : null };
}
/** The place they are in, without where exactly they stand or point. */
const placeOf = (x: Peer) => [x.project, x.floor, x.spot?.view, x.spot?.building, x.spot?.room].join();

function heard(x: Peer, m: Said) {
  if (m.k === 'typing') { host!.typing(x.email); return; }
  if (m.k === 'at') {
    const moved = x.project !== m.p, was = placeOf(x);
    if (moved) { x.patch = {}; x.settling = []; }
    x.project = String(m.p); x.floor = String(m.f);
    x.spot = spotOf(m.s);
    x.heard = Date.now();
    x.at = point(m.at) ? m.at : null;
    x.sel = selected(m.sel);
    host!.draw(moved);
    if (was !== placeOf(x)) host!.people();
    return;
  }
  if (m.k !== 'edit' || !m.patch || typeof m.patch !== 'object') return;
  x.project = String(m.p);
  const was = x.patch;
  x.patch = m.patch;
  if (m.saved) {
    // keep drawing it until the saved version is here, so that nothing jumps back in between
    if (!isEmpty(was)) x.settling.push(was);
    void host!.fetch().finally(() => { if (!isEmpty(was)) x.settling = x.settling.filter((s) => s !== was); host!.draw(true); });
  }
  host!.draw(true);
}

function receive(text: string) {
  if (text === 'pong') return;
  let m: { t: string; id: string; email: string; people: { id: string; email: string }[]; m: Said };
  try { m = clean(JSON.parse(text)); } catch { return; }
  const add = (p: { id: string; email: string }) => peers.set(p.id, { id: p.id, email: String(p.email), heard: 0, at: null, sel: null, patch: {}, settling: [] });
  if (m.t === 'people') { peers.clear(); m.people.forEach(add); again(); host!.people(); }
  else if (m.t === 'join') { add(m); again(); host!.people(); void refreshShares(); }
  else if (m.t === 'chat') host!.chat();
  else if (m.t === 'leave') { if (peers.delete(m.id)) { host!.draw(true); host!.people(); } }
  else if (m.t === 'say') { const x = peers.get(m.id); if (x && m.m) heard(x, m.m); }
}

// ------------------------------------------------------------------ the connection

function hangUp() {
  clearTimeout(retry);
  retry = 0;
  room = '';
  const old = ws;
  ws = null;
  old?.close();
  if (peers.size) { peers.clear(); host?.draw(true); host?.people(); }
}

/** Be connected to the open case when it is shared, and to nothing otherwise. */
export function connectLive() {
  if (!host) return;
  const s = host.email() && document.visibilityState === 'visible' ? shareOf(store.whole) : undefined;
  const id = s?.id ?? '';
  if (id === room && (!id || ws || retry)) return;
  if (id !== room) { hangUp(); tries = 0; }
  if (!id) return;
  room = id;
  const c = new WebSocket(new URL(`api/share/live?id=${id}`, location.href).href.replace(/^http/, 'ws'));
  ws = c;
  c.onopen = () => { tries = 0; };
  c.onmessage = (e) => { if (ws === c) receive(String(e.data)); };
  c.onclose = (e) => {
    if (ws !== c) return;
    const at = room;
    hangUp();
    if (e.code === 4001) void refreshShares(); // taken out of the case
    // the ordinary sync goes on meanwhile
    room = at;
    retry = window.setTimeout(() => { retry = 0; connectLive(); }, Math.min(60000, 1000 * 2 ** tries++));
  };
}

export function startLive(h: Host) {
  host = h;
  store.on(() => { connectLive(); soon(); });
  document.addEventListener('visibilitychange', connectLive);
  // looking around in 3D changes nothing in the plan, so nothing else tells
  setInterval(() => { if (liveOn() && peers.size && store.ui.view !== 'plan') tellWhere(); }, 700);
  // keeps the connection open through proxies that close quiet ones
  setInterval(() => { if (liveOn()) ws!.send('ping'); }, 30000);
  connectLive();
}
