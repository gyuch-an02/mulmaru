import { beforeEach, describe, expect, it } from 'vitest';
import { floats, helmOf, paddle, seatAt, stride, under, type Hull } from '../../src/sim/canoe.ts';
import { CANOE, DEEP, MOVE } from '../../src/sim/data.ts';
import { count, make } from '../../src/sim/bag.ts';
import { deepAt, DEEPS } from '../../src/sim/deep.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player, q: Player, o: Obj, out: number;
/** A canoe off the first beach, its bow to the open sea. */
beforeEach(() => {
  w = new World(7, 'normal', () => 0.5); p = w.join('a', '가람'); q = w.join('b', '노을'); w.mobs.clear(); const s = w.land.shore[0]!; out = Math.atan2(s.x, s.z); let d = 4; while (w.land.depth(s.x + Math.sin(out) * d, s.z + Math.cos(out) * d, w.sea) < 0.7) d += 0.5;
  const x = s.x + Math.sin(out) * d, z = s.z + Math.cos(out) * d; o = w.put({ k: 'canoe', x, z, ry: out, by: p.id, bag: Array(8).fill(null) }); for (const r of [p, q]) { r.x = x + 1; r.z = z; }
});
const ride = (r: Player) => w.act(r.id, { c: 'obj', id: o.id, how: 'ride' });
/** Seconds at the paddles towards a way, as the page does it. */
const go = (h: Hull, to: { x: number; z: number } | null, secs: number, top = CANOE.solo) => { for (let i = 0; i < secs * 30; i++) paddle(w.land, [], w.gone, h, to, top, w.sea, 1 / 30); return h; };
const sea = () => ({ x: Math.sin(out), z: Math.cos(out) });

