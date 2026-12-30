// The ways of making one thing stand under one name, whatever goes in and however many come out.
import { expect, it } from 'vitest';
import { makings, waysOf } from '../../src/client/book.ts';
import { ITEMS, RECIPES } from '../../src/sim/data.ts';

it('every_thing_with_several_recipes_has_one_row_that_holds_them_all', () => {
  const known = new Set(Object.keys(ITEMS)), ways: Record<string, number> = {};
  for (const group of new Set(RECIPES.map((r) => r.group))) { const list = makings({ page: 'make', group, known }), rows = list.filter((q) => waysOf(list, q)[0] === q);
    expect(new Set(rows.map((x) => `${x.k}${x.mix ?? ''}`)).size).toBe(rows.length); expect(rows.reduce((s, x) => s + waysOf(list, x).length, 0)).toBe(list.length); for (const x of rows) if (!x.mix) ways[x.k] = waysOf(list, x).length; }
  expect(ways.water).toBe(2); expect(ways.fish).toBe(4); expect(ways.lead).toBe(1);
});
