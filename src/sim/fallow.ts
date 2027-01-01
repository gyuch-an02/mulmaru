// The ground of the old farm isle since lay 4, and what grows where on it: walled fields, an orchard, a pond that waters them and a rocky
// hill for the goats. Crops and fruit grow only where people planted them, so a larger isle does not hand out more seeds.
// Rules in design/gdd/outer-isles.md.
import type { Isle, Region, Stand } from './data.ts';
import type { Land } from './land.ts';
import { clamp, hash, lerp, rng, step } from './rng.ts';
import type { Ground, Planted } from './shapes.ts';
import type { Ruin } from './village.ts';

/** The first `lay` this isle is shaped for; older ones keep their bare ground. */
const FROM = 4;
/** Where each part lies from the middle of the isle and how large it is, metres. `half`: half its width and depth. */
export const FALLOW = {
  /** level ground walled in, each at its own height */ fields: [{ x: 62, z: -10 }, { x: 52, z: 42 }, { x: -4, z: 38 }], half: [22, 19], /** metres in which the old slope comes back around it, and the least height */ rim: 12, low: 2.8,
  orchard: { x: 50, z: -84, half: [20, 18] },
  pond: { x: -62, z: 12, r: 12, /** how high it stands at least */ low: 3.4, /** how far its wet bank reaches, in its own radius */ bank: 1.9 },
  hill: { x: -112, z: -52, r: 64, high: 15, /** share of the radius that is bare rock */ rock: 0.72, /** how near the goats keep to its top */ goats: 46 },
  /** where the farmhouse stands and how it is turned */ farm: { x: 14, z: -30, ry: 0.5 },
} as const;

/** The dry-stone walls and what stands in the yard. Long walls in metres from the middle of the isle, the yard in the metres of the farmhouse: x to its right, z out of its door. */
export const WALLS = {
  /** metres one length of wall covers */ long: 2, /** what the ground must be for a wall: metres over the sea, and the steepest it takes */ dry: 2.1, steep: 0.8,
  /** the pasture walls: under the goat hill with a branch, and down the east side */ pasture: [
    [[-196, 66], [-152, 50], [-112, 34], [-90, 2], [-76, -24], [-58, -62], [-42, -98], [-10, -126], [24, -140], [66, -148]],
    [[-112, 34], [-88, 62], [-56, 84], [-34, 110]],
    [[92, -146], [102, -116], [106, -84], [116, -48], [122, -8], [116, 36], [98, 76], [64, 104], [26, 122], [-8, 134]],
  ] as [number, number][][],
  /** after so many lengths a pasture wall has fallen over so many */ every: 13, fallen: 2,
  /** metres from the crops to the wall round a field; its two ways in lie opposite each other, this many lengths wide */ off: 1.8, way: 2,
  /** the wall round the yard, open at the gate and where a corner has come down */ yard: [[[-1.6, 9], [-7.6, 9], [-7.6, -2.6]], [[-5.6, -4.8], [7.6, -4.8], [7.6, 9], [2.2, 9]]] as [number, number][][], gate: [0.3, 9] as const, down: [-6.8, -4] as const,
  /** what is left of the trodden ground: the way from the gate to the door and a patch before the house, each with its half width */ worn: [[0.3, 9.4, 0, 3, 0.62], [-0.6, 3.1, 2.6, 3.3, 0.85]] as const, /** the old persimmon tree and how large it is */ tree: [5, 5.7, 1.3] as const, /** jars that frost has burst */ jars: [3.9, 1.7] as const,
  /** shares of a field's wall that have sunk and that have fallen over, and of any wall that kudzu has grown over */ sunk: 0.34, lost: 0.37, vine: 0.27, /** the same for the long walls and the yard, whose stones were better laid */ sound: 0.55, /** share of the lengths with scrub at their foot */ scrub: 0.34,
  /** metres between the stones round the pond, and after how many of them cattle went down to drink */ rim: 1.05, drink: 19,
  /** metres that trees and boulders keep from a wall, and smaller growth */ keep: 1.7, grass: 0.45,
} as const;

