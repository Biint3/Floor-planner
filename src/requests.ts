// Furniture people ask for (worker/requests.js): this account's requests and, for the person who runs the app, the queue.

export type RequestState = 'waiting' | 'accepted' | 'declined' | 'done';
export interface FurnitureRequest {
  id: string;
  at: number;
  name: string;
  link: string;
  note: string;
  /** In centimetres. */
  w: number | null;
  d: number | null;
  h: number | null;
  state: RequestState;
  /** What was answered, and when. */
  reply: string;
  answered: number;
  /** How many photos it has. */
  photos: number;
  /** Who asked, in the queue. */
  email?: string;
}
export interface NewRequest { key: string; name: string; link: string; note: string; w?: number; d?: number; h?: number; /** JPEG, base64. */ photos: string[] }
interface State { email: string; admin: boolean; mine: FurnitureRequest[]; queue: FurnitureRequest[]; waiting: number }

const NONE: State = { email: '', admin: false, mine: [], queue: [], waiting: 0 };
const SEEN = 'fp.requests.seen';
let state = NONE;
let account: () => string | null = () => null;
let changed = () => {};

export const requests = () => state;
export const photoUrl = (r: FurnitureRequest, i: number) => new URL(`api/requests/photo?id=${encodeURIComponent(r.id)}&i=${i}`, location.href).href;

/** Answers this browser has not shown yet. */
export function newAnswers(): number {
  let seen = 0;
  try { seen = Number(localStorage.getItem(SEEN)) || 0; } catch { /* all count as new */ }
  return state.mine.filter((r) => r.answered > seen).length;
}
export function answersSeen() {
  const last = Math.max(0, ...state.mine.map((r) => r.answered));
  if (!newAnswers()) return;
  try { localStorage.setItem(SEEN, String(last)); } catch { /* shown again next time */ }
  changed();
}

async function call(path = '', body?: unknown): Promise<void> {
  const who = account();
  const r = await fetch(new URL(`api/requests${path}`, location.href).href, {
    credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(60000),
    ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
  }).catch(() => { throw new Error('The server can’t be reached. Check the connection and try again.'); });
  const j = await r.json().catch(() => ({})) as Partial<State> & { error?: string };
  if (!r.ok || !Array.isArray(j.mine)) throw new Error(j.error || 'The server did not answer. Try again in a moment.');
  if (account() !== who) return; // signed out or in as someone else meanwhile
  state = { email: j.email ?? '', admin: !!j.admin, mine: j.mine, queue: j.queue ?? [], waiting: j.waiting ?? 0 };
  changed();
}

export const sendRequest = (r: NewRequest) => call('', r);
export const cancelRequest = (id: string) => call('/cancel', { id });
export const answerRequest = (id: string, to: RequestState, reply: string) => call('/answer', { id, state: to, reply });

let last = 0;
export async function refreshRequests() {
  if (!account()) { if (state !== NONE) { state = NONE; changed(); } return; }
  last = Date.now();
  try { await call(); } catch { /* offline: the next look asks again */ }
}

/** `who` gives the signed-in account; `onChange` runs when there is something new to show. */
export function startRequests(who: () => string | null, onChange: () => void) {
  account = who;
  changed = onChange;
  addEventListener('fp:account', () => { state = NONE; changed(); void refreshRequests(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 60000) void refreshRequests(); });
  setInterval(() => { if (document.visibilityState === 'visible') void refreshRequests(); }, 5 * 60000);
  void refreshRequests();
}
