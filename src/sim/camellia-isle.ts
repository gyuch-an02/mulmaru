// The ground of the camellia isle: a valley of camellias that opens on a cove in the west, a back of land with bamboo to
// the north of it that holds off the winter wind, and two small walled terraces at the valley's head where citrons grow.
import { SEASON, type Isle } from './data.ts';
import { hash, lerp, step } from './rng.ts';
import { seasonAt, winterFrom } from './weather.ts';
import { CHUNK, type Land } from './land.ts';
import type { Ground as Soil, Planted } from './shapes.ts';
import type { Ground } from './water.ts';

/** Metres from the middle of the isle, east and south. Lines run through their points; `wide` is half the width of what grows along one. */
export const CAMELLIA = {
  /** the floor of the valley from the cove inland: where, and how high it lies at each end */ valley: { line: [[-104, 10], [-44, 6], [20, 4], [48, 2]], wide: 25, sides: 34, from: 2.4, to: 6 },
  /** the beach where the valley opens to the sea: its line from the floor of the valley outwards, half its width where it is whole and where the old ground is whole again, how high it lies at the most at each end, and metres from its line where nothing tall grows, so that the sea is seen from the valley and a canoe can be drawn up */ beach: { line: [[-100, 10], [-136, 11], [-172, 12]], wide: 15, sides: 34, from: 2.4, to: 0.5, open: 11 },
  /** the back of land the bamboo stands on */ ridge: { line: [[-48, -54], [10, -58], [70, -50]], wide: 20, sides: 21, high: 16 },
  /** terraces of the citrons: middle, half the length along x, half the depth, height */ plots: [{ x: 68, z: -8, l: 16, d: 6, y: 7.9 }, { x: 68, z: 8, l: 16, d: 6, y: 6.4 }], /** metres over which a terrace passes into the slope */ bank: 9,
  /** the small spring below the terraces, the only fresh water of the isle: where, how high the ground around it lies, to where that is level and where the old ground is whole again, the radius and depth of its bowl (too shallow to fish in), how far its water lies under the rim, and metres around it where no tree stands */ well: { x: 40, z: 16, y: 5.6, flat: 6, rim: 11, r: 3.1, deep: 0.64, down: 0.25, open: 5, /** the black rocks around it, as an angle (0 is south, where the slope comes down; the path lies north), metres from its middle and half their width; the lowest is the flat stone one kneels on */ rocks: [[0.1, 2.9, 0.72], [0.62, 2.75, 0.5], [1.1, 2.85, 0.62], [1.62, 2.7, 0.46], [2.12, 2.8, 0.36], [-0.42, 2.75, 0.56], [-0.95, 2.85, 0.66], [-1.5, 2.7, 0.42], [-1.98, 2.85, 0.5], [-2.5, 2.9, 0.3]], slab: [3.08, 2.55, 0.95] },
  /** the way round: up the valley, past the terraces and back through the bamboo */ path: { line: [[-104, 8], [-85, 8], [-45, 6], [-5, 4], [30, 4], [46, 8], [68, 8], [88, 2], [90, -14], [80, -36], [60, -52], [25, -58], [-15, -58], [-48, -52], [-68, -32], [-84, -6], [-92, 8]], wide: 1.9 },
  /** metres between two stems of each wood before they are moved about, and how far they are moved, as a share of that */ apart: { bamboo: 2.7, valley: 5.6 }, strays: 0.3, /** metres a stem keeps from the middle of the path: a camellia's crown reaches about 2.6 m and would hide whoever walks there */ off: { bamboo: 2.3, valley: 4 },
  /** the citrons that are left: terrace, and metres from its middle */ citrons: [[0, -11, 1], [0, -3.5, -1.5], [0, 4, 1.5], [0, 11.5, -1], [1, -12, -3.5], [1, 2, 3.5], [1, 10, 2.5], [0, -7, 3.2], [0, 8, -3.6], [1, -5, 4], [1, 14, -0.5]],
  /** the dry stone wall that holds the lower edge of each terrace: metres from the terrace's middle to it, its pieces' spacing, half the gap one walks through and where that is, and the share of pieces that have come down */ walls: { out: [7.5, 8.2], step: 2.3, gap: 1.8, gate: [-3, 7], down: 0.14, /** pieces that are down at the least, and metres from the middle of an opening within which a new wall closes it */ least: 2, fits: 0.9, /** the share of a wall that has to stand before it helps the trees, and how much more they bear behind a whole one */ helps: 0.85, more: 0.5 },
  /** the flowers the sea carries over: in the last days of winter, heaps with each tide, flowers in one, hours they lie, and how many points of the main shore, the nearest ones, they come to, and how high over the sea they are left: at the line of the highest water */ ashore: { days: 5, heaps: 3, gives: [2, 4], stays: 30, shore: 40, high: [1.75, 2.3] },
  /** days of a spring, and how many of its first the last flowers lie before they rot away */ spring: 14, fades: 7,
  /** keys in PROPS */ kinds: { bamboo: 'bamboo', valley: 'camellia', orchard: 'yuzu', wall: 'drywall' },
} as const;
type Line = readonly (readonly [number, number])[];
/** How far a spot lies from a line, and how far along it, 0 to 1. */
function along(line: Line, x: number, z: number): { d: number; t: number } {
  let d = 1e9, at = 0, all = 0; for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1]!, [bx, bz] = line[i]!, l = Math.hypot(bx - ax, bz - az), q = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l))), e = Math.hypot(ax + (bx - ax) * q - x, az + (bz - az) * q - z); if (e < d) { d = e; at = all + l * q; } all += l; }
  return { d, t: at / all };
}
/** Metres from a spot to the edge of a terrace; 0 on it. */
const offPlot = (p: { x: number; z: number; l: number; d: number }, x: number, z: number) => Math.max(0, Math.hypot(Math.max(0, Math.abs(x - p.x) - p.l), Math.max(0, Math.abs(z - p.z) - p.d)));

