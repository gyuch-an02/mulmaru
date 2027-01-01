// What clings to the rocks under the sea, the rocks with their weed, and the iron, float and net of a diver. Rules in design/gdd/sea-diving.md.
import { clamp, lerp, step } from '../../sim/rng.ts';
import { Build, clump, rockGeo, rockShade, STUFF, THREE, vec, type V3 } from './shape.ts';

const TAU = Math.PI * 2, mix3 = (a: string, b: string, k: number): V3 => { const c = new THREE.Color(a).lerp(new THREE.Color(b), clamp(k)); return [c.r, c.g, c.b]; };
/** A skin over a grid of `m` by `n` squares, wound so that its light side is out when `f` runs round against the clock seen from above. `tone` colours each corner. */
function skin(b: Build, m: number, n: number, f: (u: number, v: number) => V3, tone: (u: number, v: number, p: V3) => V3, o: { of?: number; w?: (x: number, y: number, z: number) => number } = {}) {
  const P: number[] = [], I: number[] = [], C: V3[] = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const p = f(i / m, j / n); P.push(...p); C.push(tone(i / m, j / n, p)); if (i < m && j < n) { const k = j * (m + 1) + i; I.push(k, k + m + 1, k + 1, k + 1, k + m + 1, k + m + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); b.add(g, '#ffffff', { vary: 0, ...o }); return b.tone((i) => C[I[i]!]!);
}
const lay = (b: Build, g: THREE.BufferGeometry, p: V3, s: number, r: V3 = [0, 0, 0]) => b.whole(g.clone().scale(s, s, s).applyMatrix4(new THREE.Matrix4().compose(vec(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), vec(1, 1, 1))));

/** A horned turban about 1 across, lying on its side with the mouth up: a coil that widens as it turns, ribbed along, with two rows of horns on its last turn. `fine` 1 is for a picture, less for the sea floor. */
export function turban(fine = 1, roast = false): THREE.BufferGeometry {
  const b = new Build(11), TURNS = 3.6, grow = 1.68, at = (t: number): { c: V3; r: number; a: number } => { const a = t * TURNS * TAU, k = grow ** ((t - 1) * TURNS); return { c: [Math.cos(a) * 0.27 * k, 0.42 - 0.8 * k, Math.sin(a) * 0.27 * k], r: 0.3 * k, a }; };
  const rib = (v: number) => 0.035 * Math.sin(v * TAU * 9) + 0.02 * Math.sin(v * TAU * 4 + 1), one = roast ? '#8a6a48' : '#59624a', two = roast ? '#4a3626' : '#2f3a30', m = Math.round(90 * fine) + 30, n = Math.round(30 * fine) + 10;
  skin(b, n, m, (v, t) => { const { c, r, a } = at(t), q = -v * TAU, k = r * (1 + rib(v) + 0.03 * Math.sin(a * 11)), out = Math.cos(q) * k; return [c[0] + Math.cos(a) * out, c[1] + Math.sin(q) * k * 1.05, c[2] + Math.sin(a) * out]; }, (v, t) => { const q = Math.sin(t * 61 + v * 9) * Math.sin(t * 23 - v * 31) * 0.5 + 0.5, c = mix3(two, one, q * 0.8 + rib(v) * 7), pale = clamp(rib(v) * 14 - 0.35); return [lerp(c[0], 0.42, pale * 0.5), lerp(c[1], 0.38, pale * 0.5), lerp(c[2], 0.3, pale * 0.5)]; }, { of: STUFF.stone });
  for (const [row, lift, long] of [[0.45, 0.42, 0.26], [0.9, -0.38, 0.2]] as const) for (let i = 0; i < 7; i++) { const t = 1 - (i + row) * 0.3 / 7 * 1.15, { c, r, a } = at(t), d = Math.cos(Math.asin(lift)), p: V3 = [c[0] + Math.cos(a) * r * d * 0.94, c[1] + r * lift, c[2] + Math.sin(a) * r * d * 0.94], l = long * (r / 0.3) * (0.8 + b.r() * 0.35); b.limb([p, [p[0] + Math.cos(a) * l * 0.6, p[1] + l * (lift * 0.5), p[2] + Math.sin(a) * l * 0.6], [p[0] + Math.cos(a - 0.14) * l, p[1] + l * (0.35 + lift * 0.6), p[2] + Math.sin(a - 0.14) * l]], 0.085 * r / 0.3, 0.01, one, { sides: 8, seg: 5, end: '#a08f86', shade: (x, _y, z) => 0.85 + 0.5 * step(0.5, 0.95, Math.hypot(x, z)) }); }
  // The mouth, and the lid that shuts it: thick, pale and wound in a flat coil.
  { const q = at(0); b.ball(q.r * 1.02, two, { p: q.c, of: STUFF.stone }); } const e = at(1), look = (out: number, low: number) => vec(-Math.sin(e.a) + Math.cos(e.a) * out, -low, Math.cos(e.a) + Math.sin(e.a) * out).normalize(), m0 = new THREE.Matrix4().compose(vec(...e.c), new THREE.Quaternion().setFromUnitVectors(vec(0, 0, 1), look(0.3, 0.15)), vec(1, 1, 1)), face = (g: THREE.BufferGeometry, z: number) => ({ g: g.translate(0, 0, z), m: m0 });
  { const q = face(new THREE.TorusGeometry(e.r * 0.93, e.r * 0.1, 8, 34), -0.01); b.add(q.g, roast ? '#8a6a48' : '#6f6f58', { m: q.m, vary: 0.02, of: STUFF.stone }); }
  // Roasted, the foot swells out of the mouth, brown at its edge, and is scored across.
  if (roast) { const R = e.r * 0.84, out = (x: number, y: number) => 0.02 + R * 0.62 * Math.sqrt(Math.max(0, 1 - (x * x + y * y) / (R * R))); b.add(new THREE.SphereGeometry(R, 30, 18).scale(1, 1, 0.62).translate(0, 0, 0.02), '#ffffff', { m: m0, vary: 0.04 }); { const inv = m0.clone().invert(), v = vec(0, 0, 0); b.tone((_, p) => { v.set(...p).applyMatrix4(inv); return mix3('#e2b673', '#7d4f28', clamp((Math.hypot(v.x, v.y) / R - 0.55) * 2.1) + 0.12 * Math.sin(v.x * 50 + v.y * 37)); }); }
    for (const [turn, l] of [[0.6, [-0.42, 0, 0.42]], [0.6 + Math.PI / 2, [-0.3, 0.16]]] as const) for (const o of l) { const c = Math.cos(turn), t = Math.sin(turn), h = Math.sqrt(1 - o * o) * 0.72; b.limb(Array.from({ length: 9 }, (_, k): V3 => { const u = (k / 4 - 1) * h * R, x = c * u - t * o * R, y = t * u + c * o * R; return [x, y, out(x, y) + 0.001]; }), 0.011, 0.007, '#6b4020', { m: m0, sides: 5, seg: 16 }); } }
  else { const g = new THREE.SphereGeometry(e.r * 0.82, 30, 14).scale(1, 1, 0.32).translate(0, 0, 0.015); b.add(g, '#a3946f', { m: m0, vary: 0, of: STUFF.stone }); const pts: V3[] = Array.from({ length: 34 }, (_, i) => { const u = i / 33, a = u * TAU * 2.4, d = e.r * 0.72 * u; return [Math.cos(a) * d, Math.sin(a) * d, 0.015 + e.r * 0.262 * Math.sqrt(Math.max(0.02, 1 - (d / (e.r * 0.82)) ** 2)) + 0.004]; }); b.limb(pts, 0.008, 0.02, '#6f6247', { m: m0, sides: 6, seg: 66 }); }
  // Turned so that the mouth looks at whoever looks at it, a little up and to the side.
  const way = look(0.9, 0.5), to = vec(0.42, 0.34, 1).normalize(); return b.geo().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(way, to)).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(to, 0.75));
}

