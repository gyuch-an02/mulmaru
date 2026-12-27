// Fish, lofted from the outline of a real one: a body of scales, a gill, a mouth, eyes, and fins with their rays.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../sim/rng.ts';

/** Colours from the back down, how deep the body is against a bass, and whether it has been over a fire. */
export interface Fish { back: string; side: string; belly: string; fin: string; deep: number; roast?: boolean }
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

export function fish(f: Fish): THREE.BufferGeometry {
  const r = rng(9), col = (c: string) => new THREE.Color(c), back = col(f.back), side = col(f.side), belly = col(f.belly), fin = col(f.fin), char = col('#1f120b'), out: THREE.BufferGeometry[] = [], sheet = sheets(out), c = new THREE.Color(), up = (t: number) => top(t) * f.deep, down = (t: number) => low(t) * f.deep;
  sheet(LENGTHS, ROUND, (t, v) => { const a = v * Math.PI * 2, hi = up(t), lo = down(t), x = HEAD - t * LONG, s = Math.sin(a), k = Math.cos(a), cheek = 1 + 0.07 * soft(0.28, 0.24, t) * soft(0.08, 0.16, t); return [x, (hi + lo) / 2 + (hi - lo) / 2 * s, wide(t) * cheek * Math.sign(k) * Math.abs(k) ** 0.85 + bend(x)]; }, (t, v) => {
    const s = Math.sin(v * Math.PI * 2), row = Math.floor((s + 1) * 9), scale = t > 0.27 ? 0.88 + 0.18 * Math.abs(Math.sin((t * 34 + (row % 2) * 0.5) * Math.PI)) : 1; c.copy(belly).lerp(side, soft(-0.7, 0, s)).lerp(back, soft(0.2, 0.62, s + 0.08 * Math.sin(t * 34))).multiplyScalar(scale * (0.98 + r() * 0.04));
    /* the edge of the gill cover, the mouth and the line along the flank */ const gill = Math.abs(t - (0.255 - 0.055 * s * s - (s < 0 ? 0.03 * -s : 0))); c.multiplyScalar(1 - 0.62 * soft(0.014, 0.003, gill) * soft(0.95, 0.7, Math.abs(s))); if (t < 0.085) c.multiplyScalar(1 - 0.7 * soft(0.2, 0.05, Math.abs(s + 0.25 + t * 4))); if (t > 0.27) c.multiplyScalar(1 - 0.28 * soft(0.1, 0.03, Math.abs(s - 0.28 + 0.2 * t)));
    if (f.roast) { const cut = Math.abs(((t * 6.2 + s * 0.35) % 1) - 0.5); if (t > 0.3 && t < 0.84) c.lerp(char, 0.85 * soft(0.13, 0.05, cut) * soft(0.95, 0.6, Math.abs(s))); c.lerp(char, 0.45 * soft(0.5, 1, Math.abs(Math.sin(t * 11 + s * 2.3) * Math.sin(t * 5 - s * 3)))); } return c;
  });
  /** A fin: `root` runs along the body, `tip` gives the end of each ray. Rays stand out dark on a paler skin. */
  const web = (rays: number, root: (u: number) => [number, number, number], tip: (u: number) => [number, number, number]) => sheet(rays * 4, 5, (u, v) => { const a = root(u), b = tip(u), lift = 0.004 * Math.cos(u * rays * Math.PI * 2); return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, a[2] + (b[2] - a[2]) * v + lift]; }, (u, v) => c.copy(fin).multiplyScalar((0.88 + 0.18 * (0.5 + 0.5 * Math.cos(u * rays * Math.PI * 2 + Math.PI))) * (1.12 - 0.3 * v)).lerp(char, f.roast ? 0.75 * v : 0), true);
  const on = (t: number, y: number): [number, number, number] => [HEAD - t * LONG, y, bend(HEAD - t * LONG)], end = HEAD - LONG;
  web(13, (u) => [end + 0.03, (u * 2 - 1) * 0.055 * f.deep, bend(end)], (u) => { const s = u * 2 - 1, l = 0.15 + 0.2 * Math.abs(s) ** 1.3; return [end - l, s * (0.25 - 0.03 * Math.abs(s)), bend(end - l) + 0.012 * Math.sin(u * 7)]; });
  // The front half of the back fin stands on spines, the rest is soft.
  web(17, (u) => { const t = 0.29 + u * 0.47; return on(t, up(t) - 0.015); }, (u) => { const t = 0.29 + u * 0.47, spiny = u < 0.58, h = spiny ? 0.105 * Math.sin(Math.min(1, u / 0.58 * 0.8 + 0.2) * Math.PI) + 0.035 + 0.014 * Math.abs(Math.sin(u * 17 * Math.PI)) : 0.09 * Math.sin((u - 0.58) / 0.42 * 2.5 + 0.62); return on(t + 0.055 + u * 0.03, up(t) + h); });
  web(8, (u) => { const t = 0.63 + u * 0.16; return on(t, down(t) + 0.012); }, (u) => { const t = 0.63 + u * 0.16; return on(t + 0.075, down(t) - 0.1 * (1 - u * 0.65)); });
  for (const q of [1, -1]) {
    web(6, (u) => { const [x, , z] = on(0.34 + u * 0.05, 0); return [x, down(0.35) + 0.02, z + q * 0.045]; }, (u) => { const [x, , z] = on(0.44 + u * 0.07, 0); return [x, down(0.35) - 0.12 * (1 - u * 0.75), z + q * 0.085]; });
    web(9, (u) => { const [x, , z] = on(0.285, 0); return [x, -0.075 * f.deep + (u - 0.5) * 0.07, z + q * 0.112]; }, (u) => { const [x, , z] = on(0.47 - 0.05 * Math.abs(u * 2 - 1.2), 0); return [x, -0.085 * f.deep + (u - 0.5) * 0.2, z + q * 0.165]; });
    const e = 0.108, x = HEAD - e * LONG, y = up(e) * 0.4 + 0.005, z = wide(e) * 0.93; for (const [rad, flat, tint] of [[0.04, 0.35, f.roast ? '#8d8371' : '#c9b36a'], [0.025, 0.72, f.roast ? '#d8d0bd' : '#0b0c0e']] as const) { const g = new THREE.SphereGeometry(rad, 18, 12).toNonIndexed(), k = col(tint), n = g.attributes.position!.count; g.scale(1, 1, flat).translate(x, y, q * z + bend(x)); g.setAttribute('tone', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [k.r, k.g, k.b, 0]).flat(), 4)); g.deleteAttribute('uv'); out.push(g); }
  }
  return whole(out);
}

