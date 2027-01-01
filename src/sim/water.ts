// Water for the fields and the ropes that work it. Rain runs from a catcher into the barrel beside it, from there
// down troughs, and past the plots it wets. A rope ties one thing that happens to one thing that is done about it:
// while it is pulled the work is held, and when it goes slack everything falls back by itself.
// Rules in design/gdd/waterways-and-ropes.md.
import { count, make, pour, room, take, type Stack } from './bag.ts';
import { deepAt } from './deep.ts';
import { BEACON, BUILDS, CANOE, FARM, PEN, PROPS, RESORT, ROPES, soil, TILLED, WAY } from './data.ts';
import type { Land } from './land.ts';
import type { Command, Obj, Player, World } from './sim.ts';
import { partsOf, worth } from './sites.ts';
import { wants } from './stock.ts';
import { airTemp, daylight } from './weather.ts';

interface Spot { x: number; z: number }
type Objs = Iterable<Obj>;
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** The upper and the lower end of a trough. */
export function ends(o: Pick<Obj, 'x' | 'z' | 'ry' | 'len'>): [Spot, Spot] { const h = (o.len ?? 2) / 2, s = Math.sin(o.ry) * h, c = Math.cos(o.ry) * h; return [{ x: o.x - s, z: o.z - c }, { x: o.x + s, z: o.z + c }]; }
/** The point of a thing nearest to a spot: along a trough, else its middle. */
export function closest(o: Obj, p: Spot): Spot { /* the rain in the pool is drawn from anywhere along it */ if (o.v === 'rain') { const d = far(o, p), t = Math.min(1, RESORT.pool.along / Math.max(d, 1e-6)); return { x: o.x + (p.x - o.x) * t, z: o.z + (p.z - o.z) * t }; } if (o.k !== 'trough' && o.k !== 'canoe') return o; const [a, b] = ends(o.k === 'canoe' ? { ...o, len: CANOE.hull * 2 } : o), l = o.k === 'canoe' ? CANOE.hull * 2 : o.len ?? 2, t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (l * l))); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; }
const passes = (o: Obj, p: Spot) => far(closest(o, p), p);

// ---- laying -------------------------------------------------------------------------------------
/** Where the next trough may begin: at a barrel or at the lower end of another, nearest first. */
export const sources = (objs: Objs, p: Spot, reach: number = WAY.long + 2): Obj[] => [...objs].filter((o) => o.k === 'tank' || o.k === 'trough').map((o) => [o, far(o.k === 'tank' ? o : ends(o)[1], p)] as const).filter(([, d]) => d < reach).sort((a, b) => a[1] - b[1]).map(([o]) => o);
/** What `trough` needs to know of a world; the page has it too. */
export interface Ground { land: Land; objs: Map<number, Obj>; gone: { has(id: string): boolean } }
export type Laid = Pick<Obj, 'x' | 'z' | 'ry' | 'of'> & { len: number; y: [number, number] };
/** A trough from `from` towards a spot: how it would lie, and what keeps it from lying there. The legs fit themselves to the ground. */
export function trough({ land, objs, gone }: Ground, from: Obj | undefined, to: Spot): { bar: string | null; put: Laid | null } {
  if (!from || (from.k !== 'tank' && from.k !== 'trough')) return { bar: 'source', put: null };
  const tank = from.k === 'tank', o = tank ? from : ends(from)[1], d = far(o, to), u = d ? { x: (to.x - o.x) / d, z: (to.z - o.z) / d } : { x: 0, z: 1 }, a = tank ? { x: o.x + u.x * WAY.rim, z: o.z + u.z * WAY.rim } : o, ya = tank ? land.at(o.x, o.z) + WAY.outlet : from.y?.[1] ?? land.at(o.x, o.z) + WAY.high;
  let len = Math.min(WAY.long, Math.max(0.1, d - (tank ? WAY.rim : 0))), b = { x: a.x + u.x * len, z: a.z + u.z * len }, yb = Math.min(ya - WAY.fall * len, land.at(b.x, b.z) + WAY.high);
  // An end close to a trough that has lost its water is joined to it.
  for (const q of objs.values()) if (q.k === 'trough' && q !== from && q.y) { const h = ends(q)[0], l = far(a, h); if (far(h, b) < WAY.snaps && l <= WAY.long && q.y[0] <= ya - WAY.fall * l && ![...objs.values()].some((r) => feeds(r, q))) { b = h; len = l; yb = q.y[0]; break; } }
  const put: Laid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, ry: Math.atan2(b.x - a.x, b.z - a.z), len, y: [ya, yb] }, n = Math.ceil(len / 0.4), at = (t: number) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }), low = () => { for (let i = 1; i <= n; i++) { const q = at(i / n); if (ya + (put.y[1] - ya) * i / n < land.at(q.x, q.z) + (i === n ? WAY.low : WAY.clears)) return true; } return false; };
  /* a rise on the way is crossed by keeping as high as the water allows */ if (low()) put.y[1] = Math.max(put.y[1], ya - WAY.fall * len); const no = (bar: string) => ({ bar, put }); if (len < WAY.short) return no('short'); if (low()) return no('uphill');
  for (let i = 0; i <= n; i++) { const q = at(i / n); if (deepAt(q.x, q.z)) return no('cave'); if (land.depth(q.x, q.z, 0) > 0.02) return no('shore'); if (ya + (put.y[1] - ya) * i / n - land.at(q.x, q.z) > WAY.legs) return no('steep'); }
  const line = { ...put, id: 0, k: 'trough' } as Obj; if (land.propsNear(put.x, put.z, len / 2 + 2).some((q) => { const r = PROPS[q.kind]!.r * q.s; return r > 0 && !gone.has(q.id) && passes(line, q) < r + 0.15; })) return no('trees');
  for (const q of objs.values()) { if (q === from || q.k === 'trough' || q.k === 'gate') continue; const b2 = BUILDS[q.k]; if (b2 && passes(line, q) < (TILLED.has(q.k) ? 0.5 : q.k === 'hut' ? 2.6 : b2.roof ? 1.5 : b2.r + 0.15)) return no('crowd'); } return { bar: null, put };
}
/** A gate goes on the upper end of the trough nearest to a spot. */
export function sluice({ objs }: Ground, to: Spot): { bar: string | null; put: (Pick<Obj, 'x' | 'z' | 'ry'> & { at: number; y: [number, number] }) | null } {
  const o = [...objs.values()].filter((q) => q.k === 'trough' && passes(q, to) < 2.5).sort((a, b) => passes(a, to) - passes(b, to))[0]; if (!o) return { bar: 'trough', put: null }; const [a, b] = ends(o), t = Math.min(0.5, 0.45 / (o.len ?? 2)), y = o.y ? o.y[0] + (o.y[1] - o.y[0]) * t : 0;
  return { bar: gateOf(objs.values(), o) ? 'gated' : null, put: { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ry: o.ry, at: o.id, y: [y, y] } };
}

