// Looks of the camellia isle that come and go: the fruit on its citrons in late autumn, and the blossoms the sea carries away.
import { CAMELLIA } from '../../sim/camellia-isle.ts';
import { blossom, petals, yuzuFruit } from './camellia.ts';
import { MODELS, type Model } from './models.ts';
import { Build, rockGeo, rockShade, vec, type V3 } from './shape.ts';

const WELL = CAMELLIA.well, LAVA = ['#4f4a47', '#5b5551', '#464240'];
/** The rocks around the spring, the flat one to kneel on, and the pebbles of its bed with pale sand where the water wells up. The origin lies on the water. */
function wellRocks(seed: number): Build {
  const b = new Build(seed), r = b.r, pits = (x: number, y: number, z: number) => rockShade(x, y, z) * (0.82 + 0.3 * Math.abs(Math.sin(x * 9 + z * 5) * Math.sin(y * 11 - x * 4) * Math.cos(z * 10 + y * 3))), rock = (x: number, y: number, z: number, s: V3, n: number, turn = r() * 6) => b.add(rockGeo(n, 0.85, 8, 4), LAVA[n % 3]!, { p: [x, y, z], s, r: [(r() - 0.5) * 0.2, turn, (r() - 0.5) * 0.2], shade: pits, vary: 0.06 });
  WELL.rocks.forEach(([a, d, w], i) => { const x = Math.sin(a) * d, z = Math.cos(a) * d; rock(x, 0.12 + w * 0.16, z, [w, w * 0.78, w * 0.85], 20 + i); /* small ones lie in the gaps and at the water */ for (let k = 0; k < 4; k++) { const c = a + 0.1 + k * 0.1 + r() * 0.1, e = 2.08 + (k % 2) * 0.24 + r() * 0.12, q = 0.16 + r() * 0.13; rock(Math.sin(c) * e, 0.02 + (k % 2) * 0.08, Math.cos(c) * e, [q, q * 0.75, q * 0.9], 50 + i * 3 + k); } });
  const [a, d, w] = WELL.slab; rock(Math.sin(a) * d, 0.2, Math.cos(a) * d, [w, 0.24, 0.48], 11, 0.08);
  for (let i = 0; i < 420; i++) { const c = r() * 6.283, e = 2.45 * Math.sqrt(r()), t = Math.max(0, Math.min(1, (WELL.r - e) / (WELL.r * 0.8))), y = WELL.down - WELL.deep * t * t * (3 - 2 * t), q = e < 0.6 ? 0.03 + r() * 0.03 : 0.05 + r() * r() * 0.13; b.ball(q, e < 0.6 ? '#c2b596' : ['#6b6555', '#4f4b42', '#8a7f68', '#3f3d38', '#5d5a4c'][i % 5]!, { p: [Math.sin(c) * e, y + 0.02, Math.cos(c) * e], s: [1.1 + r() * 0.5, 0.5, 1], r: [0, r() * 6, 0], vary: 0.12 }); }
  return b;
}
/** Ferns between the rocks: fronds that bend over, with a row of leaflets on each side. */
function wellFerns(seed: number): Build {
  const b = new Build(seed), r = b.r; for (const [a, d, k] of [[0.36, 3.25, 1], [-0.68, 3.3, 0.9], [1.38, 3.2, 0.75], [-1.75, 3.25, 0.7], [-0.12, 3.6, 0.8]] as const) for (let i = 0; i < 9; i++) {
    const t = i / 9 * 6.283 + r() * 0.4, L = (0.85 + r() * 0.3) * k, x = Math.sin(a) * d, z = Math.cos(a) * d, ux = Math.cos(t), uz = Math.sin(t), at = (q: number): V3 => [x + ux * L * q, WELL.down + L * (1.25 * q - 1.05 * q * q), z + uz * L * q], P: number[] = [], N: number[] = []; b.limb([at(0), at(0.5), at(1)], 0.006, 0.002, '#4d5a2c', { sides: 3, seg: 5 });
    for (let j = 1; j < 15; j++) { const q = j / 15, p = at(q), w = L * 0.3 * Math.sin(Math.PI * Math.min(1, 0.16 + q * 0.84)) ** 0.8; for (const s of [-1, 1]) { const e: V3 = [p[0] + (-uz * s + ux * 0.35) * w, p[1] - w * 0.22, p[2] + (ux * s + uz * 0.35) * w], g = L * 0.024; P.push(p[0] - ux * g, p[1], p[2] - uz * g, ...e, p[0] + ux * g, p[1], p[2] + uz * g); for (let m = 0; m < 3; m++) N.push(ux * 0.3, 0.95, uz * 0.3); } } b.tris(P, N, r() < 0.3 ? '#66803a' : '#4c6b2c', { vary: 0.14 });
  } return b;
}
/** Camellias that have dropped into the water whole. */
function wellBlooms(seed: number): Build { const b = new Build(seed), r = b.r; for (const [x, z] of [[-1.1, 0.5], [0.5, 1.15], [1.3, 0.1], [0.2, -1.2], [0.42, -1.1], [-0.9, -1.0]] as const) blossom(b, [x, 0.03, z], vec((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3), 0.095 + r() * 0.02); return b; }

export const ISLE_THINGS: Record<string, Model> = {
  yuzu_fruit: { make: (s) => yuzuFruit(s), far: (s) => yuzuFruit(s, true), n: 2, mat: { both: true, leaf: true, snow: 0.3, rough: 0.65 } },
  petals: { make: petals, n: 3, mat: { both: true, snow: 0, rough: 0.55 }, cast: false },
  well_rocks: { make: wellRocks, mat: { grain: 2, rough: 0.95, moss: 0.4 } }, well_ferns: { make: wellFerns, mat: { both: true, snow: 0.3 } }, well_blooms: { make: wellBlooms, mat: { both: true, snow: 0, rough: 0.55 }, cast: false },
};
Object.assign(MODELS, ISLE_THINGS);
/* `ripe`: only while its fruit can be picked, and gone with it */ MODELS.yuzu!.dress = { k: 'yuzu_fruit', in: ['ripe'], till: true };
