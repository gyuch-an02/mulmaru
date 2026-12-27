import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { DIFFICULTY, ITEMS, RECIPES, SKILL, SKILLS, type Skill } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';
import { slip, spoils, wasted } from '../../src/sim/skills.ts';

let w: World, p: Player;
const run = (secs: number) => { for (let t = 0; t < secs; t += 0.1) w.tick(0.1); }, give = (k: string, n = 1) => add(p.bag, make(k, n, w.hour)), ALL = Object.keys(SKILLS) as Skill[], master = () => { for (const k of ALL) p.skill[k] = SKILL.xp.at(-1)!; };
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); p.z -= 8; w.nextEvent = 1e9; w.mobs.clear(); w.drain(); });
const failed = () => w.drain().filter((o) => o.ev.e === 'fail').map((o) => o.ev.k);

describe('failing', () => {
  it('practice_lowers_the_chance_to_fail_until_none_is_left', () => { for (const k of ALL) { let was = 1; for (const x of [0, ...SKILL.xp]) { p.skill[k] = x; const c = slip(p, k, 'normal'); expect(c).toBeLessThanOrEqual(was); was = c; } expect(was).toBeCloseTo(0); } });
  it('harder_games_fail_more_often', () => { const [a, b, c] = Object.keys(DIFFICULTY).map((d) => slip(p, 'cook', d)); expect(a!).toBeLessThan(b!); expect(b!).toBeLessThan(c!); });
  it('water_always_boils_and_wounds_are_always_dressed', () => { for (const r of RECIPES) if (r.out === 'water' || r.group === 'care') expect(spoils(p, r, 'hard')).toBe(0); });
  it('a_failure_costs_something_but_never_the_rare_things_or_more_than_was_there', () => { for (const r of RECIPES) { const lost = wasted(r.in); expect(Object.keys(lost).length, r.out).toBeGreaterThan(0); for (const [k, n] of Object.entries(lost)) { expect(n).toBeLessThanOrEqual(r.in[k]!); expect(ITEMS[k]!.rare && !ITEMS[k]!.eat).toBeFalsy(); } } });
  it('a_burnt_meal_is_lost_and_a_master_never_burns_one', () => { const cook = RECIPES.findIndex((r) => r.out === 'meat_c'), fire = w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 9, lit: true }); give('meat', 2); w.rand = () => 0; w.act(p.id, { c: 'craft', i: cook }); run(21); w.act(p.id, { c: 'obj', id: fire.id, how: 'lift' }); run(1); expect(failed()).toContain('cook'); expect([count(p.bag, 'meat'), count(p.bag, 'meat_c')]).toEqual([1, 0]); master(); w.act(p.id, { c: 'craft', i: cook }); run(21); w.act(p.id, { c: 'obj', id: fire.id, how: 'lift' }); run(1); expect(count(p.bag, 'meat_c')).toBeGreaterThan(0); });
  it('a_spark_catches_more_often_for_a_practised_hand', () => { const o = w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 2, lit: false }), t = make('drill', 1, 0), a = w.spark(p, o, t).chance; master(); expect(w.spark(p, o, t).chance).toBeGreaterThan(a); });
  it('an_unpractised_arrow_strays_and_a_masters_flies_true', () => { const shoot = () => { p.busy = null; p.breath = 100; w.shots = []; w.rand = () => 0; w.act(p.id, { c: 'hit', ry: 1, hold: 1 }); return Math.abs(w.shots[0]!.ry - 1); }; give('arrow', 5); p.bag[0] = make('bow', 1, 0); p.sel = 0; expect(shoot()).toBeCloseTo(SKILL.sway / 2); master(); expect(shoot()).toBeCloseTo(0); });
});
