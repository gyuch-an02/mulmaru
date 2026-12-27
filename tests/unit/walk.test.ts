import { describe, expect, it } from 'vitest';
import { walk } from '../../src/client/walk.ts';
import { PROPS } from '../../src/sim/data.ts';
import { landOf } from '../../src/sim/land.ts';
import type { Obj } from '../../src/sim/sim.ts';

const land = landOf(7), none = new Set<string>(), tree = land.propsNear(-41, 640, 60).find((p) => p.kind === 'birch')!;
/** Walks straight for `n` steps of 10 cm. */
const go = (x: number, z: number, dx: number, dz: number, n: number, objs: Obj[] = [], gone = none) => { let p = { x, z }; for (let i = 0; i < n; i++) p = walk(land, objs, gone, p, dx * 0.1, dz * 0.1, false); return p; };

describe('walking', () => {
  it('a_trunk_stops_a_walker', () => { const p = go(tree.x - 1.5, tree.z, 1, 0, 14); expect(Math.hypot(p.x - tree.x, p.z - tree.z)).toBeGreaterThanOrEqual(PROPS.birch!.r * tree.s); });
  it('a_felled_tree_does_not', () => { const p = go(tree.x - 1.5, tree.z, 1, 0, 15, [], new Set([tree.id])); expect(Math.abs(p.x - tree.x)).toBeLessThan(0.05); });
  it('a_cabin_is_entered_by_its_door_and_not_through_its_wall', () => {
    const hut = { id: 1, k: 'hut', x: -41, z: 662, ry: 0 } as Obj, bare = { has: () => true };
    const by = (x: number, z: number, dx: number, dz: number) => { let p = { x, z }; for (let i = 0; i < 40; i++) p = walk(land, [hut], bare, p, dx * 0.1, dz * 0.1, false); return p; };
    expect(by(hut.x, hut.z + 4, 0, -1).z).toBeLessThan(hut.z + 1); expect(by(hut.x - 4, hut.z, 1, 0).x).toBeLessThan(hut.x - 2);
  });
  it('the_edge_of_the_world_holds', () => { const p = go(983, 0, 1, 0, 50); expect(p.x).toBeLessThanOrEqual(984); });
});
