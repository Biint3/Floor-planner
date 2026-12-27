// "My items": furniture the user adds from a shop page (IKEA, JYSK, Bolia…), a 3D file or a photo.
// Items are kept in this browser (localStorage) and registered in the catalogue as kind `c-<id>`;
// a 3D model, when there is one, lives in the IndexedDB model store under the same kind.

import * as THREE from 'three';
import type { Offers } from './shops';
import { CATALOG, DEF, type FurnitureCat, type FurnitureDef } from './furniture';

export interface MyItem {
  kind: string;
  label: string;
  /** Shop / source name, shown under the label. */
  source: string;
  url?: string;
  /** The price on its page when it was read, in the country of that page. */
  buy?: Offers;
  w: number;
  d: number;
  h: number;
  cat: FurnitureCat;
  color: string;
  /** Small product photo as a data URL. */
  image?: string;
  wall?: boolean;
  z?: number;
  /** Built-in piece it is drawn as (plan symbol and 3D), in its own size and colour, when there is no 3D model. */
  like?: string;
}

const KEY = 'fp.myItems';
let items: MyItem[] = [];

export const myItems = () => items;
/** Other people's items in the plans of a shared case: drawn, but not in the catalogue. */
let foreign: MyItem[] = [];
export const myItem = (kind: string) => items.find((i) => i.kind === kind) ?? foreign.find((i) => i.kind === kind);
export const isMyItem = (kind: string) => kind.startsWith('c-');

function toDef(i: MyItem): FurnitureDef {
  return { kind: i.kind, label: i.label, da: i.source, w: i.w, d: i.d, h: i.h, cat: 'My items', wall: i.wall, z: i.z };
}

function register() {
  for (let k = CATALOG.length - 1; k >= 0; k--) if (isMyItem(CATALOG[k].kind)) CATALOG.splice(k, 1);
  for (const k of Object.keys(DEF)) if (isMyItem(k)) delete DEF[k];
  for (const i of foreign) DEF[i.kind] = toDef(i);
  for (const i of items) { const d = toDef(i); CATALOG.push(d); DEF[i.kind] = d; }
}
/** True when that changed something. */
export function showForeignItems(list: MyItem[]): boolean {
  if (JSON.stringify(list) === JSON.stringify(foreign)) return false;
  foreign = list;
  register();
  return true;
}

/** Show these items without storing them (a shared list, embed.ts). */
export function showMyItems(list: MyItem[]) { items = list; register(); }

