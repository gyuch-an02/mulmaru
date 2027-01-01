// Lightning in a storm: where it comes down, who is in danger of it, and what it does. Rules in design/gdd/events-and-luck.md.
import { BOLTS, BUILDS, FINDS, PROPS } from './data.ts';
import { deepAt } from './deep.ts';
import type { PropAt } from './land.ts';
import { lerp } from './rng.ts';
import type { Player, World } from './sim.ts';

/** Where one falls, and the tree it runs down. */
export interface Strike { x: number; z: number; tree?: PropAt }
/** What a storm is up to: clock of the next one, and when each person was last picked out. */
export interface Brooding { next: number; last: Record<string, number> }
export const brooding = (): Brooding => ({ next: 0, last: {} });
export type Peril = 'sea' | 'ridge' | 'tree' | 'open';

const tall = (w: World, x: number, z: number, r: number) => w.land.propsNear(x, z, r).filter((q) => PROPS[q.kind]!.tool?.kind === 'axe' && PROPS[q.kind]!.r >= BOLTS.trunk && !w.gone.has(q.id));
/** What makes lightning look for somebody here, or null where it is safe: under a roof, below the ground, or low between trees and houses. */
export function peril(w: World, p: Pick<Player, 'x' | 'z' | 'ride'>): Peril | null {
  if (deepAt(p.x, p.z) || w.roofAt(p.x, p.z)) return null; if (p.ride || w.land.depth(p.x, p.z, w.sea) > BOLTS.afloat) return 'sea';
  const y = w.land.at(p.x, p.z); let round = 0; for (let i = 0; i < 8; i++) round += w.land.at(p.x + Math.sin(i * 0.785) * BOLTS.ridge.r, p.z + Math.cos(i * 0.785) * BOLTS.ridge.r) / 8; if (y - round > BOLTS.ridge.over) return 'ridge';
  if (tall(w, p.x, p.z, BOLTS.under).length) return 'tree';
  return tall(w, p.x, p.z, BOLTS.open).length || [...w.objs.values()].some((o) => BUILDS[o.k]?.roof && Math.hypot(o.x - p.x, o.z - p.z) < BOLTS.open) || w.land.places.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < BOLTS.open) ? null : 'open';
}
/** Life it takes at a distance: nothing outside its reach, half from who crouches. */
export const jolt = (d: number, low: boolean): number => (d > BOLTS.reach ? 0 : lerp(BOLTS.hurt[0], BOLTS.hurt[1], d / BOLTS.reach) * (low ? BOLTS.low : 1));

/** Lets one fall. It harms people only: the dog is never hurt by it, nor is any tame beast. */
export function fall(w: World, b: Strike) {
  const hit: string[] = []; for (const p of w.here()) { if (p.down || p.over || /* under water */ p.dive || deepAt(p.x, p.z) || w.roofAt(p.x, p.z)) continue; const much = jolt(Math.hypot(p.x - b.x, p.z - b.z), p.pose === 'sneak') * w.rule.hurt; if (!much) continue;
    hit.push(p.id); if (p.busy) { p.busy = null; w.emit(p.id, { e: 'busy', what: '', secs: 0 }); } /* nobody in good health dies of one */ w.harm(p, p.body.hp > BOLTS.hale ? Math.min(much, p.body.hp - BOLTS.leaves) : much, 'bolt'); }
  let tree = false; if (b.tree && !w.gone.has(b.tree.id)) { tree = true; w.gone.set(b.tree.id, w.hour + PROPS[b.tree.kind]!.regrow); w.emit(null, { e: 'cut', id: b.tree.id }); w.put({ k: 'struck', x: b.x, z: b.z, ry: b.tree.ry, n: FINDS.struck!.times, due: w.hour + FINDS.struck!.stays! }); }
  w.emit(null, { e: 'bolt', x: b.x, z: b.z, hit, tree, secs: BOLTS.numb });
}
/** Goes on with the storm: some fall far off for all to see, and once in a while one finds somebody who stands where one should not, without any warning. */
export function thunder(w: World) {
  const S = w.storm;
  if (w.sky.kind !== 'storm' || w.sky.rain < BOLTS.rain) { S.next = 0; return; } const wait = () => w.clock + lerp(BOLTS.every[0], BOLTS.every[1], w.rand()); if (!S.next) { S.next = wait(); return; } if (w.clock < S.next) return; S.next = wait();
  const here = w.here().filter((p) => !p.down && !p.over && !p.dive && !deepAt(p.x, p.z)), p = here[Math.floor(w.rand() * here.length)]; if (!p) return; const why = p.asleep ? null : peril(w, p);
  if (why && w.clock > (S.last[p.id] ?? -1e9) + BOLTS.again && w.rand() < BOLTS.seeks[why] * w.rule.trouble) {
    const tree = why === 'tree' ? tall(w, p.x, p.z, BOLTS.under)[0] : undefined, at = tree ?? p; S.last[p.id] = w.clock; return fall(w, { x: at.x, z: at.z, tree });
  }
  /* away from everybody and from what they built */ for (let i = 0; i < 12; i++) { const a = w.rand() * 6.283, r = lerp(BOLTS.far[0], BOLTS.far[1], w.rand()), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (deepAt(x, z) || w.here().some((q) => Math.hypot(q.x - x, q.z - z) < BOLTS.far[0]) || [...w.objs.values()].some((o) => Math.hypot(o.x - x, o.z - z) < BOLTS.clear) || w.land.places.some((o) => Math.hypot(o.x - x, o.z - z) < BOLTS.clear)) continue;
    const tree = [...w.objs.values()].filter((o) => o.k === 'struck').length < BOLTS.trees ? tall(w, x, z, BOLTS.draws)[0] : undefined; return fall(w, { x: tree?.x ?? x, z: tree?.z ?? z, tree }); }
}
