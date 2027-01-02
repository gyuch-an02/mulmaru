// Counts the pictures and samplers that each shader of the game reads. WebGPU allows 16 in one stage; a shader with more is
// never made and its surface is simply missing, while the WebGL pictures taken in the cloud look right.
// Set CHROME to a browser of your own if Playwright has none.
//   npm run build && npx vite preview --port 5197 &   then   node tools/ui/slots.mjs http://localhost:5197
// Runs without a graphics card. Exit code 1 when a shader goes over the limit.
import { chromium } from '@playwright/test';

const LIMIT = 16, b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } });
await p.addInitScript(() => {
  window.shaders = []; const make = GPUDevice.prototype.createShaderModule;
  GPUDevice.prototype.createShaderModule = function (d) { const many = (re) => [...d.code.matchAll(re)].length; window.shaders.push({ of: d.label || 'shader', pictures: many(/var \w+ : texture_(?!storage)/g), samplers: many(/var \w+ : sampler/g) }); return make.call(this, d); };
});
await p.goto(`${process.argv[2] ?? 'http://localhost:5197'}/?manual=1&seed=11&scene=normal`); await p.waitForFunction(() => window.game?.step, null, { timeout: 300000 });
await p.waitForFunction(() => { window.game.step(1, false); return !!window.game.game?.view; }, null, { timeout: 60000 }); await p.evaluate(() => { const { stage } = window.game; stage.reveal(stage.cover.keys(), true); window.game.step(2, true); });
const all = await p.evaluate(() => window.shaders); await b.close();
all.sort((a, c) => c.pictures - a.pictures); for (const s of all.slice(0, 5)) console.log(`${s.of}: ${s.pictures} pictures, ${s.samplers} samplers`);
const over = all.filter((s) => s.pictures > LIMIT || s.samplers > LIMIT).length; console.log(`${all.length} shaders, ${over} over the limit of ${LIMIT}`); process.exit(all.length && !over ? 0 : 1);