/** The edge of an ear shell: how far it is from the middle along `a`. */
const ear = (a: number) => 0.5 * (1 + 0.05 * Math.cos(a) + 0.03 * Math.cos(2 * a + 0.6)), FLAT = 0.72, WHIRL: V3 = [0.27, 0, -0.1];
/** An abalone 1 long: the low rough shell with its row of holes; with `up` it lies on its back and shows the pearl and the foot. */
export function abalone(fine = 1, up = false, roast = false): THREE.BufferGeometry {
  const b = new Build(23), m = Math.round(64 * fine) + 16, n = Math.round(30 * fine) + 6, high = 0.25;
  const line = (x: number, z: number) => Math.hypot(x - WHIRL[0], (z - WHIRL[2]) / FLAT), dome = (x: number, z: number, e: number) => high * Math.sqrt(Math.max(0, 1 - e ** 2.4)) * (1 + 0.25 * Math.exp(-(line(x, z) ** 2) * 9)), holes: [number, number][] = Array.from({ length: 6 }, (_, i) => { const a = 2.45 - i * 0.28; return [Math.cos(a) * ear(a) * 0.72, Math.sin(a) * ear(a) * 0.72 * FLAT]; });
  const top = (u: number, v: number): V3 => { const a = -u * TAU, e = v, x = Math.cos(a) * ear(a) * e, z = Math.sin(a) * ear(a) * e * FLAT, w = line(x, z), q = Math.atan2(z - WHIRL[2], x - WHIRL[0]), ring = (Math.sin(w * 58 + Math.sin(q * 3) * 0.7) * 0.006 + Math.sin(q * 9 + w * 15) * Math.sin(w * 24) * 0.008) * clamp(w * 5); let y = dome(x, z, e) + ring * (1 - e ** 8); for (const [hx, hz] of holes) { const d = Math.hypot(x - hx, z - hz); y += 0.02 * Math.exp(-((d / 0.034) ** 2)); } return [x, y, z]; };
  const col = (x: number, z: number): V3 => { const w = line(x, z), a = Math.atan2(z - WHIRL[2], x - WHIRL[0]), near = clamp(w * 4), k = Math.sin(w * 31 + 1) * 0.5 + 0.5, c = mix3('#4b3532', '#8a6258', k * 0.7 + 0.2 * near * Math.sin(a * 7 + w * 17)), p = near * clamp(Math.sin(a * 9 + w * 25) * Math.sin(w * 41 + a * 3) * 1.6 - 0.9), g = near * clamp(Math.sin(a * 5 - w * 14) - 0.55); return [lerp(lerp(c[0], 0.5, p), 0.16, g), lerp(lerp(c[1], 0.42, p), 0.17, g), lerp(lerp(c[2], 0.35, p), 0.1, g)]; };
  if (!up) { skin(b, m, n, (u, v) => top(u, v), (_u, _v, [x, , z]) => col(x, z), { of: STUFF.stone }); for (const [x, z] of holes) { const e = Math.hypot(x, z / FLAT) / ear(Math.atan2(z / FLAT, x)), y = dome(x, z, e) + 0.022; b.add(new THREE.CircleGeometry(0.0165, 14).rotateX(-Math.PI / 2), '#120d0c', { p: [x, y + 0.004, z], r: [z * 0.5, 0, -x * 0.5], vary: 0 }); } return b.geo(); }
  // On its back: the bowl of pearl, its dark rim, and the foot with a frill round it.
  skin(b, m, n, (u, v) => { const [x, y, z] = top(u, v); return [x, -y, -z]; }, (_u, _v, [x, , z]) => col(x, -z), { of: STUFF.stone });
  skin(b, m, n, (u, v) => { const a = -u * TAU, e = v, x = Math.cos(a) * ear(a) * e, z = Math.sin(a) * ear(a) * e * FLAT; return [x, 0.006 - dome(x, z, e) * 0.86, z]; }, (u, v, [x, , z]) => { const h = Math.sin(x * 17 + z * 9) + Math.sin(z * 23 - u * 8), c: V3 = [0.62 + 0.14 * Math.sin(h * 2), 0.68 + 0.12 * Math.sin(h * 2 + 2.1), 0.7 + 0.13 * Math.sin(h * 2 + 4.2)]; const k = step(0.94, 1, v); return [lerp(c[0], 0.17, k), lerp(c[1], 0.11, k), lerp(c[2], 0.09, k)]; });
  const fill = (s: number, y: number, h: number, a0: string, a1: string, frill: number) => skin(b, m, Math.round(n * 0.7), (u, v) => { const a = -u * TAU, wave = 1 + frill * (Math.sin(a * 9) + 0.6 * Math.sin(a * 14 + 1)) * v ** 6, r = ear(a) * s * v * wave; return [Math.cos(a) * r - 0.01, y + h * Math.sqrt(Math.max(0, 1 - v ** 3.4)) + 0.012 * Math.sin(a * 13 + 2) * v ** 5, Math.sin(a) * r * FLAT]; }, (u, v, [x, , z]) => mix3(a0, a1, v ** 5 * 0.9 + 0.12 * Math.sin(x * 50 + u * 9) * Math.sin(z * 43)));
  fill(0.83, -0.05, 0.045, '#8d7558', '#4c3a2c', 0.028); fill(0.66, -0.02, 0.09, roast ? '#dba05a' : '#dcc08c', roast ? '#9a5f2c' : '#a98a5c', 0.012); if (roast) for (let i = -2; i <= 2; i++) b.limb([[i * 0.1 - 0.06, 0.058, -0.12], [i * 0.1, 0.073, 0], [i * 0.1 + 0.06, 0.058, 0.12]], 0.006, 0.006, '#8a5226', { sides: 5, seg: 5 });
  return b.geo();
}

/** A black urchin 1 across over its spines; split open it would show the roe. */
export function urchin(spines = 210, lit = false): THREE.BufferGeometry {
  const b = new Build(31), body = 0.24; b.add(new THREE.SphereGeometry(body, 22, 14), '#1f1619', { s: [1, 0.72, 1], p: [0, 0.2, 0] });
  for (let i = 0; i < spines; i++) { const y = 1 - (i + 0.5) / spines * 1.72, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + b.r() * 0.2, l = (0.5 - body) * (0.72 + b.r() * 0.34), d: V3 = [Math.cos(a) * r, y, Math.sin(a) * r], tip = (k: number): V3 => [d[0] * k, 0.2 + d[1] * k * 0.84, d[2] * k]; if (tip(body + l)[1] < 0.005) continue; b.add(needle(tip(body * 0.9), tip(body + l), 0.0125, spines > 100 ? 5 : 3), lit ? (i % 3 ? '#57404f' : '#8a6c7e') : i % 4 ? '#2a1d24' : '#3c2a35', { vary: 0.18 }); }
  return b.geo();
}
/** A spine from one point to another. */
const needle = (a: V3, c: V3, r: number, sides: number) => { const d = vec(c[0] - a[0], c[1] - a[1], c[2] - a[2]), l = d.length(); return new THREE.CylinderGeometry(r * 0.12, r, l, sides, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), d.normalize())).translate(...a); };

