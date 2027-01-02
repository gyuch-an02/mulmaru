// Co-op host. It rides on Vite's own web server, so `npm run dev` and `npm run coop` serve the game and its rooms
// on one port. Rooms are kept in saves/ and come back when someone enters the code again.
import { randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { join } from 'node:path';
import { WebSocketServer } from 'ws';
import { World, type Command } from '../sim/sim.ts';
import { dayOf, type Saved } from './isles.ts';
import { apart, faultOf, Room, TALK, TICK_MS } from './room.ts';

const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ', SAVE_EVERY = 30_000, MAX_ROOMS = 20, MESSAGES_PER_SECOND = 80;
export const CODE = /^[B-DF-HJ-NP-TV-XZ]{4}$/;
/** Hosts rooms on a web server. `has` knows a room that is open or saved; `list` tells about every one, seen by the player with that key; `drop` deletes one nobody is in; `stop` saves everything and lets everyone go. */
export function attachCoop(http: Server, dir = 'saves'): { has(code: string): boolean; list(key: string): Saved[]; drop(code: string): boolean; stop(): void } {
  const rooms = new Map<string, Room>(), file = (code: string) => join(dir, `${code}.json`), wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  const save = (code: string, r: Room) => { try { mkdirSync(dir, { recursive: true }); writeFileSync(`${file(code)}.tmp`, r.world.save()); renameSync(`${file(code)}.tmp`, file(code)); } catch (e) { console.error(`[coop] could not save ${code}:`, e); r.tell('save', e); } };
  /** The room with this code, or why there is none. */
  const open = (code: string): Room | 'none' | 'busy' | 'broken' => { const had = rooms.get(code); if (had) return had; if (!existsSync(file(code))) return 'none'; if (rooms.size >= MAX_ROOMS) return 'busy'; try { const r = new Room(World.load(readFileSync(file(code), 'utf8'))); rooms.set(code, r); return r; } catch (e) { console.error(`[coop] could not load ${code}:`, e); return 'broken'; } };
  http.on('upgrade', (req, socket, head) => { if (new URL(req.url ?? '/', 'http://x').pathname === '/coop') wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req)); });
  wss.on('connection', (ws) => {
    let code = '', id = '', budget = MESSAGES_PER_SECOND, last = Date.now(); const say = (t: string) => { if (ws.readyState === ws.OPEN) ws.send(t); };
    ws.on('message', (raw) => {
      const now = Date.now(); budget = Math.min(MESSAGES_PER_SECOND, budget + ((now - last) / 1000) * MESSAGES_PER_SECOND); last = now; if (--budget < 0) return;
      let m: Command; try { m = JSON.parse(String(raw)) as Command; } catch { return; } if (!m || typeof m !== 'object') return;
      try {
        if (id) { rooms.get(code)?.hear(id, m); return; } const key = String(m.key ?? '').slice(0, 64), name = String(m.name ?? ''); if (key.length < 8 || (m.c !== 'host' && m.c !== 'enter')) return; const why = apart(m.v, TALK); if (why) return say(JSON.stringify({ e: 'refused', why }));
        if (m.c === 'host') { if (rooms.size >= MAX_ROOMS) return say('{"e":"refused","why":"busy"}'); do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code) || existsSync(file(code))); rooms.set(code, new Room(new World(randomInt(1, 2 ** 31), String(m.diff)))); }
        else { code = String(m.code ?? '').toUpperCase(); const r = CODE.test(code) ? open(code) : 'none'; if (typeof r === 'string') { code = ''; return say(JSON.stringify({ e: 'refused', why: r })); } }
        const got = rooms.get(code)!.enter(key, name, say, m.made); if ('why' in got) return say(JSON.stringify({ e: 'refused', why: got.why })); id = got.id; say(JSON.stringify({ e: 'room', code })); save(code, rooms.get(code)!);
      } catch (e) { console.error('[coop] message failed:', e); rooms.get(code)?.tell('rule', e); }
    });
    ws.on('error', () => ws.terminate());
    ws.on('close', () => { const r = rooms.get(code); if (!r || !id) return; r.exit(id); if (!r.size) { save(code, r); rooms.delete(code); } });
  });
  let then = performance.now(); const beat = setInterval(() => { const now = performance.now(), dt = (now - then) / 1000; then = now; for (const [code, r] of rooms) try { r.tick(dt); } catch (e) { console.error(`[coop] ${code} failed to tick:`, e); r.tell('rule', e); } }, TICK_MS), keep = setInterval(() => { for (const [code, r] of rooms) save(code, r); }, SAVE_EVERY);
  const stop = () => { clearInterval(beat); clearInterval(keep); for (const [code, r] of rooms) save(code, r); for (const ws of wss.clients) ws.terminate(); wss.close(); }; http.on('close', stop);
  const list = (key: string): Saved[] => { for (const [code, r] of rooms) save(code, r); if (!existsSync(dir)) return []; return readdirSync(dir).filter((f) => f.endsWith('.json') && CODE.test(f.slice(0, -5))).flatMap((f) => { try { const d = JSON.parse(readFileSync(join(dir, f), 'utf8')) as { hour: number; diff: string; players: { key: string; name: string }[] }; return [{ code: f.slice(0, -5), day: dayOf(d.hour), diff: d.diff, at: statSync(join(dir, f)).mtimeMs, with: d.players.filter((p) => p.key !== key).map((p) => p.name), mine: d.players.some((p) => p.key === key) }]; } catch (e) { console.error(`[coop] could not read ${f}:`, e); return [{ code: f.slice(0, -5), day: 0, diff: '', at: 0, with: [], mine: true, broken: faultOf(e) }]; } }); };
  const drop = (code: string) => { if (!CODE.test(code) || rooms.has(code)) return false; rmSync(file(code), { force: true }); return true; };
  return { list, drop, has: (code) => CODE.test(code) && (rooms.has(code) || existsSync(file(code))), stop };
}
