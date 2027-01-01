// Hemp and ramie, and what makes cloth of them: the spinning wheel and the loom.
// Picture to match: design/concepts/hemp-1-loom.jpg.
import { leaf } from './onggi.ts';
import { Build, THREE, vec, type V3 } from './shape.ts';

const TAU = Math.PI * 2, OLD = '#5f4a36', CORD = '#b9a06a', FINGER = [0.25, 1, 0.7, 0], BROAD = [0.35, 0.95, 1, 0.62, 0];
/** Colours of the thread and the cloth of each plant. */
export const WOVEN = { sambe: '#b8975a', mosi: '#ded8c6' } as const;
const wood = (x: number, y: number, z: number) => 0.82 + 0.13 * Math.sin(y * 60 + Math.sin(x * 5) * 2 + z * 21) + 0.1 * Math.sin(z * 47 + x * 31);

/** A clump of hemp, `h` metres high: straight stalks with leaves like spread fingers. `t`: 0 sprouting to 1 ripe. */
export function hemp(b: Build, [x, y, z]: V3, n: number, h: number, wide: number, t = 1) {
  const r = b.r; for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.6, d = Math.sqrt((i + 0.3) / n) * wide, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, H = h * (0.78 + r() * 0.3), lx = Math.cos(a) * H * 0.05, lz = Math.sin(a) * H * 0.05, nodes = Math.round(3 + t * 5);
    b.limb([[px, y - 0.02, pz], [px + lx * 0.4, y + H * 0.5, pz + lz * 0.4], [px + lx, y + H, pz + lz]], 0.005 + t * 0.006, 0.003, t > 0.9 ? '#9aa05a' : '#7d9a4c', { sides: 5, seg: 3, w: 0.4 });
    for (let j = 0; j < nodes; j++) { const q = 0.3 + 0.68 * (j + r() * 0.5) / nodes, e = j * 2.2 + r(), L = (0.08 + t * 0.1) * (1.15 - Math.abs(q - 0.65)), c = Math.cos(e), s = Math.sin(e), p: V3 = [px + lx * q + c * L * 0.45, y + H * q + L * 0.2, pz + lz * q + s * L * 0.45]; b.limb([[px + lx * q, y + H * q, pz + lz * q], p], 0.0025, 0.002, '#86a052', { sides: 3, seg: 1, w: 0.5 });
      for (let f = -2; f <= 2; f++) leaf(b, p, e + f * 0.55, L * (1.15 - Math.abs(f) * 0.22), L * 0.2, ['#6a8f3e', '#5c8238', '#7d9c48'][(i + j) % 3]!, 0.12, FINGER); } } return b;
}
/** A clump of ramie, `h` metres high: broad toothed leaves, white beneath, some turned over by the wind. */
export function ramie(b: Build, [x, y, z]: V3, n: number, h: number, wide: number, t = 1) {
  const r = b.r; for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.5, d = Math.sqrt((i + 0.3) / n) * wide, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, H = h * (0.72 + r() * 0.35), lx = Math.cos(a) * H * 0.16, lz = Math.sin(a) * H * 0.16, nodes = Math.round(3 + t * 5);
    b.limb([[px, y - 0.02, pz], [px + lx * 0.3, y + H * 0.55, pz + lz * 0.3], [px + lx, y + H, pz + lz]], 0.006 + t * 0.005, 0.004, '#8a8a58', { sides: 5, seg: 3, w: 0.35 });
    for (let j = 0; j < nodes; j++) { const q = 0.28 + 0.72 * j / (nodes - 1), e = j * 2.4 + a, L = (0.09 + t * 0.085) * (1.15 - q * 0.35), c = Math.cos(e), s = Math.sin(e), s0: V3 = [px + lx * q, y + H * q, pz + lz * q], p: V3 = [s0[0] + c * L * 0.4, s0[1] + L * 0.25, s0[2] + s * L * 0.4]; b.limb([s0, p], 0.003, 0.0025, '#94955f', { sides: 3, seg: 1, w: 0.4 }); leaf(b, p, e + (r() - 0.5) * 0.4, L, L * 0.86, r() < 0.14 ? '#c9d2bf' : ['#55803f', '#4b7439', '#668f4a'][(i + j) % 3]!, 0.16, BROAD); } } return b;
}
/** Wild hemp and wild ramie. */
export const hempWild = (s: number) => hemp(new Build(s), [0, 0, 0], 10, 1.75, 0.3);
export const ramieWild = (s: number) => ramie(new Build(s), [0, 0, 0], 13, 1.05, 0.34);

