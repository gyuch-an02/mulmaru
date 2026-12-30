// The shelter dug out of snow: where it stands, who fits in, and how it melts.
import { beforeEach, describe, expect, it } from 'vitest';
import { SNOW } from '../../src/sim/data.ts';
import { make } from '../../src/sim/bag.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';
import { BURROW, dug, into, outOf, walk } from '../../src/sim/walk.ts';

let w: World, p: Player, at: { x: number; z: number }, heard: string[]; const none = new Set<string>();
/** Holds the weather and the hour, so that the air is as cold or warm as the test needs. */
const air = (chill: number) => { Object.defineProperty(w, 'sky', { configurable: true, get: () => ({ rain: 0, wind: 0, cloud: 0, fog: 0, chill, kind: 'clear' }), set: () => {} }); };
const stand = (ry = 0): Obj => w.put({ k: 'burrow', ...at, ry, by: p.id }), melt = (o: Obj, h: number) => { for (let i = 0; i < h * 4 && w.objs.has(o.id); i++) (w as unknown as { thaw(o: Obj, h: number): void }).thaw(o, 0.25); };
beforeEach(() => {
  w = new World(7, 'normal'); p = w.join('a', '하나'); p.bag.fill(null); at = [...Array(6000)].map((_, i) => ({ x: -612 + Math.cos(i) * i / 60, z: -500 + Math.sin(i) * i / 60 })).find((q) => !w.barred('burrow', q.x, q.z))!; p.x = at.x; p.z = at.z + 4;
  heard = []; const emit = w.emit.bind(w); w.emit = (to, e) => { if (e.e === 'melt') heard.push(String(e.k)); emit(to, e); }; air(0);
});

it('warm clothes beside a fire never feel like an oven', () => { air(30); for (const [k, s] of [['fur_coat', 'body'], ['fur_hat', 'head'], ['hide_trousers', 'legs'], ['fur_boots', 'feet'], ['mitts', 'hands']] as const) p.wear[s] = make(k, 1, 0); p.wet = 0; w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, lit: true, fuel: 9 }); w.tick(0.05); expect(p.feels).toBeGreaterThan(24); expect(p.feels).toBeLessThan(36); });
describe('a shelter dug out of snow', () => {
  it('stands only where snow lies deep, and takes nothing but sticks', () => {
    const s = w.land.start, far = [...Array(4000)].map((_, i) => ({ x: s.x + Math.cos(i) * (5 + i / 12), z: s.z + Math.sin(i) * (5 + i / 12) })).find((q) => w.canBuild('leanto', q.x, q.z))!; expect(w.barred('burrow', far.x, far.z)).toBe('snow');
    p.bag[0] = make('stick', 8, 0); w.act(p.id, { c: 'build', k: 'burrow', ...at, ry: 0, of: ['0'] }); for (let i = 0; i < 120; i++) w.tick(0.1); expect([...w.objs.values()].some((o) => o.k === 'burrow')).toBe(true); expect(p.bag.some((q) => q?.k === 'stick')).toBe(false);
  });
  it.each([0, 0.7, 2.4])('is entered by its mouth and not through its side, turned by %s', (ry) => {
    const o = stand(ry), go = (x: number, z: number) => { let q = outOf(o, x, z); for (let i = 0; i < 90; i++) { const d = Math.hypot(o.x - q.x, o.z - q.z); if (d < 0.05) break; q = walk(w.land, [o], none, q, (o.x - q.x) / d * 0.07, (o.z - q.z) / d * 0.07, true); } return into(o, q); };
    const front = go(0, 3), side = go(3, 0), back = go(0, -3); expect(Math.hypot(front.x, front.z)).toBeLessThan(0.1); expect(side.x).toBeGreaterThan(BURROW.w + 0.3); expect(back.z).toBeLessThan(-BURROW.d - 0.2);
  });
  it('one sleeps in it, head to the back, and is sheltered; beside it nobody is', () => {
    const o = stand(1.1), q = w.join('b', '둘'), m = outOf(o, 0, 0.6); for (const f of [p, q]) { f.x = m.x; f.z = m.z; f.body.rest = 30; } w.act(p.id, { c: 'obj', id: o.id, how: 'sleep', h: 3 }); expect(p.asleep).toBe(true); expect(p.ry).toBeCloseTo(o.ry); expect(w.roofAt(p.x, p.z)?.warm).toBe(6);
    w.act(q.id, { c: 'obj', id: o.id, how: 'sleep', h: 3 }); expect(q.asleep).toBe(false); const by = outOf(o, 1.4, 0); expect(dug(o, by)).toBe(false); expect(w.roofAt(by.x, by.z)).toBeNull();
  });
  it('keeps the frost out, however hard, and tells beforehand how cold a night will be', () => {
    const o = stand(), m = outOf(o, 0, 0), lows = () => { let low: number[] = []; const was = w.emit; w.emit = (to, e) => { if (e.e === 'chill') low = e.low as number[]; was(to, e); }; w.act(p.id, { c: 'obj', id: o.id, how: 'chill' }); w.emit = was; return low; };
    const feels = (chill: number) => { air(chill); Object.assign(p, { x: m.x, z: m.z, wet: 0 }); w.tick(0.05); return p.feels; }; const mild = feels(-20), hard = feels(-45); expect(hard).toBeGreaterThan(mild - 1); expect(hard).toBeGreaterThan(-2);
    const dry = lows(); expect(dry).toHaveLength(13); expect(Math.abs(dry[0]! - p.feels)).toBeLessThan(1); expect(dry[12]!).toBeLessThanOrEqual(dry[0]!); p.wet = 1; expect(lows()[0]!).toBeLessThan(dry[0]! - 5);
  });
  it('lasts in the frost', () => { const o = stand(); air(-20); melt(o, 200); expect(w.objs.has(o.id)).toBe(true); expect(o.hp ?? 1).toBe(1); });
  it('melts in the warmth, tells so, wakes who sleeps in it and leaves its sticks', () => {
    const o = stand(), m = outOf(o, 0, 0.6); p.x = m.x; p.z = m.z; p.body.rest = 30; w.act(p.id, { c: 'obj', id: o.id, how: 'sleep', h: 9 }); air(30); melt(o, 40); expect(w.objs.has(o.id)).toBe(false); expect(p.asleep).toBe(false); expect(heard).toEqual([...SNOW.warn.map(() => 'warm'), 'gone']); expect([...w.objs.values()].some((q) => q.k === 'pack' && q.bag!.some((s) => s?.k === 'stick' && s.n === 8))).toBe(true);
  });
  it('a fire close by melts it and one farther off does not', () => { const o = stand(); air(-8); const f = w.put({ k: 'fire', x: at.x, z: at.z + SNOW.near + 0.5, ry: 0, fuel: 9, lit: true }); melt(o, 4); expect(o.hp ?? 1).toBe(1); f.z = at.z + 2.1; melt(o, 4); expect(o.hp).toBeLessThan(1); });
});
