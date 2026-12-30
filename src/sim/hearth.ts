// Food and water left on a fire: put on, left to itself, taken off. Rules in design/gdd/items-and-crafting.md.
import { count, has, is, make, pour, spend, type Bag, type Stack } from './bag.ts';
import { COOK, ITEMS, KNOW, RECIPES, SECONDS_PER_HOUR, type Recipe } from './data.ts';
import { BREWS } from './mix.ts';
import { clamp } from './rng.ts';
import type { Obj, Player, World } from './sim.ts';
import { knows, level, practise, quick, skillFor, spoils, wasted } from './skills.ts';

/** One thing on a fire. Hours: `need` until it is done, `done` so far, `at` when it was. */
export interface Pan { /** what it becomes */ k: string; n: number; need: number; done: number; by: string; at?: number; /** what went on: kind, how many, the hour it spoils, and what it really is when it only counts as that kind */ raw: [string, number, number?, string?][]; /** made of something gone bad */ bad?: boolean; /** a vessel of water, boiled whole */ s?: Stack; /** the pan or pot it lies in */ ware?: string }

/** Whether this is left on the fire rather than made in the hands. */
export const rests = (r: Recipe) => r.at === 'fire' && !!(ITEMS[r.out]!.eat || ITEMS[r.out]!.cures);
/** How many portions go on at once: as many as the pan or the pot holds. */
export const atOnce = (r: Recipe) => (r.ware ? COOK.holds[r.ware] : COOK.most);
/** Seconds that `n` portions take: water by the bottle, the rest side by side. */
export const simmers = (r: Recipe, n: number) => r.secs * (1 + (n - 1) * (r.out === 'water' ? 1 : COOK.more));
/** Seconds to boil a vessel holding `v` bottles. */
export const boils = (v: number, k = 'water_d') => { const r = purify(k)!; return r.secs * v / r.in[k]!; };
/** The recipe that makes clean water of the water `k`. */
const purify = (k: string) => RECIPES.find((r) => r.out === 'water' && r.in[k]);
/** Whether a vessel holds water that boiling makes clean, and enough of it: the sea leaves half. */
export const boilable = (s: Stack | null | undefined): s is Stack => !!s?.v && s.v >= (purify(s.w!)?.in[s.w!] ?? Infinity);
/** The vessel that goes on the fire whole when the bottles do not hold enough for `n` portions of a recipe for water; -1 when they do, or there is none. */
export const kettle = (b: Bag, r: Recipe, n = 1) => { const k = r.out === 'water' ? Object.keys(r.in)[0]! : ''; return !k || count(b, k) >= r.in[k]! * n ? -1 : b.findIndex((s) => boilable(s) && s.w === k); };

