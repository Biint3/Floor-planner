// The "Interior designer" panel: pick a style, how full the rooms get, which rooms and what you want in
// them (a desk in the bedroom, a TV, a reading chair…). The plan and 3D re-furnish live underneath,
// with the designer's best layout first, alternatives one click away and notes on why things go
// where they go. Keep commits it as one undo step, Cancel puts everything back.

import { furnishable, keepOnRefurnish, proposeLayouts, WISHES, type Layout, type WishId, type Wishes } from './autofurnish';
import { ROOM_TYPE_LABEL } from './danish';
import { pointInPoly, type Floor, type Furniture, type Room, type RoomType } from './model';
import { esc, toast } from './plan';
import { buildRoomPrompt, fixupPrompt, parseRoomReply, type ChatRedesign } from './room-chat';
import { store } from './store';
import { hostOf } from './surfaces';
import { DENSITY, dress, STYLES, styleById, type Density } from './styles';

type Scope = 'room' | 'floor' | 'house';
type Mode = 'replace' | 'empty' | 'restyle';

const MODES: { id: Mode; name: string; hint: string }[] = [
  { id: 'replace', name: 'Re-furnish', hint: 'Replace the furniture in these rooms with a new layout' },
  { id: 'empty', name: 'Fill empty', hint: 'Keep rooms you have furnished, fill the empty ones' },
  { id: 'restyle', name: 'Recolour', hint: 'Keep every piece where it is, change colours and wood to the style' },
];

let open: HTMLElement | null = null;
/** Whether the designer panel is open (undo waits until it is closed: Cancel undoes its preview). */
export const designerOpen = () => !!open?.isConnected;

const inRoom = (fu: Furniture, r: Room) => pointInPoly(fu, r.poly);
/** Room types that have wishes, in the order the panel lists them. */
const WISH_TYPES: RoomType[] = ['living', 'bedroom', 'office', 'kitchen', 'bath', 'entry', 'hall', 'utility', 'storage', 'garage', 'other'];

