// Where feet may go: trunks, boulders and walls push back, steep ground and the edge of the world refuse.
import { BUILDS, PROPS } from '../sim/data.ts';
import { CABIN, CAVE, SIZE, type Land } from '../sim/land.ts';
import type { Obj } from '../sim/sim.ts';
import { clamp } from '../sim/rng.ts';

const BODY = 0.28, WALL = 0.16, STEEP = 1.15, EDGE = SIZE / 2 - 40, HUT = { w: 2.2, d: 1.8 }, HULL = [-8, -5.6, -3.2, -0.8, 1.6, 4, 6.4];
export interface Spot { x: number; z: number }
function round(p: Spot, x: number, z: number, r: number) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), R = r + BODY; if (d < R) { const k = d > 0.001 ? R / d : 0; p.x = x + (k ? dx * k : R); p.z = z + dz * k; } }
/** Four walls with a doorway on the front. */
export function walls(p: Spot, o: { x: number; z: number; ry: number }, w: number, d: number, door = CABIN.door) {
  const c = Math.cos(o.ry), s = Math.sin(o.ry), dx = p.x - o.x, dz = p.z - o.z, t = WALL + BODY; let x = dx * c - dz * s, z = dx * s + dz * c; if (Math.abs(x) > w + t || Math.abs(z) > d + t) return;
  const inDoor = z > 0 && Math.abs(x) < door - 0.1; if (inDoor && z > d - t) x = clamp(x, -door + BODY + 0.04, door - BODY - 0.04); else { const gx = w - Math.abs(x), gz = d - Math.abs(z), hitX = Math.abs(gx) < t, hitZ = Math.abs(gz) < t; if (hitZ && (!hitX || Math.abs(gz) >= Math.abs(gx))) z = Math.sign(z) * (gz > 0 ? d - t : d + t); else if (hitX) x = Math.sign(x) * (gx > 0 ? w - t : w + t); }
  p.x = o.x + x * c + z * s; p.z = o.z - x * s + z * c;
}
/** Moves a walker by (dx, dz) and returns where it ends up. */
export function walk(land: Land, objs: Iterable<Obj>, gone: { has(id: string): boolean }, from: Spot, dx: number, dz: number, swims: boolean): Spot {
  const y = land.at(from.x, from.z), step = Math.hypot(dx, dz), can = (x: number, z: number, l: number) => swims || l < 1e-5 || (land.at(x + (x - from.x) / l * 0.4, z + (z - from.z) / l * 0.4) - y) / (l + 0.4) < STEEP; let p: Spot = { x: from.x + dx, z: from.z + dz };
  if (step && !can(p.x, p.z, step)) p = can(from.x + dx, from.z, Math.abs(dx)) ? { x: from.x + dx, z: from.z } : can(from.x, from.z + dz, Math.abs(dz)) ? { x: from.x, z: from.z + dz } : { ...from };
  for (const q of land.propsNear(p.x, p.z, 1.6)) { const r = PROPS[q.kind]!.r * q.s; if (r && !gone.has(q.id)) round(p, q.x, q.z, r); }
  for (const o of objs) { if (Math.abs(o.x - p.x) > 4 || Math.abs(o.z - p.z) > 4) continue; if (o.k === 'hut') { walls(p, o, HUT.w, HUT.d); continue; } const r = BUILDS[o.k]?.r ?? (o.k === 'cache' ? 0.42 : o.k === 'stove' ? 0.45 : 0); if (r) round(p, o.x, o.z, r * 0.9); }
  for (const q of land.places) { if (Math.hypot(q.x - p.x, q.z - p.z) > 14) continue; if (q.kind === 'cabin') walls(p, q, CABIN.w, CABIN.d); else if (q.kind === 'cave') walls(p, q, CAVE.w, CAVE.d, CAVE.door); else if (q.kind === 'tower') round(p, q.x, q.z, 1.75); else if (q.kind === 'wreck' || q.kind === 'icewreck') for (const h of HULL) round(p, q.x + h * Math.cos(q.ry), q.z - h * Math.sin(q.ry), 1.9 - Math.abs(h) * 0.09); }
  return { x: clamp(p.x, -EDGE, EDGE), z: clamp(p.z, -EDGE, EDGE) };
}
