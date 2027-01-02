// The page's end of the line: the same interface whether the world runs here or on a server.
import type { Made } from '../sim/person.ts';
import { World, type Command, type Event } from '../sim/sim.ts';
import { dayOf, keepAlone, keepRoom, newKey, type Saved } from './isles.ts';
import { apart, Room, TALK, TICK_MS } from './room.ts';

/** What the Windows app offers the page; a browser has none of it. */
export interface Desktop { /** opens this computer to friends and tells its addresses */ open(): Promise<string[]>; /** looks for a room on the home network */ find(code: string): Promise<string | null>; /** the rooms this computer keeps; `key` tells which person is one's own */ rooms(key: string): Promise<Saved[]>; /** deletes a room kept here; false while someone is in it */ drop(code: string): Promise<boolean>; /** fills the screen, or goes back to a window */ full(): void; /** picture sizes that fit this screen, in pixels */ sizes(): Promise<[number, number][]>; /** gives the window one of them, by its width */ size(width: number): void; quit(): void; /** closes the app and opens it again */ again?(): void; /** the start failed: opens the app again by another way to the graphics card, if that was it and one is left */ another?(why: string): Promise<'again' | 'none' | 'other'>; /** by which way to the graphics card the app runs, 0 being the usual one, and why the ways before it failed */ way?(): Promise<{ way: number; why: string } | null>; /** opens the app again by the usual way */ usual?(): void; /** a newer version, once it is here; `ready` when a restart opens it */ fresh(): Promise<{ version: string; ready: boolean } | null>; /** restarts into it, or opens its page */ renew(): void }
export const desktop = (globalThis as { desktop?: Desktop }).desktop;
const ADDRESS = /^[a-z0-9.-]{1,80}(:\d{1,5})?$/i, PORT = 47322;
/** `host:port` from what a player typed, or an empty string. */
export function addressOf(text: string): string { const t = text.trim(); return ADDRESS.test(t) ? (t.includes(':') ? t : `${t}:${PORT}`) : ''; }
export interface Link { send(m: Command): void; close(): void; pause?(on: boolean): void; readonly solo: boolean; room: string; /** this computer's addresses on its own network, for when a code alone finds nothing */ where?: string[] }
export type Hear = (ev: Event) => void;
const KEY = 'mulmaru.key', SAVE_MS = 10_000;
/** How long somebody who was in a room goes on trying to get back in, and the longest pause between two tries. */
export const BACK = { ms: 10 * 60_000, every: 3000 };

/** A private random name for this browser, so a player gets their own body back. */
export function myKey(): string { let k = localStorage.getItem(KEY); if (!k) { k = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem(KEY, k); } return k; }
/** Goes on with the island saved under `key`, or begins a new one beside the others. */
export function playAlone(how: { key: string } | { diff: string; seed: number; made?: Made }, hear: Hear): Link {
  const SAVE = 'key' in how ? how.key : newKey(), made = 'key' in how ? undefined : how.made, world = 'key' in how ? World.load(localStorage.getItem(SAVE)!) : new World(how.seed, how.diff), room = new Room(world); let on = true, then = performance.now();
  const keep = () => { if ([...world.players.values()].some((p) => p.over)) { localStorage.removeItem(SAVE); return; } try { keepAlone(SAVE, world.save()); } catch (e) { console.error('the island could not be saved', e); if (on) room.tell('save', e); else /* told over the title, which comes next */ sessionStorage.setItem('mulmaru.why', 'unsaved'); } };
  /** A fault in the rules is told on the screen: the island goes on, but not as if nothing had happened. */
  const dare = (f: () => void) => { try { f(); } catch (e) { console.error('the island stumbled', e); room.tell('rule', e); } };
  const got = room.enter('solo', '나', (t) => { if (on) hear(JSON.parse(t) as Event); }, made), id = 'id' in got ? got.id : '';
  const beat = setInterval(() => { const now = performance.now(), dt = (now - then) / 1000; then = now; dare(() => room.tick(dt)); }, TICK_MS), save = setInterval(keep, SAVE_MS); addEventListener('pagehide', keep);
  const link: Link & { world: World } = { solo: true, room: '', world, send: (m) => { if (on && !room.paused) dare(() => room.hear(id, m)); }, pause: (p) => { room.paused = p; if (p) keep(); }, close: () => { on = false; clearInterval(beat); clearInterval(save); removeEventListener('pagehide', keep); keep(); } }; return link;
}
export function playTogether(how: { code: string; at?: string; /** where to look when the home network has no such room */ last?: string } | { diff: string }, name: string, hear: Hear, made?: Made): Link {
  let shut = false, tries = 0, /** when the line was lost, or 0 */ lost = 0, ws: WebSocket | null = null, at = 'at' in how ? addressOf(how.at ?? '') : '', typed = at, been = false, about = {}; let kept = 0; const others = new Set<string>(); const link: Link = { solo: false, room: 'code' in how ? how.code.toUpperCase() : '', send: (m) => { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); }, close: () => { shut = true; ws?.close(); } };
  const dial = () => { if (shut) return; const w = (ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${at || location.host}/coop`));
    w.onopen = () => { w.send(JSON.stringify(link.room ? { c: 'enter', v: TALK, code: link.room, key: myKey(), name, made } : { c: 'host', v: TALK, diff: 'diff' in how ? how.diff : 'normal', key: myKey(), name, made })); };
    w.onmessage = (m) => { const ev = JSON.parse(String(m.data)) as Event; if (shut) return; /* A host from before versions lets anyone in, so the page has to look for itself. */ const why = ev.e === 'hello' && apart(TALK, ev.v); if (why) { link.close(); hear({ e: 'refused', why }); return; } if (ev.e === 'room') { link.room = String(ev.code); tries = lost = 0; been = true; } /* the host may still hold the seat of the line that broke */ if (ev.e === 'refused' && been && (ev.why === 'twice' || ev.why === 'none' || ev.why === 'busy')) { w.close(); return; } if (ev.e === 'refused') shut = true; if (ev.e === 'hello') about = { diff: String(ev.diff), seed: Number(ev.seed), lay: Number(ev.lay) }; if (ev.e === 'view') { for (const q of ev.pl as { name: string }[]) others.add(q.name); if (link.room && Date.now() - kept > SAVE_MS) { kept = Date.now(); keepRoom(link.room, { ...about, day: dayOf(Number(ev.hour)), at: kept, ...(others.size ? { with: [...others] } : {}), ...(typed ? { host: typed } : {}) }); } } hear(ev); };
    w.onclose = () => { if (shut) return; lost ||= Date.now(); tries++; if (!link.room || (been ? Date.now() - lost > BACK.ms : tries > 12)) { shut = true; hear({ e: 'refused', why: 'gone' }); return; } hear({ e: 'line', on: false }); setTimeout(again, Math.min(BACK.every, 400 * tries)); }; };
  /* the host may come back at another address */ const again = () => { if (desktop && !typed && been && 'code' in how) void desktop.find(link.room).catch(() => null).then((a) => { at = a ?? at; dial(); }); else dial(); };
  // In the app a room code is enough at home: the app looks for the computer that has it.
  if (desktop && 'diff' in how) void desktop.open().then((a) => { link.where = a; }, (e: unknown) => { link.where = []; hear({ e: 'trouble', k: 'lan', why: String(e) }); }).finally(dial); else if (desktop && !at) void desktop.find(link.room).then((a) => { if (shut) return; const last = 'last' in how ? addressOf(how.last ?? '') : ''; if (a || last) { at = a ?? last; dial(); } else { shut = true; hear({ e: 'refused', why: 'far' }); } }); else dial(); return link;
}
