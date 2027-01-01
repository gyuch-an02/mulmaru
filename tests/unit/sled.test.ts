import { beforeEach, describe, expect, it } from 'vitest';
import { count, make, weight } from '../../src/sim/bag.ts';
import { BUILDS, PONY, SLED, TOGETHER } from '../../src/sim/data.ts';
import { pant, speedOf } from '../../src/sim/pony.ts';
import { fresh } from '../../src/sim/stock.ts';
import { shownOn } from '../../src/client/gfx/sledges.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';
import { ahead, logsNear, takeLogs } from '../../src/sim/together.ts';

let w: World, p: Player, q: Player;
const run = (secs: number, dt = 0.1) => { for (let t = 0; t < secs; t += dt) w.tick(dt); };
const sled = (logs = 0): Obj => { const o = w.put({ k: 'sled', x: p.x, z: p.z + 1.6, ry: 0, by: p.id, bag: Array(BUILDS.sled!.box!).fill(null) }); if (logs) o.bag![0] = make('log', logs, w.hour); return o; };
const grab = (r: Player, o: Obj) => w.act(r.id, { c: 'grab', id: `o${o.id}` });
const step = (r: Player, dx: number, dz: number) => w.act(r.id, { c: 'move', x: r.x + dx, z: r.z + dz, ry: Math.atan2(dx, dz), pose: 'walk' });
/** Flat, bare ground, so that nothing but the rule under test is in the way. */
const bare = (land: World['land']) => Object.create(land, { propsNear: { value: () => [] }, ruins: { value: [] }, at: { value: () => 5 }, depth: { value: () => 0, configurable: true, writable: true } }) as World['land'];
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); q = w.join('b', '둘'); w.mobs.clear(); w.objs.clear(); (w as { land: World['land'] }).land = bare(w.land); const far = { x: 200, z: 200 }; while (w.land.places.some((o) => Math.hypot(o.x - far.x, o.z - far.z) < 45)) far.x += 10; Object.assign(p, far); Object.assign(q, { x: far.x + 1, z: far.z }); p.bag.fill(null); w.drain(); });

