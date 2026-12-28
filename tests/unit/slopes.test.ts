// Building on a hillside: what stands there, what says no and why, and work that is left half done.
import { beforeEach, describe, expect, it } from 'vitest';
import { BUILDS, STEEPEST } from '../../src/sim/data.ts';
import { count, make } from '../../src/sim/bag.ts';
import { PATCH } from '../../src/sim/land.ts';
import { World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player;
const run = (s: number) => { for (let i = 0; i < s * 10; i++) w.tick(0.1); };
/** The first open spot around the landing whose ground is between so steep and so steep. */
const hill = (from: number, to: number, k = '') => { for (let i = 0; i < 40000; i++) { const x = w.land.start.x + Math.cos(i) * (5 + i / 60), z = w.land.start.z + Math.sin(i) * (5 + i / 60), s = w.land.slope(x, z); if (s > from && s < to && w.land.at(x, z) > 1.5 && (k ? w.canBuild(k, x, z) : true) && !['trees', 'shore', 'crowd', 'ruin'].includes(w.barred('hut', x, z) ?? '')) return { x, z }; } throw new Error('no such hill'); };
beforeEach(() => { w = new World(7, 'normal'); p = w.join('a', '하나'); p.bag.fill(null); w.mobs.clear(); });

describe('a hillside', () => {
  it('a fire is built where the ground rises more than half a metre a metre', () => {
    const at = hill(0.5, 0.75); p.x = at.x; p.z = at.z + 1.5; p.bag[0] = make('stone', 5, w.hour); p.bag[1] = make('stick', 4, w.hour);
    w.act(p.id, { c: 'build', k: 'fire', x: at.x, z: at.z, ry: 0 }); run(20); expect([...w.objs.values()].some((o) => o.k === 'fire' && o.x === at.x)).toBe(true); expect(count(p.bag, 'stone')).toBe(0);
  });
  it('a lean-to levels the ground it stands on, and gives the slope back when it goes', () => {
    const at = hill(0.5, STEEPEST.leanto!, 'leanto'), was = w.land.slope(at.x, at.z), o = w.put({ k: 'leanto', ...at, ry: 0, by: p.id }); expect(w.land.slope(at.x, at.z)).toBeLessThan(0.01);
    for (let a = 0; a < 6; a++) expect(w.land.at(at.x + Math.sin(a) * PATCH.flat, at.z + Math.cos(a) * PATCH.flat)).toBeCloseTo(w.land.at(at.x, at.z), 5); w.remove(o.id); expect(w.land.slope(at.x, at.z)).toBeCloseTo(was, 5);
  });
  it('a lean-to does not bend the floor of a house', () => { const at = hill(0.2, 0.4, 'hut'); w.put({ k: 'hut', ...at, ry: 0, by: p.id }); const y = w.land.at(at.x + 2, at.z); w.put({ k: 'leanto', x: at.x + 5.5, z: at.z, ry: 0, by: p.id }); expect(w.land.at(at.x + 2, at.z)).toBe(y); });
  it('says why something cannot stand there', () => {
    const steep = hill(0.9, 2), flat = hill(0, 0.2, 'hut'); expect(w.barred('fire', steep.x, steep.z)).toBe('steep'); expect(w.barred('fire', flat.x, flat.z)).toBeNull(); w.put({ k: 'box', ...flat, ry: 0, by: p.id }); expect(w.barred('fire', flat.x, flat.z)).toBe('crowd'); expect(w.barred('trap', flat.x, flat.z)).toBe('shallow'); expect(w.barred('nothing', flat.x, flat.z)).toBe('place');
    const tree = w.land.propsNear(flat.x, flat.z, 90).find((q) => q.kind === 'pine' || q.kind === 'birch')!; expect(w.barred('fire', tree.x, tree.z)).toMatch(/trees|steep/);
  });
  it('every limit belongs to a building', () => { for (const k of Object.keys(STEEPEST)) expect(k === 'any' || k in BUILDS, k).toBe(true); });
});
describe('work left half done', () => {
  it('a knife being taken apart is whole again when the player stops', () => {
    p.bag[0] = make('knife', 1, w.hour); w.act(p.id, { c: 'tear', i: 0 }); run(1.5); expect(p.busy).toBeTruthy(); w.act(p.id, { c: 'stop' }); run(5); expect(p.bag[0]?.k).toBe('knife'); expect(p.bag.filter(Boolean)).toHaveLength(1);
    w.act(p.id, { c: 'tear', i: 0 }); run(5); expect(count(p.bag, 'knife')).toBe(0);
  });
});
