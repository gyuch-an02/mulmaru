// Fish, lofted from the outline of a real one: a body of scales, a gill, a mouth, eyes, and fins with their rays.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../sim/rng.ts';

/** Colours from the back down, how deep the body is against a bass, and whether it has been over a fire. */
export interface Fish {
  back: string; side: string; belly: string; fin: string; deep: number; roast?: boolean;
  /** how far it is drawn out, how tall its fins stand, and how thick it is, each against the bass */ long?: number; fins?: number; thick?: number;
  /** a pattern on the skin and its colour: wavy lines on the back, spots, broad bands, a stripe along the flank, or every scale rimmed */ mark?: ['lines' | 'spots' | 'bands' | 'stripe' | 'rims', string];
  /** feelers at the mouth */ whisk?: number; /** hung up to dry: the skin has shrunk onto the bones and the eye has sunk */ dry?: boolean;
}
type P2 = [number, number];
const HEAD = 0.74, LONG = 1.24, LENGTHS = 150, ROUND = 64;
/** Outlines from the snout (0) to the root of the tail (1). */
const TOP: P2[] = [[0, -0.02], [0.03, 0.025], [0.1, 0.095], [0.2, 0.165], [0.32, 0.215], [0.45, 0.22], [0.62, 0.17], [0.8, 0.095], [0.92, 0.06], [1, 0.062]], LOW: P2[] = [[0, -0.045], [0.03, -0.075], [0.1, -0.12], [0.2, -0.165], [0.34, -0.2], [0.48, -0.195], [0.62, -0.155], [0.8, -0.085], [0.92, -0.055], [1, -0.058]], WIDE: P2[] = [[0, 0.014], [0.03, 0.04], [0.1, 0.082], [0.2, 0.112], [0.34, 0.12], [0.5, 0.105], [0.7, 0.066], [0.9, 0.026], [1, 0.016]];
const curve = (l: P2[]) => { const c = new THREE.SplineCurve(l.map(([x, y]) => new THREE.Vector2(x, y))), s = c.getPoints(160); return (t: number) => { let i = 1; while (i < s.length - 1 && s[i]!.x < t) i++; const a = s[i - 1]!, b = s[i]!; return a.y + (b.y - a.y) * Math.min(1, Math.max(0, (t - a.x) / (b.x - a.x || 1))); }; };
const top = curve(TOP), low = curve(LOW), wide = curve(WIDE), soft = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The tail swings a little to one side, as it does when a fish is laid down. */
const bend = (x: number) => 0.09 * Math.max(0, 0.15 - x) ** 2;

/** A sheet of nu by nv squares with its own colours; `both` closes the other face. */
const sheets = (out: THREE.BufferGeometry[]) => (nu: number, nv: number, at: (u: number, v: number) => [number, number, number], paint: (u: number, v: number) => THREE.Color, both = false) => {
  const pos: number[] = [], tone: number[] = [], idx: number[] = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...at(i / nu, j / nv)); const q = paint(i / nu, j / nv); tone.push(q.r, q.g, q.b, 0); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 4)); g.setIndex(idx); g.computeVertexNormals(); const one = g.toNonIndexed(); out.push(one);
  if (both) { const o = g.clone(); o.setIndex(idx.map((_, i) => idx[i - (i % 3) + 2 - (i % 3)]!)); o.computeVertexNormals(); out.push(o.toNonIndexed()); }
};
const whole = (out: THREE.BufferGeometry[]) => { const g = mergeGeometries(out); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position!.count * 2).fill(-1), 2)); return g; };

