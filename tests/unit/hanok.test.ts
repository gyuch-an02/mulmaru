// The house of straw, paper and stone: hanji doors and dry-stone walls. Rules in design/gdd/items-and-crafting.md.
import { beforeEach, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { BUILDS, DOLDAM, MOBS, RECIPES } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';
import { looks, needs, partsOf, swap, worth, YARD } from '../../src/sim/sites.ts';
import { shelf } from '../../src/sim/ferment.ts';
import { joined, outOf, walk } from '../../src/sim/walk.ts';

let w: World, p: Player, at: { x: number; z: number };
const run = (s: number) => { for (let t = 0; t < s; t += 0.1) w.tick(0.1); }, wall = (x: number, z: number, ry = 0) => w.put({ k: 'doldam', x, z, ry }) as Obj;
beforeEach(() => {
  w = new World(7, 'easy', rng(3)); w.rand = () => 0.5; p = w.join('a', '가람'); w.nextEvent = 1e9; w.mobs.clear(); at = { x: p.x, z: p.z };
  for (const o of w.land.propsNear(p.x, p.z, 20)) w.gone.set(o.id, 1); for (const o of [...w.objs.values()]) if (Math.hypot(o.x - p.x, o.z - p.z) < 20) w.objs.delete(o.id);
});

it('nobody_walks_through_a_wall_and_everybody_through_its_gap', () => {
  for (const x of [-1.5, 0, 1.5]) wall(at.x + x, at.z + 2); const go = (x: number) => walk(w.land, w.objs.values(), w.gone, { x: at.x + x, z: at.z }, 0, 4, true).z - at.z;
  expect(go(0)).toBeLessThan(2); expect(go(0.75)).toBeLessThan(2); w.objs.delete([...w.objs.values()].at(-2)!.id); expect(go(0)).toBeCloseTo(4, 1);
});
it('only_wolves_and_bears_leap_it', () => { expect(Object.keys(MOBS).filter((k) => MOBS[k]!.vaults).sort()).toEqual(['bear', 'old_bear', 'white_wolf', 'wolf']); });
it('the_next_length_goes_on_from_the_nearest_free_end', () => {
  const a = wall(at.x, at.z), q = joined(w.objs.values(), { x: at.x + 1.6, z: at.z + 0.1 })!, end = outOf(a, DOLDAM.long / 2, 0), from = outOf(q, -DOLDAM.long / 2, 0);
  expect(Math.hypot(end.x - from.x, end.z - from.z)).toBeLessThan(0.01); expect(q.x).toBeGreaterThan(at.x + 1.3); expect(joined(w.objs.values(), { x: at.x + 6, z: at.z })).toBeNull();
  wall(q.x, q.z, q.ry); const r = joined(w.objs.values(), { x: at.x + 0.9, z: at.z + 0.6 }); /* an end that two share is not free */ if (r) expect(Math.hypot(outOf(r, -DOLDAM.long / 2, 0).x - end.x, outOf(r, -DOLDAM.long / 2, 0).z - end.z)).toBeGreaterThan(0.5);
});
it('lengths_are_built_in_a_row_but_not_on_top_of_one_another', () => {
  const lay = (x: number) => { p.busy = null; add(p.bag, make('stone', 5, w.hour)); w.act(p.id, { c: 'build', k: 'doldam', x: at.x + x, z: at.z + 2, ry: 0 }); run(BUILDS.doldam!.secs * 3); return [...w.objs.values()].filter((o) => o.k === 'doldam').length; };
  expect(lay(0)).toBe(1); expect(lay(1.5)).toBe(2); expect(lay(1.7)).toBe(2); expect(w.barred('doldam', at.x, at.z + 2)).toBe('crowd');
});
it('no_wall_goes_through_a_house', () => { w.put({ k: 'hut', x: at.x, z: at.z, ry: 0 }); expect(w.barred('doldam', at.x + 2.2, at.z)).toBe('crowd'); expect(w.barred('doldam', at.x + 5, at.z)).toBeNull(); });
it('hanji_is_made_of_fibre_and_clean_water', () => {
  w.rand = () => 0.99; add(p.bag, make('fibre', 10, w.hour)); w.act(p.id, { c: 'craft', i: RECIPES.findIndex((r) => r.out === 'hanji') }); run(20); expect(count(p.bag, 'hanji')).toBe(0); add(p.bag, make('water', 1, w.hour)); w.act(p.id, { c: 'craft', i: RECIPES.findIndex((r) => r.out === 'hanji') }); run(20); expect(count(p.bag, 'hanji')).toBe(1);
});
it('a_paper_door_warms_but_keeps_no_fox_out', () => {
  const of = ['fibre', 'clay', '0', 'hanji', '0', '0'], open = parts(); expect(worth('hut', of).draught).toBeLessThan(worth('hut', open).draught); expect(worth('hut', of).warm).toBeGreaterThan(worth('hut', open).warm);
  expect(worth('hut', of).shut).toBeFalsy(); expect(worth('hut', ['fibre', 'clay', '0', 'plank', '0', '0']).shut).toBe(true); expect(needs('hut', of).hanji).toBe(4); expect(swap('hut', open, of).need).toEqual({ hanji: 4 });
});

const parts = (yard = '0') => ['fibre', 'clay', '0', '0', '0', yard], give = (l: Record<string, number>) => { for (const [k, n] of Object.entries(l)) add(p.bag, make(k, n, w.hour)); }, yard = (h: Obj) => w.yardOf(h);
const house = () => { const h = w.put({ k: 'hut', x: at.x, z: at.z, ry: 0, of: parts() }) as Obj; p.bag.fill(null); return h; }, fit = (h: Obj, to: string) => { p.busy = null; w.act(p.id, { c: 'obj', id: h.id, how: 'fit', seat: YARD.seat, to }); run(30); };
it('a_terrace_is_put_up_from_the_house_and_comes_back_whole', () => {
  const h = house(); give({ stone: 12 }); fit(h, 'stone'); expect(yard(h)).toBeUndefined(); expect(count(p.bag, 'stone')).toBe(12); give({ clay: 3 }); fit(h, 'stone');
  const d = yard(h)!; expect(d.k).toBe('jangdok'); expect(Math.hypot(d.x - h.x, d.z - h.z)).toBeLessThan(4.5); expect(count(p.bag, 'stone') + count(p.bag, 'clay')).toBe(0); expect(looks('hut', h.of)).toBe(looks('hut', parts()));
  expect(World.load(w.save()).yardOf(h)?.id).toBe(d.id); fit(h, '0'); expect(yard(h)).toBeUndefined(); expect([count(p.bag, 'stone'), count(p.bag, 'clay')]).toEqual([12, 3]);
});
it('it_goes_to_the_other_side_when_one_is_taken_and_says_so_when_none_is_free', () => {
  const h = house(), one = w.yardSpot(h)!; w.put({ k: 'box', x: one.x, z: one.z, ry: 0 }); const two = w.yardSpot(h)!; expect(Math.sign(two.x - h.x)).toBe(-Math.sign(one.x - h.x)); w.put({ k: 'box', x: two.x, z: two.z, ry: 0 }); const three = w.yardSpot(h)!; w.put({ k: 'box', x: three.x, z: three.z, ry: 0 });
  expect(w.yardSpot(h)).toBeUndefined(); give({ stone: 12, clay: 3 }); w.drain(); fit(h, 'stone'); expect(yard(h)).toBeUndefined(); expect(count(p.bag, 'stone')).toBe(12); expect(JSON.stringify(w.drain())).toContain('beside');
});
it('it_may_be_planned_with_the_house_and_goes_down_with_it', () => {
  give(needs('hut', parts('stone'))); give({ rope: 9, nails: 20 }); w.act(p.id, { c: 'build', k: 'hut', x: at.x, z: at.z, ry: 0, of: parts('stone') }); run(200); const h = [...w.objs.values()].find((o) => o.k === 'hut')!; expect(yard(h)).toBeTruthy();
  p.busy = null; w.act(p.id, { c: 'obj', id: h.id, how: 'break' }); run(20); expect([...w.objs.values()].some((o) => o.k === 'hut' || o.k === 'jangdok')).toBe(false);
});
it('taking_the_terrace_down_by_itself_takes_it_off_the_house', () => { const h = house(); give({ stone: 12, clay: 3 }); fit(h, 'stone'); const d = yard(h)!; Object.assign(p, { x: d.x + 1.2, z: d.z }); w.act(p.id, { c: 'obj', id: d.id, how: 'break' }); run(30); expect(yard(h)).toBeUndefined(); expect(partsOf(h)[YARD.seat]).toBe('0'); expect(count(p.bag, 'stone')).toBe(12); });
it('jars_find_their_own_places_on_it_until_it_is_full', () => {
  const d = w.put({ k: 'jangdok', x: at.x + 1.6, z: at.z, ry: 0.4 }) as Obj; p.bag.fill(null); const set = (k: string) => { p.busy = null; give({ [k]: 1 }); w.act(p.id, { c: 'obj', id: d.id, how: 'set' }); run(8); const left = count(p.bag, k); p.bag.fill(null); return !left; };
  let n = 0; while (n < 20 && set('jar2')) n++; expect(n).toBeGreaterThanOrEqual(5); const jars = [...w.objs.values()].filter((o) => o.k === 'onggi2'); expect(jars).toHaveLength(n); for (const o of jars) expect(shelf([d], o)).toBe(d);
  for (const a of jars) for (const b of jars) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(BUILDS.onggi2!.r * 2 - 0.01); expect(set('jar3')).toBe(false);
});
it('a_house_from_before_has_the_place_empty', () => { const h = w.put({ k: 'hut', x: at.x, z: at.z, ry: 0, of: ['fibre', 'clay', '0', '0', '0'] }) as Obj; expect(partsOf(h)).toHaveLength(6); give({ stone: 12, clay: 3 }); fit(h, 'stone'); expect(yard(h)).toBeTruthy(); });
