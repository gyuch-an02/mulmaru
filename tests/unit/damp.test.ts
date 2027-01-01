import { describe, expect, it } from 'vitest';
import { DAMP } from '../../src/sim/data.ts';
import { dampAt, type Weather } from '../../src/sim/weather.ts';

const NOON = 24 * 10 + 12;
const of = (rain: number, wind = 0.25): Weather => ({ kind: rain ? 'rain' : 'clear', cloud: rain ? 1 : 0.1, rain, fog: 0, wind, chill: 0 });
/** Rain from `from` until `to`, clear before and after. */
const shower = (from: number, to: number, wind?: number) => (h: number) => of(h >= from && h < to ? 0.6 : 0, wind);

describe('how wet the land lies', () => {
  it('is dry under a clear sky', () => expect(dampAt(1, NOON, () => of(0))).toEqual({ wet: 0, pools: 0 }));
  it('soaks within an hour, and the hollows fill later', () => { const d = dampAt(1, NOON, shower(NOON - 1, NOON)); expect(d.wet).toBe(1); expect(d.pools).toBeGreaterThan(0.3); expect(d.pools).toBeLessThan(0.8); });
  it('stays wet when the rain stops, then dries, the puddles last', () => {
    const sky = shower(NOON - 6, NOON), soon = dampAt(1, NOON + 1, sky), later = dampAt(1, NOON + 5, sky);
    expect(soon.wet).toBeGreaterThan(0.6); expect(later.wet).toBeLessThan(soon.wet); expect(later.pools).toBeGreaterThan(later.wet); expect(dampAt(1, NOON + DAMP.back, sky)).toEqual({ wet: 0, pools: 0 });
  });
  it('dries faster in the wind', () => expect(dampAt(1, NOON + 2, shower(NOON - 6, NOON, 0.9)).wet).toBeLessThan(dampAt(1, NOON + 2, shower(NOON - 6, NOON, 0)).wet));
  it('never jumps from one minute to the next, in real weather', () => { for (let h = 300; h < 420; h += 1 / 20) { const a = dampAt(11, h), b = dampAt(11, h + 1 / 20); expect(Math.abs(a.wet - b.wet)).toBeLessThan(0.16); expect(Math.abs(a.pools - b.pools)).toBeLessThan(0.06); } });
});
