// Walking after a friend without a hand on the keys: along the way the friend really went, since what they passed can be passed.
import type { Spot } from '../sim/walk.ts';

/** Metres and seconds of following: how near is near enough and when to set off again, when to run, how the trail is kept, and what counts as being stuck. */
export const FOLLOW = { near: 2.2, off: 3.4, run: 8, calm: 4, rest: 12, step: 1, keep: 900, cut: 1.8, watch: 0.6, moved: 0.3, aside: 1.2, tries: 8, free: 3, /** nearer than this one goes softly when the friend does */ hush: 20 };
export interface Ahead extends Spot { id: string; pose: string }
/** Which way to go, a length of one, and whether to run; nothing while standing by the friend. */
export interface Way extends Spot { run: boolean }

export class Follower {
  /** Who is followed, or nobody. */ who = '';
  private trails = new Map<string, Spot[]>(); private at = 0; private walks = false; private runs = false; private seen = { x: 0, z: 0, t: 0 }; private hung = { x: 0, z: 0 }; private side = 0; private tries = 0;
  /** Keeps the way everybody went, whether they are followed or not. */
  mark(all: readonly Ahead[]) { for (const p of all) { let l = this.trails.get(p.id); if (!l) this.trails.set(p.id, l = []); const e = l.at(-1); if (e && Math.hypot(p.x - e.x, p.z - e.z) < FOLLOW.step) continue; l.push({ x: p.x, z: p.z }); if (l.length > FOLLOW.keep) { l.shift(); if (p.id === this.who) this.at = Math.max(0, this.at - 1); } } for (const id of this.trails.keys()) if (!all.some((p) => p.id === id)) this.trails.delete(id); }
  /** Sets off after somebody, from the nearest point of their trail. */
  start(id: string, me: Spot, t: number) { this.who = id; this.walks = true; this.runs = false; this.side = this.tries = 0; this.seen = { x: me.x, z: me.z, t }; const l = this.trails.get(id) ?? []; this.at = l.reduce((b, p, i) => (Math.hypot(p.x - me.x, p.z - me.z) <= Math.hypot(l[b]!.x - me.x, l[b]!.z - me.z) ? i : b), 0); }
  stop() { this.who = ''; }
  /** Standing still on purpose is not being stuck. */
  rest(t: number) { this.seen.t = t; }
  /** Where to go now. `apart` tells whether a wall stands between two spots; 'stuck' when there is no way on. */
  way(me: Spot, p: Ahead, t: number, rest: number, apart: (a: Spot, b: Spot) => boolean): Way | 'stuck' | null {
    const gap = Math.hypot(p.x - me.x, p.z - me.z); if (gap < (this.walks ? FOLLOW.near : FOLLOW.off) && !apart(me, p)) { this.walks = this.runs = false; this.side = this.tries = 0; this.seen = { x: me.x, z: me.z, t }; return null; } this.walks = true;
    // The latest point within reach is next, so the friend's loops are cut short.
    const l = this.trails.get(p.id) ?? []; for (let i = l.length - 1; i >= this.at; i--) if (Math.hypot(l[i]!.x - me.x, l[i]!.z - me.z) < FOLLOW.cut && !apart(me, l[i]!)) { this.at = i + 1; break; }
    const to = l[this.at] ?? p, far = Math.hypot(to.x - me.x, to.z - me.z) || 1;
    if (t - this.seen.t > FOLLOW.watch) { const went = Math.hypot(me.x - this.seen.x, me.z - this.seen.z); if (went < FOLLOW.moved) { if (!this.tries) this.hung = { x: me.x, z: me.z }; if (++this.tries > FOLLOW.tries) return 'stuck'; this.side = this.tries % 2 ? FOLLOW.aside : -FOLLOW.aside; } else { this.side = 0; if (this.tries && Math.hypot(me.x - this.hung.x, me.z - this.hung.z) > FOLLOW.free) this.tries = 0; } this.seen = { x: me.x, z: me.z, t }; }
    this.runs = rest > FOLLOW.rest && (gap > FOLLOW.run || (gap > FOLLOW.calm && (this.runs || p.pose === 'run'))); const a = Math.atan2(to.x - me.x, to.z - me.z) + this.side; return far < 0.05 ? null : { x: Math.sin(a), z: Math.cos(a), run: this.runs };
  }
}
