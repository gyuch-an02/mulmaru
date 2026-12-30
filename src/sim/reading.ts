// Books. One teaches nothing by itself: it makes a skill grow faster while it is practised, by as much of it as has been read.
// Reading takes hours, can be broken off anywhere, and a friend who sits beside the reader hears it too. Rules in design/gdd/people.md.
import { count, type Bag } from './bag.ts';
import { BOOK, FIRE, ITEMS, MOBS, TOGETHER, type Skill } from './data.ts';
import { clamp } from './rng.ts';
import type { Player, World } from './sim.ts';
import { bond } from './together.ts';
import { daylight } from './weather.ts';

type Reader = { skill: Partial<Record<Skill, number>>; pages: Record<string, number> };
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** The book of a skill in a volume from 1 to 3. */
export const bookOf = (k: Skill, vol: number) => `bk_${k}${vol > 1 ? vol : ''}`;
/** Hours that a whole book takes. */
export const lasts = (k: string) => BOOK.hours[(ITEMS[k]!.vol ?? 1) - 1]!;
/** The levels a book is for, in words. */
export const span = (k: string) => { const v = (ITEMS[k]!.vol ?? 1) - 1, from = (BOOK.upTo[v - 1] ?? 0) + 1, to = BOOK.upTo[v]!; return `${from === to ? '' : `${from}~`}${to}단계`; };
/** How much of a book someone has read, 0 to 1. */
export const readOf = (p: Pick<Reader, 'pages'>, k: string) => p.pages[k] ?? 0;
/** The books of a pack its owner has read to the end: these may be burnt. */
export const readOut = (p: Pick<Reader, 'pages'> & { bag: Bag }) => [...new Set(p.bag.flatMap((s) => (s && ITEMS[s.k]!.book && readOf(p, s.k) >= 1 ? [s.k] : [])))];
/** What lights a fire: dry fibre, or without enough of it a book that was read out, unless its last copy is `laid` as fuel. */
export const tinderOf = (p: Pick<Reader, 'pages'> & { bag: Bag }, laid: Record<string, number> = {}): [string, number] | undefined => { if (count(p.bag, 'fibre') - (laid.fibre ?? 0) >= FIRE.tinder) return ['fibre', FIRE.tinder]; const k = readOut(p).find((q) => count(p.bag, q) > (laid[q] ?? 0)); return k ? [k, 1] : undefined; };
/** Why a book is no use to someone at this level: all read, or its levels are behind them. */
export const teaches = (p: Reader, k: string, level: number) => !!ITEMS[k]?.book && readOf(p, k) < 1 && level < BOOK.upTo[(ITEMS[k]!.vol ?? 1) - 1]!;
/** How many times as fast a skill grows at this level, for what has been read. */
export function lore(p: Pick<Reader, 'pages'>, k: Skill, level: number): number { const i = BOOK.upTo.findIndex((n) => level < n); return i < 0 ? 1 : 1 + (BOOK.times[i]! - 1) * readOf(p, bookOf(k, i + 1)); }

/** Whether a beast that hunts people is within `far` metres of any of them. */
export const prowls = (w: World, who: Player[], far: number) => [...w.mobs.values()].some((m) => ['hunter', 'temper', 'ambush'].includes(MOBS[m.k]!.mind) && who.some((p) => dist(p, m) < far));
/** Whether there is light to read by: the day, a fire, or a lamp in somebody's hand. */
export const lit = (w: World, p: Player) => daylight(w.hour) > BOOK.light || !!w.fireNear(p.x, p.z) || w.here().some((q) => w.held(q)?.it.tool?.kind === 'light' && dist(p, q) < BOOK.near);
/** The one whose reading this friend sits and listens to. */
export const heard = (w: World, p: Player) => (p.busy || p.asleep || p.down || p.pose !== 'sit' ? undefined : w.here().find((q) => q !== p && q.busy?.book && dist(p, q) < BOOK.near));
/** Whether someone reads or listens, and so has nothing else to do while the hours go by. */
export const absorbed = (w: World, p: Player) => !!p.busy?.book || !!heard(w, p);

/** Why someone cannot read here and now, or nothing. */
const kept = (w: World, p: Player) => (prowls(w, [p], BOOK.alarm) ? 'prowl' : !lit(w, p) ? 'dark' : p.body.food < 1 || p.body.water < 3 || p.body.warm < 8 ? 'weak' : '');
/** Begins to read a book of the pack for some hours. */
export function open(w: World, p: Player, k: string, h: unknown, level: number) {
  if (!teaches(p, k, level)) return w.no(p, 'read'); const why = kept(w, p); if (why) return w.no(p, why);
  const left = lasts(k) * (1 - readOf(p, k)), n = Math.min(left, clamp(Number(h) || left, BOOK.step, left < BOOK.step ? BOOK.step : left));
  w.start(p, 'read', n * 60, () => {}, true, undefined, k); p.busy!.until = Infinity; p.busy!.book = w.hour + n;
}
/** Closes the book and tells how far it was read. */
export function shut(w: World, p: Player, why = '') { const k = p.busy?.k; if (!p.busy?.book || !k) return; p.busy = null; w.emit(p.id, { e: 'busy', what: '', secs: 0 }); w.emit(p.id, { e: 'shut', k, n: readOf(p, k), why }); }
/** Turns the pages for `h` hours, for the reader and whoever listens. */
export function readOn(w: World, p: Player, h: number, levelOf: (q: Player, k: Skill) => number) {
  const b = p.busy; if (!b?.book || !b.k) return; const k = b.k, skill = ITEMS[k]!.book!, why = !count(p.bag, k) ? 'gone' : kept(w, p); if (why) return shut(w, p, why);
  /* never past the hour that was chosen, however long this step is */ const n = Math.min(h, Math.max(0, b.book - (w.hour - h))) / lasts(k);
  const over = readOf(p, k) + n > 1 - 1e-6; for (const q of [p, ...w.here().filter((q) => heard(w, q) === p)]) {
    if (q !== p) bond(w, p, q, 'read', h); if (!teaches(q, k, levelOf(q, skill))) continue;
    q.pages[k] = Math.min(1, readOf(q, k) + n); if (q.pages[k]! > 1 - (over ? BOOK.late : 1e-6)) { q.pages[k] = 1; w.tally(q, 'read'); w.emit(q.id, { e: 'learnt', k }); }
  }
  if (readOf(p, k) >= 1 || w.hour >= b.book) shut(w, p);
}
