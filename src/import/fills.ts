/**
 * Coloured room fills (teal rooms on DE salgsopstillinger, blue bathrooms, green terraces).
 * Walls and lines are black or grey, so anything clearly coloured is paper. Labels printed in
 * white on a fill would vanish with it: with `inkLetters`, near-white pixels surrounded by fill
 * turn black, so text recognition can read them.
 */
export function flattenFills(d: Uint8ClampedArray, w: number, h: number, inkLetters: boolean): boolean {
  const n = w * h;
  const fill = new Uint8Array(n);
  let any = 0;
  for (let i = 0; i < n; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    const mx = Math.max(r, g, b), sat = mx - Math.min(r, g, b);
    if (sat > 18 && mx > 50 && sat > mx * 0.1) { fill[i] = 1; any++; }
  }
  if (!any) return false;
  const inked = new Uint8Array(n);
  if (inkLetters) {
    // White patches enclosed by fill (letters, digits) become ink. The paper around the plan is
    // one big patch and stays white.
    const bright = (i: number) => {
      const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
      return !fill[i] && Math.min(r, g, b) > 192 && Math.max(r, g, b) - Math.min(r, g, b) < 30;
    };
    const letter = new Uint8Array(n);
    const seen = new Uint8Array(n), maxSide = Math.max(w, h) * 0.05;
    const stack: number[] = [], comp: number[] = [];
    for (let i0 = 0; i0 < n; i0++) {
      if (seen[i0] || !bright(i0)) continue;
      seen[i0] = 1; stack.push(i0); comp.length = 0;
      let x0 = w, y0 = h, x1 = 0, y1 = 0, edge = 0, onFill = 0;
      while (stack.length) {
        const i = stack.pop()!;
        comp.push(i);
        const x = i % w, y = (i - x) / w;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) { edge++; continue; }
          const j = yy * w + xx;
          if (bright(j)) { if (!seen[j]) { seen[j] = 1; stack.push(j); } continue; }
          edge++;
          // look a few pixels further out past the letter's soft edge
          let f = fill[j];
          for (let k = 2; k <= 5 && !f; k++) { const x2 = x + dx * k, y2 = y + dy * k; if (x2 >= 0 && y2 >= 0 && x2 < w && y2 < h) f = fill[y2 * w + x2]; }
          if (f) onFill++;
        }
      }
      if (x1 - x0 <= maxSide && y1 - y0 <= maxSide && onFill > edge * 0.6) {
        for (const i of comp) letter[i] = 1;
      }
    }
    // Strokes touching a white shape (a counter, a door swing) join a big patch: a white pixel
    // with fill close by on two opposite sides is a stroke all the same
    const K = 6;
    const fillWithin = (x: number, y: number, dx: number, dy: number) => {
      for (let k = 1; k <= K; k++) {
        const xx = x + dx * k, yy = y + dy * k;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) return false;
        const j = yy * w + xx;
        if (fill[j]) return true;
        if (!bright(j) && !letter[j]) { const o = j * 4; if (Math.min(d[o], d[o + 1], d[o + 2]) < 120) return false; }
      }
      return false;
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (letter[i] || !bright(i)) continue;
      if ((fillWithin(x, y, 1, 0) && fillWithin(x, y, -1, 0)) || (fillWithin(x, y, 0, 1) && fillWithin(x, y, 0, -1))) letter[i] = 2;
    }
    // ink the letters, with the soft edge around them, so thin strokes come out bold
    for (let i = 0; i < n; i++) {
      if (!letter[i]) continue;
      const x = i % w, y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        inked[yy * w + xx] = 1;
      }
    }
  }
  // A fill pixel turns white to the extent it matches the fill around it: thin lines drawn over
  // the fill (door swings, fittings) blend with it and come out as grey lines
  const W1 = w + 1, R = 4;
  const cnt = new Uint32Array(W1 * (h + 1)), sum = new Float64Array(W1 * (h + 1));
  for (let y = 0; y < h; y++) {
    let c = 0, sm = 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (fill[i]) { c++; sm += Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); }
      cnt[(y + 1) * W1 + x + 1] = cnt[y * W1 + x + 1] + c;
      sum[(y + 1) * W1 + x + 1] = sum[y * W1 + x + 1] + sm;
    }
  }
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    if (inked[i]) { d[o] = d[o + 1] = d[o + 2] = 0; continue; }
    if (!fill[i]) continue;
    const x = i % w, y = (i - x) / w;
    const x0 = Math.max(0, x - R), y0 = Math.max(0, y - R), x1 = Math.min(w, x + R + 1), y1 = Math.min(h, y + R + 1);
    const c = cnt[y1 * W1 + x1] - cnt[y0 * W1 + x1] - cnt[y1 * W1 + x0] + cnt[y0 * W1 + x0];
    const sm = sum[y1 * W1 + x1] - sum[y0 * W1 + x1] - sum[y1 * W1 + x0] + sum[y0 * W1 + x0];
    const mx = Math.max(d[o], d[o + 1], d[o + 2]);
    const dark = Math.max(0, sm / Math.max(1, c) - mx);
    d[o] = d[o + 1] = d[o + 2] = Math.max(0, 255 - dark * 2.5);
  }
  return any > n * 0.02;
}
