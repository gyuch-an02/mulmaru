// The arithmetic of walking: where a foot is in its cycle, how two bones reach a point, and keyed poses.
import { clamp, lerp } from '../../sim/rng.ts';

const smooth = (k: number) => k * k * (3 - 2 * k), frac = (x: number) => x - Math.floor(x);

/** One foot at `u` (0 to 1) of its cycle. `along` runs from 1 (reaching forward) to -1 (pushing off) at an even pace while the foot is down, so it does not slide; `up` is 0 on the ground and 1 at the top of the swing; `heel` grows as the heel peels off. */
export function foot(u: number, duty: number): { along: number; up: number; heel: number; down: boolean } {
  const p = frac(u); if (p < duty) { const k = p / duty; return { along: 1 - 2 * k, up: 0, heel: smooth(clamp((k - 0.6) / 0.4)), down: true }; }
  const k = (p - duty) / (1 - duty); return { along: lerp(-1, 1, smooth(k)), up: Math.sin(Math.PI * Math.pow(k, 0.8)), heel: 1 - smooth(clamp(k * 1.6)), down: false };
}
/** Cycles a second at which a planted foot keeps up with the ground. `reach` is how far the body travels while one foot is down. */
export const cadence = (speed: number, duty: number, reach: number) => speed * duty / Math.max(reach, 1e-3);

/** Hip and knee angles that put an ankle `z` ahead of and `y` above the hip (y is negative below it). Forward is a negative hip angle; a bent knee is positive. */
export function leg(z: number, y: number, thigh: number, shin: number): [hip: number, knee: number] {
  const d = clamp(Math.hypot(z, y), Math.abs(thigh - shin) + 0.02, thigh + shin - 0.002), a = Math.acos(clamp((thigh * thigh + d * d - shin * shin) / (2 * thigh * d), -1, 1)), k = Math.acos(clamp((thigh * thigh + shin * shin - d * d) / (2 * thigh * shin), -1, 1)); return [Math.atan2(-z, -y) - a, Math.PI - k];
}

/** Where a paw is in one stride of a gallop. `z` runs from 1 to -1 while it is down, reaches past both in the air, and folds under the belly between; `y` is its height, 0 on the ground to 1. */
export function paw(u: number, duty: number): { z: number; y: number } {
  const p = frac(u); if (p < duty) return { z: 1 - 2 * p / duty, y: 0 }; const k = (p - duty) / (1 - duty); return { z: lerp(-1, 1, smooth(k)) - 0.55 * Math.sin(2 * Math.PI * k), y: Math.sin(Math.PI * k) ** 1.3 };
}

/** A row of numbers eased between rows; the first number of each row is its time, 0 to 1. */
export function keys(p: number, rows: readonly (readonly number[])[]): number[] {
  let i = 0; while (i < rows.length - 2 && p >= rows[i + 1]![0]!) i++; const a = rows[i]!, b = rows[i + 1]!, k = smooth(clamp((p - a[0]!) / Math.max(1e-6, b[0]! - a[0]!))); return a.slice(1).map((v, j) => lerp(v, b[j + 1]!, k));
}
/** A slow glance: rests, moves to a new side, rests again. -1 to 1. */
export const glance = (t: number, seed: number) => { const s = t / 3.4 + seed, n = Math.floor(s), at = (i: number) => { const r = frac(Math.sin((i + seed) * 91.7) * 4375.5); return r < 0.35 ? 0 : (r - 0.675) / 0.325; }; return lerp(at(n), at(n + 1), smooth(clamp((s - n) * 4))); };
