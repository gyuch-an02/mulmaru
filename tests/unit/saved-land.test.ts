// An island that was saved is built anew from its seed and its `lay` each time it is opened. Whatever is added to newer islands, these must come out to the centimetre as they were, or a camp ends up under the ground or behind a tree.
// A number that differs here is not to be written over: find what moved, and let only islands of a newer `lay` have it.
import { describe, expect, it } from 'vitest';
import { CHUNK, Land, SIZE } from '../../src/sim/land.ts';

/** One number for a row of numbers, which another order or another value changes. */
const print = (all: Iterable<number>): number => { let h = 0x811c9dc5; for (const v of all) { h = Math.imul(h ^ (v | 0), 0x01000193); h ^= h >>> 15; } return h >>> 0; };
/** One number for some words. */
const word = (s: string): number => print(Array.from(s, (c) => c.charCodeAt(0)));
/** Plants that old islands were given later in place of some of these. Only the kind changed: counted as what stood there, every mark must still fit. */
const ONCE: Record<string, string> = { oak: 'birch', bamboo: 'birch', camellia: 'birch', kudzu: 'berry' };
const cm = (v: number): number => Math.round(v * 100);

/** What must not change, each on its own, so that a failure says what moved. */
function marks(l: Land) {
  const edge = SIZE / 2 / CHUNK, chunks: [number, number][] = []; for (let x = -edge; x < edge; x++) for (let z = -edge; z < edge; z++) chunks.push([x, z]);
  const props = chunks.flatMap(([x, z]) => l.props(x, z)), spots: [number, number][] = []; for (let x = -1500; x <= 1500; x += 60) for (let z = -1500; z <= 1500; z += 60) spots.push([x, z]);
  return {
    ground: print(Array.from(l.h, cm)),
    regions: print(spots.map(([x, z]) => word(l.regionAt(x, z).id))),
    climate: print(spots.flatMap(([x, z]) => { const c = l.climate(x, z); return [cm(c.temp), cm(c.swing), cm(c.damp), cm(c.wind)]; })),
    water: print([...l.lakes.flatMap((q) => [cm(q.x), cm(q.z), cm(q.y), cm(q.r), q.hot ? 1 : 0, q.ice ? 1 : 0]), ...l.rivers.flatMap((r) => r.flatMap((p) => [cm(p.x), cm(p.z), cm(p.y), cm(p.w)]))]),
    places: print([...l.places.flatMap((p) => [word(p.id), word(p.name), cm(p.x), cm(p.z), cm(p.y), cm(p.ry)]), cm(l.start.x), cm(l.start.z)]),
    count: props.length,
    props: print(props.flatMap((p) => [word(p.id), word(ONCE[p.kind] ?? p.kind), cm(p.x), cm(p.y), cm(p.z), cm(p.s)])),
  };
}

const KEPT: [seed: number, lay: number, was: ReturnType<typeof marks>][] = [
  [7, 1, { ground: 3770750239, regions: 319106745, climate: 1647824550, water: 2298403115, places: 3066553848, count: 30436, props: 4038359660 }],
  [7, 2, { ground: 2746642194, regions: 319106745, climate: 1647824550, water: 3530839223, places: 3985440562, count: 30307, props: 1618249320 }],
  [7, 3, { ground: 3075694456, regions: 319106745, climate: 1647824550, water: 1843871056, places: 3075251307, count: 26972, props: 668954753 }],
  [11, 1, { ground: 3570889201, regions: 3114453414, climate: 1286722706, water: 350031030, places: 2075779896, count: 32530, props: 2085324524 }],
  [11, 2, { ground: 3742111361, regions: 3114453414, climate: 1286722706, water: 4179043658, places: 1324760005, count: 32408, props: 4214292916 }],
  [11, 3, { ground: 2124292656, regions: 3114453414, climate: 1286722706, water: 1449121693, places: 2921901081, count: 29565, props: 3324027645 }],
];

describe('a saved island stays as it was', () => {
  it.each(KEPT)('island_%i_of_lay_%i', (seed, lay, was) => { expect(marks(new Land(seed, lay))).toEqual(was); }, 30_000);
  it('has_each_of_the_later_plants', () => { const l = new Land(7, 3), all = new Set(l.propsNear(0, 300, 900).map((p) => p.kind)); for (const k of Object.keys(ONCE)) expect(all.has(k), k).toBe(true); });
});
