// Oak, bamboo, kudzu and camellia: what each gives, and what becomes of it. Rules in design/gdd/plants.md.
import { beforeEach, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { ITEMS, PROPS, RECIPES, SEASON, WORTH } from '../../src/sim/data.ts';
import { type PropAt } from '../../src/sim/land.ts';
import { BREWS, nameOf } from '../../src/sim/mix.ts';
import { mends } from '../../src/sim/skills.ts';
import { worth } from '../../src/sim/sites.ts';
import { World, type Player } from '../../src/sim/sim.ts';
import { seasonAt } from '../../src/sim/weather.ts';
import { ABOUT } from '../../src/client/about.ts';
import { drawn } from '../../src/client/icons.ts';

const NEW = ['dotori', 'dotori_f', 'muk', 'bamboo', 'juksun', 'juksun_c', 'vine', 'chik', 'chik_tea', 'dongbaek_s', 'dongbaek'];
let w: World, p: Player;
const hourOf = (k: string) => { for (let h = 12; h < SEASON.year * 24 * 2; h += 24) if (seasonAt(h).k === k) return h + 48; throw Error(k); };
const run = (s: number) => { for (let t = 0; t < s; t += 0.1) { w.mobs.clear(); w.tick(0.1); } };
/** Stands one of these plants beside the player, whatever grows there, and picks it or takes it whole. */
const take = (kind: string, season: string, whole = false) => {
  w.hour = hourOf(season); const at: PropAt = { ...w.land.propsNear(p.x, p.z, 200)[0]!, id: `9_9_${kind}`, kind, x: p.x + 0.8, z: p.z }, real = w.land.prop.bind(w.land);
  w.land.prop = (id: string) => (id === at.id ? at : real(id)); w.act(p.id, { c: 'prop', id: at.id, tool: whole }); run(14); w.land.prop = real; return (k: string) => count(p.bag, k);
};
const craft = (out: string, used: string) => { const i = RECIPES.findIndex((r) => r.out === out && used in r.in); expect(i, out).toBeGreaterThanOrEqual(0); return i; };
beforeEach(() => { w = new World(7, 'easy', () => 0.5); w.nextEvent = 1e9; w.mobs.clear(); p = w.join('plants0001', '하나'); p.bag.fill(null); });

it('test_an_oak_drops_acorns_in_autumn_only', () => { expect(take('oak', 'summer')('dotori')).toBe(0); expect(count(p.bag, 'stick')).toBeGreaterThan(0); w.gone.clear(); expect(take('oak', 'autumn')('dotori')).toBeGreaterThan(5); });
it('test_bamboo_sends_up_shoots_in_spring_and_falls_to_an_axe', () => { expect(take('bamboo', 'winter')('juksun')).toBe(0); w.gone.clear(); expect(take('bamboo', 'spring')('juksun')).toBeGreaterThan(0); w.gone.clear(); expect(take('bamboo', 'spring', true)('bamboo')).toBe(0); add(p.bag, make('axe', 1, 0)); expect(take('bamboo', 'spring', true)('bamboo')).toBeGreaterThan(2); });
it('test_kudzu_gives_vines_to_the_hand_and_roots_to_a_shovel_even_in_winter', () => {
  expect(take('kudzu', 'winter')('vine')).toBeGreaterThan(2); expect(count(p.bag, 'chik')).toBe(0); add(p.bag, make('shovel', 1, 0)); const had = p.skill.forage ?? 0; expect(take('kudzu', 'winter', true)('chik')).toBeGreaterThan(0); expect(p.skill.forage ?? 0).toBeGreaterThan(had); expect(w.gone.has('9_9_kudzu')).toBe(true);
});
it('test_camellia_seeds_become_oil_that_feeds_the_lamp_before_fat_does', () => {
  expect(take('camellia', 'autumn')('dongbaek_s')).toBeGreaterThan(4); expect(RECIPES[craft('dongbaek', 'dongbaek_s')]!.at).toBe('press');
  p.bag.fill(null); p.bag[0] = make('lantern', 1, 0); p.bag[0]!.d = 0.2; expect(mends('lantern', p.bag)).toBe('fat'); add(p.bag, make('fat', 1, 0)); add(p.bag, make('dongbaek', 1, 0)); w.act(p.id, { c: 'fix', i: 0 }); run(4); expect(p.bag[0]!.d).toBeGreaterThan(0.95); expect(count(p.bag, 'dongbaek')).toBe(0); expect(count(p.bag, 'fat')).toBe(1);
  expect(mends('axe', p.bag)).toBe('stone'); expect(mends('coat', p.bag)).toBe('cloth');
});
it('test_three_vines_make_a_rope', () => { add(p.bag, make('vine', 3, 0)); w.act(p.id, { c: 'craft', i: craft('rope', 'vine') }); run(5); expect(count(p.bag, 'rope')).toBe(1); expect(count(p.bag, 'vine')).toBe(0); });
it('test_kudzu_tea_sobers_and_cures_nothing', () => { p.drunk = 0.8; add(p.bag, make('chik_tea', 2, 0)); w.act(p.id, { c: 'use', i: 0 }); run(4); expect(p.drunk).toBeLessThan(0.31); w.act(p.id, { c: 'use', i: 0 }); run(4); expect(p.drunk).toBeUndefined(); expect(ITEMS.chik_tea!.cures).toBeUndefined(); });
it('test_acorns_fill_little_until_they_are_jelly', () => { const f = (k: string) => ITEMS[k]!.eat?.food ?? 0; expect(ITEMS.dotori!.eat!.sick).toBeGreaterThan(0); expect(f('muk')).toBeGreaterThan(f('dotori') * 8); expect(ITEMS[nameOf('namul', ['muk', 'gan', '0'])]!.name).toBe('간장 도토리묵무침'); });
it('test_bamboo_is_a_trade_off_not_the_best_of_all', () => {
  const t = (k: string) => ITEMS[k]!; const rod = t('rod-bamboo-rope-bone-0').tool!; expect(rod.uses).toBeGreaterThan(t('rod').tool!.uses); expect(rod.uses).toBeLessThan(t('rod-baleen-rope-bone-0').tool!.uses);
  const a = t('arrow-bamboo-flint-feather-0'); expect(a.stray!).toBeLessThan(1); expect(a.lasts!).toBeLessThan(t('arrow').lasts!); expect(t('frame-bamboo-rope-cloth').kg).toBeLessThan(t('frame').kg); expect(t('frame-bamboo-rope-cloth').wear!.carry!).toBeLessThan(t('frame-plank-rope-cloth').wear!.carry!);
  const spikes = worth('spikes', ['bamboo', 'rope']), plain = worth('spikes'); expect(spikes.hurt).toBeGreaterThan(plain.hurt); expect(spikes.uses).toBeLessThan(plain.uses); expect(worth('trap', ['bamboo', 'rope']).more).toBe(worth('trap').more + 1);
});
it('test_everything_from_the_new_plants_leads_somewhere', () => { const used = new Set(Object.values(BREWS).flatMap((b) => Object.keys(b.r.in)).concat(RECIPES.flatMap((r) => Object.keys(r.in)))); for (const k of ['oak', 'bamboo', 'kudzu', 'camellia']) { const q = PROPS[k]!; for (const [i] of [...q.hand!.gives, ...(q.hand!.bears?.gives ?? []), ...q.tool!.gives]) expect(used.has(i), i).toBe(true); } });
it('test_every_new_thing_has_a_price_a_drawing_and_words', () => { for (const k of NEW) { expect(WORTH[k], k).toBeGreaterThan(0); expect(ABOUT[k], k).toMatch(/\.$/); expect(drawn(k), k).toBe(true); } });
