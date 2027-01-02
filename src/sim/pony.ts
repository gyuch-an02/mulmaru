// The ponies of the reeds: shy, won over with apples and cabbages, then saddled and ridden, one to each.
// The page of the rider and the server move it by the same rule. Rules in design/gdd/pony.md.
import { puss } from './cats.ts';
import { count, make, take, weight, type Bag } from './bag.ts';
import { crew, place } from './canoe.ts';
import { MOBS, PEN, PONY, SLED, SPAWN, STOCK } from './data.ts';
import { deepAt } from './deep.ts';
import { noted } from './dex.ts';
import { CAVE, FIELDS, roomOf, SIZE, type Land } from './land.ts';
import { clamp, hash, lerp, rng } from './rng.ts';
import type { Command, MobAt, Obj, Player, World } from './sim.ts';
import { practise } from './skills.ts';
import { fresh, heads, leave, led } from './stock.ts';
import { trail } from './together.ts';
import { HUT, into, outOf, walk, type Spot } from './walk.ts';

/** How far a wild one is won: times it was fed, and the hour of the last. */
export interface Trust { n: number; at: number }
/** A pony under way. */
export interface Mount extends Spot { ry: number; v: number }
const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** The poses of a rider, by how the pony goes under them. */
export const SEATED = { idle: 'mount', walk: 'trot', run: 'gallop' } as const;

/** Whether a beast of this kind is ridden. */
export const steed = (k: string) => !!STOCK[k]?.steed;
/** Beasts that no blow, shot or trap harms: those that know people, and every pony. */
export const spared = (m: { k: string; tame?: unknown }) => !!m.tame || steed(m.k) || puss(m.k);
/** The pony somebody sits on. */
export const mountOf = (w: World, p: Player): MobAt | undefined => { const m = p.ride ? w.mobs.get(p.ride.id) : undefined; return m && steed(m.k) ? m : undefined; };
/** Where its rider is. */
export const saddleAt = (m: Spot & { ry: number }): Spot => outOf(m, 0, PONY.seat);
/** The baskets it carries. */
const baskets = (w: World, m: MobAt): Obj | undefined => w.objs.get(m.tame?.load ?? -1);
/** What the page has to know of a pony: how far it is won, whether it would eat now, what it wears, its baskets and what they weigh, the wind left in it, and whether it can gallop. */
export const kit = (w: World, m: MobAt) => { if (!steed(m.k)) return 0; const t = m.tame, b = baskets(w, m); return { won: t ? PONY.feeds : m.trust?.n ?? 0, full: !!m.trust && w.hour < m.trust.at + PONY.gap, saddle: !!t?.saddle, load: b?.id ?? 0, kg: b ? Math.round(weight(b.bag!)) : 0, wind: Math.round((t?.wind ?? 1) * 100) / 100, spent: !!t?.spent, /** the sled it draws, and the kilos on that */ sled: t?.sled ?? 0, drags: Math.round(weight(w.objs.get(t?.sled ?? -1)?.bag ?? [])) }; };
export type Kit = ReturnType<typeof kit>;

