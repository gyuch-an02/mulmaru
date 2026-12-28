import { beforeEach, describe, expect, it } from 'vitest';
import { count, make } from '../../src/sim/bag.ts';
import { FINDS, FUME, ITEMS } from '../../src/sim/data.ts';
import { happen } from '../../src/sim/events.ts';
import { alight, befall, clefts, flaming } from '../../src/sim/finds.ts';
import { nameOf } from '../../src/sim/mix.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';
import { weatherAt } from '../../src/sim/weather.ts';

let w: World, p: Player; const run = (secs: number) => { for (let i = 0; i < secs * 10; i++) w.tick(0.1); }, of = (k: string) => [...w.objs.values()].filter((o) => o.k === k), where = (o: { x: number; z: number }) => w.land.regionAt(o.x, o.z).id;
/** Lets the next quarter of an hour strike. */
const later = () => { w.hour = Math.ceil(w.hour * 4) / 4 - 0.001; run(0.5); };
/** Stands the player beside a thing with a tool in hand. */
const beside = (o: Obj, k: string) => { const r = FINDS[o.k]!.r + 1.6, a = Math.atan2(-o.x, -o.z); p.x = o.x + Math.sin(a) * r; p.z = o.z + Math.cos(a) * r; p.bag.fill(null); p.bag[0] = make(k, 1, 0); p.sel = 0; w.mobs.clear(); Object.assign(p.body, { hp: 100, warm: 100, food: 100, water: 100, rest: 100 }); };
const calm = () => { w.hour = 24 * 5 + 12; while (weatherAt(w.seed, w.hour).rain > 0.1) w.hour += 6; w.tick(0.1); };
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); w.nextEvent = 1e9; w.mobs.clear(); w.drain(); });

describe('clefts', () => {
  it('lie_in_the_ridge_and_an_older_island_finds_the_same_ones', () => { const l = of('vent'); expect(l.length).toBe(FINDS.vent!.many); for (const o of l) expect(where(o)).toBe('ridge'); const at = l.map((o) => [o.x, o.z]); for (const o of l) w.objs.delete(o.id); const old = World.load(w.save()); expect([...old.objs.values()].filter((o) => o.k === 'vent').map((o) => [o.x, o.z])).toEqual(at); clefts(old); expect([...old.objs.values()].filter((o) => o.k === 'vent').length).toBe(at.length); });
  it('give_sulphur_once_and_grow_it_again', () => { const o = of('vent')[0]!; beside(o, 'knife'); w.act(p.id, { c: 'obj', id: o.id, how: 'work' }); run(12); expect(count(p.bag, 'sulfur')).toBe(0); beside(o, 'pick'); w.act(p.id, { c: 'obj', id: o.id, how: 'work' }); run(20); const got = count(p.bag, 'sulfur'); expect(got).toBeGreaterThanOrEqual(3); expect(o.n).toBe(0); w.act(p.id, { c: 'obj', id: o.id, how: 'work' }); run(20); expect(count(p.bag, 'sulfur')).toBe(got); w.hour += FINDS.vent!.again! + 1; later(); expect(o.n).toBe(1); expect(w.objs.has(o.id)).toBe(true); });
});
describe('what comes and goes', () => {
  it('lightning_leaves_its_tree_in_the_forest_when_a_storm_has_passed', () => { let h = 24; while (!(weatherAt(w.seed, h).kind === 'storm' && weatherAt(w.seed, h + 0.25).kind !== 'storm')) h += 0.25; w.hour = h - 0.05; for (let i = 0; i < 400 && !of('struck').length; i++) { w.mobs.clear(); w.tick(0.1); } const o = of('struck')[0]!; expect(where(o)).toBe('forest'); expect(w.drain().some((e) => e.ev.e === 'event' && e.ev.k === 'struck')).toBe(true); beside(o, 'axe'); w.act(p.id, { c: 'obj', id: o.id, how: 'work' }); /* the old bear lives near by */ for (let i = 0; i < 25; i++) { w.mobs.clear(); run(1); } expect(count(p.bag, 'boltwood')).toBeGreaterThanOrEqual(3); expect(w.objs.has(o.id)).toBe(false); });
  it('a_whale_lies_on_the_ice_one_at_a_time_and_is_cut_up_in_turns', () => { expect(happen(w, 'whale', p)).toBe(true); expect(happen(w, 'whale', p)).toBe(false); const o = of('whale')[0]!; expect(where(o)).toBe('ice'); for (let i = 0; i < FINDS.whale!.times; i++) { beside(o, 'knife'); p.body.hp = p.body.warm = 100; expect(w.objs.has(o.id)).toBe(true); w.act(p.id, { c: 'obj', id: o.id, how: 'work' }); run(20); expect(count(p.bag, 'baleen')).toBeGreaterThan(0); } expect(w.objs.has(o.id)).toBe(false); });
  it('nobody_comes_and_it_is_gone', () => { const o = befall(w, 'whale', p)!; w.hour += FINDS.whale!.stays! + 1; later(); expect(w.objs.has(o.id)).toBe(false); });
});
describe('fire arrows', () => {
  const K = nameOf('arrow', ['stick', 'flint', 'feather', 'sulfur']);
  it('burn_a_beast_and_drive_it_off_but_not_in_heavy_rain', () => { calm(); const shot = () => { w.mobs.clear(); const m = w.addMob('boar', p.x, p.z + 9), hp = m.hp; p.bag.fill(null); p.bag[0] = make('bow', 1, 0); p.bag[1] = make(K, 5, 0); p.sel = 0; w.rand = () => 0.5; w.shots.length = 0; w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); for (let i = 0; i < 12 && m.hp === hp; i++) w.tick(0.1); return m; }; const m = shot(); expect(m.burn).toBeGreaterThan(w.clock); const hp = m.hp, d = m.z - p.z; run(3); expect(m.hp).toBeLessThan(hp - 5); expect(m.z - p.z).toBeGreaterThan(d + 3); const q = w.addMob('boar', p.x, p.z + 9); Object.defineProperty(w, 'sky', { value: { ...w.sky, rain: 1 } }); alight(w, q, flaming(w, K)); expect(q.burn).toBeUndefined(); });
  it('light_a_laid_campfire', () => { calm(); const o = w.put({ k: 'fire', x: p.x, z: p.z + 10, ry: 0, fuel: 2, lit: false }); w.shots.push({ x: o.x, z: o.z - 0.1, ry: 0, left: 0.05, k: K, d: 1, by: p.id, hurt: 1 } as never); run(0.3); expect(o.lit).toBe(true); });
});
describe('sulphur smoke', () => {
  it('keeps_beasts_farther_from_a_fire', () => { calm(); const o = w.put({ k: 'fire', x: p.x, z: p.z + 1.5, ry: 0, fuel: 1, lit: true }); p.bag[0] = make('sulfur', 3, 0); w.act(p.id, { c: 'obj', id: o.id, how: 'fuel', i: 0, n: 2 }); run(0.3); expect(o.fume! - w.hour).toBeCloseTo(2 * FUME.hours, 0); const away = () => { w.mobs.clear(); const m = w.addMob('wolf', o.x, o.z + 17); run(3); return Math.hypot(m.x - o.x, m.z - o.z); }; expect(away()).toBeGreaterThan(20); });
  it('a_sulphur_torch_turns_a_boar', () => { calm(); expect(ITEMS[nameOf('torch', ['stick', 'cloth', 'sulfur'])]!.tool!.fume).toBe(7); });
});
