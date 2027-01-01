// The hot spring of the resort isle with its planted palms and crocodiles, and the small spring among the rocks of the
// pine cape. Both are part of the land, a pure function of the seed. Rules in design/gdd/regions.md.
import { STRAYS, type Isle } from './data.ts';
import type { Land, Place, PropAt } from './land.ts';
import { hash, lerp, rng, step } from './rng.ts';
import type { Ground } from './shapes.ts';
import type { Player, World } from './sim.ts';

/** The hot spring of the resort isle. Metres: how high its hollow lies (above every tide, and under the 3.4 a crocodile climbs), how far it is level and where the old ground is whole again, and the pool's radius; `off` and `side` say where on the isle it is, as a share of its radius and an angle. `clear`: how far around it no wild tree stands, and `apart` how far one keeps from a planted palm. `greens` grow where the snow melts. `palms`: how many stand in the ring and how far out, how many in each of two rows, how far apart along and across, and the share that died. `brood`: the crocodiles that lie there, from how near they are seen, and the hours until others come after one is killed. */
export const SPRING = { id: 'spring', high: 2.5, flat: 25, rim: 46, pool: 9, off: 0.42, side: 0.5, clear: 24, apart: 5, palms: { ring: 11, out: 17, row: 14, every: 6.5, half: 4.2, died: 0.12 }, /** what can be dug up in winter where the snow melts: how many of each, and between which metres from the middle */ greens: { naeng_w: 11, dallae_w: 6, from: 15.5, to: 19 }, brood: { mob: 'croc', many: 2, near: 90, again: 72 } };
/** The small fresh spring at the foot of the rocks of the pine cape: its region, metres of height it may lie at, the steepest ground it takes, metres it keeps from ruins, its radius, and how many rocks stand around it. */
export const SEEP = { region: 'palm', reach: 1020, look: 10, from: 4.5, to: 30, flat: 0.3, clear: 45, pool: 5.5, rocks: 7 };

/** The open-air bath that was begun around the hot spring. Metres: `curb`, how far its ground lies above the water, and `ground`, to where that is level and where the old ground is whole again; `wall`: the dry-stone wall, as long as one piece of it, how high and thick, and where along it (angles from its front) it has fallen; `flags`: rows of paving outside the wall, how wide a row and a stone are, and the share that is gone; `thaw`: to where snow never stays and from where it lies as elsewhere. `pipe` and `arbor` say at which angle they stand. */
export const BATH = { curb: 0.12, ground: [16.5, 24] as const, wall: { long: 1.25, high: 0.46, thick: 0.56, fallen: [0.35, 3.3] }, flags: { rows: 4, row: 0.92, long: 1.12, gone: 0.13 }, thaw: [14, 25] as const, pipe: 1.62, arbor: 2.3 };

/** What stands at one place, and on islands that have the hot spring there instead. Saved islands without it keep the first. */
export interface Seat { at: string; moved?: string }
/** The place of such a thing on this island. */
export const seat = (land: Land, s: Seat): Place | undefined => (s.moved ? land.places.find((p) => p.id === s.moved) : undefined) ?? land.places.find((p) => p.id === s.at);
/** The hot spring of this island, if it has one. */
export const springOf = (land: Land): Place | undefined => land.places.find((p) => p.id === SPRING.id);

/** Makes the hollow of the hot spring on the resort isle, low enough that its crocodiles can walk all of it. */
export function settleResort(g: Ground, o: Isle) {
  const S = SPRING, a = S.side + (rng(hash(g.seed, 640))() - 0.5) * 0.8, x = o.x + Math.cos(a) * o.r * S.off, z = o.z + Math.sin(a) * o.r * S.off;
  g.flatten(x, z, S.high, S.flat, S.rim); g.pool(x, z, S.pool, true);
  /* the terrace somebody paved around it lies level, a hand above the water */
  g.each(x, z, BATH.ground[1], (k, d) => { if (d >= S.pool) g.h[k] = lerp(S.high + BATH.curb, g.h[k]!, step(BATH.ground[0], BATH.ground[1], d)); });
  /* it looks to the middle of the isle, where the rows of palms lead */
  g.places.push({ id: S.id, kind: 'spring', name: '온천', x, z, y: S.high, ry: Math.atan2(o.x - x, o.z - z) });
}