/** A fish split down the back, opened flat and dried: the backbone in the middle, ribs to both sides, skin curling at the rim. */
export function dried(): THREE.BufferGeometry {
  const r = rng(4), out: THREE.BufferGeometry[] = [], sheet = sheets(out), c = new THREE.Color(), flesh = new THREE.Color('#b98c56'), dark = new THREE.Color('#5c4128'), bone = new THREE.Color('#e4d3ab'), half = (t: number) => (top(t) - low(t)) * 0.92 * (1 - 0.06 * Math.sin(t * 23)), end = HEAD - LONG;
  sheet(90, 44, (t, v) => { const s = v * 2 - 1; return [HEAD - t * LONG, 0.1 * Math.abs(s) ** 2.4 + 0.012 * Math.sin(t * 17 + s * 5) + 0.02 * soft(0.07, 0, Math.abs(s)), s * half(t)]; }, (t, v) => { const s = Math.abs(v * 2 - 1), rib = Math.abs(((t * 15 - s * 1.1 + 9) % 1) - 0.5); c.copy(flesh).multiplyScalar(0.93 + 0.08 * r()).lerp(dark, 0.75 * soft(0.8, 1, s) + 0.8 * soft(0.27, 0.2, t) * soft(0.1, 0.5, s)); if (t > 0.27 && t < 0.8) c.lerp(bone, 0.6 * soft(0.12, 0.05, rib) * soft(0.72, 0.4, s)); return c.lerp(bone, 0.85 * soft(0.075, 0.045, s) * soft(0.16, 0.22, t)).multiplyScalar(1 - 0.4 * soft(0.035, 0, Math.abs(s - 0.1)) * soft(0.2, 0.3, t)); }, true);
  sheet(52, 5, (u, v) => { const s = u * 2 - 1, l = 0.13 + 0.2 * Math.abs(s) ** 1.3; return [end + 0.02 - l * v, 0.01 + 0.05 * v * s * s, s * (0.09 + 0.19 * v)]; }, (u) => c.copy(dark).multiplyScalar(1.15 + 0.35 * Math.cos(u * 13 * Math.PI * 2)), true);
  return whole(out);
}
