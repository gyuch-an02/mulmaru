// What friends do for and with each other: tending, feeding, dragging, lifting, pulling up, driving game, sitting by a fire.
// Everything here can be done without, and all of it is far better with two. Rules in design/gdd/co-op.md.
import { count, take, weight } from './bag.ts';
import { BONDS, CANOE, HUNT, ITEMS, MOBS, REACH, SLED, SNOW, TOGETHER } from './data.ts';
import type { Land } from './land.ts';
import type { Item } from './data.ts';
import { absorbed, prowls } from './reading.ts';
import { clamp, lerp } from './rng.ts';
import { burden, carry, heft, practise } from './skills.ts';
import type { Command, MobAt, Obj, Player, World } from './sim.ts';
import { barred, walk } from './walk.ts';

type Spot = { x: number; z: number };
const T = TOGETHER, /** a canoe is held by its ends */ LONG = { one: 0, two: 0 }, longer = (o?: { k: string }) => (o?.k === 'canoe' ? CANOE.longer : o?.k === 'sled' ? SLED.longer : LONG), dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** What two people have done together, by kind. The names are in BONDS. */
export type Bond = Record<string, number>;
const pairOf = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const bondOf = (w: World, a: string, b: string): Bond => w.bonds[pairOf(a, b)] ?? {};
/** Adds to what two people have done together, and tells both of a first time. */
export function bond(w: World, p: Player, q: Player, k: string, n = 1) {
  if (p === q) return; const all = (w.bonds[pairOf(p.id, q.id)] ??= {}), was = all[k] ?? 0; all[k] = was + n; if (was < BONDS[k]!.from && all[k]! >= BONDS[k]!.from) for (const [a, b] of [[p, q], [q, p]] as const) w.emit(a.id, { e: 'bond', k, with: b.name });
}

