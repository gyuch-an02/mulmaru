import { describe, expect, it } from 'vitest';
import { walk } from '../../src/sim/walk.ts';
import { PROPS } from '../../src/sim/data.ts';
import { landOf, SIZE } from '../../src/sim/land.ts';
import { World, type Obj } from '../../src/sim/sim.ts';
import { rng } from '../../src/sim/rng.ts';

const land = landOf(7), none = new Set<string>(), tree = land.propsNear(-41, 640, 60).find((p) => PROPS[p.kind]!.r === PROPS.birch!.r)!;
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
  it('the_edge_of_the_world_holds', () => { const p = go(SIZE / 2 - 41, 0, 1, 0, 50); expect(p.x).toBeLessThanOrEqual(SIZE / 2 - 40); });
});

describe('solid things', () => {
  const bare = { has: () => true };
  /** A point in a building's own metres: x to its right, z out of its front. */
  const out = (o: { x: number; z: number; ry: number }, x: number, z: number) => ({ x: o.x + x * Math.cos(o.ry) + z * Math.sin(o.ry), z: o.z - x * Math.sin(o.ry) + z * Math.cos(o.ry) });
  const own = (o: { x: number; z: number; ry: number }, p: { x: number; z: number }) => { const c = Math.cos(o.ry), s = Math.sin(o.ry), x = p.x - o.x, z = p.z - o.z; return { x: x * c - z * s, z: x * s + z * c }; };
  const hut = { id: 1, k: 'hut', x: -41, z: 662, ry: 0.7 } as Obj;
  it('a_roll_on_a_slow_computer_does_not_pass_through_a_wall', () => {
    for (let a = 0; a < 40; a++) for (const step of [0.3, 0.55, 0.82]) { let p = { x: hut.x, z: hut.z }; const t = a / 40 * 6.283, dir = own({ x: 0, z: 0, ry: hut.ry }, { x: Math.sin(t), z: Math.cos(t) }); if (dir.z > 0) continue; for (let i = 0; i < 12; i++) p = walk(land, [hut], bare, p, Math.sin(t) * step, Math.cos(t) * step, true); const q = own(hut, p); expect(Math.abs(q.x) < 2.2 && Math.abs(q.z) < 1.8, `${a} ${step}`).toBe(true); }
  });
  it('a_door_lets_in_someone_who_comes_a_little_beside_it', () => {
    for (const off of [-0.7, -0.5, -0.3, 0, 0.3, 0.5, 0.7]) { let p = out(hut, off, 4); const d = own({ x: 0, z: 0, ry: -hut.ry }, { x: 0, z: -1 }); for (let i = 0; i < 60; i++) p = walk(land, [hut], bare, p, d.x * 0.07, d.z * 0.07, true); expect(own(hut, p).z, `${off}`).toBeLessThan(1); }
  });
  it.each([['tower', 0, -7, 2.2], ['mine', -9, -3, 2], ['camp', -5, -1.8, 0.8], ['wreck', 0, -8, 1.8], ['cave', -9, 0, 3.2]] as const)('a_%s_cannot_be_walked_through', (kind, x, z, near) => {
    const o = land.places.find((q) => q.kind === kind)!, mid = kind === 'camp' ? { x: 0, z: -1.8 } : kind === 'mine' ? { x: 0, z: -3 } : { x: 0, z: 0 }; let p = out(o, x, z); const l = Math.hypot(mid.x - x, mid.z - z);
    for (let i = 0; i < 200; i++) { const g = out(o, mid.x, mid.z), h = Math.hypot(g.x - p.x, g.z - p.z); if (h < 0.05) break; p = walk(land, [], bare, p, (g.x - p.x) / h * 0.08, (g.z - p.z) / h * 0.08, true); }
    const q = own(o, p); expect(Math.hypot(q.x - mid.x, q.z - mid.z)).toBeGreaterThan(near); expect(l).toBeGreaterThan(near);
  });
  it('nobody_gets_stuck_among_furniture_and_trunks', () => {
    // Someone set down anywhere, also inside a thing, can walk off in most directions.
    const r = rng(5), home = land.places.find((q) => q.id === 'fisher')!, cot = { id: 2, k: 'cot', ...out(home, 1.5, -1.2), ry: home.ry } as Obj, stove = { id: 3, k: 'stove', ...out(home, -0.2, -1.5), ry: home.ry } as Obj;
    for (let n = 0; n < 300; n++) { const a = n < 80 ? out(home, (r() - 0.5) * 4, (r() - 0.5) * 3) : { x: home.x + (r() - 0.5) * 60, z: home.z + (r() - 0.5) * 60 }; let free = 0; const from = walk(land, [cot, stove], none, a, 0, 0, true); for (let k = 0; k < 12; k++) { let p = from; for (let i = 0; i < 8; i++) p = walk(land, [cot, stove], none, p, Math.sin(k / 12 * 6.283) * 0.07, Math.cos(k / 12 * 6.283) * 0.07, true); if (Math.hypot(p.x - from.x, p.z - from.z) > 0.25) free++; } expect(free, `${a.x} ${a.z}`).toBeGreaterThan(3); }
  });
  it('nothing_is_used_through_the_wall_of_a_cabin_but_its_door_lets_a_hand_in', () => {
    const w = new World(7, 'normal', rng(3)), p = w.join('k', 'a'), home = land.places.find((q) => q.id === 'fisher')!, box = { id: 9001, k: 'box', ...out(home, 0, -1.6), ry: home.ry, bag: [] } as unknown as Obj; w.objs.set(9001, box);
    const opens = (x: number, z: number) => { p.open = null; Object.assign(p, out(home, x, z)); w.act(p.id, { c: 'obj', id: 9001, how: 'open' }); return p.open === 9001; };
    expect(opens(0, 0)).toBe(true); expect(opens(0, 1.9)).toBe(true); expect(opens(0, -3.2)).toBe(false); expect(opens(3.2, -1.6)).toBe(false);
  });
  it('the_dog_and_the_wolves_go_around_things_too', () => {
    const w = new World(7, 'normal', rng(3)), p = w.join('k', 'a'), t = land.propsNear(-41, 640, 60).filter((q) => PROPS[q.kind]!.r > 0 && PROPS[q.kind]!.r < 0.6); w.dog.friend = p.id; let through = 0;
    for (const q of t.slice(0, 25)) { p.x = q.x + 5; p.z = q.z; p.ry = Math.PI / 2 - 2.4; w.dog.x = q.x - 4; w.dog.z = q.z + 0.03; w.dog.ry = Math.PI / 2; w.dog.mode = 'walk'; for (let i = 0; i < 25; i++) { w.tick(0.1); if (Math.hypot(w.dog.x - q.x, w.dog.z - q.z) < PROPS[q.kind]!.r * q.s) through++; } } expect(through).toBe(0);
  });
  it('the_dog_follows_through_the_door_and_out_again', () => {
    const w = new World(7, 'normal', rng(3)), p = w.join('k', 'a'), home = land.places.find((q) => q.id === 'fisher')!; w.dog.friend = p.id; w.dog.full = 1; w.dog.find = 1e9;
    const goes = (from: [number, number], to: [number, number], inside: boolean) => { Object.assign(w.dog, out(home, ...from), { mode: 'walk' }); Object.assign(p, out(home, ...to), { ry: home.ry }); let ok = false; for (let i = 0; i < 200 && !ok; i++) { w.mobs.clear(); w.dog.find = 1e9; w.tick(0.1); const q = own(home, w.dog), within = Math.abs(q.x) < 2.6 && Math.abs(q.z) < 2.1; ok = within === inside && Math.hypot(w.dog.x - p.x, w.dog.z - p.z) < 3.4; } return ok; };
    expect(goes([0, -7], [0.3, 0.2], true)).toBe(true); expect(goes([-1.2, 0.3], [0, -7], false)).toBe(true);
  });
});
