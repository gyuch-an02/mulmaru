import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make, room, water, weight } from '../../src/sim/bag.ts';
import { ITEMS, RECIPES, WATER } from '../../src/sim/data.ts';
import { boils } from '../../src/sim/hearth.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player; const run = (secs: number) => { for (let t = 0; t < secs; t += 0.1) w.tick(0.1); };
const glass = () => ['water', 'water_d', 'water_s', 'bottle'].reduce((n, k) => n + p.bag.reduce((s, i) => s + (i?.k === k ? i.n : 0), 0), 0);
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); p.z -= 8; w.nextEvent = 1e9; w.mobs.clear(); p.bag.fill(null); });
const can = (k: string, v: number) => { p.bag[0] = { ...make('jerrycan', 1, 0), w: k, v }; return p.bag[0]; };
const rain = (n: number) => w.put({ k: 'catcher', x: p.x + 1, z: p.z, ry: 0, by: p.id, n });

describe('vessels', () => {
  it('drinking_from_a_can_takes_one_measure_and_makes_no_bottle', () => { const s = can('water', 3); p.body.water = 20; w.act(p.id, { c: 'use', i: 0 }); run(3); expect([s.v, glass()]).toEqual([2, 0]); expect(p.body.water).toBeGreaterThan(40); w.act(p.id, { c: 'use', i: 0 }); run(3); w.act(p.id, { c: 'use', i: 0 }); run(3); expect([s.v, s.w, p.bag[0]]).toEqual([undefined, undefined, s]); });
  it('weighs_what_is_in_it_and_never_mixes_two_waters', () => { can('water_d', 4); expect(weight(p.bag)).toBeCloseTo(ITEMS.jerrycan!.kg + 4 * WATER.kg); expect([room(p.bag, 'water'), room(p.bag, 'water_d'), count(p.bag, 'water')]).toEqual([0, 6, 0]); });
  it('soup_made_from_a_can_gives_back_no_bottle_and_from_a_bottle_one', () => { w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 9, lit: true }); const i = RECIPES.findIndex((r) => r.in.water && r.at === 'fire'), r = RECIPES[i]!; for (const from of ['can', 'glass']) { p.bag.fill(null); p.skill.cook = 9999; for (const [k, n] of Object.entries(r.in)) if (k !== 'water') add(p.bag, make(k, n, w.hour)); if (from === 'can') can('water', 5); else add(p.bag, make('water', r.in.water!, w.hour)); const n = glass(); w.act(p.id, { c: 'craft', i }); run(r.secs + 3); const fire = [...w.objs.values()].filter((o) => o.pans)[0]; if (fire) { w.act(p.id, { c: 'obj', id: fire.id, how: 'lift' }); run(1); } expect([from, glass()]).toEqual([from, n]); } });
  it('boils_all_of_a_can_beside_a_fire_only', () => { const s = can('water_d', 10); w.act(p.id, { c: 'boil', i: 0 }); run(14); expect(s.w).toBe('water_d'); w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 9, lit: true }); w.act(p.id, { c: 'boil', i: 0 }); run(boils(10) / 2); expect(s.w).toBe('water_d'); expect(p.bag[0]).toBeNull(); run(boils(10) / 2 + 3); const fire = [...w.objs.values()].filter((o) => o.pans)[0]; if (fire) { w.act(p.id, { c: 'obj', id: fire.id, how: 'lift' }); run(1); } expect([p.bag[0]!.w, p.bag[0]!.v]).toEqual(['water', 10]); });
  it('is_emptied_by_hand_and_kept_in_a_save', () => { can('water_d', 7); const q = World.load(w.save()).players.get(p.id)!; expect([q.bag[0]!.w, q.bag[0]!.v]).toEqual(['water_d', 7]); w.act(p.id, { c: 'spill', i: 0 }); expect(p.bag[0]!.v).toBeUndefined(); });
});
describe('the sea in a vessel', () => {
  const hearth = () => w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 9, lit: true }), off = (id: number) => { w.act(p.id, { c: 'obj', id, how: 'lift' }); run(1); }, craft = (from: string, n = 1) => w.act(p.id, { c: 'craft', i: RECIPES.findIndex((r) => r.out === 'water' && r.in[from]), n });
  const shore = () => { const s = w.land.shore[0]!, r = Math.hypot(s.x, s.z); p.x = s.x * (1 + 9 / r); p.z = s.z * (1 + 9 / r); p.ry = Math.atan2(s.x, s.z); };
  it('goes_into_bottles_first_and_then_into_a_skin', () => { shore(); p.bag[0] = make('waterskin', 1, 0); p.bag[1] = make('bottle', 2, 0); w.act(p.id, { c: 'fill' }); run(5); expect([count(p.bag, 'water_s'), p.bag[0]!.w, p.bag[0]!.v, count(p.bag, 'bottle')]).toEqual([2, 'water_s', 3, 0]); });
  it('fills_a_skin_without_any_bottle_but_never_one_with_drinking_water', () => { shore(); p.bag[0] = make('waterskin', 1, 0); p.bag[1] = { ...make('waterskin', 1, 0), w: 'water', v: 1 }; w.act(p.id, { c: 'fill' }); run(5); expect([p.bag[0]!.v, p.bag[0]!.w, p.bag[1]!.v, p.bag[1]!.w]).toEqual([3, 'water_s', 1, 'water']); });
  it('boils_down_to_half_and_leaves_its_salt_and_no_bottle', () => { can('water_s', 10); const o = hearth(); w.act(p.id, { c: 'boil', i: 0 }); run(boils(10, 'water_s') + 3); off(o.id); expect([p.bag[0]!.w, p.bag[0]!.v, count(p.bag, 'salt'), glass()]).toEqual(['water', 5, 5, 0]); });
  it('comes_back_as_it_was_from_a_fire_that_went_out', () => { can('water_s', 4); const o = hearth(); w.act(p.id, { c: 'boil', i: 0 }); run(2); o.lit = false; off(o.id); expect([p.bag[0]!.w, p.bag[0]!.v, count(p.bag, 'salt')]).toEqual(['water_s', 4, 0]); });
  it('one_measure_is_too_little_to_boil', () => { can('water_s', 1); const o = hearth(); w.act(p.id, { c: 'boil', i: 0 }); run(2); expect([p.bag[0]!.v, o.pans]).toEqual([1, undefined]); });
  it('is_put_on_from_the_page_of_dishes_too_and_so_is_foul_water', () => { for (const [k, left] of [['water_d', 4], ['water_s', 2]] as const) { p.bag.fill(null); can(k, 4); const o = hearth(); craft(k); run(boils(4, k) + 3); off(o.id); expect([p.bag[0]!.w, p.bag[0]!.v, glass()]).toEqual(['water', left, 0]); w.objs.delete(o.id); } });
  it('bottles_that_suffice_go_on_before_the_vessel', () => { can('water_d', 4); add(p.bag, make('water_d', 1, w.hour)); const o = hearth(); craft('water_d'); run(20); off(o.id); expect([p.bag[0]!.w, p.bag[0]!.v, count(p.bag, 'water')]).toEqual(['water_d', 4, 1]); });
});
describe('the rain catcher', () => {
  it('takes_clean_water_up_to_what_it_holds_and_gives_the_bottles_back', () => { const o = rain(17); can('water', 2); add(p.bag, make('water', 4, w.hour)); w.act(p.id, { c: 'obj', id: o.id, how: 'pour' }); run(3); expect([o.n, water(p.bag, 'water'), count(p.bag, 'bottle'), glass()]).toEqual([20, 3, 1, 4]); });
  it('refuses_dirty_and_sea_water', () => { const o = rain(0); can('water_d', 5); add(p.bag, make('water_s', 2, w.hour)); add(p.bag, make('water_d', 2, w.hour)); w.act(p.id, { c: 'obj', id: o.id, how: 'pour' }); run(3); expect(o.n).toBe(0); });
  it('fills_vessels_and_bottles', () => { const o = rain(20); p.bag[0] = make('jerrycan', 1, 0); p.bag[1] = make('waterskin', 1, 0); add(p.bag, make('bottle', 2, 0)); w.act(p.id, { c: 'obj', id: o.id, how: 'take' }); run(1); expect([o.n, water(p.bag, 'water'), glass()]).toEqual([5, 15, 2]); });
});
