import { floorNameFromLabel, ROOM_TYPE_LABEL, roomTypeFromName } from '../danish';
import { furnishFloor } from '../autofurnish';
import { caseOf, nextLabel, variantLabel } from '../cases';
import { emptyFloor, emptyProject, pointInPoly, polyArea, uid, type Floor, type Furniture, type Underlay } from '../model';
import { esc, toast } from '../plan';
import { detectRooms, footprintPolygon } from '../rooms';
import { store } from '../store';
import { buildChatPrompt, chatImageSize, DEFAULT_MODEL, describeApiError, extractPlan, parseChatPlan, type AiPlan, type ExtractResult } from './ai';
import { geometryFromAi, geometryFromTrace, type Geometry } from './convert';
import { cropImage, fileToDataUrl, loadImage, pdfToImages, type PageImage } from './pdf';
import { analyzeLabels, readPageLines, readPlanText, type LabelAnalysis, type OcrWord } from './ocr';
import { findAddress } from './address';
import { detectFixtures } from './fixtures';
import { balconiesFromLabels } from './balcony';
import { findPlanRegion, maskPreview, maskableWords, maskText, prepare, trace, type Prepared, type TraceResult } from './trace';

type Method = 'ai' | 'chat' | 'trace' | 'underlay';
type Rect = { x: number; y: number; w: number; h: number };
type P = { x: number; y: number };

/** Canvas that shows an image fitted into its box, with crop / point picking and overlays. */
class Stage {
  canvas = document.createElement('canvas');
  img: HTMLImageElement | null = null;
  overlay: HTMLImageElement | null = null;
  mode: 'crop' | 'points' | 'none' = 'none';
  crop: Rect | null = null;
  points: P[] = [];
  lines: { x1: number; y1: number; x2: number; y2: number; color: string; width: number }[] = [];
  onChange: (() => void) | null = null;
  private fit = { k: 1, ox: 0, oy: 0 };
  private dragStart: P | null = null;

  constructor(private host: HTMLElement) {
    host.append(this.canvas);
    new ResizeObserver(() => this.draw()).observe(host);
    this.canvas.addEventListener('pointerdown', (e) => {
      const p = this.toImg(e);
      if (!p) return;
      if (this.mode === 'crop') { this.dragStart = p; this.crop = { x: p.x, y: p.y, w: 0, h: 0 }; this.canvas.setPointerCapture(e.pointerId); }
      if (this.mode === 'points') { if (this.points.length >= 2) this.points = []; this.points.push(p); this.onChange?.(); }
      this.draw();
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.mode !== 'crop' || !this.dragStart) return;
      const p = this.toImg(e, true)!;
      const s = this.dragStart;
      this.crop = { x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) };
      this.draw();
    });
    this.canvas.addEventListener('pointerup', () => {
      if (this.dragStart && this.crop && (this.crop.w < 20 || this.crop.h < 20)) this.crop = null;
      this.dragStart = null; this.draw(); this.onChange?.();
    });
  }

  async setImage(src: string) { this.img = await loadImage(src); this.crop = null; this.points = []; this.lines = []; this.overlay = null; this.draw(); }

  private toImg(e: PointerEvent, clamp = false): P | null {
    if (!this.img) return null;
    const r = this.canvas.getBoundingClientRect();
    let x = (e.clientX - r.left - this.fit.ox) / this.fit.k, y = (e.clientY - r.top - this.fit.oy) / this.fit.k;
    if (clamp) { x = Math.max(0, Math.min(this.img.naturalWidth, x)); y = Math.max(0, Math.min(this.img.naturalHeight, y)); }
    else if (x < 0 || y < 0 || x > this.img.naturalWidth || y > this.img.naturalHeight) return null;
    return { x, y };
  }

  draw() {
    const r = this.host.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, r.width * dpr); this.canvas.height = Math.max(1, r.height * dpr);
    this.canvas.style.width = `${r.width}px`; this.canvas.style.height = `${r.height}px`;
    const g = this.canvas.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, r.width, r.height);
    if (!this.img) return;
    const iw = this.img.naturalWidth, ih = this.img.naturalHeight;
    const k = Math.min((r.width - 16) / iw, (r.height - 16) / ih);
    this.fit = { k, ox: (r.width - iw * k) / 2, oy: (r.height - ih * k) / 2 };
    const { ox, oy } = this.fit;
    g.drawImage(this.img, ox, oy, iw * k, ih * k);
    if (this.overlay) g.drawImage(this.overlay, ox, oy, iw * k, ih * k);
    for (const l of this.lines) {
      g.strokeStyle = l.color; g.lineWidth = Math.max(1.5, l.width * k); g.lineCap = 'round';
      g.beginPath(); g.moveTo(ox + l.x1 * k, oy + l.y1 * k); g.lineTo(ox + l.x2 * k, oy + l.y2 * k); g.stroke();
    }
    if (this.crop) {
      const c = this.crop;
      g.fillStyle = 'rgba(15,20,30,0.45)';
      g.beginPath();
      g.rect(ox, oy, iw * k, ih * k);
      g.rect(ox + c.x * k, oy + c.y * k, c.w * k, c.h * k);
      g.fill('evenodd');
      g.strokeStyle = '#2f6fed'; g.lineWidth = 2; g.setLineDash([6, 4]);
      g.strokeRect(ox + c.x * k, oy + c.y * k, c.w * k, c.h * k);
      g.setLineDash([]);
    }
    if (this.points.length) {
      g.strokeStyle = '#2f6fed'; g.fillStyle = '#2f6fed'; g.lineWidth = 2;
      g.beginPath();
      this.points.forEach((p, i) => (i ? g.lineTo(ox + p.x * k, oy + p.y * k) : g.moveTo(ox + p.x * k, oy + p.y * k)));
      g.stroke();
      for (const p of this.points) { g.beginPath(); g.arc(ox + p.x * k, oy + p.y * k, 5, 0, Math.PI * 2); g.fill(); }
    }
  }
}

