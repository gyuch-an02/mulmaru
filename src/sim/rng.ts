// Seeded numbers and noise, the same on the server and in the browser.
export type Rng = () => number;
/** A small fast generator (mulberry32). */
export function rng(seed: number): Rng { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Mixes numbers into one seed. */
export function hash(...n: number[]): number { let h = 0x811c9dc5; for (const v of n) { h ^= Math.floor(v) | 0; h = Math.imul(h, 0x01000193); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; } return h >>> 0; }
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** Smooth 0 to 1 as x goes from a to b. */
export const step = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Gradient noise in -1..1 for one seed. */
export function noise2(seed: number) {
  const r = rng(seed), p = new Uint8Array(512), gx = new Float32Array(256), gy = new Float32Array(256);
  for (let i = 0; i < 256; i++) { p[i] = i; const a = r() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = p[i]!; p[i] = p[j]!; p[j] = t; }
  p.copyWithin(256, 0, 256);
  const g = (i: number, x: number, y: number) => gx[i]! * x + gy[i]! * y;
  const n = (x: number, y: number) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), a = p[X]! + Y, b = p[X + 1]! + Y;
    return 1.5 * lerp(lerp(g(p[a]!, fx, fy), g(p[b]!, fx - 1, fy), u), lerp(g(p[a + 1]!, fx, fy - 1), g(p[b + 1]!, fx - 1, fy - 1), u), v); };
  const fbm = (x: number, y: number, o = 4) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * n(x * f + i * 17.3, y * f - i * 9.1); a *= 0.5; f *= 2.03; } return v; };
  const ridge = (x: number, y: number, o = 4) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * (1 - Math.abs(n(x * f + i * 11.7, y * f)) * 2); a *= 0.5; f *= 2.1; } return v; };
  return { n, fbm, ridge };
}