// ---- under the rider -----------------------------------------------------------------------------
/** Metres a second it goes: at a walk or a gallop, with `kg` in its baskets and, where it draws a sled, `drags` kilos on that. Before a sled it does not gallop. */
export const speedOf = (run: boolean, kg: number, drags?: number) => (run && drags === undefined ? PONY.gallop : PONY.trot) * (1 - PONY.laden * clamp(kg / PONY.load)) * (1 - (drags === undefined ? 0 : SLED.pony.laden * clamp(drags / SLED.load)));
/** The pony before a sled. */
export const drawing = (w: World, o: Obj) => [...w.mobs.values()].find((m) => m.tame?.sled === o.id);
/** Hitches the nearest saddled pony that stands by to a sled, or lets it out of the traces. */
export function hitch(w: World, p: Player, o: Obj) {
  const now = drawing(w, o); if (now) { now.tame!.sled = undefined; w.changed(o); w.emit(p.id, { e: 'snd', k: 'pick' }); return; } if (w.here().some((q) => q.holds === `o${o.id}`)) return w.no(p, 'held');
  const by = [...w.mobs.values()].filter((m) => m.tame && steed(m.k) && dist(m, o) < SLED.pony.reach && m.tame.pen === undefined && (!m.tame.by || m.tame.by === p.id) && !m.tame.sled).sort((a, b) => dist(a, o) - dist(b, o)), m = by.find((q) => q.tame!.saddle); if (!m) return w.no(p, by.length ? 'unsaddled' : 'nopony');
  if (crew(w, m.id).length) return w.no(p, 'ridden'); m.mode = 'idle'; m.next = w.clock + 6; w.start(p, 'tend', SLED.pony.secs, () => { if (w.objs.get(o.id) !== o || w.mobs.get(m.id) !== m || drawing(w, o) || !m.tame?.saddle || m.tame.sled || m.tame.pen !== undefined || dist(m, o) > SLED.pony.slips || w.here().some((q) => q.holds === `o${o.id}`)) return; m.tame.sled = o.id; w.did(p, 'hitched', 'sled'); });
}
/** The sled follows its pony, and the traces slip where it cannot. */
function drawn(w: World, m: MobAt) { const t = m.tame!, o = w.objs.get(t.sled ?? -1); if (!o || t.pen !== undefined || !t.saddle) { t.sled = undefined; return; } const at = `${m.x},${m.z}`, was = towed.get(m); towed.set(m, { at, x: m.x, z: m.z }); if (!was || was.at === at) return; trail(w, o, m, SLED.pony.rope, Math.hypot(m.x - was.x, m.z - was.z)); if (dist(m, o) < SLED.pony.slips) return; t.sled = undefined; for (const q of [...crew(w, m.id), w.players.get(t.by ?? '')]) if (q) w.no(q, 'slipped'); w.changed(o); }
/** Where each pony before a sled was at the last look. */
const towed = new WeakMap<MobAt, Spot & { at: string }>();
/** Whether a place lies in a house or a cave, where no pony goes. */
function indoors(land: Land, objs: Iterable<Obj>, p: Spot): boolean {
  const lies = (o: Spot & { ry: number }, a: number, b: number) => { const q = into(o, p); return Math.abs(q.x) < a && Math.abs(q.z) < b; };
  for (const q of land.places) if ((roomOf(q.kind) && lies(q, roomOf(q.kind)!.w, roomOf(q.kind)!.d)) || (q.kind === 'cave' && lies(q, CAVE.w + 0.5, CAVE.d + 0.5))) return true;
  for (const o of objs) if (o.k === 'hut' && lies(o, HUT.w, HUT.d)) return true; return false;
}
/** Rides for `dt` seconds towards `to`, a way to go, or lets it stand. It turns first and goes as far as it looks that way. Returns why it stopped, if something held it. */
export function trot(land: Land, objs: Iterable<Obj>, gone: { has(id: string): boolean }, h: Mount, to: Spot | null, top: number, sea: number, dt: number): 'steep' | 'deep' | null {
  let want = 0; if (to) { const a = Math.atan2(to.x, to.z) - h.ry, off = Math.atan2(Math.sin(a), Math.cos(a)), most = lerp(PONY.turn[0]!, PONY.turn[1]!, clamp(h.v / PONY.gallop)) * dt; h.ry += clamp(off * Math.min(1, dt * 8), -most, most); want = top * Math.max(0, Math.cos(off)); }
  h.v += (want - h.v) * Math.min(1, dt * (want > h.v ? PONY.gains : PONY.slows)); if (!to && h.v < 0.15) h.v = 0; if (h.v <= 0) return null;
  const list = [...objs], far = h.v * dt, q = walk(land, list, gone, h, Math.sin(h.ry) * far, Math.cos(h.ry) * far, false, PONY.body), went = Math.hypot(q.x - h.x, q.z - h.z);
  const wet = land.depth(q.x, q.z, sea); if ((wet > PONY.wades && wet > land.depth(h.x, h.z, sea)) || (indoors(land, list, q) && !indoors(land, list, h))) { h.v = 0; return wet > PONY.wades ? 'deep' : null; }
  h.x = q.x; h.z = q.z; if (went < far * 0.5) { const l = 0.6, up = (land.at(h.x + Math.sin(h.ry) * l, h.z + Math.cos(h.ry) * l) - land.at(h.x, h.z)) / l; h.v = Math.min(h.v, went / dt + 0.6); return up > 0.9 ? 'steep' : null; } return null;
}
/** Gets on: one rider to a pony. */
export function mount(w: World, p: Player, m: MobAt) {
  const t = m.tame; if (p.ride || !t) return; if (!t.saddle) return w.no(p, 'bare'); if (t.by && t.by !== p.id) return w.no(p, 'held'); if (led(w, p.id).some((q) => q !== m)) return w.no(p, 'led');
  const on = crew(w, m.id)[0]; if (on?.on) return w.no(p, 'ridden'); /* whoever left the game makes room */ if (on) dismount(w, on);
  const pen = t.pen === undefined ? undefined : w.objs.get(t.pen); if (pen) { Object.assign(m, outOf(pen, 0, PEN.r + 1.2)); m.ry = pen.ry; } t.by = t.pen = undefined; m.mode = 'idle';
  p.ride = { id: m.id, seat: 0 }; p.ry = m.ry; p.pose = SEATED.idle; p.open = null; place(p, saddleAt(m)); w.emit(null, { e: 'snd', k: 'snort', x: m.x, z: m.z });
}
/** Gets off at its side, where there is room. */
export function dismount(w: World, p: Player) {
  const m = mountOf(w, p); p.ride = null; p.busy = null; p.pose = 'idle'; if (!m) return; let at: Spot = m;
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) { const q = walk(w.land, w.objs.values(), w.gone, m, Math.sin(m.ry + a) * 0.95, Math.cos(m.ry + a) * 0.95, false); if (dist(q, m) > dist(at, m) + 0.1) at = q; if (dist(at, m) > 0.8) break; }
  p.x = at.x; p.z = at.z; leave(m); w.emit(p.id, { e: 'put', x: p.x, z: p.z });
}
/** What cannot be done from its back. Bow, gun and stone work, for it stands while one aims. */
export function groundOnly(w: World, p: Player, m: Command): boolean {
  if (m.c === 'hit') { const s = w.held(p), kind = s?.it.tool?.kind; return !(kind === 'bow' || kind === 'gun' || s?.s.k === 'stone'); }
  return ['roll', 'grab', 'build', 'shift', 'lead', 'prop', 'pull', 'dog', 'beast', 'fish', 'fill', 'sip', 'boil'].includes(m.c) || (m.c === 'obj' && m.id !== mountOf(w, p)?.tame?.load);
}
/** A word from the page of a rider: they bring it along. */
export function rideTo(w: World, p: Player, m: Command) {
  const b = mountOf(w, p)!, x = Number(m.x), z = Number(m.z), ry = Number(m.ry), way = Number(m.way); if (!Number.isFinite(ry)) return; p.ry = ry; p.aim = m.aim === true; p.pose = SEATED[b.mode as 'idle'] ?? SEATED.idle;
  if (m.way === undefined || ![x, z, way].every(Number.isFinite)) return; const gone = Math.hypot(x - b.x, z - b.z);
  if (gone > 4 || Math.abs(x) > SIZE / 2 - 30 || Math.abs(z) > SIZE / 2 - 30 || deepAt(x, z) || w.land.depth(x, z, w.sea) > PONY.wades + 0.5) { w.emit(p.id, { e: 'put', x: p.x, z: p.z }); return; }
  b.x = b.tx = x; b.z = b.tz = z; b.ry = way; b.mode = m.pose === SEATED.run && !b.tame!.spent ? 'run' : m.pose === SEATED.idle ? 'idle' : 'walk';
  p.pose = SEATED[b.mode as 'idle']; place(p, saddleAt(b));
}