/** The spinning wheel: two rims on spokes laced with cord, turning a spindle on the same foot. */
export function mulle(seed: number): Build {
  const b = new Build(seed), hub: V3 = [-0.28, 0.56, 0], R = 0.42, O = { shade: wood, round: 0.014 }, rim = (a: number, z: number): V3 => [hub[0] + Math.cos(a) * R, hub[1] + Math.sin(a) * R, z];
  b.box(1.16, 0.085, 0.13, OLD, { p: [0.08, 0.055, 0], ...O }); b.box(0.13, 0.1, 0.62, OLD, { p: [-0.28, 0.05, 0], ...O }); b.box(0.12, 0.09, 0.42, OLD, { p: [0.56, 0.05, 0], ...O }); for (const s of [-1, 1]) b.box(0.075, 0.6, 0.06, OLD, { p: [-0.28, 0.36, s * 0.17], ...O });
  b.limb([[-0.28, 0.56, -0.22], [-0.28, 0.56, 0.3]], 0.024, 0.024, '#7a6046', { sides: 10, seg: 2 }); b.limb([[-0.28, 0.56, 0.29], [-0.16, 0.5, 0.3]], 0.018, 0.018, '#7a6046', { sides: 8, seg: 2 }); b.limb([[-0.16, 0.5, 0.29], [-0.16, 0.5, 0.4]], 0.02, 0.018, '#8d7152', { sides: 8, seg: 2 }); b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 16), '#6d543c', { p: hub, r: [Math.PI / 2, 0, 0] });
  for (const s of [-1, 1]) { const z = s * 0.085; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + (s > 0 ? TAU / 16 : 0); b.limb([[hub[0], hub[1], z], rim(a, z)], 0.017, 0.012, '#7a6046', { sides: 6, seg: 2 }); } b.limb(Array.from({ length: 33 }, (_, i) => rim(i / 32 * TAU, z)), 0.011, 0.011, '#866a4b', { sides: 6, seg: 48 }); }
  b.limb(Array.from({ length: 33 }, (_, i) => rim(i / 32 * TAU, i % 2 ? 0.085 : -0.085)), 0.0055, 0.0055, CORD, { sides: 4, seg: 96 });
  const tip: V3 = [0.56, 0.33, 0]; for (const s of [-1, 1]) b.box(0.045, 0.3, 0.035, OLD, { p: [0.56, 0.23, s * 0.1], ...O }); b.limb([[0.56, 0.33, -0.14], [0.56, 0.33, 0.27]], 0.011, 0.004, '#493a2c', { sides: 7, seg: 2 }); for (const a of [1.35, -1.75]) b.limb([rim(a, 0), [tip[0], tip[1] + Math.sign(a) * 0.014, 0]], 0.004, 0.004, CORD, { sides: 4, seg: 2 });
  b.add(new THREE.LatheGeometry([[0, -0.07], [0.02, -0.065], [0.042, -0.02], [0.04, 0.03], [0.012, 0.075], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x!, y!)), 18), '#d9cba0', { p: [0.56, 0.33, 0.19], r: [Math.PI / 2, 0, 0], shade: (x, y, z) => 0.88 + 0.16 * Math.sin(z * 620 + x * 40) }); return b;
}
/** The loom: a frame of posts, the warp coming down from the high beam through the reed, and the cloth wound up in front. */
export function beteul(seed: number): Build {
  const b = new Build(seed), O = { shade: wood, round: 0.018 }, W = 0.86, thread = '#cdbb8a', X = vec(1, 0, 0), ring = (x: number, y: number, z: number, r: number) => b.add(new THREE.TorusGeometry(r, 0.011, 6, 20), CORD, { p: [x, y, z], r: [0, Math.PI / 2, 0] });
  for (const s of [-1, 1]) { b.box(0.11, 1.3, 0.12, OLD, { p: [s * 0.58, 0.65, -0.62], ...O }); b.box(0.1, 0.5, 0.11, OLD, { p: [s * 0.58, 0.25, 0.56], ...O }); b.box(0.07, 0.09, 1.2, OLD, { p: [s * 0.58, 0.2, -0.03], ...O }); b.box(0.06, 0.07, 0.62, OLD, { p: [s * 0.58, 0.62, -0.3], ...O }); b.box(0.07, 0.56, 0.06, OLD, { p: [s * 0.53, 0.47, 0.03], ...O }); }
  b.box(1.3, 0.08, 0.07, OLD, { p: [0, 0.3, -0.62], ...O }); b.limb([[-0.7, 1.16, -0.62], [0.7, 1.16, -0.62]], 0.055, 0.055, '#6b543d', { sides: 14, seg: 3 }); b.limb([[-0.69, 0.4, 0.56], [0.69, 0.4, 0.56]], 0.034, 0.034, '#6b543d', { sides: 12, seg: 3 }); for (const s of [-1, 1]) for (const d of [0, 0.024]) { ring(s * (0.47 + d), 1.16, -0.62, 0.062); ring(s * (0.5 + d), 0.4, 0.56, 0.042); }
  for (let i = 0; i < 46; i++) { const x = (i / 45 - 0.5) * W; b.limb([[x, 1.13 + (i % 2) * 0.06, -0.575], [x, 0.84 + (i % 2) * 0.035, -0.28], [x, 0.58, 0.02]], 0.0026, 0.0026, thread, { sides: 3, seg: 3 }); b.box(0.005, 0.2, 0.016, '#8f7550', { p: [x, 0.565, 0.03], round: 0.001 }); }
  b.limb([[-0.5, 0.86, -0.28], [0.5, 0.86, -0.28]], 0.013, 0.013, '#8f7550', { sides: 8, seg: 2 }); b.limb([[-0.5, 0.79, -0.22], [0.5, 0.79, -0.22]], 0.013, 0.013, '#8f7550', { sides: 8, seg: 2 }); b.box(1.12, 0.07, 0.06, '#6b543d', { p: [0, 0.69, 0.03], ...O }); b.box(1.12, 0.06, 0.06, '#6b543d', { p: [0, 0.45, 0.03], ...O });
  const weave = (x: number, y: number, z: number) => 0.9 + 0.07 * Math.sin(x * 190) + 0.07 * Math.sin((z + y) * 210) + 0.06 * Math.sin(x * 31 + z * 17); b.strip([[0, 0.575, 0.05], [0, 0.545, 0.2], [0, 0.51, 0.38], [0, 0.487, 0.53]], W, 0.006, WOVEN.sambe, X, { of: 1 }); b.add(new THREE.CylinderGeometry(0.088, 0.088, W, 30, 18).rotateZ(Math.PI / 2), WOVEN.sambe, { p: [0, 0.4, 0.56], shade: weave, of: 1 });
  b.add(new THREE.SphereGeometry(1, 20, 10), '#8d7152', { p: [0.16, 0.548, 0.24], s: [0.12, 0.017, 0.026], r: [0.2, 0.25, 0] }); return b;
}

