// The isles about the main island since lay 4: eight of them, apart from it, one more than today reached on foot.
import { describe, expect, it } from 'vitest';
import { islesOf, LAY } from '../../src/sim/data.ts';
import { Land, SIZE } from '../../src/sim/land.ts';

const S = 8, N = SIZE / S, half = SIZE / 2, cell = (x: number, z: number) => Math.floor((z + half) / S) * N + Math.floor((x + half) / S);
/** Every spot reached from here without going below this height. */
function reach(high: Float32Array, x: number, z: number, above: number): Set<number> {
  const first = cell(x, z), seen = new Set([first]), todo = [first];
  while (todo.length) { const k = todo.pop()!, i = k % N; for (const q of [i ? k - 1 : -1, i < N - 1 ? k + 1 : -1, k - N, k + N]) if (q >= 0 && q < N * N && !seen.has(q) && high[q]! > above) { seen.add(q); todo.push(q); } }
  return seen;
}

describe.each([1, 9, 19, 500])('the isles of island %i', (seed) => {
  const l = new Land(seed), high = Float32Array.from({ length: N * N }, (_, k) => l.at((k % N + 0.5) * S - half, (Math.floor(k / N) + 0.5) * S - half)), isles = islesOf(LAY);
  const home = (above: number) => reach(high, l.start.x, l.start.z, above), ha = (s: Set<number>) => s.size * S * S / 1e4;
  it('there_are_eight_and_each_is_an_island_of_its_own', () => { const main = home(0); expect(isles).toHaveLength(8); for (const o of isles) { expect(l.at(o.x, o.z), o.id).toBeGreaterThan(1); expect(main.has(cell(o.x, o.z)), o.id).toBe(false); expect(l.regionAt(o.x, o.z).id).toBe(o.region ?? o.id); } });
  it('the_old_farm_and_the_new_isles_have_room', () => { const size = (id: string) => { const o = isles.find((q) => q.id === id)!; return ha(reach(high, o.x, o.z, 0)); }; expect(size('fallow')).toBeGreaterThan(10); expect(size('resort')).toBeGreaterThan(8.5); expect(size('village')).toBeGreaterThan(8); expect(size('camellia')).toBeGreaterThan(5.5); });
  it('low_water_opens_the_way_to_the_village_and_no_tide_the_way_to_the_others', () => { const low = home(-0.7), great = home(-4.6); for (const o of isles) { expect(low.has(cell(o.x, o.z)), o.id).toBe(!!o.bar); if (o.moat) expect(great.has(cell(o.x, o.z)), o.id).toBe(false); } });
});
