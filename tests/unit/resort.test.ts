// The resort that never opened. Rules in design/gdd/regions.md.
import { beforeEach, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { RESORT } from '../../src/sim/data.ts';
import { basinAt, beyond, brim, found, hides, onPath, pathOf, underRoof } from '../../src/sim/resort.ts';
import { avenueEnd, planted } from '../../src/sim/spring.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';
import { barred, into, outOf, walk } from '../../src/sim/walk.ts';

let w: World, p: Player, o: Obj; const all = () => [...w.objs.values()], lie = () => all().find((q) => q.k === 'resort'), up = (x: number, z: number) => { const q = outOf(o, x, z); return w.land.at(q.x, q.z) - w.land.yard!.y; };
/** Walks in small strides between spots of the resort and says where one ends up. */
const go = (...way: [number, number][]) => { let at = outOf(o, ...way[0]!); for (const t of way.slice(1)) for (let i = 0; i < 400; i++) { const to = outOf(o, ...t), dx = to.x - at.x, dz = to.z - at.z, d = Math.hypot(dx, dz); if (d < 0.1) break; const s = Math.min(0.08, d); at = walk(w.land, w.objs.values(), w.gone, at, dx / d * s, dz / d * s, false); } return into(o, at); };
const ends = (way: [number, number][]) => { const e = go(...way), t = way.at(-1)!; return Math.hypot(e.x - t[0], e.z - t[1]) < 0.4; };
beforeEach(() => { w = new World(7, 'easy', rng(3)); w.nextEvent = 1e9; w.mobs.clear(); p = w.join('a', '가람'); o = lie()!; });

it('stands_dry_and_level_near_the_south_lighthouse_on_every_island', () => {
  for (const seed of [1, 42, 99]) { const v = new World(seed, 'easy', rng(1), 3), r = [...v.objs.values()].find((q) => q.k === 'resort')!, t = v.land.places.find((q) => q.id === 'light')!; expect(Math.hypot(r.x - t.x, r.z - t.z)).toBeLessThanOrEqual(RESORT.site.to + 1); expect(v.land.yard!.y).toBeGreaterThan(RESORT.site.dry); }
});
it('stands_on_the_isle_that_is_its_own_clear_of_the_bath_and_the_palms', () => {
  for (const seed of [1, 5, 7, 42]) { const v = new World(seed, 'easy', rng(1)), r = [...v.objs.values()].find((q) => q.k === 'resort')!, i = v.land.isles.find((q) => q.id === 'resort')!, s = v.land.places.find((q) => q.id === 'spring')!; expect(Math.hypot(r.x - i.x, r.z - i.z)).toBeLessThanOrEqual(RESORT.isle.to + 1); expect(Math.hypot(r.x - s.x, r.z - s.z)).toBeGreaterThan(RESORT.isle.spring - 1); expect(v.land.yard!.y).toBeGreaterThan(RESORT.site.dry); for (const q of planted(v.land)) { const t = into(r, q); expect(beyond(t.x, t.z)).toBeGreaterThan(1); } }
});
it('the_rows_of_palms_lead_from_the_bath_to_its_front_steps', () => {
  for (const seed of [2, 7, 11, 1234]) { const l = new World(seed, 'easy', rng(1)).land, r = l.yard!, e = avenueEnd(l)!, V = RESORT.avenue, s = outOf(r, (RESORT.front[0] + RESORT.front[1]) / 2, RESORT.deck.d + 2), a = Math.atan2(s.x - e.x, s.z - e.z) - e.ry, back = Math.atan2(e.x - s.x, e.z - s.z) - r.ry; expect(Math.hypot(s.x - e.x, s.z - e.z)).toBeLessThan(V.to); expect(Math.cos(a)).toBeGreaterThanOrEqual(Math.cos(V.bend) - 1e-6); expect(Math.cos(back)).toBeCloseTo(1); }
});
it('the_builders_left_enough_for_one_of_each_thing_on_its_own_isle_only', () => {
  const inside = (v: World, k: string) => { const r = [...v.objs.values()].find((q) => q.k === 'resort')!; return [...v.objs.values()].filter((q) => q.k === 'cache' && beyond(into(r, q).x, into(r, q).z) === 0).reduce((s, q) => s + count(q.bag!, k), 0); };
  for (const [k, n] of [['gear', 2], ['pulley', 2], ['valve', 2], ['iron', 2]] as const) { expect(inside(w, k)).toBe(n); expect(inside(new World(7, 'easy', rng(1), 3), k)).toBe(0); }
});
it('a_handbill_tells_of_the_isle_where_there_is_one', () => { const has = (v: World) => [...v.objs.values()].some((q) => q.k === 'tale' && q.v === 'flyer'); expect(has(w)).toBe(true); expect(has(new World(7, 'easy', rng(1), 3))).toBe(false); });
it('broken_paving_leads_to_the_steps_and_no_tree_hides_them', () => {
  const l = pathOf(w.land), s = outOf(o, 7.3, RESORT.deck.d + 3); expect(l.length).toBeGreaterThan(70); expect(Math.min(...l.map((q) => Math.hypot(q.x - s.x, q.z - s.z)))).toBeLessThan(3); for (const q of l) { expect(onPath(w.land, q.x, q.z)).toBe(true); expect(w.land.lakeAt(q.x, q.z)).toBeNull(); }
  for (const q of w.land.propsNear(o.x, o.z, 50)) if (q.kind === 'pine') { const t = into(o, q); expect(hides(t.x, t.z)).toBe(false); }
});
it('the_terrace_is_climbed_by_its_steps_and_nowhere_else', () => {
  expect(up(0, 8)).toBeCloseTo(RESORT.high); expect(up(0, 11)).toBeCloseTo(0); expect(ends([[7.3, 11.8], [7.3, 8]])).toBe(true); expect(ends([[15.3, 3], [12, 3]])).toBe(true); expect(ends([[0, 11], [0, 8]])).toBe(false);
});
it('one_leaves_the_pool_at_its_shallow_end_only', () => {
  expect(basinAt(3, 2)).toBeLessThan(0); expect(up(3, 2)).toBeLessThan(0.3); expect(ends([[3, 2], [-7.5, 2.6], [-9.6, 2.6]])).toBe(true); expect(ends([[3, 2], [3, -3]])).toBe(false); for (const [x, z] of brim(12)) expect(Math.abs(basinAt(x, z))).toBeLessThan(0.01);
});
it('rooms_and_pen_are_entered_by_their_openings', () => {
  const { x, z, wide, deep } = RESORT.rooms, f = z + deep, door = x + wide - RESORT.rooms.stub - RESORT.rooms.door / 2; expect(ends([[door, f + 1.2], [door, f - 1.2]])).toBe(true); expect(ends([[x + 1.5, f + 1.2], [x + 1.5, f - 1.2]])).toBe(false);
  for (const i of [1, 2]) expect(ends([[x + wide * (i + 0.5), f + 1.2], [x + wide * (i + 0.5), f - 1]])).toBe(true); const { x: cx, z: cz, r, gate } = RESORT.pen, at = (d: number): [number, number] => [cx + Math.sin(gate) * d, cz + Math.cos(gate) * d]; expect(ends([at(r + 1), at(r - 1.5)])).toBe(true); expect(ends([[cx, cz + r + 1], [cx, cz + r - 1.5]])).toBe(false);
  expect(barred(w.land, w.objs.values(), outOf(o, x + wide - 0.8, z + 2), outOf(o, x + wide + 0.8, z + 2))).toBe(true);
});
it('two_rooms_keep_the_cold_out_and_the_broken_one_does_not', () => {
  const warm = (i: number) => underRoof(o, outOf(o, RESORT.rooms.x + RESORT.rooms.wide * (i + 0.5), RESORT.rooms.z + 2)); expect([warm(0), warm(1), warm(2)]).toEqual([7, 4, null]);
});
it('every_box_can_be_reached_and_holds_something', () => {
  const near = all().filter((q) => q.k === 'cache' && beyond(into(o, q).x, into(o, q).z) === 0); expect(near).toHaveLength(RESORT.holds.length); for (const q of near) expect(q.bag!.some(Boolean)).toBe(true);
});
it('the_pool_fills_with_rain_that_must_be_boiled', () => {
  const q = all().find((v) => v.v === 'rain')!; q.n = 3; p.bag.fill(null); add(p.bag, make('bottle', 2, w.hour)); p.x = q.x; p.z = q.z; w.act(p.id, { c: 'obj', id: q.id, how: 'take' }); expect(count(p.bag, 'water_d')).toBe(2); expect(count(p.bag, 'water')).toBe(0); expect(q.n).toBe(1);
});
it('comes_to_an_old_island_but_never_onto_a_camp', () => {
  const strip = () => { for (const q of all()) if (q.k === 'resort' || q.v === 'rain') w.remove(q.id); for (const q of all()) if (q.k === 'cache' && Math.hypot(q.x - o.x, q.z - o.z) < 30) w.remove(q.id); };
  strip(); const fire = w.put({ k: 'fire', ...outOf(o, 2, 2), ry: 0 }); found(w); expect(lie()).toBeUndefined(); w.remove(fire.id); found(w); expect(lie()).toMatchObject({ x: o.x, z: o.z }); const n = w.objs.size; found(w); expect(w.objs.size).toBe(n);
  const back = World.load(w.save(), rng(1)); expect([...back.objs.values()].filter((q) => q.k === 'resort')).toHaveLength(1); expect(back.land.yard!.y).toBeCloseTo(w.land.yard!.y);
});
it('no_house_and_no_field_on_its_concrete_but_a_fire_may_burn_there', () => {
  const at = (k: string, x: number, z: number) => { const q = outOf(o, x, z); return w.barred(k, q.x, q.z); }; expect(at('hut', 0, 8)).toBe('ruin'); expect(at('plot', 6, 6)).toBe('ruin'); expect(at('fire', 6, 6)).toBeFalsy();
});
it('no_tree_stands_in_it', () => { for (const q of w.land.propsNear(o.x, o.z, 40)) { const t = into(o, q); expect(beyond(t.x, t.z)).toBeGreaterThan(0.5); } });
