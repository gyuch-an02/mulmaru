// Goats and hens: won over with food, led home, and kept in a pen, where they give for as long as there is feed and water.
// They never die of want, they only stop giving. Rules in design/gdd/livestock.md.
import { count, make, pour, take, water } from './bag.ts';
import { CANOE, ITEMS, MOBS, PEN, SPAWN, STOCK } from './data.ts';
import { deepAt } from './deep.ts';
import { noted } from './dex.ts';
import { hauntOf } from './fallow.ts';
import { flock, groom, loose, steed } from './pony.ts';
import { hash, lerp, rng } from './rng.ts';
import type { Command, MobAt, Obj, Player, World } from './sim.ts';
import { practise } from './skills.ts';
import { outOf, type Spot } from './walk.ts';

/** What a beast that knows people carries with it. */
export interface Tame { /** who leads it, or the number of the pen it lives in */ by?: string; pen?: number; /** where it was left */ x: number; z: number; /** hours of good feeding since each thing was last taken */ milk: number; hair: number; egg: number; dung: number; /** the hour a young one is grown */ grown?: number; /** it sits in this canoe */ ride?: number; /** a pony's saddle, the number of its baskets, the wind left in it from 1 to 0, and whether it has run itself out */ saddle?: boolean; load?: number; /** the sled it draws */ sled?: number; wind?: number; spent?: boolean }
const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** The beasts of a pen. */
export const heads = (w: World, o: Obj) => [...w.mobs.values()].filter((m) => m.tame?.pen === o.id);
/** The beasts someone leads. */
export const led = (w: World, id: string) => [...w.mobs.values()].filter((m) => m.tame?.by === id);
/** The beasts that whoever sits in a canoe brings along. */
export const aboard = (w: World, id: number) => [...w.players.values()].filter((p) => p.ride?.id === id).flatMap((p) => led(w, p.id));
/** Whether a young one has still to grow. */
const young = (w: World, m: MobAt) => (m.tame?.grown ?? 0) > w.hour;
/** How large it is by now, next to a grown one. */
export const sizeOf = (w: World, m: MobAt) => (young(w, m) ? lerp(1, PEN.small, (m.tame!.grown! - w.hour) / PEN.grows) : 1);
/** What the page has to know of a beast that knows people: how large it is, whether it has milk and hair to give, who leads it, and its pen. */
export const shown = (w: World, m: MobAt) => { const S = STOCK[m.k], t = m.tame; return t && S ? { s: Math.round(sizeOf(w, m) * 100) / 100, milk: !!S.milk && t.milk >= S.milk.hours, hair: !!S.hair && t.hair >= S.hair.hours, by: t.by ?? '', pen: t.pen ?? 0, ride: t.ride ?? 0, /** its place in the canoe: alone in the middle, or on the left or the right */ side: t.ride && aboard(w, t.ride).length > 1 ? aboard(w, t.ride).indexOf(m) * 2 - 1 : 0 } : 0; };
/** The same, as the page gets it. */
export type Shown = ReturnType<typeof shown>;
/** What one that has just been won over knows. */
export const fresh = (at: Spot): Tame => ({ x: at.x, z: at.z, milk: 0, hair: 0, egg: 0, dung: 0 });

