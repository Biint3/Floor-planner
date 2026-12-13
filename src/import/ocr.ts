// Offline OCR of plan labels (room names, printed dimensions, ceiling height) with tesseract.js.
// The engine and the Danish model are self-hosted under ./ocr/ (copied by scripts/copy-ocr.mjs),
// so nothing is sent anywhere and no API key or network is needed.
import type { Worker } from 'tesseract.js';
import { flattenFills } from './fills';
import { roomTypeFromName } from '../danish';
import type { PxWall } from './trace';

export interface OcrWord {
  text: string;
  conf: number;
  /** Box in source-image pixels. */
  x0: number; y0: number; x1: number; y1: number;
  /** Text ran along the image's vertical axis. */
  vertical: boolean;
}

let workerP: Promise<Worker> | null = null;
function getWorker(): Promise<Worker> {
  if (!workerP) {
    workerP = (async () => {
      const { createWorker, PSM } = await import('tesseract.js');
      const base = new URL('ocr/', document.baseURI).href;
      const w = await createWorker('dan', 1, {
        workerPath: base + 'worker.min.js',
        corePath: base,
        langPath: base.replace(/\/$/, ''),
      });
      // Plans are scattered labels, not paragraphs
      await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
      return w;
    })();
    workerP.catch(() => { workerP = null; });
  }
  return workerP;
}

// One job on the shared engine at a time (page reading switches its layout mode)
let busy: Promise<unknown> = Promise.resolve();
function exclusive<T>(job: () => Promise<T>): Promise<T> {
  const run = busy.then(job, job);
  busy = run.catch(() => undefined);
  return run;
}

/** Text lines of a whole brochure page (to find the listing's address). */
export function readPageLines(src: string): Promise<string[]> {
  return exclusive(async () => {
    const worker = await getWorker();
    const { PSM } = await import('tesseract.js');
    const img = await loadImg(src);
    const W = img.naturalWidth, H = img.naturalHeight;
    // small print: about 2400 px across
    const s = Math.max(1, Math.min(3, 2400 / W, 9000 / H));
    const c = document.createElement('canvas');
    c.width = Math.round(W * s); c.height = Math.round(H * s);
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
    try {
      const { data } = await worker.recognize(c, {}, { blocks: true });
      const out: string[] = [];
      for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) out.push(l.text.trim());
      return out;
    } finally {
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    }
  });
}

function loadImg(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

/** Read all words in the image, in three orientations (labels along vertical walls are rotated). */
export function readPlanText(src: string, onStatus?: (s: string) => void): Promise<OcrWord[]> {
  return exclusive(() => readPlanText0(src, onStatus));
}
async function readPlanText0(src: string, onStatus?: (s: string) => void): Promise<OcrWord[]> {
  onStatus?.('Loading text recognition…');
  const worker = await getWorker();
  const img0 = await loadImg(src);
  const W = img0.naturalWidth, H = img0.naturalHeight;
  // Coloured room fills confuse binarisation: they become paper, and white labels on them ink.
  // Done at the source size, before scaling softens the letters.
  const img = document.createElement('canvas');
  img.width = W; img.height = H;
  let filled = false;
  {
    const g0 = img.getContext('2d', { willReadFrequently: true })!;
    g0.fillStyle = '#fff'; g0.fillRect(0, 0, W, H);
    g0.drawImage(img0, 0, 0);
    const id = g0.getImageData(0, 0, W, H);
    filled = flattenFills(id.data, W, H, true);
    g0.putImageData(id, 0, 0);
  }
  // Tesseract wants text ~25–40 px tall; brochure screenshots are often much smaller
  const s = Math.max(1, Math.min(3, 2400 / Math.max(W, H)));
  const words: OcrWord[] = [];
  const passes: { rot: 0 | 90 | -90; label: string; raw?: boolean }[] = [
    { rot: 0, label: 'horizontal' }, { rot: 90, label: 'vertical (bottom to top)' }, { rot: -90, label: 'vertical (top to bottom)' },
  ];
  // With coloured fills, also read the plan as it is: each version catches labels the other misses
  if (filled) passes.splice(1, 0, { rot: 0, label: 'coloured', raw: true });
  for (const { rot, label, raw } of passes) {
    onStatus?.(`Reading ${label} labels…`);
    const c = document.createElement('canvas');
    const sw = Math.round(W * s), sh = Math.round(H * s);
    c.width = rot ? sh : sw; c.height = rot ? sw : sh;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high';
    if (rot === 90) { g.translate(sh, 0); g.rotate(Math.PI / 2); }      // clockwise: text written bottom-to-top becomes upright
    if (rot === -90) { g.translate(0, sw); g.rotate(-Math.PI / 2); }
    g.drawImage(raw ? img0 : img, 0, 0, sw, sh);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const { data } = await worker.recognize(c, {}, { blocks: true });
    for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const wd of l.words) {
      const t = wd.text.trim();
      if (!t || wd.confidence < 55) continue;
      let { x0, y0, x1, y1 } = wd.bbox;
      // Back from the rotated canvas to source pixels
      if (rot === 90) [x0, y0, x1, y1] = [y0, sh - x1, y1, sh - x0];
      if (rot === -90) [x0, y0, x1, y1] = [sw - y1, x0, sw - y0, x1];
      words.push({ text: t, conf: wd.confidence, x0: x0 / s, y0: y0 / s, x1: x1 / s, y1: y1 / s, vertical: rot !== 0 });
    }
  }
  return words;
}

