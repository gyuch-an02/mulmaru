import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make, type Bag } from '../../src/sim/bag.ts';
import { CROPS, EVENTS, ITEMS, RECIPES, SEASON, SECONDS_PER_HOUR, SKILL, WORTH } from '../../src/sim/data.ts';
import { fate, happen } from '../../src/sim/events.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';
import { carry, level, luck, practise, quality } from '../../src/sim/skills.ts';
import { ferry, markup, worth } from '../../src/sim/trade.ts';

let w: World, p: Player;
const run = (secs: number, dt = 0.1) => { for (let t = 0; t < secs; t += dt) w.tick(dt); };
const hours = (h: number) => { for (let t = 0; t < h * SECONDS_PER_HOUR; t += 0.5) { w.tick(0.5); p.body = { warm: 90, food: 90, water: 90, rest: 90, hp: 90 }; } };
const give = (k: string, n = 1) => add(p.bag, make(k, n, w.hour));
const place = (k: string, extra = {}) => w.put({ k, x: p.x + 1, z: p.z, ry: 0, ...extra });
const craft = (f: (r: (typeof RECIPES)[number]) => boolean) => w.act(p.id, { c: 'craft', i: RECIPES.findIndex(f) });
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); p.z -= 8; w.nextEvent = 1e9; w.trader.next = 1e9; w.mobs.clear(); w.drain(); });

describe('water and fire', () => {
  it('sea_water_boils_down_to_drink_and_salt', () => { const s = w.land.shore[0]!, r = Math.hypot(s.x, s.z); p.x = s.x * (1 + 9 / r); p.z = s.z * (1 + 9 / r); p.ry = Math.atan2(s.x, s.z); give('bottle'); w.act(p.id, { c: 'fill' }); run(4); expect(count(p.bag, 'water_s')).toBe(2); /* up on dry ground, out of the tide's reach */ p.x = s.x * (1 - 30 / r); p.z = s.z * (1 - 30 / r); place('fire', { fuel: 5, lit: true }); craft((r) => r.out === 'water' && !!r.back); run(26); w.act(p.id, { c: 'obj', id: [...w.objs.values()].find((o) => o.pans)!.id, how: 'lift' }); run(1); expect([count(p.bag, 'water'), count(p.bag, 'salt'), count(p.bag, 'bottle')]).toEqual([1, 1, 1]); });
  it('a_still_makes_water_in_the_sun', () => { const o = place('still', { n: 0 }); hours(12); expect(o.n).toBeGreaterThan(0.9); give('bottle', 1); w.act(p.id, { c: 'obj', id: o.id, how: 'take' }); expect(count(p.bag, 'water')).toBeGreaterThan(0); });
  it('wind_wet_and_rain_hinder_a_spark_and_resin_helps', () => { const o = place('fire', { fuel: 2, lit: false }), t = make('drill', 1, 0); p.wet = 0; const dry = w.spark(p, o, t).chance; p.wet = 1; const wet = w.spark(p, o, t); expect(wet.chance).toBeLessThan(dry); expect(wet.why).toBe('wethands'); give('resin'); expect(w.spark(p, o, t).chance).toBeGreaterThan(wet.chance); });
  it('caves_drip_shelter_and_hold_something', () => { const c = w.land.places.filter((q) => q.kind === 'cave'); expect(c.length).toBe(4); for (const q of c) { expect(w.roofAt(q.x, q.z)).toBeTruthy(); expect([...w.objs.values()].some((o) => o.k === 'pool' && Math.hypot(o.x - q.x, o.z - q.z) < 4)).toBe(true); } });
});

describe('skill and luck', () => {
  it('practice_raises_levels_and_announces_them', () => { practise(w, p, 'fish', SKILL.xp[0]!); expect(level(p, 'fish')).toBe(1); expect(w.drain().some((o) => o.ev.e === 'skill')).toBe(true); });
  it('charms_raise_luck_once_each_and_quality_follows', () => { const a = luck(p, 'normal'); give('clover'); give('clover'); expect(luck(p, 'normal')).toBeCloseTo(a + 0.05); const n = (f: () => void) => { f(); let q = 0; for (let i = 0; i < 3000; i++) if (quality(w, p)) q++; return q; }; const low = n(() => {}); expect(n(() => { p.skill.craft = 999; })).toBeGreaterThan(low * 1.5); });
  it('a_pack_frame_carries_more', () => { const a = carry(p).free; p.wear.back = make('frame', 1, 0); expect(carry(p).free).toBe(a + ITEMS.frame!.wear!.carry!); });
});

