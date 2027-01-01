// What grows on the camellia cape: camellias and yuzu trees, their blossoms and fruit, and what is made of them.
import { Build, clump, rockGeo, rockShade, THREE, vec, type V3 } from './shape.ts';
import { BARK, SKIN } from './surface.ts';

const UP = vec(0, 1, 0), turn = (to: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(UP, to);
/** A single camellia: a cup of overlapping petals round a thick brush of yellow stamens. `R` is half its width. */
export function blossom(b: Build, at: V3, to: THREE.Vector3, R: number, far = false): Build {
  const m = new THREE.Matrix4().compose(vec(...at), turn(to.clone().normalize()), vec(R, R, R)), P: number[] = [], red = new THREE.Color(b.r() < 0.5 ? '#b3141c' : '#c22a26'), deep = new THREE.Color('#6d0a12'), n = far ? 10 : 20, spin = b.r() * 6;
  const lobe = (i: number, k: number): V3 => { const a = i / n * 6.283, w = 0.8 + 0.2 * Math.abs(Math.cos(a * 2.5)), q = [0.12, 0.62, 1][k]! * (k === 2 ? w : 1); return [Math.cos(a + spin) * q, [0, 0.12, 0.46][k]! + (k === 2 ? 0.1 * Math.cos(a * 5) : 0), Math.sin(a + spin) * q]; };
  for (let i = 0; i < n; i++) for (let k = far ? 1 : 0; k < 2; k++) { const A = lobe(i, far ? 0 : k), B = lobe(i, k + 1), C = lobe(i + 1, far ? 0 : k), D = lobe(i + 1, k + 1); P.push(...A, ...C, ...B, ...C, ...D, ...B); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const inv = m.clone().invert(), v = vec(0, 0, 0);
  b.add(g, '#ffffff', { m, vary: 0 }).tone((_, p) => { v.set(...p).applyMatrix4(inv); const d = Math.hypot(v.x, v.z), a = Math.atan2(v.z, v.x) - spin, c = deep.clone().lerp(red, Math.min(1, d * 1.25) * (0.72 + 0.28 * Math.abs(Math.cos(a * 2.5)))); return [c.r, c.g, c.b]; });
  return far ? b : b.add(new THREE.CylinderGeometry(0.27, 0.17, 0.42, 9), '#e2ab2c', { m: m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.27, 0)), vary: 0.08, shade: (_x, _y, _z, i) => 0.8 + (i % 3) * 0.16 });
}
/** A yuzu: a round fruit with a warty skin, dented where the stalk sits. `detail` 0 is for one on a tree, -1 for a tree far away. In sunlight the skin needs a greener yellow, or it looks like an orange. */
export function fruit(b: Build, at: V3, R: number, detail = 1): Build {
  const g = detail < 0 ? new THREE.IcosahedronGeometry(1, 0) : new THREE.SphereGeometry(1, detail ? 22 : 8, detail ? 16 : 6), P = g.attributes.position!; if (detail > 0) { for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + 0.035 * Math.sin(x * 9 + z * 5) * Math.sin(y * 8 + z * 7) + 0.02 * Math.sin(x * 21) * Math.sin(z * 19 + y * 13) - 0.16 * Math.max(0, y - 0.82) / 0.18; P.setXYZ(i, x * k, y * k * 0.88, z * k); } g.computeVertexNormals(); }
  return b.add(g, b.r() < 0.2 ? (detail > 0 ? '#cfb52c' : '#b9bd33') : detail > 0 ? '#e6b01f' : '#dfc424', { p: at, s: R, vary: 0.06, shade: (x, y, z) => 0.94 + 0.08 * Math.sin((x + y) / R * 17) * Math.sin(z / R * 19) });
}
/** Leaves one by one over a round crown: broad, folded along the rib, and turned to the light. */
function leaves(b: Build, c: THREE.Vector3, R: number, n: number, L: number, W: number, col: string, hid: (p: THREE.Vector3) => boolean) {
  const r = b.r, P: number[] = [], N: number[] = [], S: number[] = [], q = vec(0, 0, 0); for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * 1.75, a = i * 2.4 + r() * 0.8, ring = Math.sqrt(Math.max(0, 1 - y * y)), out = vec(Math.cos(a) * ring, y, Math.sin(a) * ring), deep = 0.74 + r() * 0.3, at = c.clone().add(vec(out.x * R, out.y * R * 0.82, out.z * R).multiplyScalar(deep)); if (hid(at)) continue;
    const go = out.clone().multiplyScalar(0.55).add(vec(r() - 0.5, r() * 0.7 - 0.45, r() - 0.5).multiplyScalar(1.5)).normalize(), side = go.clone().cross(out.clone().add(vec(r() - 0.5, 0.5, r() - 0.5))).normalize(), up = side.clone().cross(go).normalize(), l = L * (0.75 + r() * 0.5), w = W * (0.8 + r() * 0.4), tone = (0.5 + 0.5 * Math.max(0, Math.min(1, (deep - 0.7) * 3.2))) * (0.72 + 0.4 * (y * 0.5 + 0.5)) * (0.85 + r() * 0.35);
    const at2 = (t: number, s: number, h: number): V3 => { q.copy(at).addScaledVector(go, l * t).addScaledVector(side, w * s).addScaledVector(up, h * l); return [q.x, q.y, q.z]; }, A = at2(0, 0, 0), E = at2(1, 0, -0.06);
    for (const s of [-1, 1]) { const B = at2(0.27, s * 0.95, 0.14), D = at2(0.66, s * 0.88, 0.12), n1 = up.clone().addScaledVector(side, -s * 0.35).addScaledVector(out, 0.75).normalize(); for (const v of s > 0 ? [A, B, D, A, D, E] : [A, D, B, A, E, D]) { P.push(...v); N.push(n1.x, n1.y, n1.z); S.push(tone * (s > 0 ? 1.06 : 0.9) * (v === B || v === D ? 0.95 : 1.1)); } }
  }
  b.tris(P, N, col, { vary: 0, w: 0.9, shade: (_, __, ___, i) => S[i]! });
}
/** An evergreen that branches just over one's head and carries a close, round crown. `bears` puts something on the outside of it. */
function evergreen(seed: number, o: { h: number; wide: number; col: string; dark: string; bark: string; leaf: number; blade: [number, number]; n: number; bears: (b: Build, at: V3, out: THREE.Vector3) => void }, far: boolean): Build {
  const b = new Build(seed), r = b.r, h = o.h * (0.88 + r() * 0.3), W = o.wide * (0.9 + r() * 0.25), fork = h * 0.26, limbs = far ? 4 : 7; b.limb([[0, -0.35, 0], [0.03, fork * 0.5, 0.02], [0, fork, 0]], h * 0.042, h * 0.034, o.bark, { sides: far ? 5 : 9, seg: 4, w: -0.2, of: BARK + SKIN.broad });
  const lobes: [THREE.Vector3, number][] = [[vec(0, h * 0.8, 0), W * 0.62]]; for (let i = 0; i < limbs; i++) { const a = i / limbs * 6.283 + r() * 0.5, y = h * (i % 2 ? 0.52 : 0.68) + r() * h * 0.08, d = W * (i % 2 ? 0.58 : 0.42), e = vec(Math.cos(a) * d, y, Math.sin(a) * d); b.limb([[0, fork * 0.85, 0], [e.x * 0.5, (fork + y) * 0.52, e.z * 0.5], [e.x, y, e.z]], h * 0.02, 0.012, o.bark, { sides: far ? 3 : 6, seg: far ? 2 : 6, w: -0.4, of: BARK + SKIN.broad }); lobes.push([e, W * (0.46 + r() * 0.12)]); }
  for (const [c, R] of lobes) { if (far) clump(b, [c.x, c.y, c.z], R, 11, o.col, { size: o.leaf * 1.6, flatY: 0.82, up: 0.35, vary: 0.2 }); else { /* a dark inside, so that no sky shows through */ clump(b, [c.x, c.y, c.z], R * 0.72, 16, o.dark, { size: 0.3, flatY: 0.8, up: 0.2 }); b.add(new THREE.IcosahedronGeometry(1, 1), o.dark, { p: [c.x, c.y, c.z], s: [R * 0.4, R * 0.32, R * 0.4], w: 0.5 }); leaves(b, c, R, Math.round(300 * R * R / (W * W * 0.27)), ...o.blade, o.col, (p) => lobes.some(([q, Q]) => q !== c && q.distanceTo(p) < Q * 0.72)); } }
  // Only what no other part of the crown covers is seen from outside.
  for (let i = 0, made = 0; i < o.n * 12 && made < o.n; i++) { const [c, R] = lobes[i % lobes.length]!, out = vec(r() * 2 - 1, r() * 1.7 - 0.6, r() * 2 - 1).normalize(), p = c.clone().add(vec(out.x * R, out.y * R * 0.82, out.z * R).multiplyScalar(far ? 0.9 : 1)); if (lobes.some(([q, Q]) => q !== c && q.distanceTo(p) < Q * 0.9)) continue; made++; o.bears(b, [p.x, p.y, p.z], out); }
  return b;
}
/** A yuzu tree without its fruit. */
const CITRON = { h: 4, wide: 1.45, col: '#66803c', dark: '#2e3c1c', bark: '#6d5f4c', leaf: 0.24, blade: [0.17, 0.042] as [number, number] };
export const yuzu = (seed: number, far = false): Build => evergreen(seed, { ...CITRON, n: 0, bears: () => {} }, far);
/** What it bears in late autumn, heavily: on the outside of the same crown, and what nobody picked lies below it. */
export function yuzuFruit(seed: number, far = false): Build {
  const b = new Build(seed + 400); evergreen(seed, { ...CITRON, n: far ? 28 : 33, bears: (_, p) => { fruit(b, [p[0], p[1] - 0.07, p[2]], far ? 0.1 : 0.088, far ? -1 : 0); if (!far) b.limb([[p[0], p[1] - 0.02, p[2]], [p[0] * 0.95, p[1] + 0.06, p[2] * 0.95]], 0.006, 0.005, '#56643a', { sides: 3, seg: 1 }); } }, far);
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + b.r(), d = 0.7 + b.r() * 1.2; fruit(b, [Math.cos(a) * d, 0.05, Math.sin(a) * d], 0.08, far ? -1 : 0); } return b;
}
/** Camellias the sea has carried over, left in the line of weed the tide leaves: whole blossoms, wet and a little worn. */
export function petals(seed: number): Build {
  const b = new Build(seed), r = b.r; for (let i = 0; i < 34; i++) { const x = (r() - 0.5) * 1.7, z = Math.sin(x * 2.1) * 0.16 + (r() - 0.5) * 0.3, a = (r() - 0.5) * 1.6, l = 0.14 + r() * 0.2; b.limb([[x - Math.cos(a) * l, 0.015, z - Math.sin(a) * l], [x, 0.03 + r() * 0.03, z + (r() - 0.5) * 0.06], [x + Math.cos(a) * l, 0.012, z + Math.sin(a) * l]], 0.011, 0.004, r() < 0.4 ? '#4c4a2a' : '#5f5a34', { sides: 4, seg: 3 }); }
  for (let i = 0; i < 13; i++) { const x = ((i + 0.5) / 13 - 0.5) * 1.5 + (r() - 0.5) * 0.1, z = Math.sin(x * 2.1) * 0.16 + (r() - 0.5) * 0.42; blossom(b, [x, 0.045, z], vec((r() - 0.5) * 1.2, 1, (r() - 0.5) * 1.2), 0.07 + r() * 0.02); } return b;
}
/** Camellias drop whole: a few blossoms lying about, most of them face up. */
export function fallen(seed: number): Build { const b = new Build(seed); for (let i = 0; i < 3; i++) { const a = i * 2.1 + b.r(), d = 0.1 + b.r() * 0.3; blossom(b, [Math.cos(a) * d, 0.035, Math.sin(a) * d], vec((b.r() - 0.5) * 1.1, 1, (b.r() - 0.5) * 1.1), 0.06 + b.r() * 0.015, true); b.add(new THREE.ConeGeometry(0.02, 0.035, 5), '#d9a42c', { p: [Math.cos(a) * d, 0.055, Math.sin(a) * d] }); } return b; }

