// The app's own small windows for a name, a number or a yes/no, in place of the browser's prompt() and confirm().
// They don't hold up the page: a sync may change the project while one is open, so look things up again afterwards.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

interface Base { title: string; text?: string; /** The button that goes ahead. */ ok: string }

/** Shows the window; resolves true for the ok button (or Enter), false for Cancel, Escape or a click beside it. */
function openBox(o: Base & { danger?: boolean }, body: string, ready: (box: HTMLFormElement, ok: HTMLButtonElement) => void): Promise<boolean> {
  return new Promise((done) => {
    const back = document.activeElement as HTMLElement | null;
    const root = document.createElement('div');
    root.className = 'modal-backdrop ask';
    root.innerHTML = `<form class="modal ask-box" role="${body ? 'dialog' : 'alertdialog'}" aria-modal="true" aria-labelledby="ask-title" novalidate>
      <h2 id="ask-title">${esc(o.title)}</h2>${o.text ? `<p class="muted">${esc(o.text)}</p>` : ''}${body}
      <div class="ask-btns"><button type="button" class="btn cancel">Cancel</button><button type="submit" class="btn primary${o.danger ? ' danger' : ''}">${esc(o.ok)}</button></div></form>`;
    const box = root.querySelector('form')!, ok = root.querySelector<HTMLButtonElement>('[type=submit]')!, cancel = root.querySelector<HTMLButtonElement>('.cancel')!;
    const end = (yes: boolean) => {
      root.remove();
      document.removeEventListener('keydown', key, true);
      if (back?.isConnected) back.focus();
      done(yes);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false); }
      if (e.key !== 'Tab') return;
      // stay inside the window
      const all = [...box.querySelectorAll<HTMLElement>('input, button')].filter((x) => !(x as HTMLButtonElement).disabled);
      const at = all.indexOf(document.activeElement as HTMLElement), to = at + (e.shiftKey ? -1 : 1);
      if (at < 0 || to < 0 || to >= all.length) { e.preventDefault(); all[to < 0 ? all.length - 1 : 0].focus(); }
    };
    box.onsubmit = (e) => { e.preventDefault(); if (!ok.disabled) end(true); };
    cancel.onclick = () => end(false);
    root.onpointerdown = (e) => { if (e.target === root) end(false); };
    document.addEventListener('keydown', key, true);
    document.body.append(root);
    ok.focus();
    ready(box, ok);
  });
}

export const confirmBox = (o: Base & { danger?: boolean }) => openBox(o, '', () => {});

export interface Ask extends Base {
  label: string;
  value?: string;
  placeholder?: string;
  /** Shown after the field. */
  unit?: string;
  /** What counts as an answer (default: anything but blank). */
  valid?: (v: string) => boolean;
  /** An extra choice under the field. */
  check?: { label: string; on: boolean };
}

/** Ask for one value; null when cancelled. */
export async function ask(o: Ask): Promise<{ value: string; checked: boolean } | null> {
  let field!: HTMLInputElement, check: HTMLInputElement | null = null;
  const body = `<label class="field"><span>${esc(o.label)}</span><div class="ask-field"><input class="ask-value" autocomplete="off" spellcheck="false" ${o.unit ? 'inputmode="decimal"' : ''} value="${esc(o.value ?? '')}" placeholder="${esc(o.placeholder ?? '')}">${o.unit ? `<i>${esc(o.unit)}</i>` : ''}</div></label>
    ${o.check ? `<label class="check"><input type="checkbox" class="ask-check" ${o.check.on ? 'checked' : ''}> ${esc(o.check.label)}</label>` : ''}`;
  const yes = await openBox(o, body, (box, ok) => {
    field = box.querySelector<HTMLInputElement>('.ask-value')!;
    check = box.querySelector<HTMLInputElement>('.ask-check');
    const look = () => { const v = field.value.trim(); ok.disabled = !v || !(o.valid?.(v) ?? true); };
    field.oninput = look;
    look();
    const start = () => { field.focus(); field.select(); };
    start();
    // a click on the plan takes the focus back once its handler is done
    setTimeout(() => { if (document.activeElement !== field) start(); });
  });
  return yes ? { value: field.value.trim(), checked: !!(check as HTMLInputElement | null)?.checked } : null;
}

/** Ask for a name; null when cancelled. */
export const askName = async (o: Ask) => (await ask(o))?.value ?? null;
