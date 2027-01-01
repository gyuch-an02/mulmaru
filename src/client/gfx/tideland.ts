// What the tide hides: the cave in the cliff of the isle of the nests, the pools it leaves, mussels, sea tangle, and the
// frames of an old ship in the sand by the reef. Each is modelled around the origin, +y up; the cave stands on its floor
// with its mouth at +z. Where they are is in sim/tideland.ts.
import { lerp, noise2, step } from '../../sim/rng.ts';
import { GROTTO } from '../../sim/tideland.ts';
import { MODELS, type Model } from './models.ts';
import { Build, rockGeo, rockShade, STUFF, THREE, type PaintOpts, type V3 } from './shape.ts';

const { w: W, d: D, door: DOOR } = GROTTO, blot = noise2(431), /** the highest water, over the floor */ BRIM = 1.45 - GROTTO.floor;
const STONE = '#8d877d', WET = '#33322f', CRUST = '#d8d2c2', WEED = '#4b4a26', SHELL = ['#1f2530', '#2a3040', '#191d26'];
/** Colours the last rock by the sea: dark and weedy below the highest water, with a crust of barnacles along that line, pale and dry above. `up` is how high the rock stands over the floor. */
function tidal(b: Build, back = 1): Build {
  const c = [STONE, WET, CRUST, WEED].map((q) => new THREE.Color(q)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color], out = new THREE.Color();
  return b.tone((_, [x, y, z]) => { const n = blot.fbm(x * 0.9 + y * 0.5, z * 0.9 - y * 0.3, 3), line = BRIM + n * 0.34, k = 0.78 + 0.26 * step(-0.5, 4, y) + blot.fbm(x * 2.3, z * 2.3 + y * 2, 2) * 0.2; out.copy(c[0]).lerp(c[1], step(line + 0.1, line - 0.16, y)); if (y < line - 0.3) out.lerp(c[3], 0.55 * step(0.05, 0.45, blot.fbm(x * 1.4 + 70, z * 1.4 + y, 2))); out.lerp(c[2], 0.95 * step(0.42, 0.08, Math.abs(y - line + 0.1)) * step(-0.45, 0.2, blot.n(x * 5, z * 5 + y * 4) + 0.15)); return [out.r * k, out.g * k, out.b * k]; }, back);
}
/** A rock of the cave, tall rather than round. */
const crag = (b: Build, [x, y, z]: V3, s: V3, n: number) => tidal(b.add(rockGeo(n, 0.95, 13, 5), STONE, { p: [x, y, z], s, r: [(b.r() - 0.5) * 0.3, b.r() * 6.28, (b.r() - 0.5) * 0.3] }));
/** Walks along the walls of the cave, the gap of the mouth left out. */
function around(every: number, out: number, f: (x: number, z: number, i: number) => void): void {
  const w = W + out, d = D + out, legs: [number, number, number, number][] = [[-DOOR - 1.3, d, -w, d], [-w, d, -w, -d], [-w, -d, w, -d], [w, -d, w, d], [w, d, DOOR + 1.3, d]]; let i = 0;
  for (const [a, b, c, e] of legs) { const n = Math.max(1, Math.round(Math.hypot(c - a, e - b) / every)); for (let k = 0; k < n; k++) f(lerp(a, c, (k + 0.5) / n), lerp(b, e, (k + 0.5) / n), i++); }
}
/** The walls as far up as they stay when somebody is inside, with a low front one sees over. */
function grotto(seed: number): Build {
  const b = new Build(seed), r = b.r; around(1.7, 1.35, (x, z, i) => { const back = step(D, -D, z), h = 1.5 + back * 1.1 + r() * 0.35; crag(b, [x + (r() - 0.5) * 0.4, h * 0.42, z + (r() - 0.5) * 0.4], [1.45 + r() * 0.35, h, 1.45 + r() * 0.35], seed * 7 + i); });
  around(1.9, 2.9, (x, z, i) => crag(b, [x, 1.1, z], [1.6, 2.1 + r() * 0.5 + step(D, -D, z), 1.6], seed * 7 + 60 + i));
  /* boulders along the foot of the walls and at the edge of the dry shelf */ for (let i = 0; i < 26; i++) { const s = r() < 0.5 ? -1 : 1, z = lerp(D, -2, r()), k = 0.16 + r() * 0.3; tidal(b.add(rockGeo(i + 11, 0.7, 9, 3), STONE, { p: [s * (W - 0.1 - r() * 0.8), 0.06, z], s: k, r: [0, r() * 6, 0] })); }
  /* the shelf: broad worn slabs half sunk in the slope, crowded at its sides and open in its middle */ for (let i = 0; i < 30; i++) { const z = lerp(-1.4, -D + 0.4, r()), side = r() < 0.62, x = (side ? (r() < 0.5 ? -1 : 1) * (2.6 + r() * 2.8) : (r() - 0.5) * 5), y = z > -4 ? lerp(0.35, 1.5, (-1 - z) / 3) : z > -7 ? lerp(1.5, 2.35, (-4 - z) / 3) : 2.5, k = side ? 0.7 + r() * 0.6 : 0.55 + r() * 0.4; tidal(b.add(rockGeo(i + 70, 0.6, 11, 4), STONE, { p: [x, y - (side ? 0.1 : 0.2), z], s: [k * 1.25, side ? 0.34 : 0.27, k], r: [0.22, r() * 6.28, 0] })); }
  /* a log the sea left on the dry shelf */ b.limb([[-2.6, 2.62, -6.4], [-1.2, 2.7, -6.7], [0.4, 2.72, -6.5], [1.5, 2.66, -6.9]], 0.19, 0.12, '#9a8f7e', { sides: 9, seg: 10, of: STUFF.log, end: '#b7ab95' });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) tidal(b.add(rockGeo(i + 40, 0.72, 9, 3), STONE, { p: [s * (DOOR + 1 + i * 1.5 + r()), 0.05, D + 3.6 + r() * 2.5], s: 0.45 + r() * 0.5, r: [0, r() * 6, 0] }));
  return b;
}
/** The cliff over it, lifted away when somebody is inside. */
function grottoRoof(seed: number): Build {
  const b = new Build(seed + 3), r = b.r; around(2.1, 1.7, (x, z, i) => crag(b, [x, 3 + r() * 0.3, z], [1.8 + r() * 0.4, 1.8 + r() * 0.5, 1.8 + r() * 0.4], seed * 5 + 200 + i));
  for (let z = -D; z <= D + 0.5; z += 2.7) for (let x = -W; x <= W; x += 2.8) crag(b, [x + (r() - 0.5), 3.9 + 0.5 * step(D, -D, z) + r() * 0.3, z + (r() - 0.5)], [2.5, 1.25 + r() * 0.35, 2.4], seed * 5 + 260 + Math.round(x * 7 + z));
  /* the brow over the mouth */ for (const [x, y, s] of [[-2.1, 2.75, 1.5], [0, 3.05, 1.7], [2.1, 2.8, 1.5]] as const) crag(b, [x, y, D + 1.5], [s * 1.1, 0.95, 1.4], seed + 300 + Math.round(x)); b.box(DOOR * 2 + 2.4, 3, 0.1, '#080908', { p: [0, 1.4, D + 0.2], round: 0.02 });
  /* weed that hangs from the brow */ for (let i = 0; i < 34; i++) { const x = (r() - 0.5) * 5, y = 2.2 + r() * 0.35; b.limb([[x, y, D + 2.55], [x + (r() - 0.5) * 0.1, y - 0.35, D + 2.75], [x + (r() - 0.5) * 0.2, y - 0.6 - r() * 0.5, D + 2.72]], 0.045, 0.012, i % 3 ? '#5b5526' : '#47491f', { sides: 5, seg: 4, w: 0.25 }); } return b;
}
/** A pool between rocks with a fish left in it. */
const rockpool = (fish: boolean) => (seed: number): Build => {
  const b = new Build(seed), r = b.r, n = 11; b.add(new THREE.CircleGeometry(0.82, 26).rotateX(-Math.PI / 2), '#2f5a58', { p: [0, 0.1, 0], s: [1.15, 1, 0.9], shade: (x, _, z) => 0.72 + 0.4 * step(0.2, 0.9, Math.hypot(x, z)) });
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * 0.3, k = 0.2 + r() * 0.17; b.add(rockGeo(seed * 3 + i, 0.75, 9, 3), i % 4 ? '#4c4a45' : '#605c54', { p: [Math.cos(a) * 1, 0.06, Math.sin(a) * 0.8], s: [k * 1.2, k, k], r: [0, r() * 6, 0], shade: rockShade }); if (i % 3 === 0) for (let j = 0; j < 4; j++) { const q = a + (r() - 0.5) * 0.4; b.limb([[Math.cos(q) * 1, k * 0.8 + 0.05, Math.sin(q) * 0.8], [Math.cos(q) * 1.15, 0.12, Math.sin(q) * 0.94], [Math.cos(q + 0.1) * 1.35, 0.03, Math.sin(q + 0.1) * 1.1]], 0.035, 0.012, '#625a28', { sides: 5, seg: 5 }); } }
  if (fish) for (const [x, z, a] of [[-0.12, 0.05, 0.4], [0.28, -0.22, 2.5]] as const) { const c = Math.cos(a), s = Math.sin(a), at = (t: number, y = 0.125): V3 => [x + c * t, y, z + s * t]; b.limb([at(-0.2), at(-0.06), at(0.14)], 0.02, 0.014, '#9fb0b2', { sides: 7, seg: 8 }); b.ball(0.06, '#a9babc', { p: at(0.02), s: [2.4, 0.5, 0.95], r: [0, -a, 0] }); b.strip([at(-0.19), at(-0.3)], 0.1, 0.008, '#7d9094', new THREE.Vector3(-s, 0, c)); } return b;
};
/** Mussels packed on a slab of rock, points down. */
function mussels(seed: number): Build {
  const b = new Build(seed), r = b.r; b.add(rockGeo(seed + 5, 0.6, 10, 4), '#4b4944', { p: [0, 0.14, 0], s: [0.62, 0.5, 0.46], shade: rockShade });
  for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.9, x = Math.cos(a) * d * 0.55, z = Math.sin(a) * d * 0.4, l = 0.055 + r() * 0.03; b.ball(l, SHELL[i % 3]!, { p: [x, 0.43 - d * d * 0.24, z], s: [0.55, 1.15, 0.85], r: [(r() - 0.5) * 0.9 + z, r() * 6, (r() - 0.5) * 0.9 - x], shade: (_, y) => 0.85 + step(0.34, 0.5, y) * 0.9 }); } return b;
}
/** Broad brown blades of tangle lying as the sea left them. */
function kelp(seed: number): Build {
  const b = new Build(seed), r = b.r, lean = r() * 0.5; for (let i = 0; i < 9; i++) { const a = lean + (r() - 0.5) * 0.9, l = 0.9 + r() * 0.9, x = (r() - 0.5) * 0.5, z = (r() - 0.5) * 0.7, c = Math.cos(a), s = Math.sin(a), side = (r() - 0.5) * 0.35, pts = Array.from({ length: 9 }, (_, k): V3 => { const t = k / 8; return [x + c * l * (t - 0.4) - s * side * Math.sin(t * 5), 0.03 + i * 0.008 + 0.035 * Math.abs(Math.sin(t * 11 + i)), z + s * l * (t - 0.4) + c * side * Math.sin(t * 5)]; }); b.strip(pts, 0.13 + r() * 0.07, 0.012, ['#6b5a22', '#574a1e', '#7a6a2c'][i % 3]!, new THREE.Vector3(-s, 0, c), { vary: 0.12 }); }
  b.limb([[-0.5, 0.05, 0], [-0.3, 0.09, 0.05], [0, 0.05, 0.02]], 0.04, 0.025, '#4b3f1c', { sides: 7, seg: 8 }); for (let i = 0; i < 4; i++) b.add(rockGeo(i + 3, 0.6, 7, 2), '#56534c', { p: [(r() - 0.5) * 1.1, 0.02, (r() - 0.5) * 0.8], s: 0.08 + r() * 0.1, shade: rockShade }); return b;
}
/** Sand heaped over something, with the end of a plank standing out. */
function sunk(seed: number): Build {
  const b = new Build(seed), r = b.r; b.add(new THREE.LatheGeometry(Array.from({ length: 14 }, (_, i) => new THREE.Vector2(Math.max(0.001, 1.15 * (1 - i / 13)), 0.34 * Math.exp(-(((1 - i / 13) * 2.1) ** 2)) - 0.012)), 30), '#8f8168', { s: [1.15, 1, 0.9], vary: 0.02, shade: (x, _, z) => 0.96 + 0.05 * Math.sin(x * 9 + z * 5) * Math.sin(z * 7) });
  b.box(0.2, 0.75, 0.06, '#4f463b', { p: [0.2, 0.36, 0.02], r: [0.3, 0.5, -0.55], of: STUFF.log, round: 0.01 }); b.limb([[-0.3, 0.1, 0.1], [-0.2, 0.2, 0.16], [-0.1, 0.13, 0.25]], 0.03, 0.03, '#6b3f26', { sides: 7, seg: 8 }); for (let i = 0; i < 6; i++) b.ball(0.02 + r() * 0.015, '#c9c2b2', { p: [(r() - 0.5) * 1.1, 0.05 + r() * 0.05, (r() - 0.5) * 0.9], s: [1.3, 0.6, 1] }); return b;
}
/** What is left of a wooden ship: one side of its frames standing out of the sand, stumps of the other, and its keel. */
function ribs(seed: number): Build {
  const b = new Build(seed), r = b.r, dark = (_: number, y: number) => 0.7 + 0.35 * step(0.1, 1.5, y), frame = (z: number, s: number, h: number) => { const lean = s * (1.7 - 0.45 * Math.abs(z) / 5), wob = (r() - 0.5) * 0.24; b.limb([[lean * 0.45, -0.3, z], [lean * 0.92, h * 0.35, z + wob * 0.3], [lean * 1.12, h * 0.72, z + wob * 0.7], [lean * 1.08, h, z + wob]], 0.2, 0.12, '#5a5046', { sides: 7, seg: 9, of: STUFF.log, shade: dark, vary: 0.12, end: '#6b6052' }); for (let i = 0; i < 5; i++) b.ball(0.035 + r() * 0.03, '#aaa493', { p: [lean * (0.75 + r() * 0.3), h * 0.15 + r() * h * 0.25, z + 0.12 * (r() < 0.5 ? -1 : 1)], s: [1, 0.8, 1] }); };
  for (let i = 0; i < 9; i++) { const z = -5 + i * 1.22; frame(z, 1, [0.55, 1.15, 1.5, 1.65, 1.2, 1.6, 0.95, 1.4, 1.75][i]!); if ([1, 2, 4, 7].includes(i)) frame(z + 0.1, -1, 0.3 + r() * 0.4); }
  b.box(0.3, 0.3, 10.6, '#4c443b', { p: [0, -0.03, -0.1], of: STUFF.log, round: 0.03, r: [0.01, 0, 0.05], shade: (x, _, z) => 0.85 + 0.15 * Math.sin(z * 3 + x) }); b.limb([[0, -0.1, 5], [0.08, 0.9, 5.7], [0.05, 1.8, 6.2]], 0.24, 0.15, '#5a5046', { sides: 8, seg: 9, of: STUFF.log, end: '#6b6052' });
  for (const [x, z, l, a] of [[0.95, -1.6, 2.6, 0.05], [1.1, 1.9, 1.9, -0.08], [-1.9, 0.6, 1.5, 0.7]] as const) b.box(0.24, 0.06, l, '#62574a', { p: [x, 0.05, z], r: [0.03, a, 0.2], of: STUFF.log, round: 0.01, vary: 0.14 }); return b;
}
/** Low black rocks of the bared bottom, hung with weed. */
function shoal(seed: number): Build {
  const b = new Build(seed), r = b.r; for (let i = 0; i < 9; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 2.6, k = 0.3 + r() * 0.65, x = Math.cos(a) * d * 1.5, z = Math.sin(a) * d; b.add(rockGeo(seed * 11 + i, 0.8, 11, 4), i % 3 ? '#383733' : '#4a4841', { p: [x, 0.02, z], s: [k * 1.3, k * 0.5, k], r: [0, r() * 6.283, 0], shade: rockShade }); for (let j = 0; j < 5; j++) { const q = r() * 6.283, c = Math.cos(q), s = Math.sin(q); b.limb([[x + c * k * 0.5, k * 0.42, z + s * k * 0.4], [x + c * k * 0.95, k * 0.2, z + s * k * 0.74], [x + c * k * 1.12, 0.05, z + s * k * 0.88], [x + c * k * 1.35, 0.015, z + s * k * 1.05]], 0.06, 0.025, j % 2 ? '#4a4322' : '#3c3c1e', { sides: 5, seg: 6 }); } } return b;
}
const rock: PaintOpts = { grain: 2, rough: 0.72, snow: 0 };
export const TIDE_MODELS: Record<string, Model> = {
  grotto: { make: grotto, mat: { ...rock, cut: true } }, grotto_roof: { make: grottoRoof, mat: { ...rock, rough: 0.9, cut: true, both: true, snow: 0.5, moss: 0.35 } },
  rockpool: { make: rockpool(true), n: 3, mat: { snow: 0, rough: 0.35 } }, mussels: { make: mussels, n: 2, mat: { snow: 0, rough: 0.35 } }, kelp: { make: kelp, n: 3, mat: { snow: 0, rough: 0.3 }, cast: false },
  shoal: { make: shoal, n: 3, mat: { snow: 0, rough: 0.55, grain: 2 } }, sunk: { make: sunk, n: 2, mat: { snow: 0, rough: 0.8 } }, old_ribs: { make: ribs, mat: { snow: 0, bark: true, cut: true } },
};
Object.assign(MODELS, TIDE_MODELS);
