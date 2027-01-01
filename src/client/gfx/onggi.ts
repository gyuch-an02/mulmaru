// Jars of fired clay and what grows for them: chili, napa cabbage, radish.
import { JAR } from '../../sim/data.ts';
import { step } from '../../sim/rng.ts';
import { Build, rockGeo, THREE, type V3 } from './shape.ts';

const TAU = Math.PI * 2, GLAZE = '#7a4a30', RIM = '#865638', EARTH = '#5e4836', STRAW = '#d6bb78';
const lathe = (b: Build, pts: [number, number][], col: string, o: object = {}, n = 34) => b.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), col, { vary: 0.02, ...o });
/** Ash has run over the shoulder in the kiln, and before it a finger drew a wave through the wet glaze. */
const glaze = (H: number, R: number) => (x: number, y: number, z: number) => { const a = Math.atan2(z, x), t = y / H, wave = Math.abs(t - 0.66 - 0.035 * Math.sin(a * 9)); return 0.86 + 0.16 * Math.sin(a * 2 + 1) * step(0.35, 0.9, t) + (wave < 0.014 ? 0.55 : 0) - 0.16 * step(0.22, 0, t) + 0.05 * Math.sin(y / R * 60); };
const lid = (b: Build, R: number, y: number) => { lathe(b, [[R * 1.13, -R * 0.02], [R * 1.17, R * 0.04], [R * 1.1, R * 0.11], [R * 0.72, R * 0.2], [R * 0.3, R * 0.27], [0.001, R * 0.28]], RIM, { p: [0, y, 0], shade: (x: number, _: number, z: number) => (Math.abs(Math.hypot(x, z) - R * 0.72) < R * 0.05 ? 0.72 : 1) }); return lathe(b, [[R * 0.13, R * 0.26], [R * 0.2, R * 0.38], [R * 0.17, R * 0.44], [0.001, R * 0.46]], RIM, { p: [0, y, 0] }, 16); };
/** A jar \`H\` metres high and \`R\` wide at its belly, narrow at the foot. */
export function onggi(b: Build, H: number, R: number, shut = true) {
  lathe(b, [[0.001, 0], [R * 0.56, 0], [R * 0.6, H * 0.03], [R * 0.8, H * 0.24], [R * 0.96, H * 0.46], [R, H * 0.62], [R * 0.95, H * 0.76], [R * 0.8, H * 0.87], [R * 0.66, H * 0.92], [R * 0.66, H * 0.95], [R * 0.76, H * 0.975], [R * 0.76, H], [R * 0.66, H], [R * 0.6, H * 0.94], [R * 0.72, H * 0.8]], GLAZE, { shade: glaze(H, R) });
  if (shut) lid(b, R * 0.7, H); else /* the lid leans against its foot */ b.whole(lid(new Build(2), R * 0.7, 0).geo().rotateX(1.25).translate(R * 0.1, R * 0.78, R * 1.12)).add(new THREE.CircleGeometry(R * 0.74, 24).rotateX(-Math.PI / 2), '#8a2413', { p: [0, H * 0.84, 0], vary: 0 }); return b;
}
/** One set into the ground: its mouth and lid in a ring of dug earth, with straw heaped round against the frost. */
export function sunk(b: Build, R: number) {
  const r = b.r; b.add(new THREE.SphereGeometry(1, 30, 9, 0, TAU, 0, Math.PI / 2), EARTH, { p: [0, -0.03, 0], s: [R * 1.75, 0.13, R * 1.75], shade: (x, _, z) => 0.85 + 0.25 * Math.sin(x * 37) * Math.sin(z * 31) });
  for (let i = 0; i < 26; i++) { const a = r() * TAU, d = R * (1.4 + r() * 0.5); b.add(rockGeo(i % 7, 0.7, 6, 1), EARTH, { p: [Math.cos(a) * d, 0.02, Math.sin(a) * d], s: 0.025 + r() * 0.04 }); }
  for (let i = 0; i < 190; i++) { const a = r() * TAU, d = R * (0.78 + r() * 0.35), l = R * (0.5 + r() * 0.55), e = a + (r() - 0.5) * 0.9, y = 0.15 + r() * 0.05; b.limb([[Math.cos(a) * d, y, Math.sin(a) * d], [Math.cos(a) * d + Math.cos(e) * l * 0.55, y * 0.85, Math.sin(a) * d + Math.sin(e) * l * 0.55], [Math.cos(a) * d + Math.cos(e) * l, 0.03 + r() * 0.03, Math.sin(a) * d + Math.sin(e) * l]], 0.012, 0.007, i % 4 ? STRAW : '#ab9256', { sides: 3, seg: 2 }); }
  lathe(b, [[R * 0.78, 0.05], [R * 0.78, 0.17], [R * 0.7, 0.17]], GLAZE); return lid(b, R * 0.72, 0.17);
}
/** Height and belly of the three jars in metres. */
export const JARS: Record<string, [H: number, R: number]> = { onggi1: [0.42, 0.21], onggi2: [0.66, 0.32], onggi3: [0.98, 0.45] };