/** What came up since the people left. Thickness of tall grass from 0 to 1: `field` in the fields, `yard` along the walls of the yard, `meadow` in drifts on the open ground, `orchard` at most under the apple trees (more would keep trees away). */
export const WILD = { field: 0.86, yard: 1, meadow: 0.85, orchard: 0.3, /** metres the grass of a field spills over its wall */ spill: 9, /** from which noise on a drift begins and is full */ drift: [-0.06, 0.12] as const, /** how far from the pond it stays open, in its radius */ open: 2, /** how much taller than in the great reed fields it gets, where most and where least */ tall: [0.95, 1.75] as const, /** heaps of scrub in each field, and in the yard in the metres of the farmhouse */ heaps: 11, scrub: [[-4.6, 0.6], [-4.3, -2.6], [-6.4, 7.6], [-5.2, 7.2], [6.3, 7.4], [6.4, -3.4], [3.2, 7.7], [-3.1, 5.9]] as const,
  /** young trees in the fields, from the middle of each, and their size */ young: [[-13, -9, 0.5], [-9, -12, 0.34], [7, 11, 0.42], [15, 5, 0.3], [3, -4, 0.36], [-17, 9, 0.62], [-5, 14, 0.5], [17, -13, 0.58], [10, -5, 0.28], [-15, 1, 0.3]] as const, /** and in the yard */ sapling: [-5.3, 5.3, 0.42] as const, /** apple trees that have died, from the middle of the orchard */ dead: [[-15, 7, 0.9], [4, 15, 0.8], [13, -9, 1], [-4, -13, 0.85]] as const } as const;

/** Metres outside a rectangle; 0 inside it. */
const beside = (dx: number, dz: number, [w, d]: readonly [number, number]) => Math.hypot(Math.max(0, Math.abs(dx) - w), Math.max(0, Math.abs(dz) - d));

/** Shapes the isle: raises the hill, levels the fields and digs the pond. */
export function shapeFallow(g: Ground, o: Isle): void {
  if (g.lay < FROM) return; const { fields, half, rim, low, pond, hill } = FALLOW;
  /* the shore keeps its height, so the hill breaks off towards the sea */
  g.each(o.x + hill.x, o.z + hill.z, hill.r, (k, d, x, z) => { const y = g.h[k]!; g.h[k] = y + step(hill.r, hill.r * 0.15, d * (1 + g.noise(x * 0.03 + 40, z * 0.03, 3) * 0.35)) * hill.high * step(0.8, 3.2, y); });
  const level = fields.map((f) => Math.max(low, g.at(o.x + f.x, o.z + f.z)));
  fields.forEach((f, i) => g.each(o.x + f.x, o.z + f.z, Math.hypot(half[0], half[1]) + rim, (k, _, x, z) => { const d = beside(x - o.x - f.x, z - o.z - f.z, [half[0] + 2, half[1] + 2]); if (d < rim) g.h[k] = lerp(level[i]!, g.h[k]!, step(0, rim, d)); }));
  const x = o.x + pond.x, z = o.z + pond.z, y = Math.max(pond.low, g.at(x, z)); g.flatten(x, z, y, pond.r * 1.6, pond.r * 2.6); g.pool(x, z, pond.r);
}

/** What a spot of the isle is called, for STANDS. */
export function spotOfFallow(o: Isle, x: number, z: number): 'field' | 'orchard' | 'pond' | 'hill' | null {
  const dx = x - o.x, dz = z - o.z, { fields, half, orchard, pond, hill } = FALLOW;
  if (fields.some((f) => !beside(dx - f.x, dz - f.z, half))) return 'field'; if (!beside(dx - orchard.x, dz - orchard.z, orchard.half)) return 'orchard';
  if (Math.hypot(dx - pond.x, dz - pond.z) < pond.r * pond.bank) return 'pond'; return Math.hypot(dx - hill.x, dz - hill.z) < hill.r * hill.rock ? 'hill' : null;
}

