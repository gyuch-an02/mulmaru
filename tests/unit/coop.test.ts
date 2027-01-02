import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { TALK } from '../../src/net/room.ts';
import { attachCoop } from '../../src/net/server.ts';

let http: Server, dir: string, url: string, coop: ReturnType<typeof attachCoop>;
beforeAll(async () => { dir = mkdtempSync(join(tmpdir(), 'coop-')); http = createServer(); coop = attachCoop(http, dir); await new Promise<void>((r) => http.listen(0, '127.0.0.1', r)); url = `ws://127.0.0.1:${(http.address() as AddressInfo).port}/coop`; });
afterAll(() => { http.closeAllConnections(); http.close(); rmSync(dir, { recursive: true, force: true }); });
type Msg = Record<string, any>;
function dial(first: Msg) { const ws = new WebSocket(url), got: Msg[] = [], wait: [(m: Msg) => boolean, (m: Msg) => void][] = []; ws.on('open', () => ws.send(JSON.stringify({ v: TALK, ...first }))); ws.on('message', (t) => { const m = JSON.parse(String(t)); got.push(m); for (const w of [...wait]) if (w[0](m)) { wait.splice(wait.indexOf(w), 1); w[1](m); } }); return { ws, say: (m: unknown) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)), until: (f: (m: Msg) => boolean) => { const had = got.find(f); return had ? Promise.resolve(had) : new Promise<Msg>((r) => wait.push([f, r])); }, got }; }
const is = (e: string) => (m: Msg) => m.e === e;

it('friends_share_one_world_by_code_and_come_back_to_their_own_body', async () => {
  const a = dial({ c: 'host', diff: 'easy', key: 'aaaaaaaaaa', name: '가람' }), room = await a.until(is('room')), hello = await a.until(is('hello')); expect(room.code).toMatch(/^[A-Z]{4}$/); expect(hello.diff).toBe('easy');
  const b = dial({ c: 'enter', code: room.code.toLowerCase(), key: 'bbbbbbbbbb', name: '나래' }), hb = await b.until(is('hello')); expect(hb.seed).toBe(hello.seed); expect(hb.id).not.toBe(hello.id);
  const seen = await a.until((m) => m.e === 'view' && m.pl.length === 1); expect(seen.pl[0].name).toBe('나래'); b.say({ c: 'say', text: '안녕' }); expect((await a.until(is('say'))).text).toBe('안녕');
  b.say('not json'); b.say({ c: 'drop', i: 0 }); await b.until((m) => m.e === 'view' && m.me.bag[0] === null); b.ws.close(); await a.until(is('left'));
  const b2 = dial({ c: 'enter', code: room.code, key: 'bbbbbbbbbb', name: '나래' }), h2 = await b2.until(is('hello')); expect(h2.id).toBe(hb.id); b2.ws.close(); await new Promise((r) => { a.ws.on('close', r); a.ws.close(); }); await expect.poll(() => readdirSync(dir)).toContain(`${room.code}.json`);
  const again = dial({ c: 'enter', code: room.code, key: 'aaaaaaaaaa', name: '가람' }); expect((await again.until(is('hello'))).id).toBe(hello.id); again.ws.close();
}, 20000);
it.each([['none', 'ZZZZ'], ['none', '../..'], ['none', '']])('a_wrong_code_is_refused_%s_%s', async (why, code) => { const c = dial({ c: 'enter', code, key: 'cccccccccc', name: 'x' }); expect((await c.until(is('refused'))).why).toBe(why); c.ws.close(); });
it('a_room_whose_file_is_broken_says_so_and_stays_in_the_list', async () => { writeFileSync(join(dir, 'BRKN.json'), '{"hour":'); const log = vi.spyOn(console, 'error').mockImplementation(() => {}), c = dial({ c: 'enter', code: 'BRKN', key: 'cccccccccc', name: 'x' }); expect((await c.until(is('refused'))).why).toBe('broken'); c.ws.close(); expect(coop.list('cccccccccc').find((r) => r.code === 'BRKN')!.broken).toContain('SyntaxError'); rmSync(join(dir, 'BRKN.json')); log.mockRestore(); });
it('a_fifth_player_is_refused', async () => { const a = dial({ c: 'host', diff: 'normal', key: 'host000000', name: 'a' }), { code } = await a.until(is('room')), all = [a]; for (let i = 0; i < 3; i++) { const c = dial({ c: 'enter', code, key: `guest00000${i}`, name: 'g' }); await c.until(is('hello')); all.push(c); } const five = dial({ c: 'enter', code, key: 'guest000009', name: 'g' }); expect((await five.until(is('refused'))).why).toBe('full'); [...all, five].forEach((c) => c.ws.close()); }, 20000);
it.each([['an_older_guest', TALK - 1, 'old'], ['a_newer_guest', TALK + 1, 'new'], ['a_guest_from_before_versions', null, 'gone']])('%s_is_told_why_it_cannot_join', async (_, v, why) => { const a = dial({ c: 'host', diff: 'normal', key: 'host000001', name: 'a' }), { code } = await a.until(is('room')), b = dial({ c: 'enter', code, key: 'guest00001', name: 'b', v }); expect((await b.until((m) => m.e === 'refused' || m.e === 'hello')).why).toBe(why); [a, b].forEach((c) => c.ws.close()); });
it('a_host_says_its_version_first', async () => { const a = dial({ c: 'host', diff: 'normal', key: 'host000002', name: 'a' }); expect((await a.until(is('hello'))).v).toBe(TALK); a.ws.close(); });
it('the_host_lists_its_rooms_and_deletes_only_an_empty_one', async () => {
  const a = dial({ c: 'host', diff: 'easy', key: 'lister0000', name: '가람' }), { code } = await a.until(is('room')), b = dial({ c: 'enter', code, key: 'lister1111', name: '나래' }); await b.until(is('hello'));
  const one = (key: string) => coop.list(key).find((r) => r.code === code); expect(one('lister0000')).toMatchObject({ day: 1, diff: 'easy', with: ['나래'], mine: true }); expect(one('stranger00')).toMatchObject({ with: ['가람', '나래'], mine: false });
  expect(coop.drop(code)).toBe(false); expect(coop.drop('../x')).toBe(false); expect(coop.has(code)).toBe(true); a.ws.close(); b.ws.close(); await expect.poll(() => coop.drop(code)).toBe(true); expect(coop.has(code)).toBe(false); expect(one('lister0000')).toBeUndefined();
});
