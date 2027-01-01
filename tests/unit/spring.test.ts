// The hot spring of the resort isle, its palms and crocodiles, and the spring of the pine cape. Rules in design/gdd/regions.md.
import { describe, expect, it } from 'vitest';
import { LAIR, LAIRS, STRAYS } from '../../src/sim/data.ts';
import { walk } from '../../src/sim/walk.ts';
import { landOf } from '../../src/sim/land.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';
import { BATH, SEEP, SPRING, bathOf, paved, planted, seat, springOf, stepUp, thaw } from '../../src/sim/spring.ts';
import { placeOf } from '../../src/sim/story.ts';
import { inSeason, seaAt, seasonAt } from '../../src/sim/weather.ts';

const NEW = 4, OLD = 3, SEEDS = [7, 11, 99, 3, 1234], CLIMB = 3.4;
const old = LAIRS.find((l) => l.mob === 'old_croc')!;
const well = (p: Player) => { p.body = { warm: 90, food: 90, water: 90, rest: 90, hp: 100 }; };

describe.each(SEEDS)('the springs of island %i', (seed) => {
  const l = landOf(seed, NEW), q = springOf(l)!;
  it('hot_water_stands_above_every_tide', () => {
    const lake = l.lakeAt(q.x, q.z)!; expect(lake.hot).toBe(true); expect(l.depth(q.x, q.z, 0)).toBeGreaterThan(0.8);
    let most = 0; for (let h = 100; h < 700; h += 0.5) most = Math.max(most, seaAt(h)); expect(lake.y).toBeGreaterThan(most + 0.5);
  });
  it('crocodiles_can_walk_all_around_it', () => { for (let i = 0; i < 24; i++) for (const d of [SPRING.pool + 3, LAIR.out, SPRING.flat - 3]) expect(l.at(q.x + Math.sin(i / 3.82) * d, q.z + Math.cos(i / 3.82) * d)).toBeLessThan(CLIMB - 0.3); });
  it('thirty_to_forty_palms_stand_there_and_none_elsewhere', () => {
    const palms = planted(l).filter((p) => p.kind === 'palm'); expect(palms.length).toBeGreaterThanOrEqual(30); expect(palms.length).toBeLessThanOrEqual(40);
    const all = l.propsNear(q.x, q.z, 180).filter((p) => p.kind === 'palm'); expect(all.length).toBe(palms.length); for (const p of palms) expect(l.prop(p.id)).toEqual(p);
    expect(l.propsNear(640, 400, 330).some((p) => p.kind === 'palm')).toBe(false);
  });
  it('the_notes_lie_on_dry_ground_beside_it', () => { for (const b of STRAYS) if (b.moved) { const at = placeOf(l, b); expect(Math.hypot(at.x - q.x, at.z - q.z)).toBeLessThan(SPRING.flat + 2); expect(l.lakeAt(at.x, at.z, 1)).toBeNull(); expect(planted(l).every((p) => Math.hypot(p.x - at.x, p.z - at.z) > 1.2), b.id).toBe(true); } });
  it('greens_can_be_dug_by_the_warm_water_in_winter_only', () => {
    const g = l.propsNear(q.x, q.z, 30).filter((p) => p.kind === 'naeng_w' || p.kind === 'dallae_w'); expect(g.length).toBeGreaterThan(10); for (const p of g) { expect(thaw(l, p.x, p.z)).toBeLessThan(0.5); expect(paved(l, p.x, p.z)).toBe(false); } expect(l.propsNear(q.x, q.z, 180).filter((p) => p.kind.endsWith('_w')).length).toBe(g.length);
    for (let h = 0; h < 24 * 56; h += 24) expect(inSeason('naeng_w', h)).toBe(seasonAt(h).k === 'winter');
  });
  it('fresh_water_stands_in_the_pine_cape', () => { const s = l.seep!; expect(l.regionAt(s.x, s.z).id).toBe(SEEP.region); const w = l.lakeAt(s.x, s.z)!; expect(w.hot).toBeFalsy(); expect(w.ice).toBe(false); expect(l.depth(s.x, s.z, 0)).toBeGreaterThan(0.6); });
  it('a_saved_island_keeps_all_where_it_was', () => { const was = landOf(seed, OLD); expect(springOf(was)).toBeUndefined(); expect(was.seep).toBeUndefined(); expect(seat(was, old)!.id).toBe('stilt'); expect(STRAYS.filter((b) => b.moved).map((b) => seat(was, b)!.id)).toEqual(['light', 'light', 'stilt']); expect(planted(was)).toEqual([]); });
});

