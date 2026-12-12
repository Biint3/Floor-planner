// Cloudflare Worker: /api/* goes to the fetch proxy, everything else is the static app (dist/).
import { handleProxy } from './proxy.js';

export default {
  /** @param {Request} request @param {{ ASSETS: { fetch: (r: Request) => Promise<Response> } }} env */
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/api/fetch')) return handleProxy(request);
    return env.ASSETS.fetch(request);
  },
};
