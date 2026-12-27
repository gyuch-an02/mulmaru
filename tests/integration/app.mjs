// Two real Windows apps: one hosts, the other joins by the code alone. Run after `npm run app`: node tests/integration/app.mjs
// Everything stays on 127.0.0.1, in throwaway folders and hidden windows, so no firewall question and no saved game is touched.
import { _electron } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const exe = resolve(process.argv[2] ?? 'release', 'Mulmaru-win32-x64/Mulmaru.exe'), root = mkdtempSync(join(tmpdir(), 'mulmaru-app-')), shots = '.scratch/shots', errors = [], T = 45_000; mkdirSync(shots, { recursive: true });
const start = async (name, port) => { const app = await _electron.launch({ executablePath: exe, timeout: T, env: { ...process.env, MULMARU_DATA: join(root, name), MULMARU_PORT: String(port), MULMARU_LAN: '47931', MULMARU_BIND: '127.0.0.1', MULMARU_HIDDEN: '1' } }), page = await app.firstWindow(); page.on('pageerror', (e) => errors.push(`${name}: ${e}`)); page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); }); await page.waitForSelector('[data-to=coop]', { timeout: T }); return { app, page }; };
const playing = (p) => p.waitForFunction(() => window.game?.scene === 'play' && window.game.game?.view, null, { timeout: T });
const apps = []; try {
  const [a, b] = await Promise.all([start('a', 47921), start('b', 47922)]); apps.push(a.app, b.app); console.log('both open, WebGPU', await a.page.evaluate(() => !!navigator.gpu && window.game.stage.renderer.backend.isWebGPUBackend));
  await a.page.click('[data-to=coop]'); await a.page.fill('[name=name]', '가람'); await a.page.click('[data-to=host]'); await a.page.click('[data-diff=normal]'); await playing(a.page); await a.page.waitForFunction(() => window.game.game.link.room, null, { timeout: T }); const code = await a.page.evaluate(() => window.game.game.link.room); console.log('room', code);
  await b.page.click('[data-to=coop]'); await b.page.fill('[name=name]', '하늘'); await b.page.fill('[name=code]', 'ZZZZ'); await b.page.click('form button'); await b.page.waitForSelector('.refused', { timeout: T }); console.log('wrong code:', await b.page.textContent('.refused')); await b.page.screenshot({ path: `${shots}/app-far.png` });
  await b.page.fill('[name=name]', '하늘'); await b.page.fill('[name=code]', code.toLowerCase()); await b.page.click('form button'); await playing(b.page); await a.page.waitForFunction(() => window.game.game.view.pl.length === 1, null, { timeout: T }); assert.equal(await a.page.evaluate(() => window.game.game.view.pl[0].name), '하늘');
  await b.page.evaluate(() => window.game.game.send({ c: 'say', text: '왔어' })); await a.page.waitForFunction(() => document.querySelector('.talk .lines').textContent.includes('왔어'), null, { timeout: T }); console.log('friend joined and spoke');
  // Side by side, with the menu that shows the room code.
  await b.page.evaluate(() => { const g = window.game.game, o = g.view.pl[0]; g.me.x = o.x + 1; g.me.z = o.z; }); await a.page.waitForTimeout(600); await b.page.keyboard.down('KeyD'); await b.page.waitForTimeout(500); await b.page.keyboard.up('KeyD'); await a.page.keyboard.press('Escape'); await a.page.waitForTimeout(300); await a.page.screenshot({ path: `${shots}/app-menu.png` }); await a.page.keyboard.press('Escape'); await a.page.waitForTimeout(1200); await Promise.all([a.page.screenshot({ path: `${shots}/app-a.png` }), b.page.screenshot({ path: `${shots}/app-b.png` })]);
  await a.app.close(); apps.shift(); assert.deepEqual(readdirSync(join(root, 'a', 'saves')), [`${code}.json`]); console.log('room saved on closing');
  await b.page.waitForFunction(() => document.querySelector('.cover')?.textContent.includes('다시 잇는'), null, { timeout: T }); const a2 = await start('a', 47921); apps.push(a2.app); await a2.page.click('[data-to=coop]'); await a2.page.fill('[name=code]', code); await a2.page.click('form button'); await playing(a2.page); await a2.page.waitForFunction(() => window.game.game.view.pl.length === 1, null, { timeout: T }); console.log('host came back, friend reconnected');
  const bad = errors.filter((e) => !/WebSocket connection/.test(e)); assert.deepEqual(bad, []); console.log('ok');
} finally { await Promise.all(apps.map((q) => q.close().catch(() => {}))); rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