/** A sea cucumber 1 long, soft and covered in warts; dried it is a small, black, hard thing. */
export function cucumber(fine = 1, dry = false): THREE.BufferGeometry {
  const b = new Build(41), R = dry ? 0.13 : 0.165, spine = (t: number): V3 => [(t - 0.5) * 0.96, 0, 0.07 * Math.sin(t * 4.4 + 0.3)], thick = (t: number) => R * (0.4 + 0.6 * Math.sin(Math.PI * clamp(t * 0.94 + 0.03)) ** 0.42) * (1 + 0.05 * Math.sin(t * 19)), red = dry ? '#3a2f2b' : '#4f1a12', light = dry ? '#63524a' : '#7d2f1c';
  const on = (t: number, q: number, k = 1): V3 => { const c = spine(t), r = thick(t) * k * (dry ? 1 + 0.09 * Math.sin(q * 7 + t * 9) : 1); return [c[0], Math.max(0, R * 0.86 + Math.sin(q) * r * 0.9), c[2] + Math.cos(q) * r]; };
  skin(b, Math.round(20 * fine) + 10, Math.round(44 * fine) + 12, (u, v) => { const end = Math.min(1, Math.min(v, 1 - v) * 16); return on(v, u * TAU, Math.sqrt(clamp(end))); }, (u, v) => mix3(red, light, 0.5 + 0.35 * Math.sin(v * 37 + u * 21) * Math.sin(u * 33) + 0.2 * Math.max(0, Math.sin(u * TAU))));
  const many = Math.round((dry ? 46 : 92) * (0.35 + 0.65 * fine)); for (let i = 0; i < many; i++) { const t = 0.05 + 0.9 * ((i * 0.7549) % 1), q = -0.25 + (i * 0.5698 % 1) * (Math.PI + 0.5), h = (dry ? 0.022 : 0.03) * (0.55 + b.r() * 0.9) * (0.7 + 0.6 * Math.abs(Math.cos(q))), a = on(t, q, 0.95), c = on(t, q, 1 + h / R * 1.15); b.limb([a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], c], h * 0.85, h * 0.3, dry ? '#57483f' : '#8a3a20', { sides: fine > 0.5 ? 7 : 4, seg: 3 }); if (!dry && fine > 0.5) b.add(new THREE.SphereGeometry(h * 0.34, 8, 6), '#b8602f', { p: c }); }
  return b.geo();
}

const kept = new Map<string, THREE.BufferGeometry>(), once = (k: string, f: () => THREE.BufferGeometry) => { let g = kept.get(k); if (!g) kept.set(k, g = f()); return g; };
/** Pictures of what is brought up, cooked and dried. */
export const CATCH: Record<string, () => Build> = {
  sora: () => lay(new Build(1), once('sora', () => turban()), [0, 0, 0], 1), sora_c: () => lay(new Build(1), once('sora_c', () => turban(1, true)), [0, 0, 0], 1),
  seonggye: () => lay(new Build(1), once('seonggye', () => urchin(320, true)), [0, 0, 0], 1, [0.3, 0, 0]),
  meongge: () => lay(lay(new Build(1), once('meongge', () => squirts([[0, 0, 1, 0]], 1)), [-0.27, -0.42, 0.05], 0.92, [0.25, 0.3, 0.16]), once('meongge', () => squirts([[0, 0, 1, 0]], 1)), [0.32, -0.46, 0.2], 0.8, [0.35, 2.2, -0.24]),
  muneo: () => lay(new Build(1), once('muneo', () => laidOut(false)), [0, 0, 0], 1), muneo_c: () => lay(new Build(1), once('muneo_c', () => laidOut(true)), [0, 0, 0], 1.1),
  haesam: () => lay(new Build(1), once('haesam', () => cucumber()), [0, 0, 0], 1, [0.5, 0.25, 0.25]), haesam_d: () => { const b = new Build(1); [[-0.2, 0.28, 0.5], [0.18, 0.02, 0.2], [-0.05, -0.26, 0.75]].forEach(([x, y, a], i) => lay(b, once('haesam_d', () => cucumber(1, true)), [x!, y!, i * 0.08], 0.74, [0.5, 0, a! - 0.5])); return b; },
  jeonbok: () => lay(lay(new Build(1), once('jeonbok', () => abalone()), [-0.16, 0.2, -0.1], 1, [0.95, 0, 0.18]), once('jeonbok_up', () => abalone(1, true)), [0.2, -0.28, 0.25], 0.92, [0.95, 0, -0.22]), jeonbok_c: () => lay(new Build(1), once('jeonbok_c', () => abalone(1, true, true)), [0, 0, 0], 1, [0.95, 0, 0.3]),
};
/** One sea squirt standing 1 high on its roots: a leathery egg full of blunt knobs, with the two short mouths it draws water through. */
function squirt(b: Build, fine: number, m: THREE.Matrix4) {
  const K = 62, knobs = Array.from({ length: K }, (_, i) => { const y = 0.94 - 1.72 * (i + 0.5) / K, a = i * 2.39996 + b.r() * 0.35, r = Math.sqrt(Math.max(0, 1 - y * y)); return { d: vec(Math.cos(a) * r, y, Math.sin(a) * r), h: 0.1 + b.r() * 0.09, w: 0.15 + b.r() * 0.06 }; }), q = vec(0, 0, 0), k: number[] = [], M = Math.round(64 * fine) + 16, N = Math.round(46 * fine) + 10;
  const f = (u: number, v: number): V3 => { const a = -u * TAU, e = v * Math.PI, s = Math.sin(e); q.set(Math.cos(a) * s, Math.cos(e), Math.sin(a) * s); let up = 0; for (const o of knobs) { const d = q.distanceTo(o.d) / o.w; if (d < 1.5) up = Math.max(up, o.h * Math.exp(-(d ** 2.6) * 1.1)); } k.push(up); const r = 1 + up, low = q.y < 0 ? 1 - 0.3 * q.y * q.y : 1; return [q.x * r * 0.33 * low, 0.56 + q.y * r * 0.4, q.z * r * 0.33 * low]; };
  let n = 0; skin(b, M, N, f, (_u, v) => { const up = k[n++]! / 0.17, c = mix3(v < 0.5 ? '#9c2a10' : '#a5521a', v < 0.5 ? '#e8641f' : '#e0902f', up * 0.9 + 0.1), e = clamp((v - 0.72) * 3.6), g = mix3('#8b7a4a', '#a7955e', up); return [lerp(c[0], g[0], e), lerp(c[1], g[1], e), lerp(c[2], g[2], e)]; });
  for (const s of [-1, 1]) { const x = s * 0.12, pts: V3[] = [[x * 0.75, 0.86, 0], [x * 0.95, 0.95, 0.008], [x * 1.1, 1.0, 0.012]]; b.limb(pts, 0.13, 0.07, '#b23a18', { sides: fine > 0.5 ? 12 : 6, seg: 5, end: '#3a0f0a' }); if (fine > 0.5) b.add(new THREE.TorusGeometry(0.06, 0.02, 7, 16).rotateX(Math.PI / 2), '#c8481c', { p: [x * 1.1, 1.0, 0.012], r: [0, 0, -s * 0.3] }); }
  /* under two metres of water only a strong red is still red */ if (fine < 0.5) for (const back of [1, 2, 3, 4, 5, 6, 7]) b.tone((_, [x, y, z]) => { const c = mix3('#e83a10', '#ff8434', clamp((Math.hypot(x, (y - 0.56) * 0.82, z) - 0.33) * 16)); return [c[0] * 2.1, c[1] * 1.15, c[2]]; }, back);
  const roots = fine > 0.5 ? 13 : 5; for (let i = 0; i < roots; i++) { const a = i / roots * TAU + b.r() * 0.3, l = 0.24 + b.r() * 0.16; b.limb([[Math.cos(a) * 0.1, 0.2, Math.sin(a) * 0.1], [Math.cos(a) * 0.19, 0.07, Math.sin(a) * 0.19], [Math.cos(a + 0.2) * l, 0.012, Math.sin(a + 0.2) * l]], 0.045, 0.014, '#8b7a4a', { sides: fine > 0.5 ? 7 : 4, seg: 5 }); }
  return b.geo().applyMatrix4(m);
}
/** Sea squirts side by side: [x, z, height, lean]. */
function squirts(at: [number, number, number, number][], fine: number): THREE.BufferGeometry { const b = new Build(31); at.forEach(([x, z, s, l], i) => b.whole(squirt(new Build(40 + i), fine, new THREE.Matrix4().compose(vec(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(l * z * 2, i * 1.9, -l * x * 2)), vec(s, s, s))))); return b.geo(); }

