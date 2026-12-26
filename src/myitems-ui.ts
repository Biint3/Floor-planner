// Dialog for adding furniture from a shop link, a 3D file or a photo ("My items").

import * as THREE from 'three';
import { CATALOG, DEF, FURNITURE_COLORS, type FurnitureCat } from './furniture';
import { isBike } from './bikes';
import { allFloors, uid } from './model';
import { removeModel, setModel } from './models';
import { deleteMyItem, guessLike, imageToDataUrl, isMyItem, myItem, pickProductImage, productPhoto, parseDimensions, parseProductPage, proxyFetch, saveMyItem, type MyItem } from './myitems';
import { confirmBox } from './dialogs';
import { esc, toast } from './plan';
import { store } from './store';

const CATS: FurnitureCat[] = ['Living', 'Dining', 'Kitchen', 'Bedroom', 'Bath', 'Entry & utility', 'Bike storage & gear', 'Outdoor', 'Other'];

const SOURCES: [string, string, string][] = [
  ['IKEA', 'https://www.ikea.com/dk/da/', 'Paste a product link: name, photo and size are read from the page.'],
  ['JYSK · ILVA · Bolia · BoConcept · HAY', 'https://jysk.dk/', 'Same for most Danish shops.'],
  ['Sketchfab', 'https://sketchfab.com/search?features=downloadable&type=models', 'Free downloadable 3D models: choose “glTF / GLB”.'],
  ['Poly Haven', 'https://polyhaven.com/models', 'High quality CC0 furniture models (GLB).'],
  ['Maker 3D files', 'https://www.bimobject.com/', 'Many brands publish 3D files (bimobject, brand sites).'],
];

/** Size in metres of a GLB file's contents (cm/mm exports are scaled down). */
async function modelSize(file: File): Promise<{ w: number; d: number; h: number } | null> {
  try {
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().parseAsync(await file.arrayBuffer(), '');
    const s = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
    let k = 1;
    const m = Math.max(s.x, s.y, s.z);
    if (m > 200) k = 0.001; else if (m > 20) k = 0.01;
    return { w: s.x * k, d: s.z * k, h: s.y * k };
  } catch { return null; }
}

