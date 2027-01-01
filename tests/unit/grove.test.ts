// The looks of the trees of the south: every plant can be drawn, what it wears in a season fits it, and a wood of it stays affordable.
import { expect, it } from 'vitest';
import { GATHERED } from '../../src/client/gfx/gathered.ts';
import { MODELS } from '../../src/client/gfx/models.ts';
import '../../src/client/gfx/works.ts';
import { PROPS } from '../../src/sim/data.ts';

const triangles = (g: { attributes: Record<string, { count: number }> }) => g.attributes.position!.count / 3;
it('test_every_plant_has_a_model', () => { for (const k in PROPS) expect(MODELS[k], k).toBeDefined(); });
it('test_what_a_plant_wears_has_as_many_variants_as_the_plant', () => {
  for (const [k, m] of Object.entries(MODELS)) if (m.dress) { const d = MODELS[m.dress.k]!; expect(d, k).toBeDefined(); expect(d.n ?? 1, k).toBe(m.n ?? 1); }
});
it('test_no_corner_of_the_new_trees_is_lost', () => {
  for (const k of ['bamboo', 'bamboo_stump', 'shoots', 'camellia', 'blooms', 'oak', 'kudzu']) for (const make of [MODELS[k]!.make, MODELS[k]!.far]) for (const seed of [5, 22, 39]) if (make) expect((make(seed).geo().attributes.position!.array as Float32Array).every(Number.isFinite), `${k} ${seed}`).toBe(true);
});
it('test_bamboo_is_light_from_afar', () => { const m = MODELS.bamboo!; for (const seed of [5, 22, 39]) { expect(triangles(m.make(seed).geo() as never)).toBeLessThan(6500); expect(triangles(m.far!(seed).geo() as never)).toBeLessThan(400); } });
it('test_flowers_sit_in_the_crown_of_their_own_tree', () => {
  for (const seed of [5, 22, 39]) { const tree = MODELS.camellia!.make(seed).geo(), red = MODELS.blooms!.make(seed).geo(); tree.computeBoundingBox(); red.computeBoundingBox(); const box = tree.boundingBox!.clone().expandByScalar(0.1); expect(box.containsBox(red.boundingBox!), `seed ${seed}`).toBe(true); }
});
it('test_every_corner_has_a_direction', () => {
  const lost = (g: { attributes: Record<string, { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number }> }) => { const n = g.attributes.normal!; let k = 0; for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.01)) k++; return k; };
  for (const k of ['bamboo', 'bamboo_stump', 'shoots', 'camellia', 'blooms', 'oak', 'acorns', 'kudzu', 'kudzu_blooms']) for (const make of [MODELS[k]!.make, MODELS[k]!.far]) for (const seed of [5, 22, 39]) if (make) expect(lost(make(seed).geo() as never), `${k} ${seed}`).toBe(0);
  for (const [k, make] of Object.entries(GATHERED)) expect(lost(make().geo() as never), k).toBe(0);
});
it('test_oak_and_kudzu_stay_affordable', () => { for (const seed of [5, 22, 39]) for (const [k, near, far] of [['oak', 6500, 1300], ['kudzu', 2000, 400]] as const) { expect(triangles(MODELS[k]!.make(seed).geo() as never), k).toBeLessThan(near); expect(triangles(MODELS[k]!.far!(seed).geo() as never), k).toBeLessThan(far); } });
