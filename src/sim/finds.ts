// Rare things that lie somewhere on the island for a while: a tree the lightning struck, clefts that breathe sulphur, a stranded whale.
// They are things of the world, not of the land, so old islands have them too. Rules in design/gdd/items-and-crafting.md.
import { FIGHT, FINDS, ITEMS, KNOW, PROPS, REGIONS } from './data.ts';
import { spotNear } from './events.ts';
import { hash, rng } from './rng.ts';
import type { MobAt, Obj, Player, World } from './sim.ts';
import { knows, practise, quick } from './skills.ts';

const inside = (w: World, k: string, q: { x: number; z: number }) => w.land.regionAt(q.x, q.z).id === FINDS[k]!.region;
/** The clefts are where the seed says; whoever loads an island from before them finds them there too. */
export function clefts(w: World) {
  if ([...w.objs.values()].some((o) => o.k === 'vent')) return; const r = rng(hash(w.seed, 510)), F = FINDS.vent!, at = REGIONS.find((q) => q.id === F.region)!.at, put: { x: number; z: number }[] = [];
  for (let i = 0; i < 900 && put.length < F.many!; i++) { const [cx, cz] = at[i % at.length]!, a = r() * 6.283, d = 20 + r() * 190, q = { x: cx + Math.sin(a) * d, z: cz + Math.cos(a) * d }; if (w.land.at(q.x, q.z) < 3 || !inside(w, 'vent', q) || w.land.slope(q.x, q.z) > 0.3 || w.land.lakeAt(q.x, q.z, 3) || w.land.propsNear(q.x, q.z, 2).some((p) => PROPS[p.kind]!.r > 0) || w.land.places.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 16) || put.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 60) || [...w.objs.values()].some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 5)) continue; put.push(q); }
  for (const q of put) w.put({ k: 'vent', ...q, ry: r() * 6.283, n: F.times });
}
/** Lets lightning strike a tree in the deep forest, or the sea leave a whale on the ice; null when there is no place for it. */
export function befall(w: World, k: string, p: Player): Obj | null {
  const F = FINDS[k]!, lay = (x: number, z: number, ry: number) => w.put({ k, x, z, ry, n: F.times, due: w.hour + F.stays! });
  if (k === 'whale') { if ([...w.objs.values()].some((o) => o.k === k)) return null; const l = w.land.shore.filter((s) => inside(w, k, s) && w.land.at(s.x, s.z) > 0.1 && w.land.slope(s.x, s.z) < 0.35 && ![...w.objs.values()].some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 8) && !w.land.places.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 20) && !w.land.propsNear(s.x, s.z, 5).some((o) => PROPS[o.kind]!.r > 0)), s = l[Math.floor(w.rand() * l.length)]; /* along the water, as the tide leaves it */ return s ? lay(s.x, s.z, Math.atan2(s.x, s.z) + (w.rand() - 0.5) * 0.5) : null; }
  // Near the player if they are in the forest already, else somewhere in it.
  const at = REGIONS.find((q) => q.id === F.region)!.at; for (let i = 0; i < 90; i++) { const [x, z] = at[Math.floor(w.rand() * at.length)]!, q = i % 3 === 0 ? spotNear(w, p.x, p.z, 50, 320) : spotNear(w, x, z, 0, 120); if (q && inside(w, k, q) && (i > 75 || (w.land.slope(q.x, q.z) < 0.24 && /* in the open, so it is seen */ !w.land.propsNear(q.x, q.z, 6).some((t) => PROPS[t.kind]!.r > 0)))) return lay(q.x, q.z, w.rand() * 6.283); } return null;
}
/** Works a find with the tool it asks for. */
export function work(w: World, p: Player, o: Obj) {
  const F = FINDS[o.k]!; if (!(o.n ?? 0)) return; const t = w.tool(p, F.tool); if (!t) return w.no(p, 'tool', F.tool); const { power, cut = 1 } = ITEMS[t.k]!.tool!;
  w.start(p, F.busy, F.secs / [1, 1, 1.8, 2.8][power]! / cut * quick(p, F.skill) * (knows(p, 'chopper') && F.tool !== 'knife' ? KNOW.chopper : 1), () => {
    if (w.objs.get(o.id) !== o || !(o.n ?? 0)) return; o.n!--; w.wearDown(p, t, 4); practise(w, p, F.skill, 3); if (!o.n && !F.again) w.remove(o.id); else { if (F.again) o.due = w.hour + F.again; w.changed(o); } w.give(p, w.yields(F.gives));
  }, true, `o${o.id}`, t.k);
}
/** What passes with the hours: a cleft gathers new crust, the rest is gone. */
export function wane(w: World, o: Obj) { const F = FINDS[o.k]; if (!F || w.hour < (o.due ?? 1e9)) return; if (F.stays) w.remove(o.id); else if (!o.n) { o.n = F.times; w.changed(o); } }

/** Seconds a burning arrow burns, or 0 in weather that puts it out. */
export const flaming = (w: World, k: string) => (w.sky.rain > FIGHT.fire.drowns ? 0 : ITEMS[k]!.flame ?? 0);
/** Sets a beast alight: it drops what it was about to do and runs, all but the lords. */
export function alight(w: World, m: MobAt, secs: number) { if (!secs || w.land.depth(m.x, m.z, w.sea) > FIGHT.fire.wades) return; m.burn = Math.max(m.burn ?? 0, w.clock + secs); m.wind = m.warn = m.brace = m.rush = 0; }
/** A burning arrow that comes down on a laid campfire lights it. */
export function kindled(w: World, s: { x: number; z: number; k: string; rise?: number }, high: number, p: Player): boolean {
  if (!ITEMS[s.k]!.flame || high > FIGHT.fire.catches || !flaming(w, s.k)) return false; const o = [...w.objs.values()].find((q) => q.k === 'fire' && !q.lit && (q.fuel ?? 0) > 0 && Math.hypot(q.x - s.x, q.z - s.z) < FIGHT.fire.r); if (!o) return false;
  o.lit = true; o.snug = knows(p, 'stormfire'); w.tally(p, 'fire'); w.changed(o); return true;
}