/** `fine` is how closely it is woven: 1 for a picture, less for one that hangs in the world. */
export function fish(f: Fish, fine = 1): THREE.BufferGeometry {
  const r = rng(9), col = (c: string) => new THREE.Color(c), back = col(f.back), side = col(f.side), belly = col(f.belly), fin = col(f.fin), char = col('#1f120b'), out: THREE.BufferGeometry[] = [], sheet = sheets(out), c = new THREE.Color(), up = (t: number) => top(t) * f.deep, down = (t: number) => low(t) * f.deep;
  const mark = f.mark && col(f.mark[1]), long = f.long ?? 1, fins = f.fins ?? 1, thick = f.thick ?? 1;
  sheet(Math.round(LENGTHS * fine), Math.round(ROUND * fine), (t, v) => { const a = v * Math.PI * 2, hi = up(t), lo = down(t), x = HEAD - t * LONG, s = Math.sin(a), k = Math.cos(a), cheek = 1 + 0.07 * soft(0.28, 0.24, t) * soft(0.08, 0.16, t); return [x, (hi + lo) / 2 + (hi - lo) / 2 * s, wide(t) * thick * cheek * Math.sign(k) * Math.abs(k) ** 0.85 + bend(x)]; }, (t, v) => {
    const s = Math.sin(v * Math.PI * 2), row = Math.floor((s + 1) * 9), scale = t > 0.27 ? 0.88 + 0.18 * Math.abs(Math.sin((t * 34 + (row % 2) * 0.5) * Math.PI)) : 1; c.copy(belly).lerp(side, soft(-0.7, 0, s)).lerp(back, soft(0.2, 0.62, s + 0.08 * Math.sin(t * 34))).multiplyScalar(scale * (0.98 + r() * 0.04));
    /* the edge of the gill cover, the mouth and the line along the flank */ const gill = Math.abs(t - (0.255 - 0.055 * s * s - (s < 0 ? 0.03 * -s : 0))); c.multiplyScalar(1 - 0.62 * soft(0.014, 0.003, gill) * soft(0.95, 0.7, Math.abs(s))); if (t < 0.085) c.multiplyScalar(1 - 0.7 * soft(0.2, 0.05, Math.abs(s + 0.25 + t * 4))); if (t > 0.27) c.multiplyScalar(1 - 0.28 * soft(0.1, 0.03, Math.abs(s - 0.28 + 0.2 * t)));
    if (mark) { const way = f.mark![0], x = t * long, back = soft(-0.1, 0.25, s); c.lerp(mark, way === 'lines' ? 0.85 * soft(0.1, 0.5, Math.sin(x * 74 + Math.sin(s * 7) * 1.7)) * back * soft(0.2, 0.3, t) : way === 'spots' ? 0.8 * soft(0.45, 0.7, Math.sin(x * 52 + Math.sin(s * 9)) * Math.sin(s * 11 + x * 9)) * soft(-0.45, 0, s) : way === 'bands' ? 0.6 * soft(0.1, 0.8, Math.sin(x * 23 + s * 0.8)) * soft(-0.5, 0.1, s) * soft(0.2, 0.3, t) : way === 'stripe' ? 0.75 * soft(0.16, 0.06, Math.abs(s - 0.18)) : 0.7 * soft(0.35, 0.1, Math.abs(Math.sin((x * 34 + (row % 2) * 0.5) * Math.PI))) * soft(0.24, 0.3, t)); }
    if (f.dry) c.multiplyScalar(1 - 0.3 * soft(0.2, 0.9, Math.sin(t * 46 - Math.abs(s) * 5)) * soft(0.28, 0.36, t) * soft(0.8, 0.6, t) * soft(0.9, 0.4, Math.abs(s)));
    if (f.roast) { const cut = Math.abs(((t * 6.2 + s * 0.35) % 1) - 0.5); if (t > 0.3 && t < 0.84) c.lerp(char, 0.85 * soft(0.13, 0.05, cut) * soft(0.95, 0.6, Math.abs(s))); c.lerp(char, 0.45 * soft(0.5, 1, Math.abs(Math.sin(t * 11 + s * 2.3) * Math.sin(t * 5 - s * 3)))); } return c;
  });
  /** A fin: `root` runs along the body, `tip` gives the end of each ray. Rays stand out dark on a paler skin. */
  const web = (rays: number, root: (u: number) => [number, number, number], tip: (u: number) => [number, number, number]) => sheet(Math.max(rays, Math.round(rays * 4 * fine)), fine < 1 ? 2 : 5, (u, v) => { const a = root(u), e = tip(u), b = a.map((q, i) => q + (e[i]! - q) * fins), lift = 0.004 * Math.cos(u * rays * Math.PI * 2); return [a[0] + (b[0]! - a[0]) * v, a[1] + (b[1]! - a[1]) * v, a[2] + (b[2]! - a[2]) * v + lift]; }, (u, v) => c.copy(fin).multiplyScalar((0.88 + 0.18 * (0.5 + 0.5 * Math.cos(u * rays * Math.PI * 2 + Math.PI))) * (1.12 - 0.3 * v)).lerp(char, f.roast ? 0.75 * v : 0), true);
  const on = (t: number, y: number): [number, number, number] => [HEAD - t * LONG, y, bend(HEAD - t * LONG)], end = HEAD - LONG;
  web(13, (u) => [end + 0.03, (u * 2 - 1) * 0.055 * f.deep, bend(end)], (u) => { const s = u * 2 - 1, l = 0.15 + 0.2 * Math.abs(s) ** 1.3; return [end - l, s * (0.25 - 0.03 * Math.abs(s)), bend(end - l) + 0.012 * Math.sin(u * 7)]; });
  // The front half of the back fin stands on spines, the rest is soft.
  web(17, (u) => { const t = 0.29 + u * 0.47; return on(t, up(t) - 0.015); }, (u) => { const t = 0.29 + u * 0.47, spiny = u < 0.58, h = spiny ? 0.105 * Math.sin(Math.min(1, u / 0.58 * 0.8 + 0.2) * Math.PI) + 0.035 + 0.014 * Math.abs(Math.sin(u * 17 * Math.PI)) : 0.09 * Math.sin((u - 0.58) / 0.42 * 2.5 + 0.62); return on(t + 0.055 + u * 0.03, up(t) + h); });
  web(8, (u) => { const t = 0.63 + u * 0.16; return on(t, down(t) + 0.012); }, (u) => { const t = 0.63 + u * 0.16; return on(t + 0.075, down(t) - 0.1 * (1 - u * 0.65)); });
  for (const q of [1, -1]) {
    web(6, (u) => { const [x, , z] = on(0.34 + u * 0.05, 0); return [x, down(0.35) + 0.02, z + q * 0.045]; }, (u) => { const [x, , z] = on(0.44 + u * 0.07, 0); return [x, down(0.35) - 0.12 * (1 - u * 0.75), z + q * 0.085]; });
    web(9, (u) => { const [x, , z] = on(0.285, 0); return [x, -0.075 * f.deep + (u - 0.5) * 0.07, z + q * 0.112]; }, (u) => { const [x, , z] = on(0.47 - 0.05 * Math.abs(u * 2 - 1.2), 0); return [x, -0.085 * f.deep + (u - 0.5) * 0.2, z + q * 0.165]; });
    const e = 0.108, x = HEAD - e * LONG, y = up(e) * 0.4 + 0.005, z = wide(e) * thick * 0.93; for (const [rad, flat, tint] of [[0.04, 0.35, f.roast ? '#8d8371' : f.dry ? '#3a2a1c' : '#c9b36a'], [0.025, 0.72, f.roast ? '#d8d0bd' : f.dry ? '#17100b' : '#0b0c0e']] as const) { const g = new THREE.SphereGeometry(rad, 18, 12).toNonIndexed(), k = col(tint), n = g.attributes.position!.count; g.scale(1, 1, flat).translate(x, y, q * z + bend(x)); g.setAttribute('tone', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [k.r, k.g, k.b, 0]).flat(), 4)); g.deleteAttribute('uv'); out.push(g); }
  }
  for (let i = 0; i < (f.whisk ?? 0); i++) { const q = i % 2 ? 1 : -1, w = 0.24 - (i >> 1) * 0.09, y = low(0.06) * f.deep * (0.2 + (i >> 1) * 0.6), g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(HEAD - 0.05, y, q * 0.05), new THREE.Vector3(HEAD + 0.05, y - 0.02, q * (0.1 + w * 0.4)), new THREE.Vector3(HEAD - 0.05 - w * 0.3, y - w * 0.75, q * (0.1 + w * 0.5))), 10, 0.008, 5).toNonIndexed(); g.deleteAttribute('uv'); g.setAttribute('tone', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position!.count }, () => [back.r, back.g, back.b, 0]).flat(), 4)); out.push(g); }
  const g = whole(out); /* an eel never lies straight */ if (long > 2) { const P = g.attributes.position!; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + 0.13 * Math.sin(P.getX(i) * 4.4 + 0.6)); } if (long !== 1) { g.scale(long, 1, 1); g.computeVertexNormals(); } return g;
}

