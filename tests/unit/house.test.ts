// A house someone builds stands on level ground, and only on the island it was built on.
import { expect, it } from 'vitest';
import { landOf } from '../../src/sim/land.ts';
import { World } from '../../src/sim/sim.ts';

const wild = landOf(7), corners = (at: (x: number, z: number) => number, x: number, z: number) => [[-2.2, -1.8], [2.2, -1.8], [-2.2, 1.8], [2.2, 1.8], [0, 0]].map(([a, b]) => at(x + a!, z + b!)), spread = (l: number[]) => Math.max(...l) - Math.min(...l);
/** The steepest ground near the start that a house may be built on. */
const site = (w: World) => { let best = { x: 0, z: 0, s: 0 }; for (let x = -200; x < 200; x += 5) for (let z = 400; z < 700; z += 5) { const s = spread(corners((a, b) => wild.at(a, b), x, z)); if (s > best.s && w.canBuild('hut', x, z)) best = { x, z, s }; } return best; };
it('test_the_ground_in_a_house_is_level_and_comes_back_when_it_is_gone', () => {
  const w = new World(7, 'normal'), { x, z, s } = site(w), now = () => corners((a, b) => w.land.at(a, b), x, z); expect(s).toBeGreaterThan(0.8); const o = w.put({ k: 'hut', x, z, ry: 0 }); expect(spread(now())).toBeLessThan(1e-6);
  expect(spread(corners((a, b) => wild.at(a, b), x, z))).toBe(s); expect(w.land.at(x + 9, z)).toBe(wild.at(x + 9, z)); const again = World.load(w.save()); expect(spread(corners((a, b) => again.land.at(a, b), x, z))).toBeLessThan(1e-6); w.remove(o.id); expect(spread(now())).toBe(s);
});
