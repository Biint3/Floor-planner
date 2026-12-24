// Where the link in an invitation email leads (#invited=<the invited address>): sign in with that address, join, and
// the shared case opens. It covers the whole page, so that a new visitor doesn't end up in the sample house. The link's
// hash stays in the address bar until this is done: a phone often loads the page again after a look in the mail app.

import { esc, toast } from './plan';
import { answerInvite, invites, joinedShares, refreshShares, type Invite } from './shares';
import { store } from './store';
import type { Project } from './model';

interface Host {
  ready: Promise<unknown>;
  account(): { configured: boolean; email: string | null };
  sendCode(email: string): Promise<void>;
  verify(email: string, code: string): Promise<void>;
  show(p: Project): boolean;
}
let host: Host;
export const initJoin = (h: Host) => { host = h; };

const ASKED = 'fp.codeAsked';
const CODE_LASTS = 10 * 60 * 1000;
/** The address a code was sent to that still works. */
function asked(): string {
  try { const a = JSON.parse(localStorage.getItem(ASKED) || 'null') as { email: string; at: number } | null; return a && Date.now() - a.at < CODE_LASTS ? a.email : ''; } catch { return ''; }
}
const setAsked = (email: string) => { try { if (email) localStorage.setItem(ASKED, JSON.stringify({ email, at: Date.now() })); else localStorage.removeItem(ASKED); } catch { /* full: typed again */ } };
const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

let page: HTMLElement | null = null;
export const joining = () => !!page;

function openJoin(invited: string) {
  if (page) return;
  store.skipUntouched = true; // the sample house is not a case of theirs
  const root = page = document.createElement('div');
  root.className = 'join-page modal-backdrop';
  root.innerHTML = '<main class="join-box" aria-live="polite"></main>';
  const box = root.querySelector('main')!;
  document.body.append(root);

  const end = () => {
    root.remove(); page = null;
    setAsked('');
    if (/^#invited\b/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  };
  /** One step: its text and field, and what its button does. An error stays on the step. */
  function step(html: string, label: string, run: () => Promise<void> | void, other: [string, () => void][] = []) {
    box.innerHTML = `<form novalidate>${html}<p class="join-error" role="alert"></p><button class="btn primary">${esc(label)}</button>
      ${other.map(([l], i) => `<button type="button" class="btn ghost" data-o="${i}">${esc(l)}</button>`).join('')}</form>`;
    const form = box.querySelector('form')!, go = form.querySelector<HTMLButtonElement>('.primary')!;
    let busy = false;
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (busy) return;
      busy = go.disabled = true; go.textContent = 'One moment…';
      form.querySelector('.join-error')!.textContent = '';
      try { await run(); } catch (x) { form.querySelector('.join-error')!.textContent = why(x); }
      busy = go.disabled = false; go.textContent = label;
    };
    form.querySelectorAll<HTMLButtonElement>('[data-o]').forEach((b) => { b.onclick = other[+b.dataset.o!][1]; });
    const input = form.querySelector('input');
    input?.focus();
    return { form, input };
  }
  const later: [string, () => void] = ['Not now', () => { store.skipUntouched = false; end(); }];

  function askEmail() {
    const { input } = step(`<h1>You’re invited to a shared floor plan</h1><p>Sign in with the email address that got the invitation. We send a 6-digit code to it, so there is no password.</p>
      <label class="field"><span>Your email address</span><input type="email" autocomplete="email" inputmode="email" value="${esc(invited)}" placeholder="you@example.com"></label>`, 'Email me a code', async () => {
      const email = input!.value.trim().toLowerCase();
      if (!email) throw new Error('Type your email address.');
      await host.sendCode(email);
      setAsked(email);
      askCode(email);
    }, [later]);
  }

  function askCode(email: string) {
    const { form, input } = step(`<h1>Check your email</h1><p>We sent a 6-digit code to <b>${esc(email)}</b>. It works for 10 minutes. Look in the spam folder too.</p>
      <label class="field"><span>Code</span><input class="join-code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456"></label>`, 'Continue', async () => {
      if (input!.value.replace(/\D/g, '').length !== 6) throw new Error('Type the 6 digits from the email.');
      await host.verify(email, input!.value);
      setAsked('');
      await invitation();
    }, [['Send a new code or use another address', () => { setAsked(''); askEmail(); }]]);
    input!.oninput = () => { if (input!.value.replace(/\D/g, '').length === 6) form.requestSubmit(); };
  }

  /** Signed in: the invitation itself. */
  async function invitation() {
    await refreshShares();
    const me = host.account().email!, i = invites()[0];
    if (i) { offer(i); return; }
    const s = joinedShares()[0], p = s && store.listProjects().find((x) => s.docs.includes(x.id));
    if (p) { open(p); return; } // joined before: the link just leads there
    if (invited && invited.toLowerCase() !== me) {
      step(`<h1>This invitation is for another address</h1><p>It was sent to <b>${esc(invited)}</b>, and you are signed in as <b>${esc(me)}</b>. Ask for an invitation to ${esc(me)}, or open the link in a browser where you are not signed in.</p>`, 'Close', () => later[1]());
      return;
    }
    step(`<h1>No invitation here</h1><p>There is no invitation waiting for <b>${esc(me)}</b>. It may have been withdrawn, or sent to another address.</p>`, 'Look again', invitation, [later]);
  }

  function offer(i: Invite) {
    step(`<h1>Work together on “${esc(i.name)}”</h1><p><b>${esc(i.owner)}</b> shares this case with you. You both can change it, and see each other’s changes right away.</p>`, 'Join and open it', async () => {
      const r = await answerInvite(i.id, true), docs = r.shares.find((s) => s.id === i.id)?.docs ?? [];
      const p = store.listProjects().find((x) => docs.includes(x.id));
      if (!p) throw new Error('You joined, but the plan could not be fetched yet. Try again in a moment.');
      open(p);
    }, [later]);
  }

  function open(p: Project) {
    if (p.id !== store.project.id && !host.show(p)) return;
    store.skipUntouched = false;
    end();
    toast(`This is “${p.name}”. What you change here is shared.`, 5000);
  }

  box.innerHTML = '<p class="muted">One moment…</p>';
  void host.ready.then(async () => {
    const { configured, email } = host.account();
    if (!configured) step('<h1>You’re invited to a shared floor plan</h1><p>The server can’t be reached right now.</p>', 'Try again', () => location.reload(), [later]);
    else if (email) await invitation();
    else if (asked()) askCode(asked()); else askEmail();
  });
}

/** The link in an invitation email. */
export function takeInvitedHash() {
  const m = /^#invited(?:=(.*))?$/.exec(location.hash);
  if (!m) return;
  let email = '';
  try { email = decodeURIComponent(m[1] ?? '').trim(); } catch { /* a broken link: typed instead */ }
  openJoin(email);
}

/** An invitation turns up while someone is signing in from the ordinary window: go on to it. */
export function joinAfterSignIn(): boolean {
  const box = document.querySelector('.syncx-back');
  if (!box) return false;
  box.remove();
  openJoin('');
  return true;
}
