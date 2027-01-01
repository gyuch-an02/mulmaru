// Dried croaker, laver, bean curd and honey. Rules in design/gdd/items-and-crafting.md.
import { beforeEach, expect, it } from 'vitest';
import { BUILDS, DRYING, FISH, ITEMS, PROPS, RECIPES, SEASON, WORTH } from '../../src/sim/data.ts';
import { ABOUT } from '../../src/client/about.ts';
import { drawn } from '../../src/client/icons.ts';
import { add, count, make } from '../../src/sim/bag.ts';
import { BEES, hum, torn } from '../../src/sim/bees.ts';
import { biting } from '../../src/sim/dex.ts';
import { BREWS, nameOf } from '../../src/sim/mix.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';
import { seasonAt } from '../../src/sim/weather.ts';

let w: World, p: Player;
beforeEach(() => { w = new World(7, 'easy', rng(3)); p = w.join('larderkey1', '꿀이'); w.nextEvent = 1e9; p.skill = { ...p.skill, cook: 1e6 }; });
const during = (k: string) => { for (let h = 12; h < SEASON.year * 24; h += 24) if (seasonAt(h).k === k) return h; throw new Error(k); };
const run = (secs: number) => { for (let t = 0; t < secs * 10; t++) { w.mobs.clear(); w.tick(0.1); } };
const calm = { kind: 'clear' } as const, gale = { kind: 'storm' } as const;
const put = (o: Partial<Obj> & { k: string }) => w.put({ x: p.x + 1, z: p.z, ry: 0, ...o } as never) as Obj;

