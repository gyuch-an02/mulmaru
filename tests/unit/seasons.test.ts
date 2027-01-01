// The year, the ginkgo road, hemp and ramie, and the heat of summer.
import { expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { AVENUE, BUILDS, HEAT, ITEMS, PROPS, RECIPES, SEASON } from '../../src/sim/data.ts';
import { landOf } from '../../src/sim/land.ts';
import { nameOf } from '../../src/sim/mix.ts';
import { rng } from '../../src/sim/rng.ts';
import { World } from '../../src/sim/sim.ts';
import { foliageAt, seasonAt } from '../../src/sim/weather.ts';

const world = (day: number, hour = 14) => { const w = new World(7, 'normal', rng(3)), p = w.join('seasons01', '하나'); w.hour = day * 24 + hour; w.nextEvent = 1e9; w.mobs.clear(); return { w, p, run: (s: number) => { for (let t = 0; t < s; t += 0.1) w.tick(0.1); } }; };
/** Half an hour of play with nothing but the cold to fear. */
const wait = (w: World, hours: number, each: () => void = () => {}) => { const end = w.hour + hours; while (w.hour < end) { w.mobs.clear(); w.tick(0.5); each(); } };

it('test_a_story_begins_in_deep_winter_and_spring_comes_within_a_week', () => { const s = seasonAt(new World(7, 'normal', rng(3)).hour); expect(s.k).toBe('winter'); expect(s.left).toBeLessThan(7); });
it('test_the_first_night_kills_without_a_fire_and_not_beside_one_under_a_roof', () => {
  const night = (camp: boolean) => { const { w, p } = world(0, 18); if (camp) { w.put({ k: 'fire', x: p.x + 1.2, z: p.z, ry: 0, lit: true, fuel: 24 }); w.put({ k: 'leanto', x: p.x, z: p.z, ry: 0 }); } wait(w, 13, () => Object.assign(p.body, { food: 60, water: 60, rest: 60 })); return p.body; };
  expect(night(false).warm).toBeLessThan(5); expect(night(true).warm).toBeGreaterThan(80);
});
it('test_leaves_turn_then_fall_and_lie_till_the_deep_of_winter', () => {
  const Y = SEASON.year, at = (d: number) => foliageAt(d * 24), steps = Array.from({ length: Y * 8 }, (_, i) => at(i / 8)); expect(at(Y * 0.5)).toEqual({ turned: 0, gone: 0, lie: 0 }); const late = at(Y * 0.8); expect(late.turned).toBe(1); expect(late.lie).toBeGreaterThan(0.9);
  for (let i = 1; i < steps.length; i++) expect(Math.abs(steps[i]!.gone - steps[i - 1]!.gone)).toBeLessThan(0.3); /* never all at once */
});
it('test_every_island_has_its_road_of_ginkgos_on_dry_open_ground', () => {
  for (const seed of [7, 4, 99]) { const l = landOf(seed), t = l.avenueTrees(); expect(t.length).toBe(2 * (Math.floor(AVENUE.long / AVENUE.every) + 1)); for (const q of t) { expect(l.at(q.x, q.z)).toBeGreaterThan(2); expect(l.lakeAt(q.x, q.z, 2)).toBeFalsy(); expect(l.prop(q.id)?.kind).toBe('ginkgo'); } const a = l.avenue!; for (let i = -6; i <= 6; i++) expect(l.propsNear(a.x + a.dx * i * 7, a.z + a.dz * i * 7, 3).filter((q) => PROPS[q.kind]!.r > 0)).toEqual([]); }
});
it('test_a_ginkgo_drops_its_nuts_in_autumn_only_and_an_old_camp_on_the_road_stays_clear', () => {
  for (const [day, k] of [[SEASON.year * 0.75, 'eunhaeng'], [SEASON.year / 3, 'stick']] as const) { const { w, p, run } = world(Math.floor(day)), t = w.land.avenueTrees()[3]!; p.x = t.x + 1.2; p.z = t.z; w.act(p.id, { c: 'prop', id: t.id }); run(4); expect(count(p.bag, k)).toBeGreaterThan(0); if (k === 'stick') expect(count(p.bag, 'eunhaeng')).toBe(0); }
  const { w } = world(3), t = w.land.avenueTrees()[3]!; w.put({ k: 'box', x: t.x + 1, z: t.z, ry: 0 }); const again = World.load(w.save(), rng(3)); expect(again.gone.has(t.id)).toBe(true); expect(again.gone.has(w.land.avenueTrees()[20]!.id)).toBe(false);
});
it('test_thread_is_spun_at_the_wheel_and_cloth_woven_at_the_loom', () => {
  const { w, p, run } = world(8); w.rand = () => 0.5; const go = (k: string) => { w.act(p.id, { c: 'craft', i: RECIPES.findIndex((r) => r.out === k) }); run(14); }; add(p.bag, make('flax', 6, w.hour)); go('samsil'); expect(count(p.bag, 'samsil')).toBe(0);
  w.put({ k: 'mulle', x: p.x + 1, z: p.z, ry: 0 }); go('samsil'); go('samsil'); expect(count(p.bag, 'samsil')).toBe(6); w.put({ k: 'beteul', x: p.x - 1, z: p.z, ry: 0 }); go('sambe'); expect(count(p.bag, 'sambe')).toBe(2); /* it does for cloth */ expect(count(p.bag, 'cloth')).toBe(2);
  for (const k of ['samsil', 'mosisil', 'sambe', 'mosi', 'mosip', 'eunhaeng', 'eunhaeng_c']) expect(ITEMS[k], k).toBeTruthy(); expect(BUILDS.mulle && BUILDS.beteul).toBeTruthy();
});
it('test_summer_lies_heavy_on_the_warmly_dressed_and_lightly_on_ramie', () => {
  const hot = (top: string, legs: string) => { const { w, p } = world(30); /* a dry day of high summer */ w.sky.cloud = 0; w.sky.wind = 0; p.wet = 0; p.wear = { ...p.wear, under: make(top, 1, 0), legs: make(legs, 1, 0) }; wait(w, 0.1); return p.heat!; };
  const thick = hot('sweater', nameOf('hide_trousers', ['fur', '0', 'gut'])), thin = hot(nameOf('sweater', ['mosi', '0', 'gut']), nameOf('hide_trousers', ['mosi', '0', 'gut'])); expect(thick).toBeGreaterThan(HEAT.shows); expect(thin).toBeLessThan(HEAT.shows);
});
