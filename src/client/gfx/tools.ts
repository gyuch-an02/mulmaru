/** The tools a hand holds, built from what they are made of. They lie along z, the business end forward and the edge down (-y). */
import { prise } from './reef.ts';
import { BREWS } from '../../sim/mix.ts';
import { HEART, SULFUR } from './finds.ts';
import { Build, dyed, rockGeo, STUFF, THREE, vec, type V3 } from './shape.ts';

type Pt = [y: number, z: number];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The same dice for the same numbers, 0 to 1. */
const dice = (a: number, b: number, c: number) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Colours of materials: what cuts or strikes, what it stands on, and what ties it. */
const EDGES: Record<string, string> = dyed({ stone: '#77787a', flint: '#646870', obsidian: '#1c1824', iron: '#aab2ba', star: '#8fa3cc', bone: '#e6dcc4', shell: '#dcc6b2', scrap: '#8a6d58', nails: '#8f959b', claw: '#3a302a' });
const HAFTS: Record<string, string> = dyed({ stick: '#8d6a48', bone: '#d8ccb0', plank: '#b0925f', log: '#6e5338', boltwood: '#3d3027', baleen: '#443c34', bamboo: '#b3a15c' }), STAR_HAFT = '#4a382b';
const TIES: Record<string, [col: string, thick: number]> = { rope: ['#8a7650', 0.0062], gut: ['#b99a80', 0.0042], leather: ['#6b4226', 0.0068], fibre: ['#8f9460', 0.0055], cloth: ['#b8aa8c', 0.0062] };
for (const [k, [c]] of Object.entries(TIES)) dyed({ [k]: c });
for (const c of [STAR_HAFT, '#3a2b22', '#6a4c34', '#7a5a3e', '#6d4a30', '#a5835c']) dyed({ stick: c });
dyed({ plank: '#a88a62' }); dyed({ iron: '#8f979e' }); dyed({ iron: '#59627a' }); dyed({ iron: '#c3cad0' }); dyed({ iron: '#9ea3a4' });
/** Stones that are broken to shape, not ground or forged. */
const KNAPPED = new Set(['flint', 'obsidian']), FORGED = new Set(['iron', 'star', 'scrap']);