describe('happenings', () => {
  it.each(Object.keys(EVENTS))('%s_can_happen_and_is_told', (k) => { w.hour = 24 * 7 + 22; let ok = false; for (let i = 0; i < 20 && !ok; i++) ok = happen(w, k, p); expect(ok).toBe(true); expect(w.drain().some((o) => o.ev.e === 'event' && o.ev.k === k)).toBe(true); });
  it('nothing_bad_before_day_three', () => { for (let i = 0; i < 80; i++) { w.hour = 5 + (i % 40); w.nextEvent = 0; fate(w); } for (const { ev } of w.drain()) if (ev.e === 'event') expect(EVENTS[String(ev.k)]!.bad).toBeFalsy(); });
  it('a_fox_takes_food_and_drops_it_when_struck', () => { p.x += 30; const o = w.put({ k: 'box', x: p.x + 14, z: p.z, ry: 0, bag: [make('meat_c', 5, w.hour), ...Array(19).fill(null)] as Bag }), m = w.addMob('fox', o.x + 6, o.z); run(14); expect(count(o.bag!, 'meat_c')).toBe(2); expect(m.loot?.n).toBe(3); });
  it('a_letter_leads_to_a_buried_chest', () => { give('letter'); w.act(p.id, { c: 'use', i: p.bag.findIndex((s) => s?.k === 'letter') }); run(3); const o = [...w.objs.values()].find((q) => q.k === 'mound')!; expect(o).toBeTruthy(); /* Everyone hears of it, and whoever joins later is told where it is. */ expect(w.drain().find((q) => q.ev.e === 'letter')!.to).toBeNull(); expect(w.hello(w.join('late', 'late').id).objs.some((q) => q.id === o.id && q.k === 'mound')).toBe(true); give('shovel'); p.x = o.x; p.z = o.z; const n = p.bag.filter(Boolean).length; w.act(p.id, { c: 'obj', id: o.id, how: 'dig' }); run(6); expect(w.objs.has(o.id)).toBe(false); expect(p.bag.filter(Boolean).length).toBeGreaterThan(n); });
});

describe('farm', () => {
  beforeEach(() => { w.hour = 16 * 24 + 7.5; /* dry days of midsummer */ });
  it('a_watered_plot_ripens_and_a_dry_one_waits', () => { const o = place('plot', { n: 0, wet: 0 }); w.put({ k: 'scarecrow', x: o.x + 3, z: o.z, ry: 0 }); give('potato', 3); w.act(p.id, { c: 'obj', id: o.id, how: 'sow', k: 'potato' }); run(4); expect(o.v).toBe('potato'); o.wet = 0; hours(3); expect(o.n).toBeLessThan(0.02); give('water_d', 4); for (let i = 0; i < 3; i++) { w.act(p.id, { c: 'obj', id: o.id, how: 'water' }); run(2); } /* one bottle is enough: the wet soil takes no second one until it is nearly dry */ expect(count(p.bag, 'water_d')).toBe(3); expect(o.wet).toBeGreaterThan(20); expect(o.wet).toBeLessThanOrEqual(24); hours(20); expect(o.n).toBeGreaterThan(0.25); o.wet = 5; w.act(p.id, { c: 'obj', id: o.id, how: 'water' }); run(2); expect(count(p.bag, 'water_d')).toBe(2); expect(o.n).toBeGreaterThan(0.25); for (let i = 0; i < 12 && o.n! < 1; i++) { o.wet = 30; hours(6); } expect(o.n).toBe(1); const had = count(p.bag, 'potato'); w.act(p.id, { c: 'obj', id: o.id, how: 'reap' }); run(4); expect(count(p.bag, 'potato')).toBeGreaterThan(had + 3); expect(o.v).toBeUndefined(); }, 20000);
  it('every_crop_gives_its_own_seed_back_or_makes_it', () => { for (const c of Object.values(CROPS)) expect(/* a tree stands on */ !!c.again || c.gives.some((g) => g[0] === c.seed) || RECIPES.some((r) => r.out === c.seed)).toBe(true); });
});

