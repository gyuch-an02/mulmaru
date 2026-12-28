import { describe, expect, it } from 'vitest';
import { FEEL, feel, Jolt } from '../../src/client/blow.ts';

/** Lets a hit body run for some seconds at 60 pictures a second. */
const run = (j: Jolt, secs: number) => { const at: number[] = []; for (let t = 0; t < secs; t += 1 / 60) at.push(Math.hypot(...j.step(1 / 60))); return at; };

describe('how a blow feels', () => {
  it('a_heavier_blow_stops_shakes_and_throws_more', () => { const a = feel('light', false, false, 1), b = feel('heavy', false, false, 1); expect(b.stop).toBeGreaterThan(a.stop); expect(b.shake).toBeGreaterThan(a.shake); expect(b.push).toBeGreaterThan(a.push); });
  it('never_stands_still_longer_than_the_most', () => { expect(feel('heavy', true, true, 1).stop).toBeLessThanOrEqual(FEEL.most); });
  it('a_large_beast_is_thrown_less', () => { expect(feel('light', false, false, 2).push).toBeLessThan(feel('light', false, false, 1).push); });
});

describe('a body that was hit', () => {
  it('waits_for_the_weapon_then_stands_still_then_is_thrown_back_and_returns', () => {
    const j = new Jolt(0.25); expect(j.still).toBe(true); expect(Math.max(...run(j, 0.1))).toBe(0);
    const f = feel('light', false, false, 1); j.land(f, 0); expect(Math.max(...run(j, f.stop))).toBeLessThanOrEqual(FEEL.shiver); expect(j.still).toBe(false);
    const at = run(j, 1); expect(Math.max(...at)).toBeGreaterThan(f.push * 0.7); expect(at.at(-1)!).toBeLessThan(0.005);
  });
  it('goes_on_when_the_weapon_never_arrives', () => { const j = new Jolt(0.25); run(j, 0.4); expect(j.still).toBe(false); expect(Math.max(...run(j, 0.5))).toBe(0); });
});
