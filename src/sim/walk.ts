// Where feet may go: trunks, boulders and walls push back, steep ground and the edge of the world refuse.
// People, the dog and the beasts all walk by this one rule.
import { BUILDS, DOLDAM, PEN, PROPS } from './data.ts';
import { CABIN, CAVE, FARMHOUSE, HOME, roomOf, SIZE, type Land } from './land.ts';
import type { Obj } from './sim.ts';
import { clamp } from './rng.ts';
import { FLUE, heated } from './sites.ts';
import { CAMELLIA } from './camellia-isle.ts';
import { bathOf } from './spring.ts';
import { PARTS, WALLS } from './resort.ts';
import { GROTTO } from './tideland.ts';
import { into, outOf, within, type Placed, type Solid, type Spot } from './turn.ts';
export { into, outOf, touches, type Solid, type Spot } from './turn.ts';
import { apart, deepAt, keepOff, rock, through } from './deep.ts';

/** How close to its wall a thing may stand and still be reached. */
const LEAN = 0.4;
/** The steepest rise a metre that bare feet take, and the share of the pace left on what only spiked soles climb. */
export const STEEP = 1.15, SCRAMBLE = 0.5;
const WALL = 0.16, EDGE = SIZE / 2 - 40;
/** Half the size of a house people build. */
export const HUT = { w: 2.2, d: 1.8 };
/** Half the inside of a shelter dug out of snow. */
export const BURROW = { w: 0.62, d: 1.15 };
/** Whether a point is in the snow shelter `o`, or so close to its mouth that one has to stoop. */
export const dug = (o: Placed, p: Spot) => { const { x, z } = into(o, p); return Math.abs(x) < BURROW.w + 0.1 && z > -BURROW.d - 0.1 && z < BURROW.d + 0.35; };
/** Half the width of a person. */
export const BODY = 0.28;
/** The longest single step in metres: less than any wall is thick, so a fast move on a slow computer cannot jump one. */
const STRIDE = 0.12;

