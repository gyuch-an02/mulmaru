// How finely the picture is drawn: three levels to choose from, and the pacer that shrinks the 3D picture while the graphics card cannot keep up.
import { clamp } from '../sim/rng.ts';

export type LevelId = 'low' | 'mid' | 'high';
/** `scale`: size of the 3D picture against the screen; `least`: how small the pacer may make it; `shadow`: side of the shadow map; `ao`: shade between things; `grass`: how far apart it stands. */
export const LEVELS: Record<LevelId, { name: string; scale: number; least: number; shadow: number; ao: boolean; grass: number }> = {
  low: { name: '낮음', scale: 0.65, least: 0.4, shadow: 1024, ao: false, grass: 1.35 },
  mid: { name: '보통', scale: 0.8, least: 0.5, shadow: 2048, ao: true, grass: 1.12 },
  high: { name: '높음', scale: 1, least: 0.6, shadow: 3072, ao: true, grass: 1 },
};
/** True for graphics built into the processor, as far as the card names itself: those begin at the lowest level. Intel's cards of their own are the `hpg` ones; AMD gives both kinds the same names, so there the pacer finds out. */
export const builtIn = (card: { vendor?: string; architecture?: string } | undefined): boolean => !!card && /^intel/i.test(card.vendor ?? '') && !/hpg/i.test(card.architecture ?? '');
/** The next level, round and round. */
export const nextLevel = (l: LevelId): LevelId => (({ low: 'mid', mid: 'high', high: 'low' }) as const)[l];
/** The level below, or the same at the bottom. */
export const lower = (l: LevelId): LevelId => (l === 'high' ? 'mid' : 'low');
/** The level in what was saved, also by the old switch that knew only low or not. */
export const readLevel = (s: { level?: unknown; low?: unknown }): LevelId => (typeof s.level === 'string' && Object.hasOwn(LEVELS, s.level) ? (s.level as LevelId) : s.low === true ? 'low' : 'high');

/** Seconds looked at together; ms a picture may take before it is slow, and what is aimed for; the steps in size; how much faster a smaller picture must be to be worth it; seconds of calm before trying a larger one, seconds of rest when size does not help, the most either grows to, and seconds at the smallest size before a lower level is worth it. */
export const PACE = { window: 0.75, slow: 18.4, aim: 16, step: 0.05, gain: 0.04, calm: 5, rest: 30, most: 120, down: 5 };

/** Watches how long pictures take and sets the size of the 3D picture, 1 being the whole of what the level allows. */
export class Pacer {
  scale = 1; private times: number[] = []; private sum = 0; private good = 0; private calm = PACE.calm; private rest = 0; private pause = PACE.rest; private from: { scale: number; ms: number } | null = null; private rose = false; private low = 0;
  constructor(private least: number) {}
  /** The smallest picture is still too slow: only a lower level helps now. */
  get beaten() { return this.low >= PACE.down; }
  /** One more picture, `dt` seconds after the last. */
  push(dt: number) {
    this.times.push(dt * 1000); this.sum += dt; if (this.sum < PACE.window || this.times.length < 5) return;
    /* The worst tenth is left out: a hitch says nothing about the card. */ const all = this.times.sort((a, b) => a - b), kept = all.slice(0, Math.ceil(all.length * 0.9)), ms = kept.reduce((s, v) => s + v, 0) / kept.length, secs = this.sum, { from, rose } = this; this.times = []; this.sum = 0; this.from = null; this.rose = false; this.rest = Math.max(0, this.rest - secs); this.low = ms > PACE.slow && this.scale <= this.least ? this.low + secs : 0;
    if (ms <= PACE.slow) { this.good += secs; if (rose) { this.calm = PACE.calm; /* it went well, so the next step need not wait */ this.good = this.calm; } if (this.scale < 1 && this.good >= this.calm) { this.good = 0; this.rose = true; this.size(this.scale + PACE.step); } return; }
    this.good = 0; if (rose) { this.calm = Math.min(PACE.most, this.calm * 2); this.size(this.scale - PACE.step); return; }
    if (from && ms > from.ms * (1 - PACE.gain)) { this.size(from.scale); this.rest = this.pause; this.pause = Math.min(PACE.most, this.pause * 2); return; }
    if (this.rest > 0 || this.scale <= this.least) return; this.calm = PACE.calm; this.from = { scale: this.scale, ms }; this.size(Math.min(this.scale - PACE.step, this.scale * Math.max(0.8, Math.sqrt(PACE.aim / ms))));
  }
  private size(v: number) { this.scale = clamp(Math.round(v / PACE.step) * PACE.step, this.least, 1); }
}
