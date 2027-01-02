// The village isle: a fishing village its people have left, and the wide mud flat one walks over to it when the sea is out.
// Rules in design/gdd/village-isle.md. Everything follows from the seed, so nothing of it is saved.
import type { Isle } from './data.ts';
import type { Land, PropAt } from './land.ts';
import type { World } from './sim.ts';
import { clamp, hash, lerp, noise2, rng, step } from './rng.ts';

/** The village isle. Metres in the village's own measure: x along its shore, z towards the sea. Rules in design/gdd/village-isle.md. */
export const VILLAGE = {
  /** Radians from the way over the flat round to where the village looks out to sea. */ turn: 1.48,
  /** The mud: how far out it reaches, how far round, its height at the shore and at its edge, half the width of the band along the way, and how deep its gullies are. */ flat: { out: 150, wide: 2.1, top: 0.1, low: -0.6, band: 42, gully: 1.1 },
  /** The way over it: half its width, its height, and how far it bends. */ road: { wide: 4, top: -0.22, bend: 26 },
  /** Half the width of the levelled ground, how far back it goes, and its shelves: from which z, how high, and where it is reached. */ half: 46, back: -92, shelves: [[-14, 2.7, -22], [-34, 3.9, -41], [-55, 5.5, -64]] as [number, number, number][],
  /** The stone mole of the old landing. */ mole: { x: 17, from: -2, to: 24, wide: 3.1, high: 1.75, step: 3.9 }, /** Metres up at which the wire hangs, and how far the head of a pole leans out there. */ pole: 6, tip: 0.55,
  homes: [
    { id: 'v_well', kind: 'home', name: '우물집', at: [-15, -28], turn: 0.1 }, { id: 'v_wall', kind: 'home', name: '돌담집', at: [7, -27], turn: -0.12 },
    { id: 'v_kaki', kind: 'home', name: '감나무집', at: [-20, -48], turn: 0.16 }, { id: 'v_up', kind: 'home', name: '윗집', at: [3, -49], turn: -0.05 },
    { id: 'v_school', kind: 'school', name: '섬마을 분교', at: [-4, -76], turn: 0 },
  ] as { id: string; kind: 'home' | 'school'; name: string; at: [number, number]; turn: number }[],
  /** What is in each house: the chest in the corner and the cupboard by the wall, eight in all. */ holds: { v_well: ['homeware', 'homeware'], v_wall: ['tackle', 'homeware'], v_kaki: ['seedbox', 'homeware'], v_up: ['tackle', 'seedbox'] } as Record<string, [string, string]>,
  /** Houses whose stove and bed are still whole. */ kept: ['v_well', 'v_up'],
  /** The air under such a roof: degrees, and the share of wind and rain that its holes let in. */ air: { warm: 6, draught: 0.22, leak: 0.12 },
  /** The common well: where, what it holds and gives back in an hour, in bottles. */ well: { at: [-5, -19.5], holds: 24, perHour: 3 },
  /** Old beds still good to sow. */ beds: [[-39, -27], [-37.4, -27], [-35.8, -27], [-39, -29.4], [-37.4, -29.4], [-35.8, -29.4]] as [number, number][],
  stands: [
    ['old_tiller', 20, -14, 2.3], ['old_greenhouse', -37, -42, 0.08], ['old_piles', 17, 27.5, 0], ['old_boat', 10.6, 13.5, 0.5], ['old_bollard', 15.7, 9.5, 0.4], ['old_bollard', 18.3, 20.5, 2.2], ['old_flagpole', 9, -66, 0], ['old_flags', -6.5, -22.6, 0], ['old_flags', 6, -22.2, 1.4], ['old_gate', -1.6, -15.3, 0.1], /* where the cats lie (`cats.ts`) */ ['cat_nets', 4.9, -21.2, 0.5], ['cat_crates', 11.1, -22.1, -0.35],
    ['old_pan', 29.5, -18, 0], ['old_pan', 38, -18, Math.PI], ['old_pan', 29.5, -25, Math.PI], ['old_pan', 38, -25, 0], ['old_pan', 37.6, -32, 0.03],
  ] as [string, number, number, number][],
  /** Pans with water in them. */ flooded: [[29.5, -18], [38, -18], [38, -25]] as [number, number][],
  /** Dry-stone walls as lines of corners; a gap is a way in. */ wall: 1.5, fallen: 0.12, vine: 0.7, walls: [
    [[-24, -23], [-23, -14.6], [-3.4, -14.8]], [[0.2, -14.8], [1.2, -20.4], [0.9, -33]], [[3.4, -19.2], [14.6, -19.4], [15.4, -32.5], [6, -33.6]], [[-28, -43], [-27.5, -55], [-13, -56]], [[-11, -42.6], [-10.6, -51]], [[10.8, -43.6], [11.4, -55], [-4, -56.2]], [[-43, -23], [-43, -33], [-32, -33.4]],
  ] as [number, number][][],
  /** Nothing has grown up where the cats lie in the sun: from x, z to x, z. */ sunny: [4, -23.6, 12.6, -20.3],
  /** Poles of the power line, and whether the wire to the next one still hangs. */ poles: [[21.5, -8, true], [18.4, -29, true], [14.6, -42, false], [-8.6, -38.5, true], [-29.5, -36.6, false], [-16, -63, false]] as [number, number, boolean][], lean: [0.3, 2.1, 4, 1.2], span: 20,
  /** Lanes trodden between them, and half their width. */ lane: 1.1, lanes: [[[17, -2], [17.4, -10], [1.8, -12], [-1.6, -16], [-3, -38]], [[1.8, -12], [2, -18], [2, -37], [-3, -38], [-4, -71]], [[-3, -38], [-20, -41], [-35, -37]], [[2, -37], [4, -45]], [[6, -23.5], [2, -18]]] as [number, number][][],
  /** Floors nothing grows on: middle and half sizes. */ bare: [[-15, -27.5, 4.6, 4], [7, -26.5, 4.6, 4], [-20, -47.5, 4.6, 4], [3, -48.5, 4.6, 4], [-4, -75, 11, 5.4], [-5.5, -20, 4.5, 3.4], [34, -25, 9.5, 11], [17, 6, 3.4, 20], [-37.4, -28, 4, 3], [20, -14, 2.2, 1.6]] as [number, number, number, number][],
  /** Trees and boulders keep out of the ground this far to both sides and this far back. */ keep: [45, -88] as [number, number], trees: [['persimmon', -26, -40.5], ['persimmon', 13, -38]] as [string, number, number][],
  /** Heights between which glasswort grows, how thick a drift must be, and the most clumps of it. */ red: [-0.34, 0.62] as [number, number], drift: 0.02, most: 520,
  /** The wooded hill behind the school: its middle, how far it reaches along and across, and its height over the shelf. */ hill: { at: [4, -158] as [number, number], wide: 92, deep: 62, high: 17, rock: 2.2 },
  /** Black pines on it: tries, metres between two, and from where on they stand. */ wood: { tries: 1100, apart: 4.1, from: -92, most: 190 }, /** Outcrops between them and on the shore at both ends of the village. */ rocks: { hill: 16, shore: 26 },
  /** What has overgrown it since: bushes under the pines, by a house and along the walls, silver grass, and asters, each with its most; and how high the tall grass stands. */ wild: { under: 230, house: 0.86, wall: 0.36, pampas: 150, aster: 130, grass: 0.8, drift: [-0.3, 0.2] as [number, number] },
  /** What lies on the mud besides: dark stones, and gulls that stand about. */ mud: { stones: 120, gulls: 26 },
  /** Patches of holes that open here beyond those of a common beach, for whoever is this near the isle's shore. */ more: 12, near: 200,
};
const V = VILLAGE;

