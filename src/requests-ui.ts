// Asking for a piece of furniture that is not in the catalogue: the window with the form and one's own requests, the
// queue for the person who runs the app, and the ways to them (the furniture panel, the menu, the top bar).
// Requests are written by strangers: everything of them goes through esc().

import { confirmBox } from './dialogs';
import { icon } from './icons';
import { imageToDataUrl, parseProductPage, pickProductImage, proxyFetch } from './myitems';
import { esc, toast } from './plan';
import { answerRequest, answersSeen, cancelRequest, newAnswers, photoUrl, refreshRequests, requests, sendRequest, startRequests, type FurnitureRequest, type RequestState } from './requests';

interface Host {
  account(): { configured: boolean; email: string | null };
  signIn(): void;
}
let host: Host;

const MAX_PHOTOS = 4, MAX_PHOTO = 700 * 1000;
const STATE: Record<RequestState, string> = { waiting: 'Waiting for an answer', accepted: 'Accepted, will be made', declined: 'Not this time', done: 'In the app' };

let win: { root: HTMLElement; render(): void } | null = null;

/** `queue`: the button in the top bar. */
export function initRequests(h: Host, queue: HTMLButtonElement, menu: HTMLElement) {
  host = h;
  queue.onclick = openQueue;
  startRequests(() => h.account().email, () => {
    const { admin, waiting } = requests(), n = admin ? waiting : newAnswers();
    queue.hidden = !(admin && waiting);
    queue.innerHTML = `${icon('inbox')}<span>Requests</span><i class="chat-count">${waiting}</i>`;
    queue.title = `${waiting} furniture request${waiting === 1 ? '' : 's'} waiting for an answer`;
    queue.setAttribute('aria-label', queue.title);
    menu.classList.toggle('has-news', n > 0);
    document.querySelectorAll('.ask-piece').forEach((b) => { b.outerHTML = askPiece(); });
    win?.render();
  });
}

const count = (n: number) => (n ? `<i class="chat-count">${n}</i>` : '');
/** In the furniture panel; bindCatalog in main.ts takes the clicks. */
export const askPiece = () => `<button class="ask-piece" title="Ask for furniture that is not in the list">${icon('plus')}<span>Can’t find a piece? <b>Request it</b></span>${count(newAnswers())}</button>`;
/** In the menu. */
export const requestMenu = () => `<button data-m="request">Request furniture…${count(newAnswers())}</button>${requests().admin ? `<button data-m="requests">Furniture requests to answer…${count(requests().waiting)}</button>` : ''}`;

const failed = (e: unknown) => (e instanceof Error ? e.message : String(e));
const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const sizeOf = (r: FurnitureRequest) => ([['W', r.w], ['D', r.d], ['H', r.h]] as const).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(' × ');

function details(r: FurnitureRequest): string {
  let shop = '';
  try { shop = new URL(r.link).hostname.replace(/^www\./, ''); } catch { /* no link */ }
  const link = /^https?:\/\//.test(r.link) ? `<a href="${esc(r.link)}" target="_blank" rel="noopener noreferrer nofollow">${esc(shop)} ↗</a>` : '';
  const size = sizeOf(r);
  return `${size || link ? `<p class="rq-facts">${[size && `<span>${size} cm</span>`, link].filter(Boolean).join('')}</p>` : ''}
    ${r.note ? `<p class="rq-note">${esc(r.note)}</p>` : ''}
    ${r.photos ? `<div class="rq-photos">${Array.from({ length: r.photos }, (_, i) => `<a href="${esc(photoUrl(r, i))}" target="_blank" rel="noopener"><img src="${esc(photoUrl(r, i))}" alt="Photo ${i + 1} of ${esc(r.name)}" loading="lazy"></a>`).join('')}</div>` : ''}`;
}

/** A window of its own, in place of the other one. */
function open(cls: string, title: string, intro: string, body: string) {
  win?.root.remove();
  const back = document.activeElement as HTMLElement | null;
  const root = document.createElement('div');
  root.className = 'modal-backdrop';
  root.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true" aria-labelledby="rq-title"><header><div><h2 id="rq-title">${title}</h2><p class="muted small">${intro}</p></div><button class="icon-btn close" aria-label="Close">✕</button></header><div class="rq-body">${body}</div></div>`;
  const close = () => { root.remove(); if (win?.root === root) win = null; document.removeEventListener('keydown', key, true); if (back?.isConnected) back.focus(); };
  const key = (e: KeyboardEvent) => {
    if (!root.isConnected) { document.removeEventListener('keydown', key, true); return; }
    if (e.key === 'Escape' && !document.querySelector('.ask, .syncx-back')) { e.stopPropagation(); close(); }
  };
  document.addEventListener('keydown', key, true);
  root.querySelector<HTMLButtonElement>('.close')!.onclick = close;
  root.onpointerdown = (e) => { if (e.target === root) close(); };
  document.body.append(root);
  return { root, close, $: <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as T };
}