// ---- running water ------------------------------------------------------------------------------
/** The gate on a trough. */
export const gateOf = (objs: Objs, o: Obj): Obj | undefined => { for (const q of objs) if (q.k === 'gate' && q.at === o.id) return q; return undefined; };
/** Whether the water of `a` runs into the trough `b`. */
const feeds = (a: Obj, b: Obj) => a !== b && (a.k === 'tank' ? far(a, ends(b)[0]) < WAY.rim + 0.15 : a.k === 'trough' && far(ends(a)[1], ends(b)[0]) < 0.15);
/** Every trough the water of a barrel reaches, as far as `open` lets it through. */
export function course(objs: Objs, tank: Obj, open: (o: Obj) => boolean = () => true): Obj[] { const all = [...objs].filter((o) => o.k === 'trough'), out: Obj[] = [], line = [tank]; for (let at = line.shift(); at; at = line.shift()) for (const o of all) if (!out.includes(o) && feeds(at, o) && open(o)) { out.push(o); line.push(o); } return out; }
const growing = (o: Obj) => TILLED.has(o.k) && !!o.v && (o.n ?? 0) < 1;
const beside = (objs: Objs, way: Obj[]) => [...objs].filter((o) => growing(o) && way.some((t) => passes(t, o) < WAY.wets));
/** Pens whose basin a trough runs past. */
const pens = (objs: Objs, way: Obj[]) => [...objs].filter((o) => o.k === 'pen' && way.some((t) => passes(t, o) < PEN.r + PEN.spill));
/** Catchers that stand beside a barrel and high enough to run into it. */
export const fills = (land: Land, objs: Objs, tank: Obj): Obj[] => [...objs].filter((o) => o.k === 'catcher' && far(o, tank) < WAY.near && land.at(o.x, o.z) + WAY.spout >= land.at(tank.x, tank.z) + WAY.top);
/** Bottles a day a barrel gives now, for its plots and for what drips from its troughs, and how many days it lasts. */
export function budget(objs: Objs, tank: Obj): { plots: number; drips: number; days: number; pens: number } { const l = [...objs], way = course(l, tank), plots = beside(l, way).reduce((s, o) => s + 24 / soil(o).perWater, 0), drinks = pens(l, way).reduce((s, o) => s + (o.drinks ?? 0), 0), drips = way.filter((o) => o.on).length * WAY.drips, all = plots + drinks + drips; return { plots, drips, pens: drinks, days: all ? (tank.n ?? 0) / all : Infinity }; }
/** Lets the water run for `h` hours. */
export function run(w: World, h: number) {
  const objs = [...w.objs.values()], wet = new Set<Obj>(), pass = (o: Obj) => (o.hp ?? 1) > 0 && !iced(w, o) && gateOf(objs, o)?.on !== false;
  for (const t of objs) if (t.k === 'tank') {
    const was = t.n ?? 0; let n = was; for (const c of fills(w.land, objs, t)) { const q = Math.min(Math.floor(c.n ?? 0), Math.floor(WAY.holds - n)); if (q > 0) { n += q; c.n! -= q; w.changed(c); } }
    if (n >= 0.1) { const way = course(objs, t, pass); for (const o of way) { wet.add(o); n = Math.max(0, n - WAY.drips * h / 24); const before = o.hp ?? 1; o.hp = Math.max(0, before - h / (worth('trough', o.of).uses * 24)); if (!o.hp || Math.ceil(o.hp * 4) !== Math.ceil(before * 4)) w.changed(o); }
      for (const o of beside(objs, way)) if (n >= 1 && (o.wet ?? 0) <= soil(o).holds - soil(o).perWater) { n--; o.wet = (o.wet ?? 0) + soil(o).perWater; o.dry = false; w.changed(o); }
      for (const o of pens(objs, way)) { const q = Math.min(Math.floor(n), Math.floor(PEN.water - (o.n ?? 0))); if (q > 0) { n -= q; o.n = (o.n ?? 0) + q; w.changed(o); } } }
    if (n < 0.1) { n = 0; t.v = undefined; } t.n = n; if (Math.floor(n * 4) !== Math.floor(was * 4)) w.changed(t);
  }
  for (const o of objs) if (o.k === 'trough' && !!o.on !== wet.has(o)) { o.on = wet.has(o); w.changed(o); }
}
/** Whether the water in a trough is frozen. */
export const iced = (w: Pick<World, 'land' | 'hour'> & { sky: Parameters<typeof airTemp>[1] }, o: Spot) => airTemp(w.land, w.sky, o.x, o.z, w.hour) < WAY.freezes;

