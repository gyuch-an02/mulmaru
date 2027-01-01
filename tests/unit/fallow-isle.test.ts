// The old farm isle since lay 4: fresh water, fields and a hill, and no more crops to take than the small isle had.
import { describe, expect, it } from 'vitest';
import { FALLOW, spotOfFallow } from '../../src/sim/fallow.ts';
import { landOf } from '../../src/sim/land.ts';

describe.each([1, 9, 19, 500])('the farm isle of island %i', (seed) => {
  const l = landOf(seed), o = l.isles.find((q) => q.id === 'fallow')!, { fields, half, pond, hill, orchard } = FALLOW;
  it('has_a_pond_of_fresh_water_above_every_tide', () => { const q = l.lakeAt(o.x + pond.x, o.z + pond.z); expect(q?.y).toBeGreaterThan(1.6); expect(q!.ice).toBe(false); expect(l.depth(o.x + pond.x, o.z + pond.z, 0)).toBeGreaterThan(0.6); });
  it('has_level_dry_fields', () => { for (const f of fields) for (const a of [-0.8, 0, 0.8]) for (const b of [-0.8, 0, 0.8]) { const x = o.x + f.x + a * half[0], z = o.z + f.z + b * half[1]; expect(l.at(x, z)).toBeGreaterThan(2.2); expect(l.slope(x, z)).toBeLessThan(0.2); expect(l.lakeAt(x, z)).toBeNull(); } });
  it('has_a_hill_to_look_out_from', () => { expect(l.at(o.x + hill.x, o.z + hill.z)).toBeGreaterThan(l.places.find((p) => p.id === 'farm')!.y + 8); });
  it('grows_crops_only_where_they_were_planted_and_about_as_many_as_before', () => {
    const all = l.propsNear(o.x, o.z, o.r * 1.7).filter((p) => l.regionAt(p.x, p.z).id === 'fallow'), of = (k: string) => all.filter((p) => p.kind === k); expect(spotOfFallow(o, o.x + orchard.x, o.z + orchard.z)).toBe('orchard');
    for (const p of [...of('cabbage'), ...of('flax'), ...of('mosip')]) expect(spotOfFallow(o, p.x, p.z), p.kind).toBe('field'); for (const p of of('apple')) expect(spotOfFallow(o, p.x, p.z)).toBe('orchard');
    for (const [k, least, most] of [['cabbage', 30, 75], ['flax', 30, 75], ['mosip', 10, 45], ['apple', 10, 45], ['persimmon', 4, 35]] as const) { expect(of(k).length, k).toBeGreaterThanOrEqual(least); expect(of(k).length, k).toBeLessThanOrEqual(most); }
  });
});