/** A thin worked piece: `at(t, v)` is where it lies in the plane of y and z, `t` from its root to its tip and `v` from one edge (-1) to the other, `half` how far each face stands off it. `chip` breaks its faces into flakes. */
export function flake(N: number, M: number, at: (t: number, v: number) => Pt, half: (t: number, v: number) => number, chip = 0, seed = 1, /** colour by place on the piece */ shade?: (t: number, v: number, face: number) => number): THREE.BufferGeometry {
  const P: number[] = [], I: number[] = [], K: number[] = [], C = M + 1, S = C * (N + 1);
  for (const s of [-1, 1]) for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const rim = j === 0 || j === M || i === 0 || i === N, d = (q: number) => (dice(i * 3 + q, j * 7 + (rim ? 0 : s), seed) - 0.5) * chip, t = clamp(i / N + (i === 0 || i === N ? 0 : d(1) * 0.8 / N)), v = clamp((j / M) * 2 - 1 + (rim ? 0 : d(2) * 1.6 / M), -1, 1), [y, z] = at(t, v * (rim ? 1 - Math.abs(d(3)) * 0.22 : 1)); P.push(s * half(t, v) * (1 + d(4) * 0.9), y, z); K.push(shade?.(t, v, s) ?? 1); }
  const p = (i: number) => vec(P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!), side = (a: number, b: number, c: number, s: number) => { const n = p(b).sub(p(a)).cross(p(c).sub(p(a))); if (n.x * s >= 0) I.push(a, b, c); else I.push(a, c, b); };
  for (const [k, s] of [[0, -1], [S, 1]] as const) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = k + i * C + j; side(a, a + 1, a + C, s); side(a + 1, a + C + 1, a + C, s); }
  // The faces are joined round the rim, so a thick back is not a slit.
  const rim: number[] = [...Array.from({ length: N }, (_, i) => i * C), ...Array.from({ length: M }, (_, j) => N * C + j), ...Array.from({ length: N }, (_, i) => (N - i) * C + M), ...Array.from({ length: M }, (_, j) => M - j)], mid = p(Math.floor(N / 2) * C + M / 2).setX(0);
  rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length]!, n = p(a + S).sub(p(a)).cross(p(b).sub(p(a))), out = p(a).setX(0).sub(mid); if (n.dot(out) >= 0) I.push(a, a + S, b, b, a + S, b + S); else I.push(a, b, a + S, b, b + S, a + S); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); if (!chip) g.computeVertexNormals(); g.userData.shade = I.map((i) => K[i]!); return g;
}
/** A bar along points in the plane of y and z. `size(t)` gives half its width (x) and half its height; `square` 1 is round, below it has flats; `rough` makes it uneven. */
function bar(b: Build, pts: Pt[], size: (t: number) => [number, number], col: string, { square = 1, rough = 0, N = 28, sides = 10, seed = 1, flat = false, shade = undefined as ((x: number, y: number, z: number) => number) | undefined } = {}): Build {
  const c = new THREE.CatmullRomCurve3(pts.map(([y, z]) => vec(0, y, z))), P: number[] = [], I: number[] = [], e = (v: number) => Math.sign(v) * Math.abs(v) ** square;
  for (let i = -1; i <= N + 1; i++) { const t = clamp(i / N), o = c.getPointAt(t), d = c.getTangentAt(t), [w, h] = size(t), end = i < 0 || i > N ? 0 : i === 0 || i === N ? 0.86 : 1; for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2 + Math.PI / sides, k = end * (1 + rough * ((dice(Math.round(t * N), j, seed) - 0.5) * 0.7 + Math.sin(t * 9 + a + seed) * 0.3)), x = e(Math.cos(a)) * w * k, n = e(Math.sin(a)) * h * k; P.push(x, o.y + d.z * n, o.z - d.y * n); } }
  for (let i = 0; i < N + 2; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, q = i * sides + ((j + 1) % sides); I.push(a, q, a + sides, q, q + sides, a + sides); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); if (!flat) g.computeVertexNormals(); return b.add(g, col, { shade });
}
/** Cord wound tightly from `a` to `c`, which differ in y or in z, `r(u)` metres out. */
function wind(b: Build, a: V3, c: V3, r: number | ((u: number) => number), [col, thick]: [string, number], turns = Math.max(2, Math.round(Math.hypot(c[1] - a[1], c[2] - a[2]) / (thick * 1.75)))): Build {
  const up = Math.abs(c[1] - a[1]) > Math.abs(c[2] - a[2]), n = turns * 10, pts = Array.from({ length: n + 1 }, (_, i): V3 => { const u = i / n, q = u * turns * Math.PI * 2, R = typeof r === 'number' ? r : r(u), x = mix(a[0], c[0], u) + Math.cos(q) * R, s = Math.sin(q) * R; return [x, mix(a[1], c[1], u) + (up ? 0 : s), mix(a[2], c[2], u) + (up ? s : 0)]; });
  return b.limb(pts, thick, thick, col, { sides: 5, seg: n });
}
/** Cord crossed over both cheeks of a head at `z`: `rx` off its faces, `ry` round the haft, reaching `far` before and behind it. */
function crossed(b: Build, z: number, rx: number, ry: number, far: number, [col, thick]: [string, number], y = 0): Build {
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) b.limb(Array.from({ length: 25 }, (_, i): V3 => { const a = (i / 24) * Math.PI * 2, c = Math.cos(a); return [Math.sign(c) * Math.abs(c) ** 0.55 * rx, y + Math.sin(a) * ry, z + s * Math.sin(a) * far + k * thick * 1.8]; }), thick, thick, col, { sides: 5, seg: 30 });
  return b;
}
/** A haft from `from` to `to` in its material: a peeled branch with knots, a planed stave, a long bone with its knuckles. */
function haft(b: Build, of: string, from: number, to: number, r: number, { tip = 0.92, col = HAFTS[of]!, foot = true } = {}): Build {
  const L = to - from, seed = Math.round(L * 100);
  if (of === 'bone') { bar(b, [[0, from], [0.003, mix(from, to, 0.5)], [0, to]], (t) => { const k = r * (0.86 + 0.34 * Math.abs(2 * t - 1) ** 3); return [k, k * 0.92]; }, col); for (const x of [-0.72, 0.72]) b.ball(r * 1.05, col, { p: [x * r, 0, from], s: [1, 1.05, 0.95] }); return b; }
  if (of === 'baleen') return bar(b, [[0, from], [0.012, mix(from, to, 0.5)], [0, to]], (t) => [r * mix(1, tip, t), r * mix(0.8, tip * 0.7, t)], col, { square: 0.7, sides: 12, N: 24 });
  if (of === 'plank') return bar(b, [[0, from], [0, to]], (t) => { const k = 1 + (foot ? 0.16 * clamp(1 - t * L / 0.07) : 0); return [r * 0.88 * k, r * 1.08 * k * mix(1, tip, t)]; }, col, { square: 0.5, sides: 12, N: 16 });
  const n = Math.max(3, Math.round(L / 0.16)), pts = Array.from({ length: n + 1 }, (_, i): Pt => [(i === 0 || i === n ? 0 : (dice(i, seed, 2) - 0.5) * 0.009), mix(from, to, i / n)]);
  bar(b, pts, (t) => { const k = r * mix(1.04, tip, t) * (1 + (foot ? 0.14 * clamp(1 - t * L / 0.05) : 0)); return [k, k]; }, col, { rough: 0.13, seed, N: Math.round(18 + L * 18) });
  for (let i = 0; i < Math.round(L / 0.24); i++) { const z = mix(from, to, 0.16 + i * 0.24 / L * 0.95), a = dice(i, seed, 5) * 6.3; if (Math.abs(z) > 0.07) b.ball(r * 0.5, col, { p: [Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74, z], s: [1, 1, 1.7], shade: () => 0.72 }); }
  /* the way the lightning went, pale in the char */ if (of === 'boltwood') { const m = Math.max(5, Math.round(L / 0.05)); b.limb(Array.from({ length: m + 1 }, (_, i): V3 => { const a = 0.5 + i * 0.5 + (i % 2 ? 0.6 : -0.25), k = r * mix(1.04, tip, i / m) * 0.96; return [Math.cos(a) * k, Math.sin(a) * k, mix(from + 0.01, to - 0.01, i / m)]; }), 0.0052, 0.0036, HEART, { sides: 4, seg: m * 4 }); }
  return b.add(new THREE.CircleGeometry(r * 0.8, 10), '#c9a878', { p: [0, 0, from - 0.0012], r: [0, Math.PI, 0], of: STUFF.stick! });
}
/** Lays a worked piece in its own light and dark. */
const lay = (b: Build, g: THREE.BufferGeometry, col: string) => { const k = g.userData.shade as number[]; return b.add(g, col, { shade: (_x, _y, _z, i) => k[i]! }); };
/** Scars where flakes were struck off a stone, running in from both edges: 0 in the hollow, 1 on the ridge between two. */
const scar = (t: number, v: number, face: number, n: number, seed: number) => { const half = v < 0 ? 0 : 7, u = t * n + Math.abs(v) * 0.55 * (face * (v < 0 ? 1 : -1)) + Math.sin(t * 11 + half + face * 2 + seed) * 0.42 + half * 0.37, f = u - Math.floor(u); return (2 * f - 1) ** 2; };
/** Half the width of a blade along its length, 1 where it is broadest. */
const LEAF = {
  // A stem for the binding, notches, then shoulders running to the tip in one swelling line.
  stone: (t: number) => (t < 0.14 ? mix(0.46, 0.5, t / 0.14) : t < 0.2 ? mix(0.5, 0.38, (t - 0.14) / 0.06) : t < 0.27 ? mix(0.38, 0.96, ((t - 0.2) / 0.07) ** 0.7) : Math.min(1, 0.96 + (t - 0.27) * 0.6) * (1 - ((t - 0.27) / 0.73) ** 2.1) ** 0.85),
  forged: (t: number) => Math.max(0.2 * clamp((0.2 - t) / 0.08), Math.sin(Math.PI * clamp((t - 0.06) / 0.94) ** 0.62) ** 1.15 * (1 - 0.12 * t)),
  bone: (t: number) => 0.62 * (1 - t ** 2.6) ** 0.8,
};
/** A point with two edges, from its root at `z0` to its tip at `z1`: struck from stone, forged with a ridge down the middle, or carved from bone with teeth along one side. */
export function pointed(of: string, z0: number, z1: number, wide: number, thick: number): THREE.BufferGeometry {
  const at = (w: (t: number, v: number) => number) => (t: number, v: number): Pt => [v * w(t, v), mix(z0, z1, t)], seed = of.length;
  if (FORGED.has(of)) return flake(34, 12, at((t) => wide * LEAF.forged(t)), (t, v) => thick * (0.34 * (1 - Math.abs(v)) + 0.66 * clamp(1 - Math.abs(v) * 3.2) ** 1.3 * (1 - t * 0.7)) * (1 - t ** 6) + 0.0002, 0, 1, (t, v) => (Math.abs(v) > 0.72 ? 1.8 : Math.abs(v) < 0.12 ? 1.25 : 0.6));
  if (of === 'bone') return flake(44, 10, at((t, v) => { const q = (t - 0.34) * 6.2, tooth = v > 0 && q > 0 && q < 3 ? 0.62 * (1 - (q % 1)) * clamp((q % 1) * 9) : 0; return wide * (LEAF.bone(t) + tooth); }), (t, v) => thick * (1 - v * v) ** 0.5 * (1 - t ** 3), 0, 1, (t, v) => 0.8 + 0.35 * Math.abs(v));
  const n = of === 'obsidian' ? 7 : 9; return flake(72, 14, at((t, v) => wide * LEAF.stone(t) * (1 - 0.075 * (1 - scar(t, Math.sign(v) * 1, 1, n, seed)))), (t, v) => thick * (1 - Math.abs(v) ** 1.7) ** 0.75 * (0.62 + 0.42 * scar(t, v, 1, n, seed) ** 0.8 * Math.abs(v) ** 0.3) * (1 - t ** 7), 0, seed, (t, v, f) => 0.5 + 0.85 * scar(t, v, f, n, seed) ** 1.6 + (Math.abs(v) > 0.93 ? 0.3 : 0));
}
/** A blade with one edge: a straight heel, a back at `top` that comes down to the tip over its last part, and a belly that rises to meet it. `deep` is how far the edge lies below, `clip` where the back starts to fall, `curve` where the edge starts to rise. */
const bladed = (b: Build, z0: number, z1: number, top: number, deep: (t: number) => number, thick: number, col: string, { clip = 0.62, curve = 0.55, meet = 0.45, bevel = 0.42, fuller = true } = {}) => lay(b, flake(48, 16, (t, v) => { const tip = mix(-deep(1), top, meet), a = clamp((t - clip) / (1 - clip)), e = clamp((t - curve) / (1 - curve)), hi = mix(top, tip, a ** 1.55), lo = mix(-deep(t), tip, 1 - Math.sqrt(1 - e ** 2.3)) + (t < 0.045 ? 0.004 : 0); return [mix(lo, hi, (v + 1) / 2), mix(z0, z1, t)]; }, (t, v) => { const u = (v + 1) / 2; return (thick * Math.min(1, u / bevel) - (fuller && t < 0.66 && u > 0.6 && u < 0.86 ? thick * 0.45 : 0)) * (1 - 0.35 * t) * (1 - t ** 9) + 0.0002; }, 0, 1, (t, v) => { const u = (v + 1) / 2; return t < 0.045 ? 0.8 : u < 0.1 ? 2.1 : u < bevel ? 1.45 : u < bevel + 0.08 ? 0.9 : fuller && t < 0.66 && u > 0.6 && u < 0.86 ? 0.34 : 0.62; }), col);

