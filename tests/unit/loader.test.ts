import { expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { RECIPES } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World } from '../../src/sim/sim.ts';

it('powder_and_rounds_are_made_at_the_ammunition_bench_and_nowhere_else', () => {
  for (const [at, made] of [['bench', false], ['loader', true]] as const) for (const k of ['powder', 'round', 'bullet']) {
    const w = new World(7, 'normal', rng(3)), p = w.join('a', '하나'), i = RECIPES.findIndex((r) => r.out === k); w.mobs.clear(); p.bag.fill(null); for (const [q, n] of Object.entries(RECIPES[i]!.in)) add(p.bag, make(q, n, 0));
    w.put({ k: at, x: p.x + 1, z: p.z, ry: 0 }); w.act(p.id, { c: 'craft', i }); for (let t = 0; t < 20; t += 0.1) w.tick(0.1); expect(count(p.bag, k) > 0, `${k} at ${at}`).toBe(made);
  }
});