/** Something of the village that only stands there. */
export interface Ruin { k: string; x: number; z: number; ry: number; s: number; /** how the thing rises along world x and z, for a wire between two heights */ lean?: [number, number]; /** metres over the ground */ up?: number }
/** Where the village lies: the middle of its shore, which way it looks (its own +z is the sea), and the way over the flat as points. */
export interface Village { x: number; z: number; ry: number; isle: Isle; road: [number, number][]; ruins: Ruin[] }

/** A point given in the village's own metres: x along the shore, z towards the sea. */
export const atVillage = (v: Village, x: number, z: number) => { const c = Math.cos(v.ry), s = Math.sin(v.ry); return { x: v.x + x * c + z * s, z: v.z - x * s + z * c }; };
/** The other way round. */
export const inVillage = (v: Village, x: number, z: number) => { const c = Math.cos(v.ry), s = Math.sin(v.ry), a = x - v.x, b = z - v.z; return { x: a * c - b * s, z: a * s + b * c }; };
/** Metres from a point to a line of points. */
function along(line: readonly (readonly [number, number])[], x: number, z: number) { let best = 1e9; for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1]!, [c, d] = line[i]!, l = (c - a) ** 2 + (d - b) ** 2 || 1, t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / l); best = Math.min(best, Math.hypot(a + (c - a) * t - x, b + (d - b) * t - z)); } return best; }

