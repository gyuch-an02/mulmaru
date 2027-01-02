// The first day, led by the hand: what is still missing for each step, where the nearest of it lies, what to press for it, and the way there.
import { base } from '../sim/mix.ts';
import { count, type Bag } from '../sim/bag.ts';
import { BUILDS, DOG, ITEMS, PROPS, RECIPES, SNOW } from '../sim/data.ts';
import { deepAt } from '../sim/deep.ts';
import type { Land } from '../sim/land.ts';
import type { Route } from '../sim/route.ts';
import type { Obj } from '../sim/sim.ts';
import type { Spot } from '../sim/walk.ts';
import { inSeason } from '../sim/weather.ts';

/** `seen`: metres within which things to pick up are looked for; `keep`: another one must be this much nearer to be turned to; `shore`: metres from fresh water at which a bottle is filled; `near`: a goal this close needs no way; `reach`: how far ahead the way is sought at first, and how often that is doubled while something lies between; `again`: metres walked, and metres strayed, before it is sought anew; `rest`: seconds between two searches. */
export const GUIDE = { seen: 130, keep: 0.6, shore: 2, near: 1.8, reach: 42, twice: 3, again: 14, strays: 2.5, rest: 1 };
/** A place to go to: what is there, its picture and its name. */
export interface Goal extends Spot { id: string; icon: string; name: string }
/** What a step asks for now: a place to go to, or something to make, build or eat. */
export interface Aim { goal: Goal | null; /** what is to be made or built, by its name */ make?: string; build?: string; eat?: boolean }
/** What the player has and sees. */
export interface Around { me: Spot; hour: number; bag: Bag; land: Land; objs: Iterable<Obj>; gone: { has(id: string): boolean }; dog: Spot }

type Parts = Record<string, number>;
const made = (k: string): Parts => RECIPES.find((r) => r.out === k)!.in, tool = (b: Bag, kind: string) => b.some((s) => s && ITEMS[s.k]!.tool?.kind === kind);
/** What is missing of these parts; rope that is missing is counted in the reeds it is twisted from. */
export function missing(bag: Bag, parts: Parts): Parts {
  const all: Parts = { ...parts }, ropes = Math.max(0, (parts.rope ?? 0) - count(bag, 'rope')), out: Parts = {}; delete all.rope; if (ropes) for (const [k, n] of Object.entries(made('rope'))) all[k] = (all[k] ?? 0) + n * ropes;
  for (const [k, n] of Object.entries(all)) { const left = n - count(bag, k); if (left > 0) out[k] = left; } return out;
}
/** What the first step gathers: enough for the axe. */
export const FIRST: Parts = { stick: 3, stone: 2, rope: 1 };

/** The nearest thing that can be picked up by hand and surely gives one of these. The one chosen before is kept until another is much nearer. */
export function source(a: Around, wants: (k: string) => boolean, was = ''): Goal | null {
  let best: Goal | null = null, d = Infinity; for (const p of a.land.propsNear(a.me.x, a.me.z, GUIDE.seen)) {
    const h = PROPS[p.kind]!.hand, give = h && !h.bears && h.gives.find(([k, least, , chance]) => least > 0 && (chance ?? 1) >= 1 && wants(k)); if (!give || a.gone.has(p.id) || !inSeason(p.kind, a.hour)) continue;
    const q = Math.hypot(p.x - a.me.x, p.z - a.me.z) * (p.id === was ? GUIDE.keep : 1); if (q < d) { d = q; best = { x: p.x, z: p.z, id: p.id, icon: give[0], name: PROPS[p.kind]!.name }; }
  } return best;
}
/** The nearest bank of fresh water on this island. */
export function spring(a: Around): Goal | null {
  const { land, me } = a, isle = land.isleAt(me.x, me.z), all: Spot[] = [...land.lakes.filter((l) => !l.hot), ...land.rivers.flat().filter((b) => b.y > 0.25)]; if (land.lakeAt(me.x, me.z, GUIDE.shore)) return { ...me, id: 'here', icon: 'water', name: '마실 물' };
  // The middles are near enough to choose by; of the few nearest, the bank itself decides.
  let best: Goal | null = null, d = Infinity; for (const l of all.filter((q) => land.isleAt(q.x, q.z) === isle).map((q) => [Math.hypot(q.x - me.x, q.z - me.z) - ((q as { r?: number }).r ?? 0), q] as const).sort((p, q) => p[0] - q[0]).slice(0, 4).map(([, q]) => q)) {
    const far = Math.hypot(l.x - me.x, l.z - me.z), u = (l.x - me.x) / (far || 1), w = (l.z - me.z) / (far || 1), from = Math.max(0, far - ((l as { r?: number }).r ?? 4) * 2 - 6); for (let t = from; t <= far && t < d; t += 0.5) { const x = me.x + u * t, z = me.z + w * t; if (!land.lakeAt(x, z, GUIDE.shore)) continue; d = t; best = { x, z, id: `water${Math.round(l.x)},${Math.round(l.z)}`, icon: 'water', name: '마실 물' }; break; }
  } return best;
}
const fires = (a: Around, lit = false) => [...a.objs].filter((o) => o.k === 'fire' && (!lit || o.lit)).sort((p, q) => Math.hypot(p.x - a.me.x, p.z - a.me.z) - Math.hypot(q.x - a.me.x, q.z - a.me.z))[0];
const toFire = (o: Obj | undefined): Goal | null => o ? { x: o.x, z: o.z, id: `fire${o.id}`, icon: 'fire', name: '모닥불' } : null;
/** Whether snow lies deep enough here to fill a bottle with by a fire. */
export const snowy = (land: Land, at: Spot) => land.climate(at.x, at.z).temp < SNOW.deep;