// ---- by itself ------------------------------------------------------------------------------------
/** Runs from a beast of prey: into the nearest pen with room if it knows people, else away. Returns its pace, or null when all is quiet. */
function bolt(w: World, m: MobAt): number | null {
  let foe: MobAt | undefined, d = PONY.fears; for (const q of w.mobs.values()) if (MOBS[q.k]!.hurt && MOBS[q.k]!.mind !== 'prey') { const e = dist(q, m); if (e < d) { d = e; foe = q; } } if (!foe) return null;
  m.mode = 'run'; m.next = w.clock + 2; if (m.tame) { let pen: Obj | undefined, far = PONY.pen; for (const o of w.objs.values()) if (o.k === 'pen') { const e = dist(o, m); if (e < far && heads(w, o).length < PEN.heads) { far = e; pen = o; } }
    if (pen) { if (far < PEN.r + 1.6) { m.tame.pen = pen.id; m.x = m.tx = pen.x; m.z = m.tz = pen.z; m.mode = 'idle'; w.changed(pen); return 0; } m.tx = pen.x; m.tz = pen.z; return MOBS[m.k]!.run; } }
  const a = Math.atan2(m.x - foe.x, m.z - foe.z); m.tx = m.x + Math.sin(a) * 30; m.tz = m.z + Math.cos(a) * 30; return MOBS[m.k]!.run;
}
/** Which way one that knows people goes when nobody leads it and it is in no pen: null for its own idle grazing. */
export const loose = (w: World, m: MobAt): number | null => (crew(w, m.id).length ? 0 : m.tame!.by || m.tame!.pen !== undefined ? null : bolt(w, m));
/** The reeds nearest to a place. */
const reeds = (p: Spot) => FIELDS.reduce((b, c) => (Math.hypot(c[0] - p.x, c[1] - p.z) < Math.hypot(b[0] - p.x, b[1] - p.z) ? c : b));
/** The reeds where each coat lives: one to a field, dealt out anew on every island. */
export const ranges = (seed: number): Map<string, (typeof FIELDS)[number]> => { const at = FIELDS.map((f, i) => [hash(seed, i, 131), f] as const).sort((a, b) => a[0] - b[0]); return new Map(Object.keys(STOCK).filter(steed).map((k, i) => [k, at[i % at.length]![1]])); };
/** Which way a wild one goes. It lets those near who creep or stand still, and keeps to its reeds. Returns its pace. */
export function roam(w: World, m: MobAt): number {
  const d = MOBS[m.k]!, fled = bolt(w, m); if (fled !== null) return fled; const [fx, fz] = reeds(m), calm = lerp(1, PONY.won, (m.trust?.n ?? 0) / PONY.feeds);
  for (const p of w.here()) { const fast = p.pose === 'run' || p.pose === 'gallop', far = (fast ? PONY.shy.run : p.pose === 'walk' || p.pose === 'trot' ? PONY.shy.walk : 0) * calm; if (dist(p, m) >= far) continue; const a = Math.atan2(m.x - p.x, m.z - p.z) + (w.rand() - 0.5) * 0.6; if (m.mode !== 'run') w.emit(null, { e: 'snd', k: 'whinny', x: m.x, z: m.z }); m.tx = m.x + Math.sin(a) * 32; m.tz = m.z + Math.cos(a) * 32; m.mode = 'run'; m.next = w.clock + 3.5; return d.run; }
  if (w.clock > m.next) {
    if (m.mode === 'idle' && w.rand() < 0.6) { const home = w.land.fieldAt(m.x, m.z) > 0.25; let at: Spot | null = null; for (let i = 0; i < 6 && home && !at; i++) { const a = w.rand() * 6.283, l = 4 + w.rand() * 10, q = { x: m.x + Math.sin(a) * l, z: m.z + Math.cos(a) * l }; if (w.land.fieldAt(q.x, q.z) > 0.25) at = q; }
      const a = Math.atan2(fx - m.x, fz - m.z) + (w.rand() - 0.5); at ??= { x: m.x + Math.sin(a) * 18, z: m.z + Math.cos(a) * 18 }; m.tx = at.x; m.tz = at.z; m.mode = 'walk'; m.next = w.clock + 6 + w.rand() * 8; }
    else { m.mode = 'idle'; m.next = w.clock + 5 + w.rand() * 12; }
  }
  return m.mode === 'run' ? d.run : m.mode === 'walk' ? d.walk : 0;
}
/** Puts one of each coat that is nowhere on the island yet into its reeds, out of everybody's sight. One that nobody has fed and that was driven far from its reeds is back there once nobody looks. */
export function flock(w: World) {
  const all = [...w.mobs.values()];
  for (const [k, home] of ranges(w.seed)) { const [fx, fz, fr] = home, one = all.find((m) => m.k === k); if (one && (one.tame || one.trust || dist(one, { x: fx, z: fz }) < fr * 1.5 || w.here().some((p) => dist(p, one) < SPAWN.near))) continue; const r = rng(hash(w.seed, Math.floor(w.hour * 4), k.length, 97)); for (let i = 0; i < 200; i++) { const a = r() * 6.283, l = Math.sqrt(r()) * fr * 0.7, x = fx + Math.sin(a) * l, z = fz + Math.cos(a) * l; if (w.land.fieldAt(x, z) < 0.4 || w.land.slope(x, z) > 0.4 || w.land.propsNear(x, z, 1.8).length || w.land.lakeAt(x, z, 3) || w.here().some((p) => dist(p, { x, z }) < SPAWN.near)) continue; if (one) w.mobs.delete(one.id); w.addMob(k, x, z); break; } }
}
/** What `dt` seconds do to the wind of every pony that knows people; its baskets go where it goes. */
export function pant(w: World, dt: number) {
  for (const m of w.mobs.values()) { const t = m.tame; if (!t || !steed(m.k)) continue; const b = baskets(w, m); if (b) { b.x = m.x; b.z = m.z; } else t.load = undefined; if (t.sled) drawn(w, m);
    if (m.mode === 'run' && t.sled && crew(w, m.id).length) m.mode = 'walk'; const run = m.mode === 'run' && crew(w, m.id).length > 0; t.wind = clamp((t.wind ?? 1) + (run ? -dt / PONY.wind : dt / (m.mode === 'idle' ? PONY.rests.stand : PONY.rests.walk))); if (t.wind <= 0) { t.spent = true; if (run) m.mode = 'walk'; } else if (t.wind >= PONY.again) t.spent = undefined; }
}

