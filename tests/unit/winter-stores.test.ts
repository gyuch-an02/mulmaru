import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { CAMELLIA, facing, openings, plenty, terraceAt, wallsOf } from '../../src/sim/camellia-isle.ts';
import { BUILDS, ISLES, ITEMS, MEAL, SEASON, TIDE, WAY } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { worth } from '../../src/sim/sites.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';
import { mendOf, run as flow } from '../../src/sim/water.ts';
import { bearing, seasonAt } from '../../src/sim/weather.ts';

const isle = ISLES.find((o) => o.id === 'camellia')!, days = Array.from({ length: SEASON.year * 2 }, (_, i) => i / 2), LATE = days.find((d) => bearing('yuzu', d * 24 + 12))! + 1;
let w: World, p: Player;
const run = (secs: number) => { for (let t = 0; t < secs; t += 0.1) { p.body = { warm: 90, food: 90, water: 90, rest: 90, hp: 100 }; w.mobs.clear(); w.tick(0.1); } };
const heard = (e: string) => w.drain().filter((q) => q.ev.e === e).map((q) => String(q.ev.k)), at = (q: { x: number; z: number }, dz = 1.2) => { p.x = q.x; p.z = q.z + dz; }, trees = (t: number) => w.land.propsNear(isle.x + 68, isle.z, 40).filter((q) => q.kind === 'yuzu' && terraceAt(w.land, q) === t);
const mend = (t: number) => { for (const o of openings(w, t)) w.put({ k: 'doldam', x: o.x, z: o.z, ry: o.ry, by: p.id }); }, pick = (q: { id: string; x: number; z: number }) => { at(q, 1); w.act(p.id, { c: 'prop', id: q.id }); run(4); };
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나', 'a'); w.nextEvent = 1e9; p.bag.fill(null); w.hour = LATE * 24 + 10; w.drain(); });

describe('citrons for the winter', () => {
  it('they_bear_only_in_the_last_days_of_autumn', () => { const on = days.filter((d) => bearing('yuzu', d * 24)); expect(on.length / 2).toBeCloseTo(7, 0); for (const d of on) expect(seasonAt(d * 24).k).toBe('autumn'); expect(seasonAt((on.at(-1)! + 0.5) * 24).k).toBe('winter'); });
  it('a_tree_is_picked_once_a_year', () => {
    const q = trees(0)[0]!; pick(q); const n = count(p.bag, 'yuzu'); expect(n).toBeGreaterThanOrEqual(3); w.hour += 60; pick(q); expect(count(p.bag, 'yuzu')).toBe(n);
    w.hour = (LATE + SEASON.year) * 24 + 10; run(30); pick(q); expect(count(p.bag, 'yuzu')).toBeGreaterThan(n);
  });
  it('out_of_season_there_are_only_sticks', () => { w.hour = (LATE - 12) * 24 + 10; pick(trees(0)[0]!); expect(count(p.bag, 'yuzu')).toBe(0); expect(count(p.bag, 'stick')).toBeGreaterThan(0); });
  it('a_cup_keeps_the_cold_off_longer_than_any_other_food', () => { const [k, h] = ITEMS.yuzu_tea!.eat!.buff!; expect(k).toBe('hot'); for (const [n, it] of Object.entries(ITEMS)) if (n !== 'yuzu_tea' && !n.includes('yuzu_c') && it.eat?.buff?.[0] === 'hot') expect(it.eat.buff[1], n).toBeLessThan(h); });
  it('on_a_winter_night_it_is_felt_but_does_not_take_the_place_of_a_fire', () => { const feel = () => { run(0.3); return p.feels!; }; w.hour = 54 * 24 + 2; const bare = feel(); p.buffs.hot = 20; expect(feel() - bare).toBeCloseTo(MEAL.hot, 0); expect(feel()).toBeLessThan(9); });
});

