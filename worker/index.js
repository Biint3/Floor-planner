// Cloudflare Worker: /api/fetch is the fetch proxy, /api/auth and /api/sync are email sign-in and sync
// (sync.js), /api/share is cases shared between accounts (share.js); everything else is the static app (dist/).
import { handleProxy } from './proxy.js';
import { handleSync } from './sync.js';
import { handleShare, sharing } from './share.js';

export { CaseRoom } from './room.js';

export default {
  /** @param {Request} request @param {any} env */
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/api/fetch')) return handleProxy(request);
    if (/\/api\/(auth|sync|share)\b/.test(url.pathname)) {
      try {
        const r = (await handleShare(request, env)) ?? (await handleSync(request, env, sharing));
        if (r) return r;
      } catch (e) {
        console.error('sync error', e);
        return new Response(JSON.stringify({ error: 'Server error' }), { status: 500, headers: { 'content-type': 'application/json' } });
      }
    }
    return env.ASSETS.fetch(request);
  },
};