export interface LabelAnalysis {
  /** Metres per source pixel from printed dimensions, if enough of them agree. */
  mpp?: number;
  /** Printed dimensions that agree with the chosen scale. */
  dimsUsed: number;
  dimsFound: number;
  /** Room names with their position in source pixels. */
  rooms: { name: string; x: number; y: number }[];
  /** Ceiling height printed as e.g. "H:2,59m" or "Loftshøjde 2,50 m". */
  ceiling?: number;
  /** Every printed dimension (metres) with its centre in source pixels. */
  dims: { v: number; x: number; y: number }[];
}

const DIM = /^(\d{1,2})[,.](\d{1,2})\s*m?$/i;
/** Centimetres, as DE salgsopstillinger print them ("469", "360 cm"). */
const DIM_CM = /^(\d{3})(cm)?$/i;
/** A printed dimension in metres, or null. */
const dimOf = (text: string): number | null => {
  const t = text.replace(/\s/g, '');
  const m = t.match(DIM);
  if (m) return parseFloat(`${m[1]}.${m[2]}`);
  const c = t.match(DIM_CM);
  if (c) { const v = +c[1] / 100; return v >= 1 && v <= 9.99 ? v : null; }
  return null;
};

/**
 * Turn OCR words into scale, room names and ceiling height.
 * Scale: each printed dimension ("3,45m") is matched with the free span between walls through
 * its label, along the label's direction (Danish plans give inner room dimensions). Candidates
 * that agree with each other win; the rest (overall lengths, heights) are ignored.
 */