/** A red pepper hanging from \`p\`. */
export const pepper = (b: Build, [x, y, z]: V3, L: number, a: number, col = '#b3241a') => { const c = Math.cos(a), s = Math.sin(a); b.limb([[x, y, z], [x + c * L * 0.12, y - L * 0.45, z + s * L * 0.12], [x + c * L * 0.42, y - L, z + s * L * 0.42]], L * 0.12, L * 0.015, col, { sides: 9, seg: 8 }); return b.limb([[x - c * L * 0.05, y + L * 0.2, z - s * L * 0.05], [x, y, z]], L * 0.03, L * 0.09, '#5d7a34', { sides: 6, seg: 3 }); };
const SMOOTH = [0.12, 0.85, 1, 0.62, 0], /** cut in towards the rib, the way a radish leaf is */ CUT = [0.08, 0.2, 0.12, 0.5, 0.16, 0.72, 0.22, 0.95, 0.35, 1, 0.7, 0];
/** One leaf from `at` towards `a`, `L` long: rises by `up` and bends over. `W`: half widths along it. Lay it in a mesh with both sides. */
export const leaf = (b: Build, [x, y, z]: V3, a: number, L: number, w: number, col: string, up = 0.2, W = SMOOTH) => { const c = Math.cos(a), s = Math.sin(a), mid: V3 = [x + c * L * 0.5, y + L * up, z + s * L * 0.5], tip: V3 = [x + c * L, y + L * (up - 0.35), z + s * L], q = (t: number, k: number): V3 => { const p = [0, 1, 2].map((i) => (1 - t) * (1 - t) * [x, y, z][i]! + 2 * t * (1 - t) * (mid[i]! * 1.3 - [x, y, z][i]! * 0.15 - tip[i]! * 0.15) + t * t * tip[i]!); return [p[0]! - s * w * k, p[1]! - Math.abs(k) * w * 0.25, p[2]! + c * w * k]; };
  const P: number[] = [], N: number[] = [], n = W.length - 1; for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const A = q(i / n, 0), B = q((i + 1) / n, 0), C = q(i / n, e * W[i]! / 2), D = q((i + 1) / n, e * W[i + 1]! / 2); for (const t of e > 0 ? [A, C, B, B, C, D] : [A, B, C, B, D, C]) { P.push(...t); N.push(c * 0.25, 0.93, s * 0.25); } } return b.tris(P, N, col, { w: 0.4, vary: 0.14 }); };