// ------------------------------------------------------------------ asking

const empty = () => ({ key: crypto.randomUUID(), name: '', link: '', note: '', w: '', d: '', h: '', photos: [] as string[] });
/** What is typed stays until it is sent, also when the window is closed. */
let draft = empty();

/** Small enough to send, whatever the camera made. */
async function shrink(f: Blob): Promise<string> {
  for (const max of [1400, 1000, 700, 450]) {
    const url = await imageToDataUrl(f, max), data = url.slice(url.indexOf(',') + 1);
    if (data.length * 0.75 <= MAX_PHOTO) return data;
  }
  throw new Error('too large');
}

/** `name`: what was looked for. */
export function openRequest(name = '') {
  if (name && !draft.name) draft.name = name;
  const w = open('rq-box', 'Request furniture', 'Tell us about a piece you miss. If it is accepted, it is made at its real size and added to the furniture list for everybody.', `
    <form class="rq-form" novalidate>
      <div class="mi-url"><label class="field grow"><span>Link to the product</span><input name="link" type="url" inputmode="url" maxlength="1000" autocomplete="off" placeholder="https://www.ikea.com/…"></label><button type="button" class="btn read">Fill in from link</button></div>
      <label class="field"><span>What is it? *</span><input name="name" maxlength="120" autocomplete="off" placeholder="e.g. Round oak side table"></label>
      <div class="grid3">${([['w', 'Width'], ['d', 'Depth'], ['h', 'Height']] as const).map(([k, l]) => `<label class="field"><span>${l} (cm)</span><input name="${k}" inputmode="decimal" autocomplete="off"></label>`).join('')}</div>
      <label class="field"><span>Anything we should know</span><textarea name="note" rows="3" maxlength="2000" placeholder="Colour, material, what opens or folds, other sizes it is sold in…"></textarea></label>
      <div class="field"><span>Photos (up to ${MAX_PHOTOS})</span><div class="rq-pics"></div></div>
      <p class="share-msg small" role="status"></p>
      <div class="rq-send"><span class="muted small"></span><button class="btn primary"></button></div>
    </form>
    <section class="rq-mine"></section>`);
  const { root, $ } = w;
  const form = $<HTMLFormElement>('.rq-form'), send = $<HTMLButtonElement>('.rq-send button'), read = $<HTMLButtonElement>('.read');
  const fields = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[name]')];
  type Key = 'name' | 'link' | 'note' | 'w' | 'd' | 'h';
  const say = (text: string, bad = false) => { const m = $('.share-msg'); m.textContent = text; m.classList.toggle('bad', bad); };
  let busy = false;
  const show = () => fields.forEach((f) => { f.value = draft[f.name as Key]; });
  fields.forEach((f) => { f.oninput = () => { draft[f.name as Key] = f.value; }; });

  function pics() {
    const el = $('.rq-pics');
    el.innerHTML = `${draft.photos.map((p, i) => `<span class="rq-pic"><img src="data:image/jpeg;base64,${p}" alt="Photo ${i + 1}"><button type="button" data-i="${i}" aria-label="Remove photo ${i + 1}">✕</button></span>`).join('')}
      ${draft.photos.length < MAX_PHOTOS ? `<label class="rq-add">${icon('camera')}<span>Add photos</span><input type="file" accept="image/*" multiple></label>` : ''}`;
    el.querySelectorAll<HTMLButtonElement>('button').forEach((b) => { b.onclick = () => { draft.photos.splice(+b.dataset.i!, 1); pics(); }; });
    const inp = el.querySelector('input');
    if (inp) inp.onchange = () => void take([...(inp.files ?? [])]);
  }
  async function take(files: File[]) {
    const all = files.filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name)), d = draft;
    let bad = 0, over = 0;
    for (const f of all) {
      if (d.photos.length >= MAX_PHOTOS) { over++; continue; }
      try { const p = await shrink(f); if (d.photos.length < MAX_PHOTOS) d.photos.push(p); else over++; } catch { bad++; }
    }
    pics();
    say(bad ? `${bad === 1 ? 'One photo' : `${bad} photos`} could not be read. Try a JPEG or PNG.` : over ? `Only ${MAX_PHOTOS} photos fit in a request.` : '', true);
  }
  // photos can be dropped or pasted as well
  root.ondragover = (e) => e.preventDefault();
  root.ondrop = (e) => { e.preventDefault(); void take([...(e.dataTransfer?.files ?? [])]); };
  root.onpaste = (e) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length) { e.preventDefault(); void take(f); } };

  read.onclick = async () => {
    const d = draft, url = d.link.trim();
    if (!url) { say('Paste a link first.', true); fields.find((f) => f.name === 'link')!.focus(); return; }
    read.disabled = true;
    say('Reading the page…');
    try {
      const r = await proxyFetch(/^https?:\/\//i.test(url) ? url : `https://${url}`);
      const info = parseProductPage(await r.text(), r.headers.get('x-final-url') ?? url);
      const found: string[] = [];
      if (info.name && !d.name.trim()) { d.name = info.name.slice(0, 120); found.push('name'); }
      const cm = { w: info.w, d: info.d, h: info.h };
      if (!d.w && !d.d && !d.h && (cm.w || cm.d || cm.h)) { for (const k of ['w', 'd', 'h'] as const) d[k] = cm[k] ? String(Math.round(cm[k]! * 1000) / 10) : ''; found.push('size'); }
      if (info.images?.length && !d.photos.length) {
        const b = await pickProductImage(info.images);
        if (b && !d.photos.length) { d.photos.push(await shrink(b)); found.push('photo'); }
      }
      if (d === draft) { show(); pics(); }
      say(found.length ? `Filled in: ${found.join(', ')}. Check that it is right.` : 'Nothing new was found on that page. The link is sent along anyway.');
    } catch { say('That page can’t be read from here. The link is sent along anyway.'); }
    read.disabled = false;
  };

  const number = (s: string) => (s.trim() ? Number(s.trim().replace(',', '.').replace(/\s*cm$/i, '')) : undefined);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const d = draft, [ww, dd, hh] = [number(d.w), number(d.d), number(d.h)];
    const miss = (k: Key, text: string) => { say(text, true); fields.find((f) => f.name === k)!.focus(); };
    if (!d.name.trim()) return miss('name', 'Give the piece a name.');
    if ([ww, dd, hh].some((v) => v !== undefined && !(v > 0 && v <= 2000))) return miss('w', 'Check the size: it is in centimetres.');
    if (!d.link.trim() && !d.note.trim() && !d.photos.length) return miss('note', 'Add a link, a photo or a few words, so we know what it looks like.');
    if (!host.account().email) { host.signIn(); return; }
    busy = true; render();
    say('Sending…');
    try {
      await sendRequest({ key: d.key, name: d.name, link: d.link, note: d.note, w: ww, d: dd, h: hh, photos: d.photos });
      draft = empty();
      show(); pics();
      say('Sent. You find the answer here, under “Your requests”.');
      root.querySelector('.rq-mine')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } catch (x) { say(failed(x), true); }
    busy = false; render();
  };

  let shown = '';
  function render() {
    const { configured, email } = host.account();
    send.disabled = busy || !configured;
    send.textContent = email || !configured ? 'Send request' : 'Sign in to send';
    $('.rq-send span').textContent = !configured ? 'Requests can’t be sent right now: the server can’t be reached.' : email ? `Sent with your email address, ${email}.` : 'You sign in with your email, so you can see the answer. What you filled in stays.';
    const mine = requests().mine, html = mine.length ? `<h3>Your requests</h3><ul class="rq-list">${mine.map((r) => `<li><div class="rq-top"><b>${esc(r.name)}</b><span class="rq-state ${r.state}">${STATE[r.state]}</span></div>
      <p class="muted small">Asked ${day(r.at)}${r.answered ? ` · answered ${day(r.answered)}` : ''}</p>
      ${r.reply ? `<p class="rq-reply">${esc(r.reply)}</p>` : ''}${details(r)}
      ${r.state === 'waiting' ? `<button class="btn small ghost" data-cancel="${esc(r.id)}">Take back</button>` : ''}</li>`).join('')}</ul>` : '';
    if (html === shown) return;
    shown = html;
    $('.rq-mine').innerHTML = html;
    root.querySelectorAll<HTMLButtonElement>('[data-cancel]').forEach((b) => {
      b.onclick = async () => {
        const r = requests().mine.find((x) => x.id === b.dataset.cancel);
        if (!r || !(await confirmBox({ title: `Take back “${r.name}”?`, text: 'The request and its photos are deleted.', ok: 'Take back', danger: true }))) return;
        b.disabled = true;
        try { await cancelRequest(r.id); } catch (x) { say(failed(x), true); b.disabled = false; void refreshRequests(); }
      };
    });
  }
  win = { root, render };
  show(); pics(); render();
  answersSeen();
  void refreshRequests().then(answersSeen);
  fields.find((f) => f.name === (draft.name ? 'link' : 'name'))!.focus();
}

