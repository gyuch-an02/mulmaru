import { expect, it } from 'vitest';
import { add, count, make, move, type Bag } from '../../src/sim/bag.ts';
import { COOK, FIRE, ITEMS, JOIN, RECIPES, SECONDS_PER_HOUR } from '../../src/sim/data.ts';
import { World } from '../../src/sim/sim.ts';

const start = (secs = 0) => {
  const w = new World(7, 'easy', () => 0.5), p = w.join('a', 'a'), fire = w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 3, lit: true, snug: true }), of = (k: string) => RECIPES.findIndex((r) => r.out === k), run = (s: number) => { for (let t = 0; t < s; t += 0.05) w.tick(0.05); }; w.nextEvent = 1e9; p.bag.fill(null); p.bag[0] = make('water_d', 5, 0); p.bag[1] = make('meat', 9, 0); run(secs);
  return { w, p, fire, run, cook: (k: string, n = 1) => { w.act(p.id, { c: 'craft', i: of(k), n }); run(COOK.lay + 0.1); }, lift: (q = p) => { w.act(q.id, { c: 'obj', id: fire.id, how: 'lift' }); run(COOK.lift + 0.1); }, r: (k: string) => RECIPES[of(k)]! };
};

it('water_boils_while_one_does_something_else_and_the_fire_burns_as_long', () => {
  const { w, p, fire, run, cook, lift, r } = start(); cook('water', 2); expect(p.busy).toBeNull(); expect(count(p.bag, 'water_d')).toBe(3); expect(fire.pans).toHaveLength(1); const from = { hour: w.hour, fuel: fire.fuel! }, need = fire.pans![0]!.need; expect(need * SECONDS_PER_HOUR).toBeCloseTo(r('water').secs * 2, 6);
  run(r('water').secs); lift(); expect(count(p.bag, 'water')).toBe(0); p.x += 60; run(r('water').secs); expect(fire.pans![0]!.at! - from.hour).toBeCloseTo(need, 1); expect(from.fuel - fire.fuel!).toBeCloseTo(w.hour - from.hour, 5); expect(w.drain().some((q) => q.ev.e === 'cooked' && q.ev.by === p.id)).toBe(true);
  p.x = fire.x + 1; lift(); expect(count(p.bag, 'water')).toBe(2); expect(fire.pans).toBeUndefined();
});

it('a_dead_fire_stops_the_cooking_and_gives_the_raw_food_back_as_it_was', () => {
  const { p, fire, run, cook, lift } = start(); const t = p.bag[1]!.t; cook('meat_c', 3); fire.fuel = 0.02; run(5); expect(fire.lit).toBe(false); const at = fire.pans![0]!.done; run(5); expect(fire.pans![0]!.done).toBe(at); lift(); expect([count(p.bag, 'meat'), count(p.bag, 'meat_c')]).toEqual([9, 0]); expect(p.bag.find((s) => s?.k === 'meat')!.t).toBeCloseTo(t!, 6);
});

it('a_friend_may_take_it_off_and_a_fire_holds_only_so_much', () => {
  const { w, p, fire, run, cook, lift } = start(), q = w.join('b', 'b'); q.x = p.x; q.z = p.z; for (let i = 0; i <= COOK.spots; i++) cook('meat_c'); expect(fire.pans).toHaveLength(COOK.spots); expect(w.drain().some((e) => e.ev.e === 'no' && e.ev.why === 'spots')).toBe(true);
  run(20); lift(q); expect(count(q.bag, 'meat_c')).toBe(COOK.spots); expect(World.load(w.save()).objs.get(fire.id)!.pans).toBeUndefined();
});

it('what_has_gone_bad_keeps_to_its_own_slot_and_so_does_what_is_much_fresher', () => {
  const life = ITEMS.meat_c!.keeps!, at = (t: number, n = 2) => ({ k: 'meat_c', n, t }), b: Bag = Array(6).fill(null); add(b, at(100 + life), 100); add(b, at(90), 100); add(b, at(100 + life * 0.9), 100); add(b, at(50), 100); add(b, at(100 + life * 0.3), 100);
  expect(b.map((s) => s?.n ?? 0)).toEqual([4, 4, 2, 0, 0, 0]); expect(b[0]!.t).toBeCloseTo(100 + life * 0.95, 6); move(b, 1, b, 0, undefined, 100); expect([b[0]!.n, b[0]!.t! <= 100, b[1]!.t! > 100]).toEqual([4, true, true]);
});

it('two_worn_tools_of_a_kind_become_one_and_the_worse_one_goes', () => {
  const { w, p, run } = start(); p.bag.fill(null); const axe = (d: number, q?: number) => ({ ...make('axe', 1, 0), d, ...(q ? { q } : {}) }); p.bag[0] = axe(0.3); p.bag[1] = axe(0.9, 2); p.bag[2] = axe(0.4); p.bag[3] = { ...make('knife', 1, 0), d: 0.2 };
  w.act(p.id, { c: 'join', i: 0 }); run(JOIN.secs + 0.1); expect(p.bag[2]).toBeNull(); expect(p.bag[0]!.d).toBeCloseTo(0.3 + 0.4 + JOIN.more, 6); expect(p.bag[1]!.q).toBe(2);
  w.act(p.id, { c: 'join', i: 3 }); run(JOIN.secs + 0.1); expect(p.bag[3]!.d).toBeCloseTo(0.2, 6); w.act(p.id, { c: 'join', i: 1 }); run(JOIN.secs + 0.1); expect([p.bag[0], p.bag[1]!.d, p.bag[1]!.q]).toEqual([null, 1, 2]);
});

it('fuel_goes_in_by_the_number_and_never_over_the_most_a_fire_holds', () => {
  const w = new World(7, 'easy', () => 0.5), p = w.join('a', 'a'), id = w.nextId; w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 1, lit: true }); const fire = w.objs.get(id)!, sticks = () => p.bag.reduce((n, s) => n + (s?.k === 'stick' ? s.n : 0), 0), log = ITEMS.log!.fuel!;
  p.bag.fill(null); p.bag[2] = make('stick', 2, 0); p.bag[8] = make('stick', 30, 0); p.bag[9] = make('log', 6, 0);
  w.act(p.id, { c: 'obj', id, how: 'fuel', i: 2, n: 5 }); expect(sticks()).toBe(27); expect(fire.fuel).toBeCloseTo(1 + 5 * ITEMS.stick!.fuel!, 6);
  w.act(p.id, { c: 'obj', id, how: 'fuel', i: 9, n: 99 }); const went = Math.floor((FIRE.max - 3) / log); expect(p.bag[9]!.n).toBe(6 - went); expect(fire.fuel).toBeLessThanOrEqual(FIRE.max);
});
