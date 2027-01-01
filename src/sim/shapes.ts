// How the ground of single isles is made, on top of what ISLES says of each. Every isle has its own file; only its line stands here.
// A shape is only ever asked for on islands laid since its isle came (`from` in ISLES). Once one is released it is never changed: saved islands are built by it again.
import { camelliaPlants, camelliaShape, camelliaSpot, camelliaWild, wellOf } from './camellia-isle.ts';
import { strandShip } from './crags.ts';
import type { Isle } from './data.ts';
import { fallowClears, fallowPlants, fallowRuins, fallowTall, fallowWild, shapeFallow, spotOfFallow } from './fallow.ts';
import type { Lake, Land, Place } from './land.ts';
import { settleResort } from './spring.ts';
import { cutGrotto, grottoBare, layShoals, shoalRuins } from './tideland.ts';
import { settleVillage, villageWild, type Ruin } from './village.ts';

/** What a shape may touch. It must be a pure function of the seed: no `Math.random`, no clock. */
export interface Ground {
  readonly seed: number; readonly lay: number;
  /** Height of every ground point, metres; the calm sea is at 0. Points lie 4 m apart. */ h: Float32Array;
  /** Height at any spot. */ at(x: number, z: number): number;
  /** Calls `f` for every ground point within `r` metres: its number in `h`, how far it lies and where. */ each(x: number, z: number, r: number, f: (k: number, d: number, px: number, pz: number) => void): void;
  /** Level ground `r` metres wide about a spot, which is whole again at `rim`. */ flatten(x: number, z: number, y: number, r: number, rim: number): void;
  /** Digs a pool of fresh water and lets it find its level. */ pool(x: number, z: number, r: number, hot?: boolean): Lake;
  /** Digs a spring smaller than that into level ground: a bowl `r` metres wide and `deep`, its water `down` metres under the rim. */ bowl(x: number, z: number, r: number, deep: number, down: number): Lake;
  /** Smooth noise of this island, -1 to 1. */ noise(x: number, z: number, octaves: number): number;
  readonly places: Place[];
}
/** Called once the isle stands out of the sea and its bar is strewn, before anything grows. By the isle's `id`. */
export const SHAPES: Record<string, (g: Ground, o: Isle) => void> = {
  fallow: shapeFallow,
  camellia: camelliaShape,
  wrecks: strandShip,
  village: (g, o) => { (g as Land).village = settleVillage(g as Land, o); },
  resort: settleResort,
  nests: cutGrotto,
  /* the reef is older: it is only changed from lay 4 on */ reef: layShoals,
};
/** What a spot of an isle is called, for the rows of STANDS with that `spot`; null where the region's own plants grow. By the isle's `id`. */
export const SPOTS: Record<string, (o: Isle, x: number, z: number, y: number) => string | null> = {
  fallow: spotOfFallow,
  camellia: camelliaSpot,
  nests: () => 'nests',
};
/** One plant that always stands at the same spot; `id` is its own among those of its isle and has no meaning to anybody else. */
export interface Planted { id: string; kind: string; x: number; z: number; ry: number; s: number }
/** Woods and trees of an isle that are set out one by one, before chance strews the rest around them. A kind that PROPS does not have is left out. By the isle's `id`. */
export const PLANTS: Record<string, (seed: number, o: Isle, at: (x: number, z: number) => number, lay: number) => Planted[]> = {
  camellia: camelliaPlants,
  fallow: (_, o, __, lay) => fallowPlants(o, lay),
};
/** What only stands on an isle and never moves, asked for once the land is whole. Its shape is in MODELS, what stops a walker in `RUINS` of walk.ts. By the isle's `id`. */
export const RUINS_OF: Record<string, (land: Land, o: Isle) => Ruin[]> = { fallow: fallowRuins, reef: shoalRuins, camellia: wellOf };
/** Whether nothing may grow at a spot of an isle; `solid` is the radius of a tree or boulder, 0 for grass and what is picked. By the isle's `id`. */
export const CLEARS: Record<string, (land: Land, o: Isle, x: number, z: number, solid: number) => boolean> = { fallow: fallowClears, nests: (land, _, x, z, solid) => grottoBare(land, x, z, solid) };
/** How thick tall grass stands at a spot of an isle, 0 to 1, besides the great reed fields. By the isle's `id`. */
export const WILDS: Record<string, (land: Land, o: Isle, x: number, z: number) => number> = { fallow: fallowWild, camellia: camelliaWild, village: villageWild };
/** How tall that grass is against the great reed fields; 1 where nothing is said. By the isle's `id`. */
export const TALLS: Record<string, (land: Land, x: number, z: number) => number> = { fallow: fallowTall };
