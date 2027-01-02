// What lies in the yard where the stray cats rest: a heap of old nets and fish boxes of bare wood. Their places are in sim/cats.ts.
import { fish, LOOK } from './fish.ts';
import { clamp, noise2 } from '../../sim/rng.ts';
import { MODELS, type Model } from './models.ts';
import { THREE, Build, type PaintOpts, type V3 } from './shape.ts';
import { Old } from './village.ts';

const n2 = noise2(61), WOOD = ['#8f8069', '#7f705b', '#9a8b73', '#877860'], CORD = ['#4f6a5d', '#456052', '#5d776a', '#6d7d6c'];
/** One box for fish: corner posts, three slats to a side with gaps, and a closed top where it stands on its mouth. */
function box(b: Build, m: THREE.Matrix4, w: number, h: number, d: number): void {
  const put = (sx: number, sy: number, sz: number, p: V3, tilt = 0) => b.box(sx, sy, sz, WOOD[Math.floor(b.r() * 4)]!, { m: m.clone().multiply(new THREE.Matrix4().makeTranslation(...p)).multiply(new THREE.Matrix4().makeRotationZ(tilt)), round: 0.005, vary: 0.14, shade: (x, y, z) => 0.82 + n2.fbm(x * 9, y * 9 + z * 14, 3) * 0.5 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(0.035, h - 0.02, 0.035, [sx * (w / 2 - 0.035), h / 2, sz * (d / 2 - 0.035)]); const each = h / 3;
  for (let i = 0; i < 3; i++) { const y = each * (i + 0.5); for (const s of [-1, 1]) { put(w, each - 0.028, 0.014, [0, y, s * (d / 2 - 0.008)], (b.r() - 0.5) * 0.02); put(0.014, each - 0.028, d - 0.03, [s * (w / 2 - 0.008), y, 0]); } } for (let i = 0; i < 5; i++) put(w, 0.014, d / 5 - 0.012, [0, h - 0.006, (i - 2) * d / 5], (b.r() - 0.5) * 0.008); /* dark within, so that one does not look through it */ b.box(w - 0.07, h - 0.05, d - 0.07, '#2b251e', { m: m.clone().multiply(new THREE.Matrix4().makeTranslation(0, h / 2 - 0.01, 0)), vary: 0 });
}
/** Two boxes one on the other and one beside them. */
function crates(seed: number): Build { const b = new Old(seed), at = (x: number, y: number, z: number, turn: number) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(turn)); box(b, at(0, 0, 0, 0), 0.7, 0.4, 0.5); box(b, at(0.015, 0.4, 0.01, 0.07), 0.68, 0.4, 0.49); box(b, at(0.72, 0, 0.06, -0.09), 0.68, 0.4, 0.49); return b; }
/** A heap of nets, sunk in the middle where somebody small lies every day, with its floats and a rope. */
function nets(seed: number): Build {
  const b = new Old(seed), R = 0.66, high = (x: number, z: number) => { const q = Math.hypot(x / 1.15, z) / R, a = Math.atan2(z, x); return Math.max(0, 1 - q ** 2.4) * (0.36 + n2.fbm(x * 3, z * 3, 3) * 0.16) * (1 - 0.3 * Math.exp(-((q / 0.42) ** 2))) + Math.sin(a * 7 + q * 5) * 0.014 * clamp(1.2 - q); }, g = new THREE.CircleGeometry(1, 40, 0, Math.PI * 2);
  /* a disc with rings to carry its folds */ const P: number[] = [], rings = 18, n = 54, at = (i: number, j: number): V3 => { const r = (i / rings) * R * (1.02 + n2.n(Math.cos(j / n * 6.283) * 2, Math.sin(j / n * 6.283) * 2) * 0.14), a = j / n * 6.283, x = Math.cos(a) * r * 1.15, z = Math.sin(a) * r; return [x, i === rings ? -0.03 : high(x, z) + n2.n(x * 26, z * 26) * 0.012, z]; }; g.dispose(); for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) { const A = at(i, j), B = at(i, j + 1), C = at(i + 1, j + 1), D = at(i + 1, j); P.push(...A, ...B, ...C, ...A, ...C, ...D); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.computeVertexNormals(); b.add(geo, '#3f5147', { vary: 0.03, shade: (x, y, z) => { const u = (x + z) * 34, v = (x - z) * 34, knot = Math.max(Math.abs(Math.sin(u)), Math.abs(Math.sin(v))); return 0.55 + 0.6 * knot ** 6 + n2.fbm(x * 5, z * 5, 2) * 0.5 + y * 0.4; } });
  /* cords thrown over it in loops */ for (let i = 0; i < 46; i++) { const a = b.r() * 6.283, l = 0.16 + b.r() * 0.4, w = (b.r() - 0.5) * 2.4, r0 = Math.sqrt(b.r()) * R * 0.78, cx = Math.cos(a) * r0, cz = Math.sin(a) * r0, turn = b.r() * 6.283, pts: V3[] = []; for (let k = 0; k <= 6; k++) { const t = k / 6 - 0.5, q = turn + t * w, x = cx + Math.cos(q) * t * l * 1.6, z = cz + Math.sin(q) * t * l * 1.6; pts.push([x, high(x, z) + 0.008, z]); } b.limb(pts, 0.006, 0.006, CORD[i % 4]!, { sides: 4, seg: 10, vary: 0.1 }); }
  /* a rope round its foot and floats of faded orange */ b.limb(Array.from({ length: 15 }, (_, i): V3 => { const a = 0.4 + i / 14 * 4.6, r = R * (0.98 + Math.sin(i * 1.9) * 0.05), x = Math.cos(a) * r * 1.16, z = Math.sin(a) * r; return [x, high(x, z) + 0.02, z]; }), 0.015, 0.015, '#a8946c', { sides: 6, seg: 44 }); for (let i = 0; i < 7; i++) { const a = [0.5, 1.3, 2.2, 3.1, 3.7, 4.9, 5.8][i]!, r = R * (0.74 + (i % 3) * 0.14), x = Math.cos(a) * r * 1.15, z = Math.sin(a) * r; b.add(new THREE.SphereGeometry(0.052, 14, 10), ['#b9673b', '#c27a4a', '#a9a08c'][i % 3]!, { p: [x, high(x, z) + 0.035, z], r: [b.r(), a, b.r()], s: [1.35, 1, 1], vary: 0.08 }); } return b;
}
const mat: PaintOpts = { snow: 0.7, rough: 0.95 };
/** A fish or two put down on the ground, as it is, for a sack would hide whoever comes for it. */
function laid(seed: number): Build { const b = new Build(seed), one = fish(LOOK.mackerel!, 0.4); for (const [x, z, ry, s] of [[0, 0, 0.3, 0.19], [0.04, 0.13, 0.75, 0.165]] as const) b.whole(one.clone().scale(s, s, s).rotateX(1.45).rotateY(ry).translate(x, 0.022, z)); return b; }
export const YARD: Record<string, Model> = { laid_fish: { make: laid, mat: { snow: 0, rough: 0.35 } }, cat_nets: { make: nets, mat }, cat_crates: { make: crates, mat } };
Object.assign(MODELS, YARD);
