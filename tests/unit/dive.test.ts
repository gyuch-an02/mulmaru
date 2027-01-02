// Diving off the rocky shores. Rules in design/gdd/sea-diving.md.
import { beforeEach, expect, it } from 'vitest';
import { count, make } from '../../src/sim/bag.ts';
import { BUILDS, DIVE, FIGHT, ITEMS } from '../../src/sim/data.ts';
import { left, murk, reefAt, reefs, type Reef } from '../../src/sim/dive.ts';
import { landOf } from '../../src/sim/land.ts';
import { rng } from '../../src/sim/rng.ts';
import { seasonAt } from '../../src/sim/weather.ts';
import { World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player; const NOON = 24 * 3 + 12, KINDS = Object.keys(DIVE.of);
const run = (secs: number, each?: () => void) => { for (let t = 0; t < secs; t += 0.1) { w.hour = NOON; w.mobs.clear(); Object.assign(p.body, { food: 80, water: 80, warm: 80, rest: 80 }); w.tick(0.1); each?.(); } };
const under = (on = true) => w.act(p.id, { c: 'dive', on }), told = () => w.drain().map((e) => e.ev);
/** A reef that lies deep enough to swim over, with `k` alone on it, `n` times. */
const at = (k = 'sora', n = 3): Reef => { const o = reefs(w.land).find((q) => w.sea - q.y > 1.9 && w.sea - q.y < 2.9 && q.holds.length >= 2)!; w.gone.clear(); o.holds = Array.from({ length: n }, (_, i) => ({ id: `${o.id}.${i}`, k, x: o.x + i * 0.3, z: o.z })); Object.assign(p, { x: o.x, z: o.z, breath: FIGHT.breath }); return o; };
const calm = (wind = 0.2) => Object.defineProperty(w, 'sky', { configurable: true, get: () => ({ kind: 'clear', cloud: 0, rain: 0, fog: 0, wind, chill: 0 }) });
beforeEach(() => { w = new World(7, 'normal', rng(7)); /* reefs are shared by all worlds of a seed: each test has its own */ const own = structuredClone(reefs(w.land)), all = reefs(w.land); all.splice(0, all.length, ...own); p = w.join('a', '가람'); w.nextEvent = 1e9; w.mobs.clear(); p.bag.fill(null); w.hour = NOON; calm(); w.drain(); });

it('test_reefs_lie_under_the_sea_apart_from_one_another_and_never_change', () => {
  for (const lay of [3, 4]) { const land = landOf(11, lay), l = reefs(land); expect(l.length).toBeGreaterThan(30); expect(new Set(l.flatMap((o) => o.holds.map((c) => c.id))).size).toBe(l.reduce((s, o) => s + o.holds.length, 0));
    for (const o of l) { expect(-o.y).toBeGreaterThan(1); expect(-o.y).toBeLessThan(4); expect(l.every((q) => q === o || Math.hypot(q.x - o.x, q.z - o.z) >= DIVE.apart)).toBe(true); expect(DIVE.bare).not.toContain(land.isleAt(o.x, o.z)?.id); for (const c of o.holds) { const [a, b] = DIVE.of[c.k]!.deep; expect(-o.y).toBeGreaterThanOrEqual(a); expect(-o.y).toBeLessThanOrEqual(b); } } }
});
it('test_the_isle_of_the_seals_is_the_best_ground_for_abalone_and_sea_cucumber', () => {
  for (const seed of [1, 2, 7, 11]) { const by = new Map<string, Reef[]>(); for (const o of reefs(landOf(seed))) { const k = o.id.replace(/\d+$/, ''); by.set(k, [...(by.get(k) ?? []), o]); } const fine = (l: Reef[]) => l.reduce((s, o) => s + o.holds.filter((c) => c.k === 'jeonbok' || c.k === 'haesam').length, 0), seals = by.get('dive_seals')!;
    for (const [k, l] of by) if (k !== 'dive_seals') { if (k !== 'dive_main') expect(fine(l), `${seed} ${k}`).toBeLessThan(fine(seals) / 2); expect(fine(l) / l.length, `${seed} ${k}`).toBeLessThan(fine(seals) / seals.length); } }
});
it('test_one_goes_under_takes_what_clings_there_and_comes_up', () => {
  const o = at('sora', 2); under(); expect(p.dive?.way).toBe('down'); run(0.5); expect(p.dive!.y).toBeGreaterThan(0.5); let most = 0; run(9, () => { most = Math.max(most, p.dive?.y ?? 0); }); expect(most).toBeCloseTo(w.sea - o.y, 1); expect(p.dive).toBeUndefined(); expect(count(p.bag, 'sora')).toBe(2); expect(left(w.gone, o, w.hour)).toHaveLength(0); expect(w.dex.sora!.n).toBe(2); expect(p.body.hp).toBeGreaterThan(70);
  told(); under(); expect(p.dive).toBeUndefined(); expect(told()).toContainEqual(expect.objectContaining({ e: 'no', why: 'sea_bare' })); expect([...w.gone.values()].every((t) => t > NOON + DIVE.of.sora!.regrow - 1)).toBe(true);
});
it('test_letting_go_brings_one_up_without_what_was_in_hand', () => { const o = at('jeonbok'); under(); run(3); expect(p.dive?.way).toBe('at'); under(false); run(3); expect(p.dive).toBeUndefined(); expect(left(w.gone, o, w.hour)).toHaveLength(3); expect(p.breath).toBeGreaterThan(20); });
it('test_out_of_breath_one_floats_up_a_little_hurt_and_never_dies_of_it', () => {
  at('jeonbok', 6); p.body.hp = 50; under(); let end = 0, up = 0; run(20, () => { up += 0.1; if (!p.dive && !end) end = up; }); expect(told()).toContainEqual(expect.objectContaining({ e: 'gasped' })); expect(end).toBeGreaterThan(9); expect(end).toBeLessThan(17); expect(p.body.hp).toBeGreaterThan(50 - DIVE.hurts - 1); expect(p.body.hp).toBeLessThan(50);
  at('jeonbok', 6); p.body.hp = 2; under(); run(20); expect(p.down).toBe(0); expect(p.body.hp).toBeGreaterThanOrEqual(1);
});
it('test_the_iron_takes_abalone_off_faster_and_wears', () => { const many = (iron: boolean) => { at('jeonbok', 6); p.bag.fill(null); if (iron) p.bag[0] = { ...make('bitchang', 1, NOON), d: 1 }; under(); run(18); return count(p.bag, 'jeonbok'); }, bare = many(false), iron = many(true); expect(bare).toBeGreaterThan(0); expect(iron).toBeGreaterThan(bare); expect(p.bag[0]!.d).toBeLessThan(1); });
it('test_night_and_a_gale_hide_the_bottom', () => { expect(murk(NOON, 0.2)).toBeNull(); expect(murk(NOON + 12, 0.2)).toBe('dark'); expect(murk(NOON, 1)).toBe('rough'); at(); calm(1); under(); expect(p.dive).toBeUndefined(); expect(told()).toContainEqual(expect.objectContaining({ why: 'sea_rough' })); });
it('test_under_water_one_neither_walks_nor_works', () => { const o = at('jeonbok'); under(); run(1); w.act(p.id, { c: 'move', x: o.x + 1, z: o.z, ry: 0, pose: 'swim' }); expect(p.x).toBe(o.x); w.act(p.id, { c: 'roll' }); w.act(p.id, { c: 'hit', ry: 0, hold: 0 }); expect(p.busy).toBeNull(); expect(p.rolled).toBe(-9); });
it('test_where_the_tide_lays_it_bare_it_costs_no_breath', () => { const o = at('sora', 2); Object.defineProperty(w, 'sea', { configurable: true, get: () => o.y + 0.4 }); under(); run(5); expect(p.breath).toBe(FIGHT.breath); expect(count(p.bag, 'sora')).toBe(2); });
it('test_the_net_takes_the_catch_and_the_float_gives_breath_back', () => {
  const o = at('sora', 3), back = () => { p.breath = 0; p.spent = -9; run(1); return p.breath; }, alone = back(); const t = w.put({ k: 'tewak', x: o.x + 1, z: o.z, ry: 0, bag: Array(BUILDS.tewak!.box!).fill(null) }); expect(back()).toBeGreaterThan(alone * 2);
  p.breath = FIGHT.breath; under(); run(10); expect(count(p.bag, 'sora')).toBe(0); expect(count(t.bag!, 'sora')).toBe(3); w.act(p.id, { c: 'obj', id: t.id, how: 'take' }); run(2); expect(w.objs.has(t.id)).toBe(false); expect(count(p.bag, 'sora')).toBe(3); expect(count(p.bag, 'tewak')).toBe(1);
});
it('test_two_at_one_reef_take_different_things', () => { const o = at('jeonbok', 2), q = w.join('b', '나래'); Object.assign(q, { x: o.x, z: o.z, breath: 100 }); under(); w.act(q.id, { c: 'dive', on: true }); run(3); expect(p.dive!.of).toBeTruthy(); expect(q.dive!.of).toBeTruthy(); expect(p.dive!.of).not.toBe(q.dive!.of); const seen = w.view(p.id).pl.find((s) => s.id === q.id)!; expect(seen.deep).toBeGreaterThan(1); });
it('test_a_save_holds_what_was_taken_but_nobody_under_water', () => { const o = at('sora', 2); under(); run(4); const n = left(w.gone, o, w.hour).length; expect(n).toBeLessThan(2); const b = World.load(w.save()); expect(left(b.gone, o, b.hour).length).toBe(n); expect([...b.players.values()][0]!.dive).toBeUndefined(); });
it('test_only_what_lies_below_is_within_reach', () => { const o = at(); expect(reefAt(w.land, o)).toBe(o); expect(reefAt(w.land, { x: 0, z: 0 })).toBeNull(); Object.assign(p, { x: o.x + DIVE.reach + 0.5 }); under(); expect(p.dive).toBeUndefined(); expect(KINDS).toHaveLength(7); });
it('test_mussels_come_off_by_the_handful_and_only_in_shallow_water', () => {
  at('mussel', 3); under(); run(10); const n = count(p.bag, 'mussel'), [a, b] = DIVE.of.mussel!.bunch!; expect(n).toBeGreaterThanOrEqual(3 * a); expect(n).toBeLessThanOrEqual(3 * b); expect(w.dex.mussel!.n).toBe(n);
  for (const seed of [1, 11]) { const l = reefs(landOf(seed)).filter((o) => o.holds.some((c) => c.k === 'mussel')); expect(l.length, `${seed}`).toBeGreaterThan(3); expect(l.every((o) => !o.id.startsWith('dive_seals') && -o.y <= 1.9)).toBe(true); }
});
it('test_the_catch_goes_into_gruel_soup_and_rice', () => {
  const e = (k: string) => ITEMS[k]!; expect(e('porridge-rice-jeonbok-0').name).toBe('전복죽'); expect(e('porridge-rice-jeonbok-herb').cures).toEqual(['poison']); expect(e('porridge-rice-0-0').name).toBe('흰죽'); expect(e('soup-water-seonggye-0-seaweed').name).toBe('성게 미역국'); expect(e('bibim-seonggye-gan-chamgi').name).toContain('성게 비빔밥'); expect(e('bibim-sora_c-gochu-0').name).toContain('소라 비빔밥'); expect(e('bibim-meongge-gochu-0').name).toBe('멍게 비빔밥'); expect(e('fish_d-muneo-salt-0').name).toBe('말린 문어');
  expect(e('porridge-rice-jeonbok-0').eat!.buff![0]).toBe('mend'); expect(e('porridge-rice-jeonbok-0').eat!.food).toBeGreaterThan(e('porridge-rice-0-0').eat!.food!); expect(e('bibim-seonggye-gan-0').eat!.buff![0]).toBe('mend'); expect(e('bibim-seonggye-gochu-0').eat!.buff![0]).toBe('hot');
});
const hour = (k: string) => { for (let h = 12; h < 24 * 60; h += 24) if (seasonAt(h).k === k) return h; throw new Error(k); };
it('test_sea_squirts_are_there_in_winter_and_spring_only', () => { const o = at('meongge', 2); for (const k of ['winter', 'spring']) expect(left(w.gone, o, hour(k))).toHaveLength(2); for (const k of ['summer', 'autumn']) expect(left(w.gone, o, hour(k))).toHaveLength(0); });
it('test_an_octopus_is_held_to_the_end_or_slips_away_for_days', () => {
  const o = at('muneo', 1); under(); run(4); expect(p.dive?.of).toBe(o.holds[0]!.id); expect(told().some((e) => e.e === 'fled')).toBe(false); under(false); run(3); expect(count(p.bag, 'muneo')).toBe(0); expect(told()).toContainEqual(expect.objectContaining({ e: 'fled', id: o.holds[0]!.id })); expect(w.gone.get(o.holds[0]!.id)).toBeCloseTo(NOON + DIVE.of.muneo!.flees!, 0);
  at('muneo', 1); p.breath = 45; under(); run(9); expect(count(p.bag, 'muneo')).toBe(0); expect(told().map((e) => e.e)).toEqual(expect.arrayContaining(['gasped', 'fled']));
  at('muneo', 1); under(); run(10); expect(count(p.bag, 'muneo')).toBe(1); expect(told().some((e) => e.e === 'fled')).toBe(false);
});
it('test_an_octopus_sits_alone_in_few_of_the_deep_reefs', () => { for (const seed of [1, 11]) { const l = reefs(landOf(seed)), n = l.map((o) => o.holds.filter((c) => c.k === 'muneo').length); expect(Math.max(...n)).toBe(1); const all = n.reduce((a, b) => a + b); expect(all, `${seed}`).toBeGreaterThan(2); expect(all / l.length).toBeLessThan(0.25); } });
it('test_anemones_sting_a_bare_hand_and_not_a_glove', () => {
  const take = (glove?: string) => { const o = at('jeonbok', 1); o.holds[0]!.nettle = true; p.wear.hands = glove ? make(glove, 1, NOON) : null; told(); under(); run(10); expect(left(w.gone, o, w.hour)).toHaveLength(0); return told().some((e) => e.e === 'stung'); }; expect(take()).toBe(true); expect(take('wraps')).toBe(true); expect(p.hurts.armR).toBeGreaterThan(0); expect(take('gloves')).toBe(false); expect(take('wraps-leather-0-0')).toBe(false);
  const l = reefs(landOf(11)).flatMap((o) => o.holds), ear = l.filter((c) => c.k === 'jeonbok'), by = l.filter((c) => c.nettle); expect(by.length).toBeGreaterThan(3); expect(by.every((c) => c.k === 'jeonbok')).toBe(true); expect(by.length).toBeLessThan(ear.length / 2);
});
