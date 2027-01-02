// What was set up is moved and turned where it stands: what lies in it, how far it goes, and what keeps it there.
import { beforeEach, expect, it } from 'vitest';
import { count, make } from '../../src/sim/bag.ts';
import { BUILDS, SHIFT } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';
import { whyNot } from '../../src/client/ui.ts';

let w: World, p: Player, q: Player;
const run = (secs: number) => { for (let t = 0; t < secs; t += 0.1) w.tick(0.1); };
const put = (k: string, more: Partial<Obj> = {}) => w.put({ k, x: p.x, z: p.z + 1.5, ry: 0, by: p.id, ...(BUILDS[k]!.box ? { bag: Array(BUILDS[k]!.box!).fill(null) } : {}), ...more });
const move = (o: Obj, dx: number, dz = 0, ry = 1, who = p) => { w.drain(); w.act(who.id, { c: 'shift', id: o.id, x: o.x + dx, z: o.z + dz, ry }); run(SHIFT.secs.laden + 0.3); return w.drain().map((e) => e.ev).find((e) => e.e === 'no')?.why; };
/** Flat, bare ground, so that nothing but the rule under test is in the way. */
const bare = (land: World['land']) => Object.create(land, { propsNear: { value: () => [] }, ruins: { value: [] }, at: { value: () => 5 }, depth: { value: () => 0 } }) as World['land'];
beforeEach(() => { w = new World(7, 'easy', rng(3)); w.nextEvent = 1e9; p = w.join('a', '하나'); q = w.join('b', '둘'); w.mobs.clear(); w.objs.clear(); (w as { land: World['land'] }).land = bare(w.land); Object.assign(p, { x: 200, z: 200 }); Object.assign(q, { x: 201, z: 200 }); p.bag.fill(null); });

it('test_every_kind_moves_and_turns_without_any_material', () => {
  for (const k of SHIFT.kinds.filter((k) => !BUILDS[k]!.wet)) { const o = put(k), x = o.x; expect(move(o, 2), k).toBeUndefined(); expect([o.x, o.ry], k).toEqual([x + 2, 1]); expect(p.bag.every((s) => !s), k).toBe(true); w.remove(o.id); }
});
it('test_it_turns_on_its_own_spot', () => { const o = put('bench'); expect(move(o, 0, 0, 2)).toBeUndefined(); expect(o.ry).toBe(2); });
it('test_a_laden_box_keeps_everything_but_goes_no_further_than_its_limit', () => {
  const o = put('box', { name: '약' }); o.bag![3] = make('plank', 4, 0); expect(move(o, SHIFT.laden + 0.5)).toBe('tether'); expect(move(o, SHIFT.laden - 0.5)).toBeUndefined(); expect(o.bag![3]).toMatchObject({ k: 'plank', n: 4 }); expect(o.name).toBe('약');
  Object.assign(p, { x: o.x }); o.bag!.fill(null); expect(move(o, SHIFT.laden + 1)).toBeUndefined(); expect(move(o, SHIFT.reach + 5)).toBe('yonder');
});
it('test_a_burning_fire_is_neither_moved_nor_taken_down_and_a_cold_one_gives_its_charcoal', () => {
  const o = put('fire', { lit: true, fuel: 9, n: 3 }), x = o.x; expect(move(o, 2)).toBe('burning'); w.act(p.id, { c: 'obj', id: o.id, how: 'break' }); run(4); expect(w.objs.has(o.id)).toBe(true); expect(o.x).toBe(x);
  o.lit = false; expect(move(o, 2)).toBeUndefined(); expect(o.fuel).toBeCloseTo(9, 0); w.act(p.id, { c: 'obj', id: o.id, how: 'break' }); run(4); expect(w.objs.has(o.id)).toBe(false); expect(count(p.bag, 'charcoal')).toBe(3);
});
it('test_a_friends_box_an_open_box_and_a_bed_in_use_stay_and_say_why', () => {
  const o = put('box', { by: q.id }); expect(move(o, 2)).toBe('theirs'); w.drain(); w.act(p.id, { c: 'obj', id: o.id, how: 'break' }); expect(w.drain().some((e) => e.ev.why === 'theirs')).toBe(true); expect(move(o, 1, 0, 1, q)).toBeUndefined(); q.on = false; expect(move(o, 1)).toBeUndefined(); q.on = true;
  const own = put('box', { z: p.z - 1.5 }); q.open = own.id; expect(move(own, 1)).toBe('opened'); q.open = null; const bed = put('bedroll', { x: p.x - 2, z: p.z }); q.asleep = true; q.bed = bed.id; q.till = w.hour + 9; expect(move(bed, 0, 2)).toBe('slept');
});
it('test_two_who_move_one_thing_at_once_move_it_once', () => { const o = put('bench'), { x } = o; for (const [r, d] of [[p, 1], [q, -2]] as const) w.act(r.id, { c: 'shift', id: o.id, x: x + d, z: o.z, ry: 0 }); run(2); expect(o.x).toBe(x + 1); });
it('test_it_does_not_go_where_something_stands_nor_do_houses_and_fields_move', () => {
  const o = put('bench'), b = put('kiln', { x: p.x + 4 }); expect(move(o, 4)).toBe('crowd'); const at = b.x; move(b, 2); expect(b.x).toBe(at); w.act(p.id, { c: 'shift', id: o.id, x: NaN, z: 0, ry: 0 }); run(2); expect(o.x).toBe(p.x);
});
it('test_the_bed_takes_the_place_of_waking_along', () => { const o = put('bedroll'); p.home = { x: o.x, z: o.z + 1.5 }; move(o, 3); expect(p.home).toEqual({ x: o.x, z: o.z + 1.5 }); });
it('test_ropes_come_back_when_it_moves_and_stay_when_it_only_turns', () => {
  const t = put('tilt'), s = put('scarecrow', { x: p.x + 3 }); t.tie = { when: 'dry', to: s.id, do: 'shake' }; move(t, 0, 0, 2); expect(t.tie).toBeDefined(); move(t, 0, 1); expect(t.tie).toBeUndefined(); expect(count(p.bag, 'rope')).toBeGreaterThan(0);
});
it('test_every_refusal_has_words', () => { for (const k of ['burning', 'theirs', 'opened', 'slept', 'tether', 'yonder', 'inside', 'buried']) expect(whyNot(k)).toMatch(/니다$|시오$/); });
