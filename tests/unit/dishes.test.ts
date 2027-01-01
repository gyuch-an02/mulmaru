// Dishes open with practice at cooking. Rules in design/gdd/items-and-crafting.md.
import { beforeEach, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { COOK, DISHES, ITEMS, RECIPES, SKILL } from '../../src/sim/data.ts';
import { base, BREWS } from '../../src/sim/mix.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player;
const run = (s: number, f = w) => { for (let t = 0; t < s; t += 0.1) f.tick(0.1); }, at = (l: number) => { p.skill.cook = l ? SKILL.xp[l - 1]! : 0; };
const refused = () => w.drain().map((o) => (o as unknown as { ev?: { e: string; why?: string } }).ev ?? (o as unknown as { e: string; why?: string })).some((e) => e.e === 'no' && e.why === 'skill');
/** Tries to begin a dish with all it takes in the pack; true when nobody said it is too hard. */
const lets = (k: string) => { p.bag.fill(null); p.busy = null; w.drain(); const r = BREWS[k]?.r ?? RECIPES.find((q) => q.out === k)!; for (const [q, n] of Object.entries(r.in)) add(p.bag, make(q, n, w.hour)); if (r.ware) add(p.bag, make(r.ware, 1, w.hour)); w.act(p.id, BREWS[k] ? { c: 'craft', k } : { c: 'craft', i: RECIPES.indexOf(r) }); const no = refused(); expect(!!p.busy).toBe(!no); p.busy = null; return !no; };
beforeEach(() => { w = new World(7, 'easy', rng(3)); w.rand = () => 0.5; p = w.join('a', '가람'); w.nextEvent = 1e9; w.mobs.clear(); w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 9, lit: true, snug: true }); });

it('every_dish_with_a_level_is_one_that_can_be_made', () => { for (const k of Object.keys(DISHES)) { expect(ITEMS[k], k).toBeTruthy(); expect(RECIPES.some((r) => r.out === k) || k in BREWS, k).toBe(true); } });
it('each_level_opens_its_own_dishes', () => { w.put({ k: 'mortar', x: p.x - 1, z: p.z, ry: 0 }); for (const l of [0, 1, 2, 3]) { at(l); for (const [k, n] of Object.entries(DISHES)) expect(lets(k), `${k} at ${l}`).toBe(n <= l); } });
it('water_tea_noodles_and_plain_roasts_are_free_to_all', () => { for (const k of ['water', 'tea', 'ramen', 'coffee_c', 'meat_c', 'fish_c', 'potato_c']) expect(lets(k), k).toBe(true); });
it('a_mixture_counts_as_the_dish_it_comes_to', () => { at(1); const all = Object.keys(BREWS); expect(lets(all.find((k) => base(k) === 'soup' && k !== 'soup')!)).toBe(true); expect(lets('stew')).toBe(false); expect(lets(all.find((k) => base(k) === 'hotpot' && k !== 'hotpot')!)).toBe(false); });
it('the_book_of_this_level_opens_one_more_once_it_is_read_out', () => { p.pages.bk_cook = 0.9; expect(lets('soup')).toBe(false); p.pages.bk_cook = 1; expect(lets('soup')).toBe(true); expect(lets('stew')).toBe(false); at(2); expect(lets('hotpot')).toBe(false); p.pages.bk_cook2 = 1; expect(lets('hotpot')).toBe(true); });
it('a_better_cook_close_by_opens_one_more_and_only_one', () => {
  const q = w.join('b', '노을'); Object.assign(q, { x: p.x + 1, z: p.z }); expect(lets('soup')).toBe(false); q.skill.cook = 999; expect(lets('soup')).toBe(true); expect(lets('stew')).toBe(false); p.pages.bk_cook = 1; expect(lets('stew')).toBe(false); expect(w.view(p.id).me.cooks).toBe(1); p.pages = {};
  q.x += 30; expect(lets('soup')).toBe(false); q.x -= 30; q.asleep = true; expect(lets('soup')).toBe(false);
});
it('what_was_made_once_stays_open_also_in_a_saved_camp', () => {
  p.pages.bk_cook = 1; const f = [...w.objs.values()].at(-1)!; for (const [q, n] of Object.entries(BREWS.soup!.r.in)) add(p.bag, make(q, n, w.hour)); w.act(p.id, { c: 'craft', k: 'soup' }); run(COOK.lay + 40); w.act(p.id, { c: 'obj', id: f.id, how: 'lift' }); run(COOK.lift + 0.5); expect(count(p.bag, 'soup')).toBe(1); expect(p.dishes).toEqual(['soup']); p.pages = {}; p.skill.cook = 0; expect(lets('soup')).toBe(true); expect(lets('porridge')).toBe(false);
  expect([...World.load(w.save()).players.values()][0]!.dishes).toEqual(['soup']);
});
it('a_camp_from_before_knows_the_dishes_it_has_held', () => { p.seen.push('stew', 'hotpot-fish-0-gochu', 'meat_c'); const d = JSON.parse(w.save()); delete d.players[0].dishes; expect([...World.load(JSON.stringify(d)).players.values()][0]!.dishes.sort()).toEqual(['hotpot', 'stew']); });
