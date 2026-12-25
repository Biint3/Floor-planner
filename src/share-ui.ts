// Sharing a case with other people: the button beside the variants with who is in the case right now, the window
// with who has access, and the invitations on the My cases page.

import { caseOf, casesOf, variantLabel, type Case } from './cases';
import { confirmBox } from './dialogs';
import { unreadIn } from './chat';
import { icon } from './icons';
import { joinAfterSignIn, joining } from './join-ui';
import type { Project } from './model';
import { esc, toast } from './plan';
import { livePeers } from './live';
import { answerInvite, invite, invites, me, removePerson, stopSharing, type Person } from './shares';
import { store } from './store';

interface Host {
  account(): { configured: boolean; email: string | null };
  signIn(): void;
  /** Bring everything to the account; false when that failed. */
  sync(): Promise<boolean>;
  /** Open a project of another case; false when it was not opened. */
  show(p: Project): boolean;
  /** Give every variant the case's id, so that new ones are known to belong to it. */
  bind(c: Case): void;
  /** Open something else than this case, before it goes. */
  leave(c: Case): boolean;
  openCases(): void;
}
let host: Host;
export const initSharing = (h: Host) => { host = h; };

const COLORS = ['#2f6f9f', '#a3512b', '#4d7a3a', '#7a4b94', '#a33b5b', '#2b7f7a', '#8a6a1f'];
export const colorOf = (email: string) => COLORS[[...email].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
export const face = (p: Pick<Person, 'email'>, title = p.email) => `<i class="face" style="background:${colorOf(p.email)}" title="${esc(title)}">${esc(p.email.slice(0, 2).toUpperCase())}</i>`;

/** In a line under a case: who else has it. */
export function sharedLine(c: Case): string {
  if (!c.share) return '';
  const n = c.share.people.filter((p) => p.state !== 'owner').length;
  return c.share.mine ? `Shared with ${n === 1 ? c.share.people.find((p) => p.state !== 'owner')!.email : `${n} people`}` : `Shared by ${c.share.owner}`;
}

/** The button beside the variants tabs. */
export function shareButton(c: Case): string {
  // the live connection knows best; without it, who asked the server lately
  const live = c.variants.some((v) => v.id === store.project.id) ? livePeers() : [];
  const here = (c.share?.people ?? []).flatMap((p) => { const x = live.find((q) => q.email === p.email); return x ? [{ ...p, here: true, open: x.project }] : p.here ? [p] : []; });
  const where = (p: Person) => { const v = c.variants.find((x) => x.id === p.open); return `${p.email} is here now${v && c.variants.length > 1 ? `, in “${variantLabel(v, c)}”` : ''}`; };
  return `<button class="vshare" title="${esc(c.share ? sharedLine(c) : 'Work on this case together with other people')}">${here.slice(0, 4).map((p) => face(p, where(p))).join('')}${icon('people')}<span>${c.share ? 'Shared' : 'Share'}</span></button>`;
}

/** How many messages are waiting, as a red number. */
const count = (n: number) => (n ? `<i class="chat-count">${n > 99 ? '99+' : n}</i>` : '');
/** Beside it, in a shared case: the chat of the people in it (chat-ui.ts). */
export function chatButton(c: Case): string {
  if (!c.share) return '';
  const n = unreadIn(c.share);
  return `<button class="vchat" title="Write with the others in this case" aria-label="Chat${n ? `, ${n} not read` : ''}">${icon('chat')}<span>Chat</span>${count(n)}</button>`;
}
/** In the list of cases. */
export const chatCount = (c: Case) => { const n = c.share ? unreadIn(c.share) : 0; return n ? `<span class="case-chat">${icon('chat')}${n > 99 ? '99+' : n} new message${n === 1 ? '' : 's'}</span>` : ''; };

let win: { render(): void } | null = null;
export const refreshShareWindow = () => win?.render();

const failed = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function openShare(of: Case) {
  if (win) return;
  const now = () => casesOf(store.listProjects()).find((x) => x.variants.some((v) => of.variants.some((o) => o.id === v.id))) ?? of;
  const back = document.activeElement as HTMLElement | null;
  const root = document.createElement('div');
  root.className = 'modal-backdrop';
  root.innerHTML = `<div class="modal small share-box" role="dialog" aria-modal="true" aria-labelledby="share-title">
    <header><h2 id="share-title"></h2><button class="icon-btn close" aria-label="Close">✕</button></header>
    <form class="share-add" novalidate><label class="field"><span>Email address</span><input type="email" autocomplete="off" placeholder="anna@example.com"></label><button class="btn primary">Invite</button></form>
    <p class="share-msg small" role="status"></p><ul class="share-list"></ul><p class="muted small share-note"></p><div class="btn-row"></div></div>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as T;
  const close = () => { root.remove(); win = null; document.removeEventListener('keydown', key, true); if (back?.isConnected) back.focus(); };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.ask')) { e.stopPropagation(); close(); } };
  const say = (text: string, bad = false) => { const m = $('.share-msg'); m.textContent = text; m.classList.toggle('bad', bad); };
  const input = $<HTMLInputElement>('.share-add input'), send = $<HTMLButtonElement>('.share-add button');
  const button = (label: string, cls: string, run: () => void) => { const b = document.createElement('button'); b.className = `btn ${cls}`; b.textContent = label; b.onclick = run; return b; };

  /** Something the server has to do; the buttons wait for it. */
  async function run(what: () => Promise<unknown>) {
    root.querySelectorAll('button').forEach((b) => { b.disabled = !b.classList.contains('close'); });
    try { await what(); } catch (e) { say(failed(e), true); }
    send.disabled = false;
    if (win) render();
  }

  async function leave() {
    const c = now();
    if (!c.share || !(await confirmBox({ title: `Leave “${c.name}”?`, text: `It goes from your account and your devices. ${c.share.owner} and the others keep it.`, ok: 'Leave case', danger: true }))) return;
    await run(async () => {
      if (!(await host.sync())) throw new Error('Your latest changes could not be synced. Try again in a moment.');
      if (!host.leave(c)) return;
      await removePerson(c.share!.id, me());
      close();
      toast(`You left “${c.name}”.`);
    });
  }

  function render() {
    const c = now(), s = c.share, acc = host.account();
    $('#share-title').textContent = s ? `Who has “${c.name}”` : `Share “${c.name}”`;
    const may = !!acc.email && (!s || s.mine);
    $('.share-add').hidden = !may;
    $('.share-list').innerHTML = (s?.people ?? []).map((p) => `<li>${face(p)}<span class="share-who"><b>${esc(p.email)}${p.email === me() ? ' (you)' : ''}</b>
      <span class="muted small">${p.state === 'owner' ? 'Owner' : p.state === 'invited' ? 'Invited, has not joined yet' : 'Can edit'}${p.here ? ' · <span class="share-here">here now</span>' : ''}</span></span>
      ${s!.mine && p.state !== 'owner' ? `<button class="btn small ghost" data-out="${esc(p.email)}">${p.state === 'invited' ? 'Withdraw' : 'Remove'}</button>` : ''}</li>`).join('');
    root.querySelectorAll<HTMLButtonElement>('[data-out]').forEach((b) => {
      b.onclick = async () => {
        const email = b.dataset.out!, p = s!.people.find((x) => x.email === email);
        if (p?.state === 'in' && !(await confirmBox({ title: `Remove ${email}?`, text: `“${c.name}” goes from their account. Copies they made stay with them.`, ok: 'Remove', danger: true }))) return;
        await run(() => removePerson(s!.id, email));
      };
    });
    $('.share-note').textContent = !acc.configured ? 'Sharing needs the app’s sync, which can’t be reached right now.'
      : !acc.email ? 'To share a case, sign in with your email first. The people you invite sign in with theirs, and the case is then in both accounts.'
        : `Everyone here can change the case and all its variants, and sees the others’ changes within seconds. “Chat” beside the Share button is for all of you: who joins later can read it from the start.${may ? ' Your other cases stay private.' : ''}`;
    const row = $('.btn-row');
    row.replaceChildren();
    if (acc.configured && !acc.email) row.append(button('Sign in', 'primary', () => { close(); host.signIn(); }));
    if (s?.mine) row.append(button('Stop sharing', 'ghost danger', async () => {
      if (!(await confirmBox({ title: `Stop sharing “${c.name}”?`, text: 'You keep the case with everything in it. It goes from the accounts of the others.', ok: 'Stop sharing', danger: true }))) return;
      await run(() => stopSharing(s.id));
    }));
    else if (s) row.append(button('Leave this case', 'ghost danger', () => void leave()));
  }

  $<HTMLFormElement>('.share-add').onsubmit = (e) => {
    e.preventDefault();
    const email = input.value.trim();
    if (!email) { input.focus(); return; }
    say('Inviting…');
    void run(async () => {
      host.bind(now());
      if (!(await host.sync())) throw new Error('The case could not be synced to your account. Try again in a moment.');
      const c = now(), r = await invite(c.id, c.name, c.variants.map((v) => v.id), email);
      input.value = '';
      say(r.mailed ? `${email} gets an email with the invitation.` : `${email} is invited, but the email could not be sent. Ask them to open ${location.host} and sign in with that address: the invitation is under My cases.`);
    });
  };
  $('.close').onclick = close;
  root.onpointerdown = (e) => { if (e.target === root) close(); };
  document.addEventListener('keydown', key, true);
  document.body.append(root);
  win = { render };
  render();
  if (!$('.share-add').hidden) input.focus(); else $('.close').focus();
}

// ------------------------------------------------------------------ invitations

/** The invitations waiting for an answer, at the top of My cases. */
export const inviteCards = () => invites().map((i) => `<div class="invite">${face({ email: i.owner })}<span><b>${esc(i.owner)}</b> invites you to work together on <b>${esc(i.name)}</b></span>
  <button class="btn small ghost" data-no="${esc(i.id)}">Decline</button><button class="btn small primary" data-join="${esc(i.id)}">Join</button></div>`).join('');

/** `joined` runs once a joined case is open. */
export function bindInvites(el: HTMLElement, joined: () => void) {
  const answer = (b: HTMLButtonElement, id: string, join: boolean) => {
    b.onclick = async () => {
      const i = invites().find((x) => x.id === id);
      b.parentElement!.querySelectorAll('button').forEach((x) => { x.disabled = true; });
      try {
        const r = await answerInvite(id, join);
        if (!join) return;
        const docs = r.shares.find((s) => s.id === id)?.docs ?? [];
        const p = store.listProjects().find((x) => docs.includes(x.id));
        if (p && host.show(p)) { joined(); toast(`You and ${i?.owner ?? 'the others'} now work on “${p.name}” together.`, 5000); }
      } catch (e) {
        toast(failed(e), 5000);
        b.parentElement!.querySelectorAll('button').forEach((x) => { x.disabled = false; });
      }
    };
  };
  el.querySelectorAll<HTMLButtonElement>('[data-join]').forEach((b) => answer(b, b.dataset.join!, true));
  el.querySelectorAll<HTMLButtonElement>('[data-no]').forEach((b) => answer(b, b.dataset.no!, false));
}

const told = new Set<string>();
/** Say once that there is an invitation. */
export function tellInvites() {
  if (joining() || (invites().length && joinAfterSignIn())) { for (const i of invites()) told.add(i.id); return; }
  for (const i of invites()) if (!told.has(i.id)) { told.add(i.id); toast(`${i.owner} invites you to work on “${i.name}”. You find it under My cases.`, 8000); }
}

export const openCaseShare = () => openShare(caseOf(store.project, store.listProjects()));
