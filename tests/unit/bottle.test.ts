import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make, quiver } from '../../src/sim/bag.ts';
import { BUILDS, RECIPES } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player; const WET = ['water', 'water_d', 'water_s', 'bottle'], bottles = (q = p) => WET.reduce((n, k) => n + count(q.bag, k), 0);
const run = (secs: number) => { for (let t = 0; t < secs; t += 0.1) w.tick(0.1); };
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); p.z -= 8; w.nextEvent = 1e9; w.mobs.clear(); p.bag.fill(null); w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 9, lit: true }); });

describe('bottles', () => {
  it('no_recipe_with_water_ever_costs_a_bottle_whether_it_works_or_burns', () => { for (const [i, r] of RECIPES.entries()) if (Object.keys(r.in).some((k) => k.startsWith('water'))) for (const burn of [false, true]) { p.bag.fill(null); p.busy = null; for (const [k, n] of Object.entries(r.in)) add(p.bag, make(k, n, w.hour)); const had = bottles(); w.rand = () => (burn ? 0 : 0.99); w.act(p.id, { c: 'craft', i }); run(r.secs + 3); const fire = [...w.objs.values()].filter((o) => o.pans)[0]; if (fire) { w.act(p.id, { c: 'obj', id: fire.id, how: 'lift' }); run(1); } expect(bottles(), `${r.out} ${burn}`).toBe(had); } });
  it('a_lucky_cook_gets_one_more_dish_but_never_one_more_bottle', () => { p.skill.cook = 450; w.rand = () => 0.1; for (const [i, r] of RECIPES.entries()) if (r.out === 'water' || r.out === 'black_tea') { p.bag.fill(null); p.busy = null; for (const [k, n] of Object.entries(r.in)) add(p.bag, make(k, n, w.hour)); const had = bottles(); w.act(p.id, { c: 'craft', i }); run(r.secs + 3); const fire = [...w.objs.values()].find((o) => o.pans)!; w.act(p.id, { c: 'obj', id: fire.id, how: 'lift' }); run(1); expect(bottles(), r.out).toBe(had); expect(count(p.bag, r.out)).toBe(r.out === 'water' ? 1 : 2); } });
  it('a_camp_from_before_gets_back_the_bottles_that_were_in_its_cups', () => { p.bag[0] = make('tea', 3, w.hour); const old = JSON.parse(w.save()) as { cups?: boolean }; expect(count(World.load(JSON.stringify(old)).players.get(p.id)!.bag, 'bottle')).toBe(0); delete old.cups; expect(count(World.load(JSON.stringify(old)).players.get(p.id)!.bag, 'bottle')).toBe(3); });
  it('says_so_when_a_full_pack_lets_something_fall', () => { for (let i = 0; i < p.bag.length; i++) p.bag[i] = make('log', 6, w.hour); w.drain(); w.give(p, [make('bottle', 1, w.hour)]); expect(w.drain().some((o) => o.ev.e === 'no' && o.ev.why === 'spilt')).toBe(true); });
});
describe('filling a vessel from the bottles in the pack', () => {
  const pourInto = (i: number) => { p.busy = null; w.act(p.id, { c: 'decant', i }); run(6); };
  it('moves_clean_water_and_gives_every_bottle_back_empty', () => { p.bag[0] = make('waterskin', 1, 0); p.bag[1] = make('water', 5, 0); pourInto(0); expect(p.bag[0]).toMatchObject({ w: 'water', v: 3 }); expect(p.bag[1]).toMatchObject({ k: 'water', n: 2 }); expect(count(p.bag, 'bottle')).toBe(3); });
  it('only_tops_up_the_room_that_is_left_and_then_does_nothing', () => { p.bag[0] = { ...make('waterskin', 1, 0), w: 'water', v: 2 }; p.bag[1] = make('water', 4, 0); pourInto(0); pourInto(0); expect(p.bag[0]!.v).toBe(3); expect(p.bag[1]!.n).toBe(3); expect(count(p.bag, 'bottle')).toBe(1); });
  it('never_mixes_clean_water_with_foul', () => { p.bag[0] = { ...make('jerrycan', 1, 0), w: 'water_d', v: 2 }; p.bag[1] = make('water', 4, 0); pourInto(0); expect(p.bag[0]).toMatchObject({ w: 'water_d', v: 2 }); expect(p.bag[1]!.n).toBe(4); });
  it('takes_nothing_for_a_thing_that_is_no_vessel', () => { p.bag[0] = make('axe', 1, 0); p.bag[1] = make('water', 4, 0); pourInto(0); expect(p.bag[1]!.n).toBe(4); });
});
describe('the quiver', () => { it('counts_both_arrows_for_a_bow_and_only_its_own_rounds_for_a_gun', () => { add(p.bag, make('arrow', 4, 0)); add(p.bag, make('iron_arrow', 3, 0)); add(p.bag, make('round', 2, 0)); expect([quiver(p.bag, 'bow'), quiver(p.bag, 'rifle'), quiver(p.bag, 'pistol')]).toEqual([7, 2, 0]); }); });
describe('taking things down', () => { it('works_for_everything_that_can_be_built_the_fire_too', () => { for (const k of Object.keys(BUILDS).filter((q) => q !== 'spikes')) { p.busy = null; const o = w.put({ k, x: p.x + 1, z: p.z, ry: 0, by: p.id, ...(k === 'fire' ? { fuel: 5, lit: false } : {}) }); w.act(p.id, { c: 'obj', id: o.id, how: 'break' }); run(3.5); expect(w.objs.has(o.id), k).toBe(false); } }); });
