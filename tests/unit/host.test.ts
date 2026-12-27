import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { addressOf } from '../../src/net/link.ts';
import { TALK } from '../../src/net/room.ts';
import { startHost, welcome, type Host } from '../../src/desktop/host.ts';

// Two apps on one computer, kept to 127.0.0.1 so that nothing opens to the network.
const LAN = 47911; let dir: string, a: Host, b: Host;
beforeAll(async () => { dir = mkdtempSync(join(tmpdir(), 'host-')); mkdirSync(join(dir, 'pages')); writeFileSync(join(dir, 'pages', 'index.html'), '<h1>island</h1>'); writeFileSync(join(dir, 'secret.txt'), 'no'); const at = (n: string) => startHost({ pages: join(dir, 'pages'), saves: join(dir, n), port: 0, lanPort: LAN, bind: '127.0.0.1' }); a = await at('a'); b = await at('b'); });
afterAll(async () => { await a.close(); await b.close(); rmSync(dir, { recursive: true, force: true }); });
const dial = (at: string, first: object, origin?: string) => new Promise<{ ws: WebSocket; seen: Record<string, unknown>[]; until(e: string): Promise<Record<string, unknown>> }>((ok, no) => { const ws = new WebSocket(`ws://${at}/coop`, { origin }), seen: Record<string, unknown>[] = []; ws.on('message', (m) => seen.push(JSON.parse(String(m)))); ws.on('error', no); ws.on('open', () => { ws.send(JSON.stringify(first)); ok({ ws, seen, until: async (e) => { for (let i = 0; i < 300; i++) { const h = seen.find((q) => q.e === e); if (h) return h; await new Promise((r) => setTimeout(r, 10)); } throw new Error(`no ${e}`); } }); }); });

it('serves_the_page_and_nothing_outside_it', async () => {
  expect(await (await fetch(a.url)).text()).toContain('island'); for (const p of ['..%2fsecret.txt', '%2e%2e/secret.txt', '..%5csecret.txt', 'missing.js']) expect((await fetch(a.url + p)).status).toBe(404);
});
it('a_friend_finds_the_room_by_its_code_and_the_room_is_saved_on_closing', async () => {
  await a.openLan(); const me = await dial(new URL(a.url).host, { c: 'host', v: TALK, diff: 'normal', key: 'aaaaaaaaaa', name: '가람' }), code = String((await me.until('room')).code);
  const at = await b.find(code.toLowerCase()); expect(at).toBe(`127.0.0.1:${LAN}`); const you = await dial(at!, { c: 'enter', v: TALK, code, key: 'bbbbbbbbbb', name: '나래' }, 'http://127.0.0.1:47321'); expect((await you.until('hello')).seed).toBe((await me.until('hello')).seed);
  expect(await b.find('ZZZZ')).toBeNull(); expect(await b.find('../x')).toBeNull(); await expect(dial(at!, {}, 'https://example.com')).rejects.toThrow();
  await a.close(); expect(readdirSync(join(dir, 'a'))).toContain(`${code}.json`);
}, 15000);
it('only_the_game_itself_may_talk_to_the_server', () => { expect(welcome('http://127.0.0.1:47321', '10.0.0.2:47322')).toBe(true); expect(welcome('http://10.0.0.2:47322', '10.0.0.2:47322')).toBe(true); expect(welcome('https://evil.test', '127.0.0.1:47321')).toBe(false); expect(welcome('null', '127.0.0.1:47321')).toBe(false); });
it('reads_the_address_a_player_types', () => { expect(addressOf(' 10.0.0.2 ')).toBe('10.0.0.2:47322'); expect(addressOf('a.example:9000')).toBe('a.example:9000'); expect(addressOf('x/y')).toBe(''); expect(addressOf('')).toBe(''); });
