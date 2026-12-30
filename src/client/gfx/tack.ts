// What a pony wears, cut to its body: a halter, a wooden saddle on a woven pad with room for two, and a pair of baskets.
import { lerp } from '../../sim/rng.ts';
import { STUFF, Build, THREE, vec, type V3 } from './shape.ts';

/** Metres from the ground and along the body, where things lie on a pony standing square. */
const AT = { axis: 0.86, pad: [-0.5, 0.27], arches: [0.22, -0.2], girth: 0.08, stirrup: [0.3, 0.47, 0.13] as V3, baskets: -0.41, poll: [1.42, 0.72], muzzle: [1.06, 0.99] } as const;
/** How high whoever sits in each seat has it under them, above the ground. */
export const PERCH = 1.2;
const HUE = { straw: '#b39a62', edge: '#7d6538', wood: '#7a5635', dark: '#5d4028', seat: '#6b4326', strap: '#4e3220', rope: '#8f7a52', wicker: '#94713f', rim: '#6f5230', cloth: '#a89a80' };
/** The pieces by the bone they hang on, in metres from the ground under a standing pony. */
export interface Tack { halter: THREE.BufferGeometry; saddle: THREE.BufferGeometry; baskets: THREE.BufferGeometry; goods: THREE.BufferGeometry; /** where the rein is tied, on the left */ ring: V3 }
let made: Tack | null = null;