describe('gliding', () => {
  it('is_much_faster_than_swimming_and_two_are_faster_than_a_runner', () => { expect(stride(o, false, 0, 80)).toBeGreaterThan(MOVE.swim * 3); expect(stride(o, true, 0, 80)).toBeGreaterThan(MOVE.run); expect(stride(o, false, 1, 80)).toBeLessThan(stride(o, false, 0, 80)); });
  it('gathers_way_and_runs_out', () => { const h = go({ ...o, v: 0 }, sea(), 4); expect(h.v).toBeGreaterThan(CANOE.solo * 0.9); const at = { ...h }; go(h, null, 1); expect(h.v).toBeGreaterThan(1); expect(Math.hypot(h.x - at.x, h.z - at.z)).toBeGreaterThan(2); go(h, null, 20); expect(h.v).toBe(0); });
  it('never_runs_up_the_beach_and_comes_off_again', () => { const h = go({ ...o, v: 0 }, { x: -Math.sin(out), z: -Math.cos(out) }, 25); expect(under(w.land, h, w.sea)).toBeGreaterThan(CANOE.draft - 0.02); const at = { ...h }; go(h, sea(), 8); expect(Math.hypot(h.x - at.x, h.z - at.z)).toBeGreaterThan(8); });
});
it('never_sails_into_a_cave_hidden_off_the_corners', () => { for (const d of DEEPS) { const sx = Math.sign(d.x), h = go({ x: d.x - sx * (DEEP.half + 25), z: d.z, ry: sx * Math.PI / 2, v: 0 }, { x: sx, z: 0 }, 15); expect(deepAt(h.x, h.z), d.id).toBeNull(); } });
describe('getting in and out', () => {
  it('the_first_steers_and_the_second_sits_before', () => { ride(p); ride(q); expect(p.ride).toEqual({ id: o.id, seat: 0 }); expect(q.ride).toEqual({ id: o.id, seat: 1 }); expect(helmOf(w.here(), o.id)).toBe(p); });
  it('whoever_steers_brings_the_other_along_and_the_other_cannot', () => { ride(p); ride(q); const x = o.x + Math.sin(out), z = o.z + Math.cos(out); w.act(q.id, { c: 'move', x: 0, z: 0, ry: 0, pose: 'row', way: 0 }); expect(o.x).not.toBe(0); w.act(p.id, { c: 'move', x, z, ry: out, pose: 'row', way: out }); expect([o.x, o.z]).toEqual([x, z]); const s = seatAt(o, 1); expect([q.x, q.z]).toEqual([s.x, s.z]); });
  it('refuses_a_leap', () => { ride(p); const x = o.x; w.act(p.id, { c: 'move', x: x + 50, z: o.z, ry: 0, pose: 'row', way: 0 }); expect(o.x).toBe(x); });
  it('keeps_those_aboard_dry', () => { ride(p); p.wet = 0; const s = { ...sea() }; for (let i = 0; i < 20; i++) w.act(p.id, { c: 'move', x: o.x + s.x, z: o.z + s.z, ry: out, pose: 'row', way: out }); expect(w.land.depth(p.x, p.z, w.sea)).toBeGreaterThan(1); w.tick(0.1); expect(p.wet).toBeLessThan(0.01); });
  it('steps_out_onto_ground_to_stand_on_near_the_beach', () => { ride(p); w.act(p.id, { c: 'alight' }); expect(p.ride).toBeNull(); expect(w.land.depth(p.x, p.z, w.sea)).toBeLessThanOrEqual(CANOE.wades); });
  it('the_other_steers_when_the_first_falls', () => { ride(p); ride(q); p.down = 50; expect(helmOf(w.here(), o.id)).toBe(q); });
  it('takes_no_third', () => { const r = w.join('c', '다솜'); r.x = o.x + 1; r.z = o.z; ride(p); ride(q); ride(r); expect(r.ride ?? null).toBeNull(); w.leave(q.id); ride(r); expect(r.ride).toEqual({ id: o.id, seat: 1 }); expect(q.ride).toBeNull(); expect(w.land.depth(q.x, q.z, w.sea)).toBeLessThan(0.5); });
  it('nobody_builds_or_rolls_aboard', () => { ride(p); w.act(p.id, { c: 'obj', id: o.id, how: 'break' }); w.act(p.id, { c: 'grab', id: `o${o.id}` }); expect(p.busy).toBeNull(); expect(p.holds).toBe(''); });
});
describe('as a thing', () => {
  it('carries_goods_that_come_along', () => { p.bag.fill(null); p.bag[0] = make('log', 2, w.hour); w.act(p.id, { c: 'obj', id: o.id, how: 'open' }); w.act(p.id, { c: 'box', from: 'bag', i: 0 }); expect(count(o.bag!, 'log')).toBe(2); ride(p); expect(count(o.bag!, 'log')).toBe(2); });
  it('is_dragged_over_land_and_not_with_people_in_it', () => { ride(q); w.act(p.id, { c: 'grab', id: `o${o.id}` }); expect(p.holds).toBe(''); w.act(q.id, { c: 'alight' }); p.x = o.x + 1; p.z = o.z; w.act(p.id, { c: 'grab', id: `o${o.id}` }); expect(p.holds).toBe(`o${o.id}`); const was = { x: o.x, z: o.z }; for (let i = 0; i < 12; i++) w.act(p.id, { c: 'move', x: p.x - Math.sin(out), z: p.z - Math.cos(out), ry: 0, pose: 'walk' }); expect(Math.hypot(o.x - was.x, o.z - was.z)).toBeGreaterThan(4); });
  it('cannot_be_got_into_on_dry_ground', () => { const s = w.land.start; o.x = s.x; o.z = s.z; p.x = s.x + 1; p.z = s.z; expect(floats(w.land, o, w.sea)).toBe(false); ride(p); expect(p.ride ?? null).toBeNull(); });
  it('is_there_with_its_rower_when_a_saved_camp_is_opened', () => { ride(p); const v = World.load(w.save(), () => 0.5), r = v.join('a', '가람'); expect(r.ride).toEqual({ id: o.id, seat: 0 }); });
});
it('the_dog_comes_along_and_gets_out_too', () => { w.dog.friend = p.id; w.dog.full = 10; w.dog.x = o.x + 2; w.dog.z = o.z; ride(p); w.tick(0.1); expect(w.dog.ride).toBe(o.id); expect(w.dog.x).toBe(o.x); w.act(p.id, { c: 'alight' }); w.tick(0.1); expect(w.dog.ride).toBeUndefined(); expect(Math.hypot(w.dog.x - p.x, w.dog.z - p.z)).toBeLessThan(2); });