/** What each kind looks like. */
export const LOOK: Record<string, Fish> = {
  goby: { back: '#6b5a3f', side: '#a08a63', belly: '#d8cdb2', fin: '#a3906b', deep: 0.72, long: 1.12, thick: 1.15, mark: ['spots', '#4a3b28'] },
  mackerel: { back: '#1f4a5c', side: '#a9b9bd', belly: '#eceae2', fin: '#6f8187', deep: 0.8, long: 1.2, fins: 0.72, mark: ['lines', '#0f2530'] },
  rockfish: { back: '#2b2724', side: '#54483d', belly: '#a3927b', fin: '#3d352e', deep: 1.22, fins: 1.15, thick: 1.15, mark: ['bands', '#1c1916'] },
  flounder: { back: '#5b4a30', side: '#77613f', belly: '#6d5838', fin: '#6a5636', deep: 1.85, fins: 0.95, thick: 0.6, mark: ['spots', '#33281a'] },
  mullet: { back: '#4a5860', side: '#a8b0ae', belly: '#e9e6dc', fin: '#8a938f', deep: 0.82, long: 1.18, fins: 0.8, mark: ['rims', '#76817f'] },
  parrotfish: { back: '#1c6f86', side: '#2f9aa0', belly: '#7cc0a8', fin: '#d07a6a', deep: 1.32, thick: 1.1, mark: ['rims', '#c9747a'] },
  barracuda: { back: '#465560', side: '#b3bdc0', belly: '#efeee8', fin: '#59656b', deep: 0.6, long: 1.6, fins: 0.7, mark: ['bands', '#38444c'] },
  jogi: { back: '#7d7656', side: '#cfa83e', belly: '#eba51c', fin: '#c99a3c', deep: 0.92, long: 1.08, fins: 0.75, thick: 0.95 },
  herring: { back: '#2f5668', side: '#bccacd', belly: '#f1f0ea', fin: '#a9b4b2', deep: 0.92, long: 1.08, fins: 0.62, thick: 0.8 },
  cod: { back: '#6d6242', side: '#9d9068', belly: '#e6e0cd', fin: '#7f7453', deep: 1.02, long: 1.2, fins: 0.95, thick: 1.2, mark: ['spots', '#4d4429'], whisk: 1 },
  yellowtail: { back: '#2b4d62', side: '#b4c0c2', belly: '#efece2', fin: '#c2a23f', deep: 0.98, long: 1.25, fins: 0.75, mark: ['stripe', '#cfa93c'] },
  snapper: { back: '#8f2f28', side: '#b9594c', belly: '#ead0c2', fin: '#b0564a', deep: 1.34 },
  crucian: { back: '#4f4a2c', side: '#9a8a52', belly: '#d9cfa6', fin: '#7c6d43', deep: 1.3, long: 0.95, mark: ['rims', '#5f5531'] },
  carp: { back: '#54401f', side: '#a87c35', belly: '#dcc68e', fin: '#94602f', deep: 1.14, long: 1.12, thick: 1.2, mark: ['rims', '#5b431f'], whisk: 2 },
  catfish: { back: '#2f3029', side: '#4f4e40', belly: '#c4bea9', fin: '#3c3b32', deep: 0.84, long: 1.35, fins: 0.7, thick: 1.35, whisk: 4 },
  trout: { back: '#4a5a42', side: '#a8a184', belly: '#e6ddc6', fin: '#b08a5c', deep: 0.92, long: 1.1, mark: ['bands', '#4b5866'] },
  salmon: { back: '#3f5560', side: '#c07d6a', belly: '#e5d6c4', fin: '#76706a', deep: 0.98, long: 1.25, fins: 0.8, mark: ['spots', '#26323a'] },
  eel: { back: '#2e2f22', side: '#57533a', belly: '#cbbf98', fin: '#45432f', deep: 0.46, long: 2.4, fins: 0.4, thick: 0.62 },
};
/** One dried whole, as it hangs on a line. */
export const DRY: Fish = { back: '#6f4f2c', side: '#a67c46', belly: '#c9a466', fin: '#7d5a34', deep: 0.86, long: 1.12, fins: 0.7, thick: 0.62, dry: true };
