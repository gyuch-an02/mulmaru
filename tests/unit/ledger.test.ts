// The ferryman's book: selling now and buying later, and what care is worth. Rules in design/gdd/farming-and-trade.md.
import { beforeEach, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { DRYING, ITEMS, RAW, RECIPES, TRADER, WORTH } from '../../src/sim/data.ts';
import { seasonAt } from '../../src/sim/weather.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';
import { asked, ferry, fillUp, mark, markup, paid, price, prized, worth } from '../../src/sim/trade.ts';

let w: World, p: Player;
const at = (k: string) => p.bag.findIndex((s) => s?.k === k), his = (k: string) => w.trader.stock.findIndex((s) => s?.k === k), deal = (give: [number, number][], want: [number, number][]) => w.act(p.id, { c: 'deal', give, want });
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); w.nextEvent = 1e9; w.mobs.clear(); w.tale.lit = 1; w.hour = 24 * 3 + 8; w.trader.next = 0; ferry(w); p.x = w.trader.x; p.z = w.trader.z - 2; w.trader.ask = 'bone'; w.trader.stock = w.bagOf([make('iron', 2, w.hour)], TRADER.slots); p.bag.fill(null); });

it('test_selling_alone_is_written_down_and_buys_later', () => {
  add(p.bag, make('pearl', 2, w.hour)); deal([[at('pearl'), 2]], []); const had = p.credit!; expect(had).toBeGreaterThan(300); expect(count(p.bag, 'pearl')).toBe(0);
  const v = World.load(w.save()); expect(v.players.get(p.id)!.credit).toBe(had);
  const cost = asked(w.trader.stock[his('iron')]!, w.hour, w.trader.ask, markup(w.trader.trust, 1)); deal([], [[his('iron'), 1]]); expect(count(p.bag, 'iron')).toBe(1); expect(p.credit).toBe(had - cost);
});
it('test_nobody_buys_on_debt', () => { deal([], [[his('iron'), 1]]); expect(count(p.bag, 'iron')).toBe(0); expect(p.credit ?? 0).toBe(0); deal([], []); expect(w.trader.trust).toBe(0); });
it('test_the_more_of_one_kind_the_less_he_gives_until_he_comes_again', () => {
  const one = mark(make('pearl', 1, 0), 0), all = paid([make('pearl', 20, 0)], 0, '').sum; expect(all).toBeLessThan(one * 20); expect(all).toBeGreaterThanOrEqual(one * 20 * TRADER.glut.least);
  /* in two goes it comes to the same */ const a = paid([make('pearl', 8, 0)], 0, ''), b = paid([make('pearl', 12, 0)], 0, '', a.sold); expect(a.sum + b.sum).toBe(all);
  add(p.bag, make('pearl', 5, w.hour)); deal([[at('pearl'), 5]], []); expect(w.trader.sold!.pearl).toBeGreaterThan(0); p.x += 90; w.hour += 30; ferry(w); w.hour = 24 * 12 + 8; w.trader.next = 0; ferry(w); expect(w.trader.here).toBe(true); expect(w.trader.sold).toEqual({});
});
it('test_nothing_is_bought_and_sold_back_for_gain', () => { for (const rule of [0.9, 1, 1.15]) for (const k of Object.keys(WORTH).filter((q) => ITEMS[q])) for (const ask of ['', k]) { const s = make(k, 1, 0); expect(asked(s, 0, ask, markup(99, rule)), k).toBeGreaterThanOrEqual(mark(s, 0, ask)); } });
it('test_no_made_thing_is_worth_less_than_what_went_in', () => {
  const free = ['water', 'water_s', 'water_d'], /* drying asks no salt, so it is the cheaper way */ hung = Object.values(DRYING).map((d) => d.to);
  for (const k of new Set(RECIPES.map((r) => r.out))) { if (RAW.includes(k) || free.includes(k) || hung.includes(k)) continue; const least = Math.min(...RECIPES.filter((r) => r.out === k).map((r) => Object.entries(r.in).reduce((s, [i, n]) => s + (free.includes(i) ? 0 : price(i) * n), 0) / (r.n ?? 1))); expect(price(k) + 1e-6, k).toBeGreaterThanOrEqual(least); }
});
it('test_sticks_win_no_trust', () => { add(p.bag, make('stick', 2, w.hour)); deal([[at('stick'), 1]], []); expect(w.trader.trust).toBe(0); expect(p.credit).toBe(3); });
it('test_filling_up_keeps_what_lies_there_and_takes_the_commonest_first', () => {
  const bag = [make('pearl', 3, 0), make('stick', 10, 0), make('axe', 1, 0), make('rope', 8, 0), make('fur', 2, 0), null], sum = (m: Map<number, number>) => paid([...m].map(([i, n]) => ({ ...bag[i]!, n })), 0, '').sum;
  const a = fillUp(bag, new Map([[4, 1]]), 200, 0, ''); expect(a.get(4)).toBe(1); expect(a.get(1)).toBe(10); expect(a.has(0)).toBe(false); expect(a.has(2)).toBe(false); expect(sum(a)).toBeGreaterThanOrEqual(200); /* one less would not do */ a.set(3, a.get(3)! - 1); expect(sum(a)).toBeLessThan(200);
  const all = fillUp(bag, new Map(), 1e9, 0, ''); expect([...all].sort()).toEqual([[0, 3], [1, 10], [3, 8], [4, 2]]); expect([...fillUp(bag, new Map(), 0, 0, '')]).toEqual([]);
});
it('test_a_dish_in_season_is_worth_more_and_what_is_only_picked_is_not', () => {
  const at = (k: string) => { for (let h = 12; ; h += 24) if (seasonAt(h).k === k) return h; }, one = (k: string, h: number) => worth({ k, n: 1 }, 1, h);
  expect(one('namul', at('spring'))).toBeCloseTo(one('namul', at('summer')) * TRADER.season); expect(one('naeng', at('spring'))).toBe(one('naeng', at('summer'))); expect(one('kimchi', at('winter'))).toBeCloseTo(one('kimchi', at('summer')) * TRADER.season);
  expect(prized('axe', at('spring'))).toBe(false); for (const ask of ['', 'namul']) expect(asked(make('namul', 1, at('spring')), at('spring'), ask, markup(99, 0.9))).toBeGreaterThanOrEqual(mark(make('namul', 1, at('spring')), at('spring'), ask));
});
