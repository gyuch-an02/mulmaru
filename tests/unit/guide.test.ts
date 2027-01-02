// The first day leads by the hand: to the nearest of what is missing, along a way that can be walked, and to the thing to press.
import { describe, expect, it } from 'vitest';
import { aimOf, FIRST, GUIDE, Lead, marks, missing, source, spring, type Around } from '../../src/client/guide.ts';
import { add, make, type Bag } from '../../src/sim/bag.ts';
import { DOG, NEW_KIT } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { Footing } from '../../src/sim/route.ts';
import { World } from '../../src/sim/sim.ts';

const bag = (l: Record<string, number>): Bag => { const b: Bag = Array(24).fill(null); for (const [k, n] of Object.entries(l)) add(b, make(k, n, 8)); return b; }, KIT = Object.fromEntries(NEW_KIT);
const around = (w: World, l: Record<string, number>): Around => ({ me: { ...w.land.start }, hour: w.hour, bag: bag({ ...KIT, ...l }), land: w.land, objs: w.objs.values(), gone: w.gone, dog: w.dog });
const ENOUGH = { stick: 30, stone: 20, fibre: 40 };

describe('guide', () => {
  const w = new World(11, 'normal', rng(3));
  it('rope_that_is_missing_is_counted_in_reeds', () => {
    expect(missing(bag({}), FIRST)).toEqual({ stick: 3, stone: 2, fibre: 4 }); expect(missing(bag({ rope: 1, stick: 3 }), FIRST)).toEqual({ stone: 2 }); expect(missing(bag({ fibre: 5 }), { fibre: 3, rope: 1 })).toEqual({ fibre: 2 }); expect(missing(bag(ENOUGH), FIRST)).toEqual({});
  });
  it('each_step_leads_to_what_is_missing_and_then_to_the_thing_to_press', () => {
    expect(aimOf('sticks', around(w, { stick: 3, stone: 2 })).goal?.icon).toBe('fibre'); expect(aimOf('axe', around(w, ENOUGH))).toEqual({ goal: null, make: 'rope' }); expect(aimOf('axe', around(w, { ...ENOUGH, rope: 1 })).make).toBe('axe');
    expect(aimOf('drill', around(w, ENOUGH)).make).toBe('drill'); expect(aimOf('drill', around(w, { ...ENOUGH, drill: 1 })).build).toBe('fire'); expect(aimOf('sleep', around(w, { ...ENOUGH, rope: 2 })).build).toBe('leanto'); expect(aimOf('sleep', around(w, {})).goal).toBeTruthy();
  });
  it('the_can_of_the_first_day_is_enough_for_the_dog', () => { expect(Object.keys(KIT).some((k) => DOG.likes[k])).toBe(true); expect(aimOf('dog', around(w, {})).goal?.id).toBe('dog'); });
  it('what_is_gone_is_not_led_to_and_the_choice_does_not_flicker', () => {
    const a = around(w, {}), first = source(a, (k) => k === 'stick')!, next = source({ ...a, gone: new Set([first.id]) }, (k) => k === 'stick')!; expect(next.id).not.toBe(first.id);
    const between = { x: first.x + (next.x - first.x) * 0.55, z: first.z + (next.z - first.z) * 0.55 }, near = Math.hypot(between.x - first.x, between.z - first.z); expect(near).toBeGreaterThan(0); expect(source({ ...a, me: between, gone: { has: (id) => id !== first.id && id !== next.id } }, (k) => k === 'stick', first.id)!.id).toBe(first.id);
  });
  it('water_is_led_to_at_a_bank_where_a_bottle_can_be_filled', () => { for (const seed of [11, 3, 7]) { const v = seed === 11 ? w : new World(seed, 'normal', rng(3)), q = spring(around(v, {}))!; expect(q, `${seed}`).toBeTruthy(); expect(v.land.lakeAt(q.x, q.z, 2.4)).toBeTruthy(); } });
  it('whoever_follows_the_way_gets_to_the_dog_and_to_water', () => {
    for (const seed of [11, 3, 7]) { const v = seed === 11 ? w : new World(seed, 'normal', rng(3)); for (const goal of [aimOf('dog', around(v, {})).goal!, spring(around(v, {}))!]) {
      const lead = new Lead(), me = { ...v.land.start }, seek = (a: typeof me, b: typeof me) => new Footing(v.land, v.objs.values(), v.gone, v.sea).route(a, b); let t = 0; for (; t < 900 && Math.hypot(goal.x - me.x, goal.z - me.z) > GUIDE.near; t++) { const n = lead.n; lead.follow(me, goal, t, seek); if (lead.n !== n) at = 1; let step = 3; while (step > 0 && lead.path[at]) { const q = lead.path[at]!, d = Math.hypot(q.x - me.x, q.z - me.z); if (d <= step) { me.x = q.x; me.z = q.z; step -= d; at++; } else { me.x += (q.x - me.x) / d * step; me.z += (q.z - me.z) / d * step; step = 0; } } }
      expect(Math.hypot(goal.x - me.x, goal.z - me.z), `${seed} ${goal.id} ${me.x | 0},${me.z | 0} after ${t}`).toBeLessThan(GUIDE.near + 0.1);
    } }
  }, 60000); let at = 1;
  it('the_way_is_not_sought_anew_while_one_keeps_to_it', () => {
    let n = 0; const lead = new Lead(), goal = { x: 30, z: 0, id: 'g', icon: 'stick', name: '' }, seek = (_: unknown, b: { x: number; z: number }) => { n++; return { path: [b], whole: true }; }; for (let i = 0; i < 20; i++) lead.follow({ x: i, z: 0 }, goal, i * 2, seek); expect(n).toBe(1); lead.follow({ x: 20, z: 6 }, goal, 50, seek); expect(n).toBe(2); lead.clear(); expect(lead.path).toEqual([]);
  });
  it('the_strokes_stay_where_they_are_while_one_walks', () => { const end = { x: 20, z: 0 }, a = marks([{ x: 0, z: 0 }, end], 1.5, 1, 60), b = marks([{ x: 7, z: 0 }, end], 1.5, 1, 60); expect(a[0]).toEqual(b[0]); expect(a.slice(0, b.length)).toEqual(b); expect(a.every((q) => q.x <= 19)).toBe(true); });
});