describe('the sled', () => {
  it('bears_the_logs_of_a_whole_house_and_no_more_than_its_load', () => {
    const o = sled(); p.bag[0] = make('log', 20, w.hour); p.bag[1] = make('log', 5, w.hour); w.act(p.id, { c: 'obj', id: o.id, how: 'open' }); expect(p.open).toBe(o.id);
    for (const i of [0, 1]) w.act(p.id, { c: 'move_item', i }); for (const i of [0, 1]) w.act(p.id, { c: 'box', from: 'bag', i }); expect(count(o.bag!, 'log')).toBeGreaterThanOrEqual(BUILDS.hut!.in.log!); expect(weight(o.bag!)).toBeLessThanOrEqual(SLED.load); expect(count(p.bag, 'log') + count(o.bag!, 'log')).toBe(25);
  });
  it('follows_whoever_draws_it_and_stays_where_it_is_left', () => { const o = sled(10), z = o.z; grab(p, o); expect(p.holds).toBe(`o${o.id}`); for (let i = 0; i < 20; i++) step(p, 0, -0.25); expect(o.z).toBeLessThan(z - 3); w.act(p.id, { c: 'loose' }); const at = o.z; for (let i = 0; i < 8; i++) step(p, 0, -0.25); expect(o.z).toBe(at); });
  it('is_far_quicker_than_dragging_a_trunk_and_quicker_still_for_two', () => { const o = sled(20), load = () => w.view(p.id).me.load; grab(p, o); const one = load(); grab(q, o); const two = load(); expect(one).toBeCloseTo(SLED.one[1], 5); expect(one).toBeGreaterThan(TOGETHER.load.one); expect(two).toBeGreaterThan(one); });
  it('an_empty_one_hardly_holds_anybody_back', () => { const o = sled(); grab(p, o); expect(w.view(p.id).me.load).toBeCloseTo(SLED.one[0], 5); });
  it('glides_over_snow_whatever_it_bears', () => { const o = sled(20), was = w.land.climate.bind(w.land); grab(p, o); (w.land as any).climate = (x: number, z: number) => ({ ...was(x, z), temp: -12 }); try { expect(w.view(p.id).me.load).toBe(SLED.snow); } finally { delete (w.land as any).climate; } });
  it('is_not_drawn_into_deep_water', () => { const o = sled(4), was = w.land.depth.bind(w.land), at = { x: o.x, z: o.z }; grab(p, o); (w.land as any).depth = () => 2; try { for (let i = 0; i < 10; i++) step(p, 0, -0.25); expect({ x: o.x, z: o.z }).toEqual(at); } finally { (w.land as any).depth = was; } });
  it('its_logs_go_into_a_building_close_by', () => { const o = sled(14); expect(logsNear(w, p)).toBe(14); expect(takeLogs(w, p, 10)).toBe(0); expect(count(o.bag!, 'log')).toBe(4); o.x += TOGETHER.yard + 3; expect(logsNear(w, p)).toBe(0); });
  it('two_go_one_before_and_one_behind', () => { const o = sled(20); grab(p, o); for (let i = 0; i < 14; i++) step(p, 0, -0.25); Object.assign(q, { x: o.x, z: o.z + 1.8 }); grab(q, o); for (let i = 0; i < 20; i++) { step(p, 0, -0.2); if (Math.hypot(p.x - q.x, p.z - q.z) > TOGETHER.load.near + SLED.longer.two) step(q, 0, -0.2); } expect(ahead(o, p)).toBeGreaterThan(1); expect(ahead(o, q)).toBeCloseTo(-SLED.behind, 1); });
  const pony = (saddle = true) => { const m = w.addMob('pony', p.x + 1, p.z - 2); m.tame = { ...fresh(m), saddle }; return m; }, hitched = (o: Obj) => { w.act(p.id, { c: 'obj', id: o.id, how: 'hitch' }); run(SLED.pony.secs + 0.5); };
  it('a_saddled_pony_draws_it_until_it_is_let_out', () => { const o = sled(20), m = pony(); hitched(o); expect(m.tame!.sled).toBe(o.id); grab(q, o); expect(q.holds).toBe(''); const z = o.z; for (let i = 0; i < 36; i++) { m.z -= 0.3; m.tx = m.x; m.tz = m.z; m.tame!.z = m.z; pant(w, 0.1); } expect(o.z).toBeLessThan(z - 6); expect(Math.hypot(o.x - m.x, o.z - m.z)).toBeLessThan(SLED.pony.rope + 0.1); Object.assign(p, { x: o.x, z: o.z - 1 }); w.act(p.id, { c: 'obj', id: o.id, how: 'hitch' }); expect(m.tame!.sled).toBeUndefined(); });
  it('a_pony_without_a_saddle_cannot_be_hitched', () => { const o = sled(), m = pony(false); w.drain(); hitched(o); expect(m.tame!.sled).toBeUndefined(); });
  it('the_traces_slip_where_the_sled_cannot_follow', () => { const o = sled(4), m = pony(); hitched(o); pant(w, 0.1); m.z -= SLED.pony.slips + 3; const was = w.land.depth.bind(w.land); (w.land as any).depth = () => 2; try { pant(w, 0.1); } finally { (w.land as any).depth = was; } expect(m.tame!.sled).toBeUndefined(); });
  it('before_a_sled_a_pony_does_not_gallop', () => { expect(speedOf(true, 0, 0)).toBe(PONY.trot); expect(speedOf(true, 0, SLED.load)).toBeCloseTo(PONY.trot * (1 - SLED.pony.laden), 5); expect(speedOf(true, 0)).toBe(PONY.gallop); });
  it('shows_as_much_as_it_bears', () => { const o = sled(); expect(shownOn(o.bag!)).toEqual({ logs: 0, sacks: 0 }); o.bag![0] = make('log', 20, 0); expect(shownOn(o.bag!)).toEqual({ logs: 6, sacks: 0 }); o.bag![1] = make('stone', 1, 0); expect(shownOn(o.bag!).sacks).toBe(1); });
  it('cannot_be_taken_apart_while_it_bears_something', () => { const o = sled(1); w.act(p.id, { c: 'obj', id: o.id, how: 'break' }); run(4); expect(w.objs.has(o.id)).toBe(true); o.bag!.fill(null); w.act(p.id, { c: 'obj', id: o.id, how: 'break' }); run(4); expect(w.objs.has(o.id)).toBe(false); });
});