// ---- ropes --------------------------------------------------------------------------------------
/** One line: what pulls it, whose work it does and which; what must hold besides, and what it is made of when not of rope. */
export interface Tie { when: string; to: number; do: string; only?: string; of?: string }
const own = (l: object, k: string) => Object.hasOwn(l, k);
/** What a line is made of. */
export const cordOf = (t: Pick<Tie, 'of'>) => t.of ?? 'rope';
/** Pieces of it a line of so many metres takes. */
export const pieces = (d: number, t: Pick<Tie, 'of' | 'only'> = {}) => (Math.max(1, Math.ceil(d / ROPES.each)) + (t.only ? 1 : 0)) * ROPES.cords[cordOf(t)]!.n;
const ropes = (a: Spot, b: Spot, t?: Pick<Tie, 'of' | 'only'>) => pieces(far(a, b), t);
/** Why a line of so many metres cannot do its work, or null: it is too short, or it hangs slack in the very rain it waits for. */
export function unfit(d: number, t: Pick<Tie, 'when' | 'only' | 'of'>): 'far' | 'slack' | null { const c = ROPES.cords[cordOf(t)]!; return d > c.reach ? 'far' : c.slack && (t.when === 'rain' || t.only === 'rain') ? 'slack' : null; }
/** What a line can wait for besides its first condition. */
export const seconds = (when: string) => ROPES.only.filter((k) => !ROPES.clash[when]?.includes(k));
/** What a rope from here could work, nearest first. */
export const targets = (objs: Objs, o: Obj): Obj[] => [...objs].filter((q) => q !== o && ROPES.does[q.k] && far(q, o) <= ROPES.reach).sort((a, b) => far(a, o) - far(b, o));
/** The things whose ropes lead to this one. */
export const tiedTo = (objs: Objs, o: Obj): Obj[] => [...objs].filter((q) => q.tie?.to === o.id);
function pulled(w: World, o: Obj): boolean {
  if ((o.hp ?? 1) <= 0) return false; const S = ROPES.sense, t = o.tie!, on = !!o.on, rains = w.sky.rain > S.rain, day = daylight(w.hour) > S.sun; if (rains && ROPES.cords[cordOf(t)]!.slack) return false;
  if (t.only && !(t.only === 'rain' ? rains : t.only === 'clear' ? !rains : t.only === 'day' ? day : !day)) return false;
  switch (t.when) {
    case 'dry': return [...w.objs.values()].some((q) => growing(q) && far(q, o) < S.soil && (q.wet ?? 0) <= (on ? FARM.holds - FARM.perWater : FARM.again));
    case 'rain': return rains; case 'sun': return day;
    case 'full': return (o.n ?? 0) >= WAY.holds * (on ? S.slack : S.full); case 'trip': return w.hour < (o.due ?? 0); case 'caught': return !!o.hold; case 'empty': return wants(o); case 'done': return !!o.hold && w.hour >= (o.due ?? 0); default: return false;
  }
}
/** Sees which ropes are pulled now, and what that does at their other ends. */
export function tug(w: World) {
  const objs = [...w.objs.values()], hit = new Set<number>(); for (const o of objs) if (o.tie) { const on = pulled(w, o); if (on === !!o.on) continue; o.on = on; if (on && o.k === 'tilt') o.hp = Math.max(0, (o.hp ?? 1) - ROPES.cords[cordOf(o.tie)]!.wears / ROPES.pulls); if (on) hit.add(o.id); w.changed(o); }
  for (const t of objs) { if (!ROPES.does[t.k]) continue; const by = objs.filter((o) => o.tie?.to === t.id), held = (d: string) => by.some((o) => o.on && o.tie!.do === d); if (!by.length) { if (t.k === 'scarecrow' && t.on) { t.on = false; w.changed(t); } continue; }
    if (t.k === 'cans') { const by1 = by.find((o) => hit.has(o.id)); if (by1) { w.emit(null, { e: 'cans', why: by1.tie!.when === 'caught' ? by1.k : by1.tie!.when, id: t.id, x: t.x, z: t.z }); for (const p of w.here()) if (far(p, t) < ROPES.wakes) w.wake(p); } continue; }
    if (t.k === 'signal') { if (t.v === 'set' && w.hour >= (t.due ?? 0) && by.some((o) => hit.has(o.id))) w.flare(t); continue; }
    if (t.k === 'rack') { const down = held('cover'); if (down !== !!t.down) { t.down = down; w.changed(t); } continue; }
    /* the weight that shuts is the heavier one; with nobody pulling, a gate goes back to where the ropes left it */ const on = t.k === 'gate' ? !held('shut') && (held('open') || !by.some((o) => o.tie!.do === 'open')) : held('shake'); if (on !== !!t.on) { t.on = on; w.changed(t); } }
  if (hit.size) run(w, 0);
}
/** A beast has walked into the line on a fence. */
export function trip(w: World, o: Obj) { if (!o.tie) return; const slack = w.hour >= (o.due ?? 0); o.due = w.hour + ROPES.sense.trip; if (slack) tug(w); }
/** Takes a rope off, and gives back what went into it. */
function untie(w: World, o: Obj): Stack[] { const t = o.tie && w.objs.get(o.tie.to), back = t ? [make(cordOf(o.tie!), ropes(o, t, o.tie), w.hour)] : []; if (o.tie) { o.tie = undefined; o.on = false; w.changed(o); } return back; }
/** What hung on a thing that is gone comes loose. Returns the lines. */
export function loosen(w: World, was: Obj): Stack[] { const back = tiedTo(w.objs.values(), was).flatMap((o) => { const l = make(cordOf(o.tie!), ropes(o, was, o.tie), w.hour); o.tie = undefined; o.on = false; w.changed(o); return l; }), t = was.tie && w.objs.get(was.tie.to); if (t) back.push(make(cordOf(was.tie!), ropes(was, t, was.tie), w.hour)); for (const o of w.objs.values()) if (o.k === 'gate' && o.at === was.id) w.remove(o.id); return back; }