/** Lets a beast stay where it is. */
export function leave(m: MobAt) { const t = m.tame!; t.by = undefined; t.ride = undefined; t.x = m.x; t.z = m.z; m.tx = m.x; m.tz = m.z; m.mode = 'idle'; }
/** Which way a beast that knows people goes now. Returns its pace, or null for its own. */
export function ward(w: World, m: MobAt): number | null {
  const t = m.tame!, d = MOBS[m.k]!, p = t.by ? w.players.get(t.by) : undefined;
  if (t.by && (!p?.on || p.over || (!p.ride && dist(p, m) > PEN.lost))) { if (p) w.emit(p.id, { e: 'strayed', k: m.k }); leave(m); }
  if (t.by && p) {
    const all = led(w, p.id), i = all.indexOf(m), o = p.ride && w.objs.get(p.ride.id);
    if (o && t.ride === undefined && dist(o, m) > CANOE.calls) { w.emit(p.id, { e: 'strayed', k: m.k }); leave(m); return 0; }
    if (o) { const on = aboard(w, o.id), s = outOf(o, on.length > 1 ? (on.indexOf(m) - 0.5) * CANOE.apart : 0, CANOE.stock); t.ride = o.id; m.x = m.tx = s.x; m.z = m.tz = s.z; m.ry = o.ry; m.mode = 'idle'; return 0; }
    if (t.ride !== undefined) { t.ride = undefined; const s = outOf(p, 0.9 - i * 1.8, -0.5); if (w.land.depth(s.x, s.z, w.sea) < 0.7) { m.x = s.x; m.z = s.z; } else { m.x = p.x; m.z = p.z; } }
    const to = outOf(p, all.length > 1 ? (i - 0.5) * 1.1 : 0.35, -PEN.behind - d.size * 0.5), far = dist(to, m); m.tx = to.x; m.tz = to.z; m.mode = far < (m.mode === 'idle' ? 1.1 : 0.5) ? 'idle' : far > 3.4 ? 'run' : 'walk'; return m.mode === 'idle' ? 0 : Math.min(d.run, 0.8 + far * 1.6);
  }
  if (steed(m.k)) { const own = loose(w, m); if (own !== null) return own; }
  const o = t.pen === undefined ? undefined : w.objs.get(t.pen); if (t.pen !== undefined && !o) { t.pen = undefined; t.x = m.x; t.z = m.z; }
  const home = o ? outOf(o, 0, PEN.free[0]!) : t, r = o ? PEN.free[1]! : 6; if (o && dist(o, m) > PEN.r - 0.4 && m.mode === 'idle') m.next = 0;
  if (m.mode === 'run') m.mode = 'walk'; if (w.clock > m.next) { if (m.mode === 'idle' && w.rand() < 0.55) { const a = w.rand() * 6.283, l = Math.sqrt(w.rand()) * r; m.tx = home.x + Math.sin(a) * l; m.tz = home.z + Math.cos(a) * l; m.mode = 'walk'; } else m.mode = 'idle'; m.next = w.clock + 3 + w.rand() * 8; }
  return m.mode === 'walk' ? d.walk * 0.7 : 0;
}

/** Keeps wild goats and hens on their isle: all of them at first, and later one by one in the place of those led away. */
export function stray(w: World) {
  flock(w); const farm = w.land.places.find((q) => q.id === 'farm'), isle = w.land.isles.find((q) => q.id === 'fallow')!; if (!farm) return;
  for (const [k, S] of Object.entries(STOCK)) {
    if (S.steed) continue;
    const key = `wild:${k}`, first = w.lairs[key] === undefined, now = [...w.mobs.values()].filter((m) => m.k === k && !m.tame).length; if (now >= S.wild) continue; if (!first && w.hour < w.lairs[key]!) continue;
    const r = rng(hash(w.seed, Math.floor(w.hour * 4), k.length, 71)), at = hauntOf(w.land.lay, k); let left = first ? S.wild - now : 1; for (let i = 0; i < 200 && left; i++) { const a = r() * 6.283, l = at ? r() * at.r : 12 + r() * 62, x = (at ? isle.x + at.x : farm.x) + Math.sin(a) * l, z = (at ? isle.z + at.z : farm.z) + Math.cos(a) * l; if (Math.hypot(x - isle.x, z - isle.z) > isle.r || w.land.at(x, z) < 2.2 || w.land.slope(x, z) > 0.5 || w.land.propsNear(x, z, 1.6).length || (!first && w.here().some((p) => dist(p, { x, z }) < 40))) continue; w.addMob(k, x, z); left--; }
    w.lairs[key] = w.hour + PEN.again;
  }
}

