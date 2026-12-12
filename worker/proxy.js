// Fetches a product page, photo or 3D file from another site on behalf of the app ("My items").
// Browsers cannot read other sites' pages directly (CORS), so the app asks /api/fetch?url=… instead.
// Used by the Cloudflare Worker (worker/index.js) and by the Vite dev server (vite.config.ts).

const MAX_BYTES = 25 * 1024 * 1024;
const TYPES = /^(text\/html|application\/xhtml\+xml|text\/plain|application\/json|application\/ld\+json|image\/|model\/|application\/octet-stream|binary\/octet-stream)/i;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const text = (status, msg) => new Response(msg, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

function blockedHost(h) {
  h = h.toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') ||
    /^[\d.]+$/.test(h) || h.includes(':');
}

/** @param {Request} request */
export async function handleProxy(request) {
  if (request.method !== 'GET') return text(405, 'Only GET');
  // only the app itself may use the proxy
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return text(403, 'Not allowed');
  const self = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin && origin !== self.origin) return text(403, 'Not allowed');

  let target;
  try { target = new URL(self.searchParams.get('url') || ''); } catch { return text(400, 'Give a full link, starting with https://'); }
  if (!/^https?:$/.test(target.protocol) || blockedHost(target.hostname)) return text(400, 'That link cannot be fetched');

  let res;
  try {
    res = await fetch(target.href, {
      redirect: 'follow',
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,image/*,model/gltf-binary,*/*;q=0.8', 'accept-language': 'da-DK,da;q=0.9,en;q=0.8' },
    });
  } catch (e) {
    return text(502, `Could not reach ${target.hostname}`);
  }
  if (!res.ok) return text(502, `${target.hostname} answered ${res.status}${res.status === 403 ? ' (the shop blocks automatic reading)' : ''}`);
  const type = res.headers.get('content-type') || 'application/octet-stream';
  if (!TYPES.test(type)) return text(415, `Unsupported content (${type.split(';')[0]})`);
  const len = +(res.headers.get('content-length') || 0);
  if (len > MAX_BYTES) return text(413, 'File is too large (max 25 MB)');
  const body = await res.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return text(413, 'File is too large (max 25 MB)');
  return new Response(body, {
    headers: { 'content-type': type, 'cache-control': 'private, max-age=600', 'x-final-url': res.url || target.href },
  });
}