// ---- hands --------------------------------------------------------------------------------------
/** What a worn thing of these is mended with: a trough with what it is made of. */
export const mendOf = (o: Obj): string | undefined => (o.k === 'trough' ? partsOf(o)[0] : WAY.mends[o.k] && (o.tie ? cordOf(o.tie) : WAY.mends[o.k]));
/** A player's hands on a barrel, a trough, a gate or a rope. Returns whether this was a matter of water and ropes. */
export function handle(w: World, p: Player, o: Obj, how: string, m: Command): boolean {
  const here = () => w.objs.get(o.id) === o, mends = mendOf(o);
  if (how === 'tie' && ROPES.when[o.k]) {
    const to = w.objs.get(Number(m.to)), tie: Tie = { when: String(m.when), to: Number(m.to), do: String(m.do), ...(m.only ? { only: String(m.only) } : {}), ...(m.of && m.of !== 'rope' ? { of: String(m.of) } : {}) }, k = cordOf(tie), ok = () => !!to && w.objs.get(to.id) === to && to !== o && own(ROPES.cords, k) && !unfit(far(o, to), tie) && (!tie.only || seconds(tie.when).includes(tie.only)) && !!ROPES.when[o.k]!.includes(tie.when) && !!ROPES.does[to.k]?.includes(tie.do), /* what the old line of the same stuff gives back goes into the new one */ had = () => { const t = o.tie && w.objs.get(o.tie.to); return t && cordOf(o.tie!) === k ? ropes(o, t, o.tie) : 0; }, need = () => ropes(o, to!, tie) - had(); if (!ok()) return w.no(p, 'place'), true; if (count(p.bag, k) < need()) return w.no(p, 'item', k), true;
    w.start(p, 'build', ROPES.secs, () => { if (!here() || !ok()) return; const n = need(); if (n > 0 && !take(p.bag, k, n)) return w.no(p, 'item', k); const back = untie(w, o).filter((s) => s.k !== k); o.tie = tie; if (n < 0) back.push(make(k, -n, w.hour)); if (back.length) w.give(p, back); w.changed(o); tug(w); }, true, `o${o.id}`); return true;
  }
  if (how === 'untie' && o.tie) { w.start(p, 'build', 1.2, () => { if (!here() || !o.tie) return; const back = untie(w, o); if (back.length) w.give(p, back); tug(w); }, true, `o${o.id}`); return true; }
  if (how === 'mend' && mends) { if ((o.hp ?? 1) > WAY.worn) return w.no(p, 'sound'), true; if (!count(p.bag, mends)) return w.no(p, 'item', mends), true; w.start(p, 'build', 3, () => { if (!here() || !take(p.bag, mends, 1)) return; o.hp = 1; w.changed(o); }, true, `o${o.id}`); return true; }
  if (o.k === 'gate' && how === 'turn') { if (tiedTo(w.objs.values(), o).length) return w.no(p, 'tied'), true; w.start(p, 'turn', 0.8, () => { if (!here()) return; o.on = !(o.on ?? true); w.changed(o); run(w, 0); }, true, `o${o.id}`); return true; }
  if (o.k === 'rack' && how === 'cover') { if (tiedTo(w.objs.values(), o).length) return w.no(p, 'tied'), true; w.start(p, 'turn', 0.8, () => { if (!here()) return; o.down = !o.down; w.changed(o); }, true, `o${o.id}`); return true; }
  if (o.k === 'signal' && how === 'load') { const miss = () => Object.entries(BEACON.load).find(([k, n]) => count(p.bag, k) < n)?.[0]; if (o.v === 'set' || o.lit) return true; if (miss()) return w.no(p, 'item', miss()), true; w.start(p, 'build', 2.5, () => { if (!here() || o.v === 'set' || miss()) return; for (const [k, n] of Object.entries(BEACON.load)) take(p.bag, k, n); o.v = 'set'; w.changed(o); }, true, `o${o.id}`); return true; }
  if (o.k !== 'tank') return false;
  if (how === 'take') { const k = o.v === 'raw' ? 'water_d' : 'water', n = Math.min(Math.floor(o.n ?? 0), room(p.bag, k)); if (!n) return w.no(p, (o.n ?? 0) >= 1 ? 'item' : 'empty', 'bottle'), true; o.n! -= n; if (o.n! < 0.1) { o.n = 0; o.v = undefined; } w.changed(o); w.draw(p, k, n); return true; }
  if (how === 'pour') { const k = () => (count(p.bag, 'water_d') ? 'water_d' : 'water'), fits = () => Math.min(count(p.bag, k()), Math.floor(WAY.holds - (o.n ?? 0))); if (fits() < 1) return w.no(p, count(p.bag, k()) ? 'full' : 'item', 'water_d'), true;
    w.start(p, 'pour', 1.4, () => { const n = fits(), q = k(); if (n < 1 || !here()) return; const empty = pour(p.bag, q, n); o.n = (o.n ?? 0) + n; /* foul water spoils what it is poured into */ if (q === 'water_d') o.v = 'raw'; w.changed(o); run(w, 0); w.give(p, [make('bottle', empty, w.hour)]); }); return true; }
  return false;
}
/** How far a scarecrow keeps animals off: farther while a rope shakes it. */
export const scares = (o: Obj) => worth(o.k, o.of).range * (o.on ? ROPES.shakes : 1);
