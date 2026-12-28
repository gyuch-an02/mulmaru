import { describe, expect, it } from 'vitest';
import { pick } from '../../src/client/pick.ts';

const box = { key: 'box', s: 1.5, off: 9 }, stone = { key: 'stone', s: 1.3, off: 9 }, friend = { key: 'friend', s: -0.4, off: 9, shy: 6 }, dog = { key: 'dog', s: -0.6, off: 9, shy: 8 };
describe('what the hands turn to', () => {
  it('a friend and the dog do not stand in the way of things', () => { expect(pick([dog, friend, box])?.key).toBe('box'); expect(pick([dog, friend])?.key).toBe('friend'); expect(pick([dog])?.key).toBe('dog'); expect(pick([])).toBeNull(); });
  it('what the mouse lies on comes before all, whoever it is', () => { expect(pick([stone, box, { ...friend, off: 0.4 }])?.key).toBe('friend'); expect(pick([{ ...stone, off: 0.8 }, { ...box, off: 0.2 }])?.key).toBe('box'); });
  it('does not flicker between two that are as near', () => { expect(pick([box, stone], 'box')?.key).toBe('box'); expect(pick([{ ...box, s: 2 }, stone], 'box')?.key).toBe('stone'); });
});