/** How high the village stands at `z` metres from its shore: a beach, then shelves one above the other. */
function shelf(z: number) { let y = lerp(-0.7, V.shelves[0]![1], step(5, -12, z)); for (const [from, high, to] of V.shelves) y = z < from ? lerp(y, high, step(from, to, z)) : y; return y; }

/** Lays the flat and the way over it round a raised isle, levels the ground for the village and puts up what is left of it. */
export function settleVillage(land: Land, o: Isle): Village {
  const nz = noise2(hash(land.seed, 940)), F = V.flat, N = 120, rim: number[] = [];
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let r = o.r * 2; while (r > 20 && land.at(o.x + c * r, o.z + s * r) < 0) r -= 2; rim.push(r); }
  const edge = (a: number) => { const q = ((a / (Math.PI * 2)) % 1 + 1) % 1 * N, i = Math.floor(q), f = (n: number) => (rim[(n + N - 1) % N]! + rim[n % N]! * 2 + rim[(n + 1) % N]!) / 4; return lerp(f(i), f(i + 1), q - i); };
  // The way starts from the nearest beach of the main island, wherever this seed has put it.
  const from = land.shore.filter((p) => Math.hypot(p.x, p.z) < 1020).reduce((a, b) => (Math.hypot(b.x - o.x, b.z - o.z) < Math.hypot(a.x - o.x, a.z - o.z) ? b : a)), way = Math.atan2(from.z - o.z, from.x - o.x), e = edge(way) - 6, to = { x: o.x + Math.cos(way) * e, z: o.z + Math.sin(way) * e }, L = Math.hypot(from.x - to.x, from.z - to.z), ux = (from.x - to.x) / L, uz = (from.z - to.z) / L;
  const road: [number, number][] = Array.from({ length: 25 }, (_, i) => { const t = i / 24, off = Math.sin(t * Math.PI * 2) * V.road.bend * Math.min(1, L / 200); return [to.x + ux * L * t - uz * off, to.z + uz * L * t + ux * off]; });
  const turn = way + V.turn, R = edge(turn), v: Village = { x: o.x + Math.cos(turn) * R, z: o.z + Math.sin(turn) * R, ry: Math.atan2(Math.cos(turn), Math.sin(turn)), isle: o, road, ruins: [] };
  land.each((o.x + from.x) / 2, (o.z + from.z) / 2, L / 2 + o.r + F.out + 90, (k, _, x, z) => {
    const r = Math.hypot(x - o.x, z - o.z), a = Math.atan2(z - o.z, x - o.x), d = r - edge(a), da = Math.abs(((a - way + Math.PI * 3) % (Math.PI * 2)) - Math.PI), q = along(road, x, z), out = F.out * step(F.wide, F.wide * 0.45, da);
    /* mud: round the isle on the side of the way, and along the way itself */ let y = -99; if (d > -12 && out > 8) y = lerp(F.top, F.low, clamp(d / out)) - Math.max(0, d - out) * 0.06; if (d > -12) y = Math.max(y, F.low - Math.max(0, q - F.band) * 0.06); if (y < -12) return;
    const c = Math.abs(nz.fbm(x * 0.0085 + 40, z * 0.0085, 2)); y += nz.fbm(x * 0.03, z * 0.03, 2) * 0.12 - step(0.062, 0.014, c) * F.gully * step(5, 22, d) * step(V.road.wide + 2, V.road.wide + 8, q);
    y = Math.max(y, V.road.top + nz.fbm(x * 0.04 + 9, z * 0.04, 2) * 0.06 - Math.max(0, q - V.road.wide) * 0.13); if (y > land.h[k]!) land.h[k] = y;
  });
  const mid = atVillage(v, 0, -40); land.each(mid.x, mid.z, 110, (k, _, x, z) => { const p = inVillage(v, x, z), s = p.z + p.x * p.x / (2 * R) + nz.fbm(x * 0.03 + 70, z * 0.03, 2) * 2, w = step(V.half + 20, V.half, Math.abs(p.x)) * step(V.back - 18, V.back, p.z) * step(16, 5, s); if (w > 0) land.h[k] = lerp(land.h[k]!, shelf(s) + nz.fbm(x * 0.05, z * 0.05, 2) * 0.16, w); });
  /* the hill behind, with bare rock breaking through its flanks */ const K = V.hill, top = atVillage(v, ...K.at); land.each(top.x, top.z, K.wide + 10, (k, _, x, z) => { const p = inVillage(v, x, z), e = Math.hypot((p.x - K.at[0]) / K.wide, (p.z - K.at[1]) / K.deep) + nz.fbm(x * 0.02 + 12, z * 0.02, 2) * 0.16, w = step(1, 0.12, e) * step(V.back, V.back - 14, p.z); if (w > 0) land.h[k] = land.h[k]! + K.high * w + Math.max(0, nz.fbm(x * 0.07 + 31, z * 0.07, 2) - 0.12) * K.rock * 3 * w; });
  /* the mole of the old landing is ground one can walk on */ const J = V.mole; land.each(v.x, v.z, 60, (k, _, x, z) => { const p = inVillage(v, x, z); const w = step(J.wide + 2.4, J.wide, Math.abs(p.x - J.x)) * step(J.to + 3, J.to, p.z) * step(J.from - 6, J.from, p.z); if (w > 0) land.h[k] = Math.max(land.h[k]!, lerp(land.h[k]!, J.high, w)); });
  for (const h of V.homes) { const q = atVillage(v, h.at[0], h.at[1]); land.places.push({ id: h.id, kind: h.kind, name: h.name, ...q, y: land.at(q.x, q.z), ry: v.ry + h.turn }); }
  v.ruins = ruinsOf(land, v); return v;
}

