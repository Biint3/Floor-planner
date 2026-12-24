// Plans in a shared case are written by other people too, and the app builds its drawings as markup. This takes out
// of a plan what could end up as markup or script. Used by the app (what comes in) and the Worker (what a member saves).

/** Text people type: quotes are fine there, the app escapes it wherever it is shown. */
const TEXT = new Set(['name', 'label', 'variant', 'source', 'model']);

function text(s, key) {
  if (s.length > 2000 && /^data:image\/[\w.+-]+;base64,[\w+/=]*$/.test(s)) return s; // a picture
  if (key === 'url' && !/^https?:\/\//i.test(s)) return '';
  return s.replace(TEXT.has(key) ? /[<>]/g : /[<>"'`]/g, '');
}

export function clean(v, key = '') {
  if (typeof v === 'string') return text(v, key);
  if (Array.isArray(v)) return v.map((x) => clean(x, key));
  if (!v || typeof v !== 'object') return v;
  const out = {};
  for (const [k, x] of Object.entries(v)) if (k !== '__proto__' && !/[<>"'`&]/.test(k)) out[k] = clean(x, k);
  return out;
}
