// The floor heated from below. Rules in design/gdd/items-and-crafting.md.
import { beforeEach, describe, expect, it } from 'vitest';
import { ITEMS, ONDOL, SECONDS_PER_HOUR } from '../../src/sim/data.ts';
import { count, make } from '../../src/sim/bag.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';
import { FLUE, HEARTH, partsOf, under, warmed, worth } from '../../src/sim/sites.ts';
import { outOf, solids, touches } from '../../src/sim/walk.ts';

let w: World, p: Player, flat: { x: number; z: number };
const PLAIN = ['fibre', 'log', 'plank', '0', 'clay'], WARM = ['fibre', 'log', 'slab', '0', 'clay'];
const run = (s: number) => { for (let i = 0; i < s * 10; i++) w.tick(0.1); }, hours = (n: number) => { for (let i = 0; i < n; i++) { w.mobs.clear(); p.body = { warm: 60, food: 80, water: 80, rest: 40, hp: 90 }; run(SECONDS_PER_HOUR); } };
const give = (k: string, n: number) => { while (n > 0) { const q = Math.min(n, ITEMS[k]!.stack); p.bag[p.bag.findIndex((s) => !s)] = make(k, q, w.hour); n -= q; } };
beforeEach(() => {
  w = new World(7, 'normal'); w.nextEvent = 1e9; p = w.join('a', '하나'); p.bag.fill(null); flat = [...Array(4000)].map((_, i) => ({ x: p.x + Math.cos(i) * (5 + i / 12), z: p.z + Math.sin(i) * (5 + i / 12) })).find((q) => w.canBuild('hut', q.x, q.z))!; p.x = flat.x; p.z = flat.z + 0.3;
  Object.defineProperty(w, 'sky', { configurable: true, get: () => ({ rain: 0, wind: 0, cloud: 0, fog: 0, chill: -40, kind: 'clear' }), set: () => {} });
});
const house = (of: string[]): [Obj, Obj | undefined] => { const o = w.put({ k: 'hut', ...flat, ry: 0, by: p.id, of }); return [o, of[4] === '0' ? undefined : w.put({ k: 'stove', ...outOf(o, HEARTH.x, HEARTH.z), ry: o.ry + HEARTH.ry, fuel: 0, lit: false, home: o.id })]; };
const fit = (o: Obj, seat: number, to: string) => { w.act(p.id, { c: 'obj', id: o.id, how: 'fit', seat, to }); run(25); };

describe('a heated floor', () => {
  it('fills_while_the_fire_burns_and_cools_when_it_is_out', () => {
    const [o, h] = house(WARM); h!.fuel = 14; h!.lit = true; hours(2); expect(o.heat).toBeCloseTo(2 / ONDOL.fills, 1); hours(3); expect(o.heat).toBe(1); h!.lit = false; hours(5); expect(o.heat).toBeCloseTo(0.5, 1); hours(6); expect(o.heat).toBe(0);
  });
  it('lasts_longer_between_thicker_walls', () => { const of = (wall: string) => worth('hut', ['fibre', wall, 'slab', '0', 'clay']).stays; expect([of('plank'), of('log'), of('clay'), of('stone')]).toEqual([8, 10, 12, 13]); expect(worth('hut', ['fibre', 'stone', 'plank', '0', 'clay']).stays).toBe(0); });
  it('is_warmest_by_the_hearth', () => { expect(under(1, 1)).toBe(15); expect(under(1, 5)).toBe(9); expect(under(0.5, 1)).toBe(7.5); expect(warmed(0, 6, 4, 10)).toBeCloseTo(0.8); });
  it('is_felt_without_a_fire_and_gives_better_sleep', () => {
    const [o] = house(WARM), rest = () => { p.body.rest = 20; p.asleep = true; p.till = w.hour + 9; const a = p.body.rest; run(1); p.asleep = false; return p.body.rest - a; }; run(1); const cold = p.feels, poor = rest(); o.heat = 1; run(1); expect(p.feels - cold).toBeGreaterThan(8); expect(rest() / poor).toBeGreaterThan(1.2);
  });
  it('dries_wet_clothes_without_a_fire', () => { const [o] = house(WARM), dries = () => { p.wet = 0.9; run(5); return 0.9 - p.wet; }, bare = dries(); o.heat = 1; expect(dries()).toBeGreaterThan(bare * 2); });
  it('needs_a_hearth_and_keeps_it', () => { const [bare] = house(['fibre', 'log', 'plank', '0', '0']); give('slab', 8); fit(bare, 2, 'slab'); expect(partsOf(bare)[2]).toBe('plank'); expect(count(p.bag, 'slab')).toBe(8); bare.of = [...WARM]; fit(bare, 4, '0'); expect(partsOf(bare)[4]).toBe('clay'); });
  it('goes_in_while_the_fire_is_out_and_there_is_room_for_the_chimney', () => {
    const [o, h] = house(PLAIN); give('slab', 8); h!.lit = true; h!.fuel = 5; fit(o, 2, 'slab'); expect(partsOf(o)[2]).toBe('plank'); h!.lit = false; const box = w.put({ k: 'box', ...outOf(o, FLUE.x, FLUE.z), ry: 0, bag: [] }); fit(o, 2, 'slab'); expect(partsOf(o)[2]).toBe('plank'); w.remove(box.id);
    for (const q of w.land.propsNear(flat.x, flat.z, 6)) w.gone.set(q.id, w.hour); fit(o, 2, 'slab'); expect(partsOf(o)[2]).toBe('slab'); expect(count(p.bag, 'plank')).toBe(10);
  });
  it('has_a_chimney_nobody_walks_through', () => { const [o] = house(WARM), at = outOf(o, FLUE.x, FLUE.z); expect(touches(solids(w.land, w.objs.values(), w.gone, at.x, at.z, 1), at, 0.1)).toBe(true); o.of = PLAIN; expect(touches(solids(w.land, [o], w.gone, at.x, at.z, 1), at, 0.1)).toBe(false); });
  it('keeps_its_heat_in_a_save_and_loses_it_with_the_floor', () => { const [o] = house(WARM); o.heat = 0.6; expect(World.load(w.save()).objs.get(o.id)!.heat).toBe(0.6); o.of = [...PLAIN]; run(1); expect(o.heat).toBeUndefined(); });
});
