// Getting better at things, luck, and what has been achieved. Rules in design/gdd/events-and-luck.md.
import { DRINK, BOOK, DISHES, BULKY, SPLIT, CARRY, DEED, DEEDS, DIFFICULTY, FIGHT, HURTS, ITEMS, HUNT, KNOW, LUCK, PERKS, RAW, RECIPES, SKILL, SKILLS, type Buff, type Part, type Recipe, type Skill } from './data.ts';
import { bookOf, lore, readOf, teaches as opens } from './reading.ts';
import { count, weight, type Bag, type Stack } from './bag.ts';
import { base, BREWS } from './mix.ts';
import type { Player, World } from './sim.ts';
import { extra, share, type Made } from './person.ts';
import { clamp } from './rng.ts';

/** Level 0 to 5 of a skill. */
export const level = (p: { skill: Partial<Record<Skill, number>> }, k: Skill) => SKILL.xp.filter((x) => (p.skill[k] ?? 0) >= x).length;
/** True once a player has this trick. */
export const knows = (p: { perks?: string[] }, k: string) => !!p.perks?.includes(k);
type Learner = { skill: Partial<Record<Skill, number>>; perks?: string[] };
/** The levels of all skills together. */
export const levels = (p: Learner) => (Object.keys(SKILLS) as Skill[]).reduce((s, k) => s + level(p, k), 0);
/** How far someone has come towards a trick: the levels reached in what it needs. */
export const reached = (p: Learner, k: string) => { const [of] = PERKS[k]!.need; return of === 'all' ? levels(p) : level(p, of); };
/** Tricks are never chosen: each comes by itself with the practice it needs. Adds and returns the new ones. */
export function ripen(p: Learner & { perks: string[] }): string[] { const fresh = Object.keys(PERKS).filter((k) => !knows(p, k) && reached(p, k) >= PERKS[k]!.need[1]); p.perks.push(...fresh); return fresh; }
/** How strongly a pack smells of raw meat, 0 to 1. */
export const scent = (b: Bag) => Math.min(1, b.reduce((s, i) => s + (i && RAW.includes(i.k) ? ITEMS[i.k]!.kg * i.n : 0), 0) / HUNT.reek);
/** What mends the tool or garment `k`, out of what this pack holds: what it asks for before anything else, or its usual material. */
export function mends(k: string, bag: Bag): string | undefined { const it = ITEMS[k]!, also = it.tool?.also; return also && count(bag, also) ? also : it.tool?.fix ?? it.wear?.fix; }
/** What comes of picking a garment or tool apart, or null when nothing would. */
export function scraps(s: Stack, p: { perks?: string[] } = {}): [string, number] | null { const cut = SPLIT[s.k]; if (cut) return [cut.to, cut.n]; const it = ITEMS[s.k]!, fix = it.tool?.fix ?? it.wear?.fix; if (!fix || it.rare || it.tool?.kind === 'light') return null; const r = BREWS[s.k]?.r ?? RECIPES.find((q) => q.out === s.k), n = (r ? r.in[fix] ?? 1 : 3) * (0.3 + 0.3 * (s.d ?? 1)) * (knows(p, 'salvage') ? 1.4 : 1); return [fix, Math.max(1, Math.floor(n))]; }
/** How much less time a practised hand needs. */
export const quick = (p: Parameters<typeof level>[0], k: Skill) => 1 - SKILL.faster * level(p, k);
/** Adds practice, more of it to one who has read about it, and tells the player when a level is reached. */
export function practise(w: World, p: Player, k: Skill, n = 1) { const was = level(p, k); p.skill[k] = (p.skill[k] ?? 0) + n * share(p, 'learn') * lore(p, k, was); const now = level(p, k); if (now > was) { w.emit(p.id, { e: 'skill', k, l: now }); for (const q of ripen(p)) w.emit(p.id, { e: 'learned', k: q }); } }
/** Chance added to anything that depends on luck. */
export function luck(p: { bag: Bag; made?: Made }, diff: string) { let l = DIFFICULTY[diff]!.luck + extra(p, 'luck'); const had = new Set<string>(); for (const s of p.bag) if (s && !had.has(s.k)) { had.add(s.k); l += ITEMS[s.k]!.luck ?? 0; } return Math.min(LUCK.most, l); }
/** Who tries: the page knows this much of its own player too. */
type Hand = { bag: Bag; skill: Partial<Record<Skill, number>> };
/** Chance that a try fails. `hard` is 1 for a thing of common difficulty. */
export const slip = (p: Hand, k: Skill, diff: string, hard = 1) => { const c = SKILL.fail[k] * hard * (1 - SKILL.ease * level(p, k)) * DIFFICULTY[diff]!.fail; return c > 0 ? clamp(c - luck(p, diff) * SKILL.lucky, 0, 0.9) : 0; };
/** The book on cooking that helps at this level, if there is one. */
export const cookbook = (l: number) => { const i = BOOK.upTo.findIndex((n) => l < n); return i < 0 ? undefined : bookOf('cook', i + 1); };
/** The level of cooking someone reaches: their own, and one more with the book of that level read out or a better cook beside them. */
export function reach(p: { skill: Partial<Record<Skill, number>>; pages: Record<string, number> }, beside: Parameters<typeof level>[0][]) { const l = level(p, 'cook'), k = cookbook(l); return l + (beside.some((q) => level(q, 'cook') > l) || (k && readOf(p, k) >= 1) ? 1 : 0); }
/** The level of cooking still missing for a dish: 0 when it can be made. */
export const lacksLevel = (k: string, reached: number, dishes: readonly string[]) => { const n = DISHES[base(k)] ?? 0; return n > reached && !dishes.includes(base(k)) ? n : 0; };
/** The skill a recipe needs. */
export const skillFor = (r: Recipe): Skill => ((r.at === 'fire' && r.group !== 'basic') || r.shared ? 'cook' : 'craft');
/** Chance that a recipe goes wrong. Water always boils and nobody fails at dressing a wound. */
export const spoils = (p: Hand, r: Recipe, diff: string) => { const k = skillFor(r) as 'cook' | 'craft', H = SKILL.hard; return r.out === 'water' || r.group === 'care' || r.shared || !Object.keys(r.in).length ? 0 : slip(p, k, diff, clamp(r.secs / H[k], H.least, H.most)); };
/** What a failure costs: about half, always something, never the rare things. */
export function wasted(need: Record<string, number>, share = SKILL.waste) { const out: Record<string, number> = {}; let first = true; for (const [k, n] of Object.entries(need)) { if (ITEMS[k]!.rare && !ITEMS[k]!.eat) continue; const q = Math.max(first ? 1 : 0, Math.floor(n * share)); first = false; if (q) out[k] = q; } return out; }
/** Quality of something just made: 0 plain, 1 fine, 2 superb. */
export function quality(w: World, p: Player) { const c = LUCK.fine + LUCK.perCraft * level(p, 'craft') + (knows(p, 'eye') ? KNOW.eye : 0) + luck(p, w.diff); return w.rand() < c ? (w.rand() < LUCK.superb ? 2 : 1) : 0; }
export const better = (s: Stack | null | undefined) => LUCK.quality[s?.q ?? 0]!;
/** Finished deeds. */
export const done = (d: Record<string, number>) => Object.keys(DEEDS).filter((k) => (d[k] ?? 0) >= DEEDS[k]!.n).length;
/** Counts towards a deed; `to` sets the count instead. */
export function deed(w: World, p: Player, k: string, to?: number) { const n = DEEDS[k]!.n, was = p.deeds[k] ?? 0; if (was >= n) return; p.deeds[k] = Math.min(n, to ?? was + 1); if (p.deeds[k] >= n) w.emit(p.id, { e: 'deed', k }); }
/** What one of a thing weighs on this back: a frame bears bulky goods well. */
export const heft = (p: { wear?: Record<string, Stack | null> }, k: string) => ITEMS[k]!.kg * (BULKY.has(k) ? ITEMS[p.wear?.back?.k ?? '']?.wear?.bulk ?? 1 : 1);
/** What the whole pack weighs on this back. */
export const burden = (p: { bag: Bag; wear?: Record<string, Stack | null> }) => weight(p.bag) - p.bag.reduce((s, i) => s + (i ? (ITEMS[i.k]!.kg - heft(p, i.k)) * i.n : 0), 0);
/** Share of the strain of too heavy a load that the straps leave. */
export const strain = (p: { wear?: Record<string, Stack | null> }) => 1 - (ITEMS[p.wear?.back?.k ?? '']?.wear?.ease ?? 0);
/** Kilograms carried without slowing, with a pack frame and what experience gives. */
export function carry(p: { wear?: Record<string, Stack | null>; deeds?: Record<string, number>; perks?: string[]; made?: Made }) { let x = extra(p, 'carry') + done(p.deeds ?? {}) * DEED.carry + (knows(p, 'strap') ? KNOW.strap : 0); for (const s of Object.values(p.wear ?? {})) if (s) x += ITEMS[s.k]!.wear?.carry ?? 0; return { free: CARRY.free + x, max: CARRY.max + x }; }
export const breathMax = (p: { deeds: Record<string, number>; perks?: string[]; made?: Made }) => (FIGHT.breath + (knows(p, 'lungs') ? KNOW.lungs : 0) + done(p.deeds) * DEED.breath) * share(p, 'breath');
/** Share of a blow the clothes stop. */
export const guard = (p: Player) => clamp(Object.values(p.wear).reduce((g, s) => g + (s ? (ITEMS[s.k]!.wear!.guard ?? 0) * (0.4 + 0.6 * (s.d ?? 1)) * better(s) : 0), 0), 0, FIGHT.guardMax);
export const has = (p: Player, b: Buff) => (p.buffs[b] ?? 0) > 0;
/** What a person is hurt by, part by part. */
export type Hurts = Partial<Record<Part, number>>;
type Hurt = { hurts?: Hurts };
const at = (p: Hurt, ...l: Part[]) => l.reduce((s, k) => s + (p.hurts?.[k] ?? 0), 0);
/** What sore limbs leave of a blow, and of the breath coming back. */
export const blowOf = (p: Hurt) => 1 - HURTS.off.blow * at(p, 'armR');
export const breathOf = (p: Hurt) => 1 - HURTS.off.breath * at(p, 'body');
/** What sore legs leave of the pace, and how much faster a sore head tires. */
export const strideOf = (p: Hurt) => 1 - HURTS.off.pace * at(p, 'legR', 'legL');
export const wearyOf = (p: Hurt) => 1 + HURTS.off.tire * at(p, 'head');
/** The angle, in radians, within which a shot goes: narrower for a practised hand that holds still and takes its time. The page draws the same. */
export function spread(p: { skill: Partial<Record<Skill, number>>; made?: Made; drunk?: number; wear?: Record<string, Stack | null> } & Hurt, kind: 'bow' | 'gun' | 'stone', hold: number, moving = false, G: { sway: number; held: number; moving: number } = FIGHT.gun) {
  const k: Skill = kind === 'stone' ? 'hunt' : kind, calm = 1 - SKILL.ease * level(p, k), own = (1 + DRINK.sway * (p.drunk ?? 0)) * share(p, 'sway') * Object.values(p.wear ?? {}).reduce((s, w) => s - (w ? ITEMS[w.k]!.wear?.grip ?? 0 : 0), 1) * (1 + HURTS.off.sway * at(p, 'armR', 'armL') / 2);
  return own * (kind === 'gun' ? G.sway * (0.25 + 0.75 * calm) * (1 - G.held * hold) * (moving ? G.moving : 1) : kind === 'bow' ? 0.16 * (1 - hold) + SKILL.sway * calm : SKILL.sway * calm);
}
/** Whether a book still has something to teach. */
export const teaches = (p: { skill: Partial<Record<Skill, number>>; pages: Record<string, number> }, k: string) => !!ITEMS[k]?.book && opens(p, k, level(p, ITEMS[k]!.book!));
