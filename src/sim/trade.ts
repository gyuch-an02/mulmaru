// The ferryman and swaps between friends. Rules in design/gdd/farming-and-trade.md.
import { add, fits, make, rarity, type Bag, type Stack } from './bag.ts';
import { DRYING, FERMENT, RAW, RECIPES, TRADER, WORTH, type Recipe } from './data.ts';
import { base, BREWS, MIXES } from './mix.ts';
import { lerp } from './rng.ts';
import { ripeNow } from './season.ts';
import type { Command, Player, World } from './sim.ts';
import { better, deed } from './skills.ts';

export interface Trader { x: number; z: number; ry: number; here: boolean; until: number; next: number; stock: Bag; ask: string; trust: number; /** what has been sold him of each kind on this visit, at its full price */ sold?: Record<string, number> }
/** Both sides of a swap between two players. */
export interface Swap { a: string; b: string; give: Record<string, [number, number][]>; ok: Record<string, boolean> }
export const noTrader = (): Trader => ({ x: 0, z: 0, ry: 0, here: false, until: 0, next: 0, stock: [], ask: 'pearl', trust: 0 });
/** What the materials of one are worth. */
const cost = (r: Recipe) => { return Object.entries(r.in).reduce((s, [q, n]) => s + (WORTH[q] ?? 1) * n, 0) / (r.n ?? 1); };
const WATERS = new Set(['water', 'water_s', 'water_d']);
/** All the ways to come by each thing: what goes in for one of it, and the work in seconds and hours. */
const WAYS = (() => {
  const all = new Map<string, { in: Record<string, number>; per: number; secs: number; hours: number }[]>(), way = (k: string, q: { in: Record<string, number>; per: number; secs: number; hours: number }) => all.set(k, [...(all.get(k) ?? []), q]);
  for (const r of RECIPES) way(r.out, { in: r.in, per: r.n ?? 1, secs: r.secs, hours: 0 }); for (const [k, d] of Object.entries(DRYING)) way(d.to, { in: { [k]: 1 }, per: 1, secs: 0, hours: d.hours });
  for (const [k, f] of Object.entries(FERMENT)) { way(f.to, { in: { [k]: 1 }, per: 1, secs: 0, hours: f.hours }); if (f.half) way(f.half, { in: { [k]: 1 }, per: 1, secs: 0, hours: f.hours }); } return all;
})();
const known = new Map<string, number>();
/** What a plain thing is worth: never less than what goes into it and the care it takes, by the cheapest way to make it. What is found or hunted keeps its own price. */
function plainly(k: string, above: string[] = []): number {
  const had = known.get(k), own = WORTH[k] ?? 1; if (had !== undefined) return had; const ways = WAYS.get(k); if (!ways || RAW.includes(k) || WATERS.has(k) || above.includes(k)) return own;
  const C = TRADER.care, on = [...above, k], least = Math.min(...ways.map((q) => (Object.entries(q.in).reduce((s, [i, n]) => s + (WATERS.has(i) ? 0 : plainly(base(i), on) * n), 0) * C.goods + q.secs * C.sec) / q.per + q.hours * C.hour)), v = Math.max(own, least); if (!above.length) known.set(k, v); return v;
}
/** What one of a thing is worth new: a mixture is worth its plain kind, and what its materials are worth more or less than those of that. */
export const price = (k: string) => { const plain = plainly(base(k)); if (k === base(k)) return plain; const { mix, r } = BREWS[k]!, from = BREWS[base(k)] ?? /* found, never made */ BREWS[`${base(k)}-${MIXES[mix]!.like![base(k)]}`]!; return Math.max(plain / 2, plain + cost(r) - cost(from.r)); };
/** Whether he gives more for a food now: a dish somebody made, in its season. What is only picked or caught is plentiful then and keeps its price. */
export const prized = (k: string, hour: number) => WAYS.has(base(k)) && !RAW.includes(k) && ripeNow(k, hour);
/** The price of `n` from a stack, in the ferryman's eyes. */
export const worth = (s: Stack, n: number, hour: number, ask = '') => price(s.k) * n * (s.d === undefined ? 1 : 0.3 + 0.7 * s.d) * better(s) * (s.t !== undefined && hour > s.t ? 0.1 : 1) * (s.k === ask ? TRADER.wants : 1) * (prized(s.k, hour) ? TRADER.season : 1);
/** What the ferryman asks on top of a thing's worth. */
export const markup = (trust: number, price: number) => Math.max(TRADER.least, (TRADER.price - trust * TRADER.perDeal) * price);
/** One of a stack in the marks of his book, always whole: what he pays for the first of it. */
export const mark = (s: Stack, hour: number, ask = '') => Math.max(1, Math.round(worth(s, 1, hour, ask) * TRADER.marks));
/** What he wants for one of his own. What he looks for costs double with him too, so nothing is bought and sold back for gain. */
export const asked = (s: Stack, hour: number, ask: string, rate: number) => Math.ceil(mark(s, hour, ask) * rate - 1e-6);
/** What he writes down for all that is laid out: the more of one kind he already has from this visit, the less he gives for the next. */
export function paid(l: Stack[], hour: number, ask: string, sold: Record<string, number> = {}) { const had = { ...sold }; let sum = 0; for (const s of l) { const k = base(s.k), one = mark(s, hour, ask); for (let i = 0; i < s.n; i++) { const full = had[k] ?? 0; sum += Math.max(1, Math.round(one * Math.max(TRADER.glut.least, 1 - full / TRADER.glut.over))); had[k] = full + one; } } return { sum, sold: had }; }