const pod = (b: Build, [x, y, z]: V3, a: number, col: string) => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) b.add(new THREE.SphereGeometry(0.019, 8, 6), col, { p: [x + c * 0.012 * i, y - 0.027 * i, z + s * 0.012 * i], s: [1, 1.25, 1] }); };
/** A brick of boiled soy, bound crosswise with straw; its middle at `p`. */
export function brick(b: Build, [x, y, z]: V3, S: number, turn = 0) { b.box(S * 1.25, S, S * 0.95, '#a57c4a', { p: [x, y, z], r: [0, turn, 0], round: S * 0.14, shade: (u, v, w) => 0.85 + 0.22 * Math.sin(u / S * 23 + v / S * 17) * Math.sin(w / S * 19 + v / S * 11) }); const c = Math.cos(turn), s = Math.sin(turn); for (const e of [-0.26, 0.26]) b.box(S * 0.09, S * 1.05, S * 1.0, STRAW, { p: [x + c * e * S, y, z - s * e * S], r: [0, turn, 0], round: S * 0.02 }); return b.box(S * 1.3, S * 1.05, S * 0.09, STRAW, { p: [x, y, z], r: [0, turn, 0], round: S * 0.02 }); }
/** Bricks of soy hanging from the pole of a rack. */
export function hungMeju(seed: number) { const b = new Build(seed); for (let i = 0; i < 4; i++) { const x = -0.6 + i * 0.4, y = 1.12 - (i % 2) * 0.08; for (const e of [-0.05, 0.05]) b.limb([[x + e, y + 0.1, 0], [x, 1.62, 0]], 0.011, 0.011, STRAW, { sides: 5, seg: 2 }); brick(b, [x, y, 0], 0.22, (i % 3 - 1) * 0.2); } return b; }
/** The terrace jars stand on: flat stones bedded in clay, edged with rounder ones. */
export function terrace(seed: number) {
  const b = new Build(seed), r = b.r, [W, D, H] = JAR.shelf as [number, number, number]; b.box(W * 2 + 0.1, H + 0.3, D * 2 + 0.1, '#6d5c49', { p: [0, H / 2 - 0.17, 0], round: 0.05 });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) b.box(W * 0.4 - 0.03 - r() * 0.03, 0.09, D * 0.66 - 0.03 - r() * 0.03, ['#8b8a84', '#7d7c78', '#96938a', '#838680'][Math.floor(r() * 4)]!, { p: [(i - 2) * W * 0.4, H - 0.045, (j - 1) * D * 0.66], r: [0, (r() - 0.5) * 0.09, 0], round: 0.03 });
  const n = 34; for (let i = 0; i < n; i++) { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c) / (W + 0.12), Math.abs(s) / (D + 0.12)); b.add(rockGeo(i % 7, 0.8, 9, 1), i % 3 ? '#85847d' : '#716f69', { p: [c * k, 0.05, s * k], s: 0.12 + r() * 0.05, r: [0, r() * 6, 0] }); } return b;
}
/** A pepper bush, \`t\` 0 sprouting to 1 ripe. */
export function chiliBush(b: Build, [x, y, z]: V3, t: number, /** soy: rounder leaves, and pods instead of peppers */ soy = false) {
  const r = b.r, h = 0.1 + t * 0.5, tips: V3[] = []; b.limb([[x, y, z], [x + 0.01, y + h * 0.6, z]], 0.007 + t * 0.006, 0.006, '#66793f', { sides: 6, seg: 2 });
  for (let i = 0; i < 3 + t * 5; i++) { const a = i * 2.4 + r(), d = h * (0.2 + r() * 0.3), e: V3 = [x + Math.cos(a) * d, y + h * (0.65 + r() * 0.35), z + Math.sin(a) * d]; b.limb([[x + 0.008, y + h * 0.45, z], e], 0.006, 0.003, '#6f8344', { sides: 5, seg: 2 }); tips.push(e); }
  for (const e of tips) for (let j = 0; j < 4 + t * 4; j++) leaf(b, [e[0], e[1] - r() * h * 0.25, e[2]], r() * TAU, 0.07 + t * 0.06, (0.035 + t * 0.03) * (soy ? 1.7 : 1), j % 3 ? '#54733a' : '#668845', 0.12);
  if (t > 0.5) for (const [i, e] of tips.entries()) for (let j = 0; j < 2; j++) { const a = r() * TAU; if (soy) { pod(b, [e[0] + Math.cos(a) * 0.05, e[1] - 0.02 - r() * 0.1, e[2] + Math.sin(a) * 0.05], a, t > 0.9 ? '#b59a4e' : '#7f9c46'); continue; } pepper(b, [e[0] + Math.cos(a) * 0.045, e[1] - 0.03 - r() * 0.06, e[2] + Math.sin(a) * 0.045], 0.14, a, t > 0.9 ? (i % 4 ? '#b3241a' : '#c4402a') : '#5f8a3a'); } return b;
}
/** A napa cabbage: long pale ribs standing round one another, green and crinkled at the top. */
export function napaHead(b: Build, [x, y, z]: V3, H: number, open = 1, /** salted: wilted through to yellow */ salted = false) {
  for (const [n, R, lean, tall] of [[5, 0.1, 0.02, 0.98], [6, 0.19, 0.07, 1], [7, 0.27, 0.17, 0.92], ...(open ? [[7, 0.3, 0.55, 0.86]] : [])] as [number, number, number, number][]) for (let i = 0; i < n; i++) {
    const a = i / n * TAU + R * 9, w = H * (0.3 + R * 0.6), L = H * tall, cols = 10, rows = 10, P: number[] = [], C: number[] = [], I: number[] = [];
    for (let v = 0; v <= rows; v++) for (let u = 0; u <= cols; u++) { const s = v / rows, q = u / cols * 2 - 1, wide = w * (0.5 + 0.75 * Math.sin(Math.min(1, s * 0.82 + 0.1) * Math.PI) ** 0.8), belly = H * R * (0.62 + 0.5 * Math.sin(s * 2.7)) + lean * L * s * s, frill = 0.03 * H * step(0.45, 1, s) * Math.sin(q * 7 + i) * Math.abs(q), ox = belly - Math.abs(q) ** 2 * w * 0.35 + frill + (v === rows ? -Math.abs(q) * 0.02 * H : 0), oz = q * wide * 0.62, oy = L * s * (1 - q * q * 0.26 * s) * (1 - lean * 0.45 * s); P.push(x + Math.cos(a) * ox - Math.sin(a) * oz, y + oy, z + Math.sin(a) * ox + Math.cos(a) * oz); C.push(step(0.3, 0.75, s + Math.abs(q) * 0.35)); }
    for (let v = 0; v < rows; v++) for (let u = 0; u < cols; u++) { const k = v * (cols + 1) + u; const f = [k, k + cols + 1, k + 1, k + 1, k + cols + 1, k + cols + 2]; /* the open leaves are seen from within */ I.push(...(lean > 0.5 ? f.reverse() : f)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const flat = I.map((k) => C[k]!); b.add(g, '#ffffff', { vary: 0.06, w: 0.1 }); b.tone((k) => { const c = flat[k]!, d = new THREE.Color(salted ? '#efe6b4' : '#e4e6cd').lerp(new THREE.Color(salted ? (R > 0.25 ? '#c9b44e' : '#dccb6e') : R > 0.29 ? '#6d8f46' : R > 0.25 ? '#8dab58' : '#c3d084'), c); return [d.r, d.g, d.b]; });
  } return b;
}
/** Radish leaves over the white shoulder of the root. */
export function radishTop(b: Build, [x, y, z]: V3, t: number) {
  const r = b.r; if (t > 0.5) b.add(new THREE.SphereGeometry(0.055, 16, 9), '#e9ebdc', { p: [x, y + 0.02, z], s: [1, 1.1, 1], shade: (_, v) => (v > y + 0.055 ? 0.8 : 1) });
  for (let i = 0; i < 5 + t * 7; i++) leaf(b, [x, y + 0.05 + t * 0.02, z], i * 2.4 + r() * 0.4, 0.1 + t * (0.17 + r() * 0.1), 0.05 + t * 0.07, i % 3 ? '#567a3a' : '#45652f', 0.75 + r() * 0.35, CUT); return b;
}
/** A whole radish lying ready, greens and all. */
export function radishRoot(b: Build) { b.add(new THREE.LatheGeometry([[0, -0.72], [0.03, -0.6], [0.16, -0.46], [0.26, -0.2], [0.28, 0.14], [0.24, 0.36], [0.12, 0.46], [0, 0.48]].map(([p, q]) => new THREE.Vector2(p, q)), 26), '#eceadb', { vary: 0.02 }); b.tone((_, [, y]) => { const c = new THREE.Color('#eceadb').lerp(new THREE.Color('#8fae5c'), step(0.02, 0.44, y) * 0.8); return [c.r, c.g, c.b]; }); for (let i = 0; i < 9; i++) { const a = i * 2.4, c = Math.cos(a), s = Math.sin(a), L = 0.55 + (i % 3) * 0.12; b.limb([[c * 0.05, 0.44, s * 0.05], [c * 0.14, 0.44 + L * 0.6, s * 0.14], [c * 0.3, 0.44 + L, s * 0.3]], 0.025, 0.012, '#a9bd72', { sides: 6 }); leaf(b, [c * 0.07, 0.44 + L * 0.2, s * 0.07], a, L * 0.8, 0.3, i % 2 ? '#5f8440' : '#4e7036', 1.5, CUT); } return b; }