describe.each(SEEDS)('the bath of island %i', (seed) => {
  const l = landOf(seed, NEW), q = springOf(l)!, b = bathOf(l)!, wall = b.parts.filter((p) => p.k.startsWith('bath_wall') || p.k === 'bath_fallen'), from = (p: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z);
  it('the_wall_closes_around_the_water', () => {
    expect(wall.length).toBeGreaterThan(40); for (const [i, p] of wall.entries()) { const n = wall[(i + 1) % wall.length]!; expect(Math.hypot(p.x - n.x, p.z - n.z)).toBeLessThan(BATH.wall.long * 1.15); }
    for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, at = (d: number) => l.at(q.x + Math.sin(a) * d, q.z + Math.cos(a) * d), near = wall.reduce((m, p) => (Math.hypot(p.x - q.x - Math.sin(a) * from(p), p.z - q.z - Math.cos(a) * from(p)) < Math.hypot(m.x - q.x - Math.sin(a) * from(m), m.z - q.z - Math.cos(a) * from(m)) ? p : m)); expect(at(from(near) - 2.2)).toBeLessThan(SPRING.high); for (const o of [0.4, 1.5, 3]) { expect(at(from(near) + o)).toBeGreaterThan(SPRING.high - 0.02); expect(at(from(near) + o)).toBeLessThan(SPRING.high + 0.3); } }
  });
  it('people_and_crocodiles_step_over_it_from_every_side', () => { for (let i = 0; i < 16; i++) { const a = q.ry + BATH.arbor + 0.5 + i / 16 * (6.283 - 1.5), d = 15; for (const body of [0.28, 0.55]) { const to = walk(l, [], new Set(), { x: q.x + Math.sin(a) * d, z: q.z + Math.cos(a) * d }, -Math.sin(a) * 9, -Math.cos(a) * 9, true, body); if (Math.abs(Math.atan2(Math.sin(a - q.ry - BATH.pipe), Math.cos(a - q.ry - BATH.pipe))) > 0.15) expect(from(to), `${i}`).toBeLessThan(7); } } });
  it('the_pipe_stops_who_walks_into_it', () => { const p = b.parts.find((o) => o.k === 'bath_pipe')!, a = p.ry, to = walk(l, [], new Set(), { x: p.x + Math.sin(a) * 2, z: p.z + Math.cos(a) * 2 }, -Math.sin(a) * 2, -Math.cos(a) * 2, true); expect(Math.hypot(to.x - p.x, to.z - p.z)).toBeGreaterThan(0.5); });
  it('nothing_grows_through_the_paving_and_no_palm_stands_in_it', () => { expect(l.propsNear(q.x, q.z, 22).filter((p) => paved(l, p.x, p.z)).map((p) => p.kind)).toEqual([]); });
  it('snow_stays_away_from_the_water_and_lies_beyond', () => { expect(thaw(l, q.x + 12, q.z)).toBe(0); expect(thaw(l, q.x + 26, q.z)).toBe(1); });
  it('one_stands_on_top_of_the_wall_and_on_the_ground_beside_it', () => { const p = wall.find((o) => o.k !== 'bath_fallen')!; expect(l.at(p.x, p.z) + stepUp(l, p.x, p.z)).toBeCloseTo(SPRING.high + BATH.curb + BATH.wall.high, 1); expect(stepUp(l, p.x + Math.sin(p.ry) * 1.2, p.z + Math.cos(p.ry) * 1.2)).toBe(0); });
  it('a_saved_island_has_none', () => { const was = landOf(seed, OLD); expect(bathOf(was)).toBeNull(); expect(stepUp(was, q.x, q.z)).toBe(0); expect(thaw(was, q.x, q.z)).toBe(1); });
});
describe('the hot spring', () => {
  const at = (lay: number, far: number) => { const w = new World(7, 'normal', rng(5), lay), p = w.join('a', '하나'), q = seat(w.land, old)!; w.hour = 60; p.x = q.x + far; p.z = q.z; return { w, p, q }; };
  const kinds = (w: World) => [...w.mobs.values()].map((m) => m.k);
  it('the_old_crocodile_and_its_kin_wait_there', () => { const { w, p } = at(NEW, 60); for (let i = 0; i < 60; i++) { well(p); w.tick(0.1); } expect(kinds(w).filter((k) => k === 'old_croc').length).toBe(1); expect(kinds(w).filter((k) => k === 'croc').length).toBe(SPRING.brood.many); });
  it('the_old_crocodile_stays_in_the_marsh_of_a_saved_island', () => { const { w, p, q } = at(OLD, 60); for (let i = 0; i < 60; i++) { well(p); w.tick(0.1); } const m = [...w.mobs.values()].find((o) => o.k === 'old_croc')!; expect(Math.hypot(m.x - q.x, m.z - q.z)).toBeLessThan(40); });
  it('others_come_only_hours_after_one_was_killed', () => {
    const { w, p } = at(NEW, 60), run = () => { for (let i = 0; i < 60; i++) { well(p); w.tick(0.1); } }, crocs = () => [...w.mobs.values()].filter((m) => m.k === 'croc' && Math.hypot(m.x - springOf(w.land)!.x, m.z - springOf(w.land)!.z) < 60); run();
    for (const m of crocs()) (w as unknown as { die(m: object, p: Player): void }).die(m, p); expect(crocs().length).toBe(0); run(); expect(crocs().length).toBe(0); w.hour += SPRING.brood.again; run(); expect(crocs().length).toBe(SPRING.brood.many);
  });
  it('one_lives_through_the_first_winter_night_in_it_and_not_beside_it', () => {
    const night = (dx: number) => { const { w, p, q } = at(NEW, 0); w.hour = 20; let low = 100; for (let t = 0; t < 12 * 60; t += 0.2) { p.x = q.x + dx; p.z = q.z; p.body = { ...p.body, food: 80, water: 80, rest: 80, hp: 100 }; w.mobs.clear(); w.tick(0.2); low = Math.min(low, p.body.warm); } return low; };
    expect(night(SPRING.pool - 2)).toBeGreaterThan(50); expect(night(SPRING.flat)).toBeLessThan(night(SPRING.pool - 2) - 20);
  });
});