/** Lays out enough of a bag to reach `need` marks: what is on the table stays, and the least rare goes on first, no more of it than it takes. Whatever wears out (tools, clothes) is left for its owner to put there. */
export function fillUp(bag: Bag, on: Map<number, number>, need: number, hour: number, ask: string, sold: Record<string, number> = {}): Map<number, number> {
  const out = new Map(on), sum = () => paid([...out].map(([i, n]) => ({ ...bag[i]!, n })), hour, ask, sold).sum, order = bag.map((s, i) => ({ s, i })).filter((q): q is { s: Stack; i: number } => !!q.s && q.s.d === undefined).sort((a, b) => rarity(a.s) - rarity(b.s) || a.i - b.i);
  for (const { s, i } of order) { const had = out.get(i) ?? 0; if (sum() >= need) break; if (had >= s.n) continue; out.set(i, s.n); if (sum() < need) continue; /* the fewest that do */ let lo = had + 1, hi = s.n; while (lo < hi) { const m = (lo + hi) >> 1; out.set(i, m); if (sum() >= need) hi = m; else lo = m + 1; } out.set(i, lo); } return out;
}

function stock(w: World): Bag { const list = [...TRADER.stock], out: Stack[] = []; while (out.length < TRADER.slots - 2 && list.length) { let q = w.rand() * list.reduce((s, l) => s + l[1], 0); const i = list.findIndex((l) => (q -= l[1]) <= 0), [k, , a, b] = list.splice(Math.max(0, i), 1)[0]!; out.push(make(k, Math.floor(lerp(a, b + 1, w.rand() * 0.999)), w.hour)); } return w.bagOf(out, TRADER.slots); }
/** Brings the boat in and sends it off again. Nobody sails here before the lamp of the lighthouse is lit. */
export function ferry(w: World) {
  const t = w.trader, h = w.hour % 24, here = w.here(); if (t.here) { if (w.hour > t.until && !here.some((p) => Math.hypot(p.x - t.x, p.z - t.z) < 6)) { t.here = false; t.next = w.hour + lerp(TRADER.every[0], TRADER.every[1], w.rand()); w.emit(null, { e: 'trader', on: false }); } return; }
  if (!w.tale.lit || w.hour < Math.max(t.next, w.tale.lit + TRADER.first) || h < TRADER.arrives[0] || h > TRADER.arrives[1] || !here.length) return; const p = here[0]!, s = w.land.shore.map((q) => ({ q, d: Math.hypot(q.x - p.home.x, q.z - p.home.z) + Math.hypot(q.x - p.x, q.z - p.z) * 0.5 })).filter((q) => !w.land.places.some((l) => Math.hypot(l.x - q.q.x, l.z - q.q.z) < 26)).sort((a, b) => a.d - b.d)[Math.floor(w.rand() * 4)]!.q;
  Object.assign(t, { x: s.x, z: s.z, ry: Math.atan2(-s.x, -s.z), here: true, until: w.hour + TRADER.stays, sold: {}, stock: stock(w), ask: TRADER.asks[Math.floor(w.rand() * TRADER.asks.length)]! }); w.emit(null, { e: 'trader', on: true, x: t.x, z: t.z });
}
/** Reads an untrusted list of [slot, how many] against a bag; null when any of it is not there. */
function lines(v: unknown, bag: Bag): [number, number][] | null { if (!Array.isArray(v) || v.length > bag.length) return null; const used = new Set<number>(), out: [number, number][] = []; for (const q of v as unknown[]) { if (!Array.isArray(q)) return null; const [i, n] = q as [unknown, unknown]; if (!Number.isInteger(i) || !Number.isInteger(n) || (i as number) < 0 || (i as number) >= bag.length || used.has(i as number)) return null; const s = bag[i as number]; if (!s || (n as number) < 1 || (n as number) > s.n) return null; used.add(i as number); out.push([i as number, n as number]); } return out; }
const copy = (b: Bag): Bag => b.map((s) => (s ? { ...s } : null));
function pull(b: Bag, l: [number, number][]): Stack[] { return l.map(([i, n]) => { const s = b[i]!, out = { ...s, n }; s.n -= n; if (!s.n) b[i] = null; return out; }); }
const see = (p: Player, l: Stack[]) => l.forEach((s) => { if (!p.seen.includes(s.k)) p.seen.push(s.k); });

