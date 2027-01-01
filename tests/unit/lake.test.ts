import { expect, it } from 'vitest';
import { landOf } from '../../src/sim/land.ts';

const SEEDS = [1, 7, 42], STEP = 1;
it('test_lake_water_ends_at_a_bank_and_never_stands_over_lower_ground', () => {
  const hung: string[] = []; for (const seed of SEEDS) { const land = landOf(seed); for (const l of land.lakes) { const R = Math.ceil(l.r * 1.5), wet = (x: number, z: number) => { const q = land.lakeAt(x, z); return !!q && !q.flow; }; let over = 0;
    for (let i = -R; i <= R; i += STEP) for (let j = -R; j <= R; j += STEP) { const x = l.x + i, z = l.z + j; if (!wet(x, z)) continue; for (const [a, b] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]] as const) if (!wet(x + a, z + b) && land.at(x + a, z + b) < l.y - 0.05) over++; }
    if (over) hung.push(`${seed}: ${Math.round(l.x)}, ${Math.round(l.z)} (${over})`); } } expect(hung).toEqual([]);
});
it('test_every_lake_still_holds_water_to_drink_and_fish_in', () => { for (const seed of SEEDS) { expect(landOf(seed).lakes.length).toBeGreaterThan(10); for (const l of landOf(seed).lakes) { /* a bowl is a small spring, only there to drink from: camellia-isle.test.ts */ if (landOf(seed).bowls.some((b) => b.x === l.x && b.z === l.z)) continue; let area = 0; for (let i = -40; i <= 40; i += 2) for (let j = -40; j <= 40; j += 2) if (l.y - landOf(seed).at(l.x + i, l.z + j) > 0.6 && landOf(seed).lakeAt(l.x + i, l.z + j)) area += 4; /* the spring of the pine cape is only there to drink from, and the one of the resort isle to bathe in */ const q = landOf(seed).seep, h = landOf(seed).places.find((p) => p.id === 'spring'), least = q && Math.hypot(q.x - l.x, q.z - l.z) < 1 ? 24 : h && Math.hypot(h.x - l.x, h.z - l.z) < 1 ? 120 : 150; expect(area, `${seed}: ${l.x}, ${l.z}`).toBeGreaterThan(least); } } });
