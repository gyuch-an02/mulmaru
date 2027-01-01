// The good of dishes. Rules in design/gdd/items-and-crafting.md.
import { describe, expect, it } from 'vitest';
import { GOODS, ITEMS, LASTS, MEAL, RECIPES, SECONDS_PER_HOUR, type Buff } from '../../src/sim/data.ts';
import { BREWS } from '../../src/sim/mix.ts';
import { rng } from '../../src/sim/rng.ts';
import { World } from '../../src/sim/sim.ts';

const eat = (k: string) => ITEMS[k]!.eat!, dishes = Object.entries(BREWS).filter(([, b]) => LASTS[b.mix]);
/** What each need does in an hour with this good and without any. */
const hour = (good?: Buff) => {
  const w = new World(7, 'normal', rng(3)), p = w.join('a', '하나'); w.nextEvent = 1e9; p.body = { warm: 90, food: 80, water: 80, rest: 80, hp: 50 }; if (good) p.buffs[good] = 9;
  for (let t = 0; t < SECONDS_PER_HOUR; t += 0.1) { w.mobs.clear(); p.body.warm = 90; w.tick(0.1); } return p.body;
};
describe('the good of a dish', () => {
  it('is_that_of_the_last_seat_which_has_any', () => { for (const [k, b] of dishes) { const last = [...b.parts].reverse().find((q) => GOODS[q]); expect(eat(k).buff?.[0], k).toBe(last ? GOODS[last] : b.mix === 'ramen' ? 'hot' : b.mix === 'bibim' || b.mix === 'gimbap' ? 'fed' : undefined); } });
  it('lasts_by_the_way_of_cooking_and_longer_with_salt', () => { for (const [k, b] of dishes) if (eat(k).buff) expect(eat(k).buff![1], k).toBe(LASTS[b.mix]! + (b.parts.includes('salt') ? MEAL.salt : 0)); });
  it('common_meat_and_fish_only_fill', () => { for (const k of ['meat', 'fish', 'crab', 'razor', 'octopus', 'egg', 'mushroom']) expect(GOODS[k], k).toBeUndefined(); for (const k of ['meat_c', 'fish_c', 'snapper_c', 'potato_c']) expect(eat(k).buff, k).toBeUndefined(); });
  it('a_dish_fills_no_less_than_its_materials_one_by_one', () => {
    const one = (k: string) => (['water', 'fat'].includes(k) ? 0 : ITEMS[RECIPES.find((r) => r.at === 'fire' && !r.mix && Object.keys(r.in).length === 1 && r.in[k] === 1)?.out ?? k]!.eat?.food ?? 0);
    for (const [k, b] of dishes) if (b.mix !== 'jerky') expect(eat(k).food!, k).toBeGreaterThanOrEqual(Math.min(100, Math.floor(Object.entries(b.r.in).reduce((s, [q, n]) => s + one(q) * n, 0) / (b.r.n ?? 1))));
  });
  it('each_good_does_what_it_says', () => {
    const none = hour(), fed = hour('fed'), quench = hour('quench'), mend = hour('mend'); expect(fed.food).toBeGreaterThan(none.food + 1); expect(fed.rest).toBeGreaterThan(none.rest + 0.3);
    expect(quench.water).toBeGreaterThan(none.water + 0.4); expect(mend.hp - 50).toBeCloseTo((none.hp - 50) * MEAL.mend, 1); expect(quench.food).toBeCloseTo(none.food, 5);
  });
});