/** How the next length of a dry-stone wall lies when it is laid at `p`: from the nearest free end of a wall towards that spot, or nothing when no end is near. */
export function joined(objs: Iterable<Obj>, p: Spot): Placed | null {
  const ends = [...objs].filter((o) => o.k === 'doldam' && Math.hypot(o.x - p.x, o.z - p.z) < 5).flatMap((o) => [-1, 1].map((s) => outOf(o, s * DOLDAM.long / 2, 0))), far = (q: Spot) => Math.hypot(q.x - p.x, q.z - p.z);
  const e = ends.filter((q) => far(q) < DOLDAM.joins && far(q) > 0.15 && ends.filter((r) => Math.hypot(r.x - q.x, r.z - q.z) < 0.2).length < 2).sort((a, b) => far(a) - far(b))[0]; if (!e) return null;
  const u = (p.x - e.x) / far(e), v = (p.z - e.z) / far(e); return { x: e.x + u * DOLDAM.long / 2, z: e.z + v * DOLDAM.long / 2, ry: Math.atan2(-v, u) };
}
/** Four walls with a doorway on the front. */
const room = (w: number, d: number, door: number, r: number): Solid[] => [[-w, d, -w, -d, r], [-w, -d, w, -d, r], [w, -d, w, d, r], [-w, d, -door - r, d, r], [door + r, d, w, d, r]];
const HOUSE = room(CABIN.w, CABIN.d, CABIN.door, WALL), LODGE = room(HUT.w, HUT.d, CABIN.door, WALL), HULL: Solid[] = [[-8, 0, -5, 0, 1.7], [-5, 0, 4.5, 0, 2.3], [4.5, 0, 8, 0, 1.4]];
/** The walls of what people build to live in, which nothing passes or reaches through. */
const HOMES: Record<string, Solid[]> = { hut: LODGE, burrow: [[-0.8, -1.2, -0.8, 1, 0.18], [-0.8, -1.2, 0.8, -1.2, 0.18], [0.8, -1.2, 0.8, 1, 0.18]] };
/** What is left standing about the isles, after the shapes in client/gfx/village.ts and client/gfx/farm.ts. */
const FIELD_WALL: Solid[] = [[-1, 0, 1, 0, 0.26]], OLD_WALL: Solid[] = [[-0.75, 0, 0.75, 0, 0.26]], RUINS: Record<string, Solid[]> = {
  old_wall: OLD_WALL, old_wall_vine: OLD_WALL, old_wall_low: [[-0.75, 0, 0.75, 0, 0.2]], old_pole: [[0, 0, 0, 0, 0.17]], /* the keel of the old ship and its frames */ old_ribs: [[0, 5.3, 0, 5.8, 0.2], ...Array.from({ length: 9 }, (_, i): Solid => [1.15, -5 + i * 1.22, 1.45, -5 + i * 1.22, 0.14])], old_tiller: [[0, -1.9, 0, 1.5, 0.5]], old_gate: [[-1, 0, -1, 0, 0.12], [1, 0, 1, 0, 0.12]], old_flagpole: [[0, 0, 0, 0, 0.3]],
  field_wall: FIELD_WALL, field_wall_low: FIELD_WALL, field_wall_vine: FIELD_WALL, farm_gate: [[-1.72, 0, -1.72, 0, 0.14], [1.72, 0, 1.72, 0, 0.14]], burst_jars: [[-0.25, 0, 0.3, 0, 0.3]],
  old_bollard: [[0, 0, 0, 0, 0.17]], cat_crates: [[-0.1, 0, 0.82, 0.03, 0.24]], old_boat: [[0, -1.5, 0, 1.5, 0.75]], well_rocks: CAMELLIA.well.rocks.filter(([, , r]) => r > 0.4).map(([a, d, r]): Solid => [Math.sin(a) * d, Math.cos(a) * d, Math.sin(a) * d, Math.cos(a) * d, r * 0.8]),
  old_greenhouse: [-4, -2, 0, 2, 4].flatMap((z): Solid[] => [[-1.9, z, -1.9, z, 0.07], [1.9, z, 1.9, z, 0.07]]), old_piles: [-1, 1].flatMap((s): Solid[] => [0, 2.2, 4.4].map((z) => [s * 0.95, z, s * 0.95, z, 0.15])),
};
/** What stands about the bath, after client/gfx/bath.ts. Its wall is low enough to step over. */
const BATHS: Record<string, Solid[]> = { bath_pipe: [[-0.2, 0.05, 0.2, 0.05, 0.42]], bath_arbor: [0, 2.1].flatMap((z) => [-2.9, -0.95, 0.95, 2.9].map((x): Solid => [x, z, x, z, 0.22])) };
/** The solid parts of each thing, in its own metres, after the shapes in client/gfx/models.ts. */
const SHAPES: Record<string, Solid[]> = {
  doldam: [[-DOLDAM.long / 2, 0, DOLDAM.long / 2, 0, 0.24]],
  jangdok: [[-0.6, 0, 0.6, 0, 0.55]],
  cabin: HOUSE, home: [...room(HOME.w, HOME.d, HOME.door, WALL), /* the boards before it */ [-3.2, 2.66, -1.05, 2.66, 0.3], [1.05, 2.66, 3.2, 2.66, 0.3]], farmhouse: [...room(FARMHOUSE.w, FARMHOUSE.d, FARMHOUSE.door, WALL), /* the bench under the window */ [1.2, 2.66, 2.8, 2.66, 0.24]], well: [[0, 0, 0, 0, 0.9]], school: [[-8.4, -2.9, 8.4, -2.9, 0.3], [-8.4, 2.9, 8.4, 2.9, 0.3], [-8.4, -2.9, -8.4, 2.9, 0.3], [8.4, -2.9, 8.4, 2.9, 0.3], [-5.5, 0, 5.5, 0, 2.6]], ...RUINS, ...HOMES, wreck: HULL, icewreck: HULL, tower: [[0, 0, 0, 0, 3]],
  cave: room(CAVE.w + 0.5, CAVE.d + 0.5, CAVE.door, 0.85), grotto: room(GROTTO.w + 1.4, GROTTO.d + 1.4, GROTTO.door, 1.4),
  mine: [[-3, -1.7, -2.4, -4.4, 1.9], [3, -1.8, 2.4, -4.4, 1.9], [-1, -2.3, 1, -2.3, 1.9], [0, -4.2, 0, -4.4, 2.9], [0, 3, 0, 3.8, 0.55]],
  camp: [[0, -2.8, 0, -0.9, 1.15]],
  bones: [[-7, 0, 6, -0.2, 0.3], [-9.4, 0, -7.8, 0, 1.2], ...Array.from({ length: 9 }, (_, i) => i).flatMap((i): Solid[] => { const x = -4.5 + i * 1.05, z = (2.6 * Math.sin((i + 1.5) / 11 * Math.PI) + 0.5) * 0.86; return [[x, z, x, z, 0.12], [x, -z, x, -z, 0.12]]; })],
  leanto: [[-1.5, -1.05, 1.5, -1.05, 0.2], [-1.5, -1, -1.5, 0, 0.1], [1.5, -1, 1.5, 0, 0.1], [-1.5, 0.9, -1.5, 0.9, 0.07], [1.5, 0.9, 1.5, 0.9, 0.07]],
  /* eight lengths of fence, the front one open */ pen: Array.from({ length: 8 }, (_, i) => i).flatMap((i): Solid[] => { const at = (n: number) => [Math.sin((n + 0.5) * Math.PI / 4) * (PEN.r - 0.12), Math.cos((n + 0.5) * Math.PI / 4) * (PEN.r - 0.12)] as const, [a, b] = at(i - 1), [c, d] = at(i); return i ? [[a, b, c, d, 0.09]] : []; }),
  bench: [[-0.55, 0, 0.55, 0, 0.36]], loader: [[-0.55, 0, 0.55, 0, 0.36]], rack: [[-0.8, 0, 0.8, 0, 0.3]], box: [[-0.25, 0, 0.25, 0, 0.32]], stove: [[-0.35, -0.08, 0.35, -0.08, 0.38]], cot: [[-0.6, 0, 0.6, 0, 0.42]],
  boat: [[-1.1, 0, 1.1, 0, 0.6]], canoe: [[0, -1.5, 0, 1.5, 0.36]], cache: [[0, 0, 0, 0, 0.42]], struck: [[0, 0, 0, 0, 0.42]], fall: [[-2.4, 0, 2.4, 0, 0.8]], fall_open: [[-1.5, 0, -1.5, 0, 0.14], [1.5, 0, 1.5, 0, 0.14]], airdoor: [[-2.6, 0, 2.6, 0, 0.16]], airdoor_open: [[-2.6, 0, -1, 0, 0.16], [1, 0, 2.6, 0, 0.16]], lift: [[-0.35, 0, 0.35, 0, 0.62]], wheel: [[-0.9, 0, 0.9, 0, 0.5], [-1.8, 0, -0.9, 0, 0.25]], sluice: [[0, -0.1, 0, -0.1, 0.4]], board: [[0, 0, 0, 0, 0.2]],
  tale_sign: [[-1.2, 0, 1.2, 0, 0.12]],
  whale: [[-3, 0, 1.6, 0, 1.05], [1.6, 0, 3.6, 0, 0.5]],
};
/** How far from its middle anything can reach. */
const WIDE = 13, /** and the resort */ BROAD = 30;
const turned = (o: Placed, parts: Solid[]): Solid[] => parts.map(([a, b, c, d, r]) => { const p = outOf(o, a, b), q = outOf(o, c, d); return [p.x, p.z, q.x, q.z, r]; });
const laid = new WeakMap<Obj, { all: Solid[]; walls: Solid[] }>();
/** The resort never moves either. */
function resort(o: Obj) { let l = laid.get(o); if (!l) laid.set(o, (l = { all: turned(o, PARTS), walls: turned(o, WALLS) })); return l; }
/** Walls no higher than a beast leaps or a dog scrambles over. */
export const LOW = new Set(['old_wall', 'old_wall_vine', 'old_wall_low', 'field_wall', 'field_wall_low', 'field_wall_vine']);
const leapt = new WeakMap<Land, Land>();
/** The same land for those who go over low walls. */
export function over(land: Land): Land { let l = leapt.get(land); if (!l) leapt.set(land, l = Object.create(land, { ruins: { value: land.ruins.filter((q) => !LOW.has(q.k)) } }) as Land); return l; }
type Stands = [Spot, Solid[]][]; const stands = new WeakMap<Land, { houses: Stands; /** what else stands about, by squares of `SQUARE` metres */ ruins: Map<string, Stands> }>(), SQUARE = 32;
/** The buildings of an island never move, so they are turned once. */
function raised(land: Land) { let l = stands.get(land); if (!l) { l = { houses: [...land.places.map((p): [Spot, Solid[]] => [p, turned(p, SHAPES[p.kind] ?? [])]), ...(bathOf(land)?.parts ?? []).filter((q) => BATHS[q.k]).map((q): [Spot, Solid[]] => [q, turned(q, BATHS[q.k]!)])], ruins: new Map() }; for (const q of land.ruins ?? []) { if (!RUINS[q.k]) continue; const key = `${Math.floor(q.x / SQUARE)},${Math.floor(q.z / SQUARE)}`, at: [Spot, Solid[]] = [q, turned(q, RUINS[q.k]!)], had = l.ruins.get(key); if (had) had.push(at); else l.ruins.set(key, [at]); } stands.set(land, l); } return l; }
/** All houses, and what else stands within `far` metres of a spot. */
function built(land: Land, x: number, z: number, far: number): Stands { const { houses, ruins } = raised(land), out = [...houses], S = SQUARE; for (let j = Math.floor((z - far) / S); j <= Math.floor((z + far) / S); j++) for (let i = Math.floor((x - far) / S); i <= Math.floor((x + far) / S); i++) { const l = ruins.get(`${i},${j}`); if (l) out.push(...l); } return out; }

