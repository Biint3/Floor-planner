import { defineConfig, type Plugin } from 'vite';
// @ts-expect-error plain JS module shared with the Cloudflare Worker
import { handleProxy } from './worker/proxy.js';

/** Serves /api/fetch in `vite dev` / `vite preview` with the same code as the deployed Worker. */
function apiProxy(): Plugin {
  const mount = (mw: { use: (path: string, fn: (req: any, res: any) => void) => void }) =>
    mw.use('/api/fetch', async (req, res) => {
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
      const r: Response = await handleProxy(new Request(`http://${req.headers.host}/api/fetch${req.url}`, { headers }));
      res.statusCode = r.status;
      r.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(Buffer.from(await r.arrayBuffer()));
    });
  return { name: 'api-proxy', configureServer(s) { mount(s.middlewares); }, configurePreviewServer(s) { mount(s.middlewares); } };
}

export default defineConfig({
  base: './',
  plugins: [apiProxy()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      // three.js changes rarely: keep it in its own long-cached chunk
      output: { manualChunks: (id: string) => (id.includes('node_modules/three/') ? 'three' : undefined) },
    },
  },
});