// ------------------------------------------------------------------ answering (only the admin gets a queue)

type Tab = 'waiting' | 'accepted' | 'answered';
const TABS: [Tab, string][] = [['waiting', 'New'], ['accepted', 'To build'], ['answered', 'Finished']];
const tabOf = (r: FurnitureRequest): Tab => (r.state === 'waiting' || r.state === 'accepted' ? r.state : 'answered');
const NOTHING: Record<Tab, string> = { waiting: 'No new requests.', accepted: 'Nothing to build. What you accept comes here.', answered: 'Nothing here yet.' };

export function openQueue() {
  let tab: Tab = requests().waiting || !requests().queue.some((r) => r.state === 'accepted') ? 'waiting' : 'accepted';
  const { root, $ } = open('rq-box rq-queue', 'Furniture requests', 'What people miss in the furniture list. They see your answer and your message in the app.', '<nav class="seg rq-tabs"></nav><p class="share-msg small" role="status"></p><ul class="rq-list"></ul>');
  /** Messages being typed, by request. */
  const typed = new Map<string, string>();
  const actions = (r: FurnitureRequest): [RequestState, string, string][] => (r.state === 'waiting' ? [['accepted', 'Accept', 'primary'], ['declined', 'Decline', '']]
    : r.state === 'accepted' ? [['done', 'It is in the app', 'primary'], ['declined', 'Decline', ''], ['waiting', 'Back to new', 'ghost']] : [['accepted', 'Back to “To build”', 'ghost']]);
  let shown = '';
  function render() {
    const all = requests().queue, list = all.filter((r) => tabOf(r) === tab), now = JSON.stringify([tab, all]);
    if (now === shown) return; // someone may be typing
    shown = now;
    $('.rq-tabs').innerHTML = TABS.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}" aria-pressed="${k === tab}">${l} <em>${all.filter((r) => tabOf(r) === k).length}</em></button>`).join('');
    root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab as Tab; $('.share-msg').textContent = ''; render(); }; });
    $('.rq-list').innerHTML = list.map((r) => `<li data-id="${esc(r.id)}"><div class="rq-top"><b>${esc(r.name)}</b>${tab === 'answered' ? `<span class="rq-state ${r.state}">${r.state === 'done' ? 'In the app' : 'Declined'}</span>` : ''}</div>
      <p class="muted small">${esc(r.email ?? '')} · ${day(r.at)}</p>${details(r)}
      ${tab === 'answered' ? (r.reply ? `<p class="rq-reply">${esc(r.reply)}</p>` : '') : `<label class="field"><span>Message to them (optional)</span><input class="rq-say" maxlength="1000" autocomplete="off" value="${esc(typed.get(r.id) ?? r.reply)}"></label>`}
      <div class="btn-row">${actions(r).map(([to, l, cls]) => `<button class="btn small ${cls}" data-to="${to}">${l}</button>`).join('')}</div></li>`).join('') || `<li class="rq-none muted">${NOTHING[tab]}</li>`;
    root.querySelectorAll<HTMLElement>('[data-id]').forEach((li) => {
      const id = li.dataset.id!, inp = li.querySelector<HTMLInputElement>('.rq-say');
      if (inp) inp.oninput = () => typed.set(id, inp.value);
      li.querySelectorAll<HTMLButtonElement>('[data-to]').forEach((b) => {
        b.onclick = async () => {
          const r = requests().queue.find((x) => x.id === id), to = b.dataset.to as RequestState;
          if (!r) return;
          li.querySelectorAll('button').forEach((x) => { x.disabled = true; });
          try {
            await answerRequest(id, to, typed.get(id) ?? r.reply);
            typed.delete(id);
            toast({ accepted: `“${r.name}” is under To build.`, declined: `“${r.name}” is declined.`, done: `“${r.name}” is marked as in the app.`, waiting: `“${r.name}” is new again.` }[to]);
          } catch (x) {
            const m = $('.share-msg'); m.textContent = failed(x); m.classList.add('bad');
            li.querySelectorAll('button').forEach((y) => { y.disabled = false; });
            void refreshRequests();
          }
        };
      });
    });
  }
  win = { root, render };
  render();
  void refreshRequests();
}