/** Normals shared by the corners that lie in one place, so that a dented ball stays round. */
function smooth(g: THREE.BufferGeometry) { const P = g.attributes.position!, sum = new Map<string, THREE.Vector3>(), key = (i: number) => `${Math.round(P.getX(i) * 500)}_${Math.round(P.getY(i) * 500)}_${Math.round(P.getZ(i) * 500)}`, a = vec(0, 0, 0), b = vec(0, 0, 0), c = vec(0, 0, 0); for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); b.cross(c); for (let k = 0; k < 3; k++) { const q = key(i + k), s = sum.get(q); if (s) s.add(b); else sum.set(q, b.clone()); } } sum.forEach((v) => v.normalize()); for (let i = 0; i < P.count; i++) { const v = sum.get(key(i))!; g.attributes.normal!.setXYZ(i, v.x, v.y, v.z); } }
/** Black rock of cooled lava: a few lumps grown together, rough and full of holes. */
export function basalt(seed: number, far = false): Build {
  const b = new Build(seed), pits = (x: number, y: number, z: number) => rockShade(x, y, z) * (0.8 + 0.32 * Math.abs(Math.sin(x * 9 + z * 5) * Math.sin(y * 11 - x * 4) * Math.cos(z * 10 + y * 3))); for (let i = 0; i < 5; i++) { const a = i * 2.4 + b.r(), d = i ? 0.45 + b.r() * 0.35 : 0, s = i ? 0.42 + b.r() * 0.26 : 0.82, g = rockGeo(seed * 7 + i, 0.95, 5, far ? 1 : 7), P = g.attributes.position!; for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), n = 1 + 0.11 * Math.sin(x * 5.5 + seed) * Math.sin(z * 6 + y * 4.5) + 0.05 * Math.sin(y * 13 + x * 9) * Math.sin(z * 12 + seed); P.setXYZ(k, x * n, y * n, z * n); } smooth(g); b.add(g, i % 2 ? '#5d5651' : '#4c4743', { p: [Math.cos(a) * d, s * 0.42 + (i === 0 ? 0.08 : b.r() * 0.12), Math.sin(a) * d], s, r: [0, b.r() * 6, 0], shade: pits, vary: 0.07 }); } return b;
}
/** A length of dry stone wall, 2.4 m long, of black field stones laid without mortar. */
export function drywall(seed: number, far = false): Build {
  const b = new Build(seed), r = b.r; for (let row = 0; row < 4; row++) { const n = 6 - (row > 2 ? 1 + Math.floor(r() * 2) : 0); for (let i = 0; i < n; i++) for (const side of row > 2 ? [0] : [-1, 1]) { const s = (0.24 + r() * 0.06) * (row > 2 ? 0.95 : 1); b.add(rockGeo(seed * 31 + row * 13 + i * 3 + side, 0.82, 8, far ? 1 : 2), r() < 0.3 ? '#6d655e' : r() < 0.5 ? '#524c48' : '#5f5853', { p: [((i + 0.5) / n - 0.5) * 2.3 + (row % 2 ? 0.12 : -0.1) + (r() - 0.5) * 0.08, -0.12 + row * 0.27 + (r() - 0.5) * 0.05, side * (0.2 - row * 0.035) + (r() - 0.5) * 0.05], s, r: [r(), r() * 6, r()], shade: rockShade, vary: 0.09 }); } } return b;
}

