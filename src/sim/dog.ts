// What the dog does for her keep: follows a smell to where it leads, and keeps watch over a camp. Rules in design/gdd/wildlife.md.
import { count, type Bag } from './bag.ts';
import { DOG, MOBS } from './data.ts';
import { clamp, hash, lerp } from './rng.ts';
import { inSeason } from './weather.ts';
import type { DogAt, MobAt, Obj, Player, World } from './sim.ts';

/** What she is after: which smell, and the beast, plant or thing it comes from. `best` is the nearest she has been, `since` when, `there` when she arrived. */
export interface Trail { k: string; by: string; x: number; z: number; mob?: number; prop?: string; obj?: number; best: number; since: number; there?: number }
/** Small game she has gone for, and whether it is in her mouth yet. */
export interface Fetch { id: number; by: string; had: boolean; since: number }

const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** What in a pack carries the smell `k`, or undefined. */
export const smells = (bag: Bag, k: string) => DOG.scents[k]?.find((q) => count(bag, q) > 0);
/** Whether she works: only a dog that has eaten does. */
export const able = (g: Pick<DogAt, 'friend' | 'full'>) => !!g.friend && g.full > 0;
/** How far from her thieves and whatever eats the crops keep away: further when she was told to stay and has eaten. */
export const guards = (g: DogAt, near: number) => (!g.friend ? 0 : g.stay && able(g) ? Math.max(near, DOG.guards) : near);

