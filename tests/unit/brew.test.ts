import { describe, expect, it } from 'vitest';
import { BREW } from '../../src/sim/data.ts';
import { brewAt, weatherAt, type Weather } from '../../src/sim/weather.ts';

const NOON = 24 * 10 + 12;
const of = (rain: number): Weather => ({ kind: rain ? 'rain' : 'cloud', cloud: 1, rain, fog: 0, wind: 0.25, chill: 0 });
/** Cloud without rain, then rain of this strength from `from` on. */
const rainFrom = (from: number, much = 0.6) => (h: number) => of(h >= from ? much : 0);

describe('dark clouds before the rain', () => {
  it('do not come for cloud that brings no rain', () => expect(brewAt(1, NOON, () => of(0))).toBe(0));
  it('are not there yet long before it', () => expect(brewAt(1, NOON, rainFrom(NOON + BREW.lead + 1))).toBe(0));
  it('gather step by step until it falls', () => {
    const seen = [2.5, 1.5, 0.5, 0].map((ahead) => brewAt(1, NOON, rainFrom(NOON + ahead)));
    expect(seen[0]).toBeGreaterThan(0.1); for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThan(seen[i - 1]);
  });
  it('are darker for a storm', () => expect(brewAt(1, NOON, rainFrom(NOON, 1))).toBeGreaterThan(brewAt(1, NOON, rainFrom(NOON, 0.5))));
  it('stand in the sky an hour ahead of every rain, and never come for nothing, in real weather', () => {
    let rains = 0; for (let h = 300; h < 1500; h += 0.25) {
      const now = weatherAt(11, h).rain, before = weatherAt(11, h - 0.25).rain; if (now > 0.3 && before <= 0.3) { rains++; expect(brewAt(11, h - 1)).toBeGreaterThan(0.4); }
      if (brewAt(11, h) > 0) { let wet = false; for (let l = 0; l <= BREW.lead; l += BREW.step) wet ||= weatherAt(11, h + l).rain > 0; expect(wet).toBe(true); }
    }
    expect(rains).toBeGreaterThan(5);
  });
  it('never jump from one minute to the next, in real weather', () => { for (let h = 300; h < 420; h += 1 / 20) expect(Math.abs(brewAt(11, h + 1 / 20) - brewAt(11, h))).toBeLessThan(0.15); });
});
