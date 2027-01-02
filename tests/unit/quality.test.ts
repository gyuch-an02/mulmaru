import { describe, expect, it } from 'vitest';
import { builtIn, LEVELS, lower, PACE, Pacer, readLevel } from '../../src/client/quality.ts';

/** Plays for some seconds on a card that needs `fixed` ms plus `area` ms at full size, on a screen of `hz`. */
function play(p: Pacer, secs: number, fixed: number, area: number, hz = 60) { let changes = 0; for (let t = 0; t < secs;) { const need = fixed + area * p.scale ** 2, ms = Math.max(1000 / hz, need), was = p.scale; p.push(ms / 1000); if (p.scale !== was) changes++; t += ms / 1000; } return changes; }

describe('the size of the picture', () => {
  it('stays_whole_on_a_fast_card', () => { const p = new Pacer(0.5); expect(play(p, 60, 4, 8)).toBe(0); expect(p.scale).toBe(1); });
  it('shrinks_on_a_slow_card_until_it_runs_smoothly_and_settles', () => { const p = new Pacer(0.5); play(p, 20, 4, 22); expect(4 + 22 * p.scale ** 2).toBeLessThan(PACE.slow); expect(p.scale).toBeGreaterThan(0.6); expect(play(p, 120, 4, 22)).toBeLessThan(12); });
  it('never_goes_under_the_least_size', () => { const p = new Pacer(0.6); play(p, 30, 4, 200); expect(p.scale).toBeCloseTo(0.6); });
  it('comes_back_when_the_scene_grows_light', () => { const p = new Pacer(0.5); play(p, 20, 4, 30); expect(p.scale).toBeLessThan(0.8); play(p, 120, 4, 6); expect(p.scale).toBe(1); });
  it('gives_the_size_back_when_the_card_is_not_what_is_slow', () => { const p = new Pacer(0.5); play(p, 10, 30, 0); expect(p.scale).toBe(1); });
  it('is_not_fooled_by_a_slower_screen', () => { const p = new Pacer(0.5); play(p, 30, 4, 4, 50); expect(p.scale).toBe(1); });
  it('is_beaten_only_when_the_smallest_picture_stays_slow', () => { const p = new Pacer(0.6); play(p, 3, 4, 200); expect(p.beaten).toBe(false); play(p, 12, 4, 200); expect(p.beaten).toBe(true); play(p, 2, 4, 6); expect(p.beaten).toBe(false); });
  it('is_not_beaten_when_the_card_is_not_what_is_slow', () => { const p = new Pacer(0.5); for (let i = 0; i < 60; i++) { play(p, 1, 30, 0); expect(p.beaten).toBe(false); } });
  it('forgives_a_single_hitch', () => { const p = new Pacer(0.5); play(p, 5, 4, 8); p.push(0.1); play(p, 5, 4, 8); expect(p.scale).toBe(1); });
});

describe('the level that was saved', () => {
  it('goes_down_one_at_a_time_and_stops_at_low', () => { expect([lower('high'), lower('mid'), lower('low')]).toEqual(['mid', 'low', 'low']); });
  it('keeps_the_choice_of_the_old_switch', () => { expect([readLevel({ low: true }), readLevel({ low: false }), readLevel({ level: 'mid', low: true }), readLevel({ level: 'nonsense' })]).toEqual(['low', 'high', 'mid', 'high']); });
  it('high_is_the_whole_picture', () => { expect([LEVELS.high.scale, LEVELS.high.ao, LEVELS.high.grass]).toEqual([1, true, 1]); });
});
it('test_only_graphics_inside_the_processor_begin_at_the_lowest_level', () => { expect(builtIn({ vendor: 'intel', architecture: 'xe-lpg' })).toBe(true); expect(builtIn({ vendor: 'intel', architecture: 'gen-12lp' })).toBe(true); for (const c of [undefined, {}, { vendor: 'nvidia', architecture: 'turing' }, { vendor: 'intel', architecture: 'xe-hpg' }]) expect(builtIn(c)).toBe(false); });