const HIDE = ['#5b352b', '#8f5240', '#a88d78'] as const;
/** The blotched skin of an octopus at a spot. */
const blotch = (x: number, y: number, z: number, cooked = false): V3 => { const q = Math.sin(x * 23 + y * 11) * Math.sin(z * 27 - y * 17) + 0.5 * Math.sin(x * 61 + z * 47) * Math.sin(y * 53 + z * 31), pale = clamp(q * 1.3 - 0.55); if (cooked) return mix3('#7c2c2b', '#b4574a', 0.5 + q * 0.45); const c = mix3(HIDE[0], HIDE[1], 0.5 + q * 0.6), l = new THREE.Color(HIDE[2]); return [lerp(c[0], l.r, pale * 0.7), lerp(c[1], l.g, pale * 0.7), lerp(c[2], l.b, pale * 0.7)]; };
/** An arm along points, thick at `w` and ending in a thread, with two rows of suckers towards `under`. */
function arm(b: Build, pts: V3[], w: number, under: (t: number) => THREE.Vector3, fine: number, cooked = false) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => vec(...p))), cup = cooked ? '#e3b5a2' : '#cdb7a2', n = Math.round(6 + 15 * fine); b.limb(pts, w, w * 0.1, '#ffffff', { sides: fine > 0.5 ? 12 : 6, seg: Math.round(10 + 34 * fine), vary: 0 }); /* the limb, and the lid on its thick end */ for (const back of w > 0.05 ? [1, 2] : [1]) b.tone((_, [x, y, z]) => blotch(x, y, z, cooked), back);
  for (let i = 1; i < n; i++) { const t = i / n * 0.93 + 0.03, p = c.getPointAt(t), go = c.getTangentAt(t), d = under(t).clone(); d.addScaledVector(go, -d.dot(go)).normalize(); const s = go.clone().cross(d), r = lerp(w, w * 0.1, t), k = r * 0.36; for (const e of [-1, 1]) { const q = p.clone().addScaledVector(d, r * 0.84).addScaledVector(s, e * r * 0.46), turn = new THREE.Quaternion().setFromUnitVectors(vec(0, 0, 1), d), m = new THREE.Matrix4().compose(q, turn, vec(1, 1, 1)); if (fine > 0.5) { b.add(new THREE.TorusGeometry(k * 0.8, k * 0.36, 4, 9), cup, { m, vary: 0.06 }); b.add(new THREE.CircleGeometry(k * 0.62, 10), cooked ? '#a8584c' : '#7d5a4c', { m: m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, k * 0.08)) }); } else if (i % 2) b.add(new THREE.SphereGeometry(k * 1.15, 5, 4), '#a58d7b', { m }); } }
}
/** The bag and the head of an octopus with its eyes: the bag lies back along -z, the arms leave from about 0. `lift` raises the head. */
function bagOf(b: Build, fine: number, cooked = false) {
  const wart = (x: number, y: number, z: number) => 1 + (0.02 * Math.sin(x * 37 + z * 9) * Math.sin(y * 41 + z * 33) + 0.014 * Math.sin(x * 83) * Math.sin(z * 79 + y * 61)) * (cooked ? 0.5 : 1), lump = (r: V3, c: V3, lean: number) => { const M = Math.round(44 * fine) + 12, N = Math.round(30 * fine) + 8; skin(b, M, N, (u, v) => { const a = -u * TAU, e = v * Math.PI, s = Math.sin(e), x = Math.cos(a) * s, y = Math.cos(e), z = Math.sin(a) * s, k = wart(x, y, z), Y = y * r[1] * k, Z = z * r[2] * k; return [c[0] + x * r[0] * k, c[1] + Y * Math.cos(lean) - Z * Math.sin(lean), c[2] + Y * Math.sin(lean) + Z * Math.cos(lean)]; }, (_u, _v, p) => blotch(...p, cooked)); };
  lump([0.225, 0.2, 0.33], [0, 0.3, -0.4], 0.28); lump([0.17, 0.155, 0.2], [0, 0.26, -0.06], -0.1); lump([0.2, 0.11, 0.2], [0, 0.15, 0.06], 0);
  for (const s of [-1, 1]) { b.ball(0.075, '#ffffff', { p: [s * 0.115, 0.375, -0.03], s: [0.85, 0.9, 1.05], vary: 0 }); b.tone((_, p) => blotch(...p, cooked)); if (fine > 0.3) { const m = new THREE.Matrix4().compose(vec(s * 0.158, 0.39, -0.015), new THREE.Quaternion().setFromUnitVectors(vec(0, 0, 1), vec(s, 0.28, 0.32).normalize()), vec(1, 1, 1)); b.add(new THREE.SphereGeometry(0.04, 16, 10).scale(1, 0.8, 0.5), cooked ? '#d9c8b4' : '#c9a040', { m }); b.add(new THREE.SphereGeometry(0.02, 12, 8).scale(1.35, 0.42, 0.5), '#0e0b0a', { m: m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.0135)) }); } }
  if (fine > 0.3) b.limb([[0.13, 0.2, -0.1], [0.19, 0.19, -0.02], [0.2, 0.2, 0.05]], 0.036, 0.028, cooked ? '#8f3c35' : '#7a4a3c', { sides: 10, seg: 8, end: '#22120e' });
}
/** An octopus lying with its arms about it, curled when it is roasted. */
function laidOut(cooked: boolean): THREE.BufferGeometry {
  const b = new Build(53); bagOf(b, 1, cooked); for (let i = 0; i < 8; i++) { const a = (i - 3.5) / 3.5 * 2.15, turn = (i % 2 ? 1 : -1) * (cooked ? 1.5 : 1), l = (cooked ? 0.62 : 0.86) + (i % 3) * 0.1; b.r(); const pts: V3[] = Array.from({ length: 12 }, (_, j) => { const t = j / 11, q = a * 0.95 + turn * (cooked ? 0.9 : 0.34) * Math.sin(t * (cooked ? 4.2 : 4.9) + (i % 3) * 0.5) * t, e = 0.1 + l * (cooked ? 0.95 : 1.1) * (t < 0.72 ? t : 0.72 + 0.1 * Math.sin((t - 0.72) * 11)); return [Math.sin(a) * 0.1 + Math.sin(q) * e * 0.95, 0.1 * (1 - t) ** 2 + 0.065 * (1 - t) + 0.012 + 0.05 * Math.sin(t * 8 + i) ** 2 * (1 - t), 0.06 + Math.cos(q) * e * 0.8]; }); arm(b, pts, 0.084, () => vec(Math.cos(a) * turn, 0.35, -Math.sin(a) * turn), 1, cooked); } return b.geo();
}
/** An octopus in its hole, as seen from above: the dark under the rock, the head in it, some arms out over the edge and the shells of what it ate. It looks along z. */
function denned(): THREE.BufferGeometry {
  const b = new Build(57); b.ball(0.3, '#0c0e10', { p: [0, 0.1, -0.2], s: [1.35, 0.62, 0.8], vary: 0 }); { const o = new Build(58); bagOf(o, 0.3); b.whole(o.geo().scale(0.8, 0.8, 0.8).translate(0, 0.02, 0.02)); }
  ([[[0.06, 0.13, 0.08], [0.2, 0.1, 0.24], [0.4, 0.05, 0.3], [0.56, 0.04, 0.2], [0.52, 0.05, 0.08], [0.43, 0.05, 0.12]], [[-0.04, 0.13, 0.08], [-0.13, 0.1, 0.3], [-0.06, 0.05, 0.5], [0.08, 0.04, 0.6], [0.17, 0.05, 0.52], [0.1, 0.05, 0.46]], [[-0.08, 0.14, 0.06], [-0.28, 0.11, 0.18], [-0.48, 0.05, 0.16], [-0.64, 0.04, 0.28], [-0.58, 0.05, 0.4], [-0.5, 0.05, 0.36]], [[0.08, 0.14, 0.04], [0.26, 0.15, 0.06], [0.42, 0.12, -0.06], [0.5, 0.1, -0.2]]] as V3[][]).forEach((pts, i) => arm(b, pts, 0.066, (t) => vec(i % 2 ? 1 : -1, 0.5, t), 0.42));
  for (const [x, z, a, s, up] of [[0.36, 0.56, 0.4, 0.15, 1], [-0.24, 0.68, 2.2, 0.17, 1], [0.1, 0.82, 4, 0.13, 0], [-0.46, 0.62, 5.2, 0.12, 1]] as const) b.add(new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, Math.PI / 2), up ? '#d6cfc0' : '#8d7a68', { p: [x, 0.02, z], s: [s * 0.62, s * 0.3, s * 0.44], r: [0, a, 0.15], shade: (px, _y, pz) => 0.85 + 0.15 * Math.sin(Math.hypot(px - x, pz - z) * 130) });
  return b.geo();
}
/** An octopus shooting off backwards, its bag ahead along -z and the arms drawn out behind it. */
function swimming(): THREE.BufferGeometry { const b = new Build(59); bagOf(b, 0.3); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = Math.cos(a), y = Math.sin(a); arm(b, [[x * 0.08, 0.2 + y * 0.06, 0.06], [x * 0.13, 0.2 + y * 0.1, 0.3], [x * 0.1, 0.2 + y * 0.08, 0.6], [x * 0.05 + 0.03, 0.2 + y * 0.03, 0.92]], 0.055, () => vec(-x, -y, 0), 0.3); } return b.geo().scale(0.85, 0.85, 0.85); }
/** An anemone 1 across: a stout column stuck with grit of shell, and rows of short thick feelers, green with a tip of pink. */
function anemone(b: Build, [x, z]: [number, number], s: number, lean: number) {
  const q = new Build(61 + Math.round(x * 50)); q.add(new THREE.LatheGeometry([[0.3, 0], [0.27, 0.12], [0.255, 0.26], [0.3, 0.37], [0.2, 0.4], [0.07, 0.37], [0.001, 0.35]].map(([r, y]) => new THREE.Vector2(r, y)), 20), '#8c9560', { shade: (px, y, pz) => (y > 0.33 ? 0.75 + 0.3 * Math.sin(Math.atan2(pz, px) * 20) * clamp(Math.hypot(px, pz) * 5) : 0.85) });
  for (let i = 0; i < 30; i++) { const a = i * 2.4, y = 0.03 + (i % 7) * 0.046, r = 0.275 - Math.sin(y * 9) * 0.01; q.add(new THREE.SphereGeometry(0.024 + q.r() * 0.02, 5, 3), ['#cfc4ae', '#9a8a72', '#e2dccd'][i % 3]!, { p: [Math.cos(a) * r, y, Math.sin(a) * r], s: [1, 0.8, 0.6], r: [q.r() * 3, a, 0] }); }
  for (const [n, r, l, up] of [[9, 0.19, 0.17, 0.95], [13, 0.245, 0.21, 0.62], [16, 0.29, 0.25, 0.25]] as const) for (let i = 0; i < n; i++) { const a = (i + r * 9) / n * TAU + q.r() * 0.1, c = Math.cos(a), t = Math.sin(a), k = l * (0.85 + q.r() * 0.3), P = (d: number, h: number): V3 => [c * (r + d * k), 0.38 + h * k, t * (r + d * k)], e = P(1 - up * 0.45, up + 0.1); q.limb([P(0, 0), P(0.5 * (1 - up * 0.3), up * 0.75 + 0.12), e], 0.049, 0.026, i % 3 ? '#a3b873' : '#8fa763', { sides: 5, seg: 4 }); q.add(new THREE.SphereGeometry(0.031, 5, 4), '#d98ca0', { p: e }); }
  b.whole(q.geo().applyMatrix4(new THREE.Matrix4().compose(vec(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, x * 9, lean)), vec(s, s, s))));
}
const nettles = (): THREE.BufferGeometry => { const b = new Build(60); anemone(b, [0.34, 0.1], 0.6, -0.12); anemone(b, [0.12, 0.42], 0.48, 0.1); return b.geo(); };
/** Mussels grown together in a tuft, their points down in the rock and their blunt ends up, 1 across. */
function tuft(): THREE.BufferGeometry {
  const b = new Build(17), N = 30; for (let i = 0; i < N; i++) { const d = Math.sqrt((i + 0.5) / N), a = i * 2.4, l = 0.19 + b.r() * 0.08, lean = d * 0.85 + (b.r() - 0.5) * 0.5, out = a + (b.r() - 0.5) * 0.9, twist = b.r() * 6.28, g = new THREE.SphereGeometry(1, 12, 9), p = g.attributes.position!;
    for (let j = 0; j < p.count; j++) { const y = p.getY(j), w = 0.36 + 0.64 * clamp((y + 1) / 1.5) ** 0.7; p.setXYZ(j, p.getX(j) * 0.52 * w, y, p.getZ(j) * 0.34 * w); } g.computeVertexNormals(); g.scale(l, l, l).rotateY(twist).translate(0, l * 0.8, 0).rotateZ(-lean).rotateY(-out).translate(Math.cos(a) * d * 0.36, 0.13 * (1 - d * d), Math.sin(a) * d * 0.36);
    b.add(g, ['#2c3550', '#232a3d', '#3a4260', '#463f4a'][i % 4]!, { shade: (_, y) => 0.7 + 1.1 * clamp((y - 0.12) / 0.3), vary: 0.1 }); }
  return b.geo();
}
/** The same small, on a rock of the sea bed: how long each is there in metres, a little more than in life, for they are seen from far above. */
const CLINGS: Record<string, [() => THREE.BufferGeometry, number]> = { mussel: [tuft, 0.42], sora: [() => turban(0.3), 0.2], seonggye: [() => urchin(70), 0.26], haesam: [() => cucumber(0.3), 0.36], jeonbok: [() => abalone(0.4), 0.24], meongge: [() => squirts([[0, 0, 1, 0.1], [0.62, 0.1, 0.86, 0.35], [-0.5, 0.32, 0.92, 0.35], [0.12, 0.62, 0.78, 0.4], [-0.1, -0.56, 0.84, 0.4]], 0.22), 0.22], muneo: [denned, 0.84], muneo_swim: [swimming, 0.84], nettle: [nettles, 0.42] };
export const clinging = (k: string) => () => { const [f, s] = CLINGS[k]!; return lay(new Build(2), once(`on_${k}`, f), [0, k === 'sora' ? 0.07 : 0, 0], s); };

