import { expect, it } from 'vitest';
import { threat } from '../../src/client/ear.ts';
import { MOBS } from '../../src/sim/data.ts';
import { VOICES } from '../../src/client/voices.ts';

it('test_no_two_cries_overlap_in_the_file', () => { const l = Object.values(VOICES).flat(); for (const [i, [at, secs]] of l.entries()) { expect(secs).toBeGreaterThan(0.1); if (i) expect(at).toBeGreaterThan(l[i - 1]![0] + l[i - 1]![1]); } });
it('test_every_kind_has_more_than_one_cry', () => { for (const [k, l] of Object.entries(VOICES)) expect(l.length, k).toBeGreaterThan(1); });
it('test_a_pony_has_all_its_sounds', () => { for (const k of ['whinny', 'nicker', 'snort', 'hoof', 'gallop']) expect(VOICES[k], k).toBeDefined(); });
it('test_each_beast_that_growls_has_a_voice', () => { for (const k of ['wolf', 'white_wolf', 'bear', 'old_bear', 'boar', 'croc', 'old_croc']) { expect(MOBS[k], k).toBeDefined(); expect(VOICES[threat(k)], k).toBeDefined(); } });
