// Builds the no-code shot editor (a web page with the real shots + sliders). `npx vite build -c editor/vite.config.mjs`
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname);
export default defineConfig({
  root: here, base: './', plugins: [react()], publicDir: false,
  build: { outDir: path.resolve(here, '../out/editor'), emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 4000 },
});