/** The boulders of a reef, in metres about its middle: place, size and how flat. */
const HEAP: [number, number, number, number][][] = [[[0, 0, 0.95, 0.5], [1.1, 0.5, 0.62, 0.6], [-0.95, 0.72, 0.7, 0.55], [-0.5, -1.02, 0.66, 0.5], [0.85, -0.85, 0.52, 0.62], [1.95, -0.3, 0.34, 0.6], [-1.9, -0.3, 0.38, 0.6]], [[0.2, 0.1, 1.02, 0.46], [-1.0, -0.25, 0.68, 0.58], [0.6, 1.1, 0.6, 0.55], [1.25, -0.45, 0.55, 0.6], [-0.35, -1.15, 0.5, 0.6], [-1.3, 1.25, 0.36, 0.6], [1.7, 1.2, 0.3, 0.7]], [[-0.25, 0.15, 0.9, 0.55], [0.9, 0.1, 0.74, 0.5], [-0.1, 1.15, 0.6, 0.52], [0.1, -1.05, 0.64, 0.5], [-1.25, -0.5, 0.5, 0.62], [1.7, 1.0, 0.32, 0.6], [-1.6, 1.0, 0.34, 0.6]]];
export const HEAPS = HEAP.length;
/** One of the heaps of rock under the sea, grown over with pink crust and dark weed. */
export function heapOf(i: number): Build { const b = new Build(60 + i); HEAP[i]!.forEach(([x, z, r, flat], j) => b.add(rockGeo(i * 17 + j * 5 + 2, 1, 8, r > 0.6 ? 4 : 3), ['#5f5c50', '#69604f', '#575a4c'][j % 3]!, { p: [x, r * flat * 0.32, z], s: [r, r * flat, r * 0.94], r: [0, j * 1.3, 0], shade: rockShade, vary: 0.1 })); return b; }
const probe = new THREE.Raycaster(), solid = new Map<number, THREE.Mesh>();
/** How high the rock of heap `i` stands over the bottom at a spot about its middle, and how it slopes there. */
export function onHeap(i: number, x: number, z: number): { y: number; lean: [number, number] } {
  let m = solid.get(i); if (!m) { solid.set(i, m = new THREE.Mesh(heapOf(i).geo(), new THREE.MeshBasicMaterial())); m.updateMatrixWorld(); } probe.set(vec(x, 4, z), vec(0, -1, 0)); const h = probe.intersectObject(m)[0], n = h?.face?.normal; if (!h || !n) return { y: 0, lean: [0, 0] }; const up = Math.max(0.5, n.y); return { y: h.point.y, lean: [clamp(-n.x / up, -0.7, 0.7), clamp(-n.z / up, -0.7, 0.7)] };
}
/** Whether a spot lies within `far` of the sand before the hole at heap `i`. */
const clear = (i: number, x: number, z: number, far: number) => { const d = denOf(i); return Math.hypot(x - d.x - Math.sin(d.a) * 0.12, z - d.z - Math.cos(d.a) * 0.12) < far; };
/** Long brown blades that rise from the rocks and trail over: each a ribbon with a stiff middle and wavy edges. */
export function kelp(i: number): Build {
  const b = new Build(80 + i), r = b.r, N = 14, tufts = Array.from({ length: 9 }, (_, j) => { const a = j * 2.4 + r() * 0.8, d = 0.45 + Math.sqrt((j + 0.5) / 9) * 1.35; return [Math.cos(a) * d, Math.sin(a) * d, 0.5 + (r() - 0.5) * 1.1] as const; });
  for (let j = 0; j < 54; j++) { const f = tufts[j % 9]!, x0 = f[0] + (r() - 0.5) * 0.22, z0 = f[1] + (r() - 0.5) * 0.22, y0 = onHeap(i, x0, z0).y - 0.03, go = f[2] + (r() - 0.5) * 0.9, L = 0.8 + r() * 0.95, up = 0.22 + r() * 0.4, w = 0.05 + r() * 0.045, c0 = mix3('#2b210c', '#54411a', r()), phase = r() * 6, twist = (r() - 0.5) * 1.5;
    /* nothing grows before the hole of an octopus */ if ([0, 0.35, 0.7, 1].some((t) => clear(i, x0 + Math.cos(go + t * twist) * L * t ** 1.25, z0 + Math.sin(go + t * twist) * L * t ** 1.25, 0.5))) continue;
    const mid = (t: number): V3 => [x0 + Math.cos(go + t * twist) * L * t ** 1.25, y0 + up * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.62) * (1 - 0.35 * t), z0 + Math.sin(go + t * twist) * L * t ** 1.25], P: number[] = [], Nn: number[] = [], S: number[] = [];
    const at = (t: number, s: number): V3 => { const p = mid(t), q = go + t * twist, wide = w * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.95)) ** 0.5; return [p[0] - Math.sin(q) * s * wide, p[1] + Math.abs(s) * 0.035 * Math.sin(t * 15 + phase + s * 2), p[2] + Math.cos(q) * s * wide]; };
    for (let k = 0; k < N; k++) for (const s of [-1, 0]) { const q = [at(k / N, s), at((k + 1) / N, s), at((k + 1) / N, s + 1), at(k / N, s + 1)]; for (const [e, edge] of [[0, s], [1, s], [2, s + 1], [0, s], [2, s + 1], [3, s + 1]] as const) { P.push(...q[e]!); const t = (k + (e === 1 || e === 2 ? 1 : 0)) / N, nn = vec(Math.cos(t * 9 + phase) * 0.35, 1, Math.sin(t * 9 + phase) * 0.35 + edge * 0.3).normalize(); Nn.push(nn.x, nn.y, nn.z); S.push((edge ? 0.85 + 0.35 * Math.sin(t * 15 + phase + edge * 2) : 1.25) * (0.6 + t * 0.75)); } }
    b.tris(P, Nn, '#ffffff', { vary: 0, w: (_x, y) => clamp(y - y0) * 9 }); b.tone((n) => [c0[0] * S[n]!, c0[1] * S[n]!, c0[2] * S[n]!]); } return b;
}
/** Bushes of golden gulfweed between them. */
export function gulfweed(i: number): Build { const b = new Build(95 + i), r = b.r; for (let j = 0; j < 11; j++) { const a = j * 2.4 + r(), d = 0.6 + r() * 1.5, x = Math.cos(a) * d, z = Math.sin(a) * d, y = onHeap(i, x, z).y, s = 0.2 + r() * 0.16; if (clear(i, x, z, 0.75)) continue; clump(b, [x, y + s * 0.7, z], s, 26, j % 3 ? '#7a5a1c' : '#8f6d24', { size: s * 0.66, cell: 3, w: 2, flatY: 0.95 }); } return b; }