/** `name`: the project's name when it is known already (the flat's address, from the Apartment analyzer). */
export function openImportWizard(onDone: () => void, opts: { name?: string } = {}) {
  const root = document.createElement('div');
  root.className = 'modal-backdrop';
  root.innerHTML = `
  <div class="modal wizard">
    <header><div><h2>Import floor plan</h2><p class="muted">From a Danish salgsopstilling, a real-estate listing or any plan drawing (PDF, PNG, JPG).</p></div>
      <button class="icon-btn close" title="Close">✕</button></header>
    <div class="wiz-body">
      <section class="wiz-step" data-step="source">
        <label class="dropzone">
          <input type="file" accept="image/*,application/pdf" hidden>
          <div class="dz-icon">⇪</div>
          <div><b>Drop a brochure PDF or plan image here</b><br><span class="muted">or click to choose · you can also paste an image (Ctrl/⌘ V)</span></div>
        </label>
        <div class="pages"></div>
      </section>
      <section class="wiz-step" data-step="setup" hidden>
        <div class="wiz-split">
          <div class="stage-wrap"><div class="stage" data-stage="crop"></div>
            <div class="stage-hint">Drag to crop to a single floor (optional) — tighter crops give better results.</div></div>
          <aside class="wiz-side">
            <label class="field"><span>Put the model in</span><select name="target"></select></label>
            <label class="field new-project-name" hidden><span>Case name</span><input name="projName" placeholder="e.g. the address: Bagsværd Hovedgade 130A"></label>
            <label class="field new-floor-name" hidden><span>New floor name</span><input name="newName" placeholder="e.g. 1. sal"></label>
            <label class="check"><input type="checkbox" name="replace" checked> Replace existing content on that floor</label>
            <div class="field"><span>How should the model be created?</span>
              <label class="radio-card"><input type="radio" name="method" value="chat" checked><div><b>Claude chat (no API key)</b><small>Copy a prompt and the plan image into Claude (claude.ai or Claude Code) on your subscription, then paste the reply back.</small></div></label>
              <label class="radio-card"><input type="radio" name="method" value="ai"><div><b>AI extraction (API key)</b><small>Same result, done automatically. Reads walls, doors, windows, room names (Danish) and scale. Needs an Anthropic API key.</small></div></label>
              <label class="radio-card"><input type="radio" name="method" value="trace"><div><b>Auto-trace (offline)</b><small>Detects dark walls and openings in the image; you set the scale and name rooms.</small></div></label>
              <label class="radio-card"><input type="radio" name="method" value="underlay"><div><b>Trace manually</b><small>Places the plan under the editor so you can draw walls on top.</small></div></label>
            </div>
            <div class="ai-opts">
              <label class="field"><span>Which floor on the page? <i class="muted">(optional)</i></span><input name="hint" placeholder="e.g. Stueplan, 1. sal, left drawing"></label>
              <label class="field"><span>Floor area in m² <i class="muted">(optional, improves scale)</i></span><input name="area" inputmode="decimal" placeholder="e.g. 142"></label>
              <label class="field key-field"><span>Anthropic API key</span><input name="apikey" type="password" placeholder="sk-ant-…" autocomplete="off"></label>
            </div>
            <label class="check fixtures-opt"><input type="checkbox" name="fixtures" checked> Keep kitchens, baths and wardrobes drawn on the plan</label>
            <label class="check furnish-opt"><input type="checkbox" name="furnish" checked> Auto-furnish rooms</label>
            <div class="wiz-actions"><button class="btn ghost back">Back</button><button class="btn primary next">Continue</button></div>
          </aside>
        </div>
      </section>
      <section class="wiz-step" data-step="ai" hidden>
        <div class="ai-progress"><div class="spinner"></div><div class="ai-status">Preparing…</div>
        <p class="muted small">Large plans can take a minute or two. The image is sent only to the Anthropic API, using your key.</p>
        <button class="btn ghost cancel-ai">Cancel</button></div>
      </section>
      <section class="wiz-step" data-step="chat" hidden>
        <div class="wiz-split">
          <div class="stage-wrap chat-steps">
            <ol class="chat-list">
              <li><b>Copy the prompt</b> and paste it into a new Claude chat (claude.ai, the Claude app or Claude Code).
                <div class="row"><button class="btn copy-prompt">Copy prompt</button></div></li>
              <li><b>Attach the plan image</b> to the same message. Use this exact image: it is sized so Claude sees the same pixels the coordinates refer to.
                <div class="row"><button class="btn copy-image">Copy image</button><button class="btn ghost dl-image">Download image</button><span class="muted small chat-size"></span></div></li>
              <li><b>Paste Claude’s reply</b> (the JSON) below and build the model.</li>
            </ol>
            <textarea class="chat-reply" spellcheck="false" placeholder='{"floor_label": "Stueplan", "scale_m_per_px": …, "walls": [ … ] }'></textarea>
          </div>
          <aside class="wiz-side">
            <img class="chat-preview" alt="Plan image to attach">
            <p class="muted small">Tip: if the reply is cut off, ask Claude to “continue the JSON”, then paste both parts together.</p>
            <div class="wiz-actions"><button class="btn ghost back-chat">Back</button><button class="btn primary build-chat">Build model</button></div>
          </aside>
        </div>
      </section>
      <section class="wiz-step" data-step="trace" hidden>
        <div class="wiz-split">
          <div class="stage-wrap"><div class="stage" data-stage="trace"></div><div class="stage-hint trace-hint">Detected walls, windows and doors are drawn over the plan. If walls are missing or text shows up as walls, adjust the threshold and press Detect walls.</div></div>
          <aside class="wiz-side">
            <div class="trace-tune">
              <label class="field"><span>Darkness threshold <output name="thv"></output></span><input type="range" name="threshold" min="40" max="220" step="1"></label>
              <label class="field"><span>Min wall thickness (px) <output name="mtv"></output></span><input type="range" name="minT" min="0" max="40" step="1" value="0"></label>
              <button class="btn detect">Detect walls</button>
              <div class="trace-stats muted small"></div>
              <div class="ocr-status muted small"></div>
            </div>
            <div class="scale-box">
              <div class="field"><span>Scale</span>
                <label class="radio-row scale-auto" hidden><input type="radio" name="scaleMode" value="auto"> <span class="scale-auto-name">From printed dimensions</span> <span class="muted small scale-auto-info"></span></label>
                <label class="radio-row"><input type="radio" name="scaleMode" value="area" checked> Known floor area (m²)</label>
                <label class="radio-row"><input type="radio" name="scaleMode" value="points"> Measure a known length</label>
              </div>
              <label class="field scale-area"><span>Gross floor area (to outside of walls)</span><input name="scaleArea" inputmode="decimal" placeholder="e.g. 96"></label>
              <div class="scale-points" hidden><p class="muted small">Click two points on the plan (e.g. the ends of a printed dimension line), then type the real length.</p>
                <label class="field"><span>Length in metres</span><input name="scaleLen" inputmode="decimal" placeholder="e.g. 4,20"></label></div>
            </div>
            <div class="wiz-actions"><button class="btn ghost back2">Back</button><button class="btn primary create">Create model</button></div>
          </aside>
        </div>
      </section>
      <section class="wiz-step" data-step="review" hidden>
        <div class="review"></div>
        <div class="wiz-actions"><button class="btn ghost back3">Back</button><button class="btn primary apply">Open in editor</button></div>
      </section>
    </div>
  </div>`;
  document.body.append(root);
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T;
  const show = (step: string) => root.querySelectorAll<HTMLElement>('.wiz-step').forEach((s) => (s.hidden = s.dataset.step !== step));
  const close = () => { root.remove(); window.removeEventListener('paste', onPaste); };
  $('.close').onclick = close;
  root.addEventListener('pointerdown', (e) => { if (e.target === root) close(); });

  let source: { src: string; w: number; h: number } | null = null;
  let cropped: { dataUrl: string; width: number; height: number } | null = null;
  let pending: { geo: Geometry; mpp: number; label?: string; note?: string; listedArea?: number; height?: number; north?: number } | null = null;
  let abort: AbortController | null = null;
  let prepared: Prepared | null = null;
  let traced: TraceResult | null = null;

  const cropStage = new Stage($('[data-stage="crop"]'));
  cropStage.mode = 'crop';
  const traceStage = new Stage($('[data-stage="trace"]'));

  // ---------------------------------------------------------- source
  const fileInput = $<HTMLInputElement>('.dropzone input');
  const dz = $('.dropzone');
  const pages = $('.pages');
  // The listing's address names the project: from the PDF's text, else read off the page
  let address: string | null = null;
  let addressJob: Promise<unknown> | null = null;
  const setAddress = (a: string | null) => {
    if (!a || address) return;
    address = a;
    const inp = root.querySelector<HTMLInputElement>('input[name=projName]');
    if (inp && !inp.value.trim()) inp.value = a;
  };
  if (opts.name) setAddress(opts.name);
  const pickImage = async (src: string) => {
    const img = await loadImage(src);
    source = { src, w: img.naturalWidth, h: img.naturalHeight };
    if (!address) addressJob = readPageLines(src).then((l) => setAddress(findAddress(l))).catch(() => undefined);
    show('setup');
    await cropStage.setImage(src);
    // Screenshots and brochure pages carry photos and UI around the drawing: pre-select the plan
    const hint = $('[data-step="setup"] .stage-hint');
    hint.textContent = 'Drag to crop to a single floor (optional). A tighter crop gives better results.';
    try {
      const r = findPlanRegion(await prepare(src, 1200));
      if (r && r.w * r.h < source.w * source.h * 0.8) {
        cropStage.crop = r;
        cropStage.draw();
        hint.textContent = 'Plan area found automatically. Drag to change the crop, or click outside it to clear it.';
      }
    } catch { /* keep the full image */ }
    refreshSetup();
  };
  const handleFile = async (file: File) => {
    try {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        pages.innerHTML = '<div class="muted">Rendering PDF pages…</div>';
        const imgs: PageImage[] = await pdfToImages(file);
        setAddress(findAddress(imgs.flatMap((p) => p.lines)));
        pages.innerHTML = '<p class="muted">Choose the page with the floor plan (plantegning):</p><div class="page-grid"></div>';
        const grid = pages.querySelector('.page-grid')!;
        for (const p of imgs) {
          const b = document.createElement('button');
          b.className = 'page-thumb';
          b.innerHTML = `<img src="${p.dataUrl}" alt="Page ${p.page}"><span>Page ${p.page}</span>`;
          b.onclick = () => pickImage(p.dataUrl);
          grid.append(b);
        }
        if (imgs.length === 1) pickImage(imgs[0].dataUrl);
      } else if (file.type.startsWith('image/')) {
        await pickImage(await fileToDataUrl(file));
      } else toast('Unsupported file type. Use a PDF, PNG or JPG.');
    } catch (e) {
      console.error(e);
      pages.innerHTML = '';
      toast(`Could not read the file: ${e instanceof Error ? e.message : e}`);
    }
  };
  fileInput.onchange = () => { const f = fileInput.files?.[0]; if (f) handleFile(f); };
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('over'); const f = e.dataTransfer?.files?.[0]; if (f) handleFile(f); });
  const onPaste = (e: ClipboardEvent) => {
    const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
    const f = item?.getAsFile();
    if (f) handleFile(f);
  };
  window.addEventListener('paste', onPaste);

  // ---------------------------------------------------------- setup
  const targetSel = $<HTMLSelectElement>('select[name=target]');
  const theCase = caseOf(store.project, store.listProjects());
  targetSel.innerHTML = '<option value="project">A new case (one per listing)</option>'
    + `<optgroup label="In this case: ${esc(theCase.name)}"><option value="variant">A new variant</option></optgroup>`
    + `<optgroup label="In the open variant: ${esc(variantLabel(store.project, theCase))}">`
    + store.project.floors.map((f, i) => `<option value="${i}">${esc(f.name)}${f.walls.length ? '' : ' (empty)'}</option>`).join('')
    + '<option value="new">+ New floor…</option></optgroup>';
  // Each brochure gets its own case, unless the open plan is still empty
  const projectEmpty = store.project.floors.every((f) => !f.walls.length && !f.rooms.length);
  targetSel.value = projectEmpty ? String(store.ui.floorIndex) : 'project';
  const apikey = $<HTMLInputElement>('input[name=apikey]');
  apikey.value = localStorage.getItem('fp.apiKey') ?? '';
  const method = () => (root.querySelector('input[name=method]:checked') as HTMLInputElement).value as Method;
  const refreshSetup = () => {
    const m = method();
    $('.ai-opts').hidden = m !== 'ai' && m !== 'chat';
    $('.key-field').hidden = m !== 'ai' || !!localStorage.getItem('fp.apiKey');
    $('.furnish-opt').hidden = m === 'underlay';
    $('.fixtures-opt').hidden = m === 'underlay';
    $('.new-floor-name').hidden = targetSel.value !== 'new';
    $('.new-project-name').hidden = targetSel.value !== 'project';
    const f = /^\d+$/.test(targetSel.value) ? store.project.floors[+targetSel.value] : null;
    ($('input[name=replace]') as HTMLInputElement).closest('label')!.hidden = !f || (!f.walls.length && !f.rooms.length);
  };
  root.querySelectorAll('input[name=method]').forEach((r) => r.addEventListener('change', refreshSetup));
  targetSel.onchange = refreshSetup;
  $('.back').onclick = () => show('source');

  $('.next').onclick = async () => {
    if (!source) return;
    const c = cropStage.crop;
    // lossless: JPEG noise puts colour into white labels on coloured fills
    cropped = await cropImage(source.src, c ? { x: c.x, y: c.y, w: c.w, h: c.h } : null, 3200, 'png');
    const m = method();
    if (m === 'ai') runAi();
    else if (m === 'chat') startChat();
    else if (m === 'trace') startTrace();
    else startUnderlayOnly();
  };

  // ---------------------------------------------------------- AI
  /** k: factor from the image Claude saw to the cropped source image. */
  const planToPending = (plan: AiPlan, k: number, area: number) => {
    // geometryFromAi wants metres per *source* px
    let mpp = plan.scale_m_per_px > 0 ? plan.scale_m_per_px / k : 0.01;
    let geo = geometryFromAi(plan, k, mpp);
    // Re-check scale against a known area if given
    if (area > 0) {
      const fp = footprintPolygon({ ...emptyFloor('tmp'), walls: geo.walls });
      if (fp) {
        const corr = Math.sqrt(area / polyArea(fp));
        if (Math.abs(corr - 1) > 0.04) { mpp *= corr; geo = geometryFromAi(plan, k, mpp); }
      }
    }
    pending = { geo, mpp, label: plan.floor_label, note: `Scale: ${plan.scale_basis || 'estimated'}${plan.notes ? ` · ${plan.notes}` : ''}`, listedArea: plan.total_area_m2, north: plan.north_deg >= 0 ? plan.north_deg % 360 : undefined };
  };

  // Chat flow: the user runs the extraction in their own Claude chat
  let chatImg: { dataUrl: string; w: number; h: number } | null = null;
  const startChat = async () => {
    const [w, h] = chatImageSize(cropped!.width, cropped!.height);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.imageSmoothingQuality = 'high';
    g.drawImage(await loadImage(cropped!.dataUrl), 0, 0, w, h);
    chatImg = { dataUrl: c.toDataURL('image/png'), w, h };
    ($('.chat-preview') as HTMLImageElement).src = chatImg.dataUrl;
    $('.chat-size').textContent = `${w} × ${h} px`;
    show('chat');
  };
  const chatPrompt = () => {
    const area = parseFloat(($('input[name=area]') as HTMLInputElement).value.replace(',', '.'));
    return buildChatPrompt(chatImg!.w, chatImg!.h, ($('input[name=hint]') as HTMLInputElement).value.trim() || undefined, area > 0 ? area : undefined);
  };
  $('.copy-prompt').onclick = async () => {
    try { await navigator.clipboard.writeText(chatPrompt()); toast('Prompt copied. Paste it into Claude.'); }
    catch { toast('Clipboard blocked by the browser. Use Download image and copy the prompt from the console.'); console.log(chatPrompt()); }
  };
  $('.copy-image').onclick = async () => {
    try {
      const blob = await (await fetch(chatImg!.dataUrl)).blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast('Image copied. Paste it into the same Claude message.');
    } catch { toast('This browser can’t copy images. Use Download image instead.'); }
  };
  $('.dl-image').onclick = () => {
    const a = document.createElement('a');
    a.href = chatImg!.dataUrl; a.download = `plan-${chatImg!.w}x${chatImg!.h}.png`; a.click();
  };
  $('.back-chat').onclick = () => show('setup');
  $('.build-chat').onclick = () => {
    const text = ($('.chat-reply') as HTMLTextAreaElement).value;
    try {
      const plan = parseChatPlan(text);
      const area = parseFloat(($('input[name=area]') as HTMLInputElement).value.replace(',', '.'));
      planToPending(plan, cropped!.width / chatImg!.w, area);
      showReview('Built from your Claude chat');
    } catch (e) { toast(e instanceof Error ? e.message : String(e), 6000); }
  };

  const runAi = async () => {
    const key = apikey.value.trim() || localStorage.getItem('fp.apiKey') || '';
    if (!key) { toast('Enter your Anthropic API key (or choose Auto-trace).'); $('.key-field').hidden = false; apikey.focus(); return; }
    localStorage.setItem('fp.apiKey', key);
    show('ai');
    const status = $('.ai-status');
    abort = new AbortController();
    const area = parseFloat(($('input[name=area]') as HTMLInputElement).value.replace(',', '.'));
    try {
      const res: ExtractResult = await extractPlan({
        apiKey: key, imageSrc: cropped!.dataUrl,
        hint: ($('input[name=hint]') as HTMLInputElement).value.trim() || undefined,
        knownArea: area > 0 ? area : undefined,
        model: localStorage.getItem('fp.model') || DEFAULT_MODEL,
        onStatus: (s) => (status.textContent = s), signal: abort.signal,
      });
      planToPending(res.plan, res.k, area);
      showReview(`Extracted with ${res.model}`);
    } catch (e) {
      if (abort?.signal.aborted) { show('setup'); return; }
      console.error(e);
      show('setup');
      toast(describeApiError(e), 6000);
    }
  };
  $('.cancel-ai').onclick = () => { abort?.abort(); show('setup'); };

  // ---------------------------------------------------------- Auto-trace
  const thr = $<HTMLInputElement>('input[name=threshold]');
  const minT = $<HTMLInputElement>('input[name=minT]');
  const updateOutputs = () => {
    (root.querySelector('output[name=thv]') as HTMLOutputElement).value = thr.value;
    (root.querySelector('output[name=mtv]') as HTMLOutputElement).value = minT.value === '0' ? 'auto' : minT.value;
  };
  let previewTimer = 0;
  const refreshMask = () => {
    updateOutputs();
    clearTimeout(previewTimer);
    previewTimer = window.setTimeout(async () => {
      if (!prepared) return;
      traceStage.overlay = await loadImage(maskPreview(prepared, { threshold: +thr.value, minThickness: +minT.value * (1 / prepared.k) }));
      traceStage.lines = [];
      traceStage.draw();
    }, 120);
  };
  thr.oninput = refreshMask; minT.oninput = refreshMask;
  const startTrace = async () => {
    show('trace');
    await traceStage.setImage(cropped!.dataUrl);
    prepared = await prepare(cropped!.dataUrl);
    textMasked = false;
    thr.value = String(prepared.otsu);
    traced = null;
    updateOutputs();
    detect();
    runOcr();
  };

  // Read room names, printed dimensions and ceiling height from the image (offline OCR)
  let ocrWords: OcrWord[] | null = null;
  let labels: LabelAnalysis | null = null;
  let ocrFor: string | null = null;
  let textMasked = false;
  const runOcr = async () => {
    const src = cropped!.dataUrl;
    if (ocrFor === src) { applyTextMask(); return; }
    ocrFor = src; ocrWords = null; labels = null;
    const st = $('.ocr-status');
    try {
      const words = await readPlanText(src, (m) => { if (ocrFor === src) st.textContent = m; });
      if (ocrFor !== src) return;
      ocrWords = words;
      applyTextMask();
    } catch (e) {
      console.error(e);
      if (ocrFor === src) st.textContent = 'Could not read the labels. Set the scale and name rooms by hand.';
    }
  };
  // Printed room names and dimensions, kept out of fixture detection
  const labelBoxes = () => {
    const words = (ocrWords ?? []).filter((w) => w.conf >= 50
      && (/^\d{1,2}[,.]\d{1,2}\s*m?$|^\d{3}$/i.test(w.text.trim()) || /^\p{L}{3,}\.?$/u.test(w.text.trim())));
    // letter-sized boxes only: a misread scrap can span half a room
    const hs = words.map((w) => Math.min(w.x1 - w.x0, w.y1 - w.y0)).sort((a, b) => a - b);
    const med = hs[hs.length >> 1] ?? 0;
    return words.filter((w) => Math.min(w.x1 - w.x0, w.y1 - w.y0) <= med * 1.8);
  };
  // Trace again with the lettering blanked out, so bold labels don't become walls.
  const applyTextMask = () => {
    if (!ocrWords) return;
    const boxes = maskableWords(ocrWords);
    if (prepared && boxes.length && !textMasked) {
      textMasked = true;
      prepared = maskText(prepared, boxes, +thr.value);
      detect();
    } else updateLabels();
  };
  const updateLabels = () => {
    if (!ocrWords || !traced) return;
    labels = analyzeLabels(ocrWords, traced.walls);
    const parts = [];
    parts.push(labels.rooms.length ? `Rooms read: ${labels.rooms.map((r) => esc(r.name)).join(', ')}` : 'No room names found');
    if (labels.ceiling) parts.push(`ceiling height ${labels.ceiling.toFixed(2)} m`);
    $('.ocr-status').innerHTML = parts.join(' · ');
    // No printed dimensions to go by: estimate from the doors (interior door openings are about
    // 80–90 cm on Danish plans), so the model comes out at about the right size
    let fromDoors = false;
    if (!labels.mpp) {
      const doors = traced.openings.filter((o) => o.kind === 'door').map((o) => o.width).sort((a, b) => a - b);
      if (doors.length >= 2) { labels.mpp = 0.85 / doors[doors.length >> 1]; fromDoors = true; }
    }
    const auto = $('.scale-auto');
    auto.hidden = !labels.mpp;
    if (labels.mpp) {
      $('.scale-auto-name').textContent = fromDoors ? 'Estimated from door widths' : 'From printed dimensions';
      $('.scale-auto-info').textContent = fromDoors ? '(check one length with "Measure")' : `(${labels.dimsUsed} of ${labels.dimsFound} dimensions agree)`;
      const r = root.querySelector('input[name=scaleMode][value=auto]') as HTMLInputElement;
      if (!r.dataset.touched) { r.checked = true; r.dispatchEvent(new Event('change')); }
    }
  };
  const detect = () => {
    if (!prepared) return;
    traced = trace(prepared, { threshold: +thr.value, minThickness: +minT.value * (1 / prepared.k) });
    traceStage.overlay = null;
    traceStage.lines = traced.walls.map((w) => ({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, color: 'rgba(47,111,237,0.75)', width: w.t }));
    for (const o of traced.openings) {
      const w = traced.walls[o.wall];
      const horiz = w.y1 === w.y2;
      traceStage.lines.push({
        x1: horiz ? o.x - o.width / 2 : o.x, y1: horiz ? o.y : o.y - o.width / 2,
        x2: horiz ? o.x + o.width / 2 : o.x, y2: horiz ? o.y : o.y + o.width / 2,
        color: o.kind === 'window' ? '#18a0c8' : o.kind === 'door' ? '#e08a1e' : '#999', width: w.t * 1.3,
      });
    }
    traceStage.draw();
    updateLabels();
    $('.trace-stats').innerHTML = `${traced.walls.length} wall segments · ${traced.openings.filter((o) => o.kind === 'window').length} windows · ${traced.openings.filter((o) => o.kind === 'door').length} doors<br><span class="legend"><i style="background:#2f6fed"></i>wall <i style="background:#18a0c8"></i>window <i style="background:#e08a1e"></i>door</span>`;
  };
  $('.detect').onclick = detect;
  const scaleMode = () => (root.querySelector('input[name=scaleMode]:checked') as HTMLInputElement).value;
  root.querySelectorAll('input[name=scaleMode]').forEach((r) => r.addEventListener('change', (e) => {
    if (e.isTrusted) (root.querySelector('input[name=scaleMode][value=auto]') as HTMLInputElement).dataset.touched = '1';
    const m = scaleMode();
    $('.scale-area').hidden = m !== 'area';
    $('.scale-points').hidden = m !== 'points';
    traceStage.mode = m === 'points' ? 'points' : 'none';
    traceStage.points = [];
    traceStage.draw();
  }));
  $('.back2').onclick = () => show('setup');
  $('.create').onclick = () => {
    if (!traced || !traced.walls.length) { toast('No walls detected yet – press "Detect walls" or adjust the threshold.'); return; }
    let mpp = 0;
    if (scaleMode() === 'auto' && labels?.mpp) {
      mpp = labels.mpp;
    } else if (scaleMode() === 'area') {
      const a = parseFloat(($('input[name=scaleArea]') as HTMLInputElement).value.replace(',', '.'));
      if (!(a > 0)) { toast('Enter the floor area in m² (printed in the brochure, e.g. "Boligareal 96 m²").'); return; }
      const guess = 0.01;
      const geo = geometryFromTrace(traced, guess);
      const fp = footprintPolygon({ ...emptyFloor('tmp'), walls: geo.walls });
      if (!fp) { toast('Could not find the building outline – try measuring a known length instead.'); return; }
      mpp = guess * Math.sqrt(a / polyArea(fp));
    } else {
      const pts = traceStage.points;
      const len = parseFloat(($('input[name=scaleLen]') as HTMLInputElement).value.replace(',', '.'));
      if (pts.length !== 2 || !(len > 0)) { toast('Click two points on the plan and enter their real distance.'); return; }
      mpp = len / Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
    const geo = geometryFromTrace(traced, mpp);
    const tmp: Floor = { ...emptyFloor('tmp'), walls: geo.walls, openings: geo.openings };
    const polys = detectRooms(tmp, 0.8).sort((a, b) => polyArea(b) - polyArea(a));
    // Name rooms from the labels printed inside them
    const PRIORITY = ['living', 'kitchen', 'bedroom', 'bath', 'toilet', 'office', 'dining', 'entry', 'hall', 'utility', 'storage', 'deck', 'garage', 'stairs'];
    let unnamed = 0;
    geo.rooms = polys.map((poly) => {
      const inside = (labels?.rooms ?? []).filter((l) => pointInPoly({ x: l.x * mpp, y: l.y * mpp }, poly));
      if (!inside.length) return { id: uid('r'), name: `Room ${++unnamed}`, type: 'other' as const, poly };
      const typed = inside.map((l) => ({ l, t: roomTypeFromName(l.name) })).sort((a, b) => PRIORITY.indexOf(a.t) - PRIORITY.indexOf(b.t));
      const at = inside.map((l) => ({ name: l.name, x: +(l.x * mpp).toFixed(2), y: +(l.y * mpp).toFixed(2) }));
      return { id: uid('r'), name: inside.map((l) => l.name).join(' / '), type: typed[0].t, poly, labels: at };
    });
    // balconies drawn only with thin lines: from their label and printed size
    geo.rooms.push(...balconiesFromLabels(geo.walls, geo.rooms,
      (labels?.rooms ?? []).map((l) => ({ name: l.name, x: l.x * mpp, y: l.y * mpp })),
      (labels?.dims ?? []).map((d) => ({ v: d.v, x: d.x * mpp, y: d.y * mpp }))));
    // Kitchen units, sanitary ware and built-in wardrobes drawn on the plan. A small room whose
    // name wasn't read is tried as a bathroom: a toilet, shower or tub drawn in it settles it.
    const guess = geo.rooms.filter((r) => r.type === 'other' && polyArea(r.poly) < 7);
    for (const r of guess) r.type = 'bath';
    try { geo.furniture.push(...detectFixtures(prepared!, traced, geo.rooms, mpp, +thr.value, labelBoxes())); } catch (e) { console.error(e); }
    for (const r of guess) {
      const mine = geo.furniture.filter((f) => f.fixed && pointInPoly({ x: f.x, y: f.y }, r.poly));
      if (mine.some((f) => f.kind === 'toilet' || f.kind === 'shower' || f.kind === 'bathtub')) {
        r.name = ROOM_TYPE_LABEL.bath.da; unnamed--;
      } else {
        r.type = 'other';
        geo.furniture = geo.furniture.filter((f) => !mine.includes(f));
      }
    }
    const named = geo.rooms.length - unnamed;
    pending = {
      geo, mpp, height: labels?.ceiling,
      note: unnamed
        ? `${named ? `${named} rooms were named from the plan. ` : ''}Name the remaining rooms (Stue, Køkken, Værelse, Bad…) in the side panel and press "Furnish" to add furniture.`
        : 'All rooms were named from the labels on the plan.',
    };
    showReview('Auto-traced');
  };

  // ---------------------------------------------------------- underlay only
  const startUnderlayOnly = () => {
    pending = { geo: { walls: [], openings: [], rooms: [], furniture: [] }, mpp: 0.01, note: 'Use the Calibrate tool (ruler icon) to set the scale: click both ends of a printed dimension and type its length. Then draw walls with the Wall tool.' };
    applyPending();
  };

  // ---------------------------------------------------------- review & apply
  const FIXTURE_NAMES: Record<string, string> = { 'kitchen-run': 'kitchen units', island: 'island', toilet: 'toilet', shower: 'shower', bathtub: 'bathtub', vanity: 'basin', wardrobe: 'built-in wardrobe' };
  const fixturesLine = (fs: Furniture[]) => {
    const n = new Map<string, number>();
    for (const fu of fs) if (fu.fixed) n.set(fu.kind, (n.get(fu.kind) ?? 0) + 1);
    if (!n.size) return '';
    const list = [...n].map(([k, c]) => `${c > 1 ? `${c} × ` : ''}${FIXTURE_NAMES[k] ?? k}`).join(', ');
    return `<p>Drawn on the plan and kept as fixed: <b>${esc(list)}</b>. The designer furnishes around them.</p>`;
  };
  const showReview = (title: string) => {
    if (!pending) return;
    const { geo } = pending;
    const area = geo.rooms.reduce((s, r) => s + polyArea(r.poly), 0);
    $('.review').innerHTML = `<h3>${esc(title)}</h3>
      <div class="stat-row"><div><b>${geo.walls.length}</b><span>walls</span></div><div><b>${geo.openings.filter((o) => o.kind === 'window').length}</b><span>windows</span></div>
      <div><b>${geo.openings.filter((o) => o.kind !== 'window').length}</b><span>doors & openings</span></div><div><b>${geo.rooms.length}</b><span>rooms</span></div>
      <div><b>${area.toFixed(0)} m²</b><span>net room area</span></div></div>
      ${pending.label ? `<p>Floor: <b>${esc(pending.label)}</b>${pending.listedArea ? ` · printed area ${pending.listedArea} m²` : ''}</p>` : ''}
      ${fixturesLine(geo.furniture)}
      <ul class="room-preview">${geo.rooms.map((r) => `<li><span>${esc(r.name)}</span><span class="muted">${polyArea(r.poly).toFixed(1)} m²${r.listedArea ? ` (plan: ${r.listedArea} m²)` : ''}</span></li>`).join('')}</ul>
      ${pending.note ? `<p class="muted small">${esc(pending.note)}</p>` : ''}
      <p class="muted small">Tip: the original plan stays visible under the model so you can correct anything. If the size is off, use the Calibrate tool.</p>`;
    show('review');
  };
  $('.back3').onclick = () => show(method() === 'trace' ? 'trace' : method() === 'chat' ? 'chat' : 'setup');
  $('.apply').onclick = () => applyPending();

  const applyPending = async () => {
    if (!pending || !cropped) return;
    const { geo, mpp } = pending;
    // Store a lighter copy of the image as the underlay
    const small = await cropImage(cropped.dataUrl, null, 1800);
    const underlay: Underlay = {
      src: small.dataUrl, pw: small.width, ph: small.height, x: 0, y: 0,
      mpp: mpp * (cropped.width / small.width), opacity: 0.45, visible: true,
    };
    const replace = ($('input[name=replace]') as HTMLInputElement).checked;
    const furnish = ($('input[name=furnish]') as HTMLInputElement).checked && method() !== 'underlay';
    if (!($('input[name=fixtures]') as HTMLInputElement).checked) geo.furniture = geo.furniture.filter((fu) => !fu.fixed);
    const toVariant = targetSel.value === 'variant';
    const toProject = targetSel.value === 'project' || toVariant;
    // the address is usually read by now; give it a moment if not
    if (!address && addressJob) await Promise.race([addressJob, new Promise((r) => setTimeout(r, 8000))]);
    if (toVariant) {
      const c = caseOf(store.project, store.listProjects());
      if (!store.open({ ...emptyProject(c.name), caseId: c.id, variant: nextLabel(c) })) return;
    } else if (toProject) {
      const name = ($('input[name=projName]') as HTMLInputElement).value.trim() || address || `Imported plan ${new Date().toLocaleDateString()}`;
      if (!store.open(emptyProject(name))) return;
    }
    // a case still without a name takes the listing's address
    if (!toProject && address && /^(untitled house|imported plan)/i.test(store.project.name)) {
      const name = address;
      store.refile(caseOf(store.project, store.listProjects()).variants.map((v) => v.id), (p) => { p.name = name; });
    }
    store.mutate((p) => {
      let idx = toProject ? 0 : targetSel.value === 'new' ? -1 : +targetSel.value;
      if (idx < 0) {
        const name = ($('input[name=newName]') as HTMLInputElement).value.trim() || (pending!.label ? floorNameFromLabel(pending!.label) : `Floor ${p.floors.length + 1}`);
        p.floors.push(emptyFloor(name));
        idx = p.floors.length - 1;
      }
      const f = p.floors[idx];
      if (replace) { f.walls = []; f.openings = []; f.rooms = []; f.furniture = []; }
      f.walls.push(...geo.walls);
      f.openings.push(...geo.openings);
      f.rooms.push(...geo.rooms);
      f.furniture.push(...geo.furniture);
      if (furnish) f.furniture.push(...furnishFloor(f, geo.rooms));
      f.underlay = underlay;
      if (pending!.height) f.height = pending!.height;
      if (pending!.north != null && p.north == null) p.north = Math.round(pending!.north);
      if (p.floors.length === 1 && pending!.label && /^(floor|ground)/i.test(f.name)) f.name = floorNameFromLabel(pending!.label);
      store.ui.floorIndex = idx;
      store.ui.view = 'plan';
      store.ui.selection = null;
      store.ui.tool = geo.walls.length ? 'select' : 'calibrate';
    }, 'import');
    close();
    onDone();
    if (pending.note && !geo.walls.length) toast(pending.note, 8000);
  };
}
