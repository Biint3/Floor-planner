// The chat of a shared case (worker/share.js keeps it): everyone in the case reads and writes the same messages.
// A new one is announced over the live connection (live.ts), and otherwise found by the regular look at the shares
// (shares.ts); either way this then fetches what it does not have yet. chat-ui.ts draws it.

import { me, type Share } from './shares';

export interface Message { n: number; email: string; at: number; text: string }
/** Written here and not on the server yet. */
export interface Unsent { key: string; at: number; text: string; failed?: string }
export interface Chat {
  /** Oldest first, without gaps. */
  list: Message[];
  unsent: Unsent[];
  /** There are older ones on the server. */
  older: boolean;
  loaded: boolean;
  /** This account has read up to this one. */
  read: number;
  error: string;
}

interface Host {
  /** The shared case that is open. */
  open(): Share | undefined;
  draw(): void;
  /** A message of someone else came in while the case was open. */
  came(m: Message): void;
  typing(email: string): void;
}
let host: Host | null = null;
let chats = new Map<string, Chat>(), whose = '';

export function chatOf(id: string): Chat {
  if (whose !== me()) { whose = me(); chats = new Map(); }
  let c = chats.get(id);
  if (!c) chats.set(id, c = { list: [], unsent: [], older: false, loaded: false, read: 0, error: '' });
  return c;
}

/** How many messages of others are not read yet. */
export function unreadIn(s: Share): number {
  const c = chatOf(s.id), { last, unread } = s.chat ?? { last: 0, unread: 0 }, here = c.list.at(-1)?.n ?? 0;
  if (!c.loaded || last > here) return unread;
  const n = c.list.filter((m) => m.n > c.read && m.email !== me()).length;
  // they may have been read on another device meanwhile
  return last === here ? Math.min(n, unread) : n;
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(new URL('api/share/' + path, location.href).href, {
      credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(20000),
      ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
  } catch { throw new Error('No connection. Try again in a moment.'); }
  const j = await r.json().catch(() => ({})) as T & { error?: string };
  if (!r.ok) throw new Error(j.error || 'The server did not answer. Try again in a moment.');
  return j;
}
interface Page { messages: Message[]; more: boolean; read: number }

/** Add messages that may be there already. */
export function merged(list: Message[], more: Message[]): Message[] {
  const have = new Set(list.map((m) => m.n));
  return [...list, ...more.filter((m) => !have.has(m.n))].sort((a, b) => a.n - b.n);
}

const busy = new Map<Chat, { again: boolean; done: Promise<void> }>();
/** Fetch the latest messages, or those since the last one here. */
export function fetchNew(id: string): Promise<void> {
  const c = chatOf(id), going = busy.get(c);
  if (going) { going.again = true; return going.done; } // the answer under way may be from before the new message
  const job = { again: false, done: Promise.resolve() };
  busy.set(c, job);
  job.done = (async () => {
    try {
      for (let more = true; more || job.again;) {
        job.again = false;
        const first = !c.loaded;
        // a message sent from here may be ahead of one of someone else that is not here yet: `upTo` is without gaps
        const p = await call<Page>(`chat?id=${id}${first ? '' : `&after=${upTo.get(c) ?? 0}`}`);
        c.list = merged(c.list, p.messages);
        upTo.set(c, Math.max(upTo.get(c) ?? 0, p.messages.at(-1)?.n ?? 0));
        c.read = Math.max(c.read, p.read);
        if (first) { c.older = p.more; c.loaded = true; }
        more = !first && p.more;
      }
      c.error = '';
    } catch (e) { c.error = (e as Error).message; }
    busy.delete(c);
    host?.draw();
  })();
  return job.done;
}
const upTo = new WeakMap<Chat, number>();

let asking = false;
export async function fetchOlder(id: string) {
  const c = chatOf(id);
  if (asking || !c.older || !c.list.length) return;
  asking = true;
  try {
    const p = await call<Page>(`chat?id=${id}&before=${c.list[0].n}`);
    c.list = merged(c.list, p.messages);
    c.older = p.more;
  } catch { /* scrolling up again asks again */ }
  asking = false;
  host?.draw();
}

async function post(id: string, c: Chat, u: Unsent) {
  delete u.failed;
  host?.draw();
  try {
    const { message } = await call<{ message: Message }>('chat', { id, text: u.text, key: u.key });
    c.unsent = c.unsent.filter((x) => x !== u);
    c.list = merged(c.list, [message]);
  } catch (e) { u.failed = (e as Error).message; }
  host?.draw();
}
/** Messages go one after the other, so that they arrive in the order they were written. */
let queue = Promise.resolve();
export function sendMessage(id: string, text: string) {
  const c = chatOf(id), u: Unsent = { key: crypto.randomUUID(), at: Date.now(), text };
  c.unsent.push(u);
  host?.draw();
  queue = queue.then(() => post(id, c, u));
}
export function sendAgain(id: string, key: string) {
  const c = chatOf(id), u = c.unsent.find((x) => x.key === key);
  if (u?.failed) { delete u.failed; queue = queue.then(() => post(id, c, u)); host?.draw(); }
}
export function dropUnsent(id: string, key: string) {
  const c = chatOf(id);
  c.unsent = c.unsent.filter((x) => x.key !== key);
  host?.draw();
}

/** Everything here is on the screen: it counts as read, on this account's other devices too. */
export function markRead(id: string) {
  const c = chatOf(id), n = c.list.filter((m) => m.email !== me()).at(-1)?.n ?? 0;
  if (n <= c.read) return;
  c.read = n;
  void call('read', { id, n }).catch(() => { /* the next message says it again */ });
}

/** The newest message known per case, to tell what is new from what was there when the app started. */
const known = new Map<string, number>();
async function look(s: Share) {
  if (!known.has(s.id)) known.set(s.id, s.chat?.last ?? 0);
  await fetchNew(s.id);
  const was = known.get(s.id)!, c = chatOf(s.id), last = c.list.at(-1);
  known.set(s.id, Math.max(was, last?.n ?? 0));
  if (last && last.n > was && last.email !== me()) host?.came(last);
}
/** The live connection says there is a message. */
export function messageCame() { const s = host?.open(); if (s) void look(s); }
export const typingCame = (email: string) => host?.typing(email);

/** The server was asked about the shares: fetch the open case's messages when there are new ones. */
export function chatNews() {
  const s = host?.open(), last = s?.chat?.last ?? 0;
  if (!s) return;
  if (!known.has(s.id)) known.set(s.id, last);
  else if (last > known.get(s.id)!) void look(s);
}

export const initChat = (h: Host) => { host = h; };
