// A fault of the graphics card is told with what is missing and in the card's own words.
import { expect, it } from 'vitest';
import { detour, refusal } from '../../src/client/trouble.ts';
it('test_a_refusal_names_what_is_missing_and_why', () => { const t = refusal(['ground', 'ground', 'MeshStandardNodeMaterial'], 'too many'); expect(t.told).toContain('땅, 그 밖의 1곳'); expect(t.why).toBe('too many'); });
it('test_another_way_is_told_with_its_reason_or_that_none_is_known', () => { expect(detour(2, '꺼짐', () => {}).why).toBe('꺼짐'); expect(detour(2, '', () => {}).why).not.toBe(''); });
