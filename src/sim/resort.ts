// The resort that never opened: a terrace of concrete laid on the ground with an empty pool, three rooms, a kitchen and a pen
// for crocodiles. It is a thing in the world, not a part of the island, so that it also comes to islands people already live on.
// Every measure here is in its own metres: x to its right, z out of its front.
import { BUILDS, RESORT } from './data.ts';
import type { Land } from './land.ts';
import { clamp, hash, lerp, rng, step } from './rng.ts';
import type { Obj, World } from './sim.ts';
import { into, outOf, touches, type Placed, type Solid, type Spot } from './turn.ts';

const { deck: D, high: H, floor: F, flat: A, tread: T, pool: P, rooms: R, pen: C } = RESORT;

/** How far a spot is from the edge of the pool: below zero in it. Circles that melt into each other. */
export function basinAt(x: number, z: number): number { return P.of.map(([a, b, r]) => Math.hypot(x - a, z - b) - r).reduce((a, b) => { const k = Math.max(0, P.melt - Math.abs(a - b)) / P.melt; return Math.min(a, b) - k * k * P.melt / 4; }); }
/** The edge of the pool as points around its middle, `more` metres outside it. */
export function brim(n: number, more = 0): [number, number][] { return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); let lo = 0, hi = 12; for (let t = 0; t < 24; t++) { const m = (lo + hi) / 2; if (basinAt(P.mid[0] + s * m, P.mid[1] + c * m) < more) lo = m; else hi = m; } return [P.mid[0] + s * lo, P.mid[1] + c * lo]; }); }
/** The floor of the pool rises towards its shallow end, from where one steps out. It has settled a little here and there. */
export const bedAt = (x: number, z: number) => lerp(H - P.out, F, step(P.shallow, P.deep, x + 0.35 * Math.sin(z * 1.1) + 0.16 * Math.sin(z * 2.9 + 1)));
/** How high the terrace stands over the ground at a spot; steps lead up in front and on the right. */
export function lift(x: number, z: number): number {
  if (Math.abs(x) <= D.w && Math.abs(z) <= D.d) return basinAt(x, z) < 0 ? bedAt(x, z) : H;
  for (const [out, along, from, to] of [[z - D.d, x, ...RESORT.front], [x - D.w, z, ...RESORT.side]] as const) if (out > 0 && out < T * (RESORT.steps - 1) && along > from && along < to) return H * (1 - (Math.floor(out / T) + 1) / RESORT.steps);
  return 0;
}
/** How far a spot is outside the level ground of the place. */
export const beyond = (x: number, z: number) => Math.hypot(Math.max(0, A[0] - x, x - A[2]), Math.max(0, A[1] - z, z - A[3]));

