// "My items": furniture the user adds from a shop page (IKEA, JYSK, Bolia…), a 3D file or a photo.
// Items are kept in this browser (localStorage) and registered in the catalogue as kind `c-<id>`;
// a 3D model, when there is one, lives in the IndexedDB model store under the same kind.

import * as THREE from 'three';
import { CATALOG, DEF, type FurnitureCat, type FurnitureDef } from './furniture';

export interface MyItem {
  kind: string;
  label: string;
  /** Shop / source name, shown under the label. */
  source: string;
  url?: string;
  w: number;
  d: number;
  h: number;
  cat: FurnitureCat;
  color: string;
  /** Small product photo as a data URL. */
  image?: string;
  wall?: boolean;
  z?: number;
}

const KEY = 'fp.myItems';
let items: MyItem[] = [];

export const myItems = () => items;
export const myItem = (kind: string) => items.find((i) => i.kind === kind);
export const isMyItem = (kind: string) => kind.startsWith('c-');

function toDef(i: MyItem): FurnitureDef {
  return { kind: i.kind, label: i.label, da: i.source, w: i.w, d: i.d, h: i.h, cat: 'My items', wall: i.wall, z: i.z };
}

function register() {
  for (let k = CATALOG.length - 1; k >= 0; k--) if (isMyItem(CATALOG[k].kind)) CATALOG.splice(k, 1);
  for (const k of Object.keys(DEF)) if (isMyItem(k)) delete DEF[k];
  for (const i of items) { const d = toDef(i); CATALOG.push(d); DEF[i.kind] = d; }
}

export function loadMyItems() {
  try { items = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { items = []; }
  register();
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
}

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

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
  const out: Pick<ProductInfo, 'w' | 'd' | 'h'> = {};
  const num = '(\\d+(?:[.,]\\d+)?)\\s*(mm|cm|m)\\b';
  const field = (names: string[]) => {
    const m = t.match(new RegExp(`\\b(?:${names.join('|')})\\b\\s*(?:\\([^)]*\\))?\\s*[:=]?\\s*${num}`, 'i'));
    return m ? toM(m[1], m[2]) : undefined;
  };
  out.w = field(['width', 'bredde', 'b', 'w', 'breite', 'largeur', 'ancho']);
  out.d = field(['depth', 'dybde', 'd', 'tiefe', 'profondeur', 'fondo', 'seat depth']);
  out.h = field(['height', 'højde', 'hojde', 'h', 'höhe', 'hauteur', 'alto']);
  const len = field(['length', 'længde', 'laengde', 'l', 'länge', 'longueur', 'largo']);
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

/** Name, photo, size and 3D model link from a product page's HTML. */
export function parseProductPage(html: string, pageUrl: string): ProductInfo {
  const abs = (u?: string) => { if (!u) return undefined; try { return new URL(u, pageUrl).href; } catch { return undefined; } };
  const host = (() => { try { return new URL(pageUrl).hostname.replace(/^www\./, ''); } catch { return ''; } })();
  const info: ProductInfo = { source: meta(html, 'og:site_name') ?? host.split('.').slice(-2, -1)[0]?.replace(/^\w/, (c) => c.toUpperCase()) };
  let name = meta(html, 'og:title') ?? html.match(/<title[^>]*>([^<]+)/i)?.[1];
  if (name) name = decode(name).replace(/\s*[-|–]\s*(IKEA|JYSK|ILVA|Bolia|BoConcept|HAY|Muuto|Søstrene Grene|Normann Copenhagen|&Tradition|Sinnerup|Idemøbler|[A-Z][\w& ]{1,20})\s*$/i, '').trim();
  info.name = name;
  info.image = abs(meta(html, 'og:image') ?? meta(html, 'twitter:image'));
  // schema.org Product data: width / depth / height as QuantitativeValue
  for (const k of ['width', 'depth', 'height'] as const) {
    const obj = html.match(new RegExp(`"${k}"\\s*:\\s*\\{([^}]*)\\}`, 'i'))?.[1];
    const val = obj?.match(/"value"\s*:\s*"?([\d.,]+)/)?.[1];
    if (obj && val) {
      const uc = obj.match(/"unitCode"\s*:\s*"(\w+)"/)?.[1] ?? obj.match(/"unitText"\s*:\s*"(\w+)"/)?.[1] ?? 'cm';
      const unit = /^(MMT|mm)$/i.test(uc) ? 'mm' : /^(MTR|m)$/i.test(uc) ? 'm' : 'cm';
      const v = toM(val, unit);
      if (v && v < 6) info[k === 'width' ? 'w' : k === 'depth' ? 'd' : 'h'] = v;
    }
  }
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  const dims = parseDimensions(text);
  info.w ??= dims.w; info.d ??= dims.d; info.h ??= dims.h;
  const model = html.match(/["'(]((?:https?:)?\/\/[^"'()\s]+?\.glb(?:\?[^"'()\s]*)?)["')]/i) ?? html.match(/["']([^"'\s]+?\.glb)["']/i);
  info.model = abs(model?.[1]);
  return info;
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
    const s = Math.min(w, h) * 0.9;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(s, s), m);
    plane.position.set(0, h / 2, d / 2 + 0.002);
    g.add(plane);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w, d) * 0.9, Math.min(w, d) * 0.9), m);
    top.rotation.x = -Math.PI / 2;
    top.position.set(0, h + 0.002, 0);
    g.add(top);
  }
  return g;
}