/** The iron a diver prises shells off with: a flat bar with a dull edge, an eye at its end and a cord for the wrist. Held by its upper third. */
export function prise(b: Build) {
  const P: [number, number, number, number][] = [[-0.095, 0.0115, 0.0042, 0], [-0.03, 0.012, 0.0042, 0], [0.08, 0.0135, 0.004, 0.001], [0.17, 0.016, 0.0034, 0.004], [0.212, 0.0165, 0.0022, 0.0075], [0.226, 0.0125, 0.0009, 0.009]], n = 48, at = (t: number) => { const q = t * (P.length - 1), i = Math.min(P.length - 2, Math.floor(q)), k = q - i; return P[i]!.map((v, j) => lerp(v, P[i + 1]![j]!, k)) as [number, number, number, number]; };
  skin(b, 24, n, (u, v) => { const [z, w, h, y] = at(v), a = u * TAU, c = Math.cos(a), s = Math.sin(a), m = Math.max(Math.abs(c), Math.abs(s)) ** 0.82; return [-c / m * w * (1 + 0.02 * Math.sin(v * 31)), s / m * h + y, z]; }, (u, v) => { const k = 0.5 + 0.5 * Math.sin(v * 43 + u * 17) * Math.sin(v * 17 - u * 29), edge = step(0.9, 1, v); return mix3('#57504b', '#7d5f50', k * 0.6).map((c) => lerp(c, 0.36, edge)) as V3; }, { of: STUFF.iron });
  b.add(new THREE.TorusGeometry(0.0125, 0.0036, 8, 22), '#3f3a37', { p: [0, 0, -0.108], r: [Math.PI / 2, 0, 0], of: STUFF.iron }); const cord = '#a48d5f'; b.limb([[0.001, -0.004, -0.112], [0.006, 0.004, -0.126], [0.03, -0.002, -0.16], [0.034, -0.006, -0.21], [0.008, -0.008, -0.245], [-0.022, -0.006, -0.215], [-0.02, -0.002, -0.165], [-0.003, 0.003, -0.128], [0, -0.004, -0.114]], 0.0032, 0.0032, cord, { sides: 7, seg: 60, of: STUFF.rope }).ball(0.0072, cord, { p: [0, 0.001, -0.128], of: STUFF.rope });
}
const ROPE = '#a8915f', FLOAT = 0.2;
/** The float: a hollow dried gourd of a pumpkin in a harness of rope, a wooden hoop under it and the net that hangs from that. 0 is the surface of the water; `full` shows the catch in the net. */
export function float(full = 0): Build {
  const b = new Build(71), y = 0.085, R = FLOAT, rib = (a: number) => 1 - 0.035 * Math.abs(Math.cos(a * 5)) ** 3, hoop = 0.24, low = -0.2; skin(b, 60, 30, (u, v) => { const a = -u * TAU, q = v * Math.PI, r = R * Math.sin(q) * rib(a); return [Math.cos(a) * r, y + R * 0.9 * Math.cos(q) * (1 - 0.1 * Math.exp(-((q / 0.35) ** 2))), Math.sin(a) * r]; }, (u, v) => mix3('#a5793f', '#c79f63', 0.5 + 0.28 * Math.sin(u * 31 + v * 11) * Math.sin(v * 23 - u * 9) + 0.25 * Math.cos(v * 3)));
  b.limb([[0, y + R * 0.78, 0], [0.006, y + R * 1.02, 0.004], [0.03, y + R * 1.18, 0.012]], 0.024, 0.017, '#7d6238', { sides: 9, seg: 6, end: '#5b4526' });
  const tie = (a: V3[], r = 0.0062) => b.limb(a, r, r, ROPE, { sides: 6, seg: a.length * 3, of: STUFF.rope }), round = (q: number, s = 1.05): number[] => [Math.sin(q) * R * s, y + Math.cos(q) * R * 0.9 * s]; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.3; tie([...Array.from({ length: 9 }, (_, j): V3 => { const [r, h] = round(0.18 + j * 0.29) as [number, number]; return [Math.cos(a) * r, h, Math.sin(a) * r]; }), [Math.cos(a) * hoop, low, Math.sin(a) * hoop]]); }
  { const [r, h] = round(1.62, 1.05) as [number, number]; b.add(new THREE.TorusGeometry(r, 0.0062, 6, 48).rotateX(Math.PI / 2), ROPE, { p: [0, h, 0], of: STUFF.rope }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.3; b.ball(0.013, ROPE, { p: [Math.cos(a) * r, h, Math.sin(a) * r], of: STUFF.rope }); } }
  b.add(new THREE.TorusGeometry(hoop, 0.0125, 8, 44).rotateX(Math.PI / 2), '#6d4f31', { p: [0, low, 0], of: STUFF.stick }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.add(new THREE.TorusGeometry(0.0155, 0.005, 5, 10).rotateY(-a), ROPE, { p: [Math.cos(a) * hoop, low, Math.sin(a) * hoop], of: STUFF.rope }); }
  const bag = (t: number, a: number): V3 => { const r = hoop * (t < 0.75 ? 1 - 0.1 * t : 0.925 * Math.cos((t - 0.75) / 0.25 * Math.PI / 2) ** 0.7) + 0.008 * Math.sin(a * 3 + t * 7); return [Math.cos(a) * r, low - 0.42 * t, Math.sin(a) * r]; }, M = 18; for (let i = 0; i < M; i++) for (const s of [-1, 1]) b.limb(Array.from({ length: 11 }, (_, j) => bag(j / 10, (i + s * j * 0.5) / M * TAU)), 0.0035, 0.0035, '#9c8657', { sides: 4, seg: 12, of: STUFF.rope });
  const in_ = ['sora', 'jeonbok', 'sora', 'seonggye', 'haesam', 'jeonbok', 'sora', 'sora']; for (let i = 0; i < Math.round(full * in_.length); i++) { const k = in_[i]!, a = i * 2.4, d = i % 4 ? 0.11 : 0.02; lay(b, once(`on_${k}`, CLINGS[k]![0]), [Math.cos(a) * d, low - 0.36 + Math.floor(i / 4) * 0.09, Math.sin(a) * d], k === 'haesam' ? 0.24 : 0.15, [i, i * 2, 0.4]); }
  return b;
}
/** Sea cucumbers on strings over a drying rack. */
export function hungCucumbers(seed: number): Build { const b = new Build(seed), one = once('haesam_dry', () => cucumber(0.3, true)); for (let i = 0; i < 6; i++) { const x = -0.64 + i * 0.256; b.limb([[x, 1.62, 0], [x, 0.98, 0]], 0.004, 0.004, ROPE, { sides: 4, seg: 1 }); for (let j = 0; j < 4; j++) lay(b, one, [x, 1.05 + j * 0.15, 0.01], 0.17 + b.r() * 0.03, [b.r(), b.r() * 0.8 - 0.4 + (j % 2) * Math.PI, 0.35 - b.r() * 0.7]); } return b; }

