import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
const here = path.dirname(new URL(import.meta.url).pathname);
const stg = here;
export default defineConfig({
  root: stg,
  define: { __APP_VERSION__: JSON.stringify('rec') },
  plugins: [react()],
  resolve: { alias: [{ find: /^@\//, replacement: path.resolve(here, 'src') + '/' }, { find: 'virtual:pwa-register', replacement: path.resolve(here, '../rec/pwa.js') }, { find: /^.*\/supabaseClient(\.js)?$/, replacement: path.resolve(here, '../rec/stub.js') }] },
  server: { port: 5300, strictPort: true, fs: { allow: [here, path.resolve(here, '../rec')] } },
});