describe('trade', () => {
  const land = () => { w.tale.lit = 1; w.hour = 24 * 3 + 8; w.trader.next = 0; ferry(w); p.x = w.trader.x; p.z = w.trader.z - 2; };
  it('everything_has_a_worth', () => { expect(Object.keys(ITEMS).filter((k) => !(WORTH[k]! > 0))).toEqual([]); });
  it('the_ferryman_comes_bargains_and_leaves', () => {
    land(); expect(w.trader.here).toBe(true); give('pearl', 20); const i = p.bag.findIndex((s) => s?.k === 'pearl'), j = w.trader.stock.findIndex(Boolean), k = w.trader.stock[j]!.k, before = count(p.bag, k); w.act(p.id, { c: 'deal', give: [[i, 1], [i, 1]], want: [[j, 1]] }); w.act(p.id, { c: 'deal', give: [[i, 99]], want: [[j, 1]] }); expect(count(p.bag, 'pearl')).toBe(20);
    w.act(p.id, { c: 'deal', give: [[p.bag.findIndex((s) => s?.k === 'bandage'), 1]], want: [[j, w.trader.stock[j]!.n]] }); w.act(p.id, { c: 'deal', give: [[i, 10]], want: [[j, 1]] }); expect(count(p.bag, 'pearl')).toBe(10); expect(count(p.bag, k)).toBeGreaterThan(before); expect(w.trader.trust).toBe(1); p.x += 60; w.hour += 30; ferry(w); expect(w.trader.here).toBe(false);
  });
  it('trust_eases_the_price_and_wear_lowers_worth', () => { expect(markup(5, 1)).toBeLessThan(markup(0, 1)); expect(markup(99, 1)).toBeGreaterThan(1); const s = make('axe', 1, 0); s.d = 0.1; expect(worth(s, 1, 0)).toBeLessThan(worth(make('axe', 1, 0), 1, 0)); });
  it('friends_swap_only_when_both_agree_to_what_lies_there', () => {
    const q = w.join('b', '둘'); q.x = p.x + 1; q.z = p.z; give('axe'); add(q.bag, make('pearl', 3, 0)); const i = p.bag.findIndex((s) => s?.k === 'axe'), j = q.bag.findIndex((s) => s?.k === 'pearl'); w.act(p.id, { c: 'swapwith', how: 'ask', id: q.id }); expect(w.swaps.length).toBe(0); w.act(q.id, { c: 'swapwith', how: 'ask', id: p.id }); expect(w.swaps.length).toBe(1);
    w.act(p.id, { c: 'swapwith', how: 'put', give: [[i, 1]] }); w.act(q.id, { c: 'swapwith', how: 'put', give: [[j, 2]] }); w.act(p.id, { c: 'swapwith', how: 'ok' }); w.act(q.id, { c: 'swapwith', how: 'put', give: [[j, 1]] }); w.act(q.id, { c: 'swapwith', how: 'ok' }); expect(count(q.bag, 'axe')).toBe(0); w.act(p.id, { c: 'drop', i }); expect(count(p.bag, 'axe')).toBe(1); w.act(p.id, { c: 'swapwith', how: 'ok' });
    expect([count(p.bag, 'axe'), count(q.bag, 'axe'), count(p.bag, 'pearl'), count(q.bag, 'pearl')]).toEqual([0, 1, 1, 2]); expect(w.swaps.length).toBe(0);
  });
  it('friends_at_the_same_tree_finish_sooner', () => { const q = w.join('b', '둘'), t = w.land.propsNear(0, 300, 200).find((o) => o.kind === 'pine')!; for (const a of [p, q]) { a.x = t.x + 1; a.z = t.z; add(a.bag, make('axe', 1, 0)); w.act(a.id, { c: 'prop', id: t.id, tool: true }); } expect(p.busy!.until).toBeLessThan(5); expect(p.busy!.helped).toBe(true); run(5); expect(w.gone.has(t.id)).toBe(true); });
  it('old_saves_open', () => { const d = JSON.parse(w.save()); delete d.trader; delete d.lairs; for (const q of d.players) for (const k of ['skill', 'deeds', 'buffs', 'been', 'breath']) delete q[k]; for (const q of d.players) delete q.wear.back; const v = World.load(JSON.stringify(d)), q = v.join('a', '하나'); for (let i = 0; i < 30; i++) v.tick(0.1); expect(q.breath).toBeGreaterThan(50); expect(q.wear.back).toBeNull(); });
});

describe('winter', () => {
  it('the_seasons_follow_one_another_and_winter_is_when_the_cold_is', async () => {
    const { seasonAt, winter } = await import('../../src/sim/weather.ts'), seen: string[] = [];
    for (let h = 1; h < SEASON.year * 24 * 2; h += 6) { const s = seasonAt(h); if (seen.at(-1) !== s.k) seen.push(s.k); expect(s.left).toBeGreaterThan(0); expect(s.k === 'winter').toBe(winter(h) > 1e-9); expect(seasonAt(h + s.left * 24 + 0.01).k).not.toBe(s.k); }
    expect(seen).toEqual(['winter', 'spring', 'summer', 'autumn', 'winter', 'spring', 'summer', 'autumn', 'winter']);
  });
  it('comes_and_goes_with_the_year_and_slows_growth', async () => {
    const { winter, winterFrom, airTemp, weatherAt } = await import('../../src/sim/weather.ts'), D = 24, calm = weatherAt(7, 0);
    expect(winter(0)).toBeCloseTo(SEASON.first); expect(winter((SEASON.year / 2) * D)).toBe(0); expect(winter(SEASON.year * D)).toBeCloseTo(1); expect(winter((SEASON.year * 1.5) * D)).toBe(0);
    const s = w.land.start, at = (day: number) => airTemp(w.land, calm, s.x, s.z, day * D + 14); expect(at(SEASON.year / 2) - at(SEASON.year)).toBeCloseTo(SEASON.cold + SEASON.heat, -1); expect(at(0)).toBeGreaterThan(at(SEASON.year)); /* a season is about two hours of play when the nights are slept */ expect((SEASON.year / 4) * (16 * 60 + (8 * 60 * 60) / 30 / 60) / 3600 * 1).toBeCloseTo(2, 0);
    const from = Math.floor(winterFrom()); expect(winter(from * D)).toBe(0); expect(winter((from + 1) * D)).toBeGreaterThan(0); w.hour = from * D + 1; w.drain(); let told = ''; for (let i = 0; i < 6 * D * 4 && !told; i++) { w.hour = from * D + i * 0.25 - 0.0005; w.tick(0.1); told = String(w.drain().find((o) => o.ev.e === 'season')?.ev.k ?? ''); } expect(told).toBe('winter');
  });
});