/** What `h` hours do to a pen and to those in it. */
export function keep(w: World, o: Obj, h: number) {
  const all = heads(w, o), was = [Math.floor((o.feed ?? 0) * 2), Math.floor((o.n ?? 0) * 2), o.eggs ?? 0, o.dung ?? 0, o.drinks ?? 0].join(); o.n = Math.min(PEN.water, (o.n ?? 0) + w.sky.rain * PEN.rain * h); o.drinks = all.reduce((s, m) => s + STOCK[m.k]!.water, 0);
  for (const m of all) {
    const S = STOCK[m.k]!, t = m.tame!, eats = S.feed * h / 24, drinks = S.water * h / 24; if ((o.feed ?? 0) < eats || o.n < drinks) continue; o.feed! -= eats; o.n -= drinks; if (young(w, m)) continue;
    if (S.milk) t.milk = Math.min(S.milk.hours, t.milk + h); if (S.hair) t.hair = Math.min(S.hair.hours, t.hair + h);
    if (S.egg && (t.egg += h) >= S.egg) { t.egg = 0; o.eggs = Math.min(PEN.eggs, (o.eggs ?? 0) + 1); } if ((t.dung += h) >= S.dung) { t.dung = 0; o.dung = Math.min(PEN.dung, (o.dung ?? 0) + 1); }
    if (S.steed) continue; const pair = all.filter((q) => q.k === m.k && !young(w, q)); if (pair[0] === m && pair.length > 1 && all.length < PEN.heads) { const b = (o.brood ??= {}); b[m.k] = (b[m.k] ?? 0) + h; if (b[m.k]! >= PEN.brood) { b[m.k] = 0; const c = w.addMob(m.k, m.x, m.z); c.tame = { ...fresh(o), pen: o.id, grown: w.hour + PEN.grows }; all.push(c); w.emit(null, { e: 'born', k: m.k, x: o.x, z: o.z }); } }
  }
  if (was !== [Math.floor((o.feed ?? 0) * 2), Math.floor(o.n * 2), o.eggs ?? 0, o.dung ?? 0, o.drinks].join()) w.changed(o);
}
/** Whether a pen lacks what those in it need. */
export const wants = (o: Obj) => (o.drinks ?? 0) > 0 && ((o.feed ?? 0) < 1 || (o.n ?? 0) < 1);