/** How thick the red glasswort stands at a spot of the flat, 0 where there is none; the ground is stained by it too. */
export function reddens(land: Land, v: Village, x: number, z: number): number {
  const y = land.at(x, z); if (y < V.red[0] || y > V.red[1] || land.slope(x, z) > 0.1 || along(v.road, x, z) < V.road.wide + 1) return 0; return clamp(0.14 + land.noise(x * 0.028 + 400, z * 0.028, 3) * 1.9) * step(V.red[0], V.red[0] + 0.16, y);
}
/** What has come up in the yards since the people left: bushes against the houses and the walls, silver grass, asters. */
function grown(land: Land, v: Village, r: () => number, put: (k: string, x: number, z: number, turn?: number, more?: Partial<Ruin>) => void) {
  const W = V.wild, free = (x: number, z: number, lane = V.lane + 0.5) => V.lanes.every((l) => along(l, x, z) > lane) && V.beds.every(([a, b]) => Math.hypot(a - x, b - z) > 1.9) && Math.hypot(x - V.well.at[0]!, z - V.well.at[1]!) > 2.6, bush = (x: number, z: number, s: number) => { if (free(x, z)) put(r() < 0.3 ? 'bramble' : 'thicket', x, z, r() * 6.283, { s }); };
  for (const h of V.homes) { const [w, d] = h.kind === 'school' ? [8.9, 3.5] : [3.6, 2.6], c = Math.cos(h.turn), s = Math.sin(h.turn), at = (a: number, b: number, q: number) => { if (r() < W.house) bush(h.at[0] + a * c + b * s, h.at[1] - a * s + b * c, q); }; for (let a = -w; a <= w; a += 1.15) at(a, -d - 0.75 - r() * 0.5, 0.9 + r() * 0.55); for (const k of [-1, 1]) for (let b = -d; b <= d * 0.7; b += 1.1) at(k * (w + 0.75 + r() * 0.5), b, 0.85 + r() * 0.55); }
  for (const line of V.walls) for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1]!, [c, d] = line[i]!, l = Math.hypot(c - a, d - b); for (let t = 0.8; t < l; t += 1.5) if (r() < W.wall) { const k = r() < 0.75 ? 0.95 : -0.95; bush(a + (c - a) * t / l - (d - b) / l * k, b + (d - b) * t / l + (c - a) / l * k, 0.6 + r() * 0.45); } }
  const open = (x: number, z: number) => !clears(v, ...xy(v, x, z), 0) && free(x, z) && V.homes.every((h) => Math.hypot(h.at[0] - x, h.at[1] - z) > (h.kind === 'school' ? 10 : 5)), sown = (k: string, n: number, salt: number, size: number) => { for (let i = 0, m = 0; i < n * 14 && m < n; i++) { const x = (r() * 2 - 1) * (V.half + 4), z = -9 + r() * (V.back + 9 - 6), q = atVillage(v, x, z); if (land.at(q.x, q.z) < 2.3 || land.noise(q.x * 0.07 + salt, q.z * 0.07, 2) < 0.06 || !open(x, z)) continue; m++; put(k, x, z, r() * 6.283, { s: size * (0.75 + r() * 0.5) }); } };
  /* undergrowth of the wood, thickest at the foot of the hill */ const K = V.hill; for (let i = 0; i < W.under; i++) { const a = r() * 6.283, d = 0.35 + Math.sqrt(r()) * 0.6, x = K.at[0] + Math.cos(a) * d * K.wide, z = K.at[1] + Math.sin(a) * d * K.deep, q = atVillage(v, x, z); if (z < V.wood.from + 3 && land.at(q.x, q.z) > 2.6) put(r() < 0.35 ? 'bramble' : 'thicket', x, z, r() * 6.283, { s: 0.9 + r() * 0.9, lean: land.tilt(q.x, q.z) }); }
  sown('silvergrass', W.pampas, 11, 1); sown('aster', W.aster * 0.55, 53, 1); sown('aster_white', W.aster * 0.45, 91, 1);
}
const xy = (v: Village, x: number, z: number): [number, number] => { const q = atVillage(v, x, z); return [q.x, q.z]; };
/** How thick the tall grass stands at a spot of the isle, 0 to 1: in drifts between the yards and at the foot of the hill. */
export function villageWild(land: Land, _: Isle, x: number, z: number): number {
  const v = land.village; if (!v) return 0; const p = inVillage(v, x, z); if (Math.abs(p.x) > V.half + 24 || p.z > -6 || p.z < V.back - 22) return 0; if (V.homes.some((h) => Math.hypot(h.at[0] - p.x, h.at[1] + 1.5 - p.z) < (h.kind === 'school' ? 11 : 5.6)) || V.beds.some(([a, b]) => Math.hypot(a - p.x, b - p.z) < 3) || Math.hypot(p.x - V.well.at[0]!, p.z - V.well.at[1]!) < 5.5) return 0;
  return V.wild.grass * step(...V.wild.drift, land.noise(x * 0.05 + 130, z * 0.05, 3)) * Math.min(1, ...V.lanes.map((l) => step(V.lane, V.lane + 2.2, along(l, p.x, p.z))));
}
/** What the floor about the village is made of at a spot, each 0 to 1: trodden earth, and the paved court of the well. */
export function yardAt(v: Village, x: number, z: number): { worn: number; paved: number } {
  const p = inVillage(v, x, z), [cx, cz] = V.well.at as [number, number]; return { worn: Math.max(...V.lanes.map((l) => step(V.lane + 0.9, V.lane - 0.2, along(l, p.x, p.z))), ...V.homes.map((h) => step(h.kind === 'school' ? 7 : 2.2, 0.4, Math.hypot(Math.max(0, Math.abs(p.x - h.at[0]) - (h.kind === 'school' ? 5 : 2.4)), p.z - h.at[1] - (h.kind === 'school' ? 7 : 4))))), paved: step(0.9, -0.1, Math.hypot(Math.max(0, Math.abs(p.x - cx + 1.5) - 5), Math.max(0, Math.abs(p.z - cz - 0.2) - 2.9))) };
}
/** Metres from the middle of the way over the flat. */
export const offRoad = (v: Village, x: number, z: number) => along(v.road, x, z);

