// The chat of the open shared case (chat.ts): a panel over the corner of the plan, or the whole screen on a phone. It
// stays open while the plan is worked on. A message that comes in while it is closed shows for a moment as a small card.

import { chatNews, chatOf, dropUnsent, fetchNew, fetchOlder, initChat, markRead, sendAgain, sendMessage, type Message } from './chat';
import { icon } from './icons';
import { sayTyping } from './live';
import { esc } from './plan';
import { colorOf, face } from './share-ui';
import { me, shareOf, type Share } from './shares';
import { store } from './store';

const TOGETHER = 5 * 60000; // messages of one person this close to each other are one group
const MAX_TEXT = 4000; // as in worker/share.js
const PHONE = matchMedia('(max-width: 760px)');

let wrap: HTMLElement, buttons = () => {};
let panel: { el: HTMLElement; share: string; /** The first message that was new when it was opened. */ fresh: number | null } | null = null;
let peek: HTMLElement | null = null, peekTimer = 0;
/** What was being written, per case. */
const drafts = new Map<string, string>();
const writing = new Map<string, number>();
let writingTimer = 0;

const open = (): Share | undefined => shareOf(store.project);
const nameOf = (email: string) => email.split('@')[0];
const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
function dayOf(t: number): string {
  const d = new Date(t), now = new Date(), days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86400000);
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) });
}
/** The text with its web addresses as links. */
export function withLinks(text: string): string {
  return text.split(/(https?:\/\/[^\s<>"]+)/i).map((part, i) => {
    if (i % 2 === 0) return esc(part);
    const url = part.replace(/[.,;:!?)\]'’”]+$/, '');
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>${esc(part.slice(url.length))}`;
  }).join('');
}

function messagesHtml(s: Share, fresh: number | null): string {
  const c = chatOf(s.id), mine = me();
  if (!c.loaded) return c.error ? `<div class="chat-empty"><p>${esc(c.error)}</p><button class="btn small" data-reload>Try again</button></div>` : '<div class="chat-empty"><p>Loading…</p></div>';
  if (!c.list.length && !c.unsent.length) return `<div class="chat-empty">${icon('chat')}<b>No messages yet</b><p>Everyone in “${esc(store.project.name)}” can read and write here.</p></div>`;
  let out = c.older ? '<div class="chat-older">Loading older messages…</div>' : '', last: Pick<Message, 'email' | 'at'> | null = null;
  const all = [...c.list.map((m) => ({ ...m, key: '', failed: '' as string | undefined })), ...c.unsent.map((u) => ({ ...u, n: 0, email: mine }))];
  for (const m of all) {
    const own = m.email === mine;
    if (!last || dayOf(last.at) !== dayOf(m.at)) { out += `<div class="chat-day">${dayOf(m.at)}</div>`; last = null; }
    if (m.n && m.n === fresh) { out += '<div class="chat-new"><span>New</span></div>'; last = null; }
    const first = !last || last.email !== m.email || m.at - last.at > TOGETHER;
    out += `<div class="chat-msg${own ? ' own' : ''}${first ? ' first' : ''}${m.n ? '' : ' unsent'}">${own ? '' : first ? face(m) : '<i class="face none"></i>'}<div>
      ${first ? `<div class="chat-by">${own ? '' : `<b style="color:${colorOf(m.email)}" title="${esc(m.email)}">${esc(nameOf(m.email))}</b> `}<time>${clock(m.at)}</time></div>` : ''}<div class="chat-text" title="${clock(m.at)}">${withLinks(m.text)}</div>
      ${m.failed ? `<div class="chat-failed">Not sent. ${esc(m.failed)} <button data-again="${m.key}">Send again</button><button data-drop="${m.key}">Delete</button></div>` : ''}</div></div>`;
    last = m;
  }
  return out;
}

/** Bring the panel, and the button's number, up to date. */
export function drawChat() {
  const s = open();
  if (peek && peek.dataset.share !== s?.id) hidePeek();
  if (!panel) return;
  if (!s) { closeChat(); return; }
  if (panel.share !== s.id) { closeChat(); openChat(false); return; }
  const list = panel.el.querySelector<HTMLElement>('.chat-list-box')!, c = chatOf(s.id);
  const people = s.people.filter((p) => p.state !== 'invited' && p.email !== me());
  panel.el.querySelector('.chat-who')!.textContent = people.length ? `With ${people.map((p) => nameOf(p.email)).join(', ')}` : 'Nobody has joined yet: they can read this once they do';
  if (document.visibilityState === 'visible' && c.loaded) {
    panel.fresh ??= c.list.find((m) => m.n > c.read && m.email !== me())?.n ?? 0;
    markRead(s.id);
  }
  const html = messagesHtml(s, panel.fresh);
  if (list.dataset.html !== html) {
    const end = list.scrollHeight - list.scrollTop - list.clientHeight, begin = list.scrollTop, height = list.scrollHeight, firstTime = !list.dataset.ready;
    const top = c.list[0]?.n ?? 0, grewAbove = !!list.dataset.top && top < +list.dataset.top;
    list.innerHTML = html;
    list.dataset.html = html;
    list.dataset.top = String(top || '');
    if (c.loaded) list.dataset.ready = '1';
    const line = firstTime ? list.querySelector<HTMLElement>('.chat-new') : null;
    // stay where one was reading: at the end, or at the same message when older ones came in above
    if (line) list.scrollTop = Math.min(line.offsetTop - 12, list.scrollHeight);
    else if (grewAbove) list.scrollTop = begin + list.scrollHeight - height;
    else if (firstTime || end < 60) list.scrollTop = list.scrollHeight;
    if (list.scrollHeight <= list.clientHeight) void fetchOlder(s.id);
  }
  drawWriting();
}

function drawWriting() {
  if (!panel) return;
  const now = Date.now();
  for (const [e, until] of writing) if (until <= now) writing.delete(e);
  const names = [...writing.keys()].map(nameOf);
  panel.el.querySelector('.chat-writing')!.textContent = !names.length ? '' : names.length === 1 ? `${names[0]} is writing…` : `${names.join(' and ')} are writing…`;
  clearTimeout(writingTimer);
  if (names.length) writingTimer = window.setTimeout(drawWriting, 1000);
}

/** On a phone the panel is as high as what the keyboard leaves free. */
function fitPhone() {
  const v = window.visualViewport;
  if (!panel || !v) return;
  const box = panel.el.querySelector<HTMLElement>('.chat-list-box')!, end = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  panel.el.style.setProperty('--vv-h', `${v.height}px`);
  panel.el.style.setProperty('--vv-top', `${v.offsetTop}px`);
  if (end) box.scrollTop = box.scrollHeight;
}

function openChat(focus = true) {
  const s = open();
  if (!s || panel) return;
  hidePeek();
  writing.clear();
  const el = document.createElement('section');
  el.className = 'chat-panel';
  el.setAttribute('aria-label', 'Chat of this case');
  el.innerHTML = `<header><div><h3>Chat</h3><p class="chat-who"></p></div><button class="icon-btn close" title="Close the chat" aria-label="Close the chat">✕</button></header>
    <div class="chat-list-box" tabindex="0" aria-label="Messages"></div><div class="chat-writing"></div>
    <form><textarea rows="1" maxlength="${MAX_TEXT}" placeholder="Write a message" aria-label="Write a message"></textarea><button class="chat-send" title="Send" aria-label="Send">${icon('send')}</button></form>`;
  panel = { el, share: s.id, fresh: null };
  const box = el.querySelector<HTMLElement>('.chat-list-box')!, text = el.querySelector('textarea')!, send = el.querySelector<HTMLButtonElement>('.chat-send')!;
  const size = () => { send.disabled = !text.value.trim(); text.style.height = 'auto'; text.style.height = `${Math.min(text.scrollHeight + 2, 130)}px`; };
  const go = () => {
    const t = text.value.trim();
    if (!t) return;
    text.value = '';
    drafts.delete(s.id);
    size();
    if (panel) panel.fresh = 0;
    box.scrollTop = box.scrollHeight;
    sendMessage(s.id, t);
    text.focus();
  };
  let toldAt = 0;
  text.value = drafts.get(s.id) ?? '';
  text.oninput = () => {
    drafts.set(s.id, text.value);
    size();
    if (text.value.trim() && Date.now() - toldAt > 2000) { toldAt = Date.now(); sayTyping(); }
  };
  // keys pressed in here are not for the plan
  el.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') { closeChat(); document.querySelector<HTMLElement>('.vchat')?.focus(); }
    // on a touch screen the key makes a new line, and the button sends
    if (e.key === 'Enter' && e.target === text && !e.shiftKey && !e.isComposing && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); toldAt = 0; go(); }
  };
  el.querySelector('form')!.onsubmit = (e) => { e.preventDefault(); toldAt = 0; go(); };
  send.onpointerdown = (e) => e.preventDefault(); // the keyboard of a phone stays
  el.querySelector<HTMLButtonElement>('.close')!.onclick = closeChat;
  box.onscroll = () => { if (box.scrollTop < 80) void fetchOlder(s.id); };
  box.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b?.dataset.again) sendAgain(s.id, b.dataset.again);
    else if (b?.dataset.drop) dropUnsent(s.id, b.dataset.drop);
    else if (b && 'reload' in b.dataset) void fetchNew(s.id);
  };
  wrap.append(el);
  size();
  fitPhone();
  drawChat();
  buttons();
  void fetchNew(s.id);
  if (focus && !PHONE.matches) text.focus({ preventScroll: true });
}

function closeChat() {
  panel?.el.remove();
  panel = null;
  buttons();
}
export const toggleChat = () => { if (panel) closeChat(); else openChat(); };

function hidePeek() { clearTimeout(peekTimer); peek?.remove(); peek = null; }
function showPeek(m: Message) {
  const s = open();
  if (!s) return;
  hidePeek();
  peek = document.createElement('div');
  peek.className = 'chat-peek';
  peek.dataset.share = s.id;
  peek.innerHTML = `<button class="chat-peek-open">${face(m)}<span><b>${esc(nameOf(m.email))}</b><span>${esc(m.text.slice(0, 200))}</span></span></button><button class="icon-btn" aria-label="Dismiss">✕</button>`;
  peek.querySelector<HTMLButtonElement>('.chat-peek-open')!.onclick = () => openChat();
  peek.querySelector<HTMLButtonElement>('.icon-btn')!.onclick = hidePeek;
  wrap.append(peek);
  peekTimer = window.setTimeout(hidePeek, 8000);
}

/** The shares were looked at again: there may be messages, or the case is not shared any more. */
export function chatLook() { chatNews(); drawChat(); }

/** `showButtons` draws the bar with the Chat button again. */
export function startChat(at: HTMLElement, showButtons: () => void) {
  wrap = at;
  buttons = showButtons;
  // read out by screen readers
  const spoken = document.createElement('div');
  spoken.className = 'chat-spoken';
  spoken.setAttribute('role', 'status');
  document.body.append(spoken);
  initChat({
    open,
    draw: () => { drawChat(); buttons(); },
    came(m) {
      writing.delete(m.email);
      drawWriting();
      spoken.textContent = `${nameOf(m.email)}: ${m.text}`;
      const s = open();
      if (!panel && s && m.n > chatOf(s.id).read) showPeek(m);
    },
    typing(email) { if (email !== me()) { writing.set(email, Date.now() + 4000); drawWriting(); } },
  });
  store.on((reason) => { if (reason === 'open') chatLook(); });
  document.addEventListener('visibilitychange', () => { if (panel && document.visibilityState === 'visible') { drawChat(); buttons(); } });
  window.visualViewport?.addEventListener('resize', fitPhone);
  window.visualViewport?.addEventListener('scroll', fitPhone);
}