/** What grows at each of these spots; rows for STANDS. */
export const FALLOW_STANDS: Stand[] = [
  { from: FROM, in: 'fallow', spot: 'field', upTo: 9, woods: 0, size: 1, props: { cabbage: 0.34, flax: 0.5, herb: 0.04, reed: 0.06 } },
  { from: FROM, in: 'fallow', spot: 'orchard', upTo: 9, woods: 110, size: 1, props: { apple: 0.9, berry: 0.02, herb: 0.03, reed: 0.05 } },
  { from: FROM, in: 'fallow', spot: 'pond', upTo: 9, woods: 0, size: 1, props: { reed: 0.5, moss: 0.1, herb: 0.08 } },
  { from: FROM, in: 'fallow', spot: 'hill', upTo: 9, woods: 0, size: 0.9, props: { boulder: 0.15, stones: 0.13, oak: 0.05, reed: 0.08, berry: 0.04, herb: 0.04 } },
];
/** What the rest of the isle became: open meadow with an oak here and there. */
export const FALLOW_BECAME: { from: number; id: string; is: Partial<Omit<Region, 'id' | 'at'>> } = { from: FROM, id: 'fallow', is: { props: { oak: 0.045, reed: 0.15, berry: 0.025, herb: 0.03, sticks: 0.035, stones: 0.03, boulder: 0.012 } } };

/** Where the wild ones of a kind are found on an island of this `lay`, from the middle of the isle; null for about the farmhouse, as it always was. */
export const hauntOf = (lay: number, k: string): { x: number; z: number; r: number } | null => (lay >= FROM && k === 'nanny' ? { x: FALLOW.hill.x, z: FALLOW.hill.z, r: FALLOW.hill.goats } : null);

type Line = readonly (readonly [number, number])[];
/** A point given in the metres of the farmhouse, from the middle of the isle. */
const atFarm = (x: number, z: number): [number, number] => { const { farm } = FALLOW, c = Math.cos(farm.ry), s = Math.sin(farm.ry); return [farm.x + x * c + z * s, farm.z - x * s + z * c]; };
/** Cuts the corners of a line, so that it runs in a bow. */
const bowed = (l: Line): Line => { let out = l; for (let n = 0; n < 3; n++) out = [out[0]!, ...out.slice(1).flatMap((b, i) => { const a = out[i]!; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]] as [number, number][]; }), out.at(-1)!]; return out; };
/** The four sides of each field, two of them in two parts with the way in between. */
const fences = (): Line[] => FALLOW.fields.flatMap((f) => { const w = FALLOW.half[0] + WALLS.off, d = FALLOW.half[1] + WALLS.off, g = WALLS.way * WALLS.long / 2, { x, z } = f; return [[[x - w, z - d], [x - w, z - g]], [[x - w, z + g], [x - w, z + d]], [[x + w, z - d], [x + w, z - g]], [[x + w, z + g], [x + w, z + d]], [[x - w, z - d], [x + w, z - d]], [[x - w, z + d], [x + w, z + d]]] as Line[]; });
const PASTURE = WALLS.pasture.map(bowed), FENCES = fences(), YARD: Line[] = WALLS.yard.flatMap((l) => l.slice(1).map((p, i) => [atFarm(...l[i]!), atFarm(...p)]));
/** Metres from a point to the nearest wall of the isle. */
function toWall(x: number, z: number): number { let best = 1e9; for (const l of [...PASTURE, ...FENCES, ...YARD]) for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1]!, [c, d] = l[i]!, t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)); best = Math.min(best, Math.hypot(a + (c - a) * t - x, b + (d - b) * t - z)); } return best; }