/** A flat piece cut to an outline in the plane of y and z, `thick(y, z)` metres through, its edges broken. */
const cut = (b: Build, pts: Pt[], thick: (y: number, z: number) => number, col: string, of: number, shade: (y: number, z: number) => number, turn = false) => { const c = new THREE.CatmullRomCurve3(pts.map(([y, z]) => vec(0, y, z)), true, 'catmullrom', 0.3).getPoints(56), s = new THREE.Shape(c.map((q) => new THREE.Vector2(q.y, q.z))), g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.35, bevelSegments: 2, steps: 1 }), P = g.attributes.position!; for (let i = 0; i < P.count; i++) { const y = P.getX(i), z = P.getY(i), x = (P.getZ(i) - 0.5) / 0.85 * thick(y, z) / 2; if (turn) P.setXYZ(i, y, x + y * y * 1.6 + Math.max(0, z - 0.86) * 0.12, z); else P.setXYZ(i, x, y, z); } g.computeVertexNormals(); const seen: number[] = []; for (let i = 0; i < P.count; i++) seen.push(turn ? shade(P.getX(i), P.getZ(i)) : shade(P.getY(i), P.getZ(i))); return b.add(g, col, { of, shade: (_x, _y, _z, i) => seen[i]! }); };
/** A forged axe head: an eye round the haft, a waist, and a flaring bit ground bright along its edge. */
const axeHead = (b: Build, col: string, k = 1) => cut(b, ([[0.055, 0.425], [0.06, 0.49], [0.01, 0.5], [-0.06, 0.497], [-0.13, 0.54], [-0.165, 0.565], [-0.182, 0.47], [-0.165, 0.375], [-0.13, 0.4], [-0.06, 0.427], [0.01, 0.42]] as Pt[]).map(([y, z]) => [y * k, 0.32 + (z - 0.46) * k]), (y) => 0.052 * Math.min(1, Math.max(0.07, (y / k + 0.185) / 0.14)), col, STUFF.iron!, (y) => (y / k < -0.148 ? 1.75 : y / k < -0.13 ? 1.25 : 0.72));
/** A stone axe head, broad at the edge and blunt behind the haft: ground smooth, or left in its scars. */
const stoneAxe = (b: Build, of: string) => { const rough = KNAPPED.has(of), big = of === 'obsidian' ? 1.12 : 1, sc = (t: number, v: number, f: number) => (rough ? scar(t, v, f, 5, of.length) : 0.6); return lay(b, flake(40, 16, (t, v) => [mix(0.052, -0.178 * big, t) + 0.04 * v * v * (t > 0.5 ? (t - 0.5) * 2 : -(0.5 - t)), 0.322 + v * mix(0.036, 0.07 * big, t ** 0.8) * (1 - 0.06 * (1 - sc(t, v, 1)))], (t, v) => (rough ? 0.032 : 0.034) * (1 - Math.abs(v) ** 2.6) ** 0.5 * (1 - t ** 3) ** 0.8 * Math.min(1, t * 6 + 0.62) * (rough ? 0.68 + 0.4 * sc(t, v, 1) : 1), 0, 1, (t, v, f) => (rough ? 0.5 + 0.85 * sc(t, v, f) ** 1.6 : t > 0.8 ? 1.22 : 0.92) + (t > 0.95 ? 0.25 : 0)), EDGES[of]!); };
/** The blade of a shovel, dished, with a socket and a worn edge. */
const spade = (b: Build, col: string, thick: number) => cut(b, ([[-0.1, 0.83], [0, 0.815], [0.1, 0.83], [0.104, 0.95], [0.09, 1.06], [0.045, 1.15], [0, 1.18], [-0.045, 1.15], [-0.09, 1.06], [-0.104, 0.95]] as Pt[]).map(([y, z]) => [y * 1.08, z - 0.16]), (_, z) => thick * (z > 0.92 ? 0.5 : 1), col, thick > 0.015 ? STUFF.stone! : STUFF.scrap!, (y, z) => (Math.hypot(y / 0.1, (z - 0.79) / 0.21) > 0.98 && z > 0.84 ? 1.5 : 0.9), true).limb([[0, 0.012, 0.6], [0, 0.014, 0.77]], 0.024, 0.012, col, { seg: 2, sides: 9 });

