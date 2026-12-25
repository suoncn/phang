import { defineConfig } from 'vite';

// Word sang PDF cần trang được cách ly (SharedArrayBuffer). Bản thật dùng public/_headers.
const headers = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' };

export default defineConfig({
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  server: { headers, proxy: { '/api': 'http://localhost:8787' } },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rollupOptions: { input: { index: 'index.html', 'gop-y': 'gop-y.html' } },
  },
});
