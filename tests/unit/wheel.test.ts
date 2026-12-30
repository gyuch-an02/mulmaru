import { describe, expect, it } from 'vitest';
import { inside, make } from '../../src/sim/bag.ts';
import { ITEMS } from '../../src/sim/data.ts';
import { doing, sortWheel, wedgeOf } from '../../src/client/wheel.ts';

describe('the quick wheel', () => {
  it('puts_things_where_they_are_used_and_leaves_materials_out', () => { expect(['rifle', 'iron_axe', 'lantern', 'can', 'water', 'bandage', 'stone', 'coat'].map((k) => wedgeOf(ITEMS[k]!))).toEqual(['arms', 'tool', 'fire', 'food', 'drink', 'care', '', '']); });
  it('a_waterskin_with_water_in_it_is_drunk_from', () => { const skin = { ...make('waterskin', 1, 0), w: 'water', v: 2 }; expect(sortWheel([skin], 0).drink).toEqual([0]); expect(doing(inside(skin))).toBe('마시기'); expect(doing(ITEMS.axe ?? ITEMS.iron_axe!)).toBe('손에 들기'); });
  it('shows_each_kind_once_with_spoiled_food_last', () => { const bag = [make('fish_c', 1, 0), null, make('can', 2, 0), make('can', 1, 0)], late = bag[0]!.t! + 1; expect(sortWheel(bag, late).food).toEqual([2, 0]); });
});