/** All that stands about the village and lies on the flat. */
function ruinsOf(land: Land, v: Village): Ruin[] {
  const out: Ruin[] = [], r = rng(hash(land.seed, 941)), put = (k: string, x: number, z: number, turn = 0, more: Partial<Ruin> = {}) => { out.push({ k, ...atVillage(v, x, z), ry: v.ry + turn, s: 1, ...more }); };
  for (const [k, x, z, turn] of V.stands) { const q = atVillage(v, x, z); put(k, x, z, turn, k === 'old_pan' ? { lean: land.tilt(q.x, q.z) } : {}); } /* water still stands in the lower pans */ for (const [x, z] of V.flooded) put('old_pan_water', x, z, 0, { up: 0.1 }); for (let z = V.mole.from + 1.5; z < V.mole.to; z += V.mole.step) { const q = atVillage(v, V.mole.x, z); put('old_mole', V.mole.x, z, 0, { lean: land.tilt(q.x, q.z) }); }
  // Dry-stone walls, a length of them at a time; here and there one has slid down.
  for (const line of V.walls) for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1]!, [c, d] = line[i]!, l = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(l / V.wall)), turn = Math.atan2(-(d - b), c - a); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, q = r(); put(q < V.fallen ? 'old_wall_low' : q < V.vine ? 'old_wall_vine' : 'old_wall', a + (c - a) * t, b + (d - b) * t, turn + (r() < 0.5 ? Math.PI : 0)); } }
  // Poles along the lane, and the wire that still hangs between some of them.
  V.poles.forEach(([x, z, wire], i) => { put('old_pole', x, z, V.lean[i % V.lean.length]!); const n = V.poles[i + 1]; if (!wire || !n) return; const head = (p: readonly [number, number, boolean], j: number) => { const q = atVillage(v, p[0], p[1]), ry = v.ry + V.lean[j % V.lean.length]!; return { x: q.x + Math.cos(ry) * V.tip, z: q.z - Math.sin(ry) * V.tip }; }, a = head([x, z, wire], i), b = head(n, i + 1), l = Math.hypot(b.x - a.x, b.z - a.z), up = (land.at(b.x, b.z) - land.at(a.x, a.z)) / l, m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; out.push({ k: 'old_wire', ...m, ry: Math.atan2(-(b.z - a.z), b.x - a.x), s: l / V.span, up: (land.at(a.x, a.z) + land.at(b.x, b.z)) / 2 - land.at(m.x, m.z) + V.pole, lean: [(b.x - a.x) / l * up, (b.z - a.z) / l * up] }); });
  // Red glasswort in drifts where only the highest water reaches, shells along the way.
  const o = v.isle, full = out.length + V.most; for (let i = 0; i < 16000 && out.length < full; i++) { const a = r() * 6.283, d = o.r * 0.7 + r() * (o.r * 0.6 + V.flat.out * 0.75), x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; if (reddens(land, v, x, z) < V.drift || clears(v, x, z, 1)) continue; out.push({ k: 'glasswort', x, z, ry: r() * 6.283, s: 0.7 + r() * 0.6 }); }
  /* and where the way begins and ends, for that is where one comes by */ for (const from of [1.5, v.road.length - 6.5]) for (let i = 0; i < 900; i++) { const t = from + r() * 5, j = Math.floor(t), a = v.road[j]!, b = v.road[Math.min(j + 1, v.road.length - 1)]!, w = (r() < 0.5 ? -1 : 1) * (V.road.wide + 1.5 + r() * 34), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = lerp(a[0], b[0], t - j) - (b[1] - a[1]) / l * w, z = lerp(a[1], b[1], t - j) + (b[0] - a[0]) / l * w; if (reddens(land, v, x, z) > V.drift) out.push({ k: 'glasswort', x, z, ry: r() * 6.283, s: 0.7 + r() * 0.6 }); }
  for (let i = 0; i < V.mud.stones + V.mud.gulls; i++) { const t = r() * (v.road.length - 1), j = Math.floor(t), a = v.road[j]!, b = v.road[j + 1]!, w = (r() < 0.5 ? -1 : 1) * (V.road.wide + 0.5 + r() * (i < V.mud.stones ? 22 : 34)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = lerp(a[0], b[0], t - j) - (b[1] - a[1]) / l * w, z = lerp(a[1], b[1], t - j) + (b[0] - a[0]) / l * w, y = land.at(x, z); if (y < -0.72 || y > 0.5) continue; out.push({ k: i < V.mud.stones ? 'mud_stones' : 'gull_stands', x, z, ry: r() * 6.283, s: i < V.mud.stones ? 0.6 + r() * 0.9 : 1 }); }
  const [ax, az, bx, bz] = V.sunny as [number, number, number, number]; grown(land, v, r, (k, x, z, turn, more) => { if (x < ax || x > bx || z < az || z > bz) put(k, x, z, turn, more); });
  for (let i = 1; i < v.road.length; i++) { const [a, b] = v.road[i - 1]!, [c, d] = v.road[i]!, l = Math.hypot(c - a, d - b); for (let t = 0; t < l; t += 2.6) { const w = (r() - 0.5) * V.road.wide * 1.5, x = a + (c - a) * t / l - (d - b) / l * w, z = b + (d - b) * t / l + (c - a) / l * w; out.push({ k: 'shells', x, z, ry: r() * 6.283, s: 0.8 + r() * 0.5 }); } if (i % 4 === 2) { const s = i % 8 === 2 ? 1 : -1; out.push({ k: 'old_stake', x: a - (d - b) / l * s * (V.road.wide + 1.5), z: b + (c - a) / l * s * (V.road.wide + 1.5), ry: r() * 6.283, s: 0.85 + r() * 0.4 }); } }
  return out;
}

