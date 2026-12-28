// Two ways of making one thing stand on two rows, told apart by a picture of what differs.
import { expect, it } from 'vitest';
import { byWhat, makings } from '../../src/client/book.ts';
import { ITEMS, RECIPES } from '../../src/sim/data.ts';

it('test_every_thing_with_several_recipes_shows_a_different_material_on_each_row', () => {
  const known = new Set(Object.keys(ITEMS)), told: Record<string, string[]> = {};
  for (const group of new Set(RECIPES.map((r) => r.group))) { const list = makings({ page: 'make', group, known }), seen: Record<string, string[]> = {};
    for (const x of list) { const by = byWhat(list, x); if (list.filter((q) => q.k === x.k).length > 1) { expect(by, x.k).toBeTruthy(); (seen[x.k] ??= []).push(by!); } else expect(by, x.k).toBeUndefined(); }
    for (const [k, l] of Object.entries(seen)) expect(new Set(l).size, k).toBe(l.length); Object.assign(told, seen); }
  expect(told.water).toEqual(['water_d', 'water_s']); /* the hook of a rod is picked on its page instead */ expect(told.rod).toBeUndefined();
});
