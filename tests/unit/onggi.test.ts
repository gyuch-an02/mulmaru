// The Korean kitchen: jars of fired clay, what ripens in them, kimjang and stews of chili.
import { beforeEach, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { BUILDS, CROPS, DISHES, FERMENT, ITEMS, JAR, RECIPES, SOAKS, STORE, WORTH } from '../../src/sim/data.ts';
import { ferment, pace, soaked } from '../../src/sim/ferment.ts';
import { weatherAt } from '../../src/sim/weather.ts';
import { BREWS } from '../../src/sim/mix.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player; const run = (s: number) => { for (let t = 0; t < s; t += 0.1) w.tick(0.1); }, give = (q: Player, o: Record<string, number>) => { q.bag.fill(null); for (const [k, n] of Object.entries(o)) add(q.bag, make(k, n, w.hour)); };
const craft = (out: string) => { const i = RECIPES.findIndex((r) => r.out === out), r = RECIPES[i]!; give(p, r.in); w.act(p.id, { c: 'craft', i }); run(r.secs + 1); return count(p.bag, out); };
const jar = (k = 'onggi2', v?: string): Obj => w.put({ k, x: p.x, z: p.z + 1, ry: 0, bag: Array(BUILDS[k]!.box!).fill(null), by: p.id, ...(v ? { v } : {}) });
/** Hours until what lies first in the jar turns, or what is left of `cap`. */
const until = (o: Obj, air: number, cap = 2000) => { const k = o.bag![0]!.k; let h = 0; for (; h < cap && o.bag![0]!.k === k; h += 0.25) { w.hour += 0.25; ferment(w, o, 0.25, air); } return h; };
beforeEach(() => { w = new World(7, 'easy', () => 0.5); w.nextEvent = 1e9; w.mobs.clear(); p = w.join('a', '하나'); p.dishes = Object.keys(DISHES); });

it('test_a_jar_is_coiled_of_clay_and_fired_only_at_a_kiln', () => {
  expect(craft('coil')).toBe(1); expect(craft('jar1')).toBe(0); w.put({ k: 'kiln', x: p.x + 1, z: p.z, ry: 0 }); for (const k of ['jar1', 'jar2', 'jar3']) expect(craft(k), k).toBe(1);
});
it('test_a_jar_stands_where_it_is_put_and_holds_as_much_as_its_size', () => {
  let place = false; for (let a = 0; a < 40 && !place; a++) { give(p, { jar2: 1 }); const at = { x: p.x + Math.cos(a) * 2, z: p.z + Math.sin(a) * 2 }; w.act(p.id, { c: 'build', k: 'onggi2', ...at, ry: 0 }); run(BUILDS.onggi2!.secs + 0.5); place = [...w.objs.values()].some((o) => o.k === 'onggi2'); }
  const o = [...w.objs.values()].find((q) => q.k === 'onggi2')!; expect(o.bag).toHaveLength(12); expect(STORE.kinds).toContain('onggi2'); expect(count(p.bag, 'jar2')).toBe(0);
});
it('test_an_empty_jar_is_lifted_whole_and_a_full_or_buried_one_is_not', () => {
  const o = jar(), lift = () => { w.act(p.id, { c: 'obj', id: o.id, how: 'break' }); run(2); }; give(p, {}); o.bag![0] = make('napa', 1, w.hour); lift(); expect(w.objs.has(o.id)).toBe(true); o.bag![0] = null;
  w.act(p.id, { c: 'obj', id: o.id, how: 'bury' }); run(JAR.secs.hand + 1); expect(o.v).toBe('buried'); lift(); expect(w.objs.has(o.id)).toBe(true);
  w.act(p.id, { c: 'obj', id: o.id, how: 'bury' }); run(JAR.secs.hand + 1); expect(o.v).toBeUndefined(); lift(); expect(w.objs.has(o.id)).toBe(false); expect(count(p.bag, 'jar2')).toBe(1);
});
it('test_kimchi_ripens_faster_in_the_warm_and_goes_sour_sooner_and_the_ground_keeps_it', () => {
  const ripe = (air: number, v?: string) => { const o = jar('onggi2', v); o.bag![0] = make('kimchi_r', 5, w.hour); const a = until(o, air); expect(o.bag![0]).toMatchObject({ k: 'kimchi', n: 5 }); return [a, until(o, air)] as const; };
  const [warm, sour] = ripe(25), [cold] = ripe(0), [deep, deepSour] = ripe(25, 'buried'); expect(warm).toBeLessThan(deep); expect(deep).toBeLessThan(cold); expect(sour).toBeLessThan(deepSour); expect(pace(true, -20)).toBe(pace(true, 30)); expect(warm / 24).toBeGreaterThan(1.5); expect(deep / 24).toBeLessThan(9);
});
it('test_nothing_ripens_outside_a_jar_and_what_is_spoiled_stays_spoiled', () => {
  const box = w.put({ k: 'box', x: p.x + 1, z: p.z, ry: 0, bag: [make('kimchi_r', 1, w.hour)] }), o = jar(); o.bag![0] = make('kimchi_r', 1, w.hour); o.bag![1] = { ...make('kimchi_r', 1, w.hour), t: w.hour - 1 }; run(180); expect(box.bag![0]!.r).toBeUndefined(); expect(o.bag![0]!.r).toBeGreaterThan(0); expect(o.bag![1]!.r).toBeUndefined();
});
it('test_other_food_keeps_longer_in_a_jar_and_longest_in_the_ground', () => {
  const left = (v?: string) => { const o = jar('onggi1', v); o.bag![0] = make('meat', 1, w.hour); let h = 0; while (o.bag![0]!.t! > w.hour && h < 999) { w.hour += 0.25; h += 0.25; ferment(w, o, 0.25, 15); } return h; }, plain = ITEMS.meat!.keeps!; expect(left()).toBeGreaterThan(plain * 1.4); expect(left('buried')).toBeGreaterThan(plain * 3);
});
it('test_how_far_it_has_ripened_is_averaged_when_piled_and_kept_in_a_save', () => {
  const o = jar(); o.bag![0] = { ...make('kimchi_r', 1, w.hour), r: 0.6 }; add(o.bag!, make('kimchi_r', 2, w.hour)); expect(o.bag![0]).toMatchObject({ n: 3 }); expect(o.bag![0]!.r).toBeCloseTo(0.2); o.v = 'buried'; const q = World.load(w.save()).objs.get(o.id)!; expect(q.v).toBe('buried'); expect(q.bag![0]!.r).toBeCloseTo(0.2);
});
it('test_kimjang_with_a_friend_is_quicker_makes_more_and_brings_the_two_closer', () => {
  const r = RECIPES.find((q) => q.out === 'kimchi_r')!; expect(craft('kimchi_r')).toBe(r.n); const b = w.join('b', '둘'); Object.assign(b, { x: p.x + 1, z: p.z }); expect(craft('kimchi_r')).toBe(r.n! + r.shared!); b.x += 30; expect(craft('kimchi_r')).toBe(r.n);
});
it('test_only_chili_makes_maeuntang_and_old_kimchi_serves_as_kimchi', () => {
  const name = (k: string) => ITEMS[k]!.name; expect(['hotpot-fish-radish-chili', 'hotpot-crab-0-chili', 'hotpot', 'hotpot-meat-kimchi-0', 'hotpot-meat-kimchi-chili', 'saute-meat-barley-kimchi', Object.keys(BREWS).find((k) => k.startsWith('soup-') && k.includes('meat-radish'))!].map(name)).toEqual(['생선 무 매운탕', '게 매운탕', '초피탕', '고기 김치찌개', '얼큰한 고기 김치찌개', '김치 고기 볶음밥', expect.stringContaining('무')]);
  expect(ITEMS['hotpot-fish-radish-chili']!.eat!.buff).toEqual(['hot', 12]); expect(ITEMS['hotpot-meat-kimchi-0']!.eat!.buff).toBeUndefined(); expect(ITEMS['hotpot-meat-kimchi-0']!.eat!.zest).toBeGreaterThan(0); for (const k of ['hotpot-fish-radish-chili', 'dong']) expect(ITEMS[k]!.cures, k).toContain('poison'); expect(count([make('kimchi_o', 3, 0)], 'kimchi')).toBe(3); expect(BREWS['hotpot-meat-kimchi-0']!.r.in.kimchi).toBe(3);
});
it('test_every_new_thing_can_be_had_and_has_a_worth', () => {
  for (const [k, c] of Object.entries(CROPS)) for (const [g] of c.gives) expect(ITEMS[g], `${k} ${g}`).toBeDefined(); for (const [k, f] of Object.entries(FERMENT)) { expect(ITEMS[f.to]).toBeDefined(); expect(WORTH[f.to]!, k).toBeGreaterThan(WORTH[k]!); expect(RECIPES.some((r) => r.out === k) || Object.values(FERMENT).some((q) => q.to === k), k).toBe(true); }
});

const sky = (rain = 0) => ({ ...w.sky, rain });
it('test_boiled_soy_hangs_on_a_rack_until_it_is_meju', () => {
  const rack = w.put({ k: 'rack', x: p.x + 1, z: p.z, ry: 0 }); give(p, { meat: 1, meju_r: 2 }); w.act(p.id, { c: 'sel', i: p.bag.findIndex((s) => s?.k === 'meju_r') }); w.act(p.id, { c: 'obj', id: rack.id, how: 'hang' }); expect(rack.hold).toBe('meju_r'); rack.due = w.hour; w.act(p.id, { c: 'obj', id: rack.id, how: 'take' }); expect(count(p.bag, 'meju')).toBeGreaterThan(0);
});
it('test_rain_leaves_time_to_cover_what_dries', () => {
  const rack = w.put({ k: 'rack', x: p.x + 1, z: p.z, ry: 0 }), rains = (rain: number, h: number) => Object.defineProperty(w, 'sky', { get: () => ({ ...weatherAt(w.seed, 12), rain }), configurable: true }) && Array.from({ length: h * 4 }, () => soaked(w, rack, !rack.down && w.sky.rain > 0.1, 0.25, 'cover')).at(-1); w.drain();
  expect(rains(0.6, SOAKS - 0.25)).toBe(false); expect(w.drain().filter((q) => q.ev.why === 'cover')).toHaveLength(1); rack.down = true; expect(rains(0.6, 1)).toBe(false); expect(rack.damp).toBeUndefined(); rack.down = false; expect(rains(0.6, SOAKS)).toBe(true); expect(rains(0, 0.25)).toBe(false); expect(rack.damp).toBeUndefined();
});
it('test_what_was_picked_is_hung_up_and_nothing_else', () => {
  const rack = w.put({ k: 'rack', x: p.x + 1, z: p.z, ry: 0 }); give(p, { hide: 1, meat: 1 }); w.act(p.id, { c: 'obj', id: rack.id, how: 'hang', k: 'meat' }); expect(rack.hold).toBe('meat'); expect(count(p.bag, 'hide')).toBe(1);
});
it('test_brine_of_meju_parts_into_doenjang_and_soy_sauce_and_waits_for_room', () => {
  const o = jar('onggi1'); o.bag![0] = { ...make('jang_r', 6, w.hour), r: 0.999 }; for (let i = 1; i < 6; i++) o.bag![i] = make('stone', 1, w.hour); ferment(w, o, 2, 20, sky()); expect(o.bag![0]!.k).toBe('jang_r'); o.bag![3] = null; ferment(w, o, 2, 20, sky()); expect([count(o.bag!, 'doen'), count(o.bag!, 'gan'), count(o.bag!, 'jang_r')]).toEqual([3, 3, 0]);
});
it('test_an_open_lid_lets_in_the_sun_and_the_rain', () => {
  w.sunny = () => true; const one = (set: Partial<Obj>, k = 'gochu_r', rain = 0) => { const o = Object.assign(jar(), set); o.bag![0] = make(k, 4, w.hour); const t = o.bag![0]!.t!; ferment(w, o, 4, 20, sky(rain)); const s = o.bag![0]!; w.remove(o.id); return { r: s.r ?? 0, t: s.t! - t }; };
  expect(one({ on: true }).r).toBeCloseTo(one({}).r * JAR.sun); expect(one({ on: true }, 'kimchi_r').r).toBeCloseTo(one({}, 'kimchi_r').r); const wet = one({ on: true }, 'gochu_r', 0.5); expect(wet.r).toBe(0); expect(wet.t).toBeLessThan(0); expect(one({}, 'gochu_r', 0.5).r).toBeGreaterThan(0); expect(one({ on: true, v: 'buried' }, 'gochu_r', 0.5).t).toBeGreaterThan(0);
});
it('test_the_lid_is_opened_and_shut_by_hand_and_digging_in_shuts_it', () => {
  const o = jar(), act = (how: string, s = 1) => { w.act(p.id, { c: 'obj', id: o.id, how }); run(s); }; act('lid'); expect(o.on).toBe(true); act('lid'); expect(o.on).toBe(false); act('lid'); act('bury', JAR.secs.hand + 1); expect([o.v, o.on]).toEqual(['buried', undefined]); act('lid'); expect(o.on).toBeUndefined();
});
it('test_jars_stand_on_the_terrace_where_sauce_ripens_faster_and_nothing_else_may', () => {
  const d = w.put({ k: 'jangdok', x: p.x, z: p.z + 2, ry: 0.4 }); expect(w.barred('onggi2', d.x, d.z)).not.toBe('crowd'); expect(w.barred('box', d.x, d.z)).toBe('crowd'); w.sunny = () => false; const o = jar(), r = () => { o.bag![0] = make('gochu_r', 1, w.hour); ferment(w, o, 4, 20, sky()); return o.bag![0]!.r!; }; o.x += 9; const off = r(); Object.assign(o, { x: d.x, z: d.z }); expect(r()).toBeCloseTo(off * JAR.dais); w.act(p.id, { c: 'obj', id: o.id, how: 'bury' }); run(JAR.secs.hand + 1); expect(o.v).toBeUndefined();
});
it('test_sauces_name_their_dishes', () => { expect(['hotpot-fish-radish-doen', 'hotpot-meat-potato-gochu', 'braise-fish-radish-gan', 'saute-meat-0-gochu', 'soup-water-meat-radish-doen', 'hotpot-meat-kimchi-doen', 'hotpot-octopus-0-chili', 'hotpot-octopus-radish-0'].map((k) => ITEMS[k]!.name)).toEqual(['생선 무 된장찌개', '고기 감자 고추장찌개', '간장 생선 무 조림', '고추장 고기 볶음', '고기 무 된장국', '구수한 고기 김치찌개', '낙지 매운탕', '연포탕']); });
