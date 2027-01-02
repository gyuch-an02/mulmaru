import { beforeEach, describe, expect, it } from 'vitest';
import { CATS, gather, perched, puss, SEATS, stray } from '../../src/sim/cats.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type MobAt, type Player } from '../../src/sim/sim.ts';
import { atVillage } from '../../src/sim/village.ts';

const NOON = 24 * 3 + 12, DT = 0.1; let w: World, p: Player;
/** The hour stands still, for the sky changes with it. */
const run = (secs: number, hour = w.hour) => { for (let t = 0; t < secs; t += DT) { w.hour = hour; w.nextEvent = 1e9; Object.assign(p.body, { food: 90, water: 90, warm: 90, rest: 90, hp: 100 }); w.tick(DT); } };
const cats = () => [...w.mobs.values()].filter((m) => puss(m.k)), put = (x: number, z: number) => { const q = atVillage(w.land.village!, x, z); p.x = q.x; p.z = q.z; }, far = (m: MobAt) => Math.hypot(m.x - p.x, m.z - p.z);
const fair = () => { for (let h = NOON; ; h += 24) { w.hour = h; if (w.sky.rain === 0 && w.sky.kind === 'clear') return h; } }, wet = () => { for (let h = NOON; ; h++) { w.hour = h; if (w.sky.rain > 0.3 && h % 24 > 10 && h % 24 < 15) return h; } };

beforeEach(() => { w = new World(7, 'normal', rng(7)); p = w.join('a', 'a'); p.pose = 'idle'; put(9, -6); fair(); });
describe('the yard of the empty village', () => {
  it('test_five_cats_rest_there_each_on_a_seat_of_its_own', () => { gather(w, [p]); expect(cats().map((m) => m.k).sort()).toEqual([...CATS.kinds].sort()); expect(new Set(cats().map((m) => m.cat!.at)).size).toBe(5); gather(w, [p]); expect(cats()).toHaveLength(5); });
  it('test_nobody_far_off_wakes_the_yard', () => { p.x = 0; p.z = 0; gather(w, [p]); expect(cats()).toHaveLength(0); });
  it('test_they_stay_while_somebody_stands_at_the_gate', () => { gather(w, [p]); run(40); expect(cats()).toHaveLength(5); });
  it('test_who_runs_up_drives_them_off_and_they_are_missing_for_hours', () => { gather(w, [p]); const h = w.hour; put(9, -19); p.pose = 'run'; run(1); expect(cats().filter((m) => m.mode === 'run').length).toBeGreaterThan(2); run(25); const left = cats().length; expect(left).toBeLessThan(3); put(9, 20); p.pose = 'idle'; gather(w, [p]); expect(cats()).toHaveLength(left); w.hour = h + CATS.back.scared + 0.1; gather(w, [p]); expect(cats()).toHaveLength(5); });
  it('test_who_creeps_may_come_close', () => { gather(w, [p]); const m = cats().find((q) => q.k === 'cat_cheese')!; p.pose = 'sneak'; p.x = m.x + 1.6; p.z = m.z; run(1); expect(m.cat!.off).toBeUndefined(); });
  it('test_rain_sends_them_under_the_eaves', () => { gather(w, [p]); const h = wet(); run(45, h); for (const m of cats()) expect(SEATS[m.cat!.at]!.dry).toBe(true); });
  it('test_a_seat_stands_as_high_as_what_bears_it', () => { const v = w.land.village!, up = SEATS.map((s) => { const q = atVillage(v, s.x, s.z); return perched(v, q.x, q.z); }); expect(up[0]).toBe(0.8); expect(up[1]).toBe(0.3); expect(up[2]).toBe(0); for (const u of up.slice(5)) expect(u).toBe(0.43); expect(perched(undefined, 0, 0)).toBe(0); });
});
describe('a fish left for them', () => {
  const lay = () => { const q = atVillage(w.land.village!, 8, -18.2); w.dropPack(q.x, q.z, [{ k: 'fish', n: 2 }], 48); return [...w.objs.values()].find((o) => o.k === 'pack')!; };
  it('test_one_cat_takes_one_fish_and_goes_off_with_it', () => { put(9, -6); gather(w, [p]); const o = lay(); let had = false, looked = false; for (let i = 0; i < 60; i++) { run(1); const c = cats().find((m) => m.cat!.has); if (c) { had = true; looked ||= c.mode === 'look'; break; } } expect(had && looked).toBe(true); expect(o.bag!.reduce((n, s) => n + (s?.n ?? 0), 0)).toBe(1); });
  it('test_none_comes_while_somebody_stands_by_it', () => { gather(w, [p]); const o = lay(); p.x = o.x + 1; p.z = o.z; run(20); expect(o.bag!.reduce((n, s) => n + (s?.n ?? 0), 0)).toBe(2); });
});
describe('a cat met by chance', () => {
  it('test_it_looks_and_goes_its_way', () => { const m = stray(w, { x: p.x + 15, z: p.z }, p); run(5); expect(w.mobs.has(m.id)).toBe(true); run(CATS.met.stays + CATS.flees + 5); expect(w.mobs.has(m.id)).toBe(false); });
  it('test_nothing_hurts_it', () => { const m = stray(w, { x: p.x + 1.2, z: p.z }, p); p.ry = Math.PI / 2; p.bag[0] = { k: 'spear', n: 1, d: 1 }; p.sel = 0; w.act(p.id, { c: 'hit', ry: p.ry } as never); run(0.5); expect(m.hp).toBe(m.max); expect(far(m)).toBeGreaterThan(0); });
});