/** Whether nothing may grow here: `solid` trees and boulders keep out of the whole village, the rest only off its floors and lanes. */
export function clears(v: Village, x: number, z: number, solid: number): boolean {
  const p = inVillage(v, x, z); if (Math.abs(p.x) > V.half + 6 || p.z > 30 || p.z < V.back) return false; if (solid > 0) return Math.abs(p.x) < V.keep[0] && p.z > V.keep[1];
  return V.bare.some(([a, b, w, d]) => Math.abs(p.x - a) < w && Math.abs(p.z - b) < d) || V.lanes.some((l) => along(l, p.x, p.z) < V.lane);
}
const woods = new WeakMap<Village, PropAt[]>();
/** The fruit trees of the yards, which bear as others do, the black pines of the hill, and the rocks between them and on the shore. */
export function villageTrees(land: Land, v: Village, chunk: number): PropAt[] {
  const had = woods.get(v); if (had) return had; const out: PropAt[] = [], r = rng(hash(land.seed, 944)), K = V.hill, W = V.wood, add = (kind: string, x: number, z: number, ry: number, s: number) => { const q = atVillage(v, x, z); out.push({ id: `${Math.floor(q.x / chunk)}_${Math.floor(q.z / chunk)}_v${out.length}`, kind, ...q, y: land.at(q.x, q.z), ry, s }); }, far = (x: number, z: number, d: number) => { const q = atVillage(v, x, z); return land.at(q.x, q.z) > 2.6 && land.slope(q.x, q.z) < 0.9 && !land.lakeAt(q.x, q.z, 2) && out.every((p) => Math.hypot(p.x - q.x, p.z - q.z) > d); };
  V.trees.forEach(([kind, x, z], i) => add(kind, x, z, i * 2.1, 1.05)); let n = 0; for (let i = 0; i < W.tries && n < W.most; i++) { const a = r() * 6.283, d = Math.sqrt(r()), x = K.at[0] + Math.cos(a) * d * K.wide, z = K.at[1] + Math.sin(a) * d * K.deep; if (z > W.from || !far(x, z, W.apart)) continue; n++; add('haesong', x, z, r() * 6.283, 0.8 + r() * 0.4); }
  n = 0; for (let i = 0; i < 200 && n < V.rocks.hill; i++) { const x = K.at[0] + (r() * 2 - 1) * K.wide * 0.8, z = W.from - 4 - r() * K.deep; if (far(x, z, 3)) { n++; add('boulder', x, z, r() * 6.283, 1 + r() * 0.8); } }
  n = 0; for (let i = 0; i < 400 && n < V.rocks.shore; i++) { const x = (r() < 0.5 ? -1 : 1) * (V.half + 2 + r() * 30), z = -16 + r() * 34, q = atVillage(v, x, z), y = land.at(q.x, q.z); if (y > 0 && y < 2.4 && along(v.road, q.x, q.z) > V.road.wide + 3 && out.every((p) => Math.hypot(p.x - q.x, p.z - q.z) > 1.6)) { n++; add('boulder', x, z, r() * 6.283, 0.8 + r()); } }
  woods.set(v, out); return out;
}