/** What this step asks for now. */
export function aimOf(step: string, a: Around, was = ''): Aim {
  const look = (parts: Parts): Aim | null => { const m = missing(a.bag, parts); return Object.keys(m).length ? { goal: source(a, (k) => k in m, was) } : null; }, rope = (parts: Parts) => (parts.rope ?? 0) > count(a.bag, 'rope');
  switch (step) {
    case 'sticks': return look(FIRST) ?? { goal: null };
    case 'axe': return look(made('axe')) ?? { goal: null, make: rope(made('axe')) ? 'rope' : 'axe' };
    case 'eat': return { goal: null, eat: true };
    case 'dog': return { goal: (a.bag.some((s) => s && DOG.likes[base(s.k)]) ? null : source(a, (k) => !!DOG.likes[base(k)], was)) ?? { x: a.dog.x, z: a.dog.z, id: 'dog', icon: 'dog', name: '갈대밭의 누군가' } };
    case 'drill': return !tool(a.bag, 'fire') ? look(made('drill')) ?? { goal: null, make: 'drill' } : look(BUILDS.fire!.in) ?? { goal: null, build: 'fire' };
    case 'fire': return (count(a.bag, 'fibre') ? null : look({ fibre: 1 })) ?? { goal: toFire(fires(a)) };
    case 'water': { const lit = fires(a, true); if (count(a.bag, 'water_d')) return { goal: toFire(lit ?? fires(a)) }; if (!count(a.bag, 'bottle')) return { goal: null }; return { goal: lit && snowy(a.land, lit) ? toFire(lit) : spring(a) }; }
    case 'sleep': return look(BUILDS.leanto!.in) ?? { goal: null, ...(rope(BUILDS.leanto!.in) ? { make: 'rope' } : { build: 'leanto' }) };
    default: return { goal: null };
  }
}

/** The way to a goal, sought only as far as the eye reaches and anew only when the walker has come along or strayed, for a search costs a few milliseconds. */
export class Lead {
  path: Spot[] = []; /** counts up with each new way */ n = 0; private to = ''; private from: Spot = { x: 0, z: 0 }; private end: Spot = { x: 0, z: 0 }; private at = -Infinity; private whole = false;
  clear() { if (!this.path.length && !this.to) return; this.path = []; this.to = ''; this.at = -Infinity; this.n++; }
  /** How far the walker is from the way. */
  private off(me: Spot) { let d = Infinity; for (let i = 1; i < this.path.length; i++) { const a = this.path[i - 1]!, b = this.path[i]!, x = b.x - a.x, z = b.z - a.z, t = Math.max(0, Math.min(1, ((me.x - a.x) * x + (me.z - a.z) * z) / (x * x + z * z || 1))); d = Math.min(d, Math.hypot(me.x - a.x - x * t, me.z - a.z - z * t)); } return d; }
  follow(me: Spot, goal: Goal, t: number, seek: (a: Spot, b: Spot) => Route): void {
    const moved = Math.hypot(goal.x - this.end.x, goal.z - this.end.z) > 1.5, same = goal.id === this.to && !moved; if (same && t - this.at < GUIDE.rest) return;
    if (same && Math.hypot(me.x - this.from.x, me.z - this.from.z) < (this.whole ? Infinity : GUIDE.again) && this.off(me) < GUIDE.strays) return;
    this.to = goal.id; this.end = { x: goal.x, z: goal.z }; this.from = { ...me }; this.at = t; this.n++; const far = Math.hypot(goal.x - me.x, goal.z - me.z); if (deepAt(me.x, me.z) !== deepAt(goal.x, goal.z) || far < GUIDE.near) { this.path = []; this.whole = true; return; }
    let r: Route = { path: [], whole: false }; for (let i = 0, d = GUIDE.reach; i < GUIDE.twice && !r.whole; i++, d *= 2) { const k = Math.min(1, d / far); r = seek(me, { x: me.x + (goal.x - me.x) * k, z: me.z + (goal.z - me.z) * k }); this.whole = r.whole && k === 1; if (k === 1) break; } this.path = [{ ...me }, ...r.path];
  }
}
/** Where the marks of a way lie: evenly from its end back to the walker, so they stay put while one walks. `short`: metres left free before the end. */
export function marks(path: readonly Spot[], gap: number, short: number, most: number): (Spot & { ry: number })[] {
  const out: (Spot & { ry: number })[] = []; let next = short, gone = 0; for (let i = path.length - 1; i > 0; i--) { const b = path[i]!, a = path[i - 1]!, l = Math.hypot(b.x - a.x, b.z - a.z); if (!l) continue; for (; next <= gone + l; next += gap) { const k = (next - gone) / l; out.push({ x: b.x + (a.x - b.x) * k, z: b.z + (a.z - b.z) * k, ry: Math.atan2(b.x - a.x, b.z - a.z) }); } gone += l; } return out.slice(-most);
}