/** The tools of picked materials, by their kind of mixture. The plain ones are made of parts too. */
const MADE: Record<string, (b: Build, parts: string[]) => void> = {
  axe: (b, [head, shaft, tie]) => {
    const forged = FORGED.has(head!), cord = TIES[tie!]!; haft(b, shaft!, -0.14, forged ? 0.375 : 0.4, shaft === 'bone' ? 0.02 : 0.018, head === 'star' && shaft === 'stick' ? { col: STAR_HAFT } : {});
    if (forged) { axeHead(b, head === 'star' ? '#59627a' : EDGES.iron!, head === 'star' ? 1.12 : 1); wind(b, [0, 0, 0.19], [0, 0, 0.25], 0.019, cord); }
    else { stoneAxe(b, head!); crossed(b, 0.322, 0.034, 0.026, 0.05, cord); wind(b, [0, 0, 0.215], [0, 0, 0.265], 0.02, cord); }
  },
  pick: (b, [head, shaft, tie]) => {
    const forged = FORGED.has(head!), cord = TIES[tie!]!, col = EDGES[head!]!; haft(b, shaft!, -0.14, 0.415, shaft === 'plank' ? 0.022 : 0.019);
    const arc: Pt[] = forged ? [[-0.3, 0.26], [-0.155, 0.345], [0, 0.375], [0.155, 0.35], [0.26, 0.3]] : [[-0.27, 0.28], [-0.14, 0.348], [0, 0.37], [0.12, 0.354], [0.21, 0.318]];
    // One end is drawn to a point, the other beaten to a chisel.
    if (forged) { bar(b, arc, (t) => { const q = Math.abs(2 * t - 1), eye = clamp((0.2 - q) / 0.08); return [t > 0.5 ? mix(0.015, 0.03, q ** 2) + eye * 0.014 : mix(0.015, 0.003, q ** 1.6) + eye * 0.014, t > 0.5 ? mix(0.021, 0.003, q ** 1.5) : mix(0.021, 0.003, q ** 1.6)]; }, col, { square: 0.5, sides: 12, N: 44, shade: (_, y) => (y < -0.245 || y > 0.235 ? 1.5 : 0.9) }); wind(b, [0, 0, 0.26], [0, 0, 0.325], 0.021, cord); }
    else { const bone = head === 'bone'; bar(b, arc, (t) => { const q = Math.abs(2 * t - 1), k = (bone ? 0.024 : 0.034) * (1 - q ** 2.4) ** 0.8 + 0.003; return [k * 0.86, k]; }, col, { rough: bone ? 0.1 : 0.55, flat: !bone, sides: bone ? 10 : 7, N: bone ? 30 : 13, seed: 4 }); crossed(b, 0.368, bone ? 0.026 : 0.034, 0.027, 0.045, cord); wind(b, [0, 0, 0.265], [0, 0, 0.315], 0.021, cord); }
  },
  spear: (b, [head, shaft, tie, barb]) => {
    const z = 0.72 + (shaft === 'plank' ? 0.16 : shaft === 'bone' ? -0.1 : 0), col = EDGES[head!]!, forged = FORGED.has(head!), cord = TIES[tie!]!, r = shaft === 'plank' ? 0.0175 : 0.0155;
    haft(b, shaft!, -0.38, z - (forged ? 0.1 : 0.12), r, { tip: 0.86, ...(shaft === 'stick' ? { col: '#6a4c34' } : {}) });
    if (forged) { lay(b, pointed(head!, z - 0.14, z + 0.2, 0.039, 0.011), col); bar(b, [[0, z - 0.21], [0, z - 0.05]], (t) => [mix(0.02, 0.0085, t), mix(0.02, 0.0085, t)], col, { N: 8, sides: 14, shade: () => 0.74 }); b.add(new THREE.TorusGeometry(0.0195, 0.0034, 6, 16), col, { p: [0, 0, z - 0.207] }); wind(b, [0, 0, z - 0.27], [0, 0, z - 0.218], r * 0.92, cord); }
    else { lay(b, pointed(head!, z - 0.155, z + 0.15, head === 'bone' ? 0.034 : 0.043, 0.0145), col); wind(b, [0, 0, z - 0.19], [0, 0, z - 0.115], (u) => mix(r * 0.94, 0.0172, u), cord); crossed(b, z - 0.108, 0.0165, 0.0195, 0.016, cord); }
    if (barb !== '0') for (const [i, q] of [-0.09, -0.16].entries()) for (const s of [-1, 1]) b.limb([[0, s * 0.012, z + q + 0.02], [0, s * 0.045, z + q - 0.012], [0, s * (0.068 - i * 0.008), z + q - 0.06]], barb === 'claw' ? 0.0105 : 0.007, 0.0015, EDGES[barb!]!, { seg: 5, sides: barb === 'claw' ? 9 : 6 });
  },
  knife: (b, [head, shaft, wrap]) => {
    const forged = FORGED.has(head!), cord = TIES[wrap!]!, z = -0.066;
    haft(b, shaft!, z, 0.046, 0.0145, { tip: 1.02, ...(shaft === 'stick' ? { col: '#6d4a30' } : {}) }); wind(b, [0, 0, -0.04], [0, 0, forged ? 0.026 : 0.04], 0.0145, [cord[0], cord[1] * 0.62]);
    if (forged) { bladed(b, 0.044, 0.245, 0.0155, (t) => 0.0175 + 0.004 * Math.sin(t * Math.PI), 0.0034, head === 'star' ? '#59627a' : '#c3cad0'); b.box(0.021, 0.048, 0.008, EDGES.iron!, { p: [0, -0.002, 0.044], round: 0.003, shade: () => 0.62 }); }
    else if (head === 'claw') bar(b, [[-0.004, 0.02], [0.012, 0.09], [0.01, 0.16], [-0.022, 0.232]], (t) => [mix(0.0105, 0.0012, t ** 1.5), mix(0.021, 0.0015, t ** 1.3)], EDGES.claw!, { N: 34, sides: 12, shade: (_, y) => (y > 0.012 ? 1.5 : 0.95) });
    else if (head === 'shell') lay(b, flake(40, 26, (t, v) => [v * 0.036 * Math.sin(Math.PI * (0.16 + t * 0.8)) ** 0.7, mix(0.035, 0.2, t)], (t, v) => 0.0062 * (1 - v * v) ** 0.5 * (1 + 0.3 * Math.sin(v * 19)) * (1 - t ** 4), 0, 1, (t, v) => 0.82 + 0.2 * Math.sin(v * 19) + 0.12 * Math.sin(t * 40)), EDGES.shell!);
    else lay(b, pointed(head!, 0.012, 0.225, 0.029, 0.0105), EDGES[head!]!);
  },
  club: (b, [shaft, head, tie]) => {
    const L = 0.76, log = shaft === 'log', fat = log ? 1.4 : 1, cord = TIES[tie!]!, col = shaft === 'stick' ? '#7a5a3e' : HAFTS[shaft!]!, R = (q: number) => { const z = q / L; return (shaft === 'bone' ? 0.02 + 0.024 * clamp((z - 0.3) / 0.32) ** 2 : mix(0.018, 0.047 * fat, clamp((z - 0.05) / 0.5) ** 1.25) * (z > 0.57 ? Math.sqrt(1 - ((z - 0.57) / 0.085) ** 2 * 0.75) : 1)) + 0.006 * clamp((-0.12 - z) / 0.04); };
    bar(b, [[0, -0.16 * L], [0.004, 0.05 * L], [-0.004, 0.3 * L], [0, 0.64 * L]], (t) => { const k = R(mix(-0.16, 0.64, t) * L); return [k, k]; }, col, { rough: shaft === 'bone' ? 0.06 : 0.17, N: 34, sides: 12, seed: 8 });
    if (shaft === 'bone') for (const s of [-1, 1]) b.ball(0.036, col, { p: [s * 0.03, 0, 0.62 * L], s: [1, 1.05, 0.9] }); else for (let i = 0; i < 5; i++) { const a = i * 2.2 + 0.6, z = (0.33 + i * 0.055) * L, r = R(z); b.ball(0.013 * fat, col, { p: [Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, z], s: [1, 1, 1.4], shade: () => 0.75 }); }
    if (head === 'nails') for (let i = 0; i < 13; i++) { const a = i * 2.4, z = (0.4 + i * 0.017) * L, r = R(z), l = r + 0.042, d = (i % 3 - 1) * 0.008; b.limb([[Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, z], [Math.cos(a) * l, Math.sin(a) * l, z + d]], 0.0042, 0.001, EDGES.nails!, { seg: 1, sides: 6 }); }
    else if (head === 'iron') for (const z of [0.33, 0.39, 0.45]) { const r = R(z) + 0.003; b.add(new THREE.CylinderGeometry(r * 1.03, r, 0.028, 18), EDGES.iron!, { p: [0, 0, z], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + z * 9; b.ball(0.0085, EDGES.iron!, { p: [Math.cos(a) * r, Math.sin(a) * r, z], shade: () => 1.3 }); } }
    else { const y = -0.036 * fat; b.add(rockGeo(11, 0.86, 14, 3), EDGES.stone!, { p: [0, y - 0.03, 0.55 * L], s: [0.062 * fat, 0.066 * fat, 0.075 * fat] }); crossed(b, 0.55 * L, 0.064 * fat, 0.09 * fat, 0.05, cord, y - 0.002); }
    if (head === 'nails') wind(b, [0, 0, 0.2], [0, 0, 0.26], (u) => R(mix(0.2, 0.26, u)) + 0.002, cord); wind(b, [0, 0, -0.06], [0, 0, 0.05], (u) => R(mix(-0.06, 0.05, u)) + 0.001, cord);
  },
  shovel: (b, [head, shaft, tie]) => {
    const col = EDGES[head!]!, r = shaft === 'plank' ? 0.02 : 0.018, wood = HAFTS[shaft!]!; haft(b, shaft!, -0.3, 0.69, r, { foot: false }); if (shaft !== 'bone') b.limb([[-0.062, 0, -0.3], [0, 0.004, -0.305], [0.062, 0, -0.3]], 0.0165, 0.0165, wood, { sides: 9, seg: 8 });
    if (head === 'shell') b.add(flake(18, 14, (t, v) => [v * 0.115 * Math.sin(Math.PI * (0.12 + t * 0.74)) ** 0.6, mix(0.66, 0.98, t) - 0.03 * v * v * t], (t, v) => 0.008 * (1 - v * v) ** 0.4 * (1 + 0.45 * Math.sin(v * 22)) * (1 - 0.6 * t ** 4)).rotateZ(Math.PI / 2), col); else spade(b, col, head === 'stone' ? 0.024 : 0.01);
    wind(b, [0, 0.004, 0.6], [0, 0.004, 0.67], head === 'shell' ? 0.02 : 0.025, TIES[tie!]!);
  },
  rod: (b, [shaft, line, hook, float]) => {
    const r = shaft === 'plank' ? 0.0165 : 0.0145, col = line === 'gut' ? '#e4d8c4' : '#8a7650', t = line === 'gut' ? 0.0022 : 0.0036; haft(b, shaft!, -0.22, 1.12, r, { tip: shaft === 'bone' ? 1 : shaft === 'baleen' ? 0.28 : 0.36, ...(shaft === 'stick' ? { col: '#a5835c' } : {}) });
    if (shaft === 'bamboo') for (const z of [-0.1, 0.07, 0.33, 0.52, 0.69, 0.85, 1]) { const q = r * mix(1, 0.4, (z + 0.22) / 1.34); b.add(new THREE.TorusGeometry(q, 0.0024, 5, 14), '#7d6c38', { p: [0, 0, z] }); }
    wind(b, [0, 0, 0.14], [0, 0, 0.24], r, [col, t * 1.5]); const eyes = [0.45, 0.76, 1.08].map((z) => [0, r * mix(1, 0.4, (z + 0.22) / 1.34) + 0.008, z] as V3); for (const q of eyes) { b.add(new THREE.TorusGeometry(0.0065, 0.0016, 5, 12), EDGES.iron!, { p: q }); wind(b, [0, 0, q[2] - 0.012], [0, 0, q[2] + 0.012], q[1] - 0.007, [col, 0.0018]); } b.limb([[0, r, 0.24], ...eyes], t * 0.55, t * 0.55, col, { seg: 8, sides: 4 });
    b.limb([[0, r + 0.004, 0.2], [0, r + 0.016, 0.14], [0, r + 0.034, 0.105], [0, r + 0.046, 0.125], [0, r + 0.04, 0.15]], 0.0034, 0.0012, EDGES[hook!]!, { seg: 18, sides: 6 }).limb([[0, r + 0.04, 0.15], [0, r + 0.033, 0.136]], 0.0018, 0.0005, EDGES[hook!]!, { seg: 1, sides: 4 });
    if (float === 'pearl') b.ball(0.017, '#efe9e4', { p: [0, r + 0.014, 0.32], vary: 0 }); if (float === 'feather') b.strip([[0, r + 0.006, 0.27], [0, r + 0.02, 0.34], [0, r + 0.026, 0.42]], 0.03, 0.003, '#c9c3b4').limb([[0, r + 0.007, 0.25], [0, r + 0.029, 0.425]], 0.0025, 0.001, '#efe9dc', { sides: 5 });
  },
  torch: (b, [shaft, wick, feed]) => {
    const black = feed === 'charcoal', col = black ? '#1b1918' : feed === 'sulfur' ? '#a8913c' : ({ fibre: '#4a3a28', cloth: '#85745a', sail: '#a8997a' } as Record<string, string>)[wick!]!, fat = wick === 'sail' ? 0.062 : 0.05, R = (u: number) => 0.012 + fat * Math.sin(Math.PI * mix(0.1, 0.94, u)) ** 0.6; haft(b, shaft!, -0.13, 0.3, 0.019);
    b.ball(1, col, { p: [0, 0, 0.33], s: [fat, fat, fat * 1.62], shade: () => 0.6 }); wind(b, [0, 0, 0.25], [0, 0, 0.41], R, [col, 0.008], 11); wind(b, [0, 0, 0.225], [0, 0, 0.255], 0.021, TIES.fibre!);
    if (feed !== '0' && !black) for (let i = 0; i < 6; i++) { const a = i * 1.1, z = 0.35 - (i % 3) * 0.025; b.ball(0.012, feed === 'fat' ? '#cbb98c' : feed === 'dongbaek' ? '#c9a63c' : feed === 'sulfur' ? SULFUR : '#8a4f1c', { p: [Math.cos(a) * fat * 1.08, Math.sin(a) * fat * 1.08, z], s: [1, 1, 1.9] }); }
  },
  bow: (b, [staff, back, , grip]) => {
    const plank = staff === 'plank', wood = plank ? '#a88a62' : HAFTS.stick!, arc: Pt[] = [[-0.625, -0.05], [-0.595, -0.058], [-0.3, 0.1], [0, 0.13], [0.3, 0.1], [0.595, -0.058], [0.625, -0.05]], body = (t: number): [number, number] => { const q = Math.abs(2 * t - 1), hand = clamp((0.15 - q) / 0.05); return [mix(plank ? 0.023 : 0.018, 0.0075, q ** 1.7) * (1 - hand * 0.28), mix(0.0125, 0.0065, q) + hand * 0.006]; };
    bar(b, arc, body, wood, { square: plank ? 0.55 : 0.8, sides: 12, N: 60, rough: plank ? 0 : 0.08, seed: 3 }); const c = new THREE.CatmullRomCurve3(arc.map(([y, z]) => vec(0, y, z))), on = (t: number, up = 0): V3 => { const q = c.getPointAt(t), d = c.getTangentAt(t); return [0, q.y - d.z * up, q.z + d.y * up]; };
    // Horn or iron lies on the belly's other side and is bound on with gut.
    if (back !== '0') for (const s of [0, 1]) { const at = (u: number) => (s ? 1 - u : u), pts = [0.02, 0.1, 0.2, 0.3, 0.38].map((u) => { const q = on(at(u), body(u)[1] + 0.003); return [q[1], q[2]] as Pt; }); bar(b, pts, (u) => [body(u * 0.36 + 0.02)[0] * 0.86, 0.0048 * (1 - u ** 6 * 0.6)], back === 'bone' ? EDGES.bone! : back === 'iron' ? '#8f979e' : back === 'baleen' ? HAFTS.baleen! : (EDGES[back!] ?? '#8f979e'), { square: 0.55, N: 24 }); }
    const gut = TIES.gut!, tied = back !== '0' ? [0.035, 0.13, 0.25, 0.37] : [0.035]; for (const u of tied) for (const s of [0, 1]) { const t = s ? 1 - u : u, a = on(t - 0.008, 0.002), e = on(t + 0.008, 0.002), [w, h] = body(u); wind(b, a, e, Math.max(w, h + (back !== '0' ? 0.004 : 0)) * 0.98, [gut[0], 0.0028]); }
    if (grip !== '0') wind(b, [0, -0.058, 0.128], [0, 0.058, 0.128], 0.0195, [TIES[grip!]?.[0] ?? TIES.leather![0], 0.0052]);
  },
};
/** A solid whose side is drawn by its rows, each with one edge, the other edge and half its thickness; the lines run smoothly through them. `square` 2 is oval, more has flats. */
const solid = (b: Build, rows: [Pt, Pt, number][], col: string, { square = 2.4, N = rows.length * 7, light = 0.9, of = undefined as number | undefined } = {}) => {
  const n = rows.length - 1, line = (get: (r: [Pt, Pt, number]) => number) => (t: number) => { const u = clamp(t) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i, q = (k: number) => get(rows[clamp(k, 0, n)]!), [a, p, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)]; return p + 0.5 * f * (c - a + f * (2 * a - 5 * p + 4 * c - d + f * (3 * (p - c) + d - a))); };
  const [y0, z0, y1, z1, w] = [line((r) => r[0][0]), line((r) => r[0][1]), line((r) => r[1][0]), line((r) => r[1][1]), line((r) => r[2])], turn = (v: number) => Math.sin(v * Math.PI / 2);
  const g = flake(N, 16, (t, v) => { const u = (turn(v) + 1) / 2; return [mix(y0(t), y1(t), u), mix(z0(t), z1(t), u)]; }, (t, v) => w(t) * (1 - Math.abs(turn(v)) ** square) ** (1 / square) + 0.0001); return b.add(g, col, { shade: () => light, of });
};
const WALNUT = '#6b4429', BLUED = '#6a6d70', DARK = '#3a3c3e', BORE = '#0c0c0d'; dyed({ plank: WALNUT }); dyed({ iron: BLUED }); dyed({ iron: DARK });
/** Tools nobody on the island can make. */
const FOUND: Record<string, (b: Build) => void> = {
  bitchang: prise,
  hunting_knife: (b) => { bar(b, [[-0.004, -0.095], [0.001, -0.05], [0, 0], [0, 0.036]], (t) => [0.0125 + 0.002 * Math.sin(t * 6), 0.0165 + 0.003 * Math.cos(t * 7)], '#3a2b22', { square: 0.75 }); for (const z of [-0.06, -0.012]) for (const x of [-1, 1]) b.ball(0.004, '#b8a06a', { p: [x * 0.012, 0, z] }); b.box(0.022, 0.052, 0.01, '#8e8a80', { p: [0, -0.003, 0.04], round: 0.004 }).ball(0.017, '#8e8a80', { p: [0, -0.003, -0.097], s: [0.8, 1.05, 0.5] }); bladed(b, 0.044, 0.235, 0.016, (t) => 0.018 + 0.003 * Math.sin(t * 3), 0.0036, '#c3cad0', { clip: 0.5, curve: 0.6, meet: 0.66 }); },
  machete: (b) => { bar(b, [[-0.014, -0.1], [0, -0.06], [0.002, 0], [0, 0.05]], (t) => [0.0135, 0.0175 + 0.003 * Math.cos(t * 6)], '#2b2622', { square: 0.6 }); for (const z of [-0.055, -0.01, 0.03]) for (const x of [-1, 1]) b.ball(0.0045, '#9ea3a4', { p: [x * 0.013, 0, z] }); bladed(b, 0.045, 0.42, 0.018, (t) => 0.024 + 0.022 * t ** 1.6, 0.0026, '#9ea3a4', { clip: 0.86, curve: 0.72, meet: 0.8, bevel: 0.2, fuller: false }); },
  // A break-action hunting rifle: a walnut stock with its comb and wrist, a hammer, a barrel that begins eight-sided, cloth wound where the wrist has cracked.
  rifle: (b) => {
    solid(b, [[[-0.172, -0.375], [-0.052, -0.392], 0.0205], [[-0.158, -0.3], [-0.044, -0.3], 0.0215], [[-0.126, -0.2], [-0.036, -0.2], 0.0205], [[-0.083, -0.115], [-0.018, -0.12], 0.0175], [[-0.054, -0.055], [-0.002, -0.06], 0.0165], [[-0.044, 0.0], [0.012, 0.0], 0.0175], [[-0.04, 0.03], [0.018, 0.03], 0.018]], WALNUT, { light: 1.05 });
    solid(b, [[[-0.176, -0.384], [-0.049, -0.402], 0.0212], [[-0.175, -0.372], [-0.049, -0.39], 0.0216]], '#2d2320', { N: 4, light: 0.8 });
    solid(b, [[[-0.034, -0.012], [0.026, -0.004], 0.0165], [[-0.036, 0.04], [0.034, 0.03], 0.0195], [[-0.036, 0.1], [0.038, 0.09], 0.0205], [[-0.03, 0.15], [0.036, 0.15], 0.0205], [[-0.022, 0.178], [0.034, 0.178], 0.019]], BLUED, { square: 5, light: 0.95 });
    for (const x of [-1, 1]) { for (const [y, z, r] of [[-0.012, 0.152, 0.0075], [0.008, 0.03, 0.0042], [-0.022, 0.085, 0.0042]] as const) b.add(new THREE.CylinderGeometry(r, r, 0.003, 14), DARK, { p: [x * 0.0203, y, z], r: [0, 0, Math.PI / 2], shade: () => 1.2 }); }
    solid(b, [[[-0.03, 0.18], [0.012, 0.18], 0.0205], [[-0.034, 0.24], [0.012, 0.24], 0.0215], [[-0.03, 0.32], [0.013, 0.32], 0.0195], [[-0.018, 0.395], [0.013, 0.395], 0.0165], [[-0.004, 0.42], [0.013, 0.415], 0.012]], WALNUT, { light: 1.05 });
    bar(b, [[0.02, 0.16], [0.02, 0.34]], (t) => [mix(0.0165, 0.0145, t), mix(0.0165, 0.0145, t)], BLUED, { sides: 8, flat: true, N: 6 }); bar(b, [[0.02, 0.335], [0.02, 0.82]], (t) => [mix(0.0135, 0.0108, t), mix(0.0135, 0.0108, t)], BLUED, { sides: 18, N: 14 });
    b.add(new THREE.TorusGeometry(0.0148, 0.0022, 6, 18), DARK, { p: [0, 0.02, 0.338] }).add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.014, 18), DARK, { p: [0, 0.02, 0.812], r: [Math.PI / 2, 0, 0], shade: () => 1.3 }).add(new THREE.CircleGeometry(0.0062, 14), BORE, { p: [0, 0.02, 0.8205], vary: 0 });
    // Bead and notch stand at the same height, where the eye looks along them.
    b.box(0.006, 0.006, 0.05, DARK, { p: [0, 0.033, 0.785], round: 0.002 }).box(0.0028, 0.016, 0.012, DARK, { p: [0, 0.042, 0.795], round: 0.001 }).ball(0.0024, '#c9b27a', { p: [0, 0.0505, 0.79] }); b.box(0.02, 0.008, 0.03, DARK, { p: [0, 0.037, 0.215], round: 0.002 }); for (const x of [-1, 1]) b.box(0.0075, 0.013, 0.004, DARK, { p: [x * 0.0068, 0.0455, 0.205], round: 0.001 });
    b.limb([[0, -0.034, 0.112], [0, -0.056, 0.102], [0, -0.068, 0.074], [0, -0.062, 0.042], [0, -0.044, 0.018], [0, -0.04, -0.01]], 0.0034, 0.0034, DARK, { sides: 7, seg: 24 }).limb([[0, -0.03, 0.062], [0, -0.044, 0.066], [0, -0.056, 0.058]], 0.0034, 0.0024, BLUED, { sides: 6 });
    b.limb([[0, 0.02, 0.002], [0, 0.036, -0.008], [0, 0.041, -0.022]], 0.0052, 0.0034, DARK, { sides: 7 });
    for (const [y, z] of [[-0.147, -0.29], [-0.022, 0.375]] as const) b.add(new THREE.TorusGeometry(0.009, 0.0018, 6, 14), DARK, { p: [0, y - 0.01, z], r: [0, Math.PI / 2, 0] });
    wind(b, [0, -0.041, -0.1], [0, -0.031, -0.066], 0.0285, ['#a3957a', 0.0046]);
  },
  // An old service pistol: slide, frame, chequered grips worn at the corners.
  pistol: (b) => {
    solid(b, [[[0.02, -0.046], [0.048, -0.043], 0.0118], [[0.02, 0.02], [0.0515, 0.02], 0.0125], [[0.02, 0.1], [0.0515, 0.1], 0.0125], [[0.021, 0.158], [0.05, 0.16], 0.0118]], BLUED, { square: 5, light: 0.95 });
    solid(b, [[[0.002, -0.05], [0.022, -0.052], 0.0105], [[-0.004, -0.01], [0.022, -0.01], 0.0115], [[0.004, 0.05], [0.022, 0.05], 0.0115], [[0.008, 0.13], [0.022, 0.135], 0.0108]], DARK, { square: 4, light: 1.1 });
    for (const x of [-1, 1]) for (let i = 0; i < 7; i++) b.box(0.0012, 0.021, 0.0016, BORE, { p: [x * 0.0123, 0.035, -0.036 + i * 0.0046], round: 0.0004, vary: 0 });
    b.box(0.006, 0.014, 0.034, BORE, { p: [0.0102, 0.0435, 0.055], round: 0.002, vary: 0 }).box(0.005, 0.01, 0.03, '#8f979e', { p: [0.0098, 0.042, 0.055], round: 0.002, shade: () => 0.7 });
    bar(b, [[0.036, 0.15], [0.036, 0.166]], () => [0.0082, 0.0082], '#8f979e', { sides: 16, N: 4, shade: () => 0.75 }); b.add(new THREE.CircleGeometry(0.0052, 14), BORE, { p: [0, 0.036, 0.1668], vary: 0 });
    // The grip leans back; its plates stand proud of the frame.
    solid(b, [[[0.012, -0.05], [0.006, 0.014], 0.0118], [[-0.03, -0.061], [-0.03, -0.004], 0.0122], [[-0.062, -0.07], [-0.06, -0.013], 0.0125], [[-0.088, -0.077], [-0.084, -0.02], 0.0125]], DARK, { square: 4, light: 1.1 }); solid(b, [[[-0.004, -0.05], [-0.006, 0.0], 0.0152], [[-0.035, -0.058], [-0.035, -0.01], 0.0162], [[-0.078, -0.07], [-0.075, -0.023], 0.0158]], WALNUT, { square: 5, light: 1 });
    for (const x of [-1, 1]) { for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const y = -0.018 - i * 0.0085, z = -0.031 - i * 0.0023; b.limb([[x * 0.0161, y + s * 0.007, z - 0.017], [x * 0.0161, y - s * 0.007, z + 0.017]], 0.0005, 0.0005, '#4d2f1c', { seg: 1, sides: 4 }); } b.add(new THREE.CylinderGeometry(0.0036, 0.0036, 0.002, 12), BLUED, { p: [x * 0.0165, -0.042, -0.036], r: [0, 0, Math.PI / 2], shade: () => 1.3 }); }
    solid(b, [[[-0.0875, -0.08], [-0.0835, -0.012], 0.0132], [[-0.0935, -0.081], [-0.0895, -0.013], 0.0132]], BLUED, { N: 3, square: 5, light: 0.8 });
    b.limb([[0, 0.006, 0.066], [0, -0.012, 0.064], [0, -0.024, 0.048], [0, -0.024, 0.026], [0, -0.014, 0.008]], 0.0032, 0.0032, DARK, { sides: 7, seg: 20 }).limb([[0, 0.004, 0.03], [0, -0.008, 0.035], [0, -0.018, 0.031]], 0.0032, 0.0022, BLUED, { sides: 6 }).limb([[0, 0.03, -0.046], [0, 0.041, -0.056], [0, 0.044, -0.063]], 0.0044, 0.0036, DARK, { sides: 7 });
    for (const x of [-1, 1]) b.box(0.0046, 0.008, 0.006, DARK, { p: [x * 0.0052, 0.055, -0.028], round: 0.001 }); b.box(0.003, 0.0085, 0.008, DARK, { p: [0, 0.0548, 0.148], round: 0.001 }).ball(0.0017, '#c9b27a', { p: [0, 0.0572, 0.1435] });
  },
  // A bow of iron-backed plank whose string runs over a wheel at each end.
  pulley_bow: (b) => { MADE.bow!(b, ['plank', 'iron', 'gut', 'leather']); for (const s of [-1, 1]) { b.add(new THREE.TorusGeometry(0.03, 0.0065, 8, 24), BLUED, { p: [0, s * 0.6, -0.052], r: [0, Math.PI / 2, 0] }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.limb([[0, s * 0.6, -0.052], [0, s * 0.6 + Math.cos(a) * 0.029, -0.052 + Math.sin(a) * 0.029]], 0.0036, 0.003, BLUED, { sides: 5, seg: 1 }); } b.ball(0.0075, '#b8a06a', { p: [0.004, s * 0.6, -0.052] }); } b.limb([[0.007, 0.575, -0.036], [0.007, 0, -0.062], [0.007, -0.575, -0.036]], 0.0016, 0.0016, TIES.gut![0], { sides: 4, seg: 8 }); },
  // Crystals in a cage of scrap over a spring that is wound by the key at its side.
  crystal_lamp: (b) => { const tin = '#5a4636', y = (r: number, h: number) => new THREE.Vector2(r, h); b.add(new THREE.TorusGeometry(0.03, 0.0032, 6, 18), '#3c3834', { p: [0, -0.03, 0] }); b.add(new THREE.LatheGeometry([y(0, -0.062), y(0.02, -0.066), y(0.052, -0.094), y(0.058, -0.108), y(0.046, -0.112)], 20), tin, { of: STUFF.scrap! }); b.add(new THREE.LatheGeometry([y(0.046, -0.236), y(0.062, -0.24), y(0.066, -0.262), y(0.066, -0.306), y(0.06, -0.314), y(0, -0.315)], 20), tin, { of: STUFF.scrap! }); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.limb([[Math.cos(a) * 0.053, -0.108, Math.sin(a) * 0.053], [Math.cos(a) * 0.06, -0.17, Math.sin(a) * 0.06], [Math.cos(a) * 0.056, -0.24, Math.sin(a) * 0.056]], 0.0026, 0.0026, '#3c3834', { sides: 5, seg: 6 }); }
    for (const [x, z, h, r, l] of [[0, 0, 0.115, 0.017, 0], [0.02, 0.008, 0.08, 0.012, -0.24], [-0.018, 0.012, 0.085, 0.012, 0.22], [0.002, -0.021, 0.07, 0.011, 0.05]] as const) b.add(new THREE.LatheGeometry([y(r * 0.85, 0), y(r, h * 0.12), y(r * 0.9, h * 0.72), y(0, h)], 6), '#eaf6ff', { p: [x, -0.238, z], r: [z * 9, 0, l], flat: true, shade: () => 1.5 }); b.limb([[0.064, -0.284, 0], [0.09, -0.284, 0]], 0.0045, 0.0045, '#b8a06a', { sides: 7, seg: 1 }); for (const s of [-1, 1]) b.add(new THREE.TorusGeometry(0.0115, 0.0035, 6, 14), '#b8a06a', { p: [0.093, -0.284 + s * 0.0125, 0] }); },
  // A lens ground from one crystal, in a ring of leather with a wooden handle.
  sunglass: (b) => { b.add(new THREE.SphereGeometry(0.052, 28, 14), '#dcecf2', { p: [0, 0, 0.115], s: [0.14, 1, 1], shade: (_, yy, z) => 1 + 0.5 * Math.max(0, yy * 9 + (z - 0.115) * 7) }); b.add(new THREE.TorusGeometry(0.054, 0.0075, 9, 32), TIES.leather![0], { p: [0, 0, 0.115], r: [0, Math.PI / 2, 0] }); bar(b, [[0, 0.062], [0.002, 0], [0, -0.07]], (t) => [0.0095 + 0.003 * Math.sin(t * 3.1), 0.0105 + 0.003 * Math.sin(t * 3.1)], '#8d6e4c', {}); wind(b, [0, 0, 0.044], [0, 0, 0.066], 0.0115, [TIES.leather![0], 0.003]); },
  lantern: (b) => { const y = (r: number, h: number) => new THREE.Vector2(r, h), tin = '#5a4636', wire = '#3c3834'; b.add(new THREE.TorusGeometry(0.03, 0.0032, 6, 18), wire, { p: [0, -0.03, 0] }); b.add(new THREE.LatheGeometry([y(0, -0.062), y(0.014, -0.064), y(0.018, -0.08), y(0.03, -0.086), y(0.034, -0.1), y(0.062, -0.128), y(0.066, -0.142), y(0.05, -0.146)], 20), tin, { of: STUFF.scrap! }); b.add(new THREE.LatheGeometry([y(0.034, -0.146), y(0.046, -0.175), y(0.05, -0.205), y(0.046, -0.24), y(0.036, -0.268)], 18), '#ffd591'); b.add(new THREE.LatheGeometry([y(0.05, -0.262), y(0.06, -0.268), y(0.064, -0.284), y(0.07, -0.308), y(0.066, -0.316), y(0, -0.317)], 20), tin, { of: STUFF.scrap! }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6, q = (r: number, h: number): V3 => [Math.cos(a) * r, h, Math.sin(a) * r]; b.limb([q(0.062, -0.14), q(0.06, -0.2), q(0.061, -0.275)], 0.0028, 0.0028, wire, { sides: 5, seg: 6 }); } b.add(new THREE.TorusGeometry(0.0595, 0.0026, 5, 22), wire, { p: [0, -0.205, 0], r: [Math.PI / 2, 0, 0] }); },
};
/** Along the haft: the middle of a shovel's blade, and the flame of a torch. */
export const REACH = { blade: 0.82, flame: 0.38 };
/** A cartridge standing up, `r` wide and `h` high: a rimmed brass case and a copper-jacketed bullet. */
export const cartridge = (b: Build, x: number, z: number, r: number, h: number, long: boolean, brass = '#b08d4a', lead = '#9a5f3e') => { const q = (l: number[][]) => new THREE.LatheGeometry(l.map(([a, y]) => new THREE.Vector2(a! * r, y! * h)), 26), neck = long ? 0.66 : 1; dyed({ iron: brass }); dyed({ iron: lead }); return b.add(q([[0, 0], [1.02, 0], [1.06, 0.012], [1.06, 0.035], [0.86, 0.045], [0.86, 0.065], [1, 0.085], [0.97, long ? 0.52 : 0.62], [neck * 0.98, long ? 0.6 : 0.63], [neck * 0.97, 0.69], [neck * 0.86, 0.692]]), brass, { p: [x, 0, z] }).add(q(long ? [[0.6, 0.68], [0.6, 0.76], [0.5, 0.86], [0.3, 0.95], [0.12, 0.992], [0, 1]] : [[0.88, 0.68], [0.88, 0.74], [0.8, 0.84], [0.6, 0.93], [0.32, 0.985], [0, 1]]), lead, { p: [x, 0, z] }); };
/** Builds the tool `k` into `b`; false if it is not one of these. */
export function tool(b: Build, k: string): boolean { const m = BREWS[k], f = FOUND[k] ?? (m && MADE[m.mix]); if (!f) return false; (f as (b: Build, parts: string[]) => void)(b, m?.parts ?? []); return true; }
