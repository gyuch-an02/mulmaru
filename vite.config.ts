// npm run build        -> dist/: the folder build, for shipping (itch.io, a website)
// npm run build:single -> dist-single/index.html: one file with everything
//                         inlined, which every check opens from disk
// Vitest reads the test block; Playwright has its own config.
import { defineConfig } from 'vitest/config';
import type { Server } from 'node:http';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { attachCoop } from './src/net/server.ts';

// Co-op rooms live on the same port as the page, in dev and in preview.
const coop = { name: 'coop', configureServer(s: { httpServer: unknown }) { if (s.httpServer) attachCoop(s.httpServer as Server); }, configurePreviewServer(s: { httpServer: unknown }) { attachCoop(s.httpServer as Server); } };

export default defineConfig(({ mode }) => ({
  // Relative paths, so the build works from any folder, itch.io included.
  base: './',
  // Assets are imported in the code (new URL('../assets/x.png', import.meta.url)),
  // so Vite hashes them and the single file inlines them. A public folder would
  // not be inlined, so there is none.
  publicDir: false,
  plugins: mode === 'single' ? [viteSingleFile()] : [coop],
  // The game's page only: other pages in the project (one-shots in prototypes/)
  // are not scanned for packages.
  optimizeDeps: { entries: ['index.html'] },
  server: { port: 5173, watch: { ignored: ['**/saves/**', '**/.scratch/**', '**/production/**', '**/release/**', '**/dist*/**'] } },
  preview: { port: 4173 },
  build: {
    chunkSizeWarningLimit: 1600,
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    emptyOutDir: true,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // The whole island is searched in some tests, which is slow beside a build.
    testTimeout: 30000, hookTimeout: 30000,
  },
}));
