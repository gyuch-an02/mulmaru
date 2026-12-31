// The iron pan and the iron pot: they go on the fire with the food and come off with it.
import { beforeEach, expect, it } from 'vitest';
import { ready } from '../../src/client/book.ts';
import { add, count, make } from '../../src/sim/bag.ts';
import { COOK, DISHES, ITEMS } from '../../src/sim/data.ts';
import { BREWS, MIXES } from '../../src/sim/mix.ts';
import { type Obj, World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player, fire: Obj; const run = (s: number) => { for (let t = 0; t < s; t += 0.05) w.tick(0.05); }, lift = (q: Player) => { w.act(q.id, { c: 'obj', id: fire.id, how: 'lift' }); run(COOK.lift + 0.1); };
const pack = (k: string, n: number, ...more: string[]) => { p.bag.fill(null); for (const [q, m] of Object.entries(BREWS[k]!.r.in)) add(p.bag, make(q, m * n, w.hour)); for (const q of more) add(p.bag, make(q, 1, w.hour)); }, cook = (k: string, n = 1) => { w.act(p.id, { c: 'craft', k, n } as never); run(COOK.lay + 0.1); };
beforeEach(() => { w = new World(7, 'easy', () => 0.5); w.nextEvent = 1e9; p = w.join('a', 'a'); p.dishes = Object.keys(DISHES); fire = w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 9, lit: true, snug: true }); });

it('test_nothing_is_fried_without_a_pan_and_the_page_knows_it', () => {
  const r = BREWS.fries!.r, page = () => ready({ v: { me: p }, near: () => true } as never, { in: r.in, r }); pack('fries', 1); expect(page()).toBe(false); cook('fries'); expect(fire.pans).toBeUndefined(); expect(count(p.bag, 'potato')).toBe(3);
  pack('fries', 1, 'pot'); expect(page()).toBe(false); pack('fries', 1, 'pan'); expect(page()).toBe(true);
});
it('test_the_pan_lies_on_the_fire_while_it_fries_and_comes_back', () => {
  pack('fries', 1, 'pan'); cook('fries'); expect(count(p.bag, 'pan')).toBe(0); expect(fire.pans![0]!.ware).toBe('pan'); expect(World.load(w.save()).objs.get(fire.id)!.pans![0]!.ware).toBe('pan'); run(30); lift(p); expect([count(p.bag, 'pan'), count(p.bag, 'fries'), count(p.bag, 'fat')]).toEqual([1, 1, 0]);
});
it('test_one_pan_holds_so_much_and_two_pans_twice_as_much', () => {
  pack('fries', 9, 'pan', 'pan'); cook('fries', 9); expect(fire.pans![0]!.n).toBe(COOK.holds.pan); cook('fries', 9); expect(fire.pans).toHaveLength(2); cook('fries', 1); expect(fire.pans).toHaveLength(2);
});
it('test_a_dead_fire_gives_back_the_pot_and_what_lay_in_it', () => {
  pack('hotpot', 1, 'pot'); cook('hotpot'); expect(count(p.bag, 'bottle')).toBe(3); fire.lit = false; lift(p); expect(['pot', 'fish', 'potato', 'sancho', 'water', 'bottle'].map((k) => count(p.bag, k))).toEqual([1, 2, 3, 2, 3, 0]);
});
it('test_one_pot_feeds_three', () => { pack('hotpot', 1, 'pot'); cook('hotpot'); run(60); lift(p); expect(count(p.bag, 'hotpot')).toBe(3); });
it('test_each_family_keeps_its_rule', () => {
  const e = (k: string) => ITEMS[k]!; expect(e('fries-fish-barley-0').eat!.buff).toEqual(['fed', 9]); expect(e('saute-egg-barley-0').eat!.buff).toEqual(['fed', 9]); expect(e('hotpot-fish-mushroom-0').eat!.buff).toBeUndefined(); expect(e('hotpot-meat-0-sancho').eat!.buff).toEqual(['hot', 12]); expect(e('hotpot').eat!.buff).toEqual(['hot', 12]); expect(e('braise-fish-potato-salt'.replace('-fish-potato-salt', '')).keeps).toBe(240); expect(e('braise-fish-potato-berry').keeps).toBe(120);
  for (const [k, b] of Object.entries(BREWS)) if (['fries', 'saute', 'hotpot', 'braise'].includes(b.mix)) { const eat = e(k).eat!; expect(eat.food!, k).toBeGreaterThan(20); expect(eat.food!, k).toBeLessThanOrEqual(110); expect(b.r.ware, k).toBe(MIXES[b.mix]!.with?.water || b.mix === 'braise' ? 'pot' : 'pan'); }
});
it('test_the_seasoning_grows_beside_the_yarrow_and_names_read_well', () => {
  expect(['fries-crab-barley-sancho', 'saute-meat-barley-0', 'saute-egg-0-0', 'hotpot-snapper-0-salt', 'braise-egg-0-berry'].map((k) => ITEMS[k]!.name)).toEqual(['바삭한 초피 게튀김', '고기 볶음밥', '알부침', '참돔 맑은탕', '달콤한 알 조림']);
});