export function openMyItemDialog(edit?: string, files?: File[]) {
  const prev = edit ? myItem(edit) : undefined;
  const it: MyItem = prev ? { ...prev } : { kind: `c-${uid('i').slice(2)}`, label: '', source: '', w: 1, d: 0.6, h: 0.8, cat: 'Living', color: '#d9cbb5' };
  let model: File | null = null;
  let modelUrl: string | undefined;
  let status = '';
  let colorPicked = !!prev, likePicked = !!prev?.like;
  if (!prev) it.like = undefined;
  const root = document.createElement('div');
  root.className = 'modal-backdrop';
  document.body.appendChild(root);
  const close = () => root.remove();
  const cm = (m: number) => Math.round(m * 100);

  const draw = () => {
    root.innerHTML = `<div class="modal my-item-modal"><header><div><h2>${prev ? 'Edit item' : 'Add your own furniture'}</h2>
      <p class="muted small">From a shop link, a 3D file or just a photo and the size. Kept in this browser and shown under <b>My items</b>.</p></div><button class="icon-btn close">✕</button></header>
      <div class="mi-url">
        <label class="field grow"><span>Product link</span><input class="url" type="url" placeholder="https://www.ikea.com/dk/da/p/…" value="${esc(it.url ?? '')}"></label>
        <button class="btn primary fetch">Read page</button>
      </div>
      ${status ? `<p class="mi-status small">${status}</p>` : ''}
      <div class="mi-body">
        <div class="mi-photo">${it.image ? `<img src="${it.image}" alt="">` : '<span class="muted small">No photo</span>'}
          <label class="btn small file-btn">Photo…<input type="file" class="img-file" accept="image/*" hidden></label></div>
        <div class="mi-fields">
          <div class="grid2">
            <label class="field"><span>Name</span><input data-k="label" value="${esc(it.label)}" placeholder="e.g. KIVIK sofa"></label>
            <label class="field"><span>Shop / maker</span><input data-k="source" value="${esc(it.source)}" placeholder="IKEA"></label>
          </div>
          <div class="grid3">
            <label class="field"><span>Width (cm)</span><input type="number" min="5" data-cm="w" value="${cm(it.w)}"></label>
            <label class="field"><span>Depth (cm)</span><input type="number" min="1" data-cm="d" value="${cm(it.d)}"></label>
            <label class="field"><span>Height (cm)</span><input type="number" min="1" data-cm="h" value="${cm(it.h)}"></label>
          </div>
          <div class="grid2">
            <label class="field"><span>Category</span><select data-k="cat">${CATS.map((c) => `<option ${c === it.cat ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
            <label class="field check"><input type="checkbox" class="wall" ${it.wall ? 'checked' : ''}><span>Hangs on the wall</span></label>
          </div>
          <label class="field"><span>Shown as</span><select class="like"><option value="">Block with the product photo</option>${CATALOG.filter((c) => !isMyItem(c.kind) && c.cat !== 'From shops' && !isBike(c.kind) && !c.cat.startsWith('Bike')).map((c) => `<option value="${c.kind}" ${c.kind === it.like ? 'selected' : ''}>${esc(c.label)} · ${esc(c.da)} (in this size and colour)</option>`).join('')}</select></label>
          <div class="swatches">${FURNITURE_COLORS.map(([c, n]) => `<button class="sw ${c === it.color ? 'on' : ''}" data-c="${c}" title="${n}" style="background:${c}"></button>`).join('')}<input type="color" class="mi-color" value="${it.color}" title="Custom colour (taken from the photo when read from a shop)"></div>
          <details class="mi-paste"><summary>Paste the size text instead</summary>
            <textarea class="dims" rows="3" placeholder="Bredde: 228 cm  Dybde: 95 cm  Højde: 83 cm"></textarea></details>
          <div class="mi-model">
            <label class="btn small file-btn">3D model (.glb)…<input type="file" class="model-file" accept=".glb,.gltf" hidden></label>
            <span class="muted small">${model ? `✓ ${esc(model.name)}` : modelUrl ? `✓ 3D model found on the page` : prev && edit ? 'Keeps the current model, if any.' : 'Optional – without one it is shown as a block with the photo.'}</span>
          </div>
        </div>
      </div>
      <details class="mi-sources"><summary>Where to find furniture</summary><ul>${SOURCES.map(([n, u, t]) => `<li><a href="${u}" target="_blank" rel="noopener">${n}</a> – <span class="muted">${t}</span></li>`).join('')}</ul>
        <p class="muted small">Shops rarely offer their 3D models for download (IKEA shows them only in its own viewer), so you get the exact size and photo from the shop and, if you want the real look, a GLB from Sketchfab, Poly Haven or the maker.</p></details>
      <div class="btn-row"><button class="btn primary save">${prev ? 'Save' : 'Add to My items'}</button><button class="btn ghost close2">Cancel</button>
        ${prev ? '<button class="btn ghost danger del">Delete</button>' : ''}</div></div>`;
    bind();
  };

  const readFields = () => {
    root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-k]').forEach((i) => { (it as unknown as Record<string, string>)[i.dataset.k!] = i.value; });
    root.querySelectorAll<HTMLInputElement>('[data-cm]').forEach((i) => { const v = +i.value; if (v > 0) (it as unknown as Record<string, number>)[i.dataset.cm!] = v / 100; });
    it.wall = root.querySelector<HTMLInputElement>('.wall')!.checked || undefined;
    if (it.wall) it.z ??= 1.2;
    const url = root.querySelector<HTMLInputElement>('.url')!.value.trim() || undefined;
    if (url !== it.url) delete it.buy; // the price was the other page's
    it.url = url;
  };

  const applyDims = (d: { w?: number; d?: number; h?: number }) => { if (d.w) it.w = d.w; if (d.d) it.d = d.d; if (d.h) it.h = d.h; };

  const bind = () => {
    root.querySelector<HTMLButtonElement>('.close')!.onclick = close;
    root.querySelector<HTMLButtonElement>('.close2')!.onclick = close;
    root.querySelectorAll<HTMLButtonElement>('.sw').forEach((b) => { b.onclick = () => { readFields(); it.color = b.dataset.c!; colorPicked = true; draw(); }; });
    root.querySelector<HTMLInputElement>('.mi-color')!.onchange = (e) => { readFields(); it.color = (e.target as HTMLInputElement).value; colorPicked = true; draw(); };
    root.querySelector<HTMLSelectElement>('.like')!.onchange = (e) => {
      readFields();
      const k = (e.target as HTMLSelectElement).value;
      it.like = k; likePicked = true;
      // a new shape with no size read yet takes that piece's usual size
      if (k && DEF[k] && !it.url && !model) { it.w = DEF[k].w; it.d = DEF[k].d; it.h = DEF[k].h; }
      draw();
    };
    root.querySelector<HTMLTextAreaElement>('.dims')!.onchange = (e) => {
      readFields();
      const d = parseDimensions((e.target as HTMLTextAreaElement).value);
      applyDims(d);
      status = d.w || d.d || d.h ? 'Size taken from the text.' : 'No sizes found in that text.';
      setTimeout(draw);
    };
    root.querySelector<HTMLInputElement>('.img-file')!.onchange = async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (!f) return;
      readFields();
      const ph = await productPhoto(f);
      it.image = ph.image;
      if (!colorPicked) it.color = ph.color;
      draw();
    };
    root.querySelector<HTMLInputElement>('.model-file')!.onchange = async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (!f) return;
      readFields();
      await takeModel(f);
      draw();
    };
    root.querySelector<HTMLButtonElement>('.fetch')!.onclick = () => { readFields(); void readPage(); };
    root.querySelector<HTMLInputElement>('.url')!.onkeydown = (e) => { if (e.key === 'Enter') { readFields(); void readPage(); } };
    root.querySelector<HTMLButtonElement>('.save')!.onclick = () => { readFields(); void save(); };
    root.querySelector('.del')?.addEventListener('click', async () => {
      if (!(await confirmBox({ title: `Delete “${it.label}” from My items?`, text: 'Copies you have placed stay as plain blocks.', ok: 'Delete', danger: true }))) return;
      deleteMyItem(it.kind);
      await removeModel(it.kind).catch(() => {});
      store.setUI({}, 'models');
      close();
    });
  };

  const takeModel = async (f: File) => {
    model = f;
    const s = await modelSize(f);
    if (s && !prev) applyDims(s);
    if (!it.label) it.label = f.name.replace(/\.(glb|gltf)$/i, '').replace(/[-_]+/g, ' ');
    status = s ? `3D model read: ${cm(s.w)} × ${cm(s.d)} × ${cm(s.h)} cm.` : 'Could not read that 3D file.';
    if (!s) model = null;
  };

  /** A size that looks like the shipping box rather than the product. */
  const sizeWarning = () => {
    const def = it.like ? DEF[it.like] : undefined;
    if (def && (it.h < def.h * 0.45 || it.h > def.h * 2.2)) return ` The height (${cm(it.h)} cm) looks unusual for a ${def.label.toLowerCase()}: please check it against the product page.`;
    if (Math.min(it.w, it.d, it.h) < 0.15 && it.like !== 'rug' && it.like !== 'rug-round') return ' One of the sizes is very small: check it isn’t the package size.';
    return '';
  };

  const readPage = async () => {
    if (!it.url) { status = 'Paste a product link first.'; draw(); return; }
    status = 'Reading the page…'; draw();
    try {
      const r = await proxyFetch(it.url);
      const type = r.headers.get('content-type') ?? '';
      if (/model|octet-stream/.test(type) || /\.glb(\?|$)/i.test(it.url)) {
        await takeModel(new File([await r.blob()], it.url.split('/').pop()!.split('?')[0] || 'model.glb'));
        draw(); return;
      }
      if (type.startsWith('image/')) { it.image = await imageToDataUrl(await r.blob()); status = 'Photo added.'; draw(); return; }
      const info = parseProductPage(await r.text(), r.headers.get('x-final-url') ?? it.url);
      if (info.name) it.label = info.name;
      if (info.source) it.source = info.source;
      applyDims(info);
      const found: string[] = [];
      if (info.name) found.push('name');
      if (info.images?.length) {
        status = 'Reading the page… choosing the product photo'; draw();
        const blob = await pickProductImage(info.images);
        if (blob) {
          const ph = await productPhoto(blob);
          it.image = ph.image;
          if (!colorPicked) it.color = ph.color;
          found.push('photo and colour');
        }
      }
      if (info.name && !likePicked) it.like = guessLike(info.name) ?? '';
      if (info.w || info.d || info.h) found.push('size');
      modelUrl = info.model;
      it.buy = info.buy;
      if (info.buy) found.push('price');
      if (info.model) found.push('3D model');
      status = found.length
        ? `Found ${found.join(', ')}.${info.w && info.d && info.h ? '' : ' Check the size: some values were not on the page.'}${sizeWarning()}`
        : 'Nothing useful found on that page. Fill in the fields, or paste the size text below.';
    } catch (e) {
      status = `Could not read the page (${esc((e as Error).message)}). Fill in the size by hand or paste it below.`;
    }
    draw();
  };

  const save = async () => {
    if (!it.label.trim()) it.label = 'My item';
    if (it.like === undefined) it.like = guessLike(it.label) ?? '';
    if (!it.source.trim()) it.source = it.url ? new URL(it.url).hostname.replace(/^www\./, '') : 'My item';
    try {
      if (!model && modelUrl) {
        const r = await proxyFetch(modelUrl);
        model = new File([await r.blob()], 'model.glb');
      }
      if (model) await setModel(it.kind, model, 0, false);
    } catch (e) {
      toast(`The 3D model could not be used: ${(e as Error).message}`);
    }
    saveMyItem(it);
    // placed copies follow a corrected size
    if (prev && (prev.w !== it.w || prev.d !== it.d)) store.mutate(() => { for (const fl of allFloors(store.whole)) for (const fu of fl.furniture) if (fu.kind === it.kind) { fu.w = it.w; fu.d = it.d; } });
    store.setUI({ tool: 'furniture', furnitureKind: it.kind, furnitureBikeId: null }, 'furniture-kind');
    store.setUI({}, 'models');
    toast(`“${it.label}” is under My items. Click where it goes to place it.`);
    close();
  };

  draw();
  if (files?.length) void (async () => { await takeModel(files[0]); draw(); })();
}
