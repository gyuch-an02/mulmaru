import { expect, it } from 'vitest';
import { BUILDS, CROPS, DRINK, DRYING, FARM, FERMENT, ITEMS, RECIPES, soil, WORTH } from '../../src/sim/data.ts';
import { ABOUT } from '../../src/client/about.ts';
import { drawn } from '../../src/client/icons.ts';
import { add, count, make } from '../../src/sim/bag.ts';
import { grow } from '../../src/sim/farm.ts';
import { ferment } from '../../src/sim/ferment.ts';
import { BREWS } from '../../src/sim/mix.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Obj } from '../../src/sim/sim.ts';
import { spread } from '../../src/sim/skills.ts';

const NEW = ['byeo', 'rice', 'bap', 'tteok', 'bibim', 'goguma', 'goguma_c', 'goguma_d', 'sesame', 'sesame_c', 'chamgi', 'nuruk_r', 'nuruk', 'mak_r', 'makgeolli', 'soju', 'gori'];
const world = () => { const w = new World(7, 'easy', rng(3)), p = w.join('ricericer1', '쌀이'); w.nextEvent = 1e9; w.mobs.clear(); w.hour = 24 * 20 + 12; const give = (k: string, n = 1) => add(p.bag, make(k, n, w.hour), w.hour), run = (s: number) => { for (let i = 0; i < s * 10; i++) { w.mobs.clear(); w.tick(0.1); } }, put = (k: string) => { const o = { id: 90000 + Math.floor(Math.random() * 9999), k, x: p.x + 1, z: p.z, ry: 0, n: 0, wet: 0 } as Obj; w.objs.set(o.id, o); return o; }; return { w, p, give, run, put }; };

it('test_rice_goes_into_a_paddy_only_and_nothing_else_does', () => {
  const { w, p, give, run, put } = world(), field = put('plot'), wet = put('paddy'); give('byeo', 20); give('sesame', 20); /* seeds may fail to take */ const until = (o: Obj) => { for (let i = 0; i < 15 && !o.v; i++) { w.act(p.id, { c: 'obj', id: o.id, how: 'sow' }); run(4); } };
  w.act(p.id, { c: 'obj', id: field.id, how: 'sow', k: 'rice' }); run(3); expect(field.v).toBeUndefined(); w.act(p.id, { c: 'obj', id: wet.id, how: 'sow', k: 'sesame' }); run(3); expect(wet.v).toBeUndefined();
  until(wet); expect(wet.v).toBe('rice'); until(field); expect(field.v).toBe('sesame');
});
it('test_a_paddy_grows_rice_only_while_water_stands_in_it', () => {
  const { w, put } = world(), o = put('paddy'), sky = { ...w.sky, rain: 0, snow: 0 }; o.v = 'rice'; const warm = w.land.climate; w.land.climate = (x, z) => ({ ...warm.call(w.land, x, z), temp: 22 });
  grow(w, o, 10, sky); const dry = o.n ?? 0; o.wet = soil(o).holds; grow(w, o, 10, sky); expect(dry).toBe(0); expect(o.n).toBeGreaterThan(0); expect(FARM.paddy.perWater).toBeLessThan(FARM.perWater); w.land.climate = warm;
});
it('test_the_chain_from_rice_to_soju_is_whole', () => {
  const of = (k: string) => RECIPES.find((r) => r.out === k)!; expect(of('rice').at).toBe('mortar'); expect(of('chamgi').at).toBe('press'); for (const r of RECIPES) if (r.at && r.at !== 'fire') expect(BUILDS[r.at], r.out).toBeTruthy();
  expect(DRYING.nuruk_r!.to).toBe('nuruk'); expect(FERMENT.mak_r!.to).toBe('makgeolli'); expect(of('soju').in).toHaveProperty('makgeolli'); expect(of('soju').ware).toBe('gori'); expect(CROPS.rice!.paddy).toBe(true);
});
it('test_pounding_needs_the_mortar_and_not_a_bench', () => {
  const { w, p, give, run, put } = world(); give('byeo', 40); const pound = { c: 'craft', i: RECIPES.findIndex((r) => r.out === 'rice') }; const b = put('bench'); w.act(p.id, pound); run(8); expect(count(p.bag, 'rice')).toBe(0); w.objs.delete(b.id); put('mortar'); for (let i = 0; i < 9 && !count(p.bag, 'rice'); i++) { w.act(p.id, pound); run(9); } expect(count(p.bag, 'rice')).toBeGreaterThan(0);
});
it('test_mash_turns_to_makgeolli_in_a_jar', () => { const { w, p, put } = world(), o = put('onggi1'); o.by = p.id; o.bag = [make('mak_r', 4, w.hour), null]; for (let i = 0; i < 400 && o.bag[0]!.k === 'mak_r'; i++) ferment(w, o, 1, 18); expect(o.bag[0]).toMatchObject({ k: 'makgeolli', n: 4 }); });
it('test_drink_sways_the_hand_lets_the_cold_in_and_wears_off', () => {
  const chill = (drunk?: number) => { const { w, p, run } = world(); p.body.warm = 60; p.wet = 1; if (drunk) p.drunk = drunk; w.land.climate = () => ({ temp: -12, swing: 0, damp: 0, wind: 0 }); run(20); return p.body.warm; };
  expect(chill(1)).toBeLessThan(chill()); const calm = { skill: {}, hurts: {}, bound: [] } as never as Parameters<typeof spread>[0]; expect(spread({ ...calm, drunk: 1 }, 'bow', 1)).toBeCloseTo(spread(calm, 'bow', 1) * (1 + DRINK.sway));
  const { w, p, give, run } = world(); give('soju'); w.act(p.id, { c: 'use', i: p.bag.findIndex((s) => s?.k === 'soju') }); run(3); expect(p.drunk).toBeGreaterThan(0.5); w.act(p.id, { c: 'use', i: 0 }); p.drunk = 0.0001; run(5); expect(p.drunk).toBeUndefined();
});
it('test_everything_new_has_a_price_a_picture_and_words', () => { for (const k of NEW) { expect(ITEMS[k], k).toBeTruthy(); expect(WORTH[k], k).toBeGreaterThan(0); } for (const k of [...NEW, 'paddy', 'mortar', 'press']) { expect(ABOUT[k], k).toBeTruthy(); expect(drawn(k), k).toBe(true); } });
it('test_sesame_oil_is_wanted_in_greens_and_rice', () => { expect(ITEMS['bibim-naeng-gochu-chamgi']!.eat!.food).toBeGreaterThan(ITEMS.bibim!.eat!.food!); expect(ITEMS[BREWS['namul-naeng-doen-chamgi'] ? 'namul-naeng-doen-chamgi' : '']!.name).toBe('고소한 냉이무침'); });