/** Rings that run out over the water and drops thrown up, where somebody goes under or comes up. */
export class Plashes {
  root = new THREE.Group(); private rings: { m: THREE.Mesh; age: number; wide: number; much: { value: number }; grown: { value: number } }[] = []; private next = 0; private drops: THREE.InstancedMesh; private flying: { p: THREE.Vector3; v: THREE.Vector3; s: number; floor: number }[] = [];
  constructor(T: any, time: any, noise: (v: any) => any) {
    const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); for (let i = 0; i < 10; i++) { const much = T.uniform(0), grown = T.uniform(0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), p = T.positionWorld, d = T.uv().sub(0.5).length().mul(2), crest = T.sin(d.sub(grown).mul(38)).mul(0.5).add(0.5).pow(7), band = T.smoothstep(0.42, 0, grown.sub(d).sub(0.2).abs()).mul(T.smoothstep(1, 0.86, d)), froth = T.smoothstep(0.42, 0.72, noise(T.vec3(p.x.mul(11), p.z.mul(11), time.mul(0.9))).mul(0.5).add(0.45).add(noise(T.vec3(p.x.mul(31), p.z.mul(31), time)).mul(0.22))).mul(T.smoothstep(0.24, 0.06, d)).mul(grown.mul(2.2).oneMinus().max(0)); m.colorNode = T.color('#dfeeee').mul(0.8); m.opacityNode = crest.mul(band).mul(0.32).add(froth.mul(0.85)).mul(much).clamp(0, 1); const mesh = new THREE.Mesh(plane, m); mesh.renderOrder = 4; mesh.visible = false; mesh.frustumCulled = false; this.root.add(mesh); this.rings.push({ m: mesh, age: 9, wide: 1, much, grown }); }
    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshStandardMaterial({ color: '#f6fbfb', emissive: '#8fa3a6', roughness: 0.2, transparent: true, opacity: 0.85 }), 90); this.drops.frustumCulled = false; this.drops.count = 0; this.drops.renderOrder = 5; this.root.add(this.drops);
  }
  /** `hard` from 0, a ripple, to 1, a body going in. */
  at(x: number, y: number, z: number, hard: number) { const r = this.rings[this.next++ % this.rings.length]!; r.age = 0; r.wide = lerp(1.1, 2.9, hard); r.much.value = 1; r.m.position.set(x, y + 0.05, z); for (let i = 0; i < hard * 60; i++) { const a = Math.random() * TAU, v = 0.5 + Math.random() * 1.2; if (this.flying.length < 90) this.flying.push({ p: vec(x + Math.cos(a) * 0.16, y, z + Math.sin(a) * 0.16), v: vec(Math.cos(a) * v, 1.3 + Math.random() * 2.1 * hard, Math.sin(a) * v), s: 0.005 + Math.random() * 0.009, floor: y - 0.02 }); } }
  update(dt: number) {
    for (const r of this.rings) { r.age += dt; const k = r.age / 2.6; r.m.visible = k < 1; if (k >= 1) continue; const g = 1 - (1 - k) ** 1.8; r.grown.value = g; r.much.value = (1 - k) ** 1.3; r.m.scale.setScalar(r.wide); }
    const m = new THREE.Matrix4(); this.flying = this.flying.filter((d) => { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); return d.p.y > d.floor; }); this.flying.forEach((d, i) => { m.makeScale(d.s, d.s * 1.4, d.s).setPosition(d.p); this.drops.setMatrixAt(i, m); }); if (!this.flying.length) /* one of no size, so that its shader is ready before the first splash */ this.drops.setMatrixAt(0, m.makeScale(0, 0, 0)); this.drops.count = Math.max(1, this.flying.length); this.drops.instanceMatrix.needsUpdate = true;
  }
}