/** The blossom, the fruit, and slices of it in syrup, as things to hold. */
export const flowerWare = () => { const b = new Build(6); for (const [a, k] of [[0.4, 1], [2.3, 1], [4.2, 1]] as const) b.add(new THREE.SphereGeometry(1, 14, 8), '#3f5c37', { p: [Math.cos(a) * 0.5, 0.05, Math.sin(a) * 0.5], s: [0.36 * k, 0.035, 0.19], r: [0, -a, 0.12], shade: (x, _, z) => 0.85 + 0.25 * Math.abs(Math.sin((x * Math.sin(a) - z * Math.cos(a)) * 9)) }); return blossom(b, [0, 0.1, 0], vec(0.05, 1, 0.12), 0.56); };
export const fruitWare = () => { const b = new Build(4); fruit(b, [0, 0.45, 0], 0.52); b.limb([[0, 0.84, 0], [0.03, 0.98, 0.02]], 0.035, 0.03, '#5d6a38', { sides: 6, seg: 2 }); return b.add(new THREE.SphereGeometry(1, 14, 8), '#55702f', { p: [0.24, 0.95, 0.06], s: [0.26, 0.03, 0.13], r: [0, -0.2, 0.2] }); };
/** Slices of yuzu lying in a crock; ripe ones are clear and golden. */
export function slices(b: Build, ripe: boolean): Build {
  const rind = ripe ? '#d99a1c' : '#e6b828', flesh = ripe ? '#e9b545' : '#f3dc8c'; for (let i = 0; i < 7; i++) { const a = i * 2.4, d = 0.13 * Math.sqrt(i) * 1.15, p: V3 = [Math.cos(a) * d, 0.28 + (6 - i) * 0.012, Math.sin(a) * d], t: V3 = [Math.sin(a) * 0.28, i, -Math.cos(a) * 0.28]; b.add(new THREE.CylinderGeometry(0.165, 0.165, 0.03, 20), rind, { p, r: t }); b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.036, 20), flesh, { p, r: t, vary: 0.03 }); const q = new THREE.Matrix4().compose(vec(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...t)), vec(1, 1, 1)); for (let k = 0; k < 8; k++) b.add(new THREE.BoxGeometry(0.13, 0.004, 0.009), ripe ? '#f6dc94' : '#fbf3d2', { m: q.clone().multiply(new THREE.Matrix4().makeRotationY(k * 0.785)).multiply(new THREE.Matrix4().makeTranslation(0.066, 0.02, 0)) }); } return b;
}
