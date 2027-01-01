// The willow marsh: only on islands started from its lay on, with everything a player needs to walk and hunt there.
import { expect, it } from 'vitest';
import { ITEMS, LAIRS, MARSH, MOBS, regionsOf } from '../../src/sim/data.ts';
import { Land } from '../../src/sim/land.ts';
import { seat } from '../../src/sim/spring.ts';
import { World } from '../../src/sim/sim.ts';
import { lily, sedge, willow } from '../../src/client/gfx/marsh.ts';

const SEED = 7, marsh = (lay?: number) => regionsOf(lay ?? MARSH.lay).find((g) => g.id === 'marsh')!, all = (l: Land) => MARSH.meres.flatMap(([x, z, r]) => l.propsNear(x, z, r * 1.2)), fresh = new Land(SEED);

it('islands made before keep their mangroves, crocodiles and name', () => {
  const g = marsh(MARSH.lay - 1), l = new Land(SEED, MARSH.lay - 1); expect(g.name).toBe('안개 습지'); expect(Object.keys(g.mobs)).toContain('croc'); expect(Object.keys(g.mobs)).not.toContain('snake');
  expect(all(l).some((p) => p.kind === 'willow')).toBe(false); expect(l.lakes.some((q) => q.y === MARSH.level && MARSH.meres.some(([x, z]) => q.x === x && q.z === z))).toBe(false);
});
it('new islands have willows standing in water shallow enough to wade', () => {
  expect(marsh().name).toBe('갈대늪'); const w = all(fresh).filter((p) => p.kind === 'willow'), wet = w.filter((p) => fresh.lakeAt(p.x, p.z)); expect(wet.length).toBeGreaterThan(20); expect(all(fresh).some((p) => p.kind === 'mangrove')).toBe(false);
  for (const p of wet) expect(fresh.depth(p.x, p.z, 0)).toBeLessThan(MARSH.wades + 0.01);
});
it.each(MARSH.meres)('the pool at %i, %i holds still water with islets, nowhere over the head', (x, z) => {
  const q = fresh.lakes.find((l) => l.x === x && l.z === z)!; expect(q.y).toBeGreaterThan(MARSH.level - 0.05); const wet = q.pool!.wet.reduce((a, b) => a + b, 0), n = q.pool!.n; expect(wet).toBeGreaterThan(300); expect(wet).toBeLessThan(n * n * 0.7);
  let deep = 0; q.pool!.wet.forEach((on, k) => { if (on) deep = Math.max(deep, q.y - fresh.at(q.pool!.x + (k % n) * 2, q.pool!.z + Math.floor(k / n) * 2)); }); expect(deep).toBeLessThan(1.25);
});
it('the house of the marsh stands dry', () => { const h = fresh.places.find((p) => p.id === 'stilt')!; expect(fresh.lakeAt(h.x, h.z)).toBeNull(); });
it('the lord of the marsh goes with the lay of the island, and both leave the same scale', () => {
  const who = (lay: number) => LAIRS.filter((l) => lay >= (l.from ?? 0) && lay <= (l.until ?? 99) && seat(new Land(SEED, lay), l)?.id === 'stilt').map((l) => l.mob); expect(who(3)).toEqual(['old_croc']); expect(who(4)).toEqual(['imugi']);
  for (const k of ['old_croc', 'imugi']) expect(MOBS[k]!.gives.some(([i]) => i === 'scale')).toBe(true); expect(ITEMS.scale!.name).toBe('검은 비늘');
});
it('the life of the marsh is found in its pools', () => {
  let n = 1; const w = new World(SEED, 'normal', () => (n = (n * 16807) % 2147483647) / 2147483647); w.join('a', '가'); const p = [...w.players.values()][0]!; p.x = -640; p.z = 395; const met = new Set<string>(), spawn = Reflect.get(w, 'spawn') as (here: unknown[]) => void;
  for (let i = 0; i < 12; i++) { w.mobs.clear(); for (let j = 0; j < 40; j++) spawn.call(w, [p]); for (const m of w.mobs.values()) { met.add(m.k); if (m.k === 'snake' || m.k === 'otter') expect(w.land.lakeAt(m.x, m.z), m.k).not.toBeNull(); } }
  for (const k of ['snake', 'otter', 'crane']) expect([...met]).toContain(k);
});
it('an otter that is frightened makes for the water, and a crane gets away over it', () => {
  for (const k of ['otter', 'crane']) {
    const w = new World(SEED, 'normal', () => 0.4); Reflect.set(w, 'spawn', () => {}); w.join('a', '가'); const p = [...w.players.values()][0]!; w.hour = 60; w.mobs.clear(); const l = w.land; let at: [number, number] | null = null;
    for (let x = -700; x < -600 && !at; x += 2) for (let z = 400; z < 495 && !at; z += 2) if (k === 'crane' ? l.depth(x, z, 0) > 0.2 && l.depth(x, z, 0) < 0.4 : !l.lakeAt(x, z) && l.at(x, z) > 2.1 && l.lakeAt(x + 7, z + 3)) at = [x, z];
    const m = w.addMob(k, at![0], at![1]); p.x = m.x - 4; p.z = m.z; let wet = 0; for (let i = 0; i < 60; i++) { w.tick(0.1); p.body.hp = 100; wet = Math.max(wet, l.depth(m.x, m.z, 0)); }
    expect(Math.hypot(m.x - p.x, m.z - p.z), k).toBeGreaterThan(12); if (k === 'otter') expect(wet).toBeGreaterThan(0.2);
  }
});
it('the plants of the marsh are cheap enough to stand in crowds', () => {
  const n = (b: ReturnType<typeof willow>) => b.geo().attributes.position!.count / 3; expect(n(willow(5))).toBeLessThan(38000); expect(n(willow(5, true))).toBeLessThan(6500); expect(n(sedge(5))).toBeLessThan(450); expect(n(lily(5))).toBeLessThan(150);
});
it.each([['snake', -655, 440], ['imugi', -599, 341]] as const)('a %s goes for somebody who stands near it and hurts them', (k, x, z) => {
  const w = new World(SEED, 'normal', () => 0.4); Reflect.set(w, 'spawn', () => {}); w.join('a', '가'); const p = [...w.players.values()][0]!; w.hour = 60; w.mobs.clear(); w.addMob(k, x, z); p.x = x + 3; p.z = z + 1; const hp = p.body.hp;
  for (let i = 0; i < 200 && p.body.hp > hp - 3; i++) w.tick(0.1); expect(p.body.hp).toBeLessThanOrEqual(hp - 3);
});
