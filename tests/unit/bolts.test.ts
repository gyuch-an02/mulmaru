import { beforeEach, describe, expect, it } from 'vitest';
import { fall, jolt, peril, thunder } from '../../src/sim/bolts.ts';
import { BOLTS, PROPS } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';
import { weatherAt } from '../../src/sim/weather.ts';
import { armsOf, BOLT, flare } from '../../src/client/gfx/bolt.ts';

let w: World, p: Player;
const put = (q: { x: number; z: number }) => { p.x = q.x; p.z = q.z; };
/** The first dry place where somebody stands in this danger. */
const spot = (why: string | null) => { for (let x = -400; x < 400; x += 7) for (let z = -400; z < 400; z += 7) if (w.land.at(x, z) > 3 && peril(w, { x, z }) === why) return { x, z }; throw new Error(`no ${why}`); };
const storm = () => { let h = 60; while (!(weatherAt(w.seed, h).kind === 'storm' && weatherAt(w.seed, h).rain > 0.9)) h += 0.25; w.hour = h; };
/** Lets the storm brood for so many seconds, the hour standing still. */
const brood = (secs: number) => { for (let i = 0; i < secs * 10; i++) { w.clock += 0.1; p.body.hp = 100; p.down = null as never; thunder(w); } return w.drain().map((e) => e.ev); };
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); w.nextEvent = 1e9; w.mobs.clear(); w.drain(); });

describe('where lightning looks for somebody', () => {
  it('the open field, a height, a tree and the sea are dangerous', () => { for (const q of ['open', 'ridge', 'tree'] as const) expect(peril(w, spot(q))).toBe(q); const s = w.land.shore[0]!, out = Math.hypot(s.x, s.z), k = (out + 60) / out; expect(peril(w, { x: s.x * k, z: s.z * k })).toBe('sea'); });
  it('a roof makes any place safe', () => { const q = spot('open'); w.put({ k: 'leanto', ...q, ry: 0 }); expect(w.roofAt(q.x, q.z)).not.toBeNull(); expect(peril(w, q)).toBeNull(); });
});
describe('what it does', () => {
  it('hurts less further off and who crouches, and ends at its reach', () => { expect(jolt(0, false)).toBe(BOLTS.hurt[0]); expect(jolt(3, false)).toBeLessThan(jolt(1, false)); expect(jolt(1, true)).toBe(jolt(1, false) * BOLTS.low); expect(jolt(BOLTS.reach + 0.1, false)).toBe(0); });
  it('never kills the healthy, but may fell the weak', () => { for (const diff of ['easy', 'normal', 'hard']) { w = new World(7, diff, rng(3)); p = w.join('a', '하나'); put(spot('open')); p.body.hp = 51; fall(w, { x: p.x, z: p.z }); expect(p.body.hp).toBeGreaterThan(0); expect(p.down).toBeFalsy(); } p.body.hp = 5; fall(w, { x: p.x, z: p.z }); expect(p.body.hp).toBe(0); expect(p.cause).toBe('bolt'); });
  it('leaves the dog alone, even in its middle', () => { put(spot('open')); w.dog.x = p.x; w.dog.z = p.z; const before = JSON.stringify(w.dog); fall(w, { x: p.x, z: p.z }); expect(JSON.stringify(w.dog)).toBe(before); });
  it('turns the tree it runs down into lightning wood', () => { const q = spot('tree'), t = w.land.propsNear(q.x, q.z, BOLTS.under).find((o) => PROPS[o.kind]!.tool?.kind === 'axe' && PROPS[o.kind]!.r >= BOLTS.trunk)!; fall(w, { x: t.x, z: t.z, tree: t }); expect(w.gone.has(t.id)).toBe(true); expect([...w.objs.values()].find((o) => o.k === 'struck')).toMatchObject({ x: t.x, z: t.z }); });
});
describe('a storm', () => {
  it('falls without a word, mostly far off, and seldom finds somebody in the open', () => { storm(); put(spot('open')); const many = 60, seen = []; for (let i = 0; i < many; i++) { w.storm.last = {}; seen.push(...brood(360)); } const fell = seen.filter((e) => e.e === 'bolt'), hits = fell.filter((e) => (e.hit as string[]).length); expect(new Set(seen.map((e) => e.e)).has('bristle')).toBe(false); expect(fell.length / many).toBeGreaterThan(8); expect(fell.length / many).toBeLessThan(16); expect(hits.length / many).toBeGreaterThan(0.02); expect(hits.length / many).toBeLessThan(0.3); });
  it('never finds anybody who is safe, and there is none without a storm', () => { storm(); const q = spot('open'); put(q); w.put({ k: 'leanto', ...q, ry: 0 }); for (let i = 0; i < 20; i++) expect(brood(360).some((e) => e.e === 'bolt' && (e.hit as string[]).length)).toBe(false); while (weatherAt(w.seed, w.hour).kind === 'storm') w.hour += 1; expect(brood(300).some((e) => e.e === 'bolt')).toBe(false); });
});
describe('how a bolt looks', () => {
  it('the stem goes from the cloud to the ground, and every branch leaves a line that is there', () => { for (let s = 0; s < 20; s++) { const l = armsOf(s), stem = l[0]!.at; expect(stem[0]![1]).toBe(BOLT.high); expect(stem.at(-1)).toEqual([0, 0, 0]); expect(l.reduce((n, a) => n + a.at.length * 2, 0)).toBeLessThan(4200); for (const a of l.slice(1)) expect(l.some((b) => b !== a && b.at.some((q) => q.every((v, i) => v === a.at[0]![i])))).toBe(true); } });
  it('grows down, flashes once it lands and goes out', () => { expect(flare(BOLT.lands / 2).head).toBeCloseTo(0.5); expect(flare(BOLT.lands).light).toBe(1); expect(flare(BOLT.ends + 0.01).light).toBe(0); });
});
