// Stacks and slots.
import { ARROWS, gunOf, ITEMS, WATER, type Item } from './data.ts';
/** `n` how many, `d` condition 0..1 for tools and clothes, `t` the hour it spoils, `q` how finely it is made, `w` the water in a vessel and `v` how many bottles of it. */
export interface Stack { k: string; n: number; d?: number; t?: number; q?: number; w?: string; v?: number }
export type Bag = (Stack | null)[];
/** What a stack is good for: the water, if it is a vessel with some in it. */
export const inside = (s: Stack): Item => ITEMS[s.v ? s.w! : s.k]!;
/** Bottles of the water `k` in a pack, in bottles and in vessels. */
export const water = (b: Bag, k: string) => b.reduce((s, i) => s + (i?.k === k ? i.n : i?.v && i.w === k ? i.v : 0), 0);
/** How many of `k` a pack has. Clean water counts wherever it is; other water only in bottles, for a pot takes it by the bottle. */
export const count = (b: Bag, k: string) => (k === 'water' ? water(b, k) : b.reduce((s, i) => s + (i?.k === k ? i.n : 0), 0));
const free = (i: Stack | null, k: string) => (i && ITEMS[i.k]!.holds && (!i.v || i.w === k) ? ITEMS[i.k]!.holds! - (i.v ?? 0) : 0);
/** How much of the water `k` still goes into the bottles and vessels of a pack: two kinds never mix. */
export const room = (b: Bag, k: string) => b.reduce((s, i) => s + (i?.k === 'bottle' ? i.n : free(i, k)), 0);
/** Lets water out of a vessel. */
export function spill(i: Stack, n = i.v ?? 0) { i.v = (i.v ?? 0) - n; if (i.v <= 0) { delete i.v; delete i.w; } }
/** Fills vessels first, then bottles. Returns how many bottles were filled; they leave the pack and come back full through `give`. */
export function fill(b: Bag, k: string, n: number): number { for (const i of b) { const q = Math.min(n, free(i, k)); if (i && q > 0) { i.w = k; i.v = (i.v ?? 0) + q; n -= q; } } const q = Math.min(n, count(b, 'bottle')); take(b, 'bottle', q); return q; }
/** Pours water out, vessels first. Returns how many bottles that empties. */
export function pour(b: Bag, k: string, n: number): number { for (const i of b) if (i?.v && i.w === k && n > 0) { const q = Math.min(n, i.v); spill(i, q); n -= q; } const q = n; for (let j = b.length - 1; j >= 0 && n > 0; j--) { const i = b[j]; if (i?.k === k) { const c = Math.min(n, i.n); i.n -= c; n -= c; if (!i.n) b[j] = null; } } return q - n; }
/** Takes all that is needed. Returns the bottles emptied by it. */
export const spend = (b: Bag, need: Record<string, number>) => Object.entries(need).reduce((s, [k, n]) => (k === 'water' ? s + pour(b, k, n) : (take(b, k, n), s)), 0);
export const weight = (b: Bag) => b.reduce((s, i) => s + (i ? ITEMS[i.k]!.kg * i.n + (i.v ?? 0) * WATER.kg : 0), 0);
export function make(k: string, n: number, hour: number): Stack { const it = ITEMS[k]!, s: Stack = { k, n }; if (it.tool || it.wear || it.lasts) s.d = 1; if (it.keeps) s.t = hour + it.keeps; return s; }
/** `q` of `s` join `i`: freshness and the wear of arrows even out over the whole stack. */
function blend(i: Stack, s: Stack, q: number) { const mean = (a: number, c: number) => (a * i.n + c * q) / (i.n + q); if (i.t !== undefined && s.t !== undefined) i.t = mean(i.t, s.t); if (ITEMS[i.k]!.lasts) i.d = mean(i.d ?? 1, s.d ?? 1); i.n += q; }
/** Adds as much as fits and returns what is left over. */
export function add(b: Bag, s: Stack): number {
  const max = ITEMS[s.k]!.stack; let n = s.n;
  if (max > 1) for (const i of b) if (i && i.k === s.k && i.n < max && n > 0) { const q = Math.min(n, max - i.n); blend(i, s, q); n -= q; }
  for (let j = 0; j < b.length && n > 0; j++) if (!b[j]) { const q = Math.min(n, max); b[j] = { ...s, n: q }; n -= q; }
  return n;
}
export function take(b: Bag, k: string, n: number): boolean { if (count(b, k) < n) return false; if (k === 'water') { pour(b, k, n); return true; } for (let j = b.length - 1; j >= 0 && n > 0; j--) { const i = b[j]; if (i?.k === k) { const q = Math.min(n, i.n); i.n -= q; n -= q; if (!i.n) b[j] = null; } } return true; }
export const has = (b: Bag, need: Record<string, number>) => Object.entries(need).every(([k, n]) => count(b, k) >= n);
/** Moves a stack, merging or swapping; `n` moves only part of it. */
export function move(from: Bag, i: number, to: Bag, j: number, n?: number): void {
  const a = from[i], b = to[j]; if (!a || (from === to && i === j)) return; const q = Math.min(n ?? a.n, a.n), max = ITEMS[a.k]!.stack;
  if (!b) { to[j] = { ...a, n: q }; a.n -= q; if (!a.n) from[i] = null; } else if (b.k === a.k && max > 1) { const m = Math.max(0, Math.min(q, max - b.n)); /* a camp from before may hold more than fits now */ if (m) blend(b, a, m); a.n -= m; if (!a.n) from[i] = null; } else if (q === a.n) { from[i] = b; to[j] = a; }
}
/** Tops up what `to` already has from slot `at` of `from` on, and never takes a new place. Returns how many things went over. */
export function topUp(from: Bag, to: Bag, at: number): number {
  let went = 0; for (let i = at; i < from.length; i++) for (let j = 0; j < to.length; j++) { const a = from[i], b = to[j]; if (!a || !b || a.k !== b.k) continue; const q = Math.min(a.n, ITEMS[a.k]!.stack - b.n); if (q > 0) { move(from, i, to, j, q); went += q; } }
  return went;
}
/** Puts a pack in order from slot `from` on: like with like, stacks filled up. */
export function sort(b: Bag, from: number) { const order = Object.keys(ITEMS), l = b.slice(from).filter((s): s is Stack => !!s).sort((a, c) => order.indexOf(a.k) - order.indexOf(c.k)); b.fill(null, from); const rest = b.slice(from); for (const s of l) if (s.d !== undefined && !ITEMS[s.k]!.lasts) rest[rest.indexOf(null)] = s; else { const left = add(rest, s); /* an old stack over the limit stays over it when there is no room to split it */ if (left) rest.find((q) => q?.k === s.k)!.n += left; } rest.sort((a, c) => (a ? order.indexOf(a.k) : 1e9) - (c ? order.indexOf(c.k) : 1e9)); rest.forEach((s, i) => { b[from + i] = s; }); }
/** Whether every stack goes in. It fills the bag it is given, so pass a copy. */
export const fits = (b: Bag, l: Stack[]) => l.every((s) => add(b, s) === 0);
/** Shots left in a pack for the bow or gun `k`. */
export const quiver = (bag: Bag, k: string) => (k === 'bow' ? ARROWS : [gunOf(k).ammo]).reduce((n, a) => n + count(bag, a), 0);