/** One bargain with the ferryman, all or nothing: selling, buying or both. What is left over stays in his book under the player's name. */
export function deal(w: World, p: Player, m: Command) {
  const t = w.trader; if (!t.here || Math.hypot(t.x - p.x, t.z - p.z) > TRADER.reach + 2) return; const give = lines(m.give, p.bag), want = lines(m.want, t.stock); if (!give || !want || !give.length && !want.length) return w.no(p, 'deal');
  const rate = markup(t.trust, w.rule.price), { sum, sold } = paid(give.map(([i, n]) => ({ ...p.bag[i]!, n })), w.hour, t.ask, t.sold), cost = want.reduce((s, [i, n]) => s + asked(t.stock[i]!, w.hour, t.ask, rate) * n, 0), left = (p.credit ?? 0) + sum - cost; if (left < 0) return w.no(p, 'deal');
  const mine = copy(p.bag), his = copy(t.stock), out = pull(mine, give), got = pull(his, want); if (!fits(mine, got, w.hour)) return w.no(p, 'pack'); out.forEach((s) => add(his, s, w.hour)); p.bag = mine; t.stock = his; t.sold = sold; p.credit = left; /* crumbs make no friends */ if (sum + cost >= TRADER.counts) { t.trust++; deed(w, p, 'deal'); } see(p, got); if (got.length) w.emit(p.id, { e: 'got', items: got.map((s) => [s.k, s.n]) }); stall(w, null);
}
/** Shows the ferryman's goods to one player, or to all who look at them. */
export function stall(w: World, id: string | null) { const t = w.trader; for (const p of id === null ? w.here() : [w.players.get(id)!]) w.emit(p.id, { e: 'stall', stock: t.stock, ask: t.ask, rate: markup(t.trust, w.rule.price), sold: t.sold ?? {}, credit: p.credit ?? 0, open: id !== null }); }

const swapOf = (w: World, p: Player) => w.swaps.find((s) => s.a === p.id || s.b === p.id), other = (s: Swap, id: string) => (s.a === id ? s.b : s.a);
function tell(w: World, s: Swap) { for (const id of [s.a, s.b]) { const o = other(s, id), q = w.players.get(o)!; w.emit(id, { e: 'swap', with: q.name, mine: s.give[id], theirs: s.give[o]!.map(([i, n]) => ({ ...q.bag[i]!, n })), ok: s.ok[id], okThem: s.ok[o] }); } }
export function endSwap(w: World, p: Player) { const s = swapOf(w, p); if (!s) return; w.swaps.splice(w.swaps.indexOf(s), 1); for (const id of [s.a, s.b]) w.emit(id, { e: 'swap', with: '' }); }
/** Asking, laying out, agreeing. Both must agree to what lies there now. */
export function swap(w: World, p: Player, m: Command) {
  if (m.how === 'ask') { const q = w.players.get(String(m.id)); if (!q?.on || q === p || q.down || Math.hypot(q.x - p.x, q.z - p.z) > 6 || swapOf(w, p) || swapOf(w, q)) return; if (q.asks === p.id) { q.asks = ''; p.busy = q.busy = null; const s: Swap = { a: p.id, b: q.id, give: { [p.id]: [], [q.id]: [] }, ok: {} }; w.swaps.push(s); tell(w, s); } else { p.asks = q.id; w.emit(q.id, { e: 'asked', id: p.id }); } return; }
  const s = swapOf(w, p); if (!s) return; const q = w.players.get(other(s, p.id))!; if (m.how === 'end') return endSwap(w, p);
  if (m.how === 'put') { const l = lines(m.give, p.bag); if (!l) return; s.give[p.id] = l; s.ok = {}; return tell(w, s); }
  if (m.how !== 'ok') return; s.ok[p.id] = true; if (!s.ok[q.id]) return tell(w, s);
  const A = lines(s.give[p.id], p.bag), B = lines(s.give[q.id], q.bag); if (!A || !B) { s.ok = {}; return tell(w, s); } const a = copy(p.bag), b = copy(q.bag), fromA = pull(a, A), fromB = pull(b, B); if (!fits(a, fromB, w.hour) || !fits(b, fromA, w.hour)) { s.ok = {}; w.no(p, 'pack'); w.no(q, 'pack'); return tell(w, s); }
  p.bag = a; q.bag = b; see(p, fromB); see(q, fromA); w.emit(p.id, { e: 'got', items: fromB.map((i) => [i.k, i.n]) }); w.emit(q.id, { e: 'got', items: fromA.map((i) => [i.k, i.n]) }); endSwap(w, p);
}
/** Ends swaps whose people walked apart; what was laid out changes with the bag, so agreement falls. */
export function checkSwaps(w: World) { for (const s of [...w.swaps]) { const a = w.players.get(s.a)!, b = w.players.get(s.b)!; if (!a.on || !b.on || a.down || b.down || Math.hypot(a.x - b.x, a.z - b.z) > 8) endSwap(w, a); } }