/** What people left behind: two chests in each house, a bed and a stove where they are still whole, the well and the old beds. */
export function leave(w: World) {
  const v = w.land.village; if (!v) return; const r = rng(hash(w.seed, 943)), at = (p: { x: number; z: number; ry: number }, dx: number, dz: number) => ({ x: p.x + dx * Math.cos(p.ry) + dz * Math.sin(p.ry), z: p.z - dx * Math.sin(p.ry) + dz * Math.cos(p.ry), ry: p.ry });
  for (const p of w.land.places) { const has = V.holds[p.id]; if (!has) continue; const chest = (k: string, dx: number, dz: number, turn: number, table: string) => { const q = at(p, dx, dz); w.put({ k: 'cache', v: k, x: q.x, z: q.z, ry: p.ry + turn, bag: w.bagOf(w.roll(table, r), 12) }); };
    chest('crate', -2.75, 1.3, 0.2 + r() * 0.3, has[0]); chest('cupboard', -2.5, -1.6, 0, has[1]); if (V.kept.includes(p.id)) { w.put({ k: 'cot', ...at(p, 2.25, -1.45) }); w.put({ k: 'stove', ...at(p, 0.2, -1.45), fuel: 0, lit: false }); } }
  w.put({ k: 'well', ...atVillage(v, V.well.at[0]!, V.well.at[1]!), ry: v.ry, n: V.well.holds }); for (const [x, z] of V.beds) w.put({ k: 'plot', ...atVillage(v, x, z), ry: v.ry, n: 0, wet: 0.5 });
}
