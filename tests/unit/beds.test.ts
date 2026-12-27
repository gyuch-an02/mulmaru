import { beforeEach, describe, expect, it } from 'vitest';
import { BEDS } from '../../src/sim/data.ts';
import { World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player, q: Player;
const bed = (k: string, ry = 0) => w.put({ k, x: p.x + 1.4, z: p.z, ry }), lie = (r: Player, id: number) => w.act(r.id, { c: 'obj', id, how: 'sleep' });
beforeEach(() => { w = new World(4, 'story'); w.nextEvent = 1e9; p = w.join('a', '하나'); q = w.join('b', '둘'); w.mobs.clear(); q.x = p.x; q.z = p.z; p.body.rest = q.body.rest = 30; });

describe('beds', () => {
  it('a sleeper lies on the bed, head on the pillow, however it is turned', () => {
    for (const ry of [0, 0.9, -2.2]) { const o = bed('bedroll', ry), was = { x: p.x, z: p.z }; lie(p, o.id);
      expect(p.asleep).toBe(true); expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeLessThan(0.15); const pillow = [-Math.cos(ry), Math.sin(ry)], head = [-Math.sin(p.ry), -Math.cos(p.ry)]; expect(pillow[0]! * head[0]! + pillow[1]! * head[1]!).toBeCloseTo(1, 3);
      w.act(p.id, { c: 'wake' }); expect([p.x, p.z]).toEqual([was.x, was.z]); w.remove(o.id); } });
  it('two share a lean-to side by side', () => { const o = bed('leanto'); lie(p, o.id); lie(q, o.id); expect(p.asleep && q.asleep).toBe(true); expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.6); });
  it('a bedroll holds one and says so to the second', () => { const o = bed('bedroll'); const said: string[] = []; w.emit = ((_: unknown, e: { why?: string }) => { if (e.why) said.push(e.why); }) as never; lie(p, o.id); lie(q, o.id); expect(p.asleep).toBe(true); expect(q.asleep).toBe(false); expect(said).toEqual(['bunk']); });
  it('one who lies down while a friend sleeps wakes when the friend does, tired or not', () => { const o = bed('leanto'); w.act(p.id, { c: 'obj', id: o.id, how: 'sleep', h: 5 }); w.hour += 2; q.body.rest = 99; w.act(q.id, { c: 'obj', id: o.id, how: 'sleep', h: 12 }); expect(q.asleep).toBe(true); expect(q.till).toBe(p.till);
    for (let i = 0; i < 4000 && (p.asleep || q.asleep); i++) { p.body.warm = q.body.warm = p.body.water = q.body.water = p.body.food = q.body.food = 80; w.tick(0.05); if (!p.asleep) break; expect(q.asleep).toBe(true); } expect(p.asleep || q.asleep).toBe(false); });
  it('leaving while asleep does not leave one standing in the bed', () => { const o = bed('cot'), x = p.x; lie(p, o.id); w.leave(p.id); expect(p.x).toBe(x); });
  it('every bed has a place to lie', () => { for (const k of ['leanto', 'bedroll', 'hut', 'cot']) expect(BEDS[k]!.length).toBeGreaterThan(0); });
});
describe('cabins', () => { const apart = (v: World) => { let n = 0; for (const c of v.objs.values()) if (c.k === 'cot') for (const o of v.objs.values()) if (o !== c && (o.k === 'cache' || o.k === 'stove')) { n++; const dx = o.x - c.x, dz = o.z - c.z, x = dx * Math.cos(c.ry) - dz * Math.sin(c.ry), z = dx * Math.sin(c.ry) + dz * Math.cos(c.ry); if (Math.abs(x) < 1 && Math.abs(z) < 0.6) return `${o.v ?? o.k} on the bed`; } return n ? '' : 'nothing checked'; };
  it('nothing stands on the bed, in old camps either', () => { expect(apart(w)).toBe(''); const cot = [...w.objs.values()].find((o) => o.k === 'cot')!, cup = [...w.objs.values()].filter((o) => o.v === 'cupboard').sort((a, b) => Math.hypot(a.x - cot.x, a.z - cot.z) - Math.hypot(b.x - cot.x, b.z - cot.z))[0]!; cup.x = cot.x - 0.75 * Math.cos(cot.ry) - 0.4 * Math.sin(cot.ry); cup.z = cot.z + 0.75 * Math.sin(cot.ry) - 0.4 * Math.cos(cot.ry); expect(apart(w)).not.toBe(''); expect(apart(World.load(w.save()))).toBe(''); }); });
describe('eating', () => { it('the hand shows what is eaten', () => { p.bag[3] = { k: 'jerky', n: 2 }; w.act(p.id, { c: 'use', i: 3 }); expect((w.view(q.id).pl[0] as { held: string }).held).toBe('jerky'); });   it('the map is told only the bed last slept in', () => { const a = bed('hut'), b = bed('bedroll'), sleep = (id: number) => { p.body.rest = 10; lie(p, id); expect(p.asleep).toBe(true); w.wake(p); }; expect(w.view(p.id).me.bed).toBeUndefined(); sleep(a.id); expect(w.view(p.id).me.bed).toBe(a.id); sleep(b.id); expect(w.view(p.id).me.bed).toBe(b.id); expect(w.view(q.id).me.bed).toBeUndefined(); expect(World.load(w.save()).view(p.id).me.bed).toBe(b.id); });
});

it('sleep_dries_the_mouth_as_fast_as_waking_but_hunger_waits', () => {
  const night = (asleep: boolean) => { const v = new World(4, 'normal', () => 0.5), r = v.join('a', 'a'); v.nextEvent = 1e9; Object.assign(r.body, { food: 90, water: 90 }); const from = v.hour; for (let i = 0; i < 200; i++) { v.mobs.clear(); r.asleep = asleep; r.body.warm = 90; r.body.rest = 20; v.tick(0.05); } const h = v.hour - from; return [(90 - r.body.water) / h, (90 - r.body.food) / h] as const; };
  const [water, food] = night(true), [dry, hungry] = night(false); expect(dry).toBeGreaterThan(3); expect(water).toBeCloseTo(dry, 1); expect(food).toBeLessThan(hungry * 0.7);
});
