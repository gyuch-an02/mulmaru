// Rice, what was put by, and a table. Rules in design/gdd/items-and-crafting.md.
import { expect, it } from 'vitest';
import { DISHES, GOODS, ITEMS, LASTS, MEAL, RECIPES, WORTH } from '../../src/sim/data.ts';
import { ABOUT } from '../../src/client/about.ts';
import { drawn } from '../../src/client/icons.ts';
import { add, count, make } from '../../src/sim/bag.ts';
import { BREWS, nameOf } from '../../src/sim/mix.ts';
import { rng } from '../../src/sim/rng.ts';
import { World } from '../../src/sim/sim.ts';

const table = (...p: string[]) => nameOf('bapsang', ['bap', ...p]), of = (...p: string[]) => ITEMS[table(...p)]!, all = Object.entries(BREWS).filter(([, b]) => b.mix === 'bapsang');
it('test_a_table_fills_more_than_what_lies_on_it', () => { for (const [k, { r }] of all) expect(ITEMS[k]!.eat!.food!, k).toBeGreaterThan(Math.min(99, Object.entries(r.in).reduce((s, [q, n]) => s + ITEMS[q]!.eat!.food! * n, 0))); expect(ITEMS.bapsang!.eat!.food!).toBeGreaterThan(ITEMS.bibim!.eat!.food!); });
it('test_its_good_lasts_longest_and_the_side_dish_decides_it', () => { expect(LASTS.bapsang).toBe(Math.max(...Object.values(LASTS))); expect(of('kimchi', '0', '0').eat!.buff).toEqual([GOODS.bap, LASTS.bapsang]); expect(of('kimchi', '0', '0').eat!.zest).toBe(MEAL.zestLasts); expect(of('fish_c', '0', '0').eat!.buff![0]).toBe(GOODS.bap); expect(of('fish_c', 'namul', '0').eat!.buff![0]).toBe('brisk'); expect(of('namul', 'kimchi', 'dong').eat!.buff![0]).toBe('brisk'); expect(of('fish_c', 'kimchi', 'dong').cures).toContain('poison'); });
it('test_old_kimchi_and_any_greens_serve_as_side_dishes', () => { expect(count([make('kimchi_o', 1, 0)], 'kimchi')).toBe(1); for (const k of ['namul', ...Object.keys(BREWS).filter((q) => BREWS[q]!.mix === 'namul')]) expect(count([make(k, 1, 0)], 'namul'), k).toBe(1); });
it('test_it_is_laid_without_fire_or_tools', () => {
  const w = new World(7, 'easy', rng(3)), p = w.join('tablelaid1', '밥상이'); w.nextEvent = 1e9; p.skill = { ...p.skill, cook: 1e6 }; for (const k of ['bap', 'kimchi_o', 'fish_c', 'dong']) add(p.bag, make(k, 1, w.hour), w.hour); const k = table('fish_c', 'kimchi', 'dong'); w.act(p.id, { c: 'craft', k }); for (let t = 0; t < 120; t++) { w.mobs.clear(); w.tick(0.1); } expect(count(p.bag, k)).toBe(1); for (const q of ['bap', 'kimchi', 'fish_c', 'dong']) expect(count(p.bag, q), q).toBe(0);
});
it('test_names_read_well', () => { expect(ITEMS.bapsang!.name).toBe('김치 밥상'); expect(of('fish_c', 'kimchi', 'dong').name).toBe('생선구이 김치 동치미 밥상'); expect(of('kkak', 'kkak', '0').name).toBe('깍두기 밥상'); });
it('test_it_has_words_a_picture_and_a_price', () => { expect(ABOUT.bapsang).toBeTruthy(); expect(drawn('bapsang')).toBe(true); expect(WORTH.bapsang!).toBeGreaterThanOrEqual(WORTH.bap! + WORTH.kimchi!); expect(DISHES.bapsang).toBe(DISHES.bap); expect(RECIPES.find((r) => r.out === 'bapsang')!.at).toBeUndefined(); });
