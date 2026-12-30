// The two isles beyond the old edge of the sea. Rules in design/gdd/outer-isles.md.
import { describe, expect, it } from 'vitest';
import { ISLES } from '../../src/sim/data.ts';
import { deepAt } from '../../src/sim/deep.ts';
import { landOf } from '../../src/sim/land.ts';
import { seaAt } from '../../src/sim/weather.ts';

describe.each([1, 7, 42])('the isles of island %i', (seed) => {
  const l = landOf(seed), reef = ISLES.find((q) => q.id === 'reef')!, fallow = ISLES.find((q) => q.id === 'fallow')!;
  /** The deepest water of the best way along the bar, in metres, with the sea this high. */
  const wade = (sea: number) => { let worst = -1; for (let z = reef.bar!.z; z < reef.z; z += 4) { let best = 99; for (let x = reef.x - 60; x < reef.x + 100; x += 3) best = Math.min(best, l.depth(x, z, sea)); worst = Math.max(worst, best); } return worst; };
  const seas = Array.from({ length: 24 * 4 }, (_, i) => seaAt(24 + i / 4)), low = Math.min(...seas), high = Math.max(...seas);
  it('the_bar_is_walked_at_low_water_and_not_at_high', () => { expect(wade(low)).toBeLessThan(0.3); expect(wade(high)).toBeGreaterThan(0.6); });
  it('only_a_canoe_comes_to_the_farm', () => { let deep = 99; for (let z = fallow.z - 200; z < fallow.z + 200; z += 20) { let most = 0; for (let x = fallow.x; x < -900; x += 5) most = Math.max(most, l.depth(x, z, low)); deep = Math.min(deep, most); } expect(deep).toBeGreaterThan(2); });
  it('each_is_dry_land_of_its_own_with_things_to_take', () => { for (const q of [reef, fallow]) { expect(l.regionAt(q.x, q.z).id).toBe(q.id); expect(l.at(q.x, q.z)).toBeGreaterThan(1.45); expect(l.propsNear(q.x, q.z, q.r).length).toBeGreaterThan(10); expect(deepAt(q.x, q.z)).toBeNull(); } const farm = l.places.find((p) => p.id === 'farm')!; expect(Math.hypot(farm.x - fallow.x, farm.z - fallow.z)).toBeLessThan(fallow.r); expect(l.propsNear(fallow.x, fallow.z, fallow.r).some((p) => p.kind === 'apple')).toBe(true); });
  it('neither_goes_under_in_a_great_tide', () => { let most = 0; for (let h = 100; h < 700; h += 0.5) most = Math.max(most, seaAt(h)); for (const q of [reef, fallow]) expect(l.at(q.x, q.z)).toBeGreaterThan(most); });
});
