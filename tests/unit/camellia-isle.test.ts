import { describe, expect, it } from 'vitest';
import { CAMELLIA, camelliaFall, camelliaFloor, camelliaPlants, camelliaWild } from '../../src/sim/camellia-isle.ts';
import { ISLES, SEASON } from '../../src/sim/data.ts';
import { Land } from '../../src/sim/land.ts';
import { SPOTS } from '../../src/sim/shapes.ts';
import { STEEP } from '../../src/sim/walk.ts';

const SEEDS = [1, 2, 3, 5, 7, 11, 21, 42, 77, 99, 123, 2027], isle = ISLES.find((o) => o.id === 'camellia')!, lands = SEEDS.map((s) => new Land(s, 4)), { beach, path, plots, ridge, valley } = CAMELLIA;
const spot = (x: number, z: number) => SPOTS['camellia']!(isle, isle.x + x, isle.z + z, 5);
describe('camellia isle', () => {
  it('the_path_is_dry_and_can_be_walked_all_the_way_round', () => {
    for (const land of lands) for (let i = 1; i < path.line.length; i++) {
      const [ax, az] = path.line[i - 1]!, [bx, bz] = path.line[i]!, n = Math.ceil(Math.hypot(bx - ax, bz - az));
      for (let q = 0; q <= n; q++) { const x = isle.x + ax + (bx - ax) * q / n, z = isle.z + az + (bz - az) * q / n; expect(land.at(x, z), `seed ${land.seed} at ${x}, ${z}`).toBeGreaterThan(1.5); expect(land.slope(x, z), `seed ${land.seed} at ${x}, ${z}`).toBeLessThan(STEEP * 0.75); }
    }
  });
  it('the_valley_opens_to_the_sea_without_a_rise_or_a_tree_between', () => {
    for (const land of lands) {
      let low = Infinity, wet = false; for (let x = -85; x >= -185 && !wet; x -= 3) { const y = land.at(isle.x + x, isle.z + 10); expect(y - low, `seed ${land.seed} at ${x}`).toBeLessThan(0.3); low = Math.min(low, y); wet = y < -0.5; } expect(wet, `seed ${land.seed}`).toBe(true);
      for (const p of camelliaPlants(land.seed, isle, (x, z) => land.at(x, z))) if (p.x < isle.x - 104) expect(Math.abs(p.z - isle.z - 10), `seed ${land.seed} ${p.id}`).toBeGreaterThan(beach.open - 3);
    }
  });
  it('a_small_spring_below_the_terraces_can_be_reached_from_the_path', () => {
    const { well } = CAMELLIA, X = isle.x + well.x, Z = isle.z + well.z;
    for (const land of lands) {
      const l = land.lakeAt(X, Z)!; expect(l, `seed ${land.seed}`).toBeTruthy(); expect(l.ice).toBe(false); expect(l.hot).toBeFalsy(); expect(land.depth(X, Z, 0)).toBeGreaterThan(0.35); expect(land.depth(X, Z, 0), 'nothing can be fished here').toBeLessThanOrEqual(0.4);
      let wide = 0; while (land.at(X, Z - wide) < l.y) wide += 0.1; expect(wide, `seed ${land.seed}`).toBeGreaterThan(1.4); expect(wide, `seed ${land.seed}`).toBeLessThan(2.8);
      // From its edge to the path, down in the valley, nothing is steep and nothing stands in the way.
      for (let z = Z - 2; z > isle.z + 6; z -= 1) expect(land.slope(X, z), `seed ${land.seed}`).toBeLessThan(STEEP * 0.75);
      for (const p of camelliaPlants(land.seed, isle, (x, z) => land.at(x, z))) expect(Math.hypot(p.x - X, p.z - Z), p.id).toBeGreaterThan(well.r);
    }
  });
  it('the_terraces_lie_level_one_above_the_other', () => {
    for (const land of lands) for (const p of plots) {
      expect(land.at(isle.x + p.x, isle.z + p.z), `seed ${land.seed}`).toBeCloseTo(p.y, 0);
      for (let u = -p.l + 2; u <= p.l - 2; u += 2) for (let v = -4; v <= 4; v += 2) expect(land.slope(isle.x + p.x + u, isle.z + p.z + v), `seed ${land.seed} at ${u}, ${v}`).toBeLessThan(0.25);
    }
    expect(plots[0]!.y - plots[1]!.y).toBeGreaterThan(1);
  });
  it('the_bamboo_stands_high_over_the_valley', () => { for (const land of lands) expect(land.at(isle.x + ridge.line[1]![0], isle.z + ridge.line[1]![1]) - land.at(isle.x + valley.line[1]![0], isle.z + valley.line[1]![1])).toBeGreaterThan(8); });
  it('every_spot_has_its_name', () => { expect(spot(-20, 15)).toBe('valley'); expect(spot(0, -66)).toBe('bamboo'); expect(spot(25, -58)).toBe('path'); expect(spot(68, -8)).toBe('orchard'); expect(spot(0, 90)).toBeNull(); });
  it('the_woods_are_thick_and_the_path_stays_open', () => {
    for (const land of lands) {
      const all = camelliaPlants(land.seed, isle, (x, z) => land.at(x, z)), n = (k: string) => all.filter((p) => p.kind === k).length;
      expect(n('bamboo')).toBeGreaterThan(500); expect(n('camellia')).toBeGreaterThan(130); expect(n('yuzu')).toBe(CAMELLIA.citrons.length); expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
      for (let i = 1; i < path.line.length; i++) for (const q of [0, 0.25, 0.5, 0.75]) { const x = isle.x + path.line[i - 1]![0] * (1 - q) + path.line[i]![0] * q, z = isle.z + path.line[i - 1]![1] * (1 - q) + path.line[i]![1] * q; for (const p of all) expect(Math.hypot(p.x - x, p.z - z), `${p.id} stands on the path`).toBeGreaterThan(0.9); }
    }
    expect(camelliaPlants(7, isle, (x, z) => lands[4]!.at(x, z))).toEqual(camelliaPlants(7, isle, (x, z) => lands[4]!.at(x, z)));
  });
  it('leaves_lie_under_bamboo_flowers_in_the_valley_and_the_path_is_bare', () => {
    const floor = (x: number, z: number) => camelliaFloor(isle, isle.x + x, isle.z + z);
    expect(floor(0, -66)).toMatchObject({ leaves: 1, flowers: 0 }); expect(floor(-20, 15)).toMatchObject({ leaves: 0, flowers: 1, worn: 0 });
    expect(floor(25, -58).worn).toBe(1); expect(floor(68, -8).flowers).toBe(0); expect(floor(0, 90)).toEqual({ leaves: 0, flowers: 0, worn: 0 }); expect(floor(400, 0)).toEqual({ leaves: 0, flowers: 0, worn: 0 });
  });
  it('camellias_drop_through_the_winter_and_are_gone_in_late_spring', () => {
    const days = Array.from({ length: SEASON.year }, (_, d) => camelliaFall((d + 0.5) * 24)), peak = Math.max(...days);
    expect(peak).toBe(1); expect(days[20]).toBe(0); expect(days[35]).toBe(0); // summer and autumn
    // Once the year has turned it never grows again before the next winter: the winter runs into spring without a step.
    const from = days.indexOf(peak); for (let d = from + 1; d < 40; d++) expect(days[d]! - days[d - 1]!, `day ${d}`).toBeLessThanOrEqual(0);
  });
  it('a_broken_wall_holds_each_terrace_and_leaves_a_gate', () => {
    for (const land of lands) {
      const all = camelliaPlants(land.seed, isle, (x, z) => land.at(x, z)), walls = all.filter((p) => p.kind === 'drywall');
      plots.forEach((q, p) => {
        const mine = walls.filter((w) => w.id.startsWith(`isle_w${p}.`)), gate = isle.x + q.x + CAMELLIA.walls.gate[p]!; expect(mine.length).toBeGreaterThan(5);
        for (const w of mine) { expect(Math.abs(w.x - gate)).toBeGreaterThan(1.7); expect(land.at(w.x, w.z), `seed ${land.seed}`).toBeGreaterThan(3); }
      });
      // No tree stands in a wall, and the way through the lower terrace meets none.
      for (const w of walls) { for (const t of all) if (t.kind === 'yuzu') expect(Math.hypot(t.x - w.x, t.z - w.z)).toBeGreaterThan(2); expect(spot(w.x - isle.x, w.z - isle.z)).not.toBe('path'); }
    }
  });
  it('dry_grass_has_taken_the_terraces_but_not_the_path', () => { const wild = (x: number, z: number) => camelliaWild(null, isle, isle.x + x, isle.z + z); expect(wild(68, -8)).toBeGreaterThan(0.2); expect(wild(68, 8)).toBe(0); expect(wild(0, 10)).toBe(0); });
});