// ---- carrying --------------------------------------------------------------------------------------
/** Whether a thing is too heavy for a pack and has to be dragged or carried by two. */
export const bulky = (o: Pick<Obj, 'k' | 'v'>) => o.k === 'trunk' || o.k === 'canoe' || o.k === 'sled' || (o.k === 'corpse' && MOBS[o.v!]!.size >= HUNT.whole);
/** Why a friend does not take this food or drink from another's hand: asleep, full, or not thirsty. Empty when they do. */
export const refuses = (it: Item, q: { asleep: boolean; food: number; water: number; wounds: string[] }): '' | 'asleep' | 'full' | 'quenched' => { const { food = 0, water = 0 } = it.eat ?? {}; return q.asleep ? 'asleep' : (food > 0 && q.food <= T.full) || (water > 0 && q.water <= T.full) || it.cures?.some((c) => q.wounds.includes(c)) ? '' : food > 0 ? 'full' : 'quenched'; };
/** Everyone whose hands are on this: a person's id, or `o` and the number of a thing. */
export const hands = (w: World, what: string) => w.here().filter((p) => p.holds === what);
const thingOf = (w: World, what: string) => (what[0] === 'o' ? w.objs.get(Number(what.slice(1))) : undefined);
/** What a sled leaves of the pace of those who draw it: the heavier the less, and next to nothing is lost on snow. */
const glides = (w: World, o: Obj, n: number) => { const [from, to] = n > 1 ? SLED.two : SLED.one, v = lerp(from, to, clamp(weight(o.bag ?? []) / SLED.load)); return w.land.climate(o.x, o.z).temp < SNOW.deep ? Math.max(v, SLED.snow) : v; };
/** What the load in one's hands leaves of the pace. */
export const dragOf = (w: World, p: Player) => (!p.holds ? 1 : thingOf(w, p.holds)?.k === 'sled' ? glides(w, thingOf(w, p.holds)!, hands(w, p.holds).length) : thingOf(w, p.holds) ? (hands(w, p.holds).length > 1 ? T.load.two : T.load.one) : T.load.friend);
/** One person has a trunk by the end nearer to them: `ry` points along it to that end. */
const nearEnd = (o: Obj, p: Spot) => { if ((o.k === 'trunk' || o.k === 'canoe') && Math.sin(o.ry) * (p.x - o.x) + Math.cos(o.ry) * (p.z - o.z) < 0) o.ry += o.ry > 0 ? -Math.PI : Math.PI; };
/** Takes hold of someone fallen, a trunk or a large carcass. */
export function grab(w: World, p: Player, m: Command) {
  if (p.holds) return; const what = String(m.id), o = thingOf(w, what), q = o ? undefined : w.players.get(what), at = o ?? q; if (!at || (o ? !bulky(o) : !q!.on || !q!.down) || dist(at, p) > REACH + (o?.k === 'trunk' ? T.load.half : o?.k === 'canoe' ? CANOE.hull : o?.k === 'sled' ? 1 : 0.5) || barred(w.land, w.objs.values(), p, at)) return;
  if (o?.k === 'canoe' && [...w.players.values()].some((r) => r.ride?.id === o.id)) return w.no(p, 'manned'); if (hands(w, what).length >= (o ? 2 : 1)) return w.no(p, 'held'); if (o?.k === 'sled' && [...w.mobs.values()].some((b) => b.tame?.sled === o.id)) return w.no(p, 'hitched'); p.holds = what; if (o && hands(w, what).length < 2) nearEnd(o, p); w.emit(p.id, { e: 'snd', k: 'pick' });
}
/** Lets go. What was carried stays where it is. */
export function letGo(w: World, p: Player) { const o = thingOf(w, p.holds); p.holds = ''; if (o) w.changed(o); }
/** Lets go of what is gone, too far away or no longer needs carrying. */
export function checkHolds(w: World) {
  for (const p of w.here()) if (p.holds) { const o = thingOf(w, p.holds), q = o ? undefined : w.players.get(p.holds), at = o ?? q; if (!at || p.down || p.asleep || (q && (!q.down || !q.on)) || dist(at, p) > T.slack) letGo(w, p); }
}
/** Turns a load towards `to` by no more than its hands moved, so that it swings round and never flips. A trunk is the same either way when `ends` are held. */
const swing = (at: { ry: number }, to: number, gone: number, ends = false) => { let d = Math.atan2(Math.sin(to - at.ry), Math.cos(to - at.ry)); if (ends && Math.abs(d) > Math.PI / 2) d -= Math.sign(d) * Math.PI; const m = gone * T.load.swing, ry = at.ry + Math.max(-m, Math.min(m, d)); at.ry = Math.atan2(Math.sin(ry), Math.cos(ry)); };
/** Metres somebody is before the middle of a load, along the way it points. */
export const ahead = (o: Spot & { ry: number }, p: Spot) => (p.x - o.x) * Math.sin(o.ry) + (p.z - o.z) * Math.cos(o.ry);
/** Draws a sled after whoever is at the end of its traces, `rope` metres off. It neither climbs nor swims. */
export function trail(w: World, o: Obj, to: Spot, rope: number, gone: number) { const d = dist(o, to), far = d - rope; swing(o, Math.atan2(to.x - o.x, to.z - o.z), gone); if (far <= 0) return; const q = walk(w.land, w.objs.values(), w.gone, o, (to.x - o.x) / d * far, (to.z - o.z) / d * far, false); if (w.land.depth(q.x, q.z, w.sea) < SLED.wades) { o.x = q.x; o.z = q.z; } }
/** After a step of someone with full hands: one drags the load behind like something on a rope, two bear it between them. */
export function haul(w: World, p: Player, gone: number) {
  const o = thingOf(w, p.holds), q = o ? undefined : w.players.get(p.holds), at = o ?? q; if (!at) return; const team = hands(w, p.holds), mate = team.find((r) => r !== p);
  if (o && mate) { o.x = (p.x + mate.x) / 2; o.z = (p.z + mate.z) / 2; if (o.k === 'sled') { /* one draws before it, the other pushes behind */ const [a, b] = ahead(o, p) >= ahead(o, mate) ? [p, mate] : [mate, p], way = Math.atan2(a.x - b.x, a.z - b.z); swing(o, way, gone); o.x = b.x + Math.sin(way) * SLED.behind; o.z = b.z + Math.cos(way) * SLED.behind; } else swing(o, Math.atan2(p.x - mate.x, p.z - mate.z), gone, o.k === 'trunk' || o.k === 'canoe'); bond(w, p, mate, 'haul', gone / 2); w.tire(p, gone * T.load.tires * 0.3); return; }
  if (o?.k === 'sled') { trail(w, o, p, T.rope + SLED.longer.one, gone); return w.tire(p, gone * T.load.tires * (1 - dragOf(w, p))); }
  if (o) nearEnd(o, p); const d = dist(at, p), far = d - (q ? T.arms : T.rope + longer(o).one); swing(at, Math.atan2(p.x - at.x, p.z - at.z), gone); if (far > 0) { const to = walk(w.land, o?.k === 'canoe' ? [...w.objs.values()].filter((r) => r !== o) : w.objs.values(), w.gone, at, (p.x - at.x) / d * far, (p.z - at.z) / d * far, true); at.x = to.x; at.z = to.z; } w.tire(p, gone * T.load.tires); if (q) bond(w, p, q, 'drag', gone);
}
/** What is being carried now, for the page to move: number, place, way it points, how many hands. */
export function hauled(w: World): [number, number, number, number, number][] { const out = new Map<string, [number, number, number, number, number]>(), r = (v: number) => Math.round(v * 100) / 100; for (const p of w.here()) { const o = thingOf(w, p.holds); if (o) out.set(p.holds, [o.id, r(o.x), r(o.z), r(o.ry), (out.get(p.holds)?.[4] ?? 0) + 1]); } /* nobody's hands are on what a pony draws */ for (const m of w.mobs.values()) { const o = w.objs.get(m.tame?.sled ?? -1); if (o) out.set(`o${o.id}`, [o.id, r(o.x), r(o.z), r(o.ry), 0]); } return [...out.values()]; }

