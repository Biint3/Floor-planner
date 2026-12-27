// Cases shared between accounts (worker/share.js): which cases are shared, with whom, who has one open right now, and
// the invitations waiting for an answer. Kept in this browser too, so it is known before the server has answered.
// The plans themselves come and go with the ordinary sync (sync.ts); this only makes it run more often while a shared
// case is open, so that everybody sees the others' changes within seconds.

import type { Project } from './model';

export interface Person {
  email: string;
  state: 'owner' | 'in' | 'invited';
  /** Has the case open right now, and which of its variants (a project id). */
  here: boolean;
  /** Has the app open, in this case or another one. */
  online?: boolean;
  open?: string;
}
export interface Share {
  id: string;
  caseId: string;
  owner: string;
  /** Shared by this account. */
  mine: boolean;
  people: Person[];
  /** Ids of its projects. */
  docs: string[];
  /** Changes when any of its projects does. */
  v: string;
  /** The number of the last message in its chat, and how many from others are not read yet (chat.ts). */
  chat?: { last: number; unread: number };
}
export interface Invite { id: string; owner: string; name: string }
interface State { email: string; shares: Share[]; invites: Invite[] }

const LS = 'fp.shares';
const NONE: State = { email: '', shares: [], invites: [] };
let state = NONE;
let byDoc = new Map<string, Share>(), byCase = new Map<string, Share>();

function take(s: State) {
  state = s;
  byDoc = new Map(s.shares.flatMap((x) => x.docs.map((d) => [d, x] as const)));
  byCase = new Map(s.shares.map((x) => [x.caseId, x]));
}
/** Read what this browser remembers (another tab may have asked the server). */
export function loadShares() {
  try { const s = JSON.parse(localStorage.getItem(LS) || 'null') as State | null; take(s && Array.isArray(s.shares) && Array.isArray(s.invites) ? s : NONE); } catch { take(NONE); }
}
/** For tests, and when the server has answered. */
export function setShares(s: State) {
  take(s);
  try { if (s.email) localStorage.setItem(LS, JSON.stringify(s)); else localStorage.removeItem(LS); } catch { /* full: asked again next time */ }
}
if (typeof localStorage !== 'undefined') loadShares();

export const invites = () => state.invites;
/** Cases of others that this account has joined. */
export const joinedShares = () => state.shares.filter((s) => !s.mine);
export const me = () => state.email;

/** The shared case a project is in. */
export function shareOf(p: Pick<Project, 'id' | 'caseId'>): Share | undefined {
  const s = byDoc.get(p.id);
  // just moved to another case by the owner: the server hears of it with the next sync
  if (s && !(s.mine && p.caseId && p.caseId !== s.caseId)) return s;
  return byCase.get(p.caseId || p.id);
}

// ------------------------------------------------------------------ talking to the server

async function call(path: string, body?: unknown): Promise<State & { mailed?: boolean }> {
  const r = await fetch(new URL('api/' + path, location.href).href, {
    credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(30000),
    ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  const j = await r.json().catch(() => ({})) as State & { error?: string; mailed?: boolean };
  if (!r.ok || !Array.isArray(j.shares)) throw new Error(j.error || 'The server did not answer. Try again in a moment.');
  return j;
}

interface Host {
  /** The signed-in account, null without one. */
  email(): string | null;
  sync(): Promise<void>;
  open(): Project;
  /** Others' changes are announced over the live connection (live.ts): no need to ask often. */
  live(): boolean;
  /** Shares, people or invitations changed. */
  changed(): void;
}
let host: Host | null = null;
let timer = 0, asking: Promise<void> | null = null;

function news(j: State) {
  const was = state;
  const look = (s: State) => JSON.stringify([s.email, s.invites, s.shares.map((x) => ({ ...x, v: '' }))]);
  const plans = (s: State) => s.shares.map((x) => `${x.id} ${x.v}`).join();
  setShares({ email: j.email, shares: j.shares, invites: j.invites });
  if (look(was) !== look(state)) host?.changed();
  return plans(was) !== plans(state);
}

/** Ask who and what is there now; syncs when a shared plan changed. */
export function refreshShares(): Promise<void> {
  if (!host?.email()) return Promise.resolve();
  asking ??= (async () => {
    try {
      const p = host!.open(), s = shareOf(p);
      if (news(await call(`share${s ? `?here=${s.id}&open=${encodeURIComponent(p.id)}` : ''}`))) await host!.sync();
    } catch { /* offline: the next round asks again */ }
  })().finally(() => { asking = null; });
  return asking;
}

/** How long until the next look: seconds while someone else is in the open case too. */
function pause(): number {
  const s = host?.email() ? shareOf(host.open()) : undefined;
  return !s ? 60000 : host!.live() ? 10000 : s.people.some((p) => p.here) ? 2500 : 8000;
}
function tick() {
  clearTimeout(timer);
  timer = window.setTimeout(async () => { if (document.visibilityState === 'visible') await refreshShares(); tick(); }, pause());
}

export function startShares(h: Host) {
  host = h;
  addEventListener('storage', (e) => { if (e.key === LS) { loadShares(); h.changed(); } });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void refreshShares().then(tick);
    // put away or closed: the others need not wait to see that
    else if (state.shares.length && h.email()) void fetch(new URL('api/share?away=1', location.href).href, { credentials: 'same-origin', cache: 'no-store', keepalive: true }).catch(() => {});
  });
  void refreshShares().then(tick);
}
/** Another case was opened: say so, and look at once. */
export const lookNow = () => { void refreshShares().then(tick); };
/** Signed out: nothing is known to be shared. */
export function forgetShares() { if (state !== NONE && state.email) { setShares(NONE); host?.changed(); } }

async function act(path: string, body: unknown) {
  const j = await call(path, body);
  news(j);
  await host?.sync();
  tick();
  return j;
}
export const invite = (caseId: string, name: string, docs: string[], email: string) => act('share', { caseId, name, docs, email });
export const answerInvite = (id: string, join: boolean) => act('share/answer', { id, join });
export const removePerson = (id: string, email: string) => act('share/remove', { id, email });
export const stopSharing = (id: string) => act('share/stop', { id });