/** The nearest source of a smell that she can walk to. */
function source(w: World, g: DogAt, k: string): Pick<Trail, 'x' | 'z' | 'mob' | 'prop' | 'obj'> | null {
  const dry = (q: { x: number; z: number }) => w.land.depth(q.x, q.z, w.sea) < 0.3, first = <T extends { x: number; z: number }>(l: T[], r: number) => l.filter((q) => far(q, g) < r && dry(q)).sort((a, b) => far(a, g) - far(b, g))[0];
  if (k === 'game') { const m = first([...w.mobs.values()].filter((q) => MOBS[q.k]!.mind === 'prey'), DOG.nose.game); return m ? { x: m.x, z: m.z, mob: m.id } : null; }
  if (k === 'goods') { const o = first([...w.objs.values()].filter((q) => q.k === 'mound' || (q.k === 'cache' && q.bag?.some(Boolean))), DOG.nose.goods); return o ? { x: o.x, z: o.z, obj: o.id } : null; }
  const at = first(w.land.propsNear(g.x, g.z, DOG.nose.plant).filter((q) => q.kind === k && !w.gone.has(q.id) && inSeason(q.kind, w.hour)), DOG.nose.plant); return at ? { x: at.x, z: at.z, prop: at.id } : null;
}
/** Holds something under her nose and sends her after where it comes from. */
export function seek(w: World, p: Player, k: string) {
  const g = w.dog; if (!DOG.scents[k] || !g.friend) return; if (!able(g)) return w.no(p, 'dogfood'); if (!smells(p.bag, k)) return;
  w.start(p, 'pet', 1.2, () => { if (!able(g)) return w.no(p, 'dogfood'); const at = source(w, g, k); if (!at) return w.no(p, 'noscent'); g.friend = p.id; g.stay = false; g.full = Math.max(0, g.full - DOG.seeks); g.trail = { k, by: p.id, ...at, best: Infinity, since: w.clock }; w.emit(p.id, { e: 'scent', k, how: 'go' }); });
}
/** By herself she noses out wild ginseng near her person, once for each root, and leads only to its neighbourhood: the eyes must do the rest. */
export function nosed(w: World, g: DogAt, p: Player): boolean {
  const R = DOG.root; if (w.clock < (g.sniff ?? 0) || !works(w, p) || p.asleep) return false; g.sniff = w.clock + R.every; if (!inSeason('sam', w.hour)) return false;
  const at = w.land.propsNear(p.x, p.z, R.smells).find((q) => q.kind === 'sam' && !w.gone.has(q.id) && !g.nosed?.includes(q.id)); if (!at) return false; (g.nosed ??= []).push(at.id); if (far(at, p) < R.off) return false;
  const a = (hash(w.seed, Math.round(at.x), Math.round(at.z)) % 628) / 100; g.trail = { k: 'sam', by: p.id, x: at.x + Math.sin(a) * R.off * 0.7, z: at.z + Math.cos(a) * R.off * 0.7, prop: at.id, best: Infinity, since: w.clock }; w.emit(p.id, { e: 'scent', k: 'sam', how: 'go' }); return true;
}
/** One step along the trail: where to and how fast, or null when she waits. Ends the trail when there is nothing more to follow. */
export function lead(w: World, g: DogAt, p: Player): { x: number; z: number; v: number } | null {
  const t = g.trail!, m = t.mob === undefined ? null : w.mobs.get(t.mob), end = (how?: string) => { g.trail = undefined; if (how) w.emit(p.id, { e: 'scent', k: t.k, how }); return null; };
  const blood = t.k === 'blood', bleeds = blood && !!m && m.bleed > w.clock;
  if (t.mob !== undefined) { if (!m || m.hp <= 0) return end(t.there === undefined ? 'lost' : undefined); t.x = m.x; t.z = m.z; } else if (t.prop ? w.gone.has(t.prop) : !w.objs.get(t.obj!) || (w.objs.get(t.obj!)!.k === 'cache' && !w.objs.get(t.obj!)!.bag?.some(Boolean))) return end(t.there === undefined ? 'lost' : undefined);
  const d = far(t, g), behind = far(p, g), face = (q: { x: number; z: number }) => { g.ry = Math.atan2(q.x - g.x, q.z - g.z); g.mode = 'sit'; return null; };
  if (t.there !== undefined) return w.clock > t.there + DOG.points || (!m && far(p, t) < 2.4) ? end() : face(t);
  if (bleeds && d < DOG.stops) { t.since = w.clock; return face(t); }
  if (d < (m ? DOG.stops : 1.7)) { t.there = w.clock; w.emit(p.id, { e: 'scent', k: t.k, how: 'here' }); return face(t); }
  if (behind > DOG.gives) return end('lost');
  /* She looks back and waits; that time does not count against the trail. */
  if (behind > DOG.waits || (g.mode === 'sit' && t.best < Infinity && behind > DOG.waits * 0.6)) { t.since = w.clock; return face(p); }
  if (d < t.best - 1) { t.best = d; t.since = w.clock; } else if (m && d > t.best + 25) { t.best = d; } else if (w.clock > t.since + DOG.tries * (blood ? 5 : 1)) return end('lost');
  const v = lerp(DOG.run * 0.85, DOG.walk * 1.2, clamp((behind - 3) / (DOG.waits - 3))); g.mode = v > 4.2 ? 'run' : 'walk'; return { x: t.x, z: t.z, v };
}
/** Barks at what comes near and, when she has eaten, gets whoever sleeps close by out of bed before it is there. */
export function rouse(w: World, g: DogAt, foe: MobAt) {
  if (!able(g) || w.hour < (g.woke ?? 0) || MOBS[foe.k]!.mind === 'thief' || far(foe, g) > DOG.wakes) return;
  for (const q of w.here()) if (q.asleep && far(q, g) < DOG.hears) { w.wake(q); w.emit(q.id, { e: 'scent', k: '', how: 'wake' }); g.woke = w.hour + DOG.again; }
}
const works = (w: World, p: Player) => able(w.dog) && !w.dog.stay && w.dog.friend === p.id;
/** Her person has wounded something that runs: she takes up the blood by herself. */
export function wounded(w: World, m: MobAt, p: Player) {
  const g = w.dog; if (!works(w, p) || far(g, m) > DOG.fetches || g.trail?.k === 'blood' || !['prey', 'thief'].includes(MOBS[m.k]!.mind)) return;
  g.fetch = undefined; g.trail = { k: 'blood', by: p.id, x: m.x, z: m.z, mob: m.id, best: Infinity, since: w.clock }; w.emit(p.id, { e: 'scent', k: 'blood', how: 'go' });
}
/** Something fell: small game is fetched, and a trail that led to it leads to where it lies. */
export function fallen(w: World, m: MobAt, p: Player | null, o: Obj) {
  const g = w.dog, t = g.trail?.mob === m.id ? g.trail : undefined, q = t ? w.players.get(t.by) : p; if (t) { t.mob = undefined; t.obj = o.id; t.x = o.x; t.z = o.z; t.best = Infinity; t.since = w.clock; }
  if (q && works(w, q) && MOBS[m.k]!.size <= DOG.mouth && far(o, g) < DOG.fetches && far(o, q) > 4 && w.land.depth(o.x, o.z, w.sea) < 0.3) { g.trail = undefined; g.fetch = { id: o.id, by: q.id, had: false, since: w.clock }; }
}
/** One step of fetching: to where it lies, then back to her person with it. */
export function bring(w: World, g: DogAt, p: Player): { x: number; z: number; v: number } | null {
  const f = g.fetch!, o = w.objs.get(f.id), quit = () => { g.fetch = undefined; if (o && f.had) w.changed(o); g.mode = 'sit'; return null; };
  if (!o || w.clock > f.since + DOG.tries * 4 || w.here().some((q) => q.holds === `o${f.id}`)) return quit();
  if (!f.had) { if (far(o, g) < 0.9) { f.had = true; f.since = w.clock; } else { g.mode = 'run'; return { x: o.x, z: o.z, v: DOG.run * 0.9 }; } }
  if (far(p, g) < 1.9) { w.emit(p.id, { e: 'scent', k: o.v!, how: 'brought' }); return quit(); } g.mode = 'run'; return { x: p.x, z: p.z, v: DOG.run * 0.6 };
}
/** What hangs from her mouth goes where she goes; the page is told as of a body dragged by one. */
export function mouthful(w: World): [number, number, number, number, number][] {
  const g = w.dog, o = g.fetch?.had ? w.objs.get(g.fetch.id) : undefined; return o ? [[o.id, o.x, o.z, o.ry, 1]] : [];
}
/** Moves it along with her. */
export function carried(w: World) { const g = w.dog, o = g.fetch?.had ? w.objs.get(g.fetch.id) : undefined; if (o) { o.x = g.x + Math.sin(g.ry) * 0.62; o.z = g.z + Math.cos(g.ry) * 0.62; o.ry = g.ry + Math.PI / 2; } }
