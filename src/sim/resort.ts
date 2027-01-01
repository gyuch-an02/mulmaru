// The resort that never opened: a terrace of concrete laid on the ground with an empty pool, three rooms, a kitchen and a pen
// for crocodiles. It is a thing in the world, not a part of the island, so that it also comes to islands people already live on.
// Every measure here is in its own metres: x to its right, z out of its front.
import { make } from './bag.ts';
import { BUILDS, RESORT } from './data.ts';
import type { Land } from './land.ts';
import { clamp, hash, lerp, rng, step } from './rng.ts';
import type { Obj, World } from './sim.ts';
import { avenueEnd, paved, planted, springOf, type Piece } from './spring.ts';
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

/** The lowest and the highest ground under the place if it stood here; nothing where it is too low, under water or taken. */
function span(land: Land, o: Placed, dry: number): [number, number] | null {
  let lo = 1e9, hi = -1e9; for (let u = A[0]; u <= A[2]; u += 7) for (let v = A[1]; v <= A[3]; v += 6) { const q = outOf(o, u, v), y = land.at(q.x, q.z); lo = Math.min(lo, y); hi = Math.max(hi, y); if (y < dry || land.lakeAt(q.x, q.z, 3) || land.places.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 14)) return null; } return [lo, hi];
}
/** At the far end of the rows of palms, its front steps on their middle line, looking back at the bath. Nothing when the ground there is too rough. */
function atAvenue(land: Land): Placed | null {
  const e = avenueEnd(land), V = RESORT.avenue, stair = (RESORT.front[0] + RESORT.front[1]) / 2; if (!e) return null; let best: Placed | null = null, least = Infinity;
  for (let d = V.from; d <= V.to; d += 3) for (let i = -4; i <= 4; i++) { const t = i / 4 * V.bend, a = e.ry + t, o = { ...outOf({ x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d, ry: a + Math.PI }, -stair, 0), ry: a + Math.PI }, s = span(land, o, RESORT.isle.dry); if (!s || s[1] - s[0] > V.rough || land.regionAt(o.x, o.z).id !== 'resort') continue; const cost = s[1] - s[0] + Math.abs(t) * V.turn; if (cost < least) { least = cost; best = o; } }
  return best;
}
/** Where the place stands on an island: the most level ground near the south lighthouse, looking out to sea; on islands that have an isle of its own, on that isle, at the end of the rows of palms or else clear of them and of the hot spring. Nothing when there is none. */
export function plotOf(land: Land): Placed | null {
  const end = atAvenue(land); if (end) return end;
  const isle = land.isles.find((q) => q.id === 'resort'), t = isle ?? land.places.find((p) => p.id === 'light'), S = isle ? RESORT.isle : RESORT.site; if (!t) return null; let best: Placed | null = null, least: number = S.rough; const palms = isle ? planted(land) : [], spring = isle && springOf(land);
  for (let d = S.from; d <= S.to; d += 10) for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d, o = { x, z, ry: isle ? a : Math.atan2(x, z) }; let lo = 1e9, hi = -1e9;
    if (spring && Math.hypot(spring.x - x, spring.z - z) < RESORT.isle.spring) continue; if (palms.some((p) => { const q = into(o, p); return beyond(q.x, q.z) < RESORT.isle.palms; })) continue;
    for (let u = A[0]; u <= A[2] && hi - lo < least; u += 7) for (let v = A[1]; v <= A[3]; v += 6) { const q = outOf(o, u, v), y = land.at(q.x, q.z); lo = Math.min(lo, y); hi = Math.max(hi, y); if (y < S.dry || land.lakeAt(q.x, q.z, 3) || land.places.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 14)) hi = 1e9; }
    const cost = hi - lo + d * S.near + (land.regionAt(x, z).id === (isle ? 'resort' : 'palm') ? 0 : S.strange); if (cost < least) { least = cost; best = o; }
  }
  return best;
}
/** Whether people have already settled where the place would stand. */
const taken = (w: World, o: Placed) => [...w.objs.values()].some((q) => (BUILDS[q.k] || q.k === 'cache' || q.k === 'tale' || q.k === 'trough' || q.k === 'gate') && beyond(into(o, q).x, into(o, q).z) < RESORT.rim);
/** Where the paving between the bath and the front steps turns: its start, the end of the palms, and the steps if the place stands there. */
const ways = new WeakMap<Land, { at: unknown; l: Spot[] }>();
function way(land: Land): Spot[] { let w = ways.get(land); if (!w || w.at !== land.yard) ways.set(land, (w = { at: land.yard, l: turns(land) })); return w.l; }
function turns(land: Land): Spot[] {
  const q = springOf(land), e = avenueEnd(land), o = land.yard; if (!q || !e) return []; const l: Spot[] = [{ x: q.x + Math.sin(q.ry) * 13, z: q.z + Math.cos(q.ry) * 13 }, e];
  if (o) { const s = outOf(o, (RESORT.front[0] + RESORT.front[1]) / 2, D.d + T * RESORT.steps); if (Math.hypot(s.x - e.x, s.z - e.z) < RESORT.avenue.to) l.push(s); } return l;
}
/** Whether a spot lies on that paving, where no grass stands. */
export function onPath(land: Land, x: number, z: number): boolean { const l = way(land); if (!l.length || Math.hypot(x - l[1]!.x, z - l[1]!.z) > 110) return false; return l.some((a, i) => { const b = l[i + 1]; if (!b) return false; const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < 1.05; }); }
const laid = new WeakMap<Land, { at: unknown; l: Piece[] }>();
/** The stones of that paving: more of them are gone the farther one comes from the bath. */
export function pathOf(land: Land): Piece[] {
  const had = laid.get(land); if (had && had.at === land.yard) return had.l; const l: Piece[] = [], w = way(land), P = RESORT.path, r = rng(hash(land.seed, 646)), all = w.reduce((s, b, i) => s + (i ? Math.hypot(b.x - w[i - 1]!.x, b.z - w[i - 1]!.z) : 0), 0); let done = 0;
  for (let i = 1; i < w.length; i++) { const a = w[i - 1]!, b = w[i]!, d = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z); for (let t = P.every / 2; t < d; t += P.every) for (const side of [-P.half, P.half]) { const gone = r() < lerp(P.gone[0], P.gone[1], (done + t) / all), o = outOf({ x: a.x + Math.sin(ry) * t, z: a.z + Math.cos(ry) * t, ry }, side + (r() - 0.5) * 0.1, (r() - 0.5) * 0.12), k = `bath_flag${Math.floor(r() * 4.5)}`, turn = (r() < 0.5 ? Math.PI : 0) + Math.PI / 2 + (r() - 0.5) * 0.16; if (!gone && !paved(land, o.x, o.z) && !land.lakeAt(o.x, o.z, 1)) l.push({ k, ...o, ry: ry + turn, up: 0 }); } done += d; }
  laid.set(land, { at: land.yard, l }); return l;
}
/** Whether a tree here, in the metres of the place, would hide it from those who come up the rows of palms. */
export const hides = (x: number, z: number): boolean => beyond(x, z) < RESORT.view[1] || (z > 0 && z < A[3] + RESORT.view[0] && x > A[0] && x < A[2]);
/** Sets the place on the island, unless it stands there or somebody lives on the spot. */
export function found(w: World) {
  if ([...w.objs.values()].some((o) => o.k === 'resort')) return; const o = plotOf(w.land); if (!o || taken(w, o)) return;
  w.put({ k: 'resort', ...o }); const r = rng(hash(w.seed, 641));
  const own = !!springOf(w.land); for (const [i, [x, z, v]] of RESORT.holds.entries()) w.put({ k: 'cache', v, ...outOf(o, x, z), ry: o.ry + (r() - 0.5) * 0.5, bag: w.bagOf([...(own ? RESORT.parts[i]!.map(([k, n]) => make(k, n, 0)) : []), ...w.roll('resort', r)], 12) });
  w.put({ k: 'pool', v: 'rain', ...outOf(o, ...P.puddle), ry: o.ry, n: RESORT.rain.holds / 2 });
}
/** Whether something of this size cannot stand here because of the place: nothing with a roof, nothing that wants earth, nothing in a wall. */
export function hinders(o: Placed, k: string, p: Spot): boolean {
  const q = into(o, p), b = BUILDS[k]!, out = beyond(q.x, q.z); if (out > 4) return false; if (b.roof) return true;
  return (lift(q.x, q.z) > 0 && (k === 'plot' || k === 'pen')) || touches(PARTS, q, clamp(b.r, 0.1, 1));
}