/** Makes the tack for a body of this shape; every coat has the same one. */
export function tack(skin: THREE.BufferGeometry): Tack {
  if (made) return made; const body = new THREE.Mesh(skin, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
  /** The skin as seen from `o` along `d`, `gap` metres clear of it. */
  const on = (o: V3, d: V3, gap: number): V3 => { const way = vec(...d).normalize(), from = vec(...o).addScaledVector(way, 0.8); ray.set(from, way.clone().negate()); ray.far = 0.8; const far = 0.8 - (ray.intersectObject(body)[0]?.distance ?? 0.6); return vec(...o).addScaledVector(way, far + gap).toArray() as V3; };
  /** Round the barrel at `z`: 0 is the back, half a turn the belly. */
  const round = (z: number, a: number, gap: number) => on([0, AT.axis, z], [Math.sin(a), Math.cos(a), 0], gap), steps = (n: number, f: (k: number) => V3): V3[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const sheet = (b: Build, nu: number, nv: number, f: (u: number, v: number) => V3, col: string, of: number) => { const g = new THREE.BufferGeometry(), P: number[] = [], I: number[] = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(...f(i / nu, j / nv)); if (i && j) { const k = i * (nv + 1) + j; I.push(k, k - nv - 2, k - 1, k, k - nv - 1, k - nv - 2); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); b.add(g, col, { of, vary: 0.02 }); };

  const s = new Build(11), [z0, z1] = AT.pad, wide = 1.18, pad = (u: number, v: number) => round(lerp(z0, z1, u), lerp(-wide, wide, v), 0.022); sheet(s, 14, 18, pad, HUE.straw, STUFF.fibre!);
  for (const u of [0, 1]) s.limb(steps(14, (k) => pad(u, k)), 0.014, 0.014, HUE.edge, { of: STUFF.rope }); for (const v of [0, 1]) s.limb(steps(10, (k) => pad(k, v)), 0.014, 0.014, HUE.edge, { of: STUFF.rope });
  for (const [i, z] of AT.arches.entries()) s.limb(steps(12, (k) => { const a = lerp(-0.98, 0.98, k), q = round(z, a, 0.05); q[1] += (i ? 0.035 : 0.06) * Math.max(0, 1 - Math.abs(a) * 1.6); return q; }), 0.021, 0.021, HUE.wood, { of: STUFF.log, seg: 30 });
  for (const a of [-0.86, 0.86]) s.strip(steps(8, (k) => round(lerp(AT.arches[0] + 0.05, AT.arches[1] - 0.05, k), a, 0.045)), 0.085, 0.018, HUE.dark, vec(Math.cos(a), -Math.sin(a), 0).normalize(), { of: STUFF.plank });
  sheet(s, 10, 14, (u, v) => { const a = lerp(-0.8, 0.8, v), q = round(lerp(AT.arches[1] + 0.005, AT.arches[0] - 0.005, u), a, 0.055); q[1] += (Math.abs(u - 0.42) * 2) ** 2 * 0.035 * Math.max(0, 1 - Math.abs(a) * 1.3); return q; }, HUE.seat, STUFF.leather!);
  s.strip(steps(40, (k) => { const a = lerp(-Math.PI, Math.PI, k); return round(AT.girth, a, Math.abs(a) < wide + 0.15 ? 0.03 : 0.008); }), 0.055, 0.008, HUE.strap, vec(0, 0, 1), { of: STUFF.leather });
  for (const q of [1, -1]) { const [x, y, z] = AT.stirrup, at = (dx: number, dy: number): V3 => [q * (x + 0.02) + dx, y + dy, z]; s.strip([round(z, q * 0.86, 0.058), round(z, q * 1.25, 0.05), at(0, 0.13)], 0.028, 0.006, HUE.strap, vec(0, 0, 1), { of: STUFF.leather }); s.limb([at(-0.065, 0), at(-0.055, 0.08), at(0, 0.13), at(0.055, 0.08), at(0.065, 0)], 0.01, 0.01, HUE.wood, { of: STUFF.stick }); s.box(0.15, 0.016, 0.06, HUE.wood, { p: at(0, 0), of: STUFF.plank }); }

  // The halter: one ring round the nose, one behind the ears, joined along the cheeks.
  const h = new Build(12), [py, pz] = AT.poll, [my, mz] = AT.muzzle, down = vec(0, my - py, mz - pz), up = vec(0, mz - pz, py - my).normalize(), face = (t: number, a: number, gap = 0.007): V3 => on([0, py + down.y * t, pz + down.z * t], [Math.sin(a), up.y * Math.cos(a), up.z * Math.cos(a)], gap), loop = (t: number, gap?: number) => steps(24, (k) => face(t, k * Math.PI * 2, gap)), tie = { of: STUFF.rope };
  h.limb(loop(0.62), 0.0085, 0.0085, HUE.rope, tie); h.limb(loop(0.02, 0.016), 0.0085, 0.0085, HUE.rope, tie); for (const q of [1, -1]) { h.limb(steps(6, (k) => face(lerp(0.02, 0.62, k), q * 1.75)), 0.0085, 0.0085, HUE.rope, tie); h.ball(0.017, HUE.rope, { p: face(0.62, q * 1.75), ...tie }); }

  // Baskets of split twigs, slung over the back by two ropes.
  const b = new Build(13), g = new Build(14), tall = 0.36, r0 = 0.135, r1 = 0.18, rings = 9, posts = 16; for (const q of [1, -1]) {
    const x = q * (0.27 + r1), y = 0.66, z = AT.baskets, flat = 0.78, side = (a: number, k: number, out = 0): V3 => { const r = lerp(r0, r1, k ** 0.8) + out; return [x + Math.sin(a) * r * flat, y + tall * k, z + Math.cos(a) * r * 1.15]; };
    sheet(b, 8, 24, (k, a) => side(a * Math.PI * 2, k, -0.01), HUE.rim, STUFF.stick!); sheet(b, 8, 24, (k, a) => side(-a * Math.PI * 2, k, -0.018), HUE.rim, STUFF.stick!);
    for (let i = 0; i < rings; i++) b.limb(steps(32, (k) => side(k * Math.PI * 2, (i + 0.5) / rings, Math.sin(k * Math.PI * posts + i * Math.PI) * 0.006)), 0.012, 0.012, i % 2 ? HUE.wicker : '#a58049', { of: STUFF.stick, seg: 64, sides: 5 });
    for (let i = 0; i < posts; i++) b.limb([side((i / posts) * 6.2832, 0), side((i / posts) * 6.2832, 0.5), side((i / posts) * 6.2832, 1)], 0.007, 0.007, HUE.rim, { of: STUFF.stick, seg: 4, sides: 5 }); b.limb(steps(24, (k) => side(k * Math.PI * 2, 1, 0.002)), 0.019, 0.019, HUE.rim, { of: STUFF.rope, seg: 32 });
    g.add(new THREE.SphereGeometry(1, 18, 12), HUE.cloth, { p: [x, y + tall * 0.93, z], s: [r1 * 0.72, 0.085, r1 * 1.05], of: STUFF.cloth, vary: 0.03 }); g.limb([[x - r1 * 0.5, y + tall + 0.02, z - 0.1], [x, y + tall + 0.065, z], [x + r1 * 0.5, y + tall + 0.02, z + 0.1]], 0.007, 0.007, HUE.rope, { of: STUFF.rope });
  }
  for (const d of [-0.1, 0.1]) { const z = AT.baskets + d, hang = (q: number): V3 => [q * (0.27 + r1 * 0.35), 0.66 + tall, z]; b.limb([hang(-1), ...steps(12, (k) => round(z, lerp(-0.95, 0.95, k), 0.04)), hang(1)], 0.011, 0.011, HUE.rope, { of: STUFF.rope, seg: 30 }); }
  return (made = { halter: h.geo(), saddle: s.geo(), baskets: b.geo(), goods: g.geo(), ring: face(0.62, 1.75) });
}