/** Lays the valley, the back of land and the terraces. The shore stays as the sea made it. */
export function camelliaShape(g: Soil, o: Isle): void {
  const { valley, beach, ridge, plots, bank } = CAMELLIA;
  g.each(o.x, o.z, o.r * 1.3, (k, _, px, pz) => {
    const was = g.h[k]!, land = step(0.6, 1.8, was); if (!land) return; const x = px - o.x, z = pz - o.z; let y = was;
    const r = along(ridge.line, x, z), v = along(valley.line, x, z);
    y = Math.max(y, lerp(y, ridge.high + g.noise(px * 0.03 + 40, pz * 0.03, 2) * 2.5, step(ridge.sides * 2.1, ridge.sides * 0.3, r.d)));
    y = lerp(y, Math.min(y, lerp(valley.from, valley.to, v.t) + g.noise(px * 0.05 + 80, pz * 0.05, 2) * 0.5), step(valley.sides, valley.sides * 0.35, v.d));
    const b = along(beach.line, x, z); y = lerp(y, Math.min(y, lerp(beach.from, beach.to, b.t) + g.noise(px * 0.05 + 80, pz * 0.05, 2) * 0.25), step(beach.sides, beach.wide, b.d));
    const near = plots.map((p) => offPlot({ ...p, l: p.l + 4, d: p.d + 2 }, x, z)), n = near[0]! <= near[1]! ? 0 : 1; y = lerp(y, plots[n]!.y, step(bank, 0, near[n]!));
    g.h[k] = lerp(was, y, land);
  });
  const w = CAMELLIA.well, x = o.x + w.x, z = o.z + w.z; g.flatten(x, z, w.y, w.flat, w.rim); g.bowl(x, z, w.r, w.deep, w.down);
}
/** What grows where: nothing tall on the path, citrons on the terraces, bamboo on the back of land, camellias in the valley. The edges of both woods waver. */
export function camelliaSpot(o: Isle, px: number, pz: number, _y: number): 'path' | 'orchard' | 'bamboo' | 'valley' | null {
  const { valley, beach, well, ridge, plots, path } = CAMELLIA, x = px - o.x, z = pz - o.z, sway = Math.sin(x * 0.11 + z * 0.07) * 4 + Math.sin(z * 0.17 - x * 0.06 + 1) * 3;
  if (plots.some((p) => offPlot(p, x, z) === 0)) return 'orchard'; const open = plots.some((p) => offPlot(p, x, z) < 4);
  if (along(path.line, x, z).d < path.wide || along(beach.line, x, z).d < beach.open || Math.hypot(well.x - x, well.z - z) < well.open) return 'path';
  if (along(ridge.line, x, z).d < ridge.wide + sway * 0.6) return 'bamboo';
  return !open && along(valley.line, x, z).d < valley.wide + sway ? 'valley' : null;
}
/** What stands at the spring: its rocks with the ferns between them, and nothing on islands without it. */
export function wellOf(land: Land, o: Isle): { k: string; x: number; z: number; ry: number; s: number; up: number }[] {
  const w = CAMELLIA.well, x = o.x + w.x, z = o.z + w.z, l = land.lakeAt(x, z); return l ? [{ k: 'well_rocks', x, z, ry: 0, s: 1, up: l.y - land.at(x, z) }] : [];
}
/** A piece of the walls of the terraces, as it was laid once; `down` when it has fallen since. */
export interface Piece { terrace: number; id: string; x: number; z: number; ry: number; s: number; down: boolean }
/** Every piece of both walls, without the gates. */
export function camelliaWalls(seed: number, o: Isle): Piece[] {
  const { plots, walls } = CAMELLIA; return plots.flatMap((q, p) => {
    const l: Piece[] = []; for (let i = 0, u = -q.l + walls.step / 2; u < q.l; i++, u += walls.step) if (Math.abs(u - walls.gate[p]!) >= walls.gap) l.push({ terrace: p, id: `isle_w${p}.${i}`, x: o.x + q.x + u, z: o.z + q.z + walls.out[p]! + (hash(seed, i, p, 731) % 30 - 15) / 100, ry: (hash(seed, i, p, 732) % 20 - 10) / 100, s: 0.96 + hash(seed, i, p, 733) % 14 / 100, down: hash(seed, i, p, 730) % 100 < walls.down * 100 });
    for (let k = 0; l.filter((w) => w.down).length < walls.least; k++) l[hash(seed, k, p, 734) % l.length]!.down = true; return l;
  });
}
/** The woods of the isle, its old citrons and the walls of their terraces. They are set out one by one, for the chance that strews the rest of the island leaves a grove too thin to be one and a terrace sometimes bare. */
export function camelliaPlants(seed: number, o: Isle, at: (x: number, z: number) => number): Planted[] {
  const { apart, off, path, strays, citrons, kinds, plots } = CAMELLIA, out: Planted[] = [], far = o.r * 0.85;
  for (const wood of ['bamboo', 'valley'] as const) {
    const gap = apart[wood], row = gap * 0.866, n = Math.ceil(far / row);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const h = (k: number) => hash(seed, i + 500, j + 500, k + (wood === 'bamboo' ? 700 : 710)) % 1000 / 1000;
      const x = o.x + (i + (j & 1) / 2 + (h(1) - 0.5) * 2 * strays) * gap, z = o.z + j * row + (h(2) - 0.5) * 2 * strays * gap, y = at(x, z);
      if (y > 2 && camelliaSpot(o, x, z, y) === wood && along(path.line, x - o.x, z - o.z).d >= off[wood]) out.push({ id: `isle_${wood[0]}${i + n}_${j + n}`, kind: kinds[wood], x, z, ry: h(3) * 6.283, s: 0.8 + h(4) * 0.4 });
    }
  }
  citrons.forEach(([p, u, v], i) => { const q = plots[p]!; out.push({ id: `isle_y${i}`, kind: kinds.orchard, x: o.x + q.x + u, z: o.z + q.z + v, ry: hash(seed, i, 720) % 628 / 100, s: 0.85 + hash(seed, i, 721) % 30 / 100 }); });
  for (const w of camelliaWalls(seed, o)) if (!w.down) out.push({ id: w.id, kind: kinds.wall, x: w.x, z: w.z, ry: w.ry, s: w.s });
  return out;
}
/** How thick bamboo leaves and fallen camellias lie on a spot of the isle, and how bare feet once wore it, each 0 to 1 and soft at the edge: for the look of the ground alone. */
export function camelliaFloor(o: Isle, px: number, pz: number): { leaves: number; flowers: number; worn: number } {
  const { valley, ridge, plots, path } = CAMELLIA, x = px - o.x, z = pz - o.z; if (Math.abs(x) > o.r || Math.abs(z) > o.r) return { leaves: 0, flowers: 0, worn: 0 };
  const sway = Math.sin(x * 0.11 + z * 0.07) * 4 + Math.sin(z * 0.17 - x * 0.06 + 1) * 3, off = Math.min(...plots.map((p) => offPlot(p, x, z))), worn = step(path.wide * 0.95, path.wide * 0.3, along(path.line, x, z).d) * step(0, 1.5, off);
  return { leaves: step(ridge.wide + sway * 0.6 + 3, ridge.wide + sway * 0.6 - 2, along(ridge.line, x, z).d), flowers: step(valley.wide + sway + 2, valley.wide + sway - 3, along(valley.line, x, z).d) * step(1, 5, off), worn };
}
/** How thick the tall dry grass stands that has taken the terraces back, 0 to 1. Nothing of it grows where the way goes through. */
export function camelliaWild(_: unknown, o: Isle, px: number, pz: number): number {
  const { plots, path } = CAMELLIA, x = px - o.x, z = pz - o.z, off = Math.min(...plots.map((p) => offPlot(p, x, z))); if (off > 3) return 0;
  return step(3, 0, off) * step(path.wide, path.wide + 1.5, along(path.line, x, z).d) * (0.42 + 0.2 * Math.sin(x * 0.45 + Math.sin(z * 0.5) * 2));
}
/** How much of the camellias' fall lies on the ground: none from late spring to autumn, all of it at the end of winter. They bloom in the cold and drop whole. */
export function camelliaFall(hour: number): number { const s = seasonAt(hour); return s.k === 'winter' ? 0.35 + 0.65 * step(0, 0.6, 1 - s.left / (2 * (SEASON.year - winterFrom()))) : s.k === 'spring' ? step(0, CAMELLIA.fades, s.left - (CAMELLIA.spring - CAMELLIA.fades)) : 0; }

