import { describe, expect, it } from 'vitest';
import { compose, moodOf, Score, TUNES, TURN, type Cue, type Mood } from '../../src/client/music.ts';
import { sideOf } from '../../src/client/ear.ts';
import { rng } from '../../src/sim/rng.ts';

/** Runs the score in steps of a tenth of a second; gives the cues with their times. */
const run = (s: Score, from: number, to: number, want: Mood) => { const out: (Cue & { now: number })[] = []; for (let t = from; t < to; t += 0.1) { const c = s.step(want, t); if (c) out.push({ ...c, now: t }); } return out; };
const calm = { danger: false, storm: false };
describe('mood of the moment', () => {
  it('test_mood_danger_over_storm_over_hour', () => { expect(moodOf({ danger: true, storm: true, hour: 12 })).toBe('danger'); expect(moodOf({ danger: false, storm: true, hour: 12 })).toBe('storm'); });
  it('test_mood_follows_the_clock_on_any_day', () => { expect([3, 6, 12, 22, 30, 36].map((hour) => moodOf({ ...calm, hour }))).toEqual(['night', 'dawn', 'day', 'night', 'dawn', 'day']); });
});
describe('a piece', () => {
  it('test_compose_fills_every_bar_within_reach_of_the_ear', () => { for (const m of Object.keys(TUNES) as Mood[]) for (let seed = 1; seed < 40; seed++) { const p = compose(m, rng(seed)); expect(p).toHaveLength(TUNES[m].bars); for (const n of p.flat()) { expect(n.at + n.len).toBeLessThanOrEqual(4.5); expect(n.hz).toBeGreaterThan(35); expect(n.hz).toBeLessThanOrEqual(1100); expect(n.vol).toBeLessThan(0.25); } } });
});
describe('the score', () => {
  it('test_score_danger_begins_at_once_and_does_not_stop', () => { const s = new Score(rng(3)); run(s, 0, 20, 'day'); const c = run(s, 20, 60, 'danger'); expect(c[0]).toMatchObject({ fade: TURN.startle }); const bars = c.filter((q) => q.bar); expect(bars[0]!.now).toBeLessThan(20.2); for (let i = 1; i < bars.length; i++) expect(bars[i]!.at! - bars[i - 1]!.at!).toBeCloseTo((60 / TUNES.danger.bpm) * 4, 3); });
  it('test_score_danger_lingers_then_quiet', () => { const s = new Score(rng(3)); run(s, 0, 30, 'danger'); const c = run(s, 30, 80, 'night'), fade = c.find((q) => q.fade)!; expect(fade.now - 30).toBeGreaterThan(TURN.linger - 0.3); expect(c.find((q) => q.bar && q.now > fade.now)!.now - fade.now).toBeGreaterThan(TURN.after - 1); });
  it('test_score_day_piece_ends_before_night_begins', () => { const s = new Score(rng(5)); run(s, 0, 20, 'day'); expect(run(s, 20, 30, 'night').some((c) => c.fade)).toBe(false); });
  it('test_score_rests_between_pieces', () => { const b = run(new Score(rng(9)), 0, 400, 'day').filter((c) => c.bar), gaps = b.slice(1).map((c, i) => c.at! - b[i]!.at!); expect(Math.max(...gaps)).toBeGreaterThan(TUNES.day.rest[0]); });
  it('test_score_after_a_hidden_window_does_not_catch_up', () => { const s = new Score(rng(2)); run(s, 0, 20, 'day'); expect(run(s, 500, 501, 'day').filter((c) => c.bar).length).toBeLessThan(2); });
});
describe('side of a sound', () => {
  it('test_side_turns_with_the_camera', () => { expect(sideOf(20, 0, 0)).toBeGreaterThan(0.6); expect(sideOf(-20, 0, 0)).toBeLessThan(-0.6); expect(sideOf(20, 0, Math.PI)).toBeLessThan(-0.6); expect(Math.abs(sideOf(0, 20, 0))).toBeLessThan(0.01); });
  it('test_side_at_the_feet_is_in_the_middle', () => { expect(sideOf(0, 0, 1)).toBe(0); expect(Math.abs(sideOf(0.5, 0, 0))).toBeLessThan(0.1); });
});
