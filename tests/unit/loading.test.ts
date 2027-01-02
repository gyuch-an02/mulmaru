// The bar on the loading screen: its parts follow each other without a gap, by what this machine took last time.
import { expect, it } from 'vitest';
import { span, STEPS, timesIn, type Step } from '../../src/client/loading.ts';
const ALL = Object.keys(STEPS) as Step[];
it('test_the_parts_fill_the_bar_one_after_another', () => { for (const t of [{}, { shaders: 60 }, { files: 0 }]) { let at = 0; for (const s of ALL) { const [a, b] = span(s, t); expect(a).toBeCloseTo(at); expect(b).toBeGreaterThan(a); at = b; } expect(at).toBeCloseTo(1); } });
it('test_a_part_that_took_long_gets_more_of_the_bar', () => { const w = (t: object) => { const [a, b] = span('shaders', t); return b - a; }; expect(w({ shaders: 60 })).toBeGreaterThan(w({})); });
it('test_only_sound_times_are_read', () => { expect(timesIn(null)).toBeNull(); expect(timesIn('{broken')).toBeNull(); expect(timesIn('{"files":2,"island":"x","shaders":-1,"other":3}')).toEqual({ files: 2 }); });
