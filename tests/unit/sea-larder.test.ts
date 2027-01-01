// What the sea gives, put by for winter: dried seaweed, salted clams and octopus. Rules in design/gdd/items-and-crafting.md.
import { expect, it } from 'vitest';
import { BUILDS, DRYING, FERMENT, ITEMS, RECIPES, WORTH } from '../../src/sim/data.ts';
import { ABOUT } from '../../src/client/about.ts';
import { drawn } from '../../src/client/icons.ts';
import { MODELS } from '../../src/client/gfx/models.ts';
import { add, count, damp, make, take } from '../../src/sim/bag.ts';
import { nameOf } from '../../src/sim/mix.ts';
import { rng } from '../../src/sim/rng.ts';
import { World } from '../../src/sim/sim.ts';

const world = () => { const w = new World(7, 'easy', rng(3)), p = w.join('seaside001', '갯벌이'); w.nextEvent = 1e9; w.mobs.clear(); const give = (k: string, n = 1) => add(p.bag, make(k, n, w.hour), w.hour), rack = w.put({ k: 'rack', x: p.x + 1, z: p.z, ry: 0 }), hang = (k?: string) => w.act(p.id, { c: 'obj', id: rack.id, how: 'hang', k }); return { w, p, give, rack, hang }; };

it('test_a_rack_dries_an_armful_of_seaweed_and_gives_it_all_back', () => {
  const { w, p, give, rack, hang } = world(); give('seaweed', 10); hang('seaweed'); const n = rack.n!; expect(n).toBeGreaterThanOrEqual(DRYING.seaweed!.many!); expect(count(p.bag, 'seaweed')).toBe(10 - n);
  rack.due = w.hour; w.act(p.id, { c: 'obj', id: rack.id, how: 'take' }); expect(p.bag.find((s) => s?.k === 'miyeok_d')?.n).toBe(n); expect(rack.hold).toBeUndefined();
});
it('test_large_things_still_hang_one_by_one', () => { const { give, rack, hang } = world(); give('meat', 9); hang('meat'); expect(rack.n).toBeLessThan(DRYING.seaweed!.many!); });
it('test_what_is_dry_already_is_never_hung_again', () => {
  const { p, give, rack, hang } = world(); give('miyeok_d', 8); hang(); expect(rack.hold).toBeUndefined(); hang('seaweed'); expect(rack.hold).toBeUndefined(); give('seaweed', 2); hang(); expect(rack).toMatchObject({ hold: 'seaweed', n: 2 }); expect(p.bag.find((s) => s?.k === 'miyeok_d')?.n).toBe(8);
});
it('test_dried_seaweed_makes_soup_as_fresh_does_and_the_fresh_goes_first', () => {
  const b = [make('miyeok_d', 3, 0), make('seaweed', 2, 0)]; expect(count(b, 'seaweed')).toBe(5); expect(damp(b, 'seaweed')).toBe(2); take(b, 'seaweed', 3); expect(b).toEqual([expect.objectContaining({ k: 'miyeok_d', n: 2 }), null]);
  expect(ITEMS.miyeok_d!.keeps!).toBeGreaterThan(ITEMS.seaweed!.keeps! * 10);
});
it('test_clams_and_octopus_go_into_the_jar_of_jeot', () => {
  const ways = RECIPES.flatMap((r, i) => (r.out === 'jeot_r' ? [{ r, i }] : [])); expect(ways.map(({ r }) => Object.keys(r.in)[0])).toEqual(['fish', 'razor', 'octopus']); expect(FERMENT.jeot_r!.to).toBe('jeot');
  for (const { r, i } of ways) { const { w, p, give } = world(); p.skill = { ...p.skill, cook: 1e6 }; for (const [k, n] of Object.entries(r.in)) give(k, n); w.act(p.id, { c: 'craft', i }); for (let t = 0; t < 120; t++) { w.mobs.clear(); w.tick(0.1); } expect(count(p.bag, 'jeot_r'), Object.keys(r.in)[0]).toBe(r.n); }
  /* salting pays, whichever goes in */ for (const { r } of ways) expect(WORTH.jeot! * r.n!).toBeGreaterThan(Object.entries(r.in).reduce((s, [k, n]) => s + WORTH[k]! * n, 0));
});
it('test_dried_octopus_and_clams_are_light_and_keep', () => { for (const [a, name] of [['octopus', '말린 낙지'], ['razor', '말린 맛조개']] as const) { const it = ITEMS[nameOf('jerky', [a, 'salt', '0'])]!; expect(it.name).toBe(name); expect(it.keeps!).toBeGreaterThan(ITEMS[`${a}_c`]!.keeps! * 10); expect(it.eat!.food! / it.kg).toBeGreaterThan(ITEMS[`octopus_c`]!.eat!.food! / ITEMS.octopus_c!.kg); } });
it('test_what_hangs_on_a_rack_can_be_seen_and_has_words_and_a_price', () => { for (const k of Object.keys(DRYING)) expect(MODELS[k === 'hide' ? 'hides' : `hung_${k}`], k).toBeTruthy(); expect(ABOUT.miyeok_d).toBeTruthy(); expect(drawn('miyeok_d')).toBe(true); expect(WORTH.miyeok_d).toBeGreaterThan(WORTH.seaweed!); expect(BUILDS.rack).toBeTruthy(); });
