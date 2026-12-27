import { describe, expect, it } from 'vitest';
import { makings, isIn, spare } from '../../src/client/book.ts';
import { shapeOf } from '../../src/client/gfx/wares.ts';
import { DOG, DRYING, ITEMS, RECIPES } from '../../src/sim/data.ts';

describe('food', () => {
  it('dries meat and fish into different things', () => {
    expect(DRYING.fish!.to).not.toBe(DRYING.meat!.to); expect(ITEMS[DRYING.fish!.to]!.name).toBe('말린 생선'); expect(DOG.likes[DRYING.fish!.to]).toBeGreaterThan(0);
    for (const k of ['meat', 'fish']) expect(RECIPES.some((r) => r.out === DRYING[k]!.to && r.in[k])).toBe(true);
  });
  it('shows what both feeds and heals under both headings', () => {
    const known = new Set(['tea', 'bandage', 'jerky']), under = (group: string) => makings({ page: 'make', group, known }).map((x) => x.k);
    expect(under('food')).toContain('tea'); expect(under('care')).toContain('tea'); expect(under('food')).not.toContain('bandage'); expect(under('care')).not.toContain('jerky');
    expect(isIn('tea', 'food') && isIn('tea', 'care')).toBe(true); expect(isIn('bandage', 'food')).toBe(false);
  });
  it('has a shape to photograph for every item', () => { for (const k of Object.keys(ITEMS)) expect(() => shapeOf(k), k).not.toThrow(/'make'/); }); // people's own parts come from a file
  it('does not count what a making under way is using', () => {
    const frame = RECIPES.find((r) => r.out === 'frame')!, bag = [{ k: 'stick', n: 20 }, { k: 'rope', n: 7 }, { k: 'cloth', n: 3 }];
    expect(spare(bag, [], frame.in)).toBe(1); expect(spare(bag, [frame], frame.in)).toBe(0);
  });
});