it('test_croakers_come_in_spring_only', () => { for (const s of ['spring', 'summer', 'autumn', 'winter']) expect(biting('sea', 'coast', during(s)).some(([k]) => k === 'jogi'), s).toBe(s === 'spring'); });
it('test_a_croaker_is_salted_then_hung_and_keeps_longer_than_any_dried_fish', () => {
  add(p.bag, make('jogi', 2, w.hour), w.hour); add(p.bag, make('salt', 1, w.hour), w.hour); w.act(p.id, { c: 'craft', i: RECIPES.findIndex((r) => r.out === 'jogi_s') }); run(12); expect(count(p.bag, 'jogi_s')).toBe(2); expect(count(p.bag, 'jogi')).toBe(0);
  const o = put({ k: 'rack' }); w.act(p.id, { c: 'obj', id: o.id, how: 'hang', k: 'jogi_s' }); expect([o.hold, o.n]).toEqual(['jogi_s', 2]); w.hour = o.due! + 0.1; w.act(p.id, { c: 'obj', id: o.id, how: 'take' }); expect(count(p.bag, 'gulbi')).toBe(2); expect(ITEMS.gulbi!.keeps!).toBeGreaterThan(ITEMS.fish_d!.keeps!);
});
it('test_laver_is_picked_from_the_rocks_in_winter_and_six_sheets_dry_at_once', () => { const b = PROPS.shell!.hand!.bears!; expect(b.in).toBe('winter'); expect(b.gives.map((g) => g[0])).toContain('gim_r'); expect(PROPS.shell!.hand!.gives.map((g) => g[0])).not.toContain('gim_r'); expect(DRYING.gim_r).toMatchObject({ to: 'gim', many: 6 }); });
it('test_rolls_need_no_fire_weigh_less_than_a_table_and_take_their_good_from_the_filling', () => {
  const of = (...q: string[]) => ITEMS[nameOf('gimbap', q)]!; expect(RECIPES.find((r) => r.out === 'gimbap')!.at).toBeUndefined(); expect(of('kimchi', '0').name).toBe('김치 김밥'); expect(of('egg_c', 'namul').name).toBe('달걀 나물 김밥'); expect(of('fish_c', 'namul').eat!.buff![0]).toBe('brisk'); expect(of('fish_c', '0').eat!.buff![0]).toBe('fed');
  for (const k of Object.keys(BREWS).filter((q) => BREWS[q]!.mix === 'gimbap')) { expect(ITEMS[k]!.kg, k).toBeLessThan(ITEMS.bapsang!.kg / 2); expect(ITEMS[k]!.eat!.food!, k).toBeGreaterThan(ITEMS.bap!.eat!.food!); }
});
it('test_bean_curd_is_made_many_at_a_time_and_goes_into_soup_and_stew', () => { const r = RECIPES.find((q) => q.out === 'tofu')!; expect(r).toMatchObject({ n: 3, at: 'fire', ware: 'pot' }); expect(ITEMS[nameOf('hotpot', ['fish', 'tofu', 'doen'])]!.name).toBe('생선 두부 된장찌개'); expect(ITEMS[nameOf('soup', ['water', 'fish', 'tofu', '0'])]!.name).toBe('생선 두부국'); expect(ITEMS.tofu!.keeps!).toBeLessThan(ITEMS.bibim!.keeps! * 3); });
it('test_a_hive_gives_once_each_autumn', () => {
  const at = during('autumn'), o = put({ k: 'hive', due: at - 1 }); w.hour = during('summer'); hum(w, o, 0.25, calm); expect(o.hold).toBeUndefined(); w.hour = at; hum(w, o, 0.25, calm); expect(o.hold).toBe('honey');
  w.act(p.id, { c: 'obj', id: o.id, how: 'take' }); run(8); expect(count(p.bag, 'honey')).toBe(BEES.gives); expect(o.hold).toBeUndefined(); const from = w.hour; let next = 0; for (let h = from; h < from + SEASON.year * 24 * 1.2 && !next; h += 1) { w.hour = h; hum(w, o, 1, calm); if (o.hold) next = h; } expect(next - from).toBeGreaterThan(SEASON.year * 24 * 0.6); expect(next).toBeGreaterThan(0);
});
it('test_a_new_hive_needs_days_before_the_bees_are_in', () => { for (const [k, n] of Object.entries(BUILDS.hive!.in)) add(p.bag, make(k, n, w.hour), w.hour); w.hour = during('autumn'); const o = put({ k: 'hive', due: w.hour + BEES.settle }); hum(w, o, 1, calm); expect(o.hold).toBeUndefined(); w.hour += BEES.settle; hum(w, o, 1, calm); expect(o.hold).toBe('honey'); });
it('test_storms_tear_the_roof_which_halves_the_honey_until_it_is_mended', () => {
  const o = put({ k: 'hive', due: 0, hold: 'honey' }); hum(w, o, 400, gale); expect(o.hp).toBe(0); expect(torn(o)).toBe(true); expect(w.objs.has(o.id)).toBe(true);
  w.act(p.id, { c: 'obj', id: o.id, how: 'take' }); run(8); expect(count(p.bag, 'honey')).toBe(BEES.poor); w.act(p.id, { c: 'obj', id: o.id, how: 'mend' }); run(6); expect(torn(o)).toBe(true); add(p.bag, make('fibre', BEES.straw, w.hour), w.hour); w.act(p.id, { c: 'obj', id: o.id, how: 'mend' }); run(6); expect(torn(o)).toBe(false); expect(count(p.bag, 'fibre')).toBe(0);
});
it('test_honey_never_spoils_and_heals_a_festering_wound', () => { expect(ITEMS.honey!.keeps).toBeUndefined(); expect(ITEMS.honey!.cures).toEqual(['infect']); });
it('test_each_has_words_a_picture_and_a_price', () => { for (const k of ['gim_r', 'gim', 'gimbap', 'jogi', 'jogi_s', 'gulbi', 'tofu', 'honey']) { expect(ABOUT[k], k).toBeTruthy(); expect(WORTH[k], k).toBeGreaterThan(0); if (!FISH[k]) expect(drawn(k), k).toBe(true); } expect(ABOUT.hive).toBeTruthy(); expect(drawn('hive')).toBe(true); });