/** Finds the foot of a rock in the pine cape and lets fresh water stand there. Returns where, for the rocks around it. */
export function settleSeep(g: Ground & Pick<Land, 'regionAt' | 'slope' | 'lakeAt'>): { x: number; z: number } | undefined {
  const S = SEEP; let best = Infinity, at: { x: number; z: number } | undefined;
  for (let z = -S.reach; z < S.reach; z += S.look) for (let x = 0; x < S.reach; x += S.look) {
    if (g.regionAt(x, z).id !== S.region) continue; const y = g.at(x, z); if (y < S.from || y > S.to || g.places.some((p) => Math.hypot(p.x - x, p.z - z) < S.clear) || g.lakeAt(x, z, 40)) continue;
    const s = g.slope(x, z); if (s > S.flat) continue; let wall = 0; for (let a = 0; a < 8; a++) wall = Math.max(wall, g.at(x + Math.cos(a * 0.785) * 15, z + Math.sin(a * 0.785) * 15) - y);
    const cost = s * 4 - Math.min(wall, 7) * 0.5; if (cost < best) { best = cost; at = { x, z }; }
  }
  if (at) { g.flatten(at.x, at.z, g.at(at.x, at.z), S.pool * 1.3, S.pool * 2.6); g.pool(at.x, at.z, S.pool); } return at;
}

