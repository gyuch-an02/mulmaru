// Diving for what clings to the rocks under the sea: mussels, turban shells, urchins, sea cucumbers, sea squirts, abalones and an octopus now and then. Rules in design/gdd/sea-diving.md.
import { fits, make, type Stack } from './bag.ts';
import { DIVE, FISH, SEASON } from './data.ts';
import { deepAt } from './deep.ts';
import { noted } from './dex.ts';
import { bottom } from './flats.ts';
import { SIZE, type Land } from './land.ts';
import { sleeve } from './mix.ts';
import { hash, lerp, rng } from './rng.ts';
import type { Obj, Player, World } from './sim.ts';
import { practise, quick } from './skills.ts';
import { daylight, seasonAt, winter } from './weather.ts';

const D = DIVE, /** sleeves for the wrists keep no spine out */ bare = (p: Player) => !p.wear.hands || sleeve(p.wear.hands.k);
/** One creature on a rock. `id` goes into `World.gone` while the rock is bare of it. */
export interface Clinger { id: string; k: string; x: number; z: number; /** anemones sit beside it */ nettle?: true }
/** A heap of rock under the sea and what clings to it; `y` is the height of the bottom there. */
export interface Reef { id: string; x: number; z: number; y: number; holds: Clinger[] }
/** Somebody under water: at which reef, how deep below the surface, which way they go, and what they work at with the seconds left. */
export interface Dive { reef: string; y: number; way: 'down' | 'at' | 'up'; of?: string; left: number; spent?: boolean }

const laid = new Map<string, Reef[]>();
/** Every reef of an island: a pure function of its seed and lay, so that nothing of it has to be saved. */
export function reefs(land: Land): Reef[] {
  const key = `${land.seed}.${land.lay}`, had = laid.get(key); if (had) return had; const out: Reef[] = [], tries = new Map<string, { x: number; z: number; ry: number }[]>();
  for (const s of land.shore) { const isle = land.isleAt(s.x, s.z), at = isle?.id ?? 'main'; if (D.bare.includes(at) || D.bare.includes(land.regionAt(s.x, s.z).id)) continue; const l = tries.get(at); if (l) l.push(s); else tries.set(at, [s]); }
  for (const [at, shore] of tries) {
    const own = D.grounds[at] ?? D.grounds.isle!, [least, to] = own.deep ?? D.deep, r = rng(hash(land.seed, shore.length, Math.round(shore[0]!.x), 611)), from = out.length;
    for (let i = 0; i < own.many * 30 && out.length - from < own.many; i++) {
      const c = bottom(land, shore[Math.floor(r() * shore.length)]!, -lerp(least, to, r()), D.steep); if (!c || deepAt(c.x, c.z) || land.lakeAt(c.x, c.z, 4) || Math.abs(c.x) > SIZE / 2 - 60 || Math.abs(c.z) > SIZE / 2 - 60) continue;
      const y = land.at(c.x, c.z); if (-y < least - 0.1 || -y > to + 0.3 || out.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < D.apart)) continue;
      const id = `dive_${at}${out.length - from}`, n = own.holds[0] + Math.floor(r() * (own.holds[1] - own.holds[0] + 1)), may = Object.entries(D.of).filter(([, o]) => o.often && -y >= o.deep[0] && -y <= o.deep[1]).map(([k, o]): [string, number] => [k, o.often * (own.more?.[k] ?? 1)]), sum = may.reduce((s, o) => s + o[1], 0); if (!sum) continue;
      const turn = r() * 6.283, holds = Array.from({ length: n }, (_, j): Clinger => { let q = r() * sum; const k = (may.find((o) => (q -= o[1]) <= 0) ?? may[0]!)[0], a = turn + j * 2.4, d = D.wide * Math.sqrt((j + 0.5) / n); return { id: `${id}.${j}`, k, x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d, ...(k === 'jeonbok' && r() < D.nettle.often ? { nettle: true as const } : {}) }; });
      if (-y >= D.of.muneo!.deep[0] && r() < D.den.often) { const a = r() * 6.283; holds.push({ id: `${id}.o`, k: 'muneo', x: c.x + Math.cos(a) * D.den.at, z: c.z + Math.sin(a) * D.den.at }); }
      out.push({ id, ...c, y, holds });
    }
  }
  laid.set(key, out); return out;
}
/** Whether this kind is on the rocks in the season of this hour. */
export const sits = (k: string, hour: number) => { const s = D.of[k]!.in; return !s || s.includes(seasonAt(hour).k); };
/** What still clings to a reef. */
export const left = (gone: { has(id: string): boolean }, o: Reef, hour: number) => o.holds.filter((c) => !gone.has(c.id) && sits(c.k, hour));
/** The nearest reef within reach of somebody in the water, bare or not. */
export function reefAt(land: Land, p: { x: number; z: number }, far = D.reach): Reef | null { let best: Reef | null = null, near = far; for (const o of reefs(land)) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < near) { near = d; best = o; } } return best; }
/** What hides the bottom of the sea from above, or nothing. */
export const murk = (hour: number, wind: number): 'dark' | 'rough' | null => (daylight(hour) < D.light ? 'dark' : wind > D.wind ? 'rough' : null);
/** The net and float somebody has within reach of `far` metres. */
export const floatNear = (w: World, p: { x: number; z: number }, far: number) => { let best: Obj | null = null, near = far; for (const o of w.objs.values()) if (o.k === 'tewak') { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < near) { near = d; best = o; } } return best; };
/** Share of the breath that comes back in deep water: all of it only to those who hold on to a float. */
export const rests = (w: World, p: Player, depth: number) => (depth <= D.stands || p.ride || floatNear(w, p, D.float.hold) ? 1 : D.afloat);

