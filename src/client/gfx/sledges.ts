// Sleds on the ground: each glides to where the server says it is, lies along the slope under it, shows what it bears, and its traces run to whoever draws it.
import { count, weight } from '../../sim/bag.ts';
import { SLED } from '../../sim/data.ts';
import type { Land } from '../../sim/land.ts';
import { clamp } from '../../sim/rng.ts';
import type { Obj } from '../../sim/sim.ts';
import { FRAME, pileTop } from './haulage.ts';
import { THREE, vec, type Copy } from './shape.ts';
import { Leash } from './tackle.ts';

/** Who draws a sled: a person gives the knot behind them, the top of the shoulder and the fist; a pony its two flanks. */
export type Puller = { knot: THREE.Vector3; over: THREE.Vector3; fist: THREE.Vector3 } | { flanks: [THREE.Vector3, THREE.Vector3] };
interface Lying { x: number; z: number; ry: number; lean: [number, number]; y: number }
/** How many logs are drawn for so many that lie on it, and how many sacks for the kilos of the rest. */
export const shownOn = (bag: NonNullable<Obj['bag']>): { logs: number; sacks: number } => { const n = count(bag, 'log'), rest = weight(bag.filter((s) => s?.k !== 'log')); return { logs: Math.min(6, Math.ceil(n / 3)), sacks: rest > 0 ? Math.min(3, 1 + Math.floor(rest / (SLED.load / 4))) : 0 }; };

export class Sledges {
  root = new THREE.Group(); private at = new Map<number, Lying>(); private ropes = new Map<number, Leash[]>();
  /** Moves them on by `dt` and returns how each is drawn. `by` tells who is at the traces of one now. */
  update(dt: number, objs: Iterable<Obj>, near: (o: Obj) => boolean, land: Land, by: (o: Obj) => Puller | null): Map<string, Copy[]> {
    const out = new Map<string, Copy[]>(['sled', 'sled_rope', ...[1, 2, 3, 4, 5, 6].map((n) => `sled_logs${n}`), ...[1, 2, 3].map((n) => `sled_sacks${n}`)].map((k) => [k, []])), live = new Set<number>(), drawn = new Set<number>();
    for (const o of objs) {
      if (o.k !== 'sled') continue; live.add(o.id); let a = this.at.get(o.id); if (!a || Math.hypot(a.x - o.x, a.z - o.z) > 8) this.at.set(o.id, (a = { x: o.x, z: o.z, ry: o.ry, y: NaN, lean: [0, 0] })); const k = Math.min(1, dt * 9); a.x += (o.x - a.x) * k; a.z += (o.z - a.z) * k; a.ry += Math.atan2(Math.sin(o.ry - a.ry), Math.cos(o.ry - a.ry)) * k; if (!near(o)) continue;
      /* the ground under both runners, before and behind */ const s = Math.sin(a.ry), c = Math.cos(a.ry), h = (x: number, z: number) => land.at(a.x + c * x + s * z, a.z - s * x + c * z), [fl, fr, bl, br] = [h(FRAME.half, 0.9), h(-FRAME.half, 0.9), h(FRAME.half, -0.9), h(-FRAME.half, -0.9)], up = clamp((fl + fr - bl - br) / 3.6, -0.9, 0.9), side = clamp((fl + bl - fr - br) / (4 * FRAME.half), -0.6, 0.6), j = Number.isNaN(a.y) ? 1 : Math.min(1, dt * 12);
      const lean: [number, number] = [s * up + c * side, c * up - s * side], y = Math.max((fl + fr + bl + br) / 4, land.at(a.x, a.z) - 0.03); a.y = j === 1 ? y : a.y + (y - a.y) * j; a.lean = [a.lean[0] + (lean[0] - a.lean[0]) * j, a.lean[1] + (lean[1] - a.lean[1]) * j];
      const put = (kind: string, lift = 0) => out.get(kind)!.push({ x: a.x, y: a.y + lift, z: a.z, ry: a.ry, s: 1, lean: a.lean }), { logs, sacks } = shownOn(o.bag ?? []), who = by(o); put('sled'); if (logs) put(`sled_logs${logs}`); if (sacks) put(`sled_sacks${sacks}`, logs ? pileTop(logs) - FRAME.bed - 0.03 : 0);
      if (!who) { put('sled_rope'); continue; } drawn.add(o.id); let l = this.ropes.get(o.id); if (!l) { l = [0, 1, 2, 3].map(() => new Leash()); this.ropes.set(o.id, l); this.root.add(...l.map((q) => q.mesh)); }
      const tip = (q: number) => { const x = q * FRAME.tip[0], z = FRAME.tip[2] - 0.03, dx = c * x + s * z, dz = -s * x + c * z; return vec(a.x + dx, a.y + FRAME.tip[1] - 0.06 + a.lean[0] * dx + a.lean[1] * dz, a.z + dz); }; l.forEach((q) => (q.mesh.visible = true));
      if ('flanks' in who) { l[0]!.draw(tip(1), who.flanks[0], 0.06); l[1]!.draw(tip(-1), who.flanks[1], 0.06); l[2]!.mesh.visible = l[3]!.mesh.visible = false; } else { l[0]!.draw(tip(1), who.knot, 0.05); l[1]!.draw(tip(-1), who.knot, 0.05); l[2]!.draw(who.knot, who.over, -0.03, 1.3); l[3]!.draw(who.over, who.fist, -0.02, 1.3); }
    }
    for (const id of this.at.keys()) if (!live.has(id)) this.at.delete(id); for (const [id, l] of this.ropes) if (!drawn.has(id)) { this.root.remove(...l.map((q) => q.mesh)); this.ropes.delete(id); } return out;
  }
}