/** One piece of the bath: what it is, where, which way its back looks, and metres it is above the ground there. */
export interface Piece { k: string; x: number; z: number; ry: number; up: number }
interface Bath { q: Place; /** metres from the middle to the wall, all around */ ring: number[]; parts: Piece[] }
const ROUND = 72, baths = new WeakMap<Land, Bath | null>();
/** The wall goes where the water ends, without following every dent of the bank. */
function laid(land: Land, q: Place): number[] {
  const edge = Array.from({ length: ROUND }, (_, i) => { const a = i / ROUND * 6.283; let d = 5; while (d < 14 && land.at(q.x + Math.sin(a) * d, q.z + Math.cos(a) * d) < SPRING.high) d += 0.1; return d; }), at = (l: number[], i: number) => l[(i + ROUND) % ROUND]!, wide = edge.map((_, i) => Math.max(...[-2, -1, 0, 1, 2].map((k) => at(edge, i + k))));
  return wide.map((_, i) => { let s = 0; for (let k = -4; k <= 4; k++) s += at(wide, i + k); return s / 9 + BATH.wall.thick / 2; });
}
/** Metres from the middle of the bath to its wall, in a direction. */
const wallAt = (b: Bath, a: number) => { const t = ((a / 6.283 % 1) + 1) % 1 * ROUND, i = Math.floor(t); return lerp(b.ring[i % ROUND]!, b.ring[(i + 1) % ROUND]!, t - i); };
/** The bath of this island, if it has one: always the same for the same island. */
export function bathOf(land: Land): Bath | null {
  const had = baths.get(land); if (had !== undefined) return had; const q = springOf(land); if (!q) { baths.set(land, null); return null; }
  const b: Bath = { q, ring: laid(land, q), parts: [] }, r = rng(hash(land.seed, 644)), { wall: W, flags: F } = BATH, top = SPRING.high + BATH.curb, put = (k: string, a: number, out: number, turn = 0) => { const d = wallAt(b, a) + out, x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d; b.parts.push({ k, x, z, ry: a + turn, up: top - land.at(x, z) }); };
  /* along the wall, a row at a time, in steps of the same length */ const along = (out: number, long: number, f: (a: number, turn: number) => void) => { let all = 0; const N = 360, d = (i: number) => wallAt(b, i / N * 6.283) + out; for (let i = 0; i < N; i++) all += Math.hypot(d(i) * 6.283 / N, d(i + 1) - d(i)); const one = all / Math.round(all / long); let gone = one / 2; for (let i = 0; i < N; i++) { const arc = d(i) * 6.283 / N, rise = d(i + 1) - d(i); gone += Math.hypot(arc, rise); if (gone >= one) { gone -= one; f((i + 0.5) / N * 6.283, -Math.atan2(rise, arc)); } } };
  const from = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); along(0, W.long, (a, turn) => { const near = Math.min(...W.fallen.map((f) => from(a, q.ry + f))); put(near < 0.13 ? 'bath_fallen' : `bath_wall${Math.floor(r() * 3)}`, a, 0, turn); });
  for (let j = 0; j < F.rows; j++) along(W.thick / 2 + 0.08 + (j + 0.5) * F.row, F.long, (a, turn) => { if (r() > F.gone * (1 + j * 0.9)) put(`bath_flag${Math.floor(r() * 4.5)}`, a + (r() - 0.5) * 0.008, (r() - 0.5) * 0.06 + W.thick / 2 + 0.08 + (j + 0.5) * F.row, turn + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * 0.07); });
  put('bath_pipe', q.ry + BATH.pipe, 0.1); put('bath_fall', q.ry + BATH.pipe, 0.1); put('bath_arbor', q.ry + BATH.arbor, 1.1); baths.set(land, b); return b;
}
/** How much higher than the ground one stands on the low wall of the bath: everybody steps over it, crocodiles too. */
export function stepUp(land: Land, x: number, z: number): number {
  const q = springOf(land); if (!q || Math.hypot(x - q.x, z - q.z) > 16) return 0; const b = bathOf(land)!, a = Math.atan2(x - q.x, z - q.z), off = Math.abs(Math.hypot(x - q.x, z - q.z) - wallAt(b, a)), low = BATH.wall.fallen.some((f) => Math.cos(a - q.ry - f) > Math.cos(0.13)), y = SPRING.high + BATH.curb + (low ? 0.12 : BATH.wall.high);
  return off < 0.5 ? Math.max(0, y - land.at(x, z)) * step(0.5, 0.26, off) : 0;
}
/** Whether this spot is in the bath or on its paving, where nothing takes root. */
export const paved = (land: Land, x: number, z: number): boolean => { const q = springOf(land); return !!q && Math.hypot(x - q.x, z - q.z) < 18 && Math.hypot(x - q.x, z - q.z) < wallAt(bathOf(land)!, Math.atan2(x - q.x, z - q.z)) + BATH.flags.row * BATH.flags.rows + 0.3; };
/** The share of the snow that stays here: none by the warm water. */
export const thaw = (land: Land, x: number, z: number): number => { const q = springOf(land); return q ? step(BATH.thaw[0], BATH.thaw[1], Math.hypot(x - q.x, z - q.z)) : 1; };

