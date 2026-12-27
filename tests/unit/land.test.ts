import { describe, expect, it } from 'vitest';
import { Land, SIZE } from '../../src/sim/land.ts';
import { World } from '../../src/sim/sim.ts';
import { rng } from '../../src/sim/rng.ts';

const SEEDS = [7, 11, 99, 1234], islands = SEEDS.map((s) => new Land(s)), STEP = 4, N = SIZE / STEP;
/** Everywhere a walker can get to from the first beach: up to a slope of 1.1, down any drop, and through water, where they swim. */
function reached(l: Land): Uint8Array {
  const seen = new Uint8Array(N * N), at = (k: number) => [(k % N) * STEP - SIZE / 2, Math.floor(k / N) * STEP - SIZE / 2] as const, cell = (x: number, z: number) => Math.round((z + SIZE / 2) / STEP) * N + Math.round((x + SIZE / 2) / STEP), todo = [cell(l.start.x, l.start.z)]; seen[todo[0]!] = 1;
  while (todo.length) { const k = todo.pop()!, [x, z] = at(k), y = l.at(x, z), wet = l.depth(x, z, 0) > 1; for (const [d, dx, dz] of [[1, STEP, 0], [-1, -STEP, 0], [N, 0, STEP], [-N, 0, -STEP]] as const) { const q = k + d; if (q < 0 || q >= N * N || seen[q] || l.at(x + dx, z + dz) < -3) continue; if (wet || (l.at(x + dx, z + dz) - y) / STEP < 1.1) { seen[q] = 1; todo.push(q); } } } return seen;
}

describe('land', () => {
  it.each(SEEDS.map((s, i) => [s, i]))('island_%i_has_streams_that_only_run_downhill_to_the_sea', (_, i) => {
    const l = islands[i]!; expect(l.rivers.length).toBeGreaterThanOrEqual(2); let falls = 0;
    for (const r of l.rivers) for (let k = 1; k < r.length; k++) { expect(r[k]!.y).toBeLessThanOrEqual(r[k - 1]!.y + 0.02); if (r[k - 1]!.y - r[k]!.y > 2.5) falls++; }
    expect(falls).toBeGreaterThan(0); expect(Math.min(...l.rivers.map((r) => r.at(-1)!.y))).toBeLessThan(0.6);
  });
  it.each(SEEDS.map((s, i) => [s, i]))('island_%i_streams_hold_water_you_can_wade', (_, i) => {
    const l = islands[i]!, d = l.rivers.flat().filter((p) => p.y > 0.3).map((p) => l.depth(p.x, p.z, 0)); const wet = d.filter((v) => v > 0.15).length / d.length; expect(wet).toBeGreaterThan(0.85); expect([...d].sort((a, b) => a - b)[d.length >> 1]).toBeLessThan(1.4);
  });
  it.each(SEEDS.map((s, i) => [s, i]))('island_%i_leaves_a_way_to_every_place', (_, i) => {
    const l = islands[i]!, seen = reached(l); for (const p of l.places) { let ok = false; for (let a = 0; a < 16; a++) ok ||= !!seen[Math.round((p.z + Math.sin(a) * 9 + SIZE / 2) / STEP) * N + Math.round((p.x + Math.cos(a) * 9 + SIZE / 2) / STEP)]; expect(ok, p.id).toBe(true); }
  });
  it('an_island_saved_before_streams_keeps_its_ground', () => {
    const w = new World(7, 'normal', rng(1)), old = JSON.parse(w.save()); delete old.lay; const back = World.load(JSON.stringify(old)); expect(back.land.lay).toBe(1); expect(back.land.rivers).toHaveLength(0); expect(World.load(back.save()).land.lay).toBe(1); expect(World.load(w.save()).land.rivers.length).toBeGreaterThan(0);
  });
});