// ---- logs ------------------------------------------------------------------------------------------
const yard = (w: World, p: Spot) => [...w.objs.values()].filter((o) => o.k === 'trunk' && dist(o, p) < T.yard);
const sleds = (w: World, p: Spot) => [...w.objs.values()].filter((o) => o.k === 'sled' && dist(o, p) < T.yard);
/** Logs lying close enough to build with, those on a sled too. */
export const logsNear = (w: World, p: Spot) => yard(w, p).reduce((s, o) => s + (o.n ?? 0), 0) + sleds(w, p).reduce((s, o) => s + count(o.bag!, 'log'), 0);
/** Uses logs lying close by; returns how many are still wanting. */
export function takeLogs(w: World, p: Spot, n: number) { for (const o of yard(w, p)) { if (!n) break; const q = Math.min(n, o.n ?? 0); n -= q; o.n = (o.n ?? 0) - q; if (o.n) w.changed(o); else w.remove(o.id); } for (const o of sleds(w, p)) { const q = Math.min(n, count(o.bag!, 'log')); if (q) { take(o.bag!, 'log', q); n -= q; w.changed(o); } } return n; }
/** A felled tree whose logs would weigh its feller down stays on the ground in one piece. Returns what goes into the pack. */
export function leaveTrunk<S extends { k: string; n: number }>(w: World, p: Player, at: Spot, got: S[]): S[] {
  const log = got.find((s) => s.k === 'log'); if (!log || burden(p) + log.n * heft(p, 'log') <= carry(p).free) return got; const ry = Math.atan2(at.x - p.x, at.z - p.z), to = walk(w.land, w.objs.values(), w.gone, at, Math.sin(ry) * 1.95, Math.cos(ry) * 1.95, true); w.put({ k: 'trunk', x: to.x, z: to.z, ry, n: log.n, due: w.hour + T.lies }); w.did(p, 'trunk', 'log'); return got.filter((s) => s !== log);
}
/** Shoulders as many logs of a trunk as one can still carry. */
export function takeTrunk(w: World, p: Player, o: Obj) { const n = Math.min(o.n ?? 0, Math.floor((carry(p).max - burden(p)) / heft(p, 'log'))); if (n < 1) return w.no(p, 'load'); for (const q of hands(w, `o${o.id}`)) letGo(w, q); o.n! -= n; if (o.n) w.changed(o); else w.remove(o.id); w.give(p, [{ k: 'log', n }]); }

// ---- up a steep slope ------------------------------------------------------------------------------
/** Whether someone at `up` can pull a friend at `down` up a slope too steep to climb. A rope reaches farther. */
export function canPull(land: Land, up: Spot, down: Spot, rope: boolean): boolean {
  const d = dist(up, down), rise = land.at(up.x, up.z) - land.at(down.x, down.z); if (d > (rope ? T.pull.rope : T.pull.reach) || rise < T.pull.rise || rise > (rope ? T.pull.rope : T.pull.reach)) return false;
  const n = Math.max(2, Math.ceil(d / 0.4)); let last = land.at(down.x, down.z); for (let i = 1; i <= n; i++) { const y = land.at(down.x + (up.x - down.x) * i / n, down.z + (up.z - down.z) * i / n); if ((y - last) / (d / n) > T.pull.steep) return true; last = y; } return false;
}
/** Reaches down and pulls a friend up beside one. */
export function pull(w: World, p: Player, q: Player) {
  const can = () => q.on && !q.down && !q.asleep && !q.holds && canPull(w.land, p, q, p.bag.some((s) => s?.k === 'rope')); if (!can()) return w.no(p, 'away');
  w.start(p, 'pull', T.pull.secs, () => { if (!can()) return w.no(p, 'away'); const a = Math.atan2(q.x - p.x, q.z - p.z), to = walk(w.land, w.objs.values(), w.gone, p, Math.sin(a + 1.9) * 0.9, Math.cos(a + 1.9) * 0.9, false); q.x = to.x; q.z = to.z; q.busy = null; w.emit(null, { e: 'pulled', id: q.id, by: p.id, x: q.x, z: q.z }); bond(w, p, q, 'pull'); });
}

