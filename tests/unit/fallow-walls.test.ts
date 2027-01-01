// The dry-stone walls and the yard of the farm isle since lay 4: they stand where they should and shut nobody in or out.
import { describe, expect, it } from 'vitest';
import { PROPS } from '../../src/sim/data.ts';
import { FALLOW, WALLS } from '../../src/sim/fallow.ts';
import { FARMHOUSE, landOf, type Land } from '../../src/sim/land.ts';
import { LOW, outOf, over, solids, touches, walk } from '../../src/sim/walk.ts';

const none = { has: () => false }, /** metres between the spots tried, and half the width of a pony with room to spare */ S = 0.75, WIDE = 0.42, N = 700, B = 8;
/** Every spot of the isle that a body of `WIDE` reaches on foot from before the farmhouse. */
function reached(l: Land, x0: number, z0: number, from: { x: number; z: number }) {
  const at = (i: number) => (i - N / 2) * S, cell = (x: number, z: number) => Math.round((z - z0) / S + N / 2) * N + Math.round((x - x0) / S + N / 2), blocks = new Map<number, ReturnType<typeof solids>>(), seen = new Uint8Array(N * N), first = cell(from.x, from.z), todo = [first]; seen[first] = 1;
  const free = (k: number) => { const i = k % N, j = Math.floor(k / N), x = x0 + at(i), z = z0 + at(j); if (l.at(x, z) < 0.6) return false; const b = Math.floor(j / B) * N + Math.floor(i / B); let list = blocks.get(b); if (!list) blocks.set(b, list = solids(l, [], none, x0 + at((Math.floor(i / B) + 0.5) * B), z0 + at((Math.floor(j / B) + 0.5) * B), 6)); return !touches(list, { x, z }, WIDE); };
  while (todo.length) { const k = todo.pop()!; for (const d of [1, -1, N, -N]) if (!seen[k + d] && free(k + d)) { seen[k + d] = 1; todo.push(k + d); } } return (x: number, z: number) => { const k = cell(x, z); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (seen[k + b * N + a]) return true; return false; };
}

describe.each([11, 500])('the walls of the farm isle on island %i', (seed) => {
  const l = landOf(seed), o = l.isles.find((q) => q.id === 'fallow')!, farm = l.places.find((p) => p.id === 'farm')!, mine = l.ruins.filter((q) => Math.hypot(q.x - o.x, q.z - o.z) < o.r * 1.3), walls = mine.filter((q) => LOW.has(q.k));
  it('shut_nothing_off_from_the_farmhouse', () => { const on = reached(l, o.x, o.z, outOf(farm, 0, 5)), { fields, pond, hill, orchard } = FALLOW; for (const [n, q] of [...fields, orchard, hill].entries()) expect(on(o.x + q.x, o.z + q.z), `place ${n}`).toBe(true); expect(on(o.x + pond.x + pond.r * 1.7, o.z + pond.z)).toBe(true); for (const p of l.propsNear(o.x, o.z, o.r * 1.2)) if (p.y > 0.8 && l.isleAt(p.x, p.z) === o) expect(on(p.x, p.z), p.id).toBe(true); });
  it('stand_on_dry_ground_and_free_of_trees', () => { expect(walls.length).toBeGreaterThan(400); for (const q of walls) { expect(l.at(q.x, q.z)).toBeGreaterThan(WALLS.dry - 0.01); expect(l.lakeAt(q.x, q.z)).toBeNull(); } for (const p of l.propsNear(o.x, o.z, o.r * 1.2)) if (PROPS[p.kind]!.r) expect(walls.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1.2), p.kind).toBe(true); });
  it('stop_a_person_but_not_who_leaps', () => { const q = walls.find((w) => w.k === 'field_wall')!, a = outOf(q, 0, 1.2), b = outOf(q, 0, -1.2), d = [b.x - a.x, b.z - a.z] as const, ends = (land: Land) => { const p = walk(land, [], none, a, ...d, true); return Math.hypot(p.x - b.x, p.z - b.z); }; expect(ends(l)).toBeGreaterThan(1); expect(ends(over(l))).toBeLessThan(0.05); });
  it('leave_the_way_through_gate_and_door_open', () => { expect(farm.kind).toBe('farmhouse'); let p: { x: number; z: number } = outOf(farm, WALLS.gate[0], 12); for (const [x, z] of [[WALLS.gate[0], 7], [0, FARMHOUSE.d + 1.4], [0, 0]] as const) { const to = outOf(farm, x, z); p = walk(l, [], none, p, to.x - p.x, to.z - p.z, false); expect(Math.hypot(p.x - to.x, p.z - to.z)).toBeLessThan(0.1); } });
  it('has_one_old_persimmon_tree_in_the_yard', () => { const [x, z] = WALLS.tree, at = outOf(farm, x, z); expect(l.propsNear(at.x, at.z, 0.5).map((p) => p.kind)).toEqual(['persimmon']); });
  it('has_gone_wild_but_keeps_the_way_to_the_door_and_the_pond_open', () => { const { fields, half, pond } = FALLOW; for (const f of fields) { let sum = 0, n = 0; for (let x = -half[0]; x <= half[0]; x += 2) for (let z = -half[1]; z <= half[1]; z += 2) { sum += l.fieldAt(o.x + f.x + x, o.z + f.z + z); n++; } expect(sum / n).toBeGreaterThan(0.35); } expect(l.fieldAt(o.x + pond.x + pond.r * 1.4, o.z + pond.z)).toBe(0); for (const b of [4, 6, 8]) { const q = outOf(farm, 0.15, b); expect(l.keptBare(q.x, q.z, 0)).toBe(true); } });
});
it('a_saved_island_keeps_its_bare_isle_and_its_cabin', () => { for (const lay of [1, 2, 3]) { const l = landOf(11, lay); expect(l.ruins).toEqual([]); expect(l.fieldAt(-1285, 104)).toBe(0); expect(l.places.find((p) => p.id === 'farm')!.kind).toBe('cabin'); } });
