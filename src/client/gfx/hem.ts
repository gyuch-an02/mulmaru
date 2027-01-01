// Trousers over low shoes. The sculpted pair ends half way down the shin, tucked into a boot: here it is let down to the shoe,
// straight from the knee, with a turned hem and a few folds. Its attribute `above` is the height over the hem, and 1 on the sculpted part. In boots the sculpted pair is worn as it is.
import { smooth, welded } from './hero.ts';
import { THREE } from './shape.ts';

/** In metres on the unscaled body: where the let-down leg leaves the sculpted one and has left it, the hem at the heel and how much higher it lies on the instep, and how far the cloth stands off the ankle at the side, the front and the back. */
export const HEM = { from: 0.52, full: 0.43, heel: 0.05, instep: 0.045, side: 0.02, front: 0.038, back: 0.014, rings: 20, fold: 0.0045 };
const ease = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** `legs` let down over the ankles of `boots`; both as this body wears them. */
export function letDown(legs: THREE.BufferGeometry, boots: THREE.BufferGeometry): THREE.BufferGeometry {
  const P = Array.from(legs.attributes.position!.array), U = Array.from(legs.attributes.uv!.array), I = Array.from(legs.index!.array), old = P.length / 3, from: number[] = Array.from({ length: old }, (_, i) => i), A = boots.attributes.position!.array, weld = welded(legs), at = (i: number, k: number) => P[i * 3 + k]!;
  const sides = ([-1, 1] as const).map((s) => {
    const box = (X: ArrayLike<number>, lo: number, hi: number) => { const b = [9, -9, 9, -9]; for (let i = 0; i < X.length; i += 3) if (X[i]! * s > 0.01 && X[i + 1]! >= lo && X[i + 1]! <= hi) { b[0] = Math.min(b[0]!, X[i]!); b[1] = Math.max(b[1]!, X[i]!); b[2] = Math.min(b[2]!, X[i + 2]!); b[3] = Math.max(b[3]!, X[i + 2]!); } return b as [number, number, number, number]; };
    return { knee: box(P, 0.49, 0.56), foot: box(A, 0.12, 0.2) };
  });
  /** A point of the straight leg at this height; `a` goes round from the side, and its sine is one in front. */
  const on = (s: number, y: number, a: number, less = 0): [number, number, number] => {
    const { knee: k, foot: f } = sides[s > 0 ? 1 : 0]!, t = Math.min(1, Math.max(0, (0.52 - y) / 0.45)), c = Math.cos(a), z = Math.sin(a), rx = mix((k[1] - k[0]) / 2, (f[1] - f[0]) / 2 + HEM.side, t), rz = mix((k[3] - k[2]) / 2, (f[3] - f[2]) / 2 + (z > 0 ? HEM.front : HEM.back), t);
    const low = ease(0.36, 0.12, y), fold = HEM.fold * low * (Math.sin(y * 84 + z * 2.6 + c * 1.7 * s) * (0.55 + 0.45 * z) + 0.6 * Math.sin(a * 3 + y * 31 + s * 2)) - less;
    return [mix((k[0] + k[1]) / 2, (f[0] + f[1]) / 2, t) + c * (rx + fold), y, mix((k[2] + k[3]) / 2, (f[2] + f[3]) / 2, t) + z * (rz + fold)];
  };
  const round = (i: number) => { const s = at(i, 0) > 0 ? 1 : -1, { knee: k, foot: f } = sides[s > 0 ? 1 : 0]!, t = Math.min(1, Math.max(0, (0.52 - at(i, 1)) / 0.45)); return Math.atan2(at(i, 2) - mix((k[2] + k[3]) / 2, (f[2] + f[3]) / 2, t), at(i, 0) - mix((k[0] + k[1]) / 2, (f[0] + f[1]) / 2, t)); };
  const turn = Array.from({ length: old }, (_, i) => (at(i, 1) < HEM.from ? round(i) : 0));
  // The open edge at the bottom, as the triangles run past it.
  const edges = new Map<string, [number, number]>(); for (let f = 0; f < I.length; f += 3) for (let k = 0; k < 3; k++) { const a = I[f + k]!, b = I[f + ((k + 1) % 3)]!, x = weld[a]!, y = weld[b]!; if (edges.has(`${y},${x}`)) edges.delete(`${y},${x}`); else edges.set(`${x},${y}`, [a, b]); }
  const open = [...edges.values()].filter(([a, b]) => at(a, 1) < 0.4 && at(b, 1) < 0.4), lip = new Set(open.flat());
  for (let i = 0; i < old; i++) { const y = at(i, 1), k = ease(HEM.from, HEM.full, y); if (!k) continue; const q = on(at(i, 0) > 0 ? 1 : -1, y, turn[i]!); P[i * 3] = mix(at(i, 0), q[0], k); P[i * 3 + 2] = mix(at(i, 2), q[2], k); }
  // Ring under ring down to the hem, then the cloth turned in. On the way down the points spread evenly round the leg, for the sculpted edge is ragged.
  const next = new Map(open.map(([a, b]) => [weld[a]!, weld[b]!])), even = new Map<number, number>(); for (const s of [-1, 1]) {
    const first = [...next.keys()].find((i) => at(i, 0) * s > 0); if (first === undefined) continue; const loop = [first]; for (let i = next.get(first)!; i !== first && loop.length < 400; i = next.get(i)!) loop.push(i);
    const way = loop.reduce((w, i, n) => { const d = turn[loop[(n + 1) % loop.length]!]! - turn[i]!; return w + Math.atan2(Math.sin(d), Math.cos(d)); }, 0) > 0 ? 1 : -1, off = loop.map((i, n) => turn[i]! - way * (n / loop.length) * Math.PI * 2), a0 = Math.atan2(off.reduce((q, o) => q + Math.sin(o), 0), off.reduce((q, o) => q + Math.cos(o), 0)); loop.forEach((i, n) => even.set(i, a0 + way * (n / loop.length) * Math.PI * 2));
  }
  const rings = new Map<number, number[]>(), above: number[] = new Array(old).fill(1) as number[]; for (const i of lip) {
    const s = at(i, 0) > 0 ? 1 : -1, a = turn[i]!, b = even.get(weld[i]!) ?? a, d = Math.atan2(Math.sin(b - a), Math.cos(b - a)), top = at(i, 1), hem = HEM.heel + HEM.instep * ease(-0.6, 0.9, Math.sin(b)), list = [i];
    const add = (y: number, less: number, k: number, up: number) => { list.push(P.length / 3); P.push(...on(s, y, a + d * ease(0, 0.4, k), less)); U.push(U[i * 2]!, U[i * 2 + 1]!); from.push(i); above.push(up); };
    for (let r = 1; r <= HEM.rings; r++) { const k = r / HEM.rings, y = mix(top, hem, k); add(y, 0, k, y - hem); } add(hem - 0.0015, 0.0025, 1, 0); add(hem + 0.03, 0.006, 1, 0); rings.set(i, list);
  }
  for (const [a, b] of open) { const x = rings.get(a)!, y = rings.get(b)!; for (let r = 1; r < x.length; r++) I.push(x[r - 1]!, x[r]!, y[r]!, x[r - 1]!, y[r]!, y[r - 1]!); }
  const g = new THREE.BufferGeometry(), n = from.length; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('above', new THREE.BufferAttribute(new Float32Array(above), 1)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); g.setIndex(I);
  for (const k of ['skinIndex', 'skinWeight']) { const w = legs.attributes[k]!, out = new (w.array.constructor as Float32ArrayConstructor)(n * 4); for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) out[i * 4 + c] = w.array[from[i]! * 4 + c]!; g.setAttribute(k, new THREE.BufferAttribute(out, 4, w.normalized)); }
  const all = welded(g), S = smooth(g.attributes.position!.array as Float32Array, I, all), N = new Float32Array(n * 3), was = legs.attributes.normal!.array; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) N[i * 3 + c] = i < old && P[i * 3 + 1]! > HEM.from ? was[i * 3 + c]! : S[all[i]! * 3 + c]!;
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.userData.own = true; return g;
}
