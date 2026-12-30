// The deep part of each cave: rooms and passages under the rock, reached through a crack in the back of the cave.
// They lie on spots of their own in the far corners of the map, out at sea where nobody comes, so islands
// begun long ago have them too and no ground anyone walks on is changed.
import { DEEP, MINE } from './data.ts';
import { hash, rng, step } from './rng.ts';
import type { PropAt } from './land.ts';

interface Spot { x: number; z: number }
/** Rooms as x, z and radius, passages as two rooms and half a width; metres from the middle at `x`, `z`. The first room has the way out, the last is the deepest. */
export interface Deep { id: string; x: number; z: number; rooms: [number, number, number][]; halls: [number, number, number][]; /** Pillars of rock standing in the largest rooms: x, z and radius. */ pillars: [number, number, number][]; /** The place its way out leads to, when that has another name. */ of?: string; /** Rooms that lie lower. */ low?: number[] }

/** Which corner each cave lies in. */
const CORNER: Record<string, [number, number]> = { cove: [1, 1], den: [-1, 1], windcave: [1, -1], icecave: [-1, -1] };
/** Pillars keep off the straight ways between the rooms. */
function pillars({ rooms, halls }: Pick<Deep, 'rooms' | 'halls'>): Deep['pillars'] {
  return rooms.flatMap(([x, z, r], i) => { if (r < DEEP.pillar.room) return []; const ways = halls.filter((h) => h[0] === i || h[1] === i).map(([a, b]) => { const o = rooms[a === i ? b : a]!; return Math.atan2(o[0] - x, o[1] - z); }), clear = (a: number) => Math.min(...ways.map((w) => Math.abs(((a - w + Math.PI * 3) % (Math.PI * 2)) - Math.PI))), out: Deep['pillars'] = [];
    for (let a = 0; a < 6.28 && out.length < 3; a += 0.2) if (clear(a) > 0.75 && out.every((q) => Math.hypot(q[0] - x - Math.sin(a) * r * 0.5, q[1] - z - Math.cos(a) * r * 0.5) > 4.4)) out.push([x + Math.sin(a) * r * 0.5, z + Math.cos(a) * r * 0.5, DEEP.pillar.wide + (out.length % 2) * 0.25]); return out; });
}
export const DEEPS: Deep[] = Object.entries(CORNER).map(([id, [a, b]]) => ({ id, x: a * DEEP.at, z: b * DEEP.at, ...DEEP.plans[id]!, pillars: pillars(DEEP.plans[id]!) }));
/** The levels of the mine, from the top. */
export const LEVELS: Deep[] = Object.entries(MINE.at).map(([id, [x, z]]) => ({ id, x, z, ...MINE.plans[id]!, pillars: [], of: 'mine', low: MINE.low[id] })); const ALL = [...DEEPS, ...LEVELS];
/** Height of the floor in a deep. */
export function floorAt(d: Deep, x: number, z: number): number {
  if (!d.low) return DEEP.floor; const u = x - d.x, v = z - d.z; let k = 0; for (const i of d.low) { const [a, b, r] = d.rooms[i]!; k = Math.max(k, 1 - step(r, r + 3.4, Math.hypot(u - a, v - b))); }
  for (const h of d.halls) if (d.low.includes(h[0]) && d.low.includes(h[1])) k = Math.max(k, 1 - step(h[2] + 0.6, h[2] + 2, off(d, h, u, v))); return DEEP.floor - k * MINE.dip;
}

/** Where a deep lay when the sea was narrower. */
const inner = (d: Spot): [number, number] => [d.x - Math.sign(d.x) * DEEP.moved, d.z - Math.sign(d.z) * DEEP.moved];
/** Brings what an older save has in a deep to where that lies now. */
export function movedOut<T extends Spot>(p: T): T { const d = ALL.find((q) => { const [x, z] = inner(q); return Math.abs(x - p.x) <= DEEP.half && Math.abs(z - p.z) <= DEEP.half; }); if (d) { p.x += Math.sign(d.x) * DEEP.moved; p.z += Math.sign(d.z) * DEEP.moved; } return p; }
/** The same for the name of a lode there, which begins with its chunk. */
export const movedId = (id: string) => { const m = /^(-?\d+)_(-?\d+)_([a-z]+\d*)\d/.exec(id), n = DEEP.moved / 64; if (!m || !ALL.some((d) => id.split('_')[2]!.startsWith(d.id))) return id; const out = (v: number) => v + (v < 0 ? -n : n); return id.replace(/^-?\d+_-?\d+/, `${out(Number(m[1]))}_${out(Number(m[2]))}`); };

