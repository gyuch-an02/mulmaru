// What is in season, the appetite kimchi gives, and young radish pulled early. Rules in design/gdd/items-and-crafting.md.
import { beforeEach, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { CROPS, ITEMS, LASTS, MEAL, PICKLED, SEASON } from '../../src/sim/data.ts';
import { BREWS } from '../../src/sim/mix.ts';
import { addsTo, longer, ripeNow, SEASONAL, seasonsOf, type Season } from '../../src/sim/season.ts';
import { seasonAt } from '../../src/sim/weather.ts';
import { World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player; const run = (s: number) => { for (let t = 0; t < s; t += 0.1) w.tick(0.1); };
/** The middle of a season, in hours. */
const mid = (k: Season) => { const all = Array.from({ length: SEASON.year }, (_, d) => d * 24 + 12).filter((h) => seasonAt(h).k === k); return all[all.length >> 1]!; };
const eat = (k: string, hour: number) => { w.hour = hour; p.buffs = {}; p.body.food = 10; p.bag.fill(null); add(p.bag, make(k, 1, hour)); w.act(p.id, { c: 'use', i: 0 }); run(2.5); };
beforeEach(() => { w = new World(7, 'easy', () => 0.5); w.nextEvent = 1e9; w.mobs.clear(); p = w.join('a', '하나'); });

it('test_every_food_in_the_table_exists_and_every_season_has_a_kimchi', () => { for (const k of Object.keys(SEASONAL)) expect(ITEMS[k], k).toBeDefined(); expect(new Set([...PICKLED].map((k) => SEASONAL[k])).size).toBe(4); });
it('test_a_dish_is_in_season_with_any_of_its_materials', () => { expect(seasonsOf('hotpot-fish-radish-chili')).toEqual(['winter']); expect(ripeNow('potato_c', mid('summer'))).toBe(true); expect(ripeNow('potato_c', mid('winter'))).toBe(false); expect(seasonsOf('hotpot-meat-kimchi-0').sort()).toEqual(['spring', 'winter']); expect(seasonsOf('ramen')).toEqual([]); });
it('test_every_season_has_dishes_with_a_good', () => { for (const s of ['spring', 'summer', 'autumn', 'winter'] as const) expect(Object.keys(BREWS).filter((k) => ITEMS[k]!.eat?.buff && seasonsOf(k).includes(s)).length, s).toBeGreaterThan(10); });
it('test_a_good_lasts_half_as_long_again_in_season', () => { const k = 'hotpot-fish-radish-chili'; eat(k, mid('summer')); const plain = p.buffs.hot!; eat(k, mid('winter')); expect(plain).toBeCloseTo(LASTS.hotpot!, 0); expect(p.buffs.hot! / plain).toBeCloseTo(MEAL.season, 1); expect(longer(k, mid('winter'))).toBe(MEAL.season); });
it('test_kimchi_gives_an_appetite_beside_the_good_of_the_dish', () => { eat('kimchi', mid('summer')); expect(p.buffs.zest).toBeGreaterThan(5); eat('bapsang', mid('summer')); expect(p.buffs.fed).toBeGreaterThan(LASTS.bapsang! * MEAL.zest - 1); expect(p.buffs.zest).toBeGreaterThan(5); });
it('test_goods_last_longer_with_an_appetite_and_add_up_with_the_season', () => { const k = 'hotpot-fish-radish-chili'; expect(longer(k, mid('summer'), true)).toBe(MEAL.zest); expect(longer(k, mid('winter'), true)).toBe(MEAL.season + MEAL.zest - 1); expect(longer('bapsang', mid('summer'))).toBe(MEAL.zest); eat('kimchi', mid('summer')); expect(p.buffs.zest).toBeLessThanOrEqual(MEAL.zestLasts); p.bag.fill(null); add(p.bag, make(k, 1, w.hour)); w.act(p.id, { c: 'use', i: 0 }); run(2.5); expect(p.buffs.hot).toBeCloseTo(LASTS.hotpot! * MEAL.zest, 0); });
it('test_radish_pulled_early_is_young_radish', () => { const plot = (n: number) => w.put({ k: 'plot', x: p.x + 1, z: p.z, ry: 0, v: 'radish', n, wet: 0 }), reap = (n: number, young?: boolean) => { const o = plot(n); p.bag.fill(null); w.act(p.id, { c: 'obj', id: o.id, how: 'reap', ...(young ? { young } : {}) } as never); run(4); return o; };
  const from = CROPS.radish!.young!.from; reap(from - 0.1, true); expect(count(p.bag, 'yeolmu')).toBe(0); const o = reap(from + 0.1, true); expect(count(p.bag, 'yeolmu')).toBeGreaterThanOrEqual(5); expect(count(p.bag, 'seed_r')).toBe(1); expect(o.v).toBeUndefined(); reap(from + 0.1); expect(count(p.bag, 'yeolmu')).toBe(0); reap(1); expect(count(p.bag, 'radish')).toBeGreaterThanOrEqual(4); });
it('test_each_reason_for_lasting_longer_is_told_once', () => {
  const k = 'hotpot-fish-radish-chili', b = 'bibim-yeol-gochu-0', why = (q: string, s: Season, zest = false) => addsTo(q, mid(s), zest).map(([w]) => w);
  expect(why(k, 'summer')).toEqual([]); expect(why(k, 'winter')).toEqual(['season']); expect(why(k, 'winter', true)).toEqual(['season', 'before']);
  // kimchi in the food and kimchi eaten before do not add up
  expect(why(b, 'summer', true)).toEqual(['season', 'within']);
});