/** The sun caught for a moment in the pearl of an abalone down there: seen by those who look, and never said in words. */
export class Glints {
  mesh: THREE.InstancedMesh;
  constructor(T: any) {
    const p = T.uv().sub(0.5).mul(2), r = p.length(), ray = (a: any, b: any) => a.abs().mul(-20).exp().mul(b.abs().mul(-3.2).exp()), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }); m.colorNode = T.mix(T.vec3(1, 0.93, 0.9), T.vec3(0.72, 1, 0.95), T.smoothstep(0, 0.5, r)).mul(1.25); m.opacityNode = r.mul(-6).exp().mul(1.3).add(ray(p.x, p.y)).add(ray(p.y, p.x)).mul(T.smoothstep(1, 0.6, r)).min(1);
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, 24); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.count = 1; this.mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0));
  }
  /** `at`: the shells, where the light leaves the water. Each has its own moment, some seconds apart. */
  update(t: number, eye: THREE.Vector3, at: { x: number; y: number; z: number }[]) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), up = vec(0, 1, 0); let n = 0;
    for (const o of at) { const own = Math.abs(Math.sin(o.x * 12.9 + o.z * 78.2)), every = 4.5 + own * 4, k = ((t + own * 40) % every) / 0.75; if (k >= 1 || n >= 24) continue; const s = Math.sin(k * Math.PI) ** 1.5 * 0.5; p.set(o.x, o.y, o.z); q.setFromRotationMatrix(m.lookAt(eye, p, up)); this.mesh.setMatrixAt(n++, m.compose(p, q, vec(s, s, s))); }
    if (!n) this.mesh.setMatrixAt(n++, m.makeScale(0, 0, 0)); this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The cloud an octopus leaves behind when it shoots off, drawn where its light leaves the water. */
export class Ink {
  mesh: THREE.Mesh; private much: { value: number }; private grown: { value: number };
  constructor(T: any, noise: (v: any) => any) { this.much = T.uniform(0); this.grown = T.uniform(0); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), p = T.uv().sub(0.5).mul(2), g = this.grown as any, n = noise(T.vec3(p.x.mul(1.9), p.y.mul(1.9), g.mul(1.3))).mul(0.62).add(noise(T.vec3(p.x.mul(5), p.y.mul(5), g.mul(2).add(4))).mul(0.3)); m.colorNode = T.color('#121a1e'); m.opacityNode = T.smoothstep(0.12, 0.75, p.length().oneMinus().add(n.mul(0.7))).mul(T.smoothstep(1, 0.72, p.length())).mul(this.much as any).clamp(0, 1); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.scale.setScalar(0); }
  /** `k` from 0, the first puff, to 1, when it has thinned away. */
  show(k: number, at: THREE.Vector3, eye: THREE.Vector3) { this.grown.value = k; this.much.value = 0.72 * Math.min(1, k * 9) * (1 - k) ** 1.3; this.mesh.position.copy(at); this.mesh.lookAt(eye); this.mesh.scale.setScalar(k >= 1 ? 0 : 0.5 + 1.5 * (1 - (1 - k) ** 2.4)); }
}

const dens = new Map<number, { x: number; z: number; a: number }>();
/** Where the hole of an octopus is at heap `i`: at the foot of the rock, on the side most open to the sand, looking out along `a`. */
export function denOf(i: number) {
  let d = dens.get(i); if (d) return d; let best = Infinity; for (let j = 0; j < 36; j++) {
    const a = j / 36 * TAU, c = Math.cos(a), s = Math.sin(a), h = (out: number, side: number) => onHeap(i, s * out + c * side, c * out - s * side).y; let r = 1.5; while (r > 0.4 && h(r, 0) < 0.16) r -= 0.03; if (r <= 0.5 || h(r - 0.25, 0) < 0.3) continue;
    let shut = 0; for (const out of [0.25, 0.45, 0.7]) for (const side of [-0.45, -0.2, 0, 0.2, 0.45]) shut += Math.min(0.3, h(r + out, side)); if (shut < best) { best = shut; d = { x: s * (r + 0.16), z: c * (r + 0.16), a }; }
  }
  dens.set(i, d!); return d!;
}

/** What of these goes into dishes: the orange tongues of an urchin, and slices of abalone or turban with their dark rim. */
export const SEAFOOD = new Set(['meongge', 'seonggye', 'jeonbok', 'sora', 'sora_c']);
/** One bite of `q` lying at `p`, turned by `a` and leaning by `lean`, `s` long. */
export function bite(b: Build, q: string, p: V3, a: number, s = 0.2, lean = 0.2): Build {
  const r: V3 = [lean, a, lean * 0.6];
  if (q === 'seonggye') { const c = Math.cos(a), t = Math.sin(a), at = (u: number, h: number, v: number): V3 => [p[0] + (c * u + t * v) * s, p[1] + h * s, p[2] + (-t * u + c * v) * s]; for (const [o, col] of [[-0.13, '#d4781a'], [0.13, '#e08a24']] as const) b.limb([at(-0.5, 0, o * 0.3), at(-0.2, 0.1, o * 1.1), at(0.2, 0.12, o * 1.1), at(0.52, 0.02, o * 0.4)], 0.15 * s, 0.07 * s, col, { sides: 9, seg: 12, vary: 0.12, shade: (x, y, z) => 0.84 + 0.24 * Math.sin(x * 310 + z * 90) * Math.sin(z * 330 + y * 140) }); return b; }
  if (q === 'meongge') { const c = Math.cos(a), t = Math.sin(a), at = (u: number, h: number, v: number): V3 => [p[0] + (c * u + t * v) * s, p[1] + h * s, p[2] + (-t * u + c * v) * s]; b.limb([at(-0.5, 0, -0.1), at(-0.15, 0.14, 0.12), at(0.2, 0.1, -0.08), at(0.52, 0.02, 0.1)], 0.2 * s, 0.11 * s, '#e59a32', { sides: 9, seg: 12, end: '#c9571f', vary: 0.1, shade: (x, y, z) => 0.86 + 0.2 * Math.sin(x * 190 + z * 120) }); return b.limb([at(-0.48, 0.1, -0.12), at(-0.12, 0.27, 0.1), at(0.2, 0.22, -0.06)], 0.06 * s, 0.03 * s, '#c9571f', { sides: 6, seg: 8 }); }
  const shell = q === 'jeonbok', wide = shell ? 0.62 : 0.8, flesh = shell ? '#ead8ae' : '#e6c795', rim = shell ? '#5d5a3c' : '#8a6238';
  b.ball(0.5 * s, rim, { p, r, s: [1, 0.2, wide], vary: 0.06 }); return b.ball(0.44 * s, flesh, { p: [p[0], p[1] + 0.035 * s, p[2]], r, s: [1, 0.2, wide], vary: 0.05, shade: (x, _y, z) => 0.93 + 0.08 * Math.sin(Math.hypot(x - p[0], z - p[2]) * 120) });
}