/** Goes under at the reef below, or comes up again. */
export function dive(w: World, p: Player, on: boolean) {
  if (!on) { if (p.dive) p.dive.way = 'up'; return; } if (p.dive) { /* pressed again on the way up */ if (p.dive.way === 'up' && !p.dive.spent && p.breath > 0) p.dive.way = 'down'; return; }
  if (p.ride) return w.no(p, 'aboard'); const o = reefAt(w.land, p); if (!o) return; const why = murk(w.hour, w.sky.wind); if (why) return w.no(p, `sea_${why}`);
  if (!left(w.gone, o, w.hour).length) return w.no(p, 'sea_bare'); if (w.sea - o.y > D.stands && p.breath < D.least) return w.no(p, 'breath');
  p.dive = { reef: o.id, y: 0, way: 'down', left: 0 }; w.emit(null, { e: 'dive', id: p.id, on: true });
}
/** The seconds a creature takes to come off the rock. */
export const takes = (p: Player, k: string) => { const o = D.of[k]!; return (pry(p) ? o.pried ?? o.secs : o.secs) * quick(p, 'forage'); };
/** The iron that prises shells off. */
export const pry = (p: { bag: (Stack | null)[] }): Stack | null => p.bag.find((s) => s?.k === 'bitchang') ?? null;
/** What was caught goes into the net that floats near by, and into the pack only when there is none or it is full. */
function keepIn(w: World, p: Player, s: Stack) { const o = floatNear(w, p, D.float.net); if (o?.bag && fits(o.bag.map((q) => q && { ...q }), [s], w.hour)) { fits(o.bag, [s], w.hour); if (!p.seen.includes(s.k)) p.seen.push(s.k); w.changed(o); w.emit(p.id, { e: 'got', items: [[s.k, s.n]], net: true }); } else w.give(p, [s]); }
/** What somebody had in hand when they let go: an octopus is gone for some days, the rest stays where it is. */
function slips(w: World, p: Player, o: Reef | undefined, d: Dive) { const c = o?.holds.find((q) => q.id === d.of), long = c && D.of[c.k]!.flees; d.of = undefined; if (!c || !long) return; w.gone.set(c.id, w.hour + long); w.emit(null, { e: 'cut', id: c.id }); w.emit(null, { e: 'fled', by: p.id, id: c.id, x: c.x, z: c.z }); }
/** One step of a dive. */
export function plunge(w: World, p: Player, dt: number) {
  const d = p.dive; if (!d) return; const o = reefs(w.land).find((q) => q.id === d.reef), up = () => { slips(w, p, o, d); p.dive = undefined; w.emit(null, { e: 'dive', id: p.id, on: false }); }; if (!o || p.down || p.asleep) return up();
  const deep = Math.max(0, w.sea - o.y), under = deep > D.stands; if (under) { p.breath = Math.max(0, p.breath - D.breath * dt); p.spent = w.clock; }
  if (!p.breath && !d.spent) { d.spent = true; d.way = 'up'; /* it hurts, but never kills */ p.body.hp = Math.max(Math.min(p.body.hp, 1), p.body.hp - D.hurts); w.emit(p.id, { e: 'gasped' }); }
  if (d.way === 'up') { slips(w, p, o, d); d.y = Math.max(0, d.y - dt * D.rises); if (!d.y) up(); return; }
  if (d.way === 'down') { d.y = under ? Math.min(deep, d.y + dt * D.sinks) : deep; if (d.y >= deep) d.way = 'at'; return; } d.y = deep;
  const l = left(w.gone, o, w.hour); let c = l.find((q) => q.id === d.of); if (!c) { /* nobody takes what a friend has in hand */ const held = new Set(w.here().filter((q) => q !== p).map((q) => q.dive?.of)); c = l.filter((q) => !held.has(q.id)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!c) { d.way = 'up'; return; } d.of = c.id; d.left = takes(p, c.k); }
  d.left -= dt; if (d.left > 0) return; d.of = undefined; const of = D.of[c.k]!, iron = of.pried ? pry(p) : null, [a, b] = FISH[c.k]!.cm; w.gone.set(c.id, w.hour + of.regrow * (1 + winter(w.hour) * SEASON.regrow)); w.emit(null, { e: 'cut', id: c.id });
  if (iron) w.wearDown(p, iron); if (of.pricks && bare(p) && w.rand() < of.pricks) { w.sore(p, 'armR', D.prick); w.emit(p.id, { e: 'pricked' }); }
  if (c.nettle && bare(p)) { w.sore(p, 'armR', D.nettle.stings); w.emit(p.id, { e: 'stung' }); }
  const [few, many] = of.bunch ?? [1, 1], n = few + Math.floor(w.rand() * (many - few + 1) * 0.999);
  noted(w, p, c.k, Math.round(a + (b - a) * w.rand() ** 1.8), n); practise(w, p, 'forage', of.learns); w.tally(p, 'dive'); keepIn(w, p, make(c.k, n, w.hour));
}
/** Takes the float out of the water with all that is in its net, if the pack has room. */
export function takeUp(w: World, p: Player, o: Obj) {
  const all = () => [...(o.bag?.filter((s): s is Stack => !!s) ?? []), make('tewak', 1, w.hour)];
  return w.start(p, 'pick', D.float.secs, () => { if (w.objs.get(o.id) !== o) return; if (!fits(p.bag.map((s) => s && { ...s }), all().map((s) => ({ ...s })), w.hour)) return w.no(p, 'full'); const l = all(); w.remove(o.id); w.give(p, l); });
}
