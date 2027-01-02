// Takes the pictures of all things and ships them with the game (assets/pictures), so that a first start need not model
// them. Run it after changing or adding things; without it those are photographed on the player's machine, only slower.
//   node tools/ui/sheet.mjs        CHROME=<path> to use another browser
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer, runnerImport } from 'vite';
import { chromium } from '@playwright/test';

const root = `${import.meta.dirname}/../..`, server = await createServer({ root, server: { port: 5291, hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.on('pageerror', (e) => console.error(String(e)));
  await page.goto('http://localhost:5291/?manual=1&seed=11&scene=normal'); await page.waitForFunction('window.game && window.game.step', null, { timeout: 240000 });
  const { names, url } = await page.evaluate("import('/src/client/gfx/wares.ts').then((m) => m.sheet())");
  const empty = { name: 'shapes', resolveId: (id) => (id === 'virtual:shapes' ? '\0virtual:shapes' : undefined), load: (id) => (id === '\0virtual:shapes' ? "export default []; export const pictures = { url: '', names: [] }" : undefined) };
  const prints = (await runnerImport(`${root}/tools/ui/packed.ts`, { configFile: false, logLevel: 'error', plugins: [empty] })).module.prints();
  mkdirSync(`${root}/assets/pictures`, { recursive: true }); writeFileSync(`${root}/assets/pictures/things.webp`, Buffer.from(url.split(',')[1], 'base64')); writeFileSync(`${root}/assets/pictures/things.json`, `[\n${names.map((k) => JSON.stringify([k, prints[k] ?? ''])).join(',\n')}\n]\n`);
  console.log(`${names.length} pictures, ${names.filter((k) => !prints[k]).length} of them always taken anew`);
} finally { await browser.close(); await server.close(); }