/** Takes `n` of `k` out of the pack to cook: what spoils soonest first, what has gone bad last. */
function pick(p: Player, k: string, n: number, hour: number): Pan['raw'] {
  const l = p.bag.filter((s): s is Stack => !!s && is(s, k)), rank = (s: Stack) => (s.t === undefined ? 0 : s.t <= hour ? 1e9 : s.t), out: Pan['raw'] = [];
  for (const s of l.sort((a, b) => rank(a) - rank(b))) { const q = Math.min(n, s.n); if (!q) break; s.n -= q; n -= q; if (!s.n) p.bag[p.bag.indexOf(s)] = null; out.push([k, q, s.t, s.k === k ? undefined : s.k]); }
  return out;
}
const full = (o: Obj) => (o.pans?.length ?? 0) >= COOK.spots;
/** Puts `n` portions of a recipe on the nearest fire. */
export function lay(w: World, p: Player, r: Recipe, n: number) {
  const o = w.fireNear(p.x, p.z, COOK.reach); if (!o) return w.no(p, 'near', 'fire'); if (full(o)) return w.no(p, 'spots');
  if (r.ware && !count(p.bag, r.ware)) return w.no(p, 'item', r.ware);
  n = clamp(n, 1, Math.min(atOnce(r), ...Object.entries(r.in).map(([k, q]) => Math.floor(count(p.bag, k) / q)))); const all = Object.fromEntries(Object.entries(r.in).map(([k, q]) => [k, q * n]));
  w.start(p, 'cook', COOK.lay, () => {
    if (!o.lit || !w.objs.has(o.id)) return w.no(p, 'hearth'); if (full(o)) return w.no(p, 'spots'); if (!has(p.bag, { ...all, ...(r.ware && { [r.ware]: 1 }) })) return; if (r.ware) spend(p.bag, { [r.ware]: 1 }); const raw: Pan['raw'] = []; let empty = 0;
    for (const [k, q] of Object.entries(all)) if (k === 'water') { empty += pour(p.bag, k, q); raw.push([k, q]); } else raw.push(...pick(p, k, q, w.hour));
    (o.pans ??= []).push({ k: r.out, n, need: simmers(r, n) * quick(p, 'cook') / SECONDS_PER_HOUR, done: 0, by: p.id, raw, ...(r.ware && { ware: r.ware }), ...(raw.some(([, , t]) => t !== undefined && t <= w.hour) ? { bad: true } : {}) });
    if (empty) w.give(p, [make('bottle', empty, w.hour)]); w.changed(o);
  });
}
/** Hangs a vessel of dirty or sea water over the fire. */
export function hang(w: World, p: Player, i: number) {
  const s = p.bag[i]; if (!boilable(s)) return; const o = w.fireNear(p.x, p.z, COOK.reach); if (!o) return w.no(p, 'hearth'); if (full(o)) return w.no(p, 'spots');
  w.start(p, 'cook', COOK.lay, () => { if (p.bag[i] !== s || !boilable(s)) return; if (!o.lit || !w.objs.has(o.id)) return w.no(p, 'hearth'); if (full(o)) return w.no(p, 'spots'); p.bag[i] = null; (o.pans ??= []).push({ k: s.k, n: 1, need: boils(s.v!, s.w) * quick(p, 'cook') / SECONDS_PER_HOUR, done: 0, by: p.id, raw: [], s }); w.changed(o); });
}
/** `h` hours over the flames. */
export function simmer(w: World, o: Obj, h: number) {
  for (const q of o.pans ?? []) { if (q.at !== undefined) continue; q.done += h; if (q.done < q.need) continue; q.done = q.need; q.at = w.hour; if (q.s) { const r = purify(q.s.w!), n = Math.floor(q.s.v! / (r?.in[q.s.w!] ?? 1)); if (r?.back?.salt) q.raw = [['salt', r.back.salt * n]]; q.s.v = n; q.s.w = 'water'; } w.changed(o); w.emit(null, { e: 'cooked', k: q.s ? 'water' : q.k, by: q.by, x: o.x, z: o.z }); }
}
/** Takes off all that is done; off a dead fire, everything. Whoever is there may do it. */
export function lift(w: World, p: Player, o: Obj) {
  const mine = () => (o.pans ?? []).filter((q) => q.at !== undefined || !o.lit); if (!mine().length) return;
  w.start(p, 'cook', COOK.lift, () => {
    const l = mine(); if (!w.objs.has(o.id) || !l.length) return; o.pans = o.pans!.filter((q) => !l.includes(q)); if (!o.pans.length) delete o.pans; let wet = 0; const got: Stack[] = [];
    const back = (raw: Pan['raw']) => { for (const [k, n, t, own] of raw) if (k === 'water') wet += n; else if (n > 0) got.push({ ...make(own ?? k, n, w.hour), ...(t == null ? {} : { t }) }); };
    for (const q of l) {
      if (q.ware) got.push(make(q.ware, 1, w.hour));
      if (q.s) { got.push(q.s); /* the salt of the sea */ back(q.raw); if (q.at !== undefined) { practise(w, p, 'cook'); if (!p.seen.includes('water')) p.seen.push('water'); } continue; }
      const kinds = new Set(q.raw.map((x) => x[0])), r = [...(BREWS[q.k] ? [BREWS[q.k]!.r] : []), ...RECIPES].find((x) => x.out === q.k && rests(x) && Object.keys(x.in).length === kinds.size && Object.keys(x.in).every((k) => kinds.has(k))); if (q.at === undefined || !r) { back(q.raw); continue; }
      let n = 0; for (let i = 0; i < q.n; i++) {
        if (w.fumble(p, 'cook', 'cook', spoils(p, r, w.diff))) { const lost = wasted(r.in, knows(p, 'salvage') ? KNOW.salvage : undefined); back(Object.entries(r.in).map(([k, m]) => [k, m - (lost[k] ?? 0), q.raw.find((x) => x[0] === k)![2]])); practise(w, p, 'cook', 1); continue; }
        n += r.n ?? 1; if (r.out !== 'water' /* it would come with a bottle of its own */ && w.rand() < 0.05 * level(p, 'cook')) n++; practise(w, p, 'cook', 1.5); w.tally(p, 'cook'); for (const [k, m] of Object.entries(r.back ?? {})) got.push(make(k, m, w.hour));
      }
      if (n) { const s = make(r.out, n, q.at); if (q.bad && s.t !== undefined) s.t = w.hour; got.push(s); w.jot(p, 'made', n); w.tryOut(p, r.out); w.emit(p.id, { e: 'made', k: r.out, q: 0 }); }
    }
    w.give(p, got); if (wet) w.draw(p, 'water', wet); w.changed(o);
  });
}
