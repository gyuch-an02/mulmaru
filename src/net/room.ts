// A running game: one world and whoever is in it. The page hosts one for itself when playing alone and the
// server hosts many, so both modes play by exactly the same rules.
import { World, type Command } from '../sim/sim.ts';

export type Send = (text: string) => void;
/** The version of what page and host say to each other. Raise it with every change to messages, rules or land that an older copy cannot follow. */
export const TALK = 41;
/** Why two versions cannot play together, as the guest sees it, or null when they can. A page from before versions knows only 'gone'. */
export const apart = (guest: unknown, host: unknown): 'old' | 'new' | 'gone' | null => (guest === host ? null : typeof guest !== 'number' ? 'gone' : typeof host !== 'number' || guest > host ? 'new' : 'old');
export const TICK_MS = 100;
export const MAX_PLAYERS = 4;
/** A fault in few words, for the screen. */
export const faultOf = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, 200);
export class Room {
  world: World; private seats = new Map<string, Send>(); paused = false;
  constructor(world: World) { this.world = world; }
  get size() { return this.seats.size; }
  /** Seats a player and returns the id, or a reason it cannot be done. */
  enter(key: string, name: string, send: Send, made?: unknown): { id: string } | { why: string } {
    const old = [...this.world.players.values()].find((p) => p.key === key); if (old?.over) return { why: 'over' }; if (old && this.seats.has(old.id)) return { why: 'twice' }; if (this.seats.size >= MAX_PLAYERS) return { why: 'full' };
    const p = this.world.join(key, name, made); this.flush(); this.seats.set(p.id, send); send(JSON.stringify({ e: 'hello', v: TALK, ...this.world.hello(p.id) })); this.world.emit(null, { e: 'came', id: p.id, name: p.name }); return { id: p.id };
  }
  exit(id: string) { if (!this.seats.delete(id)) return; const p = this.world.players.get(id); this.world.leave(id); if (p) this.world.emit(null, { e: 'left', id, name: p.name }); }
  /** Tells everybody here of something that is no part of the game: a save that failed, a fault in the rules. */
  tell(k: 'save' | 'rule', e: unknown) { const text = JSON.stringify({ e: 'trouble', k, why: faultOf(e) }); for (const send of this.seats.values()) send(text); }
  hear(id: string, m: Command) { this.world.act(id, m); this.flush(); }
  private flush() { for (const { to, ev } of this.world.drain()) { const text = JSON.stringify(ev); for (const [id, send] of this.seats) if (to === null || to === id) send(text); } }
  tick(dt: number) { if (!this.seats.size || this.paused) return; this.world.tick(Math.min(dt, 0.5)); this.flush(); for (const [id, send] of this.seats) send(JSON.stringify({ e: 'view', ...this.world.view(id) })); }
}