const bundle = (col: [string, string], n: number) => { const b = new Build(7), r = b.r; for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i / n) * 0.16, x = Math.cos(a) * d, z = Math.sin(a) * d; b.limb([[x * 1.5, -0.9 + r() * 0.1, z * 1.5], [x, -0.1, z], [x * 2, 0.62 + r() * 0.25, z * 2]], 0.026, 0.014, col[i % 2]!, { sides: 6, seg: 5, end: '#d9cf9c' }); } for (const y of [-0.34, -0.3, 0.24, 0.28]) b.add(new THREE.TorusGeometry(0.19, 0.02, 7, 24), CORD, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }); return b; };
/** Yarn wound into a skein and tied in the middle. */
const skein = (col: string) => { const b = new Build(4), r = b.r; for (let i = 0; i < 44; i++) { const o = (r() - 0.5) * 0.22, y = 0.1 + r() * 0.2, k = 1 + (r() - 0.5) * 0.24; b.limb(Array.from({ length: 21 }, (_, q): V3 => { const a = q / 20 * TAU, c = Math.cos(a); return [c * 0.68 * k, y + Math.sin(a * 2 + i) * 0.02, Math.sin(a) * (0.11 + 0.17 * c * c) * k + o * c * c]; }), 0.013, 0.013, col, { sides: 5, seg: 40, vary: 0.16 }); } for (const x of [-0.03, 0, 0.03]) b.add(new THREE.TorusGeometry(0.17, 0.02, 7, 20), col, { p: [x, 0.19, 0], r: [0, Math.PI / 2, 0], s: [1.05, 0.8, 1] }); return b; };
/** A length of cloth folded up, its weave showing. */
const folded = (col: string) => { const b = new Build(3); for (let i = 0; i < 5; i++) b.box(1.05 - (i % 2) * 0.03, 0.095, 0.74 - (i % 3) * 0.02, col, { p: [(i % 2) * 0.015, 0.05 + i * 0.09, 0], round: 0.045, vary: 0.06, of: 1, shade: (x, y, z) => 0.94 + 0.05 * Math.sin(x * 130) + 0.05 * Math.sin(z * 130 + y * 90) }); return b; };
/** Pictures of what is carried. */
export const LOOMED: Record<string, () => Build> = {
  flax: () => { const b = bundle(['#8fa052', '#7c9046'], 30); for (let i = 0; i < 9; i++) for (let f = -2; f <= 2; f++) leaf(b, [Math.cos(i * 2.4) * 0.2, 0.55 + (i % 3) * 0.1, Math.sin(i * 2.4) * 0.2], i * 2.4 + f * 0.5, 0.42 - Math.abs(f) * 0.08, 0.085, i % 2 ? '#6a8f3e' : '#5c8238', 0.25, FINGER); return b; },
  mosip: () => { const b = bundle(['#8a8a58', '#7c8450'], 16); for (let i = 0; i < 15; i++) leaf(b, [Math.cos(i * 2.4) * 0.14, 0.1 + i * 0.045, Math.sin(i * 2.4) * 0.14], i * 2.4, 0.42, 0.36, i % 5 === 2 ? '#c9d2bf' : i % 2 ? '#55803f' : '#668f4a', 0.25, BROAD); return b; },
  samsil: () => skein('#b99c62'), mosisil: () => skein('#e2dccb'), sambe: () => folded(WOVEN.sambe), mosi: () => folded(WOVEN.mosi),
};