/** The deep whose own piece of the map this is, rock and all. */
export function deepAt(x: number, z: number): Deep | null {
  if (Math.abs(z) < DEEP.at - DEEP.half) return null; return ALL.find((d) => Math.abs(d.x - x) <= DEEP.half && Math.abs(d.z - z) <= DEEP.half) ?? null;
}
/** Metres from the middle line of a passage, which runs on to the middle of the rooms it joins. */
function off(d: Deep, [i, j]: readonly number[], u: number, v: number): number { const [ax, az] = d.rooms[i!]!, [bx, bz] = d.rooms[j!]!, lx = bx - ax, lz = bz - az, t = Math.max(0, Math.min(1, ((u - ax) * lx + (v - az) * lz) / (lx * lx + lz * lz))); return Math.hypot(u - ax - lx * t, v - az - lz * t); }
/** Metres into the rock from here, less than 0 in the open. The walls run unevenly. */
export function rock(d: Deep, x: number, z: number): number {
  const u = x - d.x, v = z - d.z; let m = 1e9; for (const [a, b, r] of d.rooms) m = Math.min(m, Math.hypot(u - a, v - b) - r);
  for (const h of d.halls) m = Math.min(m, off(d, h, u, v) - h[2]);
  for (const [a, b, r] of d.pillars) m = Math.max(m, r - Math.hypot(u - a, v - b));
  return m + 0.3 * Math.sin(u * 0.83 + v * 0.41 + d.x) + 0.22 * Math.sin(v * 1.27 - u * 0.66);
}
/** Whether rock stands between two spots. */
export function apart(d: Deep, a: Spot, b: Spot, body = 0): boolean { const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / 0.35); for (let i = 1; i < n; i++) if (rock(d, a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n) > -body) return true; return false; }
/** Pushes a body out of the rock; false when it finds no room. */
export function keepOff(d: Deep, p: Spot, body: number): boolean {
  for (let i = 0; i < 12; i++) { const m = rock(d, p.x, p.z) + body; if (m <= 0.001) return true; const e = 0.05, gx = rock(d, p.x + e, p.z) - rock(d, p.x - e, p.z), gz = rock(d, p.x, p.z + e) - rock(d, p.x, p.z - e), l = Math.hypot(gx, gz) || 1; p.x -= gx / l * m; p.z -= gz / l * m; } return false;
}
/** Where to head for to get from one spot to another round the corners. */
export function through(d: Deep, from: Spot, to: Spot): Spot {
  if (!apart(d, from, to, 0.3)) return to; const at = d.rooms.map(([x, z]) => ({ x: d.x + x, z: d.z + z })), far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z), cost = at.map((q) => (apart(d, q, to, 0.3) ? 1e9 : far(q, to)));
  for (let n = 0; n < at.length; n++) for (const [i, j] of d.halls) { const l = far(at[i]!, at[j]!); cost[i] = Math.min(cost[i]!, cost[j]! + l); cost[j] = Math.min(cost[j]!, cost[i]! + l); }
  let best = 1e9, out: Spot = to; at.forEach((q, i) => { const c = cost[i]! + far(q, from); if (c < best && !apart(d, from, q, 0.3)) { best = c; out = q; } }); return out;
}
/** A spot by the wall of a room, going from its middle along `a`, `off` metres short of the rock. */
export function byWall(d: Deep, room: number, a: number, off: number): Spot & { ry: number } { const [x, z] = d.rooms[room]!, q = { x: d.x + x, z: d.z + z }; for (let i = 0; i < 200 && rock(d, q.x, q.z) < -off; i++) { q.x += Math.sin(a) * 0.1; q.z += Math.cos(a) * 0.1; } return { ...q, ry: a + Math.PI }; }
/** The crack that leads out again, facing into the room. */
export function wayOut(d: Deep): Spot & { ry: number } { const [a, b] = d.rooms[0]!, [x, z] = d.rooms[1]!; return byWall(d, 0, Math.atan2(a - x, b - z), 0.25); }
/** A spot by a room's wall that stands in no mouth, where it would stop the way on; null when none was found. */
export function nook(d: Deep, room: number, r: () => number, short: number): (Spot & { ry: number }) | null {
  const door = wayOut(d), own = fixtures(d); for (let i = 0; i < 24; i++) { const a = r() * 6.283, q = byWall(d, room, a, short), out = short + 0.8; if (Math.hypot(q.x - door.x, q.z - door.z) > 3 && own.every((o) => Math.hypot(q.x - o.x, q.z - o.z) > 2.9) && rock(d, q.x, q.z) < 0 && rock(d, q.x + Math.sin(a) * out, q.z + Math.cos(a) * out) > 0 && d.halls.every((h) => off(d, h, q.x - d.x, q.z - d.z) > 1.8)) return q; } return null;
}
/** The places of what is built into a level of the mine. */
export const spots = (d: Deep, k: string, short = 0.75) => (MINE.spots[d.id]?.[k] ?? []).map(([room, a]) => byWall(d, room, a, short));
const fixtures = (d: Deep) => Object.keys(MINE.spots[d.id] ?? {}).flatMap((k) => spots(d, k));
/** A spot in the passage `h`, `t` of the way along, facing down it. */
export function inHall(d: Deep, h: number, t: number): Spot & { ry: number } { const [i, j] = d.halls[h]!, [ax, az] = d.rooms[i]!, [bx, bz] = d.rooms[j]!; return { x: d.x + ax + (bx - ax) * t, z: d.z + az + (bz - az) * t, ry: Math.atan2(bx - ax, bz - az) }; }
const ores = new Map<string, PropAt[]>();
/** What can be broken or picked in a deep; the same for everyone on an island. */
export function lodes(seed: number, d: Deep): PropAt[] {
  const key = `${seed}_${d.id}`; let l = ores.get(key); if (l) return l; const [ox, oz] = inner(d), r = rng(hash(seed, ox, oz, 901)), grows = DEEP.grows[d.id] ?? MINE.grows[d.id]!; l = [];
  d.rooms.forEach(([, , size], i) => { for (let n = 0; n < Math.round(size * DEEP.lodes); n++) {
    let q = r() * grows.reduce((s, g) => s + g[1], 0), kind = ''; for (const [k, w] of grows) { q -= w; if (q <= 0) { kind = k; break; } } if (d.id === MINE.crystal.id && i === MINE.crystal.room) kind = 'quartz'; const at = nook(d, i, r, 0.9); if (!at || l!.some((p) => Math.hypot(p.x - at.x, p.z - at.z) < 2.3)) continue;
    l!.push({ id: `${d.id}.${i}.${n}`, kind, x: at.x, y: floorAt(d, at.x, at.z), z: at.z, ry: r() * 6.283, s: 0.7 + r() * 0.3 });
  } }); ores.set(key, l); return l;
}
