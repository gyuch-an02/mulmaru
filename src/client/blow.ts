// How a blow of one's own feels: for a blink the arm and the beast stand still where they met, then the beast is thrown back. Only the one who struck sees it.
import { clamp } from '../sim/rng.ts';

/** `from`: how much of the swing a drawn-back arm has done already; `lands`: where in the swing the weapon meets the body, 0 to 1. */
export const SWING = { from: 0.2, lands: 0.44 };
/** `stop`: seconds both stand still; `shake`: of the view, 0 to 1; `push`: metres the body is thrown back in the picture, for a body of size 1. `most` is the longest stop. */
export const FEEL = {
  light: { stop: 0.055, shake: 0.12, push: 0.14 }, heavy: { stop: 0.09, shake: 0.32, push: 0.28 }, shot: { stop: 0.075, shake: 0.16, push: 0.34 },
  crit: { stop: 0.035, shake: 0.22, push: 0.08 }, kill: { stop: 0.03, shake: 0.1, push: 0 }, most: 0.14, shiver: 0.022, back: 7,
};
export interface Feel { stop: number; shake: number; push: number }
/** What a hit does to the picture. */
export function feel(kind: 'light' | 'heavy' | 'shot', crit: boolean, kill: boolean, size: number): Feel {
  const o = { ...FEEL[kind] }; for (const more of [crit && FEEL.crit, kill && FEEL.kill]) if (more) { o.stop += more.stop; o.shake += more.shake; o.push += more.push; }
  return { stop: Math.min(FEEL.most, o.stop), shake: Math.min(1, o.shake), push: o.push / Math.max(0.6, size) };
}

/** A body that was hit: it waits for the weapon, shivers while everything stands still, then is thrown back and returns. */
export class Jolt {
  private left = 0; private gone = 0; private push = 0; private way = 0; /** Seconds the body's own clock runs behind. */ lag = 0;
  /** `waits`: seconds until the weapon arrives, at most; the body holds its pose till then. */
  constructor(public waits: number) {}
  land(f: Feel, way: number) { this.waits = 0; this.left = f.stop; this.gone = 0; this.push = f.push; this.way = way; }
  /** The body stands still. */
  get still() { return this.waits > 0 || this.left > 0; }
  /** Lets time pass and tells how far the body is off its place, sideways as [x, z]. */
  step(dt: number): [number, number] {
    if (this.waits > 0) { this.waits -= dt; this.lag += dt; return [0, 0]; }
    if (this.left > 0) { this.left -= dt; this.lag += dt; const s = Math.sin(this.left * 190) * FEEL.shiver; return [Math.cos(this.way) * s, -Math.sin(this.way) * s]; }
    this.gone += dt; const out = clamp(this.gone / 0.05), k = this.push * out * Math.exp(-Math.max(0, this.gone - 0.05) * FEEL.back); return [Math.sin(this.way) * k, Math.cos(this.way) * k];
  }
}
