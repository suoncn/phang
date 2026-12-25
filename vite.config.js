import { defineConfig } from 'vite';

// Word sang PDF cần trang được cách ly (SharedArrayBuffer). Bản thật dùng public/_headers.
const headers = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' };

export default defineConfig({
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  server: { headers, proxy: { '/api': 'http://localhost:8787' } },
  // Công cụ có luồng riêng (new Worker) nên không cho Vite gói sẵn lúc chạy thử.
  optimizeDeps: {
    exclude: ['cong-cu-doc-chuyen-dinh-dang-tai-lieu'],
    include: ['docx', 'tesseract.js', 'pdfjs-dist/legacy/build/pdf.mjs'].map((x) => 'cong-cu-doc-chuyen-dinh-dang-tai-lieu > ' + x),
  },
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rollupOptions: { input: { index: 'index.html', 'gop-y': 'gop-y.html' } },
  },
});
