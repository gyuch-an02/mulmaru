import { describe, expect, it } from 'vitest';
import { cadence, foot, keys, leg, paw } from '../../src/client/gfx/gait.ts';

describe('running on four legs', () => {
  it('paw_slides_back_evenly_on_the_ground_and_returns_through_the_air_without_a_jump', () => { const duty = 0.3; expect(paw(0, duty).z).toBeCloseTo(1); expect(paw(0.15, duty)).toEqual({ z: 0, y: 0 }); for (let u = 0; u < 1; u += 0.01) { const a = paw(u, duty), b = paw(u + 0.01, duty); expect(Math.abs(a.z - b.z)).toBeLessThan(0.15); expect(a.y).toBeGreaterThanOrEqual(0); } });
});

describe('walking', () => {
  it('leg_reachable_point_puts_the_ankle_there', () => {
    for (const [z, y] of [[0.3, -0.75], [-0.4, -0.6], [0, -0.82], [0.5, -0.3]] as const) {
      const [h, k] = leg(z, y, 0.42, 0.41), at = { z: -0.42 * Math.sin(h) - 0.41 * Math.sin(h + k), y: -0.42 * Math.cos(h) - 0.41 * Math.cos(h + k) };
      expect(at.z).toBeCloseTo(z, 4); expect(at.y).toBeCloseTo(y, 4); expect(k).toBeGreaterThan(0);
    }
  });
  it('leg_point_too_far_stretches_without_breaking', () => { const [h, k] = leg(2, -2, 0.42, 0.41); expect(Number.isFinite(h + k)).toBe(true); expect(k).toBeLessThan(0.2); });
  it('foot_on_the_ground_moves_back_as_fast_as_the_body_goes_forward', () => {
    const speed = 3.4, duty = 0.5, reach = 0.8, hz = cadence(speed, duty, reach), dt = 0.01, a = foot(0.1, duty), b = foot(0.1 + hz * dt, duty);
    expect(a.down && b.down).toBe(true); expect((a.along - b.along) * reach / 2 / dt).toBeCloseTo(speed, 5);
  });
  it('foot_cycle_joins_up', () => { const a = foot(0.99999, 0.5), b = foot(0, 0.5); expect(a.along).toBeCloseTo(b.along, 3); expect(a.up).toBeCloseTo(0, 2); });
  it('keys_hit_every_row', () => { const rows = [[0, 1, 5], [0.6, 3, 9], [1, 1, 5]]; expect(keys(0, rows)).toEqual([1, 5]); expect(keys(0.6, rows)).toEqual([3, 9]); expect(keys(1, rows)).toEqual([1, 5]); });
});
