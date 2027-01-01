// Wild greens and roots: shepherd's purse, wild chive, mugwort, deodeok and ginseng, as they stand and as they are dug.
// Pictures to match: design/concepts/greens-1-spring.jpg, greens-2-wild-ginseng.jpg.
import { leaf } from './onggi.ts';
import { Build, THREE, type V3 } from './shape.ts';

const TAU = Math.PI * 2;
/** Half widths along a leaf. Toothed like a feather, a smooth lance, and one with a pointed tip and fine teeth. */
const TOOTHED = [0.1, 0.16, 0.14, 0.34, 0.2, 0.5, 0.26, 0.72, 0.4, 0.95, 0.72, 1, 0.55, 0], LANCE = [0.15, 0.7, 1, 0.9, 0.55, 0], SAWN = [0.1, 0.5, 0.46, 0.82, 0.78, 1, 0.9, 0.92, 0.78, 0.66, 0.5, 0.3, 0];
const dab = (b: Build, p: V3, r: number, col: string, n = 7) => b.add(new THREE.SphereGeometry(r, n, 5), col, { p, vary: 0.1 });

/** Shepherd's purse: a flat rose of feathered leaves, a few stalks with a head of tiny white flowers. */
export function naeng(b: Build, [x, y, z]: V3, s = 1, stalks = 3) {
  const r = b.r; for (let i = 0; i < 15; i++) leaf(b, [x, y + 0.015 * s, z], i * 2.4 + r() * 0.3, s * (0.15 + r() * 0.1 + (i % 3) * 0.02), s * 0.085, ['#64874a', '#587a41', '#76965a'][i % 3]!, 0.2 + (i % 4) * 0.13, TOOTHED);
  for (let i = 0; i < stalks; i++) { const a = i * 2.1 + r(), h = s * (0.26 + r() * 0.13), tx = x + Math.cos(a) * 0.07 * s, tz = z + Math.sin(a) * 0.07 * s; b.limb([[x, y, z], [(x + tx) / 2, y + h * 0.55, (z + tz) / 2], [tx, y + h, tz]], 0.006 * s, 0.003 * s, '#7c9a56', { sides: 5, seg: 4, w: 0.3 });
    for (let j = 0; j < 5; j++) { const t = 0.25 + j * 0.13; leaf(b, [x + (tx - x) * t, y + h * t, z + (tz - z) * t], j * 2.4 + i, 0.05 * s, 0.02 * s, '#7c9a56', 0.6, LANCE); }
    for (let j = 0; j < 13; j++) { const c = j * 2.4, d = 0.007 * s * Math.sqrt(j); dab(b, [tx + Math.cos(c) * d, y + h + 0.012 * s - d * 0.4, tz + Math.sin(c) * d], 0.0062 * s, j % 4 ? '#f3f1e6' : '#c9d3a0'); } }
  return b;
}
/** Wild chive: a loose tuft of thin round leaves that bend over at the top. */
export function dallae(b: Build, [x, y, z]: V3, s = 1, n = 42) {
  const r = b.r; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.1 * s, h = s * (0.26 + r() * 0.2), l = h * (0.25 + r() * 0.5), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, c = a + (r() - 0.5) * 1.3; b.limb([[px, y, pz], [px + Math.cos(c) * l * 0.25, y + h * 0.7, pz + Math.sin(c) * l * 0.25], [px + Math.cos(c) * l * 0.7, y + h, pz + Math.sin(c) * l * 0.7], [px + Math.cos(c) * l, y + h * (0.94 - r() * 0.12), pz + Math.sin(c) * l]], 0.0052 * s, 0.0016 * s, ['#4f7b45', '#5f8a4c', '#456e42'][i % 3]!, { sides: 5, seg: 7, w: 0.4 }); } return b;
}
/** One mugwort leaf: cut deep into fingers, and each finger cut again. */
const frond = (b: Build, [x, y, z]: V3, a: number, L: number, up: number, col: string) => { const c = Math.cos(a), s = Math.sin(a), at = (t: number): V3 => [x + c * L * t, y + L * (up * 2 * t - (up + 0.35) * t * t), z + s * L * t]; leaf(b, [x, y, z], a, L, L * 0.13, col, up, LANCE); for (const [t, k] of [[0.3, 0.42], [0.5, 0.48], [0.7, 0.36]] as const) for (const e of [-1, 1]) { leaf(b, at(t), a + e * 0.75, L * k, L * 0.13, col, 0.1, LANCE); leaf(b, at(t), a + e * 1.15, L * k * 0.55, L * 0.08, col, 0.1, LANCE); } };
/** Mugwort: silvery shoots, leafy from the ground up. */
export function ssuk(b: Build, [x, y, z]: V3, s = 1, shoots = 7) {
  const r = b.r; for (let i = 0; i < shoots; i++) { const a = i * 2.4 + r() * 0.5, d = 0.14 * s * Math.sqrt(i / shoots), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, h = s * (0.13 + r() * 0.13); b.limb([[px, y, pz], [px + Math.cos(a) * 0.02 * s, y + h, pz + Math.sin(a) * 0.02 * s]], 0.007 * s, 0.004 * s, '#8a9a72', { sides: 5, seg: 2, w: 0.2 });
    for (let j = 0; j < 8; j++) { const t = (j + 0.4) / 8; frond(b, [px + Math.cos(a) * 0.02 * s * t, y + h * t, pz + Math.sin(a) * 0.02 * s * t], j * 2.4 + i, s * (0.15 - t * 0.075), 0.12 + t * 0.55, ['#8fa488', '#7f967a', '#a0b299'][(i + j) % 3]!); } } return b;
}
/** Deodeok: a vine wound up a dead twig, leaves in fours, and bells hanging from it. */
export function deodeok(b: Build, [x, y, z]: V3, s = 1) {
  const r = b.r, H = 1.05 * s; for (const [tx, tz, h] of [[0.05, 0.03, 1.12], [-0.16, 0.1, 0.7], [0.14, -0.12, 0.62]] as const) b.limb([[x, y - 0.03, z], [x + tx * 0.5 * s, y + h * 0.55 * s, z + tz * 0.4 * s], [x + tx * s, y + h * s, z + tz * s]], 0.014 * s, 0.006 * s, '#7a6650', { sides: 6, seg: 5 });
  const way = (t: number): V3 => { const a = t * 15, q = (0.035 + 0.02 * Math.sin(t * 9)) * s; return [x + 0.05 * s * t + Math.cos(a) * q, y + H * t, z + 0.03 * s * t + Math.sin(a) * q]; }; b.limb(Array.from({ length: 24 }, (_, i) => way(i / 23)), 0.0055 * s, 0.003 * s, '#7f8f52', { sides: 5, seg: 46 });
  for (let i = 0; i < 10; i++) { const t = 0.12 + i * 0.095, p = way(t), a0 = i * 1.9, out = (0.05 + r() * 0.07) * s, e: V3 = [p[0] + Math.cos(a0) * out, p[1] + 0.03 * s, p[2] + Math.sin(a0) * out]; b.limb([p, e], 0.0035 * s, 0.002 * s, '#7f8f52', { sides: 4, seg: 1 }); for (let j = 0; j < 4; j++) leaf(b, e, a0 + j * TAU / 4, s * (0.085 + r() * 0.025), s * 0.05, j % 2 ? '#62854a' : '#557641', 0.16, LANCE);
    if (i % 3 === 1) { const q: V3 = [e[0] + Math.cos(a0) * 0.04 * s, e[1] - 0.03 * s, e[2] + Math.sin(a0) * 0.04 * s]; b.limb([e, [q[0], q[1] + 0.02 * s, q[2]], q], 0.003 * s, 0.003 * s, '#8c9c60', { sides: 4, seg: 3 }); b.add(new THREE.LatheGeometry([[0.004, 0], [0.018, -0.005], [0.024, -0.025], [0.025, -0.04], [0.034, -0.05], [0.027, -0.044], [0.018, -0.02], [0.002, -0.012]].map(([u, v]) => new THREE.Vector2(u! * s, v! * s)), 12), '#d5dcb4', { p: q }).tone((_, [, py]) => (py < q[1] - 0.041 * s ? [0.32, 0.13, 0.17] : [0.66, 0.71, 0.45])); } }
  return b;
}
/** Ginseng above the ground: one stalk, a whorl of hands with five fingers, and a knot of red berries over them. */
export function ginsengTop(b: Build, [x, y, z]: V3, s = 1, hands = 4, ripe = 1) {
  const r = b.r, h = 0.27 * s, top: V3 = [x + 0.01 * s, y + h, z]; b.limb([[x, y, z], [x - 0.006 * s, y + h * 0.5, z], top], 0.0065 * s, 0.0045 * s, '#8d9a58', { sides: 6, seg: 4 });
  for (let i = 0; i < hands; i++) { const a = i / hands * TAU + 0.4 + r() * 0.2, L = 0.115 * s, e: V3 = [top[0] + Math.cos(a) * L, top[1] + 0.045 * s, top[2] + Math.sin(a) * L]; b.limb([top, [top[0] + Math.cos(a) * L * 0.5, top[1] + 0.035 * s, top[2] + Math.sin(a) * L * 0.5], e], 0.0034 * s, 0.0024 * s, '#9aa463', { sides: 5, seg: 4 }); for (const [o, k] of [[0, 1], [-0.62, 0.86], [0.62, 0.86], [-1.45, 0.52], [1.45, 0.52]] as const) leaf(b, e, a + o, 0.165 * s * k, 0.072 * s * k, i % 2 ? '#5f8a46' : '#557f40', 0.1, SAWN); }
  if (ripe > 0) { const c: V3 = [top[0], top[1] + 0.15 * s, top[2]]; b.limb([top, c], 0.0035 * s, 0.0026 * s, '#8d9a58', { sides: 5, seg: 2 }); const col = ripe > 0.9 ? ['#b3161a', '#c9201f', '#991016'] : ['#7d9a4c', '#8ba858', '#708b44']; for (let i = 0; i < 24; i++) { const v = 1 - (i + 0.5) / 24 * 1.5, q = Math.sqrt(Math.max(0, 1 - v * v)), a = i * 2.4; b.add(new THREE.SphereGeometry(0.0118 * s, 10, 8), col[i % 3]!, { p: [c[0] + Math.cos(a) * q * 0.027 * s, c[1] + v * 0.02 * s, c[2] + Math.sin(a) * q * 0.027 * s] }); } }
  return b;
}
/** Wild ginseng where it stands. Nothing lies around it: on the steep slopes where it grows, moss set beside it hung in the air. */
const sam = (seed: number): Build => { const b = new Build(seed); b.limb([[0, -0.3, 0], [0, 0.04, 0]], 0.011, 0.01, '#8d9a58', { sides: 6, seg: 1 }); return ginsengTop(b, [0, 0.03, 0], 1.5, 4); };
const plant = (f: (b: Build, p: V3, s?: number) => Build, s: number, n = 1) => (seed: number): Build => { const b = new Build(seed), r = b.r; for (let i = 0; i < n; i++) { const a = i * 2.2 + r(), d = i ? 0.2 + r() * 0.12 : 0; f(b, [Math.cos(a) * d, 0, Math.sin(a) * d], s * (i ? 0.72 + r() * 0.2 : 1)); } return b; };
/** What stands on the island, by the name of its kind. */
export const WILD = { naeng: plant(naeng, 1.25, 4), dallae: plant(dallae, 1.15, 2), herb: plant(ssuk, 1.35, 3), deodeok: plant(deodeok, 1), sam, naeng_w: plant(naeng, 1.25, 4), dallae_w: plant(dallae, 1.15, 2) };

