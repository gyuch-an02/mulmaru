// Stacks and slots.
import { base } from './mix.ts';
import { DRYING, FRESH, gunOf, ITEMS, JOIN, WATER, WORTH, type Item } from './data.ts';
/** `n` how many, `d` condition 0..1 for tools and clothes, `t` the hour it spoils, `q` how finely it is made, `w` the water in a vessel and `v` how many bottles of it, `r` how far it has ripened in a jar, 0..1. */
export interface Stack { k: string; n: number; d?: number; t?: number; q?: number; w?: string; v?: number; r?: number }
export type Bag = (Stack | null)[];
/** What a stack is good for: the water, if it is a vessel with some in it. */
export const inside = (s: Stack): Item => ITEMS[s.v ? s.w! : s.k]!;
/** Bottles of the water `k` in a pack, in bottles and in vessels. */
export const water = (b: Bag, k: string) => b.reduce((s, i) => s + (i?.k === k ? i.n : i?.v && i.w === k ? i.v : 0), 0);
/** Whether a stack is `k` or counts as it. */
export const is = (s: Stack, k: string) => s.k === k || ITEMS[s.k]!.as === k;
/** How many of `k` a pack has. Clean water counts wherever it is; other water only in bottles, for a pot takes it by the bottle. */
export const count = (b: Bag, k: string) => (k === 'water' ? water(b, k) : b.reduce((s, i) => s + (i && is(i, k) ? i.n : 0), 0));
/** How many of `k` a pack has that a rack can dry: what has dried already counts as the fresh thing elsewhere, never here. */
export const damp = (b: Bag, k: string) => b.reduce((s, i) => s + (i && is(i, k) && i.k !== DRYING[k]?.to ? i.n : 0), 0);
const free = (i: Stack | null, k: string) => (i && ITEMS[i.k]!.holds && (!i.v || i.w === k) ? ITEMS[i.k]!.holds! - (i.v ?? 0) : 0);
/** How much of the water `k` still goes into the bottles and vessels of a pack: two kinds never mix. */
export const room = (b: Bag, k: string) => b.reduce((s, i) => s + (i?.k === 'bottle' ? i.n : free(i, k)), 0);
/** Lets water out of a vessel. */
export function spill(i: Stack, n = i.v ?? 0) { i.v = (i.v ?? 0) - n; if (i.v <= 0) { delete i.v; delete i.w; } }
/** Fills vessels first, then bottles. Returns how many bottles were filled; they leave the pack and come back full through `give`. */
export function fill(b: Bag, k: string, n: number): number { for (const i of b) { const q = Math.min(n, free(i, k)); if (i && q > 0) { i.w = k; i.v = (i.v ?? 0) + q; n -= q; } } const q = Math.min(n, count(b, 'bottle')); take(b, 'bottle', q); return q; }
/** The water a vessel would take from the bottles of a pack, and how many bottles of it: clean water, or more of what is already in it. */
export function topped(b: Bag, i: number): [k: string, n: number] { const s = b[i] ?? null, k = s?.w ?? 'water'; return [k, Math.min(free(s, k), b.reduce((n, q) => n + (q?.k === k ? q.n : 0), 0))]; }
/** Pours bottles of the pack into the vessel at `i`. Returns how many bottles that empties. */
export function decant(b: Bag, i: number): number { const [k, n] = topped(b, i), s = b[i]!; let left = n; if (!n) return 0; for (let j = b.length - 1; j >= 0 && left > 0; j--) { const q = b[j]; if (q?.k !== k) continue; const c = Math.min(left, q.n); q.n -= c; left -= c; if (!q.n) b[j] = null; } s.w = k; s.v = (s.v ?? 0) + n; return n; }
/** Pours water out, vessels first. Returns how many bottles that empties. */
export function pour(b: Bag, k: string, n: number): number { for (const i of b) if (i?.v && i.w === k && n > 0) { const q = Math.min(n, i.v); spill(i, q); n -= q; } const q = n; for (let j = b.length - 1; j >= 0 && n > 0; j--) { const i = b[j]; if (i?.k === k) { const c = Math.min(n, i.n); i.n -= c; n -= c; if (!i.n) b[j] = null; } } return q - n; }
/** Takes all that is needed. Returns the bottles emptied by it. */
export const spend = (b: Bag, need: Record<string, number>) => Object.entries(need).reduce((s, [k, n]) => (k === 'water' ? s + pour(b, k, n) : (take(b, k, n), s)), 0);
export const weight = (b: Bag) => b.reduce((s, i) => s + (i ? ITEMS[i.k]!.kg * i.n + (i.v ?? 0) * WATER.kg : 0), 0);
export function make(k: string, n: number, hour: number): Stack { const it = ITEMS[k]!, s: Stack = { k, n }; if (it.tool || it.wear || it.lasts) s.d = 1; if (it.keeps) s.t = hour + it.keeps; return s; }
/** `q` of `s` join `i`: freshness and the wear of arrows even out over the whole stack. */
function blend(i: Stack, s: Stack, q: number) { const mean = (a: number, c: number) => (a * i.n + c * q) / (i.n + q); if (i.t !== undefined && s.t !== undefined) i.t = mean(i.t, s.t); if (ITEMS[i.k]!.lasts) i.d = mean(i.d ?? 1, s.d ?? 1); if (i.r || s.r) i.r = mean(i.r ?? 0, s.r ?? 0); i.n += q; }
/** Whether two stacks of a kind may lie together at this hour: what has gone bad never joins what has not, nor what is much fresher. */
export const alike = (i: Stack, s: Stack, hour: number) => i.k === s.k && (i.t === undefined || s.t === undefined || (i.t <= hour ? s.t <= hour : s.t > hour && Math.abs(i.t - s.t) <= ITEMS[i.k]!.keeps! * FRESH.apart));
/** Adds as much as fits and returns what is left over. */
export function add(b: Bag, s: Stack, hour = 0): number {
  const max = ITEMS[s.k]!.stack; let n = s.n;
  if (max > 1) for (const i of b) if (i && alike(i, s, hour) && i.n < max && n > 0) { const q = Math.min(n, max - i.n); blend(i, s, q); n -= q; }
  for (let j = 0; j < b.length && n > 0; j++) if (!b[j]) { const q = Math.min(n, max); b[j] = { ...s, n: q }; n -= q; }
  return n;
}
export function take(b: Bag, k: string, n: number): boolean { if (count(b, k) < n) return false; if (k === 'water') { pour(b, k, n); return true; } /* the thing itself goes before what only counts as it */ for (const own of [true, false]) for (let j = b.length - 1; j >= 0 && n > 0; j--) { const i = b[j]; if (i && (i.k === k) === own && is(i, k)) { const q = Math.min(n, i.n); i.n -= q; n -= q; if (!i.n) b[j] = null; } } return true; }
export const has = (b: Bag, need: Record<string, number>) => Object.entries(need).every(([k, n]) => count(b, k) >= n);
/** A worn tool made whole with another of its kind: where that one lies and how sound the first becomes. The plainest and most worn one goes. */
export function joins(b: Bag, i: number): { j: number; d: number } | null {
  const s = b[i]; if (s?.d === undefined || s.d >= 0.98 || !ITEMS[s.k]!.tool || ITEMS[s.k]!.stack > 1) return null; let j = -1;
  b.forEach((o, at) => { const x = b[j]; if (o && at !== i && o.k === s.k && (!x || (o.q ?? 0) < (x.q ?? 0) || ((o.q ?? 0) === (x.q ?? 0) && o.d! < x.d!))) j = at; });
  return j < 0 ? null : { j, d: Math.min(1, s.d + b[j]!.d! + JOIN.more) };
}
/** Moves a stack, merging or swapping; `n` moves only part of it. */
export function move(from: Bag, i: number, to: Bag, j: number, n?: number, hour = 0): void {
  const a = from[i], b = to[j]; if (!a || (from === to && i === j)) return; const q = Math.min(n ?? a.n, a.n), max = ITEMS[a.k]!.stack;
  if (!b) { to[j] = { ...a, n: q }; a.n -= q; if (!a.n) from[i] = null; } else if (alike(b, a, hour) && max > 1) { const m = Math.max(0, Math.min(q, max - b.n)); /* a camp from before may hold more than fits now */ if (m) blend(b, a, m); a.n -= m; if (!a.n) from[i] = null; } else if (q === a.n) { from[i] = b; to[j] = a; }
}
/** Tops up what `to` already has from slot `at` of `from` on, and never takes a new place. Returns how many things went over. */
export function topUp(from: Bag, to: Bag, at: number, hour = 0): number {
  let went = 0; for (let i = at; i < from.length; i++) for (let j = 0; j < to.length; j++) { const a = from[i], b = to[j]; if (!a || !b || !alike(b, a, hour)) continue; const q = Math.min(a.n, ITEMS[a.k]!.stack - b.n); if (q > 0) { move(from, i, to, j, q, hour); went += q; } }
  return went;
}
/** Which part of the pack a thing belongs to. */
export function partOf(k: string): string { const it: Item = ITEMS[k]!, t = it.tool?.kind; return it.book ? 'stuff' : it.eat || it.holds ? 'food' : it.cures ? 'care' : it.wear ? 'wear' : t === 'fire' || it.fuel ? 'fire' : it.tool || it.tip !== undefined || k === 'round' || k === 'bullet' ? 'tool' : 'stuff'; }
/** The ways a pack is put in order: like with like, the heaviest first, the rarest first. */
export const ORDERS = ['kind', 'heavy', 'rare'] as const;
export type Order = typeof ORDERS[number];
const PARTS = ['fire', 'food', 'care', 'wear', 'tool', 'stuff'];
/** How rare a stack is, for sorting: what is marked rare, then how well it is made, then its worth. */
export const rarity = (s: Stack) => (ITEMS[s.k]!.rare || ITEMS[base(s.k)]!.rare ? 1e4 : 0) + (s.q ?? 0) * 1e3 + (WORTH[base(s.k)] ?? 0);
/** Puts a pack in order from slot `from` on, stacks filled up. */
export function sort(b: Bag, from: number, hour = 0, by: Order = 'kind') {
  const order = Object.keys(ITEMS), at = (s: Stack) => { const k = base(s.k); return PARTS.indexOf(partOf(s.k)) * 1e4 + order.indexOf(ITEMS[k]!.as ?? k) + (ITEMS[k]!.as ? order.indexOf(k) / 1e4 : 0); };
  const rank = (s: Stack) => (by === 'heavy' ? weight([s]) : by === 'rare' ? rarity(s) : 0), cmp = (a: Stack, c: Stack) => rank(c) - rank(a) || at(a) - at(c) || (a.k < c.k ? -1 : +(a.k > c.k));
  const l = b.slice(from).filter((s): s is Stack => !!s).sort(cmp); b.fill(null, from); const rest = b.slice(from);
  const fill = () => l.every((s) => { if (s.d === undefined || ITEMS[s.k]!.lasts) return add(rest, s, hour) === 0; const j = rest.indexOf(null); if (j < 0) return false; rest[j] = s; return true; });
  /* a stack over the limit is split only while there is room for all: otherwise every stack stays as it was, for something would be lost */ if (!fill()) { rest.fill(null); l.forEach((s, i) => { rest[i] = s; }); }
  rest.sort((a, c) => (a && c ? cmp(a, c) : +!a - +!c)); rest.forEach((s, i) => { b[from + i] = s; });
}
/** Whether every stack goes in. It fills the bag it is given, so pass a copy. */
export const fits = (b: Bag, l: Stack[], hour = 0) => l.every((s) => add(b, s, hour) === 0);
/** Shots left in a pack for the bow or gun `k`. */
export const quiver = (bag: Bag, k: string) => (ITEMS[k]?.tool?.kind === 'bow' ? bag.reduce((n, s) => n + (s && ITEMS[s.k]!.lasts ? s.n : 0), 0) : count(bag, gunOf(k).ammo));
/** The arrow a bow takes next: the one that strikes deepest, and of two alike the straighter. */
export const nock = (bag: Bag) => bag.reduce<string | undefined>((b, s) => { const i = s && ITEMS[s.k]!, was = b && ITEMS[b]!; return i?.lasts && (!was || i.tip! > was.tip! || (i.tip === was.tip && (i.stray ?? 1) < (was.stray ?? 1))) ? s!.k : b; }, undefined);