export function analyzeLabels(words: OcrWord[], walls: PxWall[]): LabelAnalysis {
  const res: LabelAnalysis = { dimsUsed: 0, dimsFound: 0, rooms: [], dims: [] };
  // Merge duplicates from different passes: keep the most confident word per spot
  const uniq: OcrWord[] = [];
  for (const w of [...words].sort((a, b) => b.conf - a.conf)) {
    const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2;
    if (uniq.some((u) => cx > u.x0 && cx < u.x1 && cy > u.y0 && cy < u.y1)) continue;
    uniq.push(w);
  }

  // Ceiling height
  for (let i = 0; i < uniq.length; i++) {
    const t = uniq[i].text.replace(/\s/g, '');
    const m = t.match(/^H[:.]?(\d)[,.](\d{1,2})m?$/i) || (/^(loftshøjde|lofth)/i.test(t) ? (uniq[i + 1]?.text.match(/^(\d)[,.](\d{1,2})/) ?? null) : null);
    if (m) { const v = parseFloat(`${m[1]}.${m[2]}`); if (v > 1.9 && v < 4.5) res.ceiling = v; }
    // "H:258" in centimetres
    const cm = t.match(/^H[:.]?(\d{3})(cm)?$/i);
    if (cm) { const v = +cm[1] / 100; if (v > 1.9 && v < 4.5) res.ceiling = v; }
  }

  // Printed dimensions → scale candidates
  const isH = (w: PxWall) => Math.abs(w.y1 - w.y2) < Math.abs(w.x1 - w.x2);
  const span = (x: number, y: number, horizontal: boolean): number | null => {
    let lo = -Infinity, hi = Infinity;
    for (const w of walls) {
      if (isH(w) === horizontal) continue; // need walls across the ray
      if (horizontal) {
        const y0 = Math.min(w.y1, w.y2) - w.t / 2, y1 = Math.max(w.y1, w.y2) + w.t / 2;
        if (y < y0 || y > y1) continue;
        const wx = (w.x1 + w.x2) / 2;
        if (wx < x) lo = Math.max(lo, wx + w.t / 2); else hi = Math.min(hi, wx - w.t / 2);
      } else {
        const x0 = Math.min(w.x1, w.x2) - w.t / 2, x1 = Math.max(w.x1, w.x2) + w.t / 2;
        if (x < x0 || x > x1) continue;
        const wy = (w.y1 + w.y2) / 2;
        if (wy < y) lo = Math.max(lo, wy + w.t / 2); else hi = Math.min(hi, wy - w.t / 2);
      }
    }
    return isFinite(lo) && isFinite(hi) && hi > lo ? hi - lo : null;
  };
  // Each printed dimension is tried along its text direction and across it: some plans print
  // side dimensions horizontally. A dimension counts once in the agreement; ties go to the
  // reading that uses more dimensions along their own direction.
  const cands: { v: number; id: number; own: boolean }[] = [];
  for (const w of uniq) {
    const v = dimOf(w.text);
    if (v === null || !(v >= 0.5 && v <= 30)) continue;
    const id = res.dimsFound++;
    res.dims.push({ v, x: (w.x0 + w.x1) / 2, y: (w.y0 + w.y1) / 2 });
    for (const own of [true, false]) {
      const sp = span((w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2, own ? !w.vertical : w.vertical);
      if (sp && sp > 10) cands.push({ v: v / sp, id, own });
    }
  }
  let best: typeof cands = [], bestN = 0, bestOwn = 0;
  for (const c of cands) {
    const near = cands.filter((o) => Math.abs(o.v / c.v - 1) < 0.07);
    const ids = new Map<number, (typeof cands)[number]>();
    for (const o of near) { const p = ids.get(o.id); if (!p || (o.own && !p.own)) ids.set(o.id, o); }
    const pick = [...ids.values()], own = pick.filter((o) => o.own).length;
    // readings across the text direction only count with more support (chance agreement)
    if (own < pick.length && (pick.length < 3 || own < 1)) continue;
    if (!c.own && own === pick.length) continue; // centre the plain case on a real reading
    if (pick.length > bestN || (pick.length === bestN && own > bestOwn)) { best = pick; bestN = pick.length; bestOwn = own; }
  }
  if (bestN >= 2) {
    const vs = best.map((o) => o.v).sort((a, b) => a - b);
    res.mpp = vs[Math.floor(vs.length / 2)];
    res.dimsUsed = bestN;
  }

  // Room names: words (or adjacent words on one line) that name a room type
  const textWords = uniq.filter((w) => /[a-zæøå]{2,}/i.test(w.text) && dimOf(w.text) === null);
  const used = new Set<OcrWord>();
  for (const w of textWords) {
    if (used.has(w)) continue;
    // Join with the next word on the same line ("Køkken/alrum", "Bad og toilet")
    let name = w.text, box = { ...w };
    const h = w.vertical ? w.x1 - w.x0 : w.y1 - w.y0;
    for (const o of textWords) {
      if (o === w || used.has(o) || o.vertical !== w.vertical) continue;
      const sameLine = w.vertical ? Math.abs((o.x0 + o.x1) / 2 - (box.x0 + box.x1) / 2) < h * 0.6 : Math.abs((o.y0 + o.y1) / 2 - (box.y0 + box.y1) / 2) < h * 0.6;
      const gapAlong = w.vertical ? Math.min(Math.abs(o.y1 - box.y0), Math.abs(o.y0 - box.y1)) : Math.abs(o.x0 - box.x1);
      // an all-caps scrap next to a lowercase label is noise, not part of the name
      const caps = (t: string) => /\p{L}{2,}/u.test(t) && t === t.toUpperCase();
      const lower = (t: string) => /\p{L}{2,}/u.test(t) && t === t.toLowerCase();
      if ((caps(o.text) && lower(w.text)) || (lower(o.text) && caps(w.text))) continue;
      if (sameLine && gapAlong < h * 1.2) {
        // pieces of one word split by the reader ("køk" + "ken") join without a space
        name += (gapAlong < h * 0.3 && /^\p{Ll}/u.test(o.text) ? '' : ' ') + o.text; used.add(o);
        box = { ...box, x0: Math.min(box.x0, o.x0), y0: Math.min(box.y0, o.y0), x1: Math.max(box.x1, o.x1), y1: Math.max(box.y1, o.y1) };
      }
    }
    name = name.replace(/[^\p{L}\d/ .\-]/gu, '').replace(/[ .\-/]+$/, '').trim();
    // "Fransk altan" is a French balcony door, not a room
    if (roomTypeFromName(name) === 'other' || /fransk/i.test(name)) continue;
    used.add(w);
    res.rooms.push({ name: name.charAt(0).toUpperCase() + name.slice(1), x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 });
  }
  return res;
}
