// The three rock isles each hold the one thing they are worth the rowing for. Rules in design/gdd/outer-isles.md.
import { describe, expect, it } from 'vitest';
import { landOf } from '../../src/sim/land.ts';
import { World } from '../../src/sim/sim.ts';
import { TIDE } from '../../src/sim/data.ts';
import { greatTide } from '../../src/sim/weather.ts';

const SEEDS = [1, 7, 19, 42, 500];
describe.each(SEEDS)('the rock isles of island %i', (seed) => {
  const land = landOf(seed), isle = (id: string) => land.isles.find((o) => o.id === id)!;
  it('has_a_ship_stranded_at_the_edge_of_the_sea', () => { const o = isle('wrecks'), p = land.places.find((q) => q.id === 'stranded')!; expect(land.isleAt(p.x, p.z)).toBe(o); expect(Math.hypot(p.x, p.z)).toBeLessThan(Math.hypot(o.x, o.z)); expect(p.y).toBeGreaterThan(0); expect(p.y).toBeLessThan(1); });
  it('has_nests_by_the_dozen_on_one_of_them', () => { const of = (id: string) => { const o = isle(id); return land.propsNear(o.x, o.z, o.r * 1.5).filter((p) => p.kind === 'nest').length; }; expect(of('nests')).toBeGreaterThan(14); expect(of('nests')).toBeGreaterThan(of('seals')); });
});
it('chests_lie_on_dry_ground_around_the_stranded_ship', () => { for (const seed of SEEDS) { const w = new World(seed, 'easy', () => 0.5), p = w.land.places.find((q) => q.id === 'stranded')!, all = [...w.objs.values()].filter((o) => o.k === 'cache' && Math.hypot(o.x - p.x, o.z - p.z) < 14); expect(all.length).toBe(5); for (const o of all) expect(w.land.at(o.x, o.z), `seed ${seed}`).toBeGreaterThan(-0.6); } });
it('seals_lie_on_their_isle_and_flee_into_the_sea', () => {
  let n = 0; const w = new World(7, 'easy', () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; }); w.nextEvent = 1e9; const o = w.land.isles.find((q) => q.id === 'seals')!, p = w.join('crags00001', '하나'); p.x = o.x; p.z = o.z + 130;
  for (let t = 0; t < 300 && ![...w.mobs.values()].some((m) => m.k === 'seal'); t++) { p.body.hp = 100; w.tick(0.1); } const m = [...w.mobs.values()].find((q) => q.k === 'seal'); expect(m).toBeDefined(); expect(Math.hypot(m!.x - o.x, m!.z - o.z)).toBeLessThan(o.r * 1.6);
  const q = w.addMob('seal', o.x + 40, o.z), was = Math.hypot(q.x - o.x, q.z - o.z); p.x = o.x + 36; p.z = o.z; for (let t = 0; t < 40; t++) { p.body.hp = 100; w.tick(0.1); } expect(Math.hypot(q.x - o.x, q.z - o.z)).toBeGreaterThan(was + 2);
});
describe.each(SEEDS)('what each small isle is for on island %i', (seed) => {
  const land = landOf(seed), isle = (id: string) => land.isles.find((o) => o.id === id)!;
  it('nests_are_far_fewer_on_the_reef_than_on_their_own_isle', () => { const of = (id: string) => { const o = isle(id); return land.propsNear(o.x, o.z, o.r * 1.5).filter((p) => p.kind === 'nest').length; }; expect(of('reef')).toBeLessThan(of('nests') * 0.6); });
  it('no_seals_live_on_the_reef', () => { expect(land.regions.find((r) => r.id === 'reef')!.mobs['seal']).toBeUndefined(); });
});
it('a_great_tide_washes_a_little_into_the_stranded_ship_once_and_the_next_one_takes_it_away', () => {
  const w = new World(7, 'easy', () => 0.5), p = w.land.places.find((q) => q.id === 'stranded')!, G = TIDE.great, lie = () => [...w.objs.values()].filter((o) => o.k === 'wash' && o.due === due && Math.hypot(o.x - p.x, o.z - p.z) < 16), one = w as unknown as { greatTide(h: number): void };
  const c = Array.from({ length: 4000 }, (_, i) => i * 0.05).find((h, i, l) => i > 0 && greatTide(l[i - 1]!) < G.throws && greatTide(h) >= G.throws)!; w.hour = c; const due = w.hour + TIDE.hold.stays; one.greatTide(0.25);
  expect(lie().length).toBe(TIDE.hold.lays.length); for (const o of lie()) { expect(o.bag!.some(Boolean)).toBe(true); expect(w.land.at(o.x, o.z)).toBeGreaterThan(-0.6); }
  expect(TIDE.hold.stays).toBeLessThanOrEqual(G.every);
});
