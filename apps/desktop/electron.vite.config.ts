import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';

// @markly/shared ships TS source, so it is bundled (not externalized) everywhere.
const bundleShared = { exclude: ['@markly/shared'] };

export default defineConfig({
  main: {
    build: { externalizeDeps: bundleShared },
  },
  preload: {
    build: {
      externalizeDeps: bundleShared,
      // Sandboxed preload scripts must be CommonJS.
      rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } },
    },
  },
  renderer: {
    resolve: { alias: { '@renderer': resolve(import.meta.dirname, 'src/renderer/src') } },
    plugins: [react()],
    build: {
      rollupOptions: {
        input: {
          index: resolve(import.meta.dirname, 'src/renderer/index.html'),
          overlay: resolve(import.meta.dirname, 'src/renderer/overlay.html'),
          toolbar: resolve(import.meta.dirname, 'src/renderer/toolbar.html'),
        },
      },
    },
  },
});