const grown = new WeakMap<Land, PropAt[]>();
/** The palms somebody planted in a ring around the hot spring and in two rows leading away from it, with gaps where one died, and the rocks around both springs. */
export function planted(land: Land): PropAt[] {
  const had = grown.get(land); if (had) return had; const out: PropAt[] = [], q = springOf(land), S = SPRING;
  const put = (kind: string, x: number, z: number, r: () => number, size: number) => { const y = land.at(x, z); if (y < 1.7 || land.lakeAt(x, z, 1) || land.slope(x, z) > 0.8 || out.some((p) => Math.hypot(p.x - x, p.z - z) < 1.6)) return; out.push({ id: `${Math.floor(x / 64)}_${Math.floor(z / 64)}_y${out.length}`, kind, x, y, z, ry: r() * 6.283, s: size }); };
  const rocks = (x: number, z: number, from: number, n: number, salt: number) => { const r = rng(hash(land.seed, salt)); for (let i = 0; i < n; i++) { const a = (i + r() * 0.7) / n * 6.283; let d = from * 0.5; while (d < from * 2 && land.lakeAt(x + Math.sin(a) * d, z + Math.cos(a) * d)) d += 0.5; d += 0.9 + r() * 0.5; put('boulder', x + Math.sin(a) * d, z + Math.cos(a) * d, r, 0.3 + r() * 0.42); } };
  if (q) {
    const r = rng(hash(land.seed, 641)), P = S.palms, sin = Math.sin(q.ry), cos = Math.cos(q.ry), lives = () => r() > P.died, size = () => 0.9 + r() * 0.3;
    for (let i = 0; i < P.ring; i++) { const a = (i + 0.5) / P.ring * 6.283 + (r() - 0.5) * 0.16, live = lives(), s = size(); if (live) put('palm', q.x + Math.sin(q.ry + a) * P.out, q.z + Math.cos(q.ry + a) * P.out, r, s); }
    for (let i = 0; i < P.row; i++) for (const side of [-1, 1]) { const t = P.out + 7 + i * P.every, w = side * P.half + (r() - 0.5) * 0.6, live = lives(), s = size(); if (live) put('palm', q.x + sin * t + cos * w, q.z + cos * t - sin * w, r, s); }
  }
  if (q) { const r = rng(hash(land.seed, 645)), { from, to, ...kinds } = S.greens; for (const [k, n] of Object.entries(kinds)) for (let i = 0, had = 0; i < 90 && had < n; i++) { const a = r() * 6.283, d = lerp(from, to, r()), was = out.length, u = Math.sin(a - q.ry) * d, v = Math.cos(a - q.ry) * d; /* off the notes and the paving */ if (paved(land, q.x + Math.sin(a) * d, q.z + Math.cos(a) * d) || (v > 0 && Math.abs(u) < 1.7) || STRAYS.some((b) => b.there && Math.hypot(b.there[0] - u, b.there[1] - v) < 1.7)) continue; put(k, q.x + Math.sin(a) * d, q.z + Math.cos(a) * d, r, 0.9 + r() * 0.25); if (out.length > was) had++; } }
  if (land.seep) rocks(land.seep.x, land.seep.z, SEEP.pool, SEEP.rocks, 643);
  grown.set(land, out); return out;
}

/** Where the two rows of palms end, and the way they lead. */
export function avenueEnd(land: Land): { x: number; z: number; ry: number } | null { const q = springOf(land), P = SPRING.palms; if (!q) return null; const d = P.out + 7 + (P.row - 1) * P.every; return { x: q.x + Math.sin(q.ry) * d, z: q.z + Math.cos(q.ry) * d, ry: q.ry }; }
/** Whether a wild tree stays away from here: somebody cleared the ground around the hot spring and its palms. */
export function cleared(land: Land, x: number, z: number): boolean { const q = springOf(land), S = SPRING; if (!q || Math.hypot(q.x - x, q.z - z) > 160) return false; return Math.hypot(q.x - x, q.z - z) < S.clear || planted(land).some((p) => p.kind === 'palm' && Math.hypot(p.x - x, p.z - z) < S.apart); }

/** The record of when the next crocodiles may come to the hot spring. */
const BROOD = `${SPRING.id}+`;
/** Lets crocodiles lie at the hot spring when somebody comes near and none is there. */
export function brood(w: World, here: Player[]) {
  const q = springOf(w.land), B = SPRING.brood; if (!q || w.hour < (w.lairs[BROOD] ?? 0) || [...w.mobs.values()].some((m) => m.k === B.mob && Math.hypot(m.x - q.x, m.z - q.z) < SPRING.rim * 2) || !here.some((p) => { const d = Math.hypot(p.x - q.x, p.z - q.z); return d < B.near && d > SPRING.pool * 2.4; })) return;
  for (let i = 0; i < B.many; i++) { const a = q.ry + 1.9 + i * 2.5, d = SPRING.pool * (0.6 + 0.5 * i); w.addMob(B.mob, q.x + Math.sin(a) * d, q.z + Math.cos(a) * d); }
}
/** After one of them or their lord is killed there, hours pass until others come. */
export function slain(w: World, mob: string, x: number, z: number) { const q = springOf(w.land); if (q && mob === SPRING.brood.mob && Math.hypot(x - q.x, z - q.z) < SPRING.rim * 2) w.lairs[BROOD] = w.hour + SPRING.brood.again; }
