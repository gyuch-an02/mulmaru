import { expect, it } from 'vitest';
import { make } from '../../src/sim/bag.ts';
import { FIRE, ITEMS, RECIPES, SECONDS_PER_HOUR } from '../../src/sim/data.ts';
import { World } from '../../src/sim/sim.ts';

it('a_fire_burns_down_by_the_time_the_cooking_takes', () => {
  const w = new World(7, 'easy', () => 0.5), p = w.join('a', 'a'), i = RECIPES.findIndex((r) => r.out === 'stew'), r = RECIPES[i]!; w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 3, lit: true, snug: true });
  const fire = [...w.objs.values()].find((o) => o.k === 'fire' && o.snug)!, from = { hour: w.hour, fuel: fire.fuel! }; p.bag.fill(null); Object.entries(r.in).forEach(([k, n], j) => { p.bag[j] = make(k, n, w.hour); });
  w.act(p.id, { c: 'craft', i }); expect(p.busy).toBeTruthy(); for (let n = 0; p.busy && n < 2000; n++) w.tick(0.05);
  const passed = w.hour - from.hour; expect(passed).toBeCloseTo(r.secs / SECONDS_PER_HOUR, 2); expect(from.fuel - fire.fuel!).toBeCloseTo(passed, 6);
});

it('fuel_goes_in_by_the_number_and_never_over_the_most_a_fire_holds', () => {
  const w = new World(7, 'easy', () => 0.5), p = w.join('a', 'a'), id = w.nextId; w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 1, lit: true }); const fire = w.objs.get(id)!, sticks = () => p.bag.reduce((n, s) => n + (s?.k === 'stick' ? s.n : 0), 0), log = ITEMS.log!.fuel!;
  p.bag.fill(null); p.bag[2] = make('stick', 2, 0); p.bag[8] = make('stick', 30, 0); p.bag[9] = make('log', 6, 0);
  w.act(p.id, { c: 'obj', id, how: 'fuel', i: 2, n: 5 }); expect(sticks()).toBe(27); expect(fire.fuel).toBeCloseTo(1 + 5 * ITEMS.stick!.fuel!, 6);
  w.act(p.id, { c: 'obj', id, how: 'fuel', i: 9, n: 99 }); const went = Math.floor((FIRE.max - 3) / log); expect(p.bag[9]!.n).toBe(6 - went); expect(fire.fuel).toBeLessThanOrEqual(FIRE.max);
});
