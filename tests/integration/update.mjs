// A real Windows app updates itself from a stand-in for GitHub on 127.0.0.1: node tests/integration/update.mjs <old folder> <new folder>
// Each folder holds a Mulmaru-win32-x64 made by `npm run app`, the second from a higher version. Hidden windows, throwaway saves.
import { extractFile } from '@electron/asar';
import { _electron } from '@playwright/test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [old, next] = process.argv.slice(2).map((d) => resolve(d, 'Mulmaru-win32-x64')), root = mkdtempSync(join(tmpdir(), 'mulmaru-update-')), T = 45_000, shots = '.scratch/shots'; mkdirSync(shots, { recursive: true });
const versionIn = (d) => JSON.parse(extractFile(join(d, 'resources/app.asar'), 'package.json').toString()).version, was = versionIn(old), version = versionIn(next);
let game = readFileSync(join(next, 'resources/app.asar')), say = version; const asked = [];
const server = createServer((q, r) => { asked.push(q.url); if (q.url.endsWith('/latest/download/latest.json')) r.end(JSON.stringify({ version: say, electron: readFileSync(join(next, 'version'), 'utf8').trim(), sha256: createHash('sha256').update(game).digest('hex'), size: game.length })); else if (q.url.endsWith(`/download/v${say}/app.asar`)) r.end(game); else r.writeHead(404).end(); }); await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const start = async () => { const app = await _electron.launch({ executablePath: join(old, 'Mulmaru.exe'), timeout: T, env: { ...process.env, MULMARU_DATA: root, MULMARU_PORT: '47941', MULMARU_LAN: '47942', MULMARU_BIND: '127.0.0.1', MULMARU_HIDDEN: '1', MULMARU_UPDATES: `http://127.0.0.1:${server.address().port}/releases` } }), page = await app.firstWindow(); await page.waitForSelector('[data-to=new]', { timeout: T }); return { app, page, running: async () => { const main = await app.evaluate(() => Object.keys(process.mainModule.constructor._cache).filter((f) => f.endsWith('main.cjs')).at(-1)); return /updates[\\/](.+)\.asar/.exec(main)?.[1] ?? 'installed'; } }; };
let a; try {
  a = await start(); assert.equal(await a.running(), 'installed'); await a.page.waitForSelector('[data-renew]', { timeout: T }); await a.page.waitForTimeout(1500); await a.page.screenshot({ path: `${shots}/update.png` }); console.log(`${was}: ${await a.page.textContent('[data-renew]')}`); await a.app.close();
  a = await start(); assert.equal(await a.running(), version); assert.equal(await a.page.evaluate(() => window.desktop.fresh()), null); console.log(`next start runs ${version}, page and all`); await a.app.close();
  // A release that cannot open must not lock anybody out.
  game = Buffer.from('not an archive'); say = '99.0.0'; a = await start(); await a.page.waitForSelector('[data-renew]', { timeout: T }); await a.app.close(); assert.ok(existsSync(join(root, 'updates'))); a = await start(); assert.equal(await a.running(), 'installed'); console.log('a broken release falls back to the installed game'); await a.app.close();
  asked.length = 0; a = await start(); assert.equal(await a.page.evaluate(() => window.desktop.fresh()), null); assert.ok(!asked.some((u) => u.endsWith('app.asar'))); console.log('and is not fetched again'); console.log('ok');
} finally { await a?.app.close().catch(() => {}); server.close(); rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
