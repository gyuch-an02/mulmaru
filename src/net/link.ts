// The page's end of the line: the same interface whether the world runs here or on a server.
import { World, type Command, type Event } from '../sim/sim.ts';
import { Room, TICK_MS } from './room.ts';

export interface Link { send(m: Command): void; close(): void; pause?(on: boolean): void; readonly solo: boolean; room: string }
export type Hear = (ev: Event) => void;
const SAVE = 'mulmaru.save', KEY = 'mulmaru.key', SAVE_MS = 10_000;

/** A private random name for this browser, so a player gets their own body back. */
export function myKey(): string { let k = localStorage.getItem(KEY); if (!k) { k = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem(KEY, k); } return k; }
export const hasSave = () => localStorage.getItem(SAVE) !== null;
/** Day and difficulty of the saved game, for the title screen. */
export function savedGame(): { day: number; diff: string; seed: number } | null { try { const d = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as { hour: number; diff: string; seed: number } | null; return d && { day: Math.floor(d.hour / 24) + 1, diff: d.diff, seed: d.seed }; } catch { return null; } }

export function playAlone(diff: string | null, hear: Hear, seed = Math.floor(Math.random() * 2 ** 31)): Link {
  const world = diff === null ? World.load(localStorage.getItem(SAVE)!) : new World(seed, diff), room = new Room(world); let on = true, then = performance.now();
  const keep = () => { if ([...world.players.values()].some((p) => p.over)) { localStorage.removeItem(SAVE); return; } try { localStorage.setItem(SAVE, world.save()); } catch (e) { console.warn('저장하지 못했어요', e); } };
  const got = room.enter('solo', '나', (t) => { if (on) hear(JSON.parse(t) as Event); }), id = 'id' in got ? got.id : '';
  const beat = setInterval(() => { const now = performance.now(), dt = (now - then) / 1000; then = now; room.tick(dt); }, TICK_MS), save = setInterval(keep, SAVE_MS); addEventListener('pagehide', keep);
  const link: Link & { world: World } = { solo: true, room: '', world, send: (m) => { if (on && !room.paused) room.hear(id, m); }, pause: (p) => { room.paused = p; if (p) keep(); }, close: () => { on = false; clearInterval(beat); clearInterval(save); removeEventListener('pagehide', keep); keep(); } }; return link;
}
export function playTogether(how: { code: string } | { diff: string }, name: string, hear: Hear): Link {
  let shut = false, tries = 0, ws: WebSocket; const link: Link = { solo: false, room: 'code' in how ? how.code.toUpperCase() : '', send: (m) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); }, close: () => { shut = true; ws.close(); } };
  const dial = () => { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/coop`);
    ws.onopen = () => { ws.send(JSON.stringify(link.room ? { c: 'enter', code: link.room, key: myKey(), name } : { c: 'host', diff: 'diff' in how ? how.diff : 'normal', key: myKey(), name })); };
    ws.onmessage = (m) => { const ev = JSON.parse(String(m.data)) as Event; if (ev.e === 'room') { link.room = String(ev.code); tries = 0; } if (ev.e === 'refused') shut = true; hear(ev); };
    ws.onclose = () => { if (shut) return; if (!link.room || ++tries > 12) { shut = true; hear({ e: 'refused', why: 'gone' }); return; } hear({ e: 'line', on: false }); setTimeout(dial, Math.min(5000, 400 * tries)); }; };
  dial(); return link;
}