export function loadMyItems() {
  try { items = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { items = []; }
  register();
  // items saved before "Shown as" existed: guess the piece, and fix sizes read from the packaging
  let fixed = false;
  for (const i of items) {
    if (i.like !== undefined) continue;
    i.like = guessLike(i.label) ?? '';
    const def = i.like ? DEF[i.like] : undefined;
    if (def && i.h < def.h * 0.4) i.h = def.h;
    fixed = true;
  }
  if (fixed) persist();
}
export function saveMyItem(i: MyItem) {
  const at = items.findIndex((x) => x.kind === i.kind);
  if (at >= 0) items[at] = i; else items.push(i);
  persist();
}
export function deleteMyItem(kind: string) {
  items = items.filter((i) => i.kind !== kind);
  persist();
}
function persist() {
  localStorage.setItem(KEY, JSON.stringify(items));
  register();
  dispatchEvent(new Event('fp:saved'));
}

// ---------- reading a product page ----------

export interface ProductInfo {
  name?: string;
  source?: string;
  image?: string;
  model?: string;
  w?: number;
  d?: number;
  h?: number;
  images?: string[];
  buy?: Offers;
}

const decode = (s: string) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/&oslash;/g, 'ø').replace(/&aelig;/g, 'æ').replace(/&aring;/g, 'å').replace(/&Oslash;/g, 'Ø')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function meta(html: string, prop: string): string | undefined {
  const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']+)`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${prop}["']`, 'i');
  const m = html.match(re1) ?? html.match(re2);
  return m ? decode(m[1]).trim() : undefined;
}

const toM = (v: string, unit = 'cm') => {
  const n = parseFloat(v.replace(',', '.'));
  if (!isFinite(n) || n <= 0) return undefined;
  const u = unit.toLowerCase();
  return u === 'mm' || u === 'mmt' ? n / 1000 : u === 'm' || u === 'mtr' ? n : n / 100;
};

/** Width / depth / height (metres) from free text such as a product page or a pasted size table. */
export function parseDimensions(text: string): Pick<ProductInfo, 'w' | 'd' | 'h'> {
  const t = decode(text).replace(/\s+/g, ' ');
  // packaging sizes ("Pakke 1 af 2", "Emballage", "Package") are not the product's
  const packing = /(?:pakke|pakning|emballage|kolli|packag|verpackung|colis|forsendelse|vægt|weight)/gi;
  const product = /(?:mål|produktmål|dimensions?|measurements?|størrelse|product size|abmessungen)/gi;
  const lastAt = (re: RegExp, upto: number) => { let i = -1; for (const m of t.slice(0, upto).matchAll(re)) i = m.index!; return i; };
  /** Whether the text just before a position is about the shipping package rather than the product. */
  const inPacking = (at: number) => lastAt(packing, at) > lastAt(product, at);
  const out: Pick<ProductInfo, 'w' | 'd' | 'h'> = {};
  const num = '(\\d+(?:[.,]\\d+)?)\\s*(mm|cm|m)\\b';
  const field = (names: string[]) => {
    const all = [...t.matchAll(new RegExp(`(?<![\\p{L}-])(?:${names.join('|')})(?![\\p{L}])\\s*(?:\\([^)]*\\))?\\s*[:=]?\\s*${num}`, 'giu'))];
    const m = all.find((x) => !inPacking(x.index!)) ?? all[0];
    return m ? toM(m[1], m[2]) : undefined;
  };
  out.w = field(['width', 'bredde', 'breite', 'largeur', 'ancho']);
  out.d = field(['depth', 'dybde', 'tiefe', 'profondeur', 'fondo']);
  out.h = field(['height', 'højde', 'hojde', 'höhe', 'hauteur', 'alto']);
  const len = field(['length', 'længde', 'laengde', 'länge', 'longueur', 'largo']);
  const dm = t.match(new RegExp(`(?:diameter|durchmesser|Ø)\\s*[:=]?\\s*${num}`, 'i'));
  const dia = dm ? toM(dm[1], dm[2]) : undefined;
  if (!out.w && len) out.w = len;
  else if (out.w && len && !out.d) out.d = Math.min(out.w, len), out.w = Math.max(out.w, len);
  if (dia) { out.w ??= dia; out.d ??= dia; }
  // "200x90x75 cm", "B 200 x D 90 x H 75 cm"
  if (!out.w || !out.d) {
    const m = t.match(/(?:[BWL]\s*)?(\d+(?:[.,]\d+)?)\s*[x×*]\s*(?:[DT]\s*)?(\d+(?:[.,]\d+)?)(?:\s*[x×*]\s*(?:H\s*)?(\d+(?:[.,]\d+)?))?\s*(mm|cm|m)\b/i);
    if (m) {
      out.w ??= toM(m[1], m[4]);
      out.d ??= toM(m[2], m[4]);
      if (m[3]) out.h ??= toM(m[3], m[4]);
    }
  }
  // sanity: furniture between 5 cm and 6 m
  for (const k of ['w', 'd', 'h'] as const) if (out[k] !== undefined && (out[k]! < 0.05 || out[k]! > 6)) delete out[k];
  return out;
}

/** The price a page gives to search engines, when it is a shop in one of the countries we keep prices for. */
function pagePrice(html: string, pageUrl: string): Offers | undefined {
  const country = pageUrl.match(/^https?:\/\/[^/]*\.(dk|es|ee)(?=[/:?#]|$)/i)?.[1] ?? pageUrl.match(/^https?:\/\/[^/]+\/(?:[a-z]{2}-)?(dk|es|ee)(?=[/?#]|$)/i)?.[1];
  const c = country?.toLowerCase() as 'dk' | 'es' | 'ee' | undefined;
  const money = html.match(/"priceCurrency"\s*:\s*"(\w+)"/)?.[1] ?? meta(html, 'product:price:currency') ?? meta(html, 'og:price:currency');
  const price = parseFloat(html.match(/"price"\s*:\s*"?(\d+(?:\.\d+)?)"?\s*[,}]/)?.[1] ?? meta(html, 'product:price:amount') ?? meta(html, 'og:price:amount') ?? '');
  if (!c || !(price > 0) || money !== (c === 'dk' ? 'DKK' : 'EUR')) return undefined;
  return { [c]: { price, read: new Date().toISOString().slice(0, 10), url: pageUrl } };
}

/** Name, photo, size and 3D model link from a product page's HTML. */
export function parseProductPage(html: string, pageUrl: string): ProductInfo {
  const abs = (u?: string) => { if (!u) return undefined; try { return new URL(u, pageUrl).href; } catch { return undefined; } };
  const host = (() => { try { return new URL(pageUrl).hostname.replace(/^www\./, ''); } catch { return ''; } })();
  const info: ProductInfo = { source: meta(html, 'og:site_name') ?? host.split('.').slice(-2, -1)[0]?.replace(/^\w/, (c) => c.toUpperCase()) };
  let name = meta(html, 'og:title') ?? html.match(/<title[^>]*>([^<]+)/i)?.[1];
  if (name) name = decode(name).replace(/\s*[-|–]\s*(IKEA|JYSK|ILVA|Bolia|BoConcept|HAY|Muuto|Søstrene Grene|Normann Copenhagen|&Tradition|Sinnerup|Idemøbler|[A-Z][\w& ]{1,20})\s*$/i, '').trim();
  info.name = name;
  // photos: the share image first, then the page's product images (a plain shot on white is picked later)
  const imgs: string[] = [];
  const push = (u?: string) => { const x = abs(u && decode(u)); if (x && !imgs.includes(x) && !/\.(svg|gif)(\?|$)/i.test(x) && !/logo|icon|sprite|badge|flag/i.test(x)) imgs.push(x); };
  push(meta(html, 'og:image')); push(meta(html, 'twitter:image'));
  for (const m of html.matchAll(/"image"\s*:\s*(\[[^\]]*\]|"[^"]+")/gi)) for (const u of m[1].matchAll(/"(https?:[^"]+)"/g)) push(u[1]);
  for (const m of html.matchAll(/<img[^>]+(?:data-src|src)=["']([^"']+)["']/gi)) push(m[1]);
  info.images = imgs.slice(0, 8);
  info.image = imgs[0];
  // sizes: the visible text first (it says what the product measures), then data in scripts and schema.org
  const visible = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  const dims = parseDimensions(visible);
  info.w = dims.w; info.d = dims.d; info.h = dims.h;
  if (!info.w || !info.d || !info.h) {
    const raw = parseDimensions(html.replace(/<[^>]+>/g, ' ').replace(/["{},]/g, ' '));
    info.w ??= raw.w; info.d ??= raw.d; info.h ??= raw.h;
  }
  for (const k of ['width', 'depth', 'height'] as const) {
    const key = k === 'width' ? 'w' : k === 'depth' ? 'd' : 'h';
    if (info[key]) continue;
    const obj = html.match(new RegExp(`"${k}"\\s*:\\s*\\{([^}]*)\\}`, 'i'))?.[1];
    const val = obj?.match(/"value"\s*:\s*"?([\d.,]+)/)?.[1];
    if (obj && val) {
      const uc = obj.match(/"unitCode"\s*:\s*"(\w+)"/)?.[1] ?? obj.match(/"unitText"\s*:\s*"(\w+)"/)?.[1] ?? 'cm';
      const unit = /^(MMT|mm)$/i.test(uc) ? 'mm' : /^(MTR|m)$/i.test(uc) ? 'm' : 'cm';
      const v = toM(val, unit);
      if (v && v > 0.05 && v < 6) info[key] = v;
    }
  }
  const model = html.match(/["'(]((?:https?:)?\/\/[^"'()\s]+?\.glb(?:\?[^"'()\s]*)?)["')]/i) ?? html.match(/["']([^"'\s]+?\.glb)["']/i);
  info.model = abs(model?.[1]);
  info.buy = pagePrice(html, pageUrl);
  return info;
}

/** Built-in piece an item most likely is, from its name (Danish or English). */
const LIKE: [RegExp, string][] = [
  [/seng med skab|sengevæg|bed wall/i, 'bed-wall'],
  [/sovesofa|sofa ?bed|daybed|sovesofa/i, 'sofa-bed'],
  [/sofabord|coffee ?table|sidebord|side ?table/i, 'coffee-table'],
  [/chaise.*(?:højre|\bright\b)|(?:højre|\bright\b).*chaise/i, 'sofa-chaise-right'],
  [/chaise/i, 'sofa-chaise-left'],
  [/hjørnesofa|corner (?:sofa|couch)|l-(?:shaped )?sofa|sectional/i, 'sofa-corner'],
  [/sofa|couch/i, 'sofa'],
  [/lænestol|armchair|lounge ?chair|hvilestol|loungestol/i, 'armchair'],
  [/spisebord|dining ?table|bord.*(?:spise|køkken)/i, 'dining-table'],
  [/sekret(?:ä|æ|a)r|secretary|chatol/i, 'secretary'],
  [/skrivebord|desk/i, 'desk'],
  [/kontorstol|office ?chair|gaming ?chair|skrivebordsstol/i, 'office-chair'],
  [/barstol|bar ?stool|taburet|stool/i, 'stool'],
  [/læsehjørne|læsekrog|lugemisnurk|reading (?:corner|nook|bench)/i, 'reading-bench'],
  [/bænk|bench/i, 'dining-bench'],
  [/stol|chair/i, 'chair'],
  [/køjeseng|bunk/i, 'bunk-bed'],
  [/enkeltseng|single bed|\b90x200|\bjuniorseng/i, 'bed-single'],
  [/dobbeltseng|double bed|kontinentalseng|boxmadras|seng|bed\b|sengeramme|bed ?frame/i, 'bed-double'],
  [/natbord|sengebord|bedside|nightstand/i, 'nightstand'],
  [/hjørnegarderobe|hjørneskab|corner wardrobe/i, 'wardrobe-corner'],
  [/garderobe|klædeskab|wardrobe|skab med .*døre|armoire/i, 'wardrobe'],
  [/kommode|dresser|chest of drawers|skuffesektion/i, 'dresser'],
  [/tv-?(?:bord|bænk|møbel|skab)|tv ?(?:bench|unit|stand)|media/i, 'tv-unit'],
  [/skænk|sideboard|buffet|credenza/i, 'sideboard'],
  [/reol|bogreol|bookcase|bookshelf|hylde|shelving|shelf unit/i, 'bookshelf'],
  [/rundt tæppe|round rug/i, 'rug-round'],
  [/tæppe|\brug\b|carpet/i, 'rug'],
  [/gulvlampe|floor ?lamp/i, 'floor-lamp'],
  [/pendel|pendant|loftlampe/i, 'pendant'],
  [/grill|\bbbq\b|barbecue/i, 'balcony-bbq'],
  [/plante|plant/i, 'plant'],
  [/køleskab|fridge|refrigerator|fryser/i, 'fridge'],
  [/opvaskemaskine|dishwasher/i, 'dishwasher'],
  [/vaskemaskine|washing ?machine|washer/i, 'washer'],
  [/tørretumbler|dryer/i, 'dryer'],
  [/badekar|bathtub/i, 'bathtub'],
  [/håndvask|vask.*skab|vanity|washbasin/i, 'vanity'],
  [/skoreol|skoskab|shoe/i, 'shoe-rack'],
  [/højskab|tall cabinet|vitrineskab|skab|cabinet/i, 'kitchen-tall'],
];
export function guessLike(name: string): string | undefined {
  for (const [re, k] of LIKE) if (re.test(name) && DEF[k]) return k;
  return undefined;
}

/** How "plain product shot" an image is: the share of near-white pixels along its border. */
async function whiteBorder(blob: Blob): Promise<number> {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas'); c.width = c.height = 48;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, 48, 48);
  const px = g.getImageData(0, 0, 48, 48).data;
  let white = 0, n = 0;
  for (let i = 0; i < 48; i++) for (const [x, y] of [[i, 0], [i, 47], [0, i], [47, i]]) {
    const o = (y * 48 + x) * 4;
    if (px[o] > 232 && px[o + 1] > 232 && px[o + 2] > 232) white++;
    n++;
  }
  return white / n;
}

/** Downloads a page's images and keeps the one that looks most like a cut-out product photo. */
export async function pickProductImage(urls: string[]): Promise<Blob | null> {
  let best: Blob | null = null, bestScore = -1;
  for (const u of urls.slice(0, 6)) {
    try {
      const b = await (await proxyFetch(u)).blob();
      if (!b.type.startsWith('image/') || b.size < 3000) continue;
      const sc = await whiteBorder(b);
      if (sc > bestScore) { best = b; bestScore = sc; }
      if (sc > 0.9) break;
    } catch { /* try the next one */ }
  }
  return best;
}

/** Product photo trimmed to the product (white margins removed), plus its main colour. */
export async function productPhoto(src: Blob, max = 320): Promise<{ image: string; color: string; aspect: number }> {
  const bmp = await createImageBitmap(src);
  const k0 = Math.min(1, 400 / Math.max(bmp.width, bmp.height));
  const W = Math.round(bmp.width * k0), H = Math.round(bmp.height * k0);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.drawImage(bmp, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = 0, y1 = 0, r = 0, gg = 0, b = 0, n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4;
    if (px[o] > 235 && px[o + 1] > 235 && px[o + 2] > 235) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    // main colour from the middle of the product, away from edges and shadows
    r += px[o]; gg += px[o + 1]; b += px[o + 2]; n++;
  }
  const white = n < W * H * 0.97 && x1 > x0 && y1 > y0;
  const sx = white ? x0 : 0, sy = white ? y0 : 0, sw = white ? x1 - x0 + 1 : W, sh = white ? y1 - y0 + 1 : H;
  const k = Math.min(1, max / Math.max(sw, sh));
  const out = document.createElement('canvas'); out.width = Math.round(sw * k); out.height = Math.round(sh * k);
  const og = out.getContext('2d')!;
  og.fillStyle = '#fff'; og.fillRect(0, 0, out.width, out.height);
  og.drawImage(c, sx, sy, sw, sh, 0, 0, out.width, out.height);
  const hex = (v: number) => Math.round(v / Math.max(1, n)).toString(16).padStart(2, '0');
  return { image: out.toDataURL('image/jpeg', 0.86), color: n ? `#${hex(r)}${hex(gg)}${hex(b)}` : '#d9cbb5', aspect: sw / sh };
}