export function openDesigner(start: { roomId?: string } = {}) {
  open?.querySelector<HTMLButtonElement>('.d-cancel')?.click();
  // always the project as it is now (undo and opening a project replace the object)
  const P = () => store.project;
  const sel = store.ui.selection;
  const floor = () => P().floors[store.ui.floorIndex];
  let room = start.roomId ? floor().rooms.find((r) => r.id === start.roomId) : sel?.type === 'room' ? floor().rooms.find((r) => r.id === sel.id) : undefined;
  const roomId = room?.id;
  /** The selected room as it is in the current project. */
  const fresh = () => { if (roomId) room = floor().rooms.find((r) => r.id === roomId) ?? room; };
  if (sel && sel.type !== 'room') store.ui.selection = null;

  let styleId = P().style ?? 'nordic';
  let density: Density = styleById(styleId).density;
  let densityTouched = false;
  let scope: Scope = room ? 'room' : 'floor';
  let mode: Mode = 'replace';
  const hasFurniture = P().floors.some((f) => f.furniture.some((fu) => !keepOnRefurnish(fu)));
  if (hasFurniture && !room && P().style) mode = 'restyle';
  /** Wishes per room type set in the panel (unset = each room's own, else the designer decides). */
  let wishes: Partial<Record<RoomType, Wishes>> = {};
  const roomWishes = () => { wishes = room ? { [room.type]: { ...(room.wishes as Wishes | undefined) } } : {}; };
  roomWishes();
  /** Which proposed layout to show (0 = the designer's best). */
  let alt = 0;
  let maxAlts = 1;
  /** A layout Claude made in the user's own chat for the selected room, while it is shown. */
  let chat: ChatRedesign | null = null;
  let chatReq = '', chatReply = '', chatOpen = false, chatErr = '';

  // everything is restored from here on each change, and on Cancel
  const original = JSON.stringify(P().floors.map((f) => f.furniture));
  store.checkpoint();
  const restore = () => { const saved = JSON.parse(original) as Furniture[][]; P().floors.forEach((f, i) => { f.furniture = saved[i]; }); };
  /** What was in the selected room before the designer opened. */
  const roomBefore = () => { const r = room; return r ? (JSON.parse(original) as Furniture[][])[store.ui.floorIndex].filter((fu) => inRoom(fu, r)) : []; };

  const el = document.createElement('div');
  el.className = 'designer';
  open = el;
  document.querySelector('.main')!.append(el);

  const targets = (): [Floor, Room[]][] => {
    if (scope === 'room' && room) return [[floor(), [room]]];
    const fs = scope === 'house' ? P().floors : [floor()];
    return fs.map((f) => [f, f.rooms]);
  };
  /** The wishes a room is furnished with: the panel's for its type over the room's own. */
  const effective = (r: Room): Wishes => {
    const own: Wishes = scope === 'room' ? {} : { ...(r.wishes as Wishes | undefined) };
    for (const [k, v] of Object.entries(wishes[r.type] ?? {})) if (v !== undefined) own[k as WishId] = v;
    return own;
  };

  const apply = () => {
    fresh();
    restore();
    const s = styleById(styleId);
    let added = 0, rooms = 0, recoloured = 0;
    maxAlts = 1;
    const untyped: string[] = [];
    const report: { name: string; layout: Layout }[] = [];
    for (const [f, rs] of targets()) {
      for (const r of rs) {
        // fixtures drawn on the plan stay where they are but take the style's colours (kitchen fronts)
        for (const fu of f.furniture) if (fu.fixed && inRoom(fu, r)) { dress(fu, s); if (mode === 'restyle') recoloured++; }
        if (mode === 'restyle') {
          for (const fu of f.furniture) if (inRoom(fu, r) && !keepOnRefurnish(fu)) { dress(fu, s); recoloured++; }
          continue;
        }
        if (!furnishable(r)) { untyped.push(r.name); continue; }
        // what stands on a piece that stays, stays there too
        const mine = f.furniture.filter((fu) => { const on = hostOf(f, fu); return inRoom(fu, r) && !keepOnRefurnish(fu) && !(on && keepOnRefurnish(on)); });
        if (mode === 'empty' && mine.length) continue;
        f.furniture = f.furniture.filter((fu) => !mine.includes(fu));
        if (chat && r === room) {
          f.furniture.push(...chat.items.map((fu) => ({ ...fu })));
          added += chat.items.length; rooms++;
          report.push({ name: `${r.name} · from your Claude chat`, layout: { items: chat.items, notes: chat.notes, missed: chat.problems, score: 0 } });
          continue;
        }
        const layouts = proposeLayouts(r, f, { style: s, density, wishes: effective(r) });
        if (!layouts.length) continue;
        maxAlts = Math.max(maxAlts, layouts.length);
        const lay = layouts[alt % layouts.length];
        f.furniture.push(...lay.items);
        added += lay.items.length; rooms++;
        if (lay.notes.length || lay.missed.length) report.push({ name: r.name, layout: lay });
      }
    }
    store.changed('drag');
    el.querySelector('.d-sum')!.innerHTML = mode === 'restyle'
      ? `Recoloured <b>${recoloured}</b> pieces in the ${esc(s.name)} palette.`
      : `<b>${added}</b> pieces in <b>${rooms}</b> room${rooms === 1 ? '' : 's'}.` + (untyped.length ? ` <span class="warn">${untyped.length} room${untyped.length === 1 ? ' has' : 's have'} no type (${esc(untyped.slice(0, 3).join(', '))}${untyped.length > 3 ? '…' : ''}) – set it in the room list to furnish ${untyped.length === 1 ? 'it' : 'them'}.</span>` : '');
    const altEl = el.querySelector<HTMLElement>('.d-alt')!;
    altEl.hidden = mode === 'restyle' || maxAlts < 2 || !!chat;
    el.querySelector('.d-alt-label')!.innerHTML = alt % maxAlts === 0
      ? '<b>Best layout</b> <span class="muted">· the designer\'s pick</span>'
      : `<b>Alternative ${alt % maxAlts}</b> <span class="muted">of ${maxAlts - 1}</span>`;
    const notes = el.querySelector<HTMLDetailsElement>('.d-notes')!;
    notes.hidden = mode === 'restyle' || !report.length;
    notes.innerHTML = `<summary>Designer notes${report.some((x) => x.layout.missed.length) ? ' <span class="warn">· some pieces did not fit</span>' : ''}</summary>` + report.map(({ name, layout }) => `
      <div class="d-note"><b>${esc(name)}</b>${layout.missed.map((m) => `<p class="warn">✕ ${esc(m)}</p>`).join('')}${layout.notes.map((n) => `<p>${esc(n)}</p>`).join('')}</div>`).join('');
    if (scope === 'room' || report.some((x) => x.layout.missed.length)) notes.open = true;
  };

  const close = () => { el.remove(); if (open === el) open = null; document.removeEventListener('keydown', onKey, true); };
  const keep = () => {
    P().style = styleId;
    // remember the wishes on each room, so re-furnishing later honours them
    if (mode !== 'restyle') for (const [, rs] of targets()) for (const r of rs) {
      const w = Object.fromEntries(Object.entries(effective(r)).filter(([, v]) => v !== undefined));
      if (Object.keys(w).length) r.wishes = w; else delete r.wishes;
    }
    close();
    store.changed('project');
    toast(`${styleById(styleId).name} look applied · Ctrl+Z to undo`);
  };
  const cancel = () => {
    restore();
    store.undoDiscard();
    close();
    store.changed('project');
  };
  const onKey = (e: KeyboardEvent) => {
    // typing in the chat boxes: Enter is a new line, not "keep"
    if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
    if (e.key === 'Escape') { e.stopPropagation(); cancel(); }
    else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) { e.stopPropagation(); keep(); }
  };
  document.addEventListener('keydown', onKey, true);

  const seg = <T extends string>(cls: string, items: { id: T; name: string; hint: string; disabled?: boolean }[], cur: T) =>
    `<div class="seg ${cls}">${items.map((i) => `<button data-id="${i.id}" class="${i.id === cur ? 'on' : ''}" title="${esc(i.hint)}" ${i.disabled ? 'disabled' : ''}>${esc(i.name)}</button>`).join('')}</div>`;

  /** Wish chips for the room types in scope: click to cycle designer's choice → include → leave out. */
  const wishPanel = () => {
    if (mode === 'restyle') return '';
    const inScope = targets().flatMap(([, rs]) => rs);
    const groups = WISH_TYPES.filter((t) => inScope.some((r) => r.type === t));
    if (!groups.length) return '';
    return `<div class="d-wishes"><span class="lbl">What you want <span class="muted">· click once to include, twice to leave out</span></span>${groups.map((t) => `
      <div class="wish-row">${scope === 'room' ? '' : `<span class="wish-type">${esc(ROOM_TYPE_LABEL[t].en)}</span>`}${WISHES.filter((w) => w.types.includes(t)).map((w) => {
        const v = wishes[t]?.[w.id];
        const own = scope !== 'room' && v === undefined && inScope.some((r) => r.type === t && (r.wishes as Wishes | undefined)?.[w.id] !== undefined);
        const st = v === true ? 'yes' : v === false ? 'no' : 'auto';
        const tip = st === 'yes' ? 'Included – the designer finds the best spot' : st === 'no' ? 'Left out' : `The designer decides${own ? ' (some rooms keep their own choice)' : ''}`;
        return `<button class="wish ${st}${own ? ' own' : ''}" data-type="${t}" data-id="${w.id}" title="${esc(tip)}">${st === 'yes' ? '✓ ' : st === 'no' ? '✕ ' : ''}${esc(w.label)}</button>`;
      }).join('')}</div>`).join('')}</div>`;
  };

  /** Redesign the selected room in a Claude chat: copy a prompt, paste the reply back. */
  const chatPanel = () => `
      <details class="d-chat"${chatOpen ? ' open' : ''}><summary><b>✦ Redesign with Claude chat</b> <span class="muted">· free on your Claude subscription</span></summary>
        <ol class="small">
          <li>What would you like? <textarea class="d-req" rows="2" placeholder="e.g. cosier, room for 6 at the table, keep the sofa, a reading corner by the window">${esc(chatReq)}</textarea></li>
          <li><button class="btn small d-copy">Copy prompt</button> and paste it into a new chat on claude.ai or in the Claude app.</li>
          <li>Paste Claude's whole reply: <textarea class="d-reply" rows="3" spellcheck="false" placeholder='{"items": [ … ], "notes": [ … ]}'>${esc(chatReply)}</textarea>
            <div class="row"><button class="btn small primary d-place">Place it</button>${chat ? '<button class="btn small ghost d-unchat">Back to the designer\'s layout</button>' : ''}</div></li>
        </ol>
        ${chatErr ? `<p class="warn small">${esc(chatErr)}</p>` : ''}
        ${chat ? (chat.problems.length
          ? `<p class="small warn">The app found ${chat.problems.length} problem${chat.problems.length === 1 ? '' : 's'} (see the notes below). <button class="btn small d-fix">Copy fix-up message</button> and send it in the same chat, then paste the new reply.</p>`
          : '<p class="small ok">✓ Checked: everything fits, clear of the doors and windows.</p>') : ''}
      </details>`;

  const copy = async (text: string, done: string) => {
    try { await navigator.clipboard.writeText(text); toast(done); }
    catch { console.log(text); toast('The browser blocked the clipboard: the text is in the console (F12).'); }
  };

  const render = () => {
    const s = styleById(styleId);
    const scopes: { id: Scope; name: string; hint: string; disabled?: boolean }[] = [
      ...(room ? [{ id: 'room' as Scope, name: esc(room.name), hint: 'Only the selected room' }] : []),
      { id: 'floor', name: P().floors.length > 1 ? esc(floor().name) : 'Whole home', hint: 'Every room on this floor' },
      ...(P().floors.length > 1 ? [{ id: 'house' as Scope, name: 'All floors', hint: 'Every room in the house' }] : []),
    ];
    el.innerHTML = `
      <header>
        <div><h3>✦ Interior designer</h3><p class="muted small">Choose a style and what you want in the rooms – the plan is furnished live. Try a few, then keep the one you like.</p></div>
        <button class="icon-btn d-x" title="Cancel (Esc)">✕</button>
      </header>
      <div class="style-cards">${STYLES.map((st) => `
        <button class="style-card ${st.id === styleId ? 'on' : ''}" data-id="${st.id}" title="${esc(st.blurb)}">
          <span class="strip">${st.swatches.map((c) => `<i style="background:${c}"></i>`).join('')}</span>
          <b>${esc(st.name)}</b><span class="da">${esc(st.da)}</span>
        </button>`).join('')}</div>
      <p class="style-blurb"><b>${esc(s.name)}.</b> ${esc(s.blurb)}</p>
      <div class="d-grid">
        <span class="lbl">Rooms</span>${seg('d-scope', scopes, scope)}
        <span class="lbl">Furniture</span>${seg('d-mode', MODES, mode)}
        <span class="lbl">How full</span>${seg('d-dens', DENSITY, density)}
      </div>
      ${wishPanel()}
      <div class="d-alt" hidden>
        <button class="icon-btn d-prev" title="Previous layout">‹</button>
        <span class="d-alt-label small"></span>
        <button class="btn small d-next" title="Show another layout: the main pieces on another wall or in the next-best spot">↻ Another layout</button>
      </div>
      ${room && scope === 'room' && mode !== 'restyle' ? chatPanel() : ''}
      <p class="d-sum small"></p>
      <details class="d-notes small" hidden></details>
      <div class="btn-row"><button class="btn primary d-keep">Keep this look</button><button class="btn ghost d-cancel">Cancel</button></div>
      <details class="d-rules"><summary class="muted small">How the designer lays out rooms</summary><ul class="small muted">
        <li>Sofa on a solid wall, coffee table 45 cm in front, rug under its front legs, TV 2–4 m away on the facing wall</li>
        <li>90 cm walkways, door swings kept clear, 60 cm beside beds, 75–90 cm behind dining chairs, 1.1 m in front of the kitchen</li>
        <li>Headboard on a solid wall with nightstands and a rug under the lower two thirds</li>
        <li>Desks get daylight from the side (or face the window), never the door at your back, with 75 cm for the chair</li>
        <li>Tall pieces stay clear of windows; plants go in the brightest corners</li>
        <li>Several layouts are tried for every room and ranked: what you asked for counts most, then the main pieces</li></ul></details>`;
    el.querySelectorAll<HTMLButtonElement>('.style-card').forEach((b) => (b.onclick = () => {
      styleId = b.dataset.id!;
      if (!densityTouched) density = styleById(styleId).density;
      render(); apply();
    }));
    el.querySelectorAll<HTMLButtonElement>('.d-dens button').forEach((b) => (b.onclick = () => { chat = null; density = b.dataset.id as Density; densityTouched = true; alt = 0; render(); apply(); }));
    el.querySelectorAll<HTMLButtonElement>('.d-scope button').forEach((b) => (b.onclick = () => {
      scope = b.dataset.id as Scope; alt = 0; chat = null;
      if (scope === 'room') roomWishes(); else wishes = {};
      render(); apply();
    }));
    el.querySelectorAll<HTMLButtonElement>('.d-mode button').forEach((b) => (b.onclick = () => { mode = b.dataset.id as Mode; render(); apply(); }));
    el.querySelectorAll<HTMLButtonElement>('.wish').forEach((b) => (b.onclick = () => {
      const t = b.dataset.type as RoomType, id = b.dataset.id as WishId;
      const cur = wishes[t]?.[id];
      const next: Wishes = { ...wishes[t] };
      if (cur === undefined) next[id] = true; else if (cur) next[id] = false; else delete next[id];
      wishes[t] = next;
      alt = 0; chat = null;
      render(); apply();
    }));
    const chatEl = el.querySelector<HTMLDetailsElement>('.d-chat');
    if (chatEl && room) {
      chatEl.ontoggle = () => { chatOpen = chatEl.open; };
      const req = chatEl.querySelector<HTMLTextAreaElement>('.d-req')!, reply = chatEl.querySelector<HTMLTextAreaElement>('.d-reply')!;
      req.oninput = () => { chatReq = req.value; };
      reply.oninput = () => { chatReply = reply.value; };
      // typing in the boxes must not trigger the panel's Enter = keep
      for (const t of [req, reply]) t.onkeydown = (e) => e.stopPropagation();
      chatEl.querySelector<HTMLButtonElement>('.d-copy')!.onclick = () => { fresh(); return room &&
        copy(buildRoomPrompt(room, floor(), roomBefore(), styleById(styleId), chatReq), 'Prompt copied. Paste it into a new Claude chat.'); };
      chatEl.querySelector<HTMLButtonElement>('.d-place')!.onclick = () => {
        chatErr = '';
        fresh();
        if (!room) return;
        try {
          chat = parseRoomReply(chatReply, room, floor(), roomBefore(), styleById(styleId));
          mode = 'replace';
        } catch (e) { chat = null; chatErr = e instanceof Error ? e.message : String(e); }
        render(); apply();
        // the plan shows the current project: make sure the pieces really landed there
        const placed = chat?.items[0];
        if (placed && !store.floor.furniture.some((fu) => fu.id === placed.id)) {
          chatErr = 'The layout could not be placed in the open project. Cancel, open the designer again and press Place it once more.';
          chat = null; render(); apply();
        }
      };
      chatEl.querySelector<HTMLButtonElement>('.d-unchat')?.addEventListener('click', () => { chat = null; chatErr = ''; render(); apply(); });
      chatEl.querySelector<HTMLButtonElement>('.d-fix')?.addEventListener('click', () => { if (chat) copy(fixupPrompt(chat.problems), 'Fix-up message copied. Send it in the same Claude chat.'); });
    }
    el.querySelector<HTMLButtonElement>('.d-next')!.onclick = () => { chat = null; render(); alt = (alt + 1) % Math.max(1, maxAlts); apply(); };
    el.querySelector<HTMLButtonElement>('.d-prev')!.onclick = () => { alt = (alt - 1 + maxAlts) % Math.max(1, maxAlts); apply(); };
    el.querySelector<HTMLButtonElement>('.d-keep')!.onclick = keep;
    el.querySelector<HTMLButtonElement>('.d-cancel')!.onclick = cancel;
    el.querySelector<HTMLButtonElement>('.d-x')!.onclick = cancel;
  };
  render();
  apply();
}