/** Everything that stands about the isle since lay 4 and never moves: lengths of wall, the stones round the pond, the gate and the burst jars. */
export function fallowRuins(land: Land, o: Isle): Ruin[] {
  if (land.lay < FROM) return []; const out: Ruin[] = [], r = rng(hash(land.seed, 960)), L = WALLS.long, pond = land.lakeAt(o.x + FALLOW.pond.x, o.z + FALLOW.pond.z);
  const bush = rng(hash(land.seed, 961)), heap = (x: number, z: number) => { const s = 0.75 + bush() * 0.6, ry = bush() * 6.28; if (land.at(x, z) > WALLS.dry && !land.lakeAt(x, z, 2) && !fallowClears(land, o, x, z, 0)) out.push({ k: 'scrub', x, z, ry, s, lean: land.tilt(x, z) }); };
  const run = (line: Line, falls: boolean) => {
    const field = !falls && line.length === 2 && FENCES.includes(line), long = line.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - line[i]![0], p[1] - line[i]![1]), 0), n = Math.max(1, Math.round(long / L)), one = long / n; let i = 1, gone = 0;
    for (let k = 0; k < n; k++) {
      const along = (k + 0.5) * one; let a = line[i - 1]!, b = line[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (along > gone + l && i < line.length - 1) { gone += l; i++; a = b; b = line[i]!; l = Math.hypot(b[0] - a[0], b[1] - a[1]); }
      const t = (along - gone) / l, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, x = o.x + a[0] + (b[0] - a[0]) * t, z = o.z + a[1] + (b[1] - a[1]) * t, q = r(), turn = r() < 0.5 ? Math.PI : 0; if (land.at(x, z) < WALLS.dry || land.slope(x, z) > WALLS.steep || land.lakeAt(x, z, 2)) continue;
      const [gx, gz] = land.tilt(x, z), up = gx * ux + gz * uz, open = falls && k % WALLS.every >= WALLS.every - WALLS.fallen, /* walls go in stretches, not stone by stone */ sound = field ? 1 : WALLS.sound, age = clamp(0.5 + land.noise(x * 0.09 + 300, z * 0.09, 2) * 1.1), grown = land.noise(x * 0.07, z * 0.07 + 700, 2) > 0.5 - WALLS.vine * 1.6;
      out.push({ k: open || (/* the yard keeps its front */ line.length > 2 || field ? age < WALLS.lost * 1.35 * sound : false) ? 'field_rubble' : q < 0.13 || age < (WALLS.lost + WALLS.sunk) * 1.02 * sound ? 'field_wall_low' : grown ? 'field_wall_vine' : 'field_wall', x, z, ry: Math.atan2(-uz, ux) + turn, s: 1, /* it follows the ground along its length and stands upright across it */ lean: [up * ux, up * uz] });
      if (bush() < WALLS.scrub * (grown ? 1.5 : 0.8)) heap(x + (bush() < 0.5 ? -1 : 1) * uz * 0.85, z + (bush() < 0.5 ? 1 : -1) * ux * 0.85);
    }
  };
  for (const l of PASTURE) run(l, true); for (const l of [...FENCES, ...YARD]) run(l, false);
  const put = (k: string, [x, z]: readonly [number, number]) => { const [a, b] = atFarm(x, z); out.push({ k, x: o.x + a, z: o.z + b, ry: FALLOW.farm.ry, s: 1 }); }; put('farm_gate', WALLS.gate); put('burst_jars', WALLS.jars); put('field_rubble', WALLS.down);
  for (const f of FALLOW.fields) for (let i = 0; i < WILD.heaps; i++) heap(o.x + f.x + (bush() - 0.5) * 2 * FALLOW.half[0], o.z + f.z + (bush() - 0.5) * 2 * FALLOW.half[1]); for (const [x, z] of WILD.scrub) { const [a, b] = atFarm(x, z); heap(o.x + a, o.z + b); }
  for (const [x0, z0, x1, z1] of WALLS.worn) { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.75); for (let i = 0; i <= n; i++) { const [a, b] = atFarm(lerp(x0, x1, i / n), lerp(z0, z1, i / n)), x = o.x + a, z = o.z + b; out.push({ k: 'trodden', x, z, ry: r() * 6.28, s: 0.9 + r() * 0.3, lean: land.tilt(x, z) }); } }
  if (pond) { const cx = o.x + FALLOW.pond.x, cz = o.z + FALLOW.pond.z, n = Math.round(Math.PI * 2 * pond.r / WALLS.rim); for (let i = 0; i < n; i++) { if (i % WALLS.drink < 2) continue; const a = i / n * Math.PI * 2; let d = 3; while (d < pond.r * 2 && land.at(cx + Math.cos(a) * d, cz + Math.sin(a) * d) < pond.y + 0.03) d += 0.15; if (d < pond.r * 2) out.push({ k: 'pond_stone', x: cx + Math.cos(a) * (d + 0.2), z: cz + Math.sin(a) * (d + 0.2), ry: -a - Math.PI / 2, s: 0.9 + r() * 0.25 }); } }
  return out;
}
/** Whether nothing may grow at a spot of the isle: `solid` trees and boulders keep well off the walls and out of the yard, grass only off the stones and the trodden floor. */
export function fallowClears(land: Land, o: Isle, x: number, z: number, solid: number): boolean {
  if (land.lay < FROM) return false; const dx = x - o.x, dz = z - o.z, { farm } = FALLOW, c = Math.cos(farm.ry), s = Math.sin(farm.ry), a = (dx - farm.x) * c - (dz - farm.z) * s, b = (dx - farm.x) * s + (dz - farm.z) * c;
  if (solid > 0 ? Math.abs(a) < 8.5 && b > -6 && b < 10.5 : WALLS.worn.some(([p, q, u, v, w]) => { const t = clamp(((a - p) * (u - p) + (b - q) * (v - q)) / ((u - p) ** 2 + (v - q) ** 2)); return Math.hypot(a - p - (u - p) * t, b - q - (v - q) * t) < w * (1 + land.noise(x * 0.8, z * 0.8, 2) * 0.8); })) return true; return toWall(dx, dz) < (solid > 0 ? WALLS.keep : WALLS.grass);
}
/** How thick the tall grass stands at a spot of the isle, 0 to 1. */
export function fallowWild(land: Land, o: Isle, x: number, z: number): number {
  if (land.lay < FROM) return 0; const dx = x - o.x, dz = z - o.z, { fields, half, farm, pond, orchard, hill } = FALLOW, W = WILD; if (Math.hypot(dx - pond.x, dz - pond.z) < pond.r * W.open) return 0;
  const n = land.noise(x * 0.06 + 70, z * 0.06, 3), near = Math.min(...fields.map((f) => beside(dx - f.x, dz - f.z, half))); /* it runs out over the walls in tongues, so that one no longer sees where the field ended */ const edge = W.spill * clamp(0.45 + land.noise(x * 0.05 + 500, z * 0.05, 3) * 2.2); let k = near < edge || !near ? clamp(W.field + n * 1.9) * (near ? 1 - (near / edge) ** 2 : 1) : 0;
  const c = Math.cos(farm.ry), s = Math.sin(farm.ry), a = (dx - farm.x) * c - (dz - farm.z) * s, b = (dx - farm.x) * s + (dz - farm.z) * c; if (Math.abs(a) < 9 && b > -6.5 && b < 10.5) return Math.max(k, W.yard * step(1.2, 4.2, Math.max(Math.abs(a), Math.abs(b - 2.1) * 1.05) + n * 3));
  if (Math.hypot(dx - hill.x, dz - hill.z) > hill.r * hill.rock) k = Math.max(k, W.meadow * step(W.drift[0], W.drift[1], land.noise(x * 0.022 + 900, z * 0.022, 3))); return beside(dx - orchard.x, dz - orchard.z, orchard.half) < 3 ? Math.min(k, W.orchard) : k;
}
/** How tall the grass is there, against that of the great reed fields: in tufts and hollows, as nobody mows it. */
export const fallowTall = (land: Land, x: number, z: number): number => lerp(WILD.tall[0], WILD.tall[1], clamp(0.5 + land.noise(x * 0.13 + 40, z * 0.13 + 900, 2) * 1.4));
/** The old persimmon tree of the yard, and the young pines and birches that came up in the fields. */
export const fallowPlants = (o: Isle, lay: number): Planted[] => { if (lay < FROM) return []; const [x, z, s] = WALLS.tree, [a, b] = atFarm(x, z); return [{ id: 'old', kind: 'persimmon', x: o.x + a, z: o.z + b, ry: 0.7, s }, { id: 'yard', kind: 'birch', ...(([u, v, q]) => { const [m, n] = atFarm(u, v); return { x: o.x + m, z: o.z + n, ry: 2, s: q }; })(WILD.sapling) }, ...WILD.dead.map(([u, v, q], i) => ({ id: `dead${i}`, kind: 'dead', x: o.x + FALLOW.orchard.x + u, z: o.z + FALLOW.orchard.z + v, ry: i * 1.7, s: q })), ...FALLOW.fields.flatMap((f, i) => WILD.young.map(([u, v, q], j) => { const m = i % 2 ? -1 : 1; return { id: `young${i}_${j}`, kind: (i + j) % 3 ? 'pine' : 'birch', x: o.x + f.x + u * m, z: o.z + f.z + v * (i === 2 ? -1 : 1), ry: i + j * 2, s: q * (1 + 0.12 * Math.sin(i * 5 + j)) }; }))]; };
