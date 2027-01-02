// What a person knows how to make. A way of making shows itself once everything that goes into it has been seen, or can be
// made at once from what has been seen, and once there is a use for it (`AFTER`). Rules in design/gdd/items-and-crafting.md.
import { AFTER, BUILDS, CROPS, DRYING, FERMENT, ITEMS, MOBS, RECIPES, STOCK } from './data.ts';
import { BREWS, MIXES } from './mix.ts';
import { needs, SITES } from './sites.ts';

/** What the ways of making are judged by. */
export interface Knows {
  /** things held at least once */ seen: ReadonlySet<string>;
  /** kinds of buildings somebody has put up on this island */ stood?: ReadonlySet<string>;
  /** creatures in the book of this island */ met?: Readonly<Record<string, unknown>>;
  /** what was seen in a camp from before the ways opened one by one: nothing it showed goes away */ before?: readonly string[];
}
/** How a row of the book is called: `r` and its place among the recipes, `m` and a mixture, `b` and a building. */
export type Way = string;

/** Groups of things that `AFTER` names at once. */
const KINDS: Record<string, string[]> = {
  '#seed': Object.keys(ITEMS).filter((k) => k.startsWith('seed_') || Object.hasOwn(CROPS, k)), '#dries': Object.keys(DRYING), '#ferments': Object.keys(FERMENT),
  '@flock': Object.keys(STOCK).filter((k) => !STOCK[k]!.steed), '@steed': Object.keys(STOCK).filter((k) => STOCK[k]!.steed), '@beast': Object.keys(MOBS).filter((k) => !STOCK[k] && (MOBS[k]!.mind === 'hunter' || MOBS[k]!.mind === 'temper' || MOBS[k]!.mind === 'thief')),
};
/** Whether one of the words of `AFTER` holds: a thing held, `b:` a building, `#` a group of things, `@` a group of creatures. */
export const holds = (w: string, q: Knows): boolean => (w[0] === '@' ? KINDS[w]!.some((k) => q.met && Object.hasOwn(q.met, k)) : w[0] === '#' ? KINDS[w]!.some((k) => q.seen.has(k)) : w.startsWith('b:') ? !!q.stood?.has(w.slice(2)) : q.seen.has(w) || Object.hasOwn(MIXES, w) && [...q.seen].some((k) => BREWS[k]?.mix === w));
const all = (l: Record<string, unknown>, s: ReadonlySet<string>) => Object.keys(l).every((k) => s.has(k));
/** Where it is worked on: a fire is anywhere, every other place has to have been built. */
const STANDS: Record<string, string[]> = { kiln: ['kiln', 'furnace'] }, set = (at: string | undefined, q: Knows) => !at || at === 'fire' || (STANDS[at] ?? [at]).some((k) => q.stood?.has(k));
/** The plain make of a mixture or the recipe itself: its pot and its place. */
const recipe = (w: Way) => (w[0] === 'r' ? RECIPES[Number(w.slice(1))]! : w[0] === 'm' ? BREWS[w.slice(1)]!.r : null);
const mixable = (k: string, s: ReadonlySet<string>) => { const M = MIXES[k]!; return all(M.with ?? {}, s) && M.seats.every((q) => q.free || Object.keys(q.of).some((m) => s.has(m))); };
const placed = (k: string, s: ReadonlySet<string>) => { const S = SITES[k]; return !S ? all(BUILDS[k]!.in, s) : all(S.with ?? {}, s) && S.seats.every((q) => q.free || Object.entries(q.of).some(([m, b]) => s.has(m) && all(b.also ?? {}, s))); };
/** What has been seen, and what hands and a fire make of it in one step. */
function within(seen: ReadonlySet<string>): Set<string> {
  const out = new Set(seen), tools = new Set([...seen].map((k) => ITEMS[k]?.tool?.kind));
  for (const r of RECIPES) if ((!r.mix || r.out === r.mix) && (!r.at || r.at === 'fire') && (!r.tool || tools.has(r.tool)) && (!r.ware || seen.has(r.ware)) && (r.mix ? mixable(r.mix, seen) : all(r.in, seen))) out.add(r.out);
  return out;
}
/** The rule older camps went by: one of its materials was enough. */
const loose = (w: Way, s: ReadonlySet<string>) => { const k = w.slice(1), r = RECIPES[Number(k)], l = w[0] === 'r' ? [...Object.keys(r!.in), r!.out] : w[0] === 'm' ? [k, ...Object.keys(BREWS[k]!.r.in), ...MIXES[k]!.seats.flatMap((q) => Object.keys(q.of))] : [k, ...Object.keys(needs(k)), ...(SITES[k]?.seats.flatMap((q) => Object.keys(q.of)) ?? [])]; return l.some((q) => s.has(q)); };
/** Every row there can be. */
export const WAYS: Way[] = [...RECIPES.flatMap((r, i) => (!r.mix ? [`r${i}`] : r.out === r.mix ? [`m${r.mix}`] : [])), ...Object.keys(BUILDS).map((k) => `b${k}`)];
/** What comes of a row. */
export const makes = (w: Way): string => (w[0] === 'r' ? RECIPES[Number(w.slice(1))]!.out : w.slice(1));
/** The rows of the book this person can read. */
export function opened(q: Knows): Set<Way> {
  const near = within(q.seen), before = q.before && new Set(q.before), out = new Set<Way>();
  for (const w of WAYS) {
    const k = makes(w), r = recipe(w), build = w[0] === 'b', after = AFTER[build ? `b:${k}` : k];
    const had = build ? q.stood?.has(k) : q.seen.has(k) || (w[0] === 'm' && holds(k, q)), can = (!after || after.some((a) => holds(a, q))) && (!r ? placed(k, near) : (w[0] === 'm' ? mixable(k, near) : all(r.in, near)) && (!r.ware || q.seen.has(r.ware)) && set(r.at, q));
    if (had || can || (before && loose(w, before))) out.add(w);
  }
  // One who has slept under a lean-to sees the house it can grow into.
  if (q.stood?.has('leanto')) out.add('bhut'); return out;
}
