// Render PDF pages (e.g. a Danish salgsopstilling / brochure) to images in the browser.

export interface PageImage { dataUrl: string; width: number; height: number; page: number; /** text lines, when the PDF has a text layer */ lines: string[] }

export async function pdfToImages(file: File, targetLongEdge = 2600, maxPages = 30): Promise<PageImage[]> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const out: PageImage[] = [];
  const n = Math.min(doc.numPages, maxPages);
  for (let i = 1; i <= n; i++) {
    const page = await doc.getPage(i);
    const vp1 = page.getViewport({ scale: 1 });
    const scale = targetLongEdge / Math.max(vp1.width, vp1.height);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
    // text layer, grouped into lines by baseline
    const rows = new Map<number, { x: number; s: string }[]>();
    try {
      const tc = await page.getTextContent();
      for (const it of tc.items) {
        if (!('str' in it) || !it.str.trim()) continue;
        const y = Math.round(it.transform[5] / 3);
        (rows.get(y) ?? rows.set(y, []).get(y)!).push({ x: it.transform[4], s: it.str });
      }
    } catch { /* image-only page */ }
    const lines = [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, r]) => r.sort((a, b) => a.x - b.x).map((q) => q.s).join(' '));
    out.push({ dataUrl: canvas.toDataURL('image/jpeg', 0.9), width: canvas.width, height: canvas.height, page: i, lines });
  }
  return out;
}

export function fileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Could not load image'));
    img.src = src;
  });
}

/** Crop and/or downscale an image; returns a JPEG/PNG data URL. */
export async function cropImage(src: string, rect: { x: number; y: number; w: number; h: number } | null, maxLongEdge = 3000, format: 'jpeg' | 'png' = 'jpeg'): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(src);
  const r = rect ?? { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
  const k = Math.min(1, maxLongEdge / Math.max(r.w, r.h));
  const c = document.createElement('canvas');
  c.width = Math.round(r.w * k);
  c.height = Math.round(r.h * k);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  return { dataUrl: format === 'png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.92), width: c.width, height: c.height };
}
