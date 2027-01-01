// Bamboo, camellia, oak and kudzu, and what they bear in their season.
// Pictures to match: the valley and the bamboo wood of the camellia isle, and the sheets of oak and kudzu, all chosen by the user.
import { lerp, rng } from '../../sim/rng.ts';
import { BARK, SKIN } from './surface.ts';
import { Build, cards, rockGeo, THREE, vec, WILD_CELL, type Card, type V3 } from './shape.ts';

const TAU = Math.PI * 2, /** how much the wind moves a culm and its leaves alike, so they stay together */ SWAY = 0.55;
const GREENS = ['#6f8350', '#63774a', '#7d8c55', '#5d7044'] as const, /** an old culm */ YELLOW = '#b2964a';

/** One culm: smooth lengths, a pale ring of wax under each joint and a dark seam above it. Returns where its joints are. */
function culm(b: Build, at: (t: number) => V3, h: number, R: number, col: string, far: boolean): number[] {
  const P: number[] = [], N: number[] = [], C: number[] = [], joints: number[] = []; let y = 0.1;
  // The lengths between joints grow to the middle of the culm and shorten to its tip.
  while (y < h * 0.985) { joints.push(y / h); y += far ? h / 5 : lerp(0.24, 0.46, Math.sin(Math.PI * Math.min(1, 0.12 + y / h * 0.9))); }
  const ring = (t: number, k: number, sides: number) => { const c = at(t), r = Math.max(0.006, R * (1 - Math.max(0, t) ** 1.7 * 0.86) * k); return [...Array(sides + 1)].map((_, i) => { const a = i / sides * TAU; return [c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r, Math.cos(a), Math.sin(a)] as const; }); };
  const band = (t0: number, k0: number, t1: number, k1: number, tone: number) => { /* among the leaves fewer sides do */ const sides = far ? 4 : t0 > 0.5 ? 5 : 8, p = ring(t0, k0, sides), q = ring(t1, k1, sides); for (let i = 0; i < sides; i++) for (const v of [p[i]!, q[i]!, p[i + 1]!, p[i + 1]!, q[i]!, q[i + 1]!]) { P.push(v[0], v[1], v[2]); N.push(v[3], 0.06, v[4]); C.push(tone); } };
  if (far) { const s = [-0.04, ...joints, 1]; for (let i = 1; i < s.length; i++) band(s[i - 1]!, 1, s[i]!, 1, 1); }
  else { const px = (m: number) => m / h; let from = -0.04; for (const [i, t] of joints.entries()) { const age = 0.93 + 0.12 * ((i * 7) % 5) / 4; band(from, 1, t - px(0.024), 1, age); band(t - px(0.024), 1, t, 1.07, 2); if (t < 0.5) band(t, 1.1, t + px(0.012), 1.04, 0.42); from = t < 0.5 ? t + px(0.012) : t; } band(from, 1, 1, 0.3, 1); }
  const wax = new THREE.Color('#c9ccb4'), base = new THREE.Color(col); b.tris(P, N, '#ffffff', { vary: 0, w: SWAY }).tone((i) => { const k = C[i]!; return k === 2 ? [wax.r, wax.g, wax.b] : [base.r * k, base.g * k, base.b * k]; }); return joints;
}
/** A clump of bamboo: a few culms that lean apart and nod at the tip, leafy only in the upper half. */
export function bamboo(seed: number, far = false): Build {
  const b = new Build(seed), r = b.r, n = 3 + (seed % 2), list: Card[] = [];
  for (let c = 0; c < n; c++) {
    const a = c / n * TAU + r() * 0.9, d = 0.2 + r() * 0.5, h = 8 + r() * 2.4, R = 0.052 + r() * 0.03, lean = 0.25 + r() * 0.75, nod = 0.7 + r() * 0.7, x0 = Math.cos(a) * d, z0 = Math.sin(a) * d, old = seed % 3 === 0 && c === 1;
    const at = (t: number): V3 => { const o = lean * t * t + nod * Math.max(0, t - 0.72) ** 1.6 * 4; return [x0 + Math.cos(a) * o, h * (t - Math.max(0, t - 0.8) ** 2 * 1.1), z0 + Math.sin(a) * o]; };
    const joints = culm(b, at, h, R, old ? YELLOW : GREENS[(seed + c) % 4]!, far), ends = far ? [0.6, 0.7, 0.79, 0.87, 0.94, 0.99] : [...joints.filter((t) => t > 0.55), 0.995];
    for (const [i, t] of ends.entries()) for (const k of far ? [0] : [0, 1]) {
      // Two branches stand at a joint, a little apart, and the next pair on the other side.
      const e = a + i * Math.PI + k * 0.9 + (r() - 0.5) * 1.1, top = (t - 0.55) / 0.45, L = lerp(1.1, 0.5, top) * (0.75 + r() * 0.5), p = at(t), out = vec(Math.cos(e), 0, Math.sin(e)), up = 0.5 - 0.25 * top, tip: V3 = [p[0] + out.x * L, p[1] + L * up, p[2] + out.z * L];
      if (!far) b.limb([p, [(p[0] + tip[0]) / 2, p[1] + L * up * 0.75, (p[2] + tip[2]) / 2], tip], 0.011, 0.004, '#7d8a4c', { sides: 3, seg: 2, w: SWAY });
      for (let j = 0; j < 2; j++) { const q = far ? 0.75 : 0.5 + j * 0.45, size = (far ? 0.5 : 0.34) * (0.85 + r() * 0.35), turn = e + (r() - 0.5) * 1.5, dir = vec(Math.cos(turn), 0.1 - r() * 0.75, Math.sin(turn)).normalize(), side = vec(-Math.sin(turn), (r() - 0.5) * 0.9, Math.cos(turn)).normalize(); const nn = vec(dir.x * 0.45, 0.8, dir.z * 0.45).normalize();
        list.push({ at: vec(p[0] + out.x * L * q, p[1] + L * up * Math.min(1, q * 1.4), p[2] + out.z * L * q).addScaledVector(dir, size * 0.75), u: side.multiplyScalar(size), v: dir.clone().multiplyScalar(size), n: nn, tone: (0.72 + 0.4 * top) * (0.84 + r() * 0.32) }); }
    }
  }
  return cards(b, list, '#7c9048', WILD_CELL.bamboo, SWAY);
}
/** What the axe leaves of a clump: short stubs cut above a joint, hollow. */
export function bambooStump(seed: number): Build {
  const b = new Build(seed), r = b.r; for (let c = 0; c < 4; c++) { const a = c / 4 * TAU + r() * 0.9, d = 0.2 + r() * 0.5, h = 0.16 + r() * 0.16, R = 0.05 + r() * 0.03, x = Math.cos(a) * d, z = Math.sin(a) * d; b.add(new THREE.LatheGeometry([[R, -0.1], [R, h * 0.55], [R * 1.08, h * 0.6], [R, h * 0.64], [R, h], [R * 0.76, h], [R * 0.76, h * 0.66], [0, h * 0.64]].map(([u, v]) => new THREE.Vector2(u, v)), 10), GREENS[c]!, { p: [x, 0, z], shade: (px, py, pz) => (py > h - 0.01 ? 1.7 : Math.hypot(px - x, pz - z) < R * 0.8 ? 0.5 : 1) }); } return b;
}
/** Shoots that come up round the clump in spring: pointed, wrapped in brown sheaths, each with a green tip. */
export function shoots(seed: number): Build {
  const b = new Build(seed), r = b.r; for (let i = 0; i < 3; i++) { const a = i * 2.2 + seed + r() * 0.5, d = 0.75 + r() * 0.3; shoot(b, [Math.cos(a) * d, 0, Math.sin(a) * d], 0.26 + r() * 0.24); } return b;
}
/** One shoot, `h` tall. */
export function shoot(b: Build, [x, y, z]: V3, h: number) {
  const r = b.r, R = h * 0.17, wide = (t: number) => R * (1 - t ** 1.9) * (0.9 + 0.25 * Math.sin(Math.PI * Math.min(1, t * 1.6))); b.add(new THREE.LatheGeometry([...Array(9)].map((_, i) => new THREE.Vector2(Math.max(0.001, wide(i / 8) * 0.95), i / 8 * h)), 12), '#6f4f35', { p: [x, y - 0.03, z] });
  // Each sheath wraps the shoot, comes to a point and overlaps the next on the other side.
  for (let k = 0; k < 9; k++) { const t0 = k / 10, a0 = k * 2.55 + r() * 0.3, t1 = Math.min(1.02, t0 + 0.3), P: number[] = [], N: number[] = [], S: number[] = [], n = 7, half = 1.75, top = k > 6; const q = (i: number, e: number) => { const s = i / n * 2 - 1, t = lerp(t0, t1 - Math.abs(s) ** 1.3 * 0.24, e), g = a0 + s * half, w = wide(Math.min(0.98, t)) * 1.03 + R * 0.05 * (1 + e); return [x + Math.cos(g) * w, y - 0.03 + t * h, z + Math.sin(g) * w, Math.cos(g), Math.sin(g), e, s] as const; };
    for (let i = 0; i < n; i++) for (const v of [q(i, 0), q(i, 1), q(i + 1, 0), q(i + 1, 0), q(i, 1), q(i + 1, 1)]) { P.push(v[0], v[1], v[2]); N.push(v[3], 0.3, v[4]); S.push((0.72 + 0.5 * v[5]) * (1 - 0.16 * Math.abs(v[6]))); }
    b.tris(P, N, top ? '#9aa04e' : ['#7d5a3c', '#8a6645', '#735136'][k % 3]!, { vary: 0.06, shade: (_, __, ___, i) => S[i]! }); }
  return b;
}

