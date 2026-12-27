import { beforeEach, describe, expect, it } from 'vitest';
import { count, make } from '../../src/sim/bag.ts';
import { guards } from '../../src/sim/dog.ts';
import { DOG, FARM, ITEMS, PROPS } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player; const said: string[] = [], far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const run = (secs: number, each?: () => void) => { for (let i = 0; i < secs * 10; i++) { w.tick(0.1); each?.(); for (const { ev } of w.drain()) said.push(`${ev.e} ${ev.how ?? ev.why ?? ''}`.trim()); } };
/** The player walks after her, never nearer than two metres. */
const follow = () => { const d = far(p, w.dog); if (d > 2) { p.x += (w.dog.x - p.x) / d * 0.34; p.z += (w.dog.z - p.z) / d * 0.34; } };
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); w.nextEvent = 1e9; w.mobs.clear(); p.bag.fill(null); said.length = 0; Object.assign(w.dog, { friend: p.id, full: 20, find: 1e9, x: p.x + 1, z: p.z }); w.drain(); });

describe('feeding', () => {
  it('eats_what_was_chosen_and_not_the_cheapest', () => { p.bag[0] = make('fish_d', 2, 0); p.bag[1] = make('meat_c', 2, 0); w.dog.full = 0; w.act(p.id, { c: 'dog', how: 'feed', k: 'meat_c' }); run(2.5); expect([count(p.bag, 'meat_c'), count(p.bag, 'fish_d')]).toEqual([1, 2]); expect(w.dog.full).toBeGreaterThan(DOG.likes.meat_c! - 1); });
  it('takes_nothing_when_what_was_chosen_is_not_there', () => { p.bag[0] = make('fish_d', 2, 0); w.act(p.id, { c: 'dog', how: 'feed', k: 'meat_c' }); run(2.5); expect(count(p.bag, 'fish_d')).toBe(2); });
  it('everything_with_a_smell_is_a_real_thing', () => { for (const [k, l] of Object.entries(DOG.scents)) { for (const q of l) expect(ITEMS[q], q).toBeTruthy(); if (k !== 'game' && k !== 'goods') expect(PROPS[k], k).toBeTruthy(); } });
});
describe('following a smell', () => {
  const seek = (k: string) => { w.act(p.id, { c: 'dog', how: 'seek', k }); run(1.4); };
  it('leads_to_the_nearest_plant_of_its_kind', () => { p.bag[0] = make('berry', 1, 0); seek('berry'); const t = w.dog.trail!; expect(t.prop).toBeTruthy(); run(70, () => { w.mobs.clear(); follow(); }); expect(said).toContain('scent here'); expect(count(p.bag, 'berry')).toBe(1); expect(w.dog.full).toBeLessThan(20 - DOG.seeks); });
  it('leads_to_what_is_buried', () => { const at = { x: p.x + 9, z: p.z }; w.objs.clear(); const o = w.put({ k: 'mound', ...at, ry: 0 }); p.bag[0] = make('letter', 1, 0); seek('goods'); expect(w.dog.trail!.obj).toBe(o.id); run(15, () => { w.mobs.clear(); follow(); }); expect(said).toContain('scent here'); });
  it('stops_short_of_a_beast_and_loses_it_when_it_is_gone', () => { const m = w.addMob('deer', p.x + 30, p.z); p.bag[0] = make('meat', 1, 0); seek('game'); expect(w.dog.trail!.mob).toBe(m.id); w.mobs.clear(); run(0.3); expect(w.dog.trail).toBeUndefined(); expect(said).toContain('scent lost'); });
  it('waits_for_whoever_lags_behind', () => { p.bag[0] = make('berry', 1, 0); seek('berry'); let most = 0; run(25, () => { w.mobs.clear(); if (w.dog.trail?.there === undefined) most = Math.max(most, far(p, w.dog)); }); expect(most).toBeLessThan(DOG.waits + 2); });
  it('needs_the_smell_and_a_full_belly', () => { seek('berry'); expect(w.dog.trail).toBeUndefined(); p.bag[0] = make('berry', 1, 0); w.dog.full = 0; seek('berry'); expect(w.dog.trail).toBeUndefined(); expect(said).toContain('no dogfood'); });
  it('is_not_saved_half_way', () => { p.bag[0] = make('berry', 1, 0); seek('berry'); expect(World.load(w.save()).dog.trail).toBeUndefined(); });
});
describe('keeping watch', () => {
  it('guards_further_when_told_to_stay_and_fed', () => { const g = w.dog; expect(guards(g, FARM.scare)).toBe(FARM.scare); g.stay = true; expect(guards(g, FARM.scare)).toBe(DOG.guards); g.full = 0; expect(guards(g, FARM.scare)).toBe(FARM.scare); g.friend = ''; expect(guards(g, FARM.scare)).toBe(0); });
  it('wakes_a_sleeper_before_a_hunter_is_there_unless_hungry', () => { for (const fed of [true, false]) { Object.assign(w.dog, { stay: true, full: fed ? 20 : 0, woke: 0, x: p.x + 1, z: p.z }); w.mobs.clear(); p.asleep = true; p.till = w.hour + 8; p.home = { x: p.x, z: p.z }; w.addMob('wolf', w.dog.x + DOG.wakes - 3, w.dog.z); run(0.3); expect(p.asleep, String(fed)).toBe(!fed); } });
});
describe('hunting together', () => {
  const hit = (k: string, away: number, hurt: number) => { const m = w.addMob(k, p.x + away, p.z); (w as unknown as { wound(m: unknown, hurt: number, p: Player, s: number): void }).wound(m, hurt, p, 0); return m; };
  it('takes_up_the_blood_of_what_her_person_has_hit_and_ends_where_it_lies', () => { const m = hit('deer', 14, 8); expect(w.dog.trail).toMatchObject({ k: 'blood', mob: m.id }); run(2, follow); m.hp = 0.01; m.bleed = w.clock + 9; run(0.4); const o = [...w.objs.values()].find((q) => q.k === 'corpse')!; expect(w.dog.trail!.obj).toBe(o.id); run(40, follow); expect(said).toContain('scent here'); expect(far(w.dog, o)).toBeLessThan(6); });
  it('fetches_a_rabbit_and_lays_it_before_her_person', () => { hit('rabbit', 14, 99); const o = [...w.objs.values()].find((q) => q.k === 'corpse')!; expect(w.dog.fetch!.id).toBe(o.id); let shown = false; run(14, () => { shown ||= w.view(p.id).loads.some((l) => l[0] === o.id); }); expect(shown).toBe(true); expect(said).toContain('scent brought'); expect(far(o, p)).toBeLessThan(3); expect(w.dog.fetch).toBeUndefined(); });
  it('leaves_large_game_and_beasts_that_bite_alone_and_does_nothing_hungry_or_on_guard', () => { hit('deer', 14, 999); expect(w.dog.fetch).toBeUndefined(); hit('bear', 14, 20); expect(w.dog.trail).toBeUndefined(); w.dog.full = 0; hit('rabbit', 14, 99); expect(w.dog.fetch).toBeUndefined(); w.dog.full = 9; w.dog.stay = true; hit('rabbit', 14, 99); hit('deer', 14, 8); expect(w.dog.fetch ?? w.dog.trail).toBeUndefined(); });
  it('drops_it_when_called', () => { hit('rabbit', 20, 99); run(2.5); w.act(p.id, { c: 'dog', how: 'call' }); expect(w.dog.fetch).toBeUndefined(); });
});