describe('the walls of the terraces', () => {
  it('some_of_each_has_fallen_on_every_island', () => { for (const s of [1, 2, 3, 7, 42, 99, 2027]) { const v = new World(s, 'normal', rng(1)); for (const t of [0, 1]) { const n = openings(v, t).length; expect(n, `seed ${s}`).toBeGreaterThanOrEqual(CAMELLIA.walls.least); expect(n).toBeLessThan(8); } } });
  it('what_stands_is_known_by_the_names_of_the_plants', () => { for (const q of wallsOf(w.land)) expect(!!w.land.prop(q.id), q.id).toBe(!q.down); });
  it('a_wall_can_be_laid_into_every_opening_of_every_island', () => { for (const s of [1, 7, 42, 2027]) { const v = new World(s, 'normal', rng(1)); for (const o of openings(v)) expect(v.barred('doldam', o.x, o.z), `seed ${s} ${o.id}`).toBe(null); } });
  it('whoever_closes_the_last_opening_hears_of_it_and_the_trees_bear_half_as_much_again', () => {
    const l = openings(w, 0); add(p.bag, make('stone', 50, 0), 0 as never); const before = plenty(w, 0);
    l.forEach((o, i) => { at(o); w.act(p.id, { c: 'build', k: 'doldam', x: o.x, z: o.z, ry: o.ry }); run(8); expect(openings(w, 0).length).toBe(l.length - 1 - i); expect(heard('wall')).toEqual(i === l.length - 1 ? ['whole'] : []); });
    expect(before).toBeLessThan(1.5); expect(plenty(w, 0)).toBeCloseTo(1.5); expect(plenty(w, 1)).toBeLessThan(1.5); expect(count(p.bag, 'stone')).toBe(50 - l.length * BUILDS.doldam!.in.stone!);
  });
  it('more_fruit_hangs_behind_a_whole_wall', () => { const sum = (whole: boolean) => { w = new World(7, 'normal', rng(5)); p = w.join('a', '하나', 'a'); p.bag.fill(null); w.nextEvent = 1e9; w.hour = LATE * 24 + 10; if (whole) { mend(0); mend(1); } for (const t of [0, 1]) for (const q of trees(t)) pick(q); return count(p.bag, 'yuzu'); }; const open = sum(false), whole = sum(true); expect(whole).toBeGreaterThan(open * 1.1); expect(whole).toBeLessThan(75); });
  it('the_first_one_picked_says_how_the_wall_is', () => { const [a, b] = trees(0); w.drain(); pick(a!); expect(heard('wall')).toEqual(['open']); pick(b!); expect(heard('wall')).toEqual([]); mend(1); pick(trees(1)[0]!); expect(heard('wall')).toEqual(['more']); });
  it('carrying_off_a_piece_opens_the_wall_again', () => { const q = wallsOf(w.land).find((o) => !o.down)!, n = openings(w).length; w.gone.set(q.id, 1e9); expect(openings(w).length).toBe(n + 1); });
  it('an_old_island_has_neither', () => { const v = new World(7, 'normal', rng(1), 3); expect(wallsOf(v.land)).toEqual([]); expect(openings(v)).toEqual([]); expect(terraceAt(v.land, { x: isle.x + 68, z: isle.z - 8 })).toBe(-1); expect(facing(v.land)).toEqual([]); });
});

describe('a trough of bamboo', () => {
  const trough = (of?: string[]) => w.put({ k: 'trough', x: p.x + 3, z: p.z, ry: Math.PI / 2, len: 4, y: [5, 4.8], by: p.id, ...(of && { of }) } as Omit<Obj, 'id'>);
  it('lasts_longer_than_one_of_boards', () => { expect(worth('trough').uses).toBe(WAY.lasts); expect(worth('trough', ['bamboo']).uses).toBe(90); });
  it('wears_as_it_is_made_of', () => { w.hour = 25 * 24 + 12; const t = w.put({ k: 'tank', x: p.x, z: p.z, ry: 0, n: 40 }); for (const [of, d] of [[undefined, 60], [['bamboo'], 90]] as const) { t.n = 40; const o = w.put({ k: 'trough', x: t.x + WAY.rim + 2, z: t.z, ry: Math.PI / 2, len: 4, y: [5, 4.8], ...(of && { of: [...of] }) }); flow(w, 24); expect(1 - (o.hp ?? 1)).toBeCloseTo(1 / d, 4); w.remove(o.id); } });
  it('is_mended_with_what_it_is_made_of', () => { expect(mendOf(trough())).toBe('plank'); const o = trough(['bamboo']); expect(mendOf(o)).toBe('bamboo'); o.hp = 0.2; p.bag[0] = make('plank', 3, 0); w.act(p.id, { c: 'obj', id: o.id, how: 'mend' }); run(5); expect(o.hp).toBe(0.2); p.bag[1] = make('bamboo', 1, 0); w.act(p.id, { c: 'obj', id: o.id, how: 'mend' }); run(5); expect(o.hp).toBe(1); expect(count(p.bag, 'bamboo')).toBe(0); expect(count(p.bag, 'plank')).toBe(3); });
});

describe('camellias on the sea', () => {
  const petals = () => [...w.objs.values()].filter((o) => o.v === 'petals');
  it('come_to_the_near_beaches_of_the_main_island_in_the_last_days_of_winter', () => {
    w.hour = 55 * 24; run(1); expect(petals()).toEqual([]); const thaw = SEASON.year * 24 + seasonAt(SEASON.year * 24).left * 24; w.hour = thaw - CAMELLIA.ashore.days * 24 + 0.5; w.drain(); run(1);
    const from = w.hour; let told = 0; while (w.hour < thaw - 1) { w.hour += TIDE.period / 2; run(0.3); told += heard('tide').filter((k) => k === 'blossoms').length; } expect(told).toBe(1); expect(from).toBeLessThan(thaw);
    const l = petals(); expect(l.length).toBeGreaterThan(3); expect(l.length).toBeLessThan(12); for (const o of l) { expect(w.land.isleAt(o.x, o.z)).toBe(null); expect(o.x).toBeGreaterThan(100); expect(w.land.at(o.x, o.z)).toBeGreaterThan(CAMELLIA.ashore.high[0] - 0.01); }
    const o = l[0]!; at(o, 0.5); w.act(p.id, { c: 'obj', id: o.id, how: 'open' }); run(3); expect(count(p.bag, 'camellia')).toBeGreaterThanOrEqual(CAMELLIA.ashore.gives[0]);
  });
});
