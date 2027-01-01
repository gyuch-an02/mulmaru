// The open-air bath that was begun around the hot spring and never finished: a dry-stone wall, cracked paving, the posts
// of an arbour that lean, and a rusty pipe the hot water still runs from. Each is modelled around the origin, +y up, its
// back to the water (-z). Where they stand is in sim/spring.ts.
import { lerp, noise2 } from '../../sim/rng.ts';
import { BATH } from '../../sim/spring.ts';
import { MODELS, type Model } from './models.ts';
import { Build, rockGeo, rockShade, STUFF, THREE, type V3 } from './shape.ts';

const STONE = ['#858480', '#767571', '#918f88', '#7e7d78', '#89857b'], FLAG = ['#86847e', '#928f86', '#7b7a75', '#8b8880'], TIMBER = '#958878', DARK = '#7d7062', RUST = '#8a4a2b', worn = noise2(91);
const pick = (b: Build, l: readonly string[]) => l[Math.floor(b.r() * l.length)]!;
/** A flat-topped field stone, `w` wide, `h` high and `d` deep. */
const block = (b: Build, [x, y, z]: V3, w: number, h: number, d: number, n: number, turn = 0) => b.add(rockGeo(n, 0.9, 11, 2), pick(b, STONE), { p: [x, y, z], s: [w * 0.56, h * 0.62, d * 0.56], r: [(b.r() - 0.5) * 0.14, turn + (b.r() - 0.5) * 0.3, (b.r() - 0.5) * 0.12], shade: rockShade, vary: 0.1 });

