import { beforeEach, describe, expect, it } from 'vitest';
import { add, make } from '../../src/sim/bag.ts';
import { MOBS, REGIONS, TIGER } from '../../src/sim/data.ts';
import { deepAt } from '../../src/sim/deep.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type MobAt, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player;
const run = (secs: number, on = () => {}) => { for (let t = 0; t < secs; t += 0.1) { on(); w.tick(0.1); p.body.warm = p.body.hp = 100; } };
const tiger = () => [...w.mobs.values()].find((m) => m.k === 'tiger');
/** One in the open behind the player, and the ground about cleared. */
const behind = (d: number): MobAt => w.addMob('tiger', p.x, p.z - d);
beforeEach(() => {
  w = new World(7, 'normal', rng(5)); p = w.join('a', '하나'); w.nextEvent = 1e9; w.hour = 34; w.mobs.clear();
  const [cx, cz] = REGIONS.find((r) => r.id === TIGER.at)!.at[0]!, spots = [...Array(900)].map((_, i) => ({ x: cx + (i % 30 - 15) * 8, z: cz + (Math.floor(i / 30) - 15) * 8 })).filter((q) => w.land.regionAt(q.x, q.z).id === TIGER.at && !deepAt(q.x, q.z)), rough = (q: { x: number; z: number }) => Math.max(...[0, 10, 20, 30, 45, 60].map((d) => w.land.slope(q.x, q.z - d)));
  Object.assign(p, spots.sort((a, b) => rough(a) - rough(b))[0]!, { ry: 0 }); for (const q of w.land.propsNear(p.x, p.z - 35, 60)) w.gone.set(q.id, 1e9); w.drain();
});

describe('tiger', () => {
  it('is_known_by_its_prints_then_its_roar_and_only_then_comes_from_behind', () => {
    const seen: string[] = []; for (let i = 0; i < 400 && !tiger(); i++) { w.lairs.tiger = Math.min(w.lairs.tiger ?? 0, w.hour); w.tick(0.5); for (const m of [...w.mobs.values()]) if (m.k !== 'tiger') w.mobs.delete(m.id); seen.push(...w.drain().map((o) => String(o.ev.e)).filter((e) => e === 'spoor' || e === 'roar')); }
    expect(seen).toEqual(['spoor', 'roar']); const m = tiger()!; expect(Math.cos(Math.atan2(m.x - p.x, m.z - p.z) - p.ry)).toBeLessThan(0);
  });
  it('steals_up_on_a_back_and_leaps', () => { behind(30); w.lairs.tiger = 1e9; let hurt = false; run(40, () => { hurt ||= p.body.hp < 99; }); expect(hurt || !!tiger()?.mad).toBe(true); });
  it('stands_still_while_looked_at_and_goes_when_stared_down', () => { const m = behind(20), at = m.z; w.lairs.tiger = 1e9; p.ry = Math.PI; run(3); expect(Math.abs(m.z - at)).toBeLessThan(0.5); expect(m.mad).toBe(''); run(12); expect(m.mad).toBe(''); expect(p.z - m.z).toBeGreaterThan(24); });
  it('falls_upon_whoever_runs', () => { const m = behind(20); w.lairs.tiger = 1e9; p.ry = Math.PI; run(0.3, () => { p.pose = 'run'; }); expect(m.mad).toBe(p.id); });
  it('keeps_off_a_fire', () => { w.put({ k: 'fire', x: p.x + 1.5, z: p.z, ry: 0, lit: true, fuel: 50 }); const m = behind(40); w.lairs.tiger = 1e9; run(25); expect(m.mad).toBe(''); expect(Math.hypot(m.x - p.x, m.z - p.z)).toBeGreaterThan(TIGER.fire - 3); });
  it('leaves_its_pelt_and_the_heights_quiet_for_days', () => { const m = behind(3); add(p.bag, make('iron_spear', 1, w.hour)); p.sel = p.bag.findIndex((s) => s?.k === 'iron_spear'); p.ry = Math.PI; m.hp = 1; w.act(p.id, { c: 'hit', ry: Math.PI, hold: 0 }); expect(tiger()).toBeUndefined(); expect(w.lairs.tiger! - w.hour).toBeGreaterThan(100); expect(MOBS.tiger!.gives[0]![0]).toBe('tiger_pelt'); });
});
