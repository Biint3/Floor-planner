import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      // three.js changes rarely: keep it in its own long-cached chunk
      output: { manualChunks: (id: string) => (id.includes('node_modules/three/') ? 'three' : undefined) },
    },
  },
});
