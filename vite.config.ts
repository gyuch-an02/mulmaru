// npm run build        -> dist/: the folder build, for shipping (itch.io, a website)
// npm run build:single -> dist-single/index.html: one file with everything
//                         inlined, which every check opens from disk
// Vitest reads the test block; Playwright has its own config.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { runnerImport } from 'vite';
import { defineConfig } from 'vitest/config';
import type { Server } from 'node:http';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { attachCoop } from './src/net/server.ts';

// Co-op rooms live on the same port as the page, in dev and in preview.
const coop = { name: 'coop', configureServer(s: { httpServer: unknown }) { if (s.httpServer) attachCoop(s.httpServer as Server); }, configurePreviewServer(s: { httpServer: unknown }) { attachCoop(s.httpServer as Server); } };

// Building every model of the island takes seconds, so a build does it once and ships the shapes as files. Everywhere
// else there are none and the page builds them itself.
const SHAPES = 'virtual:shapes', shapes = (pack: boolean) => ({
  name: 'shapes', resolveId: (id: string) => (id === SHAPES ? `\0${SHAPES}` : undefined),
  async load(id: string) {
    if (id !== `\0${SHAPES}`) return; if (!pack) return "export default []; export const pictures = { url: '', names: [] }";
    const dir = `${import.meta.dirname}/node_modules/.cache`, list = `${import.meta.dirname}/assets/pictures/things.json`, { module } = await runnerImport<{ packs(): Uint8Array[]; prints(): Record<string, string> }>('./tools/ui/packed.ts', { configFile: false, logLevel: 'error', plugins: [shapes(false)] }); mkdirSync(dir, { recursive: true }); const files = module.packs().map((b, i) => { const f = `${dir}/shapes${i}.bin`; writeFileSync(f, b); return f; });
    /* a picture that no longer shows its thing is left out, and the page takes it anew */ const had: [string, string][] = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : [], now = module.prints(), names = had.map(([k, v]) => (v && now[k] === v ? k : null)), old = Object.keys(now).length - names.filter(Boolean).length; if (old) console.log(`${old} things are not on the sheet of pictures as they are now: run tools/ui/sheet.mjs`);
    return `${files.map((f, i) => `import s${i} from ${JSON.stringify(`${f}?url`)};`).join('')} export default [${files.map((_, i) => `s${i}`).join()}]; ${had.length ? `import url from ${JSON.stringify(list.replace('.json', '.webp?url'))};` : "const url = '';"} export const pictures = { url, names: ${JSON.stringify(names)} };`;
  },
});

export default defineConfig(({ mode, command }) => ({
  // Relative paths, so the build works from any folder, itch.io included.
  base: './',
  // Assets are imported in the code (new URL('../assets/x.png', import.meta.url)),
  // so Vite hashes them and the single file inlines them. A public folder would
  // not be inlined, so there is none.
  publicDir: false,
  plugins: mode === 'single' ? [viteSingleFile(), shapes(false)] : [coop, shapes(command === 'build')],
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
