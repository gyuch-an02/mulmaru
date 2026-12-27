// Stacks and slots.
import { ARROWS, gunOf, ITEMS } from './data.ts';
/** `n` how many, `d` condition 0..1 for tools and clothes, `t` the hour it spoils, `q` how finely it is made. */
export interface Stack { k: string; n: number; d?: number; t?: number; q?: number }
export type Bag = (Stack | null)[];
export const count = (b: Bag, k: string) => b.reduce((s, i) => s + (i?.k === k ? i.n : 0), 0);
export const weight = (b: Bag) => b.reduce((s, i) => s + (i ? ITEMS[i.k]!.kg * i.n : 0), 0);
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
export function take(b: Bag, k: string, n: number): boolean { if (count(b, k) < n) return false; for (let j = b.length - 1; j >= 0 && n > 0; j--) { const i = b[j]; if (i?.k === k) { const q = Math.min(n, i.n); i.n -= q; n -= q; if (!i.n) b[j] = null; } } return true; }
export const has = (b: Bag, need: Record<string, number>) => Object.entries(need).every(([k, n]) => count(b, k) >= n);
/** Moves a stack, merging or swapping; `n` moves only part of it. */
export function move(from: Bag, i: number, to: Bag, j: number, n?: number): void {
  const a = from[i], b = to[j]; if (!a || (from === to && i === j)) return; const q = Math.min(n ?? a.n, a.n), max = ITEMS[a.k]!.stack;
  if (!b) { to[j] = { ...a, n: q }; a.n -= q; if (!a.n) from[i] = null; } else if (b.k === a.k && max > 1) { const m = Math.min(q, max - b.n); if (m) blend(b, a, m); a.n -= m; if (!a.n) from[i] = null; } else if (q === a.n) { from[i] = b; to[j] = a; }
}
/** Puts a pack in order from slot `from` on: like with like, stacks filled up. */
export function sort(b: Bag, from: number) { const order = Object.keys(ITEMS), l = b.slice(from).filter((s): s is Stack => !!s).sort((a, c) => order.indexOf(a.k) - order.indexOf(c.k)); b.fill(null, from); const rest = b.slice(from); for (const s of l) if (s.d !== undefined && !ITEMS[s.k]!.lasts) rest[rest.indexOf(null)] = s; else add(rest, s); rest.sort((a, c) => (a ? order.indexOf(a.k) : 1e9) - (c ? order.indexOf(c.k) : 1e9)); rest.forEach((s, i) => { b[from + i] = s; }); }
/** Whether every stack goes in. It fills the bag it is given, so pass a copy. */
export const fits = (b: Bag, l: Stack[]) => l.every((s) => add(b, s) === 0);
/** Shots left in a pack for the bow or gun `k`. */
export const quiver = (bag: Bag, k: string) => (k === 'bow' ? ARROWS : [gunOf(k).ammo]).reduce((n, a) => n + count(bag, a), 0);
