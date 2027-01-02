import { expect, it } from 'vitest';
import { mews, purrs, threat } from '../../src/client/ear.ts';
import { MOBS } from '../../src/sim/data.ts';
import { CATS } from '../../src/client/cats.ts';
import { VOICES } from '../../src/client/voices.ts';

it('test_no_two_cries_overlap_in_the_file', () => { for (const file of [VOICES, CATS]) { const l = Object.values(file).flat(); for (const [i, [at, secs]] of l.entries()) { expect(secs).toBeGreaterThan(0.1); if (i) expect(at).toBeGreaterThan(l[i - 1]![0] + l[i - 1]![1]); } } });
it('test_every_kind_has_more_than_one_cry', () => { for (const [k, l] of Object.entries({ ...VOICES, ...CATS })) expect(l.length, k).toBeGreaterThan(1); });
it('test_a_pony_has_all_its_sounds', () => { for (const k of ['whinny', 'nicker', 'snort', 'hoof', 'gallop']) expect(VOICES[k], k).toBeDefined(); });
it('test_each_beast_that_growls_has_a_voice', () => { for (const k of ['wolf', 'white_wolf', 'bear', 'old_bear', 'boar', 'croc', 'old_croc']) { expect(MOBS[k], k).toBeDefined(); expect(VOICES[threat(k)], k).toBeDefined(); } });
it('test_no_cat_cry_hides_another_beasts', () => { for (const k of Object.keys(CATS)) expect(VOICES[k], k).toBeUndefined(); });
it('test_a_cat_mews_at_ease_only', () => { expect(mews('sit', 10)).toBe(true); for (const m of ['run', 'dash', 'carry', 'stalk', 'eat', 'curl']) expect(mews(m, 3), m).toBe(false); expect(mews('sit', 60)).toBe(false); });
it('test_a_cat_purrs_beside_one_who_keeps_quiet', () => { expect(purrs('curl', 2, true)).toBe(true); expect(purrs('curl', 2, false)).toBe(false); expect(purrs('curl', 5, true)).toBe(false); expect(purrs('run', 2, true)).toBe(false); });