// ---- one player's hands ----------------------------------------------------------------------------
/** Feeding a wild one, and saddle and baskets on one that knows people. Returns whether that was what was asked. */
export function groom(w: World, p: Player, m: MobAt, how: string, k: string): boolean {
  const t = m.tame, here = () => w.mobs.get(m.id) === m && dist(m, p) < PEN.reach + 1.5, still = () => { m.mode = 'idle'; m.next = w.clock + 6; };
  if (how === 'feed' && !t) {
    const eats = () => PONY.likes.includes(k) && count(p.bag, k) > 0, full = () => !!m.trust && w.hour < m.trust.at + PONY.gap; if (!eats()) return w.no(p, 'treat'), true; if (full()) return w.no(p, 'nibbled'), true; still();
    w.start(p, 'feed', 2, () => { if (!here() || m.tame || full() || !eats()) return; take(p.bag, k, 1); noted(w, p, m.k, undefined, 0); practise(w, p, 'farm', 3); still(); const n = (m.trust?.n ?? 0) + 1; if (n < PONY.feeds) { m.trust = { n, at: w.hour }; w.emit(null, { e: 'snd', k: 'nicker', x: m.x, z: m.z }); return w.did(p, 'won', m.k, { h: PONY.feeds - n }); } m.trust = undefined; m.tame = fresh(m); w.emit(null, { e: 'snd', k: 'whinny', x: m.x, z: m.z }); w.did(p, 'befriended', m.k); }, true, undefined, k); return true;
  }
  if (!t) return how === 'feed'; if (how === 'ride') return mount(w, p, m), true; if (!['saddle', 'baskets', 'strip'].includes(how)) return false;
  if (crew(w, m.id).length) return w.no(p, 'ridden'), true; const b = baskets(w, m);
  if (how === 'saddle' && !t.saddle) { if (!count(p.bag, 'saddle')) return w.no(p, 'item', 'saddle'), true; still(); w.start(p, 'tend', PONY.secs.saddle, () => { if (!here() || t.saddle || !take(p.bag, 'saddle', 1)) return; t.saddle = true; w.did(p, 'saddled', 'saddle'); }); }
  else if (how === 'baskets' && t.saddle && !b) { if (!count(p.bag, 'panniers')) return w.no(p, 'item', 'panniers'), true; still(); w.start(p, 'tend', PONY.secs.baskets, () => { if (!here() || !t.saddle || baskets(w, m) || !take(p.bag, 'panniers', 1)) return; t.load = w.put({ k: 'panniers', x: m.x, z: m.z, ry: 0, by: p.id, bag: Array(PONY.slots).fill(null) as Bag }).id; }); }
  else if (how === 'strip' && t.saddle) { t.sled = undefined; if (b?.bag!.some(Boolean)) return w.no(p, 'inside'), true; still(); w.start(p, 'tend', PONY.secs.baskets, () => { const q = baskets(w, m); if (!here() || !t.saddle || q?.bag!.some(Boolean) || crew(w, m.id).length) return; if (q) { w.remove(q.id); t.load = undefined; return w.give(p, [make('panniers', 1, w.hour)]); } t.saddle = undefined; w.give(p, [make('saddle', 1, w.hour)]); }); }
  return true;
}
/** The kilos that baskets and sleds bear. */
export const bears = (k: string) => (k === 'panniers' ? PONY.load : k === 'sled' ? SLED.load : Infinity);
/** How many of a thing still go into baskets that hold so many kilos. */
export const fitsLoad = (o: Obj, s: { k: string; v?: number }) => (bears(o.k) < Infinity ? Math.max(0, Math.floor((bears(o.k) - weight(o.bag!)) / Math.max(0.001, weight([{ ...s, n: 1 }])) + 1e-6)) : Infinity);
/** Where the ponies that know people are, for the map: kind, place, and whether somebody sits on it. */
export const friends = (w: World) => [...w.mobs.values()].filter((m) => m.tame && steed(m.k)).map((m) => [m.id, m.k, Math.round(m.x), Math.round(m.z)] as const);
