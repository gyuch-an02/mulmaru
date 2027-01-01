// The cave the tide shuts and the bottom a great tide shows. Rules in design/gdd/tideland.md.
import { describe, expect, it } from 'vitest';
import { landOf } from '../../src/sim/land.ts';
import { World } from '../../src/sim/sim.ts';
import { TIDE } from '../../src/sim/data.ts';
import { bareShoals, GROTTO as G, grottoOf, inGrotto, shipOf, SHOALS as S, shut, tideCave, turnsIn } from '../../src/sim/tideland.ts';
import { outOf } from '../../src/sim/turn.ts';
import { walk } from '../../src/sim/walk.ts';
import { greatTide, seaAt } from '../../src/sim/weather.ts';

const SEEDS = [1, 7, 19, 42, 500], HIGHEST = TIDE.great.high, NONE = new Set<string>();
const inside = (w: World) => [...w.objs.values()].filter((o) => o.k === 'wash' && o.n && inGrotto(w.land, o.x, o.z));
/** Walks straight from one spot towards another and says where it came to a stop. */
function goes(w: World, from: { x: number; z: number }, to: { x: number; z: number }, sea: number) { let p = { ...from }; const d = Math.hypot(to.x - from.x, to.z - from.z), vx = (to.x - from.x) / d * 0.15, vz = (to.z - from.z) / d * 0.15; for (let i = 0; i < d / 0.15; i++) p = walk(w.land, [], NONE, p, vx, vz, false, undefined, shut(w.land, sea)); return Math.hypot(p.x - to.x, p.z - to.z); }
/** Turns the hours on a quarter at a time and lets the sea fill and clear the cave. */
function tides(w: World, from: number, to: number) { for (w.hour = from; w.hour < to; w.hour += 0.25) tideCave(w, 0.25); }

describe.each(SEEDS)('the cave on island %i', (seed) => {
  const land = landOf(seed), o = grottoOf(land)!, at = (u: number, v: number) => { const q = outOf(o, u, v); return land.at(q.x, q.z); }, w = new World(seed, 'easy', () => 0.5);
  it('lies_in_the_isle_of_the_nests', () => { expect(land.isleAt(o.x, o.z)?.id).toBe('nests'); });
  it('has_a_floor_that_falls_dry_and_a_shelf_no_tide_reaches', () => { expect(at(0, 4)).toBeLessThan(-0.3); expect(at(0, 4)).toBeGreaterThan(-TIDE.height); for (const u of [-3, 0, 3]) expect(at(u, -6.8)).toBeGreaterThan(HIGHEST + 0.15); });
  it('is_walked_into_at_low_water_up_to_the_shelf', () => { expect(goes(w, outOf(o, 0, G.d + 6), outOf(o, 0, -6.5), -0.7)).toBeLessThan(0.5); });
  it('is_shut_at_high_water_from_both_sides', () => { expect(goes(w, outOf(o, 0, G.d + 6), outOf(o, 0, 0), 0.8)).toBeGreaterThan(G.d); expect(goes(w, outOf(o, 0, 0), outOf(o, 0, G.d + 6), 0.8)).toBeGreaterThan(3); });
  it('leaves_nothing_growing_or_lying_in_its_room', () => { expect(land.propsNear(o.x, o.z, 12).filter((p) => inGrotto(land, p.x, p.z))).toEqual([]); });
});
it('each_falling_tide_fills_the_cave_and_the_rising_one_empties_it', () => {
  const w = new World(7, 'easy', () => 0.5), T = TIDE.period, low = T * 4.75, high = T * 5.25; tides(w, T * 4.25, low); const n = inside(w); expect(n.filter((q) => q.v === 'rockpool')).toHaveLength(G.pools.length); expect(n.filter((q) => q.v === 'mussels')).toHaveLength(G.mussels.length); expect(n.every((q) => q.bag!.length > 0)).toBe(true);
  tides(w, low, high); expect(inside(w)).toEqual([]); tides(w, high, high + T / 2); expect(inside(w).length).toBeGreaterThanOrEqual(G.pools.length + G.mussels.length);
});
it('says_how_long_the_mouth_stays_shut', () => { for (let h = 40; h < 90; h += 1.3) if (seaAt(h) > G.shut) { const t = turnsIn(h, true); expect(t).toBeGreaterThan(0); expect(t).toBeLessThan(TIDE.period / 2); expect(seaAt(h + t)).toBeLessThanOrEqual(G.shut + 1e-9); } });
describe.each(SEEDS)('the bottom about the reef of island %i', (seed) => {
  const land = landOf(seed), ship = shipOf(land)!;
  it('hides_the_old_ship_under_every_common_tide_and_shows_it_at_a_great_one', () => { for (const z of [-4, 0, 4]) { const q = outOf(ship, 0, z), y = land.at(q.x, q.z); expect(y).toBeLessThan(-TIDE.height - 0.3); expect(y).toBeGreaterThan(-TIDE.great.low + 0.3); } });
  it('is_reached_on_foot_from_the_reef_when_the_sea_is_out', () => { const o = land.isles.find((q) => q.id === 'reef')!; for (let i = 0; i <= 40; i++) expect(land.at(o.x + (ship.x - o.x) * i / 40, o.z + (ship.z - o.z) * i / 40)).toBeGreaterThan(-TIDE.great.low); });
  it('lays_pools_tangle_and_things_to_dig_for_and_takes_them_back', () => { const w = new World(seed, 'easy', () => 0.5), was = new Set(w.objs.keys()); w.hour = TIDE.great.first - greatTide(TIDE.great.first) - 3; bareShoals(w, 5.4); const n = [...w.objs.values()].filter((q) => !was.has(q.id)), of = (v: string) => n.filter((q) => q.v === v); expect(of('rockpool')).toHaveLength(S.pools); expect(of('kelp')).toHaveLength(S.kelp); expect(of('sunk')).toHaveLength(S.sunk); expect(of('sunk').every((q) => q.bag!.length > 0)).toBe(true); expect(n.every((q) => q.due! > w.hour && land.at(q.x, q.z) < S.highest)).toBe(true); });
});
it('older_islands_have_neither', () => { for (const lay of [1, 2, 3]) { const l = landOf(7, lay); expect(grottoOf(l)).toBeUndefined(); expect(shipOf(l)).toBeNull(); expect(shut(l, 2)).toEqual([]); } });
it('a_great_tide_bares_the_bottom_by_itself', () => { const w = new World(7, 'easy', () => 0.5), noon = TIDE.great.first - greatTide(TIDE.great.first); w.join('tide000001', '하나'); w.nextEvent = 1e9; w.hour = noon - TIDE.great.out - 0.3; for (let t = 0; t < 400; t++) w.tick(0.1); const n = () => [...w.objs.values()].filter((q) => q.k === 'mound' && q.v === 'sunk').length; expect(n()).toBe(S.sunk); w.hour = noon + TIDE.great.back + 0.2; for (let t = 0; t < 200; t++) w.tick(0.1); expect(n()).toBe(0); });