/** One player's hands on a goat or a hen. */
export function husband(w: World, p: Player, id: number, how: string, k: string) {
  const m = w.mobs.get(id), S = m && STOCK[m.k]; if (!m || !S || dist(m, p) > PEN.reach || p.ride) return; const here = () => w.mobs.get(id) === m && dist(m, p) < PEN.reach + 1.5, t = m.tame;
  if (steed(m.k) && groom(w, p, m, how, k)) return;
  if (how === 'feed' && !t) {
    const eats = () => Object.hasOwn(PEN.eats, k) && count(p.bag, k) > 0; if (!eats()) return w.no(p, 'fodder'); m.mode = 'idle'; m.next = w.clock + 6;
    return w.start(p, 'sow', 1.8, () => { if (!here() || m.tame || !eats()) return; take(p.bag, k, 1); m.tame = fresh(m); m.mad = ''; noted(w, p, m.k); practise(w, p, 'farm', 4); w.lairs[`wild:${m.k}`] = w.hour + PEN.again; w.did(p, 'tamed', m.k); });
  }
  if (!t) return;
  if (how === 'lead' && !t.by) { const mine = led(w, p.id); if (mine.some((q) => q.k !== m.k) || mine.length >= S.lead) return w.no(p, 'led'); if (S.cord && !count(p.bag, S.cord)) return w.no(p, 'item', S.cord); t.pen = undefined; t.by = p.id; return w.did(p, 'lead', m.k); }
  if (how === 'loose' && t.by === p.id) return leave(m);
  if (how === 'milk' && S.milk && t.milk >= S.milk.hours) { if (!count(p.bag, 'bottle')) return w.no(p, 'item', 'bottle'); m.mode = 'idle'; m.next = w.clock + 5; return w.start(p, 'fill', 2.6, () => { const n = Math.min(S.milk!.n, count(p.bag, 'bottle')); if (!here() || t.milk < S.milk!.hours || !n) return; t.milk = 0; take(p.bag, 'bottle', n); practise(w, p, 'farm', 2); w.give(p, [make('milk', n, w.hour)]); }); }
  if (how === 'shear' && S.hair && t.hair >= S.hair.hours) { const k2 = w.tool(p, 'knife'); if (!k2) return w.no(p, 'tool', 'knife'); m.mode = 'idle'; m.next = w.clock + 6; return w.start(p, 'pick', 3, () => { if (!here() || t.hair < S.hair!.hours) return; t.hair = 0; w.wearDown(p, k2, 1); practise(w, p, 'farm', 2); w.give(p, [make('hair', S.hair!.n, w.hour)]); }, true, undefined, k2.k); }
}
/** One player's hands on a pen. Returns whether that was a matter of the beasts. */
export function tendPen(w: World, p: Player, o: Obj, how: string, m: Command): boolean {
  const here = () => w.objs.get(o.id) === o;
  if (how === 'drive') { const mine = led(w, p.id); if (!mine.length) return true; if (heads(w, o).length + mine.length > PEN.heads) return w.no(p, 'crowded'), true; for (const q of mine) { leave(q); q.tame!.pen = o.id; q.tx = o.x; q.tz = o.z; q.mode = 'walk'; q.next = w.clock + 5; } keep(w, o, 0); w.changed(o); w.did(p, 'penned', mine[0]!.k); return true; }
  if (how === 'feed') { const k = Object.hasOwn(PEN.eats, String(m.k)) ? String(m.k) : '', each = PEN.eats[k] ?? 0, fits = () => Math.min(count(p.bag, k), Math.ceil((PEN.feed - (o.feed ?? 0)) / each - 1e-6)); if (!k || !count(p.bag, k)) return w.no(p, 'fodder'), true; if (fits() < 1) return w.no(p, 'full'), true; w.start(p, 'sow', 1.4, () => { const n = fits(); if (!here() || n < 1) return; take(p.bag, k, n); o.feed = Math.min(PEN.feed, (o.feed ?? 0) + n * each); w.changed(o); }); return true; }
  if (how === 'water') { const k = () => (water(p.bag, 'water_d') ? 'water_d' : 'water'), fits = () => Math.min(water(p.bag, k()), Math.floor(PEN.water - (o.n ?? 0) + 1e-6)); if (fits() < 1) return w.no(p, water(p.bag, k()) ? 'full' : 'item', 'water_d'), true; w.start(p, 'pour', 1.4, () => { const n = fits(), q = k(); if (!here() || n < 1) return; const empty = pour(p.bag, q, n); o.n = (o.n ?? 0) + n; w.changed(o); if (empty) w.give(p, [make('bottle', empty, w.hour)]); }); return true; }
  if (how === 'gather') { if (!o.eggs && !o.dung) return true; w.start(p, 'pick', 1.6, () => { if (!here()) return; const got = [...(o.eggs ? [make('egg', o.eggs, w.hour)] : []), ...(o.dung ? [make('compost', o.dung, w.hour)] : [])]; o.eggs = o.dung = 0; w.changed(o); if (got.length) { practise(w, p, 'farm', 2); w.give(p, got); } }); return true; }
  return false;
}
/** What of a bag a beast eats, the poorest first. */
export const fodder = (l: Iterable<{ k: string } | null>): string[] => [...new Set([...l].flatMap((s) => (s && PEN.eats[s.k] && !ITEMS[s.k]!.rare ? [s.k] : [])))].sort((a, b) => PEN.eats[a]! - PEN.eats[b]!);
/** Beasts of the farm as a save keeps them, and back again. */
export const saved = (w: World) => [...w.mobs.values()].filter((m) => STOCK[m.k] && !deepAt(m.x, m.z)).map((m) => ({ k: m.k, x: m.x, z: m.z, trust: m.trust, tame: m.tame && { ...m.tame, by: undefined, ride: undefined, ...(m.tame.by ? { x: m.x, z: m.z } : {}) } }));
export function restored(w: World, l: ReturnType<typeof saved> | undefined) { for (const q of l ?? []) { const m = w.addMob(q.k, q.x, q.z); if (q.tame) m.tame = q.tame; m.trust = q.trust; } }
/** Whether anybody is near enough to see it move. */
export const watched = (w: World, m: Spot) => w.here().some((p) => dist(p, m) < SPAWN.drop);
