// Places in a thing's own metres, and the shapes that stand in the way there.
import { clamp } from './rng.ts';

export interface Spot { x: number; z: number }
export type Placed = Spot & { ry: number };
/** A solid thing on the ground: everything within `r` of the line from a to b. */
export type Solid = [ax: number, az: number, bx: number, bz: number, r: number];
/** A point given in a thing's own metres: x to its right, z out of its front. */
export const outOf = (o: Placed, x: number, z: number): Spot => { const c = Math.cos(o.ry), s = Math.sin(o.ry); return { x: o.x + x * c + z * s, z: o.z - x * s + z * c }; };
/** The other way round: where a point is in a thing's own metres. */
export const into = (o: Placed, p: Spot): Spot => { const c = Math.cos(o.ry), s = Math.sin(o.ry), x = p.x - o.x, z = p.z - o.z; return { x: x * c - z * s, z: x * s + z * c }; };
/** Whether a solid thing covers a point. */
export const within = (p: Spot) => ([ax, az, bx, bz, r]: Solid) => { const lx = bx - ax, lz = bz - az, l = lx * lx + lz * lz, t = l ? clamp(((p.x - ax) * lx + (p.z - az) * lz) / l) : 0; return Math.hypot(p.x - ax - lx * t, p.z - az - lz * t) < r; };
/** Whether a round thing at `p` meets any of these. */
export const touches = (list: Solid[], p: Spot, r: number) => list.some(([a, b, c, d, s]) => within(p)([a, b, c, d, s + r]));
