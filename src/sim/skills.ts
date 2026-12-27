// Getting better at things, luck, and what has been achieved. Rules in design/gdd/events-and-luck.md.
import { CARRY, DEED, DEEDS, DIFFICULTY, FIGHT, ITEMS, LUCK, SKILL, type Buff, type Skill } from './data.ts';
import type { Stack } from './bag.ts';
import type { Player, World } from './sim.ts';
import { clamp } from './rng.ts';

/** Level 0 to 5 of a skill. */
export const level = (p: { skill: Partial<Record<Skill, number>> }, k: Skill) => SKILL.xp.filter((x) => (p.skill[k] ?? 0) >= x).length;
/** How much less time a practised hand needs. */
export const quick = (p: Player, k: Skill) => 1 - SKILL.faster * level(p, k);
/** Adds practice and tells the player when a level is reached. */
export function practise(w: World, p: Player, k: Skill, n = 1) { const was = level(p, k); p.skill[k] = (p.skill[k] ?? 0) + n; const now = level(p, k); if (now > was) w.emit(p.id, { e: 'skill', k, l: now }); }
/** Chance added to anything that depends on luck. */
export function luck(p: Player, diff: string) { let l = DIFFICULTY[diff]!.luck; const had = new Set<string>(); for (const s of p.bag) if (s && !had.has(s.k)) { had.add(s.k); l += ITEMS[s.k]!.luck ?? 0; } return Math.min(LUCK.most, l); }
/** Quality of something just made: 0 plain, 1 fine, 2 superb. */
export function quality(w: World, p: Player) { const c = LUCK.fine + LUCK.perCraft * level(p, 'craft') + luck(p, w.diff); return w.rand() < c ? (w.rand() < LUCK.superb ? 2 : 1) : 0; }
export const better = (s: Stack | null | undefined) => LUCK.quality[s?.q ?? 0]!;
/** Finished deeds. */
export const done = (d: Record<string, number>) => Object.keys(DEEDS).filter((k) => (d[k] ?? 0) >= DEEDS[k]!.n).length;
/** Counts towards a deed; `to` sets the count instead. */
export function deed(w: World, p: Player, k: string, to?: number) { const n = DEEDS[k]!.n, was = p.deeds[k] ?? 0; if (was >= n) return; p.deeds[k] = Math.min(n, to ?? was + 1); if (p.deeds[k] >= n) w.emit(p.id, { e: 'deed', k }); }
/** Kilograms carried without slowing, with a pack frame and what experience gives. */
export function carry(p: { wear?: Record<string, Stack | null>; deeds?: Record<string, number> }) { let x = done(p.deeds ?? {}) * DEED.carry; for (const s of Object.values(p.wear ?? {})) if (s) x += ITEMS[s.k]!.wear?.carry ?? 0; return { free: CARRY.free + x, max: CARRY.max + x }; }
export const breathMax = (p: { deeds: Record<string, number> }) => FIGHT.breath + done(p.deeds) * DEED.breath;
/** Share of a blow the clothes stop. */
export const guard = (p: Player) => clamp(Object.values(p.wear).reduce((g, s) => g + (s ? (ITEMS[s.k]!.wear!.guard ?? 0) * (0.4 + 0.6 * (s.d ?? 1)) * better(s) : 0), 0), 0, FIGHT.guardMax);
export const has = (p: Player, b: Buff) => (p.buffs[b] ?? 0) > 0;
