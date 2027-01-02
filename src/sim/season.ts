// What is in season: each food has its time of the year, and eaten then its good lasts longer. Rules in design/gdd/items-and-crafting.md.
import { ITEMS, MEAL, RECIPES } from './data.ts';
import { base, BREWS } from './mix.ts';
import { seasonAt } from './weather.ts';

export type Season = ReturnType<typeof seasonAt>['k'];
const LIST: Record<Season, string[]> = {
  spring: ['naeng', 'dallae', 'herb', 'juksun', 'razor', 'snapper', 'jogi', 'seaweed', 'sora', 'meongge', 'kimchi_o'],
  summer: ['potato', 'barley', 'berry', 'cabbage', 'yeolmu', 'yeol', 'eel', 'trout', 'mullet', 'rockfish', 'parrotfish', 'seonggye', 'jeonbok'],
  autumn: ['mushroom', 'goguma', 'apple', 'pumpkin', 'bap', 'dotori', 'eunhaeng', 'yuzu', 'persimmon', 'deodeok', 'crab', 'octopus', 'goby', 'mackerel', 'salmon', 'honey', 'kkak'],
  winter: ['napa', 'radish', 'kimchi', 'dong', 'gim_r', 'mussel', 'flounder', 'herring', 'cod', 'yellowtail', 'barracuda', 'haesam', 'muneo'],
};
/** The one season of each food that has one. All others are as good the whole year. */
export const SEASONAL: Record<string, Season> = Object.fromEntries(Object.entries(LIST).flatMap(([s, l]) => l.map((k) => [k, s as Season])));
const known = new Map<string, Season[]>();
/** The seasons of a food: its own, or those of what it was made from. */
export function seasonsOf(k: string): Season[] {
  const had = known.get(k); if (had) return had; known.set(k, []); const own = SEASONAL[k], w = BREWS[k], r = own || ITEMS[k]?.eat === undefined ? undefined : w?.r ?? RECIPES.find((q) => q.out === k);
  const l = own ? [own] : r ? [...new Set(Object.keys(r.in).flatMap((q) => (/* what goes sour in the jar is cooked in spring */ q === 'kimchi' ? [...seasonsOf(q), ...seasonsOf('kimchi_o')] : seasonsOf(q))))] : ITEMS[k]?.eat && base(k) !== k ? seasonsOf(base(k)) : [];
  known.set(k, l); return l;
}
/** Whether a food, raw or cooked, is in season at this hour of the world. */
export const ripeNow = (k: string, hour: number) => seasonsOf(k).includes(seasonAt(hour).k);
/** Times as long as ever the appetite from kimchi lasts when it is eaten now. */
export const inTime = (k: string, hour: number) => (ripeNow(k, hour) ? MEAL.season : 1);
/** Times as long as ever the good of a food lasts when it is eaten now: in season, and with kimchi in it or eaten a while before (`zest`). The two are added, not multiplied. */
export const longer = (k: string, hour: number, zest = false) => 1 + addsTo(k, hour, zest).reduce((n, [, share]) => n + share, 0);
/** What makes the good of a food last longer when it is eaten now, each with the share of its own hours that it adds: the season, kimchi in the food itself, or kimchi eaten a while before. */
export function addsTo(k: string, hour: number, zest = false): ['season' | 'within' | 'before', number][] {
  const l: ReturnType<typeof addsTo> = []; if (ripeNow(k, hour)) l.push(['season', MEAL.season - 1]);
  if (ITEMS[k]?.eat?.zest) l.push(['within', MEAL.zest - 1]); else if (zest) l.push(['before', MEAL.zest - 1]); return l;
}
