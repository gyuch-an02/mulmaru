import { describe, expect, it } from 'vitest';
import { Land } from '../../src/sim/land.ts';
import { World } from '../../src/sim/sim.ts';
import { rng } from '../../src/sim/rng.ts';
import { FERMENT, RECIPES } from '../../src/sim/data.ts';
import { CAPE, ISLES, PROPS } from '../../src/sim/data.ts';
import { CAMELLIA } from '../../src/sim/camellia-isle.ts';
import { basalt, drywall, fallen, yuzu } from '../../src/client/gfx/camellia.ts';
import { camellia } from '../../src/client/gfx/grove.ts';

const O = ISLES.find((o) => o.id === 'camellia')!, count = (l: Land, x = O.x, z = O.z, r = O.r * 1.6) => { const n: Record<string, number> = {}; for (const p of l.propsNear(x, z, r)) n[p.kind] = (n[p.kind] ?? 0) + 1; return n; };
describe('the black rock and the walls of the camellia isle', () => {
  it('the_cape_of_the_main_island_keeps_its_own_plants', () => { const n = count(new Land(7), 680, 380, 250); for (const k of ['camellia', 'yuzu', 'palm', 'basalt', 'drywall']) expect(n[k], k).toBeUndefined(); });
  it('the_isle_has_camellias_and_its_old_citrons', () => { const n = count(new Land(7)); expect(n.camellia).toBeGreaterThan(100); expect(n.yuzu).toBe(CAMELLIA.citrons.length); });
  it('an_old_save_comes_back_as_an_old_island', () => { const w = new World(7, 'normal', rng(1)), s = JSON.parse(w.save()); s.lay = 3; expect(World.load(JSON.stringify(s)).land.regions.find((r) => r.id === 'palm')!.name).toBe('야자 곶'); });
  it('yuzu_and_camellia_ripen_into_a_preserve_and_a_tea', () => { expect(RECIPES.find((r) => r.out === 'yuzu_r')!.in).toEqual({ yuzu: 3, camellia: 8 }); expect(FERMENT.yuzu_r!.to).toBe('yuzu_c'); expect(RECIPES.find((r) => r.out === 'yuzu_tea')!.in.yuzu_c).toBe(1); });
  it('the_cove_where_one_lands_is_free_of_rock', () => { for (const s of [1, 7, 42]) expect(new Land(s).propsNear(O.x + CAPE.cove[0], O.z + CAPE.cove[1], CAPE.cove[2]).some((p) => p.kind === 'basalt')).toBe(false); });
  it.each([1, 7, 42, 2026])('island_%i_has_reefs_and_walls_that_shut_nobody_in', (seed) => {
    const l = new Land(seed), n = count(l); expect(n.basalt).toBeGreaterThan(100); expect(n.drywall).toBeGreaterThan(40); 
    // Every step of a metre that a body fits on, reached from the widest open part.
    const W = 480, H = 480, x0 = O.x - 240, z0 = O.z - 240, full = new Uint8Array(W * H), wet = (x: number, z: number) => l.at(x, z) < -0.8; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (wet(x0 + i, z0 + j)) full[j * W + i] = 2;
    for (const p of l.propsNear(x0 + W / 2, z0 + H / 2, 300)) { const r = PROPS[p.kind]!.r * p.s; if (!r) continue; const R = r + 0.3; for (let j = Math.ceil(p.z - z0 - R); j <= p.z - z0 + R; j++) for (let i = Math.ceil(p.x - x0 - R); i <= p.x - x0 + R; i++) if (i >= 0 && j >= 0 && i < W && j < H && Math.hypot(i + x0 - p.x, j + z0 - p.z) < R) full[j * W + i] = 1; }
    const got = new Uint8Array(W * H), todo: number[] = []; for (let k = 0; k < W * H; k++) if (full[k] === 2) { got[k] = 1; todo.push(k); } while (todo.length) { const k = todo.pop()!, i = k % W; for (const q of [i ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W]) if (q >= 0 && q < W * H && !got[q] && full[q] !== 1) { got[q] = 1; todo.push(q); } }
    let free = 0, shut = 0; for (let k = 0; k < W * H; k++) if (!full[k]) { free++; if (!got[k]) shut++; } expect(shut / free).toBeLessThan(0.004);
  });
  it('a_tree_is_not_too_heavy', () => { for (const f of [camellia, yuzu]) for (const s of [3, 16, 29]) { expect(f(s).geo().attributes.position!.count / 3).toBeLessThan(12500); expect(f(s, true).geo().attributes.position!.count / 3).toBeLessThan(1500); } expect(fallen(3).geo().attributes.position!.count / 3).toBeLessThan(120); expect(basalt(3).geo().attributes.position!.count / 3).toBeLessThan(6500); expect(drywall(3).geo().attributes.position!.count / 3).toBeLessThan(7500); });
});