/** The walls of the rooms, which no hand reaches through: between them the fronts stand open, but for the first, which was finished. */
export const WALLS: Solid[] = (() => {
  const { x, z, wide: w, deep: d, n, thick: r, door, stub } = R, out: Solid[] = [[x, z, x + w * n, z, r]]; for (let i = 0; i <= n; i++) out.push([x + w * i, z, x + w * i, z + d, r]);
  for (let i = 0; i < n; i++) { const a = x + w * i, b = a + w, f = z + d; if (i) out.push([a, f, a + stub, f, r], [b - stub, f, b, f, r]); else out.push([a, f, b - stub - door, f, r], [b - stub, f, b, f, r]); } return out;
})();
/** The wall round the pen, open at its gate. */
export const ring = (n: number = C.n): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = C.gate + C.gap + (i / n) * (Math.PI * 2 - C.gap * 2); return [C.x + Math.sin(a) * C.r, C.z + Math.cos(a) * C.r]; });
/** Everything solid in the place. */
export const PARTS: Solid[] = [
  ...WALLS, ...ring().slice(1).map(([x, z], i): Solid => [...ring()[i]!, x, z, 0.16]), [C.x + 0.4, C.z - 1, C.x + 2.2, C.z - 1, 1],
  ...RESORT.planters.map(([x, z]): Solid => [x, z, x, z, 0.95]), ...RESORT.shades.map(([x, z]): Solid => [x, z, x, z, 0.24]),
  ...RESORT.chairs.map(([x, z, a]): Solid => [x - Math.sin(a) * 0.6, z - Math.cos(a) * 0.6, x + Math.sin(a) * 0.6, z + Math.cos(a) * 0.6, 0.36]),
  [RESORT.pot[0], RESORT.pot[1], RESORT.pot[0], RESORT.pot[1], 0.78], [RESORT.sink[0] - 0.8, RESORT.sink[1], RESORT.sink[0] + 0.8, RESORT.sink[1], 0.34], [RESORT.bags[0] - 0.4, RESORT.bags[1], RESORT.bags[0] + 0.4, RESORT.bags[1], 0.62],
  ...[0, 1, 2, 3].map((i): Solid => { const [a, b, c, d] = RESORT.shed, x = i & 1 ? a + 0.1 : c - 0.1, z = i & 2 ? b + 0.1 : d - 0.1; return [x, z, x, z, 0.07]; }),
];
/** In which room a spot lies, or `n` for the kitchen, or -1. */
export function roomOf(o: Placed, p: Spot, more = 0): number {
  const q = into(o, p), [a, b, c, d] = RESORT.shed; if (q.x > a - more && q.x < c + more && q.z > b - more && q.z < d + more) return R.n;
  const i = Math.floor((q.x - R.x) / R.wide); return q.z > R.z - more && q.z < R.z + R.deep + more && i >= 0 && i < R.n ? i : -1;
}
/** The degrees kept by the roof over a spot, or nothing. The last room has lost its roof. */
export const underRoof = (o: Placed, p: Spot): number | null => [...RESORT.warm.rooms, RESORT.warm.shed][roomOf(o, p)] || null;

/** Where the place stands on an island: the most level ground near the south lighthouse, looking out to sea. Nothing when there is none. */
export function plotOf(land: Land): Placed | null {
  const t = land.places.find((p) => p.id === 'light'), S = RESORT.site; if (!t) return null; let best: Placed | null = null, least = S.rough;
  for (let d = S.from; d <= S.to; d += 10) for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d, o = { x, z, ry: Math.atan2(x, z) }; let lo = 1e9, hi = -1e9;
    for (let u = A[0]; u <= A[2] && hi - lo < least; u += 7) for (let v = A[1]; v <= A[3]; v += 6) { const q = outOf(o, u, v), y = land.at(q.x, q.z); lo = Math.min(lo, y); hi = Math.max(hi, y); if (y < S.dry || land.lakeAt(q.x, q.z, 3) || land.places.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 14)) hi = 1e9; }
    const cost = hi - lo + d * S.near + (land.regionAt(x, z).id === 'palm' ? 0 : S.strange); if (cost < least) { least = cost; best = o; }
  }
  return best;
}
/** Whether people have already settled where the place would stand. */
const taken = (w: World, o: Placed) => [...w.objs.values()].some((q) => (BUILDS[q.k] || q.k === 'cache' || q.k === 'tale' || q.k === 'trough' || q.k === 'gate') && beyond(into(o, q).x, into(o, q).z) < RESORT.rim);
/** Sets the place on the island, unless it stands there or somebody lives on the spot. */
export function found(w: World) {
  if ([...w.objs.values()].some((o) => o.k === 'resort')) return; const o = plotOf(w.land); if (!o || taken(w, o)) return;
  w.put({ k: 'resort', ...o }); const r = rng(hash(w.seed, 641));
  for (const [x, z, v] of RESORT.holds) w.put({ k: 'cache', v, ...outOf(o, x, z), ry: o.ry + (r() - 0.5) * 0.5, bag: w.bagOf(w.roll('resort', r), 12) });
  w.put({ k: 'pool', v: 'rain', ...outOf(o, ...P.puddle), ry: o.ry, n: RESORT.rain.holds / 2 });
}
/** Whether something of this size cannot stand here because of the place: nothing with a roof, nothing that wants earth, nothing in a wall. */
export function hinders(o: Placed, k: string, p: Spot): boolean {
  const q = into(o, p), b = BUILDS[k]!, out = beyond(q.x, q.z); if (out > 4) return false; if (b.roof) return true;
  return (lift(q.x, q.z) > 0 && (k === 'plot' || k === 'pen')) || touches(PARTS, q, clamp(b.r, 0.1, 1));
}
