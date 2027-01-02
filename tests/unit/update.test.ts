import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPackage } from '@electron/asar';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { look, newer, pick, settled, type Latest } from '../../src/desktop/update.ts';

let dir: string; beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'update-')); }); afterEach(() => rmSync(dir, { recursive: true, force: true }));
const game = Buffer.from('the game'), note: Latest = { version: '1.10.0', electron: '45.7.0', sha256: createHash('sha256').update(game).digest('hex'), size: game.length };
const ask = (change: Partial<Latest> = {}, body = game) => look({ base: 'http://x', dir, version: '1.9.0', electron: '45.7.0', get: async (url) => (url.endsWith('latest.json') ? Response.json({ ...note, ...change }) : new Response(new Uint8Array(body))) });

it('orders_versions_by_number_not_by_letter', () => { expect(newer('1.10.0', '1.9.9')).toBe(true); expect(newer('1.9.0', '1.9.0')).toBe(false); expect(newer('0.9.9', '1.0.0')).toBe(false); });
it('a_fetched_update_opens_at_the_next_start', async () => { expect(await ask()).toEqual({ version: '1.10.0', ready: true }); expect(pick(dir, '1.9.0')).toBe(join(dir, '1.10.0.asar')); });
it('the_same_or_an_older_release_is_left_alone', async () => { expect(await ask({ version: '1.9.0' })).toBeNull(); expect(readdirSync(dir)).toEqual([]); });
it('a_broken_download_is_not_kept', async () => { await expect(ask({}, Buffer.from('the gamf'))).rejects.toThrow('broken'); expect(readdirSync(dir)).toEqual([]); });
it('a_version_that_is_a_path_is_refused', async () => { await expect(ask({ version: '../../9.9.9' })).rejects.toThrow('not right'); });
it('another_electron_asks_for_the_whole_app', async () => { expect(await ask({ electron: '46.0.0' })).toEqual({ version: '1.10.0', ready: false }); expect(readdirSync(dir)).toEqual([]); });
it('an_update_that_never_opened_is_given_up_and_not_fetched_again', async () => { await ask(); pick(dir, '1.9.0'); expect(pick(dir, '1.9.0')).toBeNull(); expect(existsSync(join(dir, '1.10.0.asar'))).toBe(false); expect(await ask()).toBeNull(); });
it('an_update_that_opened_is_opened_again', async () => { await ask(); pick(dir, '1.9.0'); settled(dir, '1.10.0'); expect(pick(dir, '1.9.0')).toBe(join(dir, '1.10.0.asar')); });
it('an_update_older_than_the_installed_app_is_cleared_away', () => { writeFileSync(join(dir, '1.0.0.asar'), 'x'); expect(pick(dir, '1.9.0')).toBeNull(); expect(readdirSync(dir)).toEqual([]); });
it('only_what_changed_is_fetched_and_the_archive_is_whole', async () => {
  const pack = async (name: string, files: Record<string, string>) => { const from = join(dir, name); mkdirSync(join(from, 'dist'), { recursive: true }); for (const [f, v] of Object.entries(files)) writeFileSync(join(from, f), v); await createPackage(from, `${from}.asar`); return readFileSync(`${from}.asar`); };
  const big = 'island '.repeat(60_000), own = join(dir, 'old.asar'); await pack('old', { 'main.cjs': 'one', 'dist/a.bin': big, 'dist/b.js': 'x'.repeat(200_000) }); const next = await pack('next', { 'main.cjs': 'three', 'dist/a0.js': 'new', 'dist/c.bin': big, 'dist/b.js': 'y'.repeat(100_000) }), said = { ...note, sha256: createHash('sha256').update(next).digest('hex'), size: next.length };
  let sent = 0, parts = true; const ranged = (from: string) => look({ base: 'http://x', dir: join(dir, 'kept'), version: '1.9.0', electron: '45.7.0', own: from, get: async (url, init) => { if (url.endsWith('latest.json')) return Response.json(said); const m = /bytes=(\d+)-(\d+)/.exec(init.headers?.Range ?? ''), d = m && parts ? next.subarray(Number(m[1]), Number(m[2]) + 1) : next; sent += d.length; return new Response(new Uint8Array(d), { status: m && parts ? 206 : 200 }); } }), kept = () => { const f = join(dir, 'kept', '1.10.0.asar'), b = readFileSync(f); rmSync(f); return b; };
  expect(await ranged(own)).toEqual({ version: '1.10.0', ready: true }); expect(kept().equals(next)).toBe(true); expect(sent).toBeLessThan(110_000);
  parts = false; await ranged(own); expect(kept().equals(next)).toBe(true); parts = true; writeFileSync(join(dir, 'torn.asar'), 'not an archive at all'); await ranged(join(dir, 'torn.asar')); expect(kept().equals(next)).toBe(true);
});