/** The crack in the back of a cave that leads into its deep, facing the room. */
export function crack(land: Land, id: string): Placed | null { const c = land.places.find((p) => p.id === id); return !c ? null : c.kind === 'mine' ? { ...outOf(c, 0, -0.15), ry: c.ry } : { ...outOf(c, -CAVE.w + 0.4, 0.7), ry: c.ry + Math.PI / 2 }; }

/** Everything solid within `r` metres. */
export function solids(land: Land, objs: Iterable<Obj>, gone: { has(id: string): boolean }, x: number, z: number, r: number): Solid[] {
  const out: Solid[] = [], near = (o: Spot, far: number) => Math.abs(o.x - x) < far + r && Math.abs(o.z - z) < far + r;
  for (const q of land.propsNear(x, z, r + 1.4)) { const s = PROPS[q.kind]!.r * q.s; if (s && !gone.has(q.id)) out.push([q.x, q.z, q.x, q.z, s]); }
  for (const o of objs) { if (o.k === 'resort' && near(o, BROAD)) { out.push(...resort(o).all.filter(([a, b, c, d, s]) => Math.min(a, c) - s < x + r && Math.max(a, c) + s > x - r && Math.min(b, d) - s < z + r && Math.max(b, d) + s > z - r)); continue; } if (!near(o, 5)) continue; const parts = SHAPES[o.k === 'cache' && o.v === 'boat' ? 'boat' : (o.k === 'fall' && o.v === 'open') || (o.k === 'airdoor' && o.on) ? `${o.k}_open` : o.k === 'tale' ? `tale_${o.v}` : o.k], s = /* one steps over the mouth of a buried jar */ o.v === 'buried' ? 0 : BUILDS[o.k]?.r; if (o.k === 'trough') out.push(...turned(o, [[0, -(o.len ?? 1) / 2, 0, (o.len ?? 1) / 2, 0.2]])); else if (parts) out.push(...turned(o, parts), ...(heated(o) ? turned(o, [[FLUE.x, FLUE.z, FLUE.x, FLUE.z, 0.34]]) : [])); else if (s) out.push([o.x, o.z, o.x, o.z, s * 0.9]); }
  for (const [p, parts] of built(land, x, z, WIDE + r)) if (parts.length && near(p, WIDE)) out.push(...parts);
  return out;
}
/** Whether the wall of a house or a cave stands between two people or things, so that no hand reaches across. What leans on a wall is still in reach. */
export function barred(land: Land, objs: Iterable<Obj>, from: Spot, to: Spot): boolean {
  const deep = deepAt(from.x, from.z); if (deep) { /* what leans on the rock is within reach */ return apart(deep, from, to, -LEAN); }
  const walls: Solid[] = []; for (const [o, parts] of raised(land).houses) if ((roomOf((o as { kind?: string }).kind ?? '') || (o as { kind?: string }).kind === 'cave') && Math.hypot(o.x - to.x, o.z - to.z) < WIDE) walls.push(...parts); for (const o of objs) if (o.k === 'resort' && Math.hypot(o.x - to.x, o.z - to.z) < BROAD) walls.push(...resort(o).walls); else if (HOMES[o.k] && Math.hypot(o.x - to.x, o.z - to.z) < WIDE) walls.push(...turned(o, HOMES[o.k]!)); if (!walls.length) return false;
  const d = Math.hypot(to.x - from.x, to.z - from.z); for (let s = 0; s < d - LEAN; s += WALL / 2) if (walls.some(within({ x: from.x + (to.x - from.x) * s / d, z: from.z + (to.z - from.z) * s / d }))) return true; return false;
}
/** Whether a point is inside a wall, where a shot ends. */
export function walled(land: Land, objs: Iterable<Obj>, p: Spot): boolean {
  const deep = deepAt(p.x, p.z); if (deep) return rock(deep, p.x, p.z) > 0;
  const inside = within(p), near = (o: Spot) => Math.hypot(o.x - p.x, o.z - p.z) < WIDE;
  for (const [o, parts] of built(land, p.x, p.z, WIDE)) if (near(o) && parts.some(inside)) return true; for (const o of objs) if (o.k === 'resort' ? Math.hypot(o.x - p.x, o.z - p.z) < BROAD && resort(o).walls.some(inside) : HOMES[o.k] && near(o) && turned(o, HOMES[o.k]!).some(inside)) return true; return false;
}
/** Pushes a body out of whatever it touches; false when it is wedged between things. */
function clear(p: Spot, list: Solid[], body: number): boolean {
  for (let n = 0; n < 5; n++) {
    let deep = 0;
    for (const [ax, az, bx, bz, r] of list) {
      const lx = bx - ax, lz = bz - az, l = lx * lx + lz * lz, t = l ? clamp(((p.x - ax) * lx + (p.z - az) * lz) / l) : 0, dx = p.x - ax - lx * t, dz = p.z - az - lz * t, d = Math.hypot(dx, dz), R = r + body; if (d >= R - 1e-6) continue;
      deep = Math.max(deep, R - d); if (d > 1e-4) { p.x += dx / d * (R - d); p.z += dz / d * (R - d); } else { const k = Math.sqrt(l) || 1; p.x += (l ? -lz / k : 1) * R; p.z += (l ? lx / k : 0) * R; }
    }
    if (deep < 0.01) return true;
  }
  return false;
}
/** The nearest place where a body fits, for someone caught between things. */
function loose(p: Spot, list: Solid[], body: number): Spot { for (let r = 0.2; r < 5; r += 0.2) for (let a = 0; a < 6.28; a += 0.3) { const q = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }, x = q.x, z = q.z; clear(q, list, body); if (q.x === x && q.z === z) return q; } return p; }
/** Moves a walker by (dx, dz) and returns where it ends up. `climbs` lets it up any slope, as swimmers and beasts go; a number is what spiked soles add to the steepest it takes. */
export function walk(land: Land, objs: Iterable<Obj>, gone: { has(id: string): boolean }, from: Spot, dx: number, dz: number, climbs: boolean | number, body = BODY, more: Solid[] = []): Spot {
  const deep = deepAt(from.x, from.z), far = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(far / STRIDE)), sx = dx / n, sz = dz / n, list = [...solids(land, objs, gone, from.x, from.z, far + body + 0.5), ...more]; let at: Spot = { x: from.x, z: from.z }; if (!clear(at, list, body)) at = loose(from, solids(land, objs, gone, from.x, from.z, 6), body);
  if (deep) keepOff(deep, at, body);
  for (let i = 0; i < n && far; i++) {
    const y = land.at(at.x, at.z), can = (x: number, z: number) => { const l = Math.hypot(x, z); return climbs === true || l < 1e-5 || (land.at(at.x + x * (1 + 0.4 / l), at.z + z * (1 + 0.4 / l)) - y) / (l + 0.4) < STEEP + Number(climbs); };
    const p = can(sx, sz) ? { x: at.x + sx, z: at.z + sz } : can(sx, 0) ? { x: at.x + sx, z: at.z } : can(0, sz) ? { x: at.x, z: at.z + sz } : { ...at };
    if (!clear(p, list, body) || (deep ? !keepOff(deep, p, body) : deepAt(p.x, p.z))) break; at = p; // between two things there is no way on
  }
  return { x: clamp(at.x, -EDGE, EDGE), z: clamp(at.z, -EDGE, EDGE) };
}
/** Where to head for so as to reach `to` through a door, when a house stands between. */
export function byDoor(land: Land, objs: Iterable<Obj>, from: Spot, to: Spot): Spot {
  const deep = deepAt(from.x, from.z); if (deep) return deepAt(to.x, to.z) === deep ? through(deep, from, to) : to;
  const via = (o: Placed, w: number, d: number): Spot | null => {
    const a = into(o, from), b = into(o, to), within = (p: Spot) => Math.abs(p.x) < w && Math.abs(p.z) < d; if (within(a) === within(b)) return null;
    // Round the corner first, then to the front of the door, then through it.
    if (within(a)) return outOf(o, 0, d + 0.9); /* on the doorstep, straight on */ if (a.z >= d && Math.abs(a.x) < 0.6 && a.z < d + 0.4) return outOf(o, 0, d - 0.9); if (a.z > d + 0.3) return Math.abs(a.x) < 0.3 || a.z < d + 0.4 ? outOf(o, 0, d - 0.9) : outOf(o, 0, d + 0.9); const side = a.x < 0 ? -1 : 1; return Math.abs(a.x) < w + 0.5 ? outOf(o, side * (w + 1), a.z) : outOf(o, side * (w + 1), d + 1);
  };
  for (const p of land.places) if (Math.hypot(p.x - from.x, p.z - from.z) < 24) { const R = roomOf(p.kind), v = R ? via(p, R.w, R.d) : p.kind === 'cave' ? via(p, CAVE.w + 0.5, CAVE.d + 0.5) : null; if (v) return v; }
  for (const o of objs) if (HOMES[o.k] && Math.hypot(o.x - from.x, o.z - from.z) < 24) { const { w, d } = o.k === 'hut' ? HUT : BURROW, v = via(o, w, d); if (v) return v; } return to;
}