/** Fetch a URL through the app's proxy (needed for pages and files on other sites). */
export async function proxyFetch(url: string): Promise<Response> {
  const r = await fetch(`./api/fetch?url=${encodeURIComponent(url)}`);
  if (!r.ok) {
    const msg = await r.text().catch(() => '');
    throw new Error(msg || `HTTP ${r.status}`);
  }
  return r;
}

/** Shrink an image (blob or URL) to a small JPEG data URL for the catalogue and the 3D preview. */
export async function imageToDataUrl(src: Blob, max = 320): Promise<string> {
  const bmp = await createImageBitmap(src);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}

// ---------- plan symbol and 3D stand-in ----------

const escXml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function myItemSymbol(kind: string, w: number, d: number): string {
  const it = myItem(kind);
  const r = Math.min(w, d) * 0.12;
  const fs = Math.max(0.06, Math.min(0.2, Math.min(w / Math.max(4, (it?.label.length ?? 6) * 0.6), d * 0.4)));
  return `<rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${d}" rx="${r}" class="m-c"/>` +
    `<rect x="${-w / 2 + 0.03}" y="${-d / 2 + 0.03}" width="${Math.max(0, w - 0.06)}" height="${Math.min(0.08, d * 0.2)}" rx="${r / 2}" class="m-cd"/>` +
    `<text x="0" y="${fs * 0.35}" font-size="${fs}" text-anchor="middle" class="sym-text">${escXml(it?.label ?? 'Item')}</text>`;
}

const photoMats = new Map<string, THREE.Material>();

/** A rounded block in the item's colour with its product photo on the front. */
export function buildMyItem(kind: string, w: number, d: number, h: number, color: string): THREE.Group | null {
  const it = myItem(kind);
  if (!it) return null;
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
  body.position.y = h / 2;
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  if (it.image) {
    let m = photoMats.get(it.kind + it.image.length);
    if (!m) {
      const tex = new THREE.TextureLoader().load(it.image);
      tex.colorSpace = THREE.SRGBColorSpace;
      m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
      photoMats.set(it.kind + it.image.length, m);
    }
    // the photo on the front, as large as fits while keeping its proportions
    const img = (m as THREE.MeshStandardMaterial).map?.image as HTMLImageElement | undefined;
    const aspect = img?.width && img.height ? img.width / img.height : w / h;
    const pw = Math.min(w, h * aspect), ph = pw / aspect;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.98, ph * 0.98), m);
    plane.position.set(0, h / 2, d / 2 + 0.003);
    g.add(plane);
  }
  return g;
}