// ---- driving game ----------------------------------------------------------------------------------
/** A shout sends the timid running straight away from it, and lets hunters know where one is. */
export function shout(w: World, p: Player) {
  const S = T.shout; if (w.clock < p.cried + S.every) return; p.cried = w.clock; w.emit(null, { e: 'shout', id: p.id });
  for (const m of w.mobs.values()) { const d = MOBS[m.k]!, far = dist(m, p); if (d.lord || m.k === 'crab' || m.stun > w.clock) continue; if (d.mind === 'prey' || d.mind === 'thief') { if (far > S.scares) continue; const a = Math.atan2(m.x - p.x, m.z - p.z); m.tx = m.x + Math.sin(a) * S.runs; m.tz = m.z + Math.cos(a) * S.runs; m.mode = 'run'; m.next = w.clock + S.secs; flee(w, m, p); } else if (d.mind === 'hunter' && far < S.calls && !m.mad && m.mode !== 'run') { m.tx = p.x; m.tz = p.z; m.mode = 'walk'; m.next = w.clock + far; } }
}
/** Remembers who put a beast to flight. */
export function flee(w: World, m: MobAt, p: Player) { m.from = p.id; m.fled = w.clock; }
/** A beast in flight from one person hardly sees another who waits for it. */
export const blind = (w: World, m: MobAt, p: Player) => (m.from && m.from !== p.id && w.clock - (m.fled ?? -99) < T.drive.secs && p.pose !== 'run' ? T.drive.sees : 1);
/** The kill belongs to whoever drove the beast as well. */
export function driven(w: World, m: MobAt, p: Player) { const q = m.from && m.from !== p.id && w.clock - (m.fled ?? -99) < T.drive.secs ? w.players.get(m.from) : undefined; if (!q?.on) return; bond(w, p, q, 'drive'); practise(w, q, 'hunt', 2 + MOBS[m.k]!.size * 5); }

// ---- by the fire -----------------------------------------------------------------------------------
/** Someone has eaten: friends who ate at the same fire a moment ago make it a meal. */
export function meal(w: World, p: Player) {
  p.ate = w.clock; const f = w.fireNear(p.x, p.z, T.meal.near); if (!f) return; for (const q of w.here()) if (q !== p && !q.down && w.clock - q.ate < T.meal.secs && dist(q, f) < T.meal.near) { bond(w, p, q, 'meal'); for (const r of [p, q]) { const had = r.buffs.shared; r.buffs.shared = T.meal.hours; if (!had) w.emit(r.id, { e: 'buff', k: 'shared' }); } }
}
const rests = (p: Player) => p.asleep || p.pose === 'sit' || p.pose === 'idle';
/** Whether a friend sits or lies close enough to share warmth. */
export const huddled = (w: World, p: Player) => !p.down && rests(p) && w.here().some((q) => q !== p && !q.down && rests(q) && dist(p, q) < T.huddle.near);
/** Whether someone sits awake by a fire while a friend sleeps near it. */
export const watches = (w: World, p: Player) => !p.asleep && !p.down && p.pose === 'sit' && p.fire && w.here().some((q) => q.asleep && dist(p, q) < T.watch.near);
/** Whether a friend by the fire keeps watch over this sleeper. */
export const guarded = (w: World, p: Player) => p.asleep && w.here().some((q) => q !== p && watches(w, q) && dist(p, q) < T.watch.near);
/** How fast the hours go by when nobody has anything to do but sleep, read, listen or keep watch, as long as nothing prowls about. */
export function pass(w: World, all: number): number {
  const up = w.here().filter((p) => !p.down); if (!up.some((p) => p.asleep || absorbed(w, p))) return 1; if (up.every((p) => p.asleep)) return all;
  return up.every((p) => p.asleep || absorbed(w, p) || watches(w, p)) && !prowls(w, up, T.watch.alarm) ? T.watch.rate : 1;
}
/** Counts the hours of a watch for both. */
export function keepWatch(w: World, h: number) { for (const p of w.here()) if (watches(w, p)) for (const q of w.here()) if (q.asleep && dist(p, q) < T.watch.near) bond(w, p, q, 'watch', h); }
/** How someone raised comes round: better by a fire or under a roof. */
export const comesRound = (w: World, q: Player) => { const good = !!w.fireNear(q.x, q.z) || !!w.roofAt(q.x, q.z), r = good ? T.raise.safe : T.raise.open; q.body.hp = r.hp; q.body.warm = clamp(Math.max(q.body.warm, r.warm), 0, 100); };