/** A root from its neck down: rings, a body that parts into legs, and hairs at the ends. `age` lengthens the neck and the hairs. */
function root(b: Build, col: string, hair: string, { w = 0.17, L = 1.1, legs = 2, age = 0, top = 0.1 } = {}) {
  const r = b.r, ring = (_x: number, y: number) => 0.84 + 0.2 * Math.abs(Math.sin(y * 31)) + 0.06 * Math.sin(y * 90), neck = 0.1 + age * 0.34, part = top - neck - L * 0.38, thin: V3[] = [];
  for (let i = 0; i < 3 + age * 9; i++) b.ball(0.045 + 0.01 * (i % 2), hair, { p: [Math.sin(i * 1.3) * 0.03, top - i * neck / (3 + age * 9), Math.cos(i * 1.7) * 0.02], s: [1.2, 0.7, 1.1] });
  b.limb([[0, top - neck + 0.03, 0], [0.02, top - neck - L * 0.13, 0.01], [-0.01, part - 0.04, 0]], w * 0.72, w * 0.86, col, { sides: 16, seg: 16, shade: ring, vary: 0.02 }); b.ball(w * 0.74, col, { p: [0, top - neck, 0], s: [1, 0.6, 1] });
  for (let i = 0; i < legs; i++) { const e = legs === 1 ? 0 : (i - (legs - 1) / 2) * 2, q = L * (0.5 + 0.13 * (i % 2)), end: V3 = [e * (0.2 + 0.1 * i) + 0.05, part - q, (r() - 0.5) * 0.16]; b.limb([[e * w * 0.16, part + 0.06, 0], [e * w * 0.72, part - q * 0.45, 0.02], end], w * 0.72, w * 0.1, col, { sides: 13, seg: 16, shade: ring, vary: 0.02 }); thin.push(end, [e * w * 0.9, part - q * 0.5, 0.03], [e * w * 0.5, part - q * 0.2, -0.03]); }
  for (let i = 0; i < 12 + age * 26; i++) { const p = thin[i % thin.length]!, a = r() * TAU, l = (0.15 + r() * 0.24) * (1 + age * 0.8); b.limb([p, [p[0] + Math.cos(a) * l * 0.45, p[1] - l * 0.4, p[2] + Math.sin(a) * l * 0.3], [p[0] + Math.cos(a) * l * 0.9 + (r() - 0.5) * 0.1, p[1] - l, p[2] + Math.sin(a) * l * 0.4]], 0.015, 0.004, hair, { sides: 5, seg: 5 }); }
  return b;
}
const bulb = (b: Build, [x, y, z]: V3, s: number) => { b.add(new THREE.SphereGeometry(0.075 * s, 14, 10), '#eeebdc', { p: [x, y, z], s: [1, 1.1, 1] }); for (let i = 0; i < 6; i++) b.limb([[x, y - 0.06 * s, z], [x + Math.cos(i) * 0.05, y - 0.13 * s, z + Math.sin(i) * 0.04], [x + Math.cos(i) * 0.09, y - 0.22 * s, z + Math.sin(i) * 0.06]], 0.006, 0.002, '#cfc3a0', { sides: 4, seg: 3 }); };
/** Pictures for the bag, by the name of the item. */
export const DUG: Record<string, () => Build> = {
  naeng: () => { const b = new Build(3); naeng(b, [0, -0.1, 0], 2.6, 4); b.limb([[0, -0.08, 0], [0.02, -0.4, 0], [-0.03, -0.85, 0.02]], 0.06, 0.012, '#e0d3ae', { sides: 9, seg: 10 }); for (let i = 0; i < 14; i++) { const y = -0.25 - i * 0.04, a = i * 2.4; b.limb([[0, y, 0], [Math.cos(a) * 0.1, y - 0.07, Math.sin(a) * 0.08], [Math.cos(a) * 0.17, y - 0.17, Math.sin(a) * 0.1]], 0.008, 0.002, '#cdbd94', { sides: 4, seg: 3 }); } return b; },
  dallae: () => { const b = new Build(5); for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.075, s = 0.8 + (i % 3) * 0.2; bulb(b, [x, -0.62 + (i % 2) * 0.1, (i % 3) * 0.05], s); for (let j = 0; j < 3; j++) { const e = (j - 1) * 0.16 + x * 1.1; b.limb([[x, -0.58 + (i % 2) * 0.1, (i % 3) * 0.05], [x * 0.5, -0.1, 0.02], [x * 0.7 + e * 0.4, 0.45, 0.02], [x + e * 1.4, 0.72 + (j % 2) * 0.16 - Math.abs(e) * 0.5, 0.04]], 0.016, 0.005, ['#4f7b45', '#66925a', '#3f683c'][j]!, { sides: 6, seg: 12 }); } } return b.add(new THREE.TorusGeometry(0.13, 0.022, 7, 20).rotateX(Math.PI / 2), '#c9ae78', { p: [0, -0.1, 0.02], s: [1.1, 1, 0.8] }); },
  herb: () => { const b = new Build(4); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.33, L = 1.3; b.limb([[0, -0.75, i * 0.02], [Math.sin(a) * L * 0.4, -0.1, i * 0.03], [Math.sin(a) * L * 0.75, 0.5, 0]], 0.03, 0.014, '#93a27c', { sides: 7, seg: 6 }); for (let j = 0; j < 9; j++) { const t = 0.3 + j * 0.075; frond(b, [Math.sin(a) * L * 0.7 * t, -0.75 + 1.25 * t, 0.03], j * 2.4 + i, 0.5 - t * 0.2, 0.5, ['#8fa488', '#7f967a', '#a5b79f'][j % 3]!); } } return b; },
  deodeok: () => { const b = new Build(7); for (const [x, t, k] of [[-0.3, 0.16, 1], [0.08, -0.05, 1.14], [0.42, -0.2, 0.86]] as const) { const c = new Build(Math.round(k * 50)); root(c, '#b99a6a', '#a08258', { w: 0.15 * k, L: 1.1 * k, legs: 1, top: 0.6 }); b.whole(c.geo().rotateZ(t).translate(x, 0, x * 0.2)); } return b; },
  insam: () => { const b = new Build(9); for (const [x, t] of [[-0.24, 0.1], [0.28, -0.14]] as const) { const c = new Build(x > 0 ? 21 : 22); root(c, '#e6d5a8', '#d6c08c', { w: 0.17, L: 1.05, top: 0.62 }); b.whole(c.geo().rotateZ(t).translate(x, 0, x * 0.3)); } return b; },
  sam: () => ginsengTop(root(new Build(12), '#cda365', '#b98d52', { w: 0.1, L: 0.72, age: 0.5, top: 0.02 }), [0, 0, 0], 1.9, 4),
  sam_old: () => ginsengTop(root(new Build(31), '#a9783f', '#966a38', { w: 0.13, L: 0.66, legs: 3, age: 1, top: 0.02 }), [0, 0, 0], 2, 6),
  seed_s: () => { const b = new Build(8); for (let i = 0; i < 26; i++) { const a = b.r() * TAU, d = Math.sqrt(b.r()) * 0.5, red = i % 4 === 0; b.ball(red ? 0.13 : 0.105, red ? '#b8201e' : i % 3 ? '#e0d2aa' : '#cbb883', { p: [Math.cos(a) * d, (0.5 - d) * 0.5 + 0.05, Math.sin(a) * d], s: [1.15, 0.8, 1] }); } return b; },
};