const LEAF = '#4f6a38', PETALS = ['#b3202a', '#a81a28', '#c02c30'] as const;
/** A camellia flower, facing `d`: a cup of six broad petals about a ring of yellow stamens. */
export function blossom(b: Build, p: V3, d: THREE.Vector3, R: number, fine = true) {
  const m = new THREE.Matrix4().compose(vec(...p), new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), d.clone().normalize()), vec(R, R, R)), n = 6, P: number[] = [], N: number[] = [], S: number[] = [], v = vec(0, 0, 0), a0 = b.r() * TAU;
  // [along the petal, half its width, height]
  const rows = fine ? [[0.12, 0.1, 0], [0.5, 0.36, 0.1], [0.85, 0.44, 0.3], [1.04, 0.24, 0.42]] as const : [[0.1, 0.1, 0], [0.66, 0.46, 0.16], [1.04, 0.3, 0.36]] as const;
  for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, c = Math.cos(a), s = Math.sin(a), lift = (i % 2) * 0.05, put = ([l, w, h]: readonly [number, number, number], e: number) => { v.set(c * l - s * w * e, h + lift + Math.abs(e) * 0.05, s * l + c * w * e).applyMatrix4(m); P.push(v.x, v.y, v.z); v.set(-c * 0.35, 0.9, -s * 0.35).transformDirection(m); N.push(v.x, v.y, v.z); S.push(0.66 + l * 0.45); };
    for (let k = 1; k < rows.length; k++) for (const [e, f] of fine ? [[-1, 0], [0, 1]] as const : [[-1, 1]] as const) { put(rows[k - 1]!, e); put(rows[k]!, e); put(rows[k - 1]!, f); put(rows[k - 1]!, f); put(rows[k]!, e); put(rows[k]!, f); } }
  b.tris(P, N, PETALS[Math.floor(b.r() * 3)]!, { vary: 0.08, w: 1, shade: (_, __, ___, i) => S[i]! });
  b.add(fine ? new THREE.CylinderGeometry(0.25, 0.15, 0.34, 9, 1) : new THREE.ConeGeometry(0.26, 0.34, 5, 1, true), '#dca72e', { m: m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.18, 0)), w: 1, shade: (_, y) => (y > p[1] ? 1.1 : 0.8) }); return b;
}
interface Crown { ends: [V3, number][] }
/** The wood of a camellia: a few smooth grey stems that part at the ground and wind outwards. The same for the tree and for its flowers. */
function stems(b: Build, seed: number, far: boolean): Crown {
  const r = b.r, h = 3.6 + r() * 1.2, n = 3 + (seed % 2), bark = '#a89f90', O = { of: BARK + SKIN.damp, w: -0.3 }, ends: [V3, number][] = [], a0 = r() * TAU;
  for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + (r() - 0.5) * 0.5, R = 0.15 * (i ? 0.72 + r() * 0.25 : 1.15), out = h * (0.2 + r() * 0.16), c = Math.cos(a), s = Math.sin(a), w = 0.16 + r() * 0.14, p = (t: number, o: number, k: number): V3 => [c * o - s * k, t, s * o + c * k], way: V3[] = [p(-0.35, 0.42, 0), p(0.04, 0.24, 0), p(h * 0.1, 0.15, w * 0.3), p(h * 0.26, 0.2 + out * 0.3, w), p(h * 0.44, out * 0.75, -w * 0.8), p(h * 0.6, out * 1.05, w * 0.7), p(h * 0.74, out * 1.35, 0)];
    b.limb(way, R * 1.25, R * 0.34, bark, { sides: far ? 5 : 9, seg: far ? 7 : 21, ...O });
    for (let k = 0; k < 5; k++) { const q = way[3 + Math.min(3, (k + 1) >> 1)]!, e = a + (k - 2) * 0.95 + (r() - 0.5) * 0.6, L = h * (0.25 + r() * 0.13), rise = L * (0.42 + k * 0.1), tip: V3 = [q[0] + Math.cos(e) * L, q[1] + rise, q[2] + Math.sin(e) * L], m: V3 = [(q[0] + tip[0]) / 2 + (r() - 0.5) * 0.25, q[1] + rise * 0.35, (q[2] + tip[2]) / 2 + (r() - 0.5) * 0.25]; b.limb([q, m, tip], R * 0.44, 0.014, bark, { sides: far ? 4 : 6, seg: far ? 2 : 7, ...O }); ends.push([tip, 0.85 + r() * 0.35], [[(m[0] + tip[0]) / 2, tip[1] + 0.14, (m[2] + tip[2]) / 2], 0.85]); } ends.push([[way[6]![0], way[6]![1] + 0.35, way[6]![2]], 1.1]); }
  return { ends };
}
/** Where its leaves hang: the same places for the tree and for its flowers. */
function crown(ends: Crown['ends'], seed: number, far: boolean): (Card & { out: number })[] {
  const r = rng(seed * 31 + 7), d = vec(0, 0, 0), list: (Card & { out: number })[] = [];
  for (const [e, k] of ends) for (let i = 0; i < (far ? 5 : 14); i++) { d.set(r() * 2 - 1, r() * 1.7 - 0.6, r() * 2 - 1).normalize(); const R = 0.74 * k, size = (far ? 0.5 : 0.3) * (0.8 + r() * 0.45), face = d.clone().add(vec(r() - 0.5, r() * 1.1, r() - 0.5)).normalize(), u = vec(r() - 0.5, r() - 0.5, r() - 0.5).cross(face).normalize(), out = 0.35 + r() * 0.5, q = R * out; list.push({ at: vec(e[0] + d.x * q, e[1] + d.y * q * 0.62, e[2] + d.z * q), v: face.clone().cross(u).multiplyScalar(size), u: u.multiplyScalar(size), n: vec(d.x * 0.7, d.y * 0.7 + 0.5, d.z * 0.7).normalize(), tone: (0.6 + 0.34 * (d.y + 0.6)) * (0.85 + r() * 0.3), out }); }
  return list;
}
/** A camellia: a low, wide, dark crown, every leaf with a little sky on it. */
export function camellia(seed: number, far = false): Build { const b = new Build(seed); return cards(b, crown(stems(b, seed, far).ends, seed, far), LEAF, WILD_CELL.camellia, 0.8); }
/** The flowers of that same tree in winter and early spring, each on one of its outer leaves, so that none hangs in the air. */
export function blooms(seed: number, far = false): Build {
  const b = new Build(seed + 7), on = crown(stems(new Build(seed), seed, far).ends, seed, far).filter((c) => c.out > 0.6);
  on.forEach((c, i) => { if (far && i % 2) return; const at = c.at.clone().addScaledVector(c.n, 0.1).addScaledVector(c.u, (b.r() - 0.5) * 0.9).addScaledVector(c.v, (b.r() - 0.5) * 0.9); blossom(b, [at.x, at.y, at.z], c.n.clone().add(vec(0, 0.1, 0)), far ? 0.14 : 0.088, false); }); return b;
}