/** One length of the wall: courses laid without mortar, broad stones on top, and a step down into the water. */
const wall = (kind: number) => (seed: number) => {
  const { long: L, high: H, thick: D } = BATH.wall, b = new Build(seed + kind * 31); b.box(L, H + 0.4, D * 0.6, '#3b3831', { p: [0, H / 2 - 0.3, 0], round: 0.02 }); let n = 40 + kind * 17;
  for (let j = 0; j < 4; j++) for (const s of [-1, 1]) { const y = -0.42 + j * 0.24, m = 4, off = ((j + kind) % 2) * 0.5; if (s > 0 && j < 1) continue; for (let i = 0; i < m; i++) { const w = L / m * (0.95 + b.r() * 0.3); block(b, [-L / 2 + (i + 0.25 + off * 0.5 + b.r() * 0.12) * L / m, y, s * (D / 2 - 0.1)], w, 0.27, 0.28, n++); } }
  for (let i = 0; i < 2; i++) block(b, [-L / 4 + i * L / 2 + (b.r() - 0.5) * 0.06, H - 0.05, 0], L / 2 * (1.14 + b.r() * 0.12), 0.2 + b.r() * 0.05, D * (1.02 + b.r() * 0.14), n++);
  for (let i = 0; i < 2; i++) block(b, [-L / 4 + i * L / 2 + (b.r() - 0.5) * 0.1, -0.13, -D / 2 - 0.34], L / 2 * 1.14, 0.24, 0.76 + b.r() * 0.2, n++); for (let i = 0; i < 3; i++) block(b, [-L / 3 + i * L / 3 + (b.r() - 0.5) * 0.1, -0.2, -D / 2 - 0.9 - b.r() * 0.2], L / 3 * (0.9 + b.r() * 0.3), 0.2, 0.5 + b.r() * 0.2, n++); return b;
};
/** Where the wall has come down: its lowest course, and its stones on the ground at both sides. */
function fallen(seed: number): Build {
  const { long: L, thick: D } = BATH.wall, b = new Build(seed); let n = 7; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) block(b, [-L / 2 + (i + 0.5) * L / 4, -0.06, s * (D / 2 - 0.12)], L / 4 * 1.15, 0.24, 0.3, n++);
  for (let i = 0; i < 9; i++) { const s = i % 3 ? 1 : -1, d = D / 2 + 0.2 + b.r() * (s > 0 ? 1.1 : 0.6), w = 0.2 + b.r() * 0.2; block(b, [(b.r() - 0.5) * L * 1.2, s > 0 ? 0.04 : -0.2, s * d], w, w * 0.6, w * 0.8, n++, b.r() * 6); } return b;
}
/** A patch of paving as broad as one stone was meant to be: laid of two to four ragged pieces, for frost has broken most of them. */
const flag = (kind: number) => (seed: number) => {
  const b = new Build(seed + kind * 19), W = BATH.flags.long / 2, D = BATH.flags.row / 2, at = (x: number, z: number): [number, number] => [x * W + (b.r() - 0.5) * 0.17, z * D + (b.r() - 0.5) * 0.15], c = [at(-1, -1), at(0, -1), at(1, -1), at(1, 0), at(1, 1), at(0, 1), at(-1, 1), at(-1, 0)], m: [number, number] = [(b.r() - 0.5) * W * 0.7, (b.r() - 0.5) * D * 0.6], cuts = [[[0, 1, 5, 6, 7], [1, 2, 3, 4, 5]], [[0, 1, 8, 7], [1, 2, 3, 8], [3, 4, 5, 6, 7, 8]], [[7, 0, 1, 2, 8], [2, 3, 4, 8], [4, 5, 6, 7, 8]], [[0, 1, 8, 6, 7], [1, 2, 3, 4, 8], [4, 5, 6, 8]], [[0, 1, 2, 3, 4, 5, 6, 7]]][kind]!, all = [...c, m];
  for (const [n, l] of cuts.entries()) { const pts = l.map((i) => all[i]!), x = pts.reduce((a, q) => a + q[0], 0) / pts.length, z = pts.reduce((a, q) => a + q[1], 0) / pts.length, /* a joint is left all around, and the corners are worn off */ inner = pts.map(([u, v]): [number, number] => { const d = Math.hypot(u - x, v - z), k = 1 - 0.042 / d; return [x + (u - x) * k, z + (v - z) * k]; }), edge = inner.flatMap((q, i) => { const e = inner[(i + 1) % inner.length]!, t = 0.13 + b.r() * 0.1, mid = (k: number): [number, number] => [lerp(q[0], e[0], k) + (b.r() - 0.5) * 0.02, lerp(q[1], e[1], k) + (b.r() - 0.5) * 0.02]; return [mid(t), mid(0.5), mid(1 - t)]; });
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(edge.map(([u, v]) => new THREE.Vector2(u - x, z - v))), { depth: 0.09, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 1 }).rotateX(-Math.PI / 2); b.add(g, FLAG[(kind + n) % FLAG.length]!, { p: [x, -0.088 + b.r() * 0.016, z], r: [(b.r() - 0.5) * 0.045, 0, (b.r() - 0.5) * 0.045], shade: (u, y, v) => 0.86 + worn.fbm(u * 2.3 + kind * 9, v * 2.3, 3) * 0.34, vary: 0.09 }); } return b;
};
/** The posts of an arbour on their footings, none of them straight any more, and the beams that still hang on them. */
function arbor(seed: number): Build {
  const b = new Build(seed), H = 2.75, xs = [-2.9, -0.95, 0.95, 2.9], tops: V3[][] = [[], []];
  for (const [j, z] of [0, 2.1].entries()) for (const [i, x] of xs.entries()) { const short = j === 1 && i === 2, h = short ? 1.4 : H, lean = [(b.r() - 0.5) * 0.5 + (i < 2 ? -0.42 : 0.16), (b.r() - 0.5) * 0.4 - 0.16] as const, top: V3 = [x + lean[0] * h / H, h, z + lean[1] * h / H]; tops[j]!.push(top); b.box(0.62, 0.5, 0.62, STONE[2]!, { p: [x, 0.08, z], round: 0.04, r: [0, b.r() * 0.2, 0], shade: (_, y) => 0.8 + y * 0.5 });
    const m = new THREE.Matrix4().makeTranslation(x, 0.24, z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(lean[0], H, lean[1]).normalize()))); b.box(0.28, h - 0.24, 0.28, i % 2 ? TIMBER : DARK, { m: m.multiply(new THREE.Matrix4().makeTranslation(0, (h - 0.24) / 2, 0)), of: STUFF.log, round: 0.02, vary: 0.1, shade: (_, y) => 0.78 + 0.24 * Math.min(1, y) }); }
  const beam = (p: V3, q: V3, over = 0.35, w = 0.22) => { const u = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), l = u.length(), m = new THREE.Matrix4().makeBasis(u.clone().normalize(), new THREE.Vector3(0, 1, 0), u.clone().normalize().cross(new THREE.Vector3(0, 1, 0))); m.setPosition((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.06, (p[2] + q[2]) / 2); b.box(l + over * 2, w + 0.03, w * 0.8, TIMBER, { m, of: STUFF.log, round: 0.015, vary: 0.14 }); };
  const [a, c] = tops as [V3[], V3[]]; beam(a[0]!, a[1]!); beam(a[1]!, a[2]!, 0.15); beam(a[2]!, a[3]!); beam(c[0]!, c[1]!); /* this one came down at one end */ beam(c[3]!, [c[3]![0] - 2.2, 0.12, c[3]![2] + 0.5], 0); for (const i of [0, 1, 3]) beam([a[i]![0], a[i]![1] + 0.17, a[i]![2]], [c[i]![0], c[i]![1] + 0.17, c[i]![2]], 0.42, 0.17);
  for (const i of [0, 3]) for (const z of [-0.12, 0.12]) b.box(0.24, 0.05, 0.02, RUST, { p: [a[i]![0], a[i]![1] - 0.1, a[i]![2] + z * 1.3], round: 0.005 }); /* boards that fell from it */ for (let i = 0; i < 3; i++) b.box(1.5 + b.r() * 0.7, 0.04, 0.16, pick(b, [TIMBER, DARK]), { p: [-1.4 + i * 1.3, 0.05 + i * 0.01, 0.9 + b.r() * 0.9], r: [0, b.r() * 1.6 - 0.8, 0], of: STUFF.log, round: 0.008, vary: 0.14 }); return b;
}
/** How high the mouth of the pipe is and how far out over the water. */
const MOUTH = { y: 0.7, z: -1.72 };
/** A stump of masonry with a wide rusty pipe that bends down over the water. */
function pipe(seed: number): Build {
  const b = new Build(seed); let n = 3; b.box(0.95, 1.5, 0.75, '#3b3831', { p: [0, 0.45, 0.05], round: 0.03 }); for (let j = 0; j < 6; j++) for (let s = 0; s < 4; s++) for (let i = 0; i < 2; i++) { const side = s % 2 === 0, u = (i - 0.5) * 0.52 + (j % 2 ? 0.1 : -0.08), v = s < 2 ? 0.46 : -0.46, y = -0.1 + j * 0.24; if (s === 2 && j > 2 && j < 5) continue; block(b, side ? [u, y, 0.05 + v * 0.88] : [v * 1.08, y, 0.05 + u * 0.8], side ? 0.56 : 0.28, 0.27, side ? 0.28 : 0.46, n++); }
  for (let i = 0; i < 4; i++) block(b, [(i % 2 - 0.5) * 0.52, 1.28, 0.05 + (i < 2 ? -0.24 : 0.24)], 0.6, 0.2, 0.54, n++);
  const y = MOUTH.y + 0.3, z = MOUTH.z, old = (x: number, q: number, w: number) => 0.86 + worn.fbm(x * 5 + q * 3, w * 4, 3) * 0.55; b.limb([[0, y, -0.2], [0, y, z + 0.62], [0, y - 0.015, z + 0.3], [0, y - 0.1, z + 0.08], [0, MOUTH.y, z]], 0.2, 0.2, RUST, { sides: 16, seg: 26, end: '#1d1512', shade: old, vary: 0 });
  const ring = (p: V3, r: V3, wide = 0.29) => b.add(new THREE.CylinderGeometry(wide, wide, 0.06, 20), RUST, { p, r, shade: old, vary: 0.1 }); ring([0, y, -0.52], [Math.PI / 2, 0, 0], 0.34); ring([0, y, -0.95], [Math.PI / 2, 0, 0]); ring([0, y, -0.87], [Math.PI / 2, 0, 0]); ring([0, MOUTH.y + 0.03, z], [0, 0, 0], 0.235); for (let i = 0; i < 8; i++) { const a = i * 0.785; b.ball(0.022, DARK, { p: [Math.cos(a) * 0.275, y + Math.sin(a) * 0.275, -0.555] }); } return b;
}
/** The water that falls from it, and the ring of foam where it lands. */
function falls(seed: number): Build {
  const b = new Build(seed), low = -BATH.curb, g = new THREE.CylinderGeometry(1, 1, 1, 14, 16, true), P = g.attributes.position!; for (let i = 0; i < P.count; i++) { const t = 0.5 - P.getY(i), a = Math.atan2(P.getZ(i), P.getX(i)), r = lerp(0.17, 0.14 + t * 0.1, t) * (1 + Math.sin(a * 5 + t * 3) * 0.1 * t + Math.sin(a * 9 + 1) * 0.06); P.setXYZ(i, Math.cos(a) * r, lerp(MOUTH.y, low - 0.05, t), MOUTH.z + Math.sin(a) * r - t * 0.03); }
  g.computeVertexNormals(); b.add(g, '#c3d6d6', { vary: 0, shade: (x, y, z) => 0.85 + 0.25 * Math.sin(Math.atan2(z - MOUTH.z, x) * 7) ** 2 }); for (const [r, n] of [[0.34, 9], [0.52, 11]] as const) for (let i = 0; i < n; i++) { const a = (i + b.r() * 0.6) / n * 6.283, d = r * (0.75 + b.r() * 0.4); b.add(new THREE.SphereGeometry(1, 7, 5), '#dbe7e6', { p: [Math.cos(a) * d, low + 0.004, MOUTH.z + Math.sin(a) * d], s: [0.05 + b.r() * 0.07, 0.018, 0.04 + b.r() * 0.05], r: [0, a, 0] }); } return b;
}
const stone = { snow: 0.9, grain: 2, moss: 0.22, rough: 0.94 } as const, wood = { snow: 0.9 } as const;
/** Every piece of the bath by its name. */
export const BATH_MODELS: Record<string, Model> = {
  ...Object.fromEntries([0, 1, 2].map((n) => [`bath_wall${n}`, { make: wall(n), mat: stone }])), ...Object.fromEntries([0, 1, 2, 3, 4].map((n) => [`bath_flag${n}`, { make: flag(n), mat: stone }])),
  bath_fallen: { make: fallen, mat: stone }, bath_arbor: { make: arbor, mat: wood }, bath_pipe: { make: pipe, mat: wood }, bath_fall: { make: falls, mat: { snow: 0, grain: 0, rough: 0.15, pond: true }, cast: false },
};
Object.assign(MODELS, BATH_MODELS);