// ---- what the walls and the sea do --------------------------------------------------------------
interface Spot { x: number; z: number }
const isleOf = (land: Land) => land.isles.find((o) => o.id === 'camellia'), laid = new WeakMap<Land, Piece[]>(), near = new WeakMap<Land, Spot[]>();
/** The walls as the game knows them, by the names their pieces have among the plants; none on an island without the isle. */
export function wallsOf(land: Land): Piece[] { let l = laid.get(land); if (!l) { const o = isleOf(land); laid.set(land, (l = o ? camelliaWalls(land.seed, o).map((w) => ({ ...w, id: `${Math.floor(w.x / CHUNK)}_${Math.floor(w.z / CHUNK)}_camellia.${w.id}` })) : [])); } return l; }
/** The terrace a spot lies on, or -1. */
export function terraceAt(land: Land, at: Spot): number { const o = isleOf(land); return o ? CAMELLIA.plots.findIndex((p) => offPlot(p, at.x - o.x, at.z - o.z) === 0) : -1; }
const inPlace = (w: Piece, o: Spot) => Math.hypot(w.x - o.x, w.z - o.z) < CAMELLIA.walls.fits;
/** The piece of a terrace's wall whose place a new wall takes. */
export const takes = (land: Land, o: Spot): Piece | undefined => wallsOf(land).find((w) => inPlace(w, o));
/** The terrace whose wall a new wall belongs to, or -1. */
export const closes = (land: Land, o: Spot): number => takes(land, o)?.terrace ?? -1;
/** Where wind comes through the wall of a terrace, or of both: what fell down or was carried off, and nobody has laid again. */
export function openings({ land, objs, gone }: Ground, terrace?: number): Piece[] { const l = wallsOf(land).filter((w) => (terrace === undefined || w.terrace === terrace) && (w.down || gone.has(w.id))); if (!l.length) return l; const own = [...objs.values()].filter((o) => o.k === 'doldam'); return l.filter((w) => !own.some((o) => inPlace(w, o))); }
/** How many times as much the trees of a terrace bear behind its wall as it stands. */
export function plenty(g: Ground, terrace: number): number { const { helps, more } = CAMELLIA.walls, all = wallsOf(g.land).filter((w) => w.terrace === terrace).length, whole = 1 - openings(g, terrace).length / all; return 1 + more * Math.max(0, (whole - helps) / (1 - helps)); }
/** Whether no citron of a terrace has been picked yet this year. */
export function firstOf({ land, gone }: Ground, terrace: number): boolean { const o = isleOf(land)!, p = CAMELLIA.plots[terrace]!; return !land.propsNear(o.x + p.x, o.z + p.z, p.l + p.d).some((q) => q.kind === CAMELLIA.kinds.orchard && terraceAt(land, q) === terrace && gone.has(`${q.id}h`)); }
/** Where the highest water leaves what it carries, close to a point of the shore. */
function strand(land: Land, s: Spot): Spot | null { const [from, to] = CAMELLIA.ashore.high; for (let r = 0; r <= 12; r++) for (let a = 0; a < 12; a++) { const x = s.x + Math.sin(a * Math.PI / 6) * r, z = s.z + Math.cos(a * Math.PI / 6) * r, y = land.at(x, z); if (y >= from && y <= to && land.slope(x, z) < 0.5) return { x, z }; } return null; }
/** The beaches of the main island that lie nearest to the isle. */
export function facing(land: Land): Spot[] { let l = near.get(land); if (!l) { const o = isleOf(land), d = (s: Spot) => Math.hypot(s.x - o!.x, s.z - o!.z); near.set(land, (l = o ? land.shore.filter((s) => !land.isleAt(s.x, s.z)).sort((a, b) => d(a) - d(b)).slice(0, CAMELLIA.ashore.shore).flatMap((s) => strand(land, s) ?? []) : [])); } return l; }