const CORK = '#6a5c4e', O_BARK = { of: BARK + SKIN.broad } as const;
/** The wood of a sawtooth oak: a stout furrowed trunk on spreading roots, and a few heavy boughs that bend as they go out. The same for the tree and for its acorns. */
function boughs(b: Build, seed: number, far: boolean): V3[] {
  const r = rng(seed * 17 + 3), h = 7 + r() * 1.6, R = 0.34 + r() * 0.06, ends: V3[] = [], tilt = (r() - 0.5) * 0.5, top: V3 = [tilt, h * 0.56, (r() - 0.5) * 0.4];
  b.limb([[0, -0.4, 0], [0, 0.25, 0], [tilt * 0.2, h * 0.16, 0.05], [tilt * 0.7, h * 0.34, -0.06], top, [top[0] * 0.8 + 0.12, h * 0.72, top[2] - 0.15], [top[0], h * 0.86, top[2]]], R * 1.35, 0.03, CORK, { sides: far ? 6 : 12, seg: far ? 5 : 18, w: -0.15, ...O_BARK });
  if (!far) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + r() * 0.6, L = 0.95 + r() * 0.75, c = Math.cos(a), s = Math.sin(a), k = (r() - 0.5) * 0.35; b.limb([[c * R * 0.55, 0.62, s * R * 0.55], [c * R * 1.25, 0.2, s * R * 1.25], [c * L * 0.7 - s * k, 0.045, s * L * 0.7 + c * k], [c * L * 1.2 - s * k * 1.7, -0.09, s * L * 1.2 + c * k * 1.7]], R * 0.46, 0.04, CORK, { sides: 7, seg: 9, w: -0.1, ...O_BARK }); }
  const n = 7; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = i * 2.4 + r() * 0.5, y = h * (0.3 + t * 0.25), L = h * (0.44 - t * 0.15) * (0.85 + r() * 0.3), rise = L * (0.38 + t * 0.75), q = (u: number, side: number, up: number): V3 => [tilt * (0.5 + t * 0.5) + Math.cos(a) * L * u - Math.sin(a) * side, y + rise * up, Math.sin(a) * L * u + Math.cos(a) * side], k = (r() - 0.5) * 0.7, way = [q(0, 0, 0), q(0.3, k * 0.5, 0.2), q(0.62, -k * 0.5, 0.72), q(1, k * 0.3, 1)];
    b.limb(way, R * (0.5 - t * 0.14), 0.03, CORK, { sides: far ? 4 : 8, seg: far ? 3 : 10, w: -0.3, ...O_BARK }); ends.push(way[3]!); for (const [j, from, s] of [[0, way[1]!, 1], [1, way[2]!, -1], [2, way[2]!, 1]] as const) { const e = a + s * (0.75 + r() * 0.5), l = L * (0.36 + r() * 0.16), tip: V3 = [from[0] + Math.cos(e) * l, from[1] + l * (0.35 + r() * 0.45), from[2] + Math.sin(e) * l]; if (!far || j) b.limb([from, [(from[0] + tip[0]) / 2, from[1] + l * 0.1, (from[2] + tip[2]) / 2], tip], R * 0.17, 0.012, CORK, { sides: far ? 3 : 5, seg: far ? 2 : 5, w: -0.5, ...O_BARK }); ends.push(tip); } }
  ends.push([top[0], h * 0.86, top[2]]); return ends;
}
/** Leaves that lie flat about the foot of a tree, seen only while they lie in autumn. */
const strewnLeaves = (r: () => number, n: number, wide: number, size: number): Card[] => [...Array(n)].map(() => { const a = r() * TAU, d = 0.4 + wide * Math.sqrt(r()), e = r() * TAU, s = size * (0.75 + r() * 0.5); return { at: vec(Math.cos(a) * d, 0.09 + r() * 0.05, Math.sin(a) * d), u: vec(Math.cos(e) * s, 0, Math.sin(e) * s), v: vec(Math.sin(e) * s, 0, -Math.cos(e) * s), n: vec(0, 1, 0), tone: 0.7 + r() * 0.5 }; });
/** A sawtooth oak. It turns brown in autumn, lays its leaves about its foot and stands bare in winter. */
export function oak(seed: number, far = false): Build {
  const b = new Build(seed), ends = boughs(b, seed, far), r = rng(seed * 13 + 5), d = vec(0, 0, 0), list: Card[] = [];
  for (const e of ends) for (let i = 0; i < (far ? 5 : 15); i++) { d.set(r() * 2 - 1, r() * 1.6 - 0.55, r() * 2 - 1).normalize(); const size = (far ? 0.72 : 0.46) * (0.8 + r() * 0.45), q = 1.08 * (0.3 + r() * 0.65), face = d.clone().add(vec(r() - 0.5, r() * 1.3, r() - 0.5)).normalize(), u = vec(r() - 0.5, r() - 0.5, r() - 0.5).cross(face).normalize(); list.push({ at: vec(e[0] + d.x * q, e[1] + 0.1 + d.y * q * 0.55, e[2] + d.z * q), v: face.clone().cross(u).multiplyScalar(size), u: u.multiplyScalar(size), n: vec(d.x * 0.6, d.y * 0.6 + 0.6, d.z * 0.6).normalize(), tone: (0.62 + 0.32 * (d.y + 0.55)) * (0.82 + r() * 0.36) }); }
  cards(b, list, '#74843e', WILD_CELL.oak, 0.8, 2); return cards(b, strewnLeaves(r, far ? 7 : 40, 3.2, far ? 0.5 : 0.24), '#74843e', WILD_CELL.oak, 0, 4);
}
/** An acorn in its shaggy cup, `R` across. */
function acorn(b: Build, p: V3, R: number) { const a = b.r() * TAU; b.add(new THREE.SphereGeometry(R, 9, 6), '#8a4f28', { p: [p[0] + Math.cos(a) * R * 0.5, p[1] + R * 0.35, p[2] + Math.sin(a) * R * 0.5], w: 0, shade: (_, y) => (y > p[1] + R * 0.8 ? 1.5 : 0.95) }); b.add(new THREE.ConeGeometry(R * 1.5, R * 1.3, 9, 1, true).rotateX(Math.PI), '#a58a58', { p, w: 0, shade: (_x, _y, _z, i) => (i % 2 ? 0.7 : 1.15) }); }
/** What lies under that oak in autumn until it is gathered. */
export function acorns(seed: number): Build {
  const b = new Build(seed + 3), r = b.r; for (let i = 0; i < 16; i++) { const a = i * 2.4 + r(), d = 0.55 + r() * 1.3; acorn(b, [Math.cos(a) * d, 0.05, Math.sin(a) * d], 0.042 + r() * 0.012); } return b;
}
/** What the kudzu has climbed: 0 low stones, 1 a broken dead tree, 2 a fallen stem. Places on it where leaves lie, with the way out of the heap. */
function heap(seed: number): { kind: number; on: (r: () => number) => [V3, THREE.Vector3] } {
  const kind = Math.round(seed / 17) % 3; return { kind, on: (r) => { const a = r() * TAU, d = Math.sqrt(r()), R = 1.15 * d, x = Math.cos(a) * R, z = Math.sin(a) * R; if (kind === 1 && r() < 0.4) { const t = r(), e = r() * TAU; return [[t * 0.42 + Math.cos(e) * 0.16, 0.3 + t * 1.15, t * 0.1 + Math.sin(e) * 0.16], vec(Math.cos(e), 0.35, Math.sin(e))]; } const ridge = kind === 2 ? Math.exp(-((z - x * 0.2) ** 2) * 5) * 0.36 : kind === 0 ? 0.48 * (1 - d * d) : 0.46 * (1 - d); return [[x, 0.1 + ridge + r() * 0.12, z], vec(x * 0.75, 1, z * 0.75)]; } };
}
/** Kudzu: a heap of leaves in threes over stones or dead wood, with runners creeping out of it. In winter only its bare vines are left. */
export function kudzu(seed: number, far = false): Build {
  const b = new Build(seed), r = rng(seed * 11 + 1), { kind, on } = heap(seed), list: Card[] = [], dead = '#8d8272', vine = '#7b6247';
  if (kind === 0) for (const [x, z, s] of [[0.1, 0, 0.44], [-0.5, 0.35, 0.28], [0.45, -0.42, 0.26]] as const) b.add(rockGeo(seed + Math.round(s * 100), 0.75, 7, far ? 1 : 2), '#8b8a80', { p: [x, 0.02, z], s: [s, s, s], r: [0, seed + x, 0], w: 0 });
  if (kind === 1) { b.limb([[0, -0.2, 0], [0.12, 0.5, 0.02], [0.42, 1.6, 0.1]], 0.13, 0.02, dead, { sides: far ? 4 : 8, seg: far ? 2 : 8, w: -0.05, ...O_BARK }); if (!far) { b.limb([[0.2, 0.75, 0.04], [-0.14, 1.12, -0.1], [-0.42, 1.25, -0.2]], 0.05, 0.015, dead, { sides: 6, seg: 5, w: -0.05, ...O_BARK }); b.limb([[0.3, 1.1, 0.07], [0.62, 1.3, 0.25]], 0.035, 0.01, dead, { sides: 5, seg: 3, w: -0.05, ...O_BARK }); } }
  if (kind === 2) b.limb([[-1.15, 0.1, -0.23], [0, 0.2, 0], [1.1, 0.12, 0.22]], 0.13, 0.08, dead, { sides: far ? 5 : 9, seg: far ? 2 : 8, w: -0.05, ...O_BARK });
  // Vines over the heap, and runners along the ground with a few leaves of their own.
  if (!far) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r() * 0.5, L = i % 2 ? 1.1 + r() * 0.3 : 1.7 + r() * 0.5, k = (r() - 0.5) * 0.7, c = Math.cos(a), s = Math.sin(a), up = kind === 1 ? 0.35 : 0.4; b.limb([[c * 0.1, up, s * 0.1], [c * L * 0.35 - s * k * 0.4, up * 0.62, s * L * 0.35 + c * k * 0.4], [c * L * 0.7 - s * k, 0.05, s * L * 0.7 + c * k], [c * L, 0.03, s * L]], 0.022, 0.008, vine, { sides: 4, seg: 8, w: 0 }); if (L > 1.6) for (const t of [0.78, 0.98]) lay([c * L * t - s * k * (1 - t) * 3, 0.1, s * L * t + c * k * (1 - t) * 3], vec(c * 0.2, 1, s * 0.2), 0.17); }
  for (let i = 0; i < (far ? 26 : 105); i++) { const [p, n] = on(r); lay(p, n, far ? 0.44 : 0.29); }
  return cards(b, list, '#5d7a3c', WILD_CELL.kudzu, 0.35, 2);
  function lay(p: V3, n: THREE.Vector3, size: number) { const face = n.clone().normalize().add(vec((r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9)).normalize(), e = r() * TAU, u = vec(Math.cos(e), 0, Math.sin(e)).cross(face).normalize(), s = size * (0.8 + r() * 0.45); list.push({ at: vec(...p), u: u.clone().multiplyScalar(s), v: face.clone().cross(u).multiplyScalar(s), n: face.clone().add(vec(0, 0.7, 0)).normalize(), tone: (0.62 + 0.5 * Math.min(1, p[1] * 1.6)) * (0.82 + r() * 0.36) }); }
}
/** The flowers of that same kudzu in late summer: upright purple spikes, yellowish buds at the tip. */
export function kudzuBlooms(seed: number): Build {
  const b = new Build(seed + 9), r = b.r, { on } = heap(seed); for (let i = 0; i < 7; i++) { const [p] = on(r), h = 0.36 + r() * 0.12, lean = (r() - 0.5) * 0.1, n = 9; b.limb([p, [p[0] + lean, p[1] + h, p[2]]], 0.007, 0.004, '#7c8a4a', { sides: 3, seg: 1, w: 0.35 }); for (let k = 0; k < n; k++) { const t = 0.25 + k / n * 0.78, e = k * 2.4, w = 0.05 * (1.15 - t * 0.75); b.add(new THREE.OctahedronGeometry(w, 0), t > 0.85 ? '#a9a25a' : k % 3 ? '#8a3f78' : '#a8568a', { p: [p[0] + lean * t + Math.cos(e) * w, p[1] + h * t, p[2] + Math.sin(e) * w], w: 0.35 }); } } return b;
}
