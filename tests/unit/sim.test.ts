import { CAMELLIA } from '../../src/sim/camellia-isle.ts';
import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make, move, type Bag } from '../../src/sim/bag.ts';
import { BUILDS, CROPS, DIFFICULTY, DRYING, FERMENT, FINDS, FISH, FISHING, ITEMS, LOOT, MARSH, MOBS, PROPS, RECIPES, REGIONS, SEASON, SECONDS_PER_HOUR, STOCK, SWAPS } from '../../src/sim/data.ts';
import { CELLS, Land } from '../../src/sim/land.ts';
import { rng } from '../../src/sim/rng.ts';
import { pace, pack, unpack, World, type Player } from '../../src/sim/sim.ts';
import { skyOf, weatherAt } from '../../src/sim/weather.ts';

const SEED = 7;
let w: World, p: Player;
const run = (secs: number, dt = 0.1) => { for (let t = 0; t < secs; t += dt) w.tick(dt); };
const hours = (h: number) => run(h * SECONDS_PER_HOUR, 0.5);
const give = (k: string, n = 1) => add(p.bag, make(k, n, w.hour));
const place = (k: string, extra = {}) => w.put({ k, x: p.x + 1, z: p.z, ry: 0, ...extra });
beforeEach(() => { w = new World(SEED, 'normal', rng(3)); p = w.join('a', '하나'); w.mobs.clear(); w.drain(); });

describe('data', () => {
  it('every_name_used_by_the_tables_is_an_item', () => {
    const used = [...RECIPES.flatMap((r) => [r.out, ...Object.keys(r.in)]), ...Object.values(BUILDS).flatMap((b) => Object.keys(b.in)), ...Object.values(LOOT).flatMap((l) => l.of.map((o) => o[0])), ...Object.values(PROPS).flatMap((q) => [...(q.hand?.gives ?? []), ...(q.tool?.gives ?? [])].map((y) => y[0])), ...Object.values(MOBS).flatMap((m) => m.gives.map((y) => y[0])), ...Object.values(ITEMS).flatMap((i) => [i.tool?.fix, i.wear?.fix, i.eat?.back].filter((k): k is string => !!k))];
    expect(used.filter((k) => !ITEMS[k])).toEqual([]);
  });
  it('everything_can_be_made_starting_from_bare_hands', () => {
    const have = new Set<string>([/* picked in the cave of the tide (tideland.test.ts) */ 'mussel', 'charcoal', 'water_d', 'water_s', 'shirt', 'trousers']), kinds = new Set<string>(), built = new Set<string>(), grow = new Set(REGIONS.flatMap((g) => Object.keys(g.props)).concat(SWAPS.map((q) => q.to), Object.values(CAMELLIA.kinds), 'persimmon', 'shell', 'weed', 'nest', 'quartz'));
    for (const t of Object.keys(LOOT)) if (!['cabin', 'tower', 'mine'].includes(t)) LOOT[t]!.of.forEach((o) => have.add(o[0]));
    for (let i = 0; i < 12; i++) {
      for (const k of have) { const t = ITEMS[k]!.tool; if (t) kinds.add(t.kind); }
      for (const k of grow) { const q = PROPS[k]!; [...(q.hand?.gives ?? []), ...(q.hand?.bears?.gives ?? [])].forEach((y) => have.add(y[0])); if (q.finer) have.add(q.finer[0]); if (q.tool && kinds.has(q.tool.kind)) q.tool.gives.forEach((y) => have.add(y[0])); }
      if (kinds.has('spear')) Object.values(MOBS).forEach((m) => m.gives.forEach((y) => have.add(y[0])));
      for (const [k, b] of Object.entries(BUILDS)) if (Object.keys(b.in).every((q) => have.has(q))) built.add(k);
      if (built.has('hive')) have.add('honey');
      if (built.has('pen')) Object.values(STOCK).forEach((s) => { if (s.milk) have.add('milk'); if (s.hair) have.add('hair'); });
      for (const f of Object.values(FINDS)) if (kinds.has(f.tool)) f.gives.forEach((y) => have.add(y[0]));
      if (kinds.has('rod')) { FISHING.of.forEach((f) => have.add(f[0])); Object.keys(FISH).forEach((k) => have.add(k)); } if (built.has('plot')) Object.values(CROPS).forEach((c) => have.has(c.seed) && [...c.gives, ...(c.young?.gives ?? [])].forEach((y) => have.add(y[0])));
      if (built.has('onggi1')) Object.entries(FERMENT).forEach(([k, f]) => { if (have.has(k)) [f.to, f.half].forEach((q) => q && have.add(q)); });
      if (built.has('rack')) Object.entries(DRYING).forEach(([k, d]) => have.has(k) && have.add(d.to));
      for (const r of RECIPES) if (Object.keys(r.in).every((q) => have.has(q)) && (!r.tool || kinds.has(r.tool)) && (!r.at || built.has(r.at))) [r.out, ...Object.keys(r.back ?? {})].forEach((k) => have.add(k));
    }
    expect(Object.keys(ITEMS).filter((k) => !have.has(k))).toEqual([]); expect(Object.keys(BUILDS).filter((k) => !built.has(k))).toEqual([]);
  });
  it('no_name_uses_a_middle_dot', () => { expect([...Object.values(ITEMS), ...Object.values(BUILDS), ...REGIONS].filter((i) => i.name.includes('·'))).toEqual([]); });
});

describe('land', () => {
  it('same_seed_builds_the_same_island_and_ids_resolve', () => { const a = new Land(SEED), b = new Land(SEED); expect(Array.from(a.h.slice(130000, 130100))).toEqual(Array.from(b.h.slice(130000, 130100))); const q = a.propsNear(0, 400, 80)[0]!; expect(b.prop(q.id)).toEqual(q); expect(a.prop('9_x')).toBeNull(); expect(a.prop('99999_0_0')).toBeNull(); });
  it.each([1, 7, 42, 2026])('seed_%i_has_every_region_a_dry_start_and_reachable_places', (seed) => {
    const l = new Land(seed), seen = new Set<string>(); for (let x = -1450; x < 1450; x += 25) for (let z = -1300; z < 1300; z += 25) if (l.at(x, z) > 1) seen.add(l.regionAt(x, z).id);
    expect(seen.size).toBe(REGIONS.length); expect(l.at(l.start.x, l.start.z)).toBeGreaterThan(0.7); for (const q of l.places) expect(l.at(q.x, q.z), q.id).toBeGreaterThan(-1.2); for (const q of l.lakes) expect(l.depth(q.x, q.z, 0) > (l.bowls.some((b) => b.x === q.x && b.z === q.z) ? 0.35 : 0.8) || q.ice || (MARSH.meres.some(([x, z]) => q.x === x && q.z === z) && q.pool!.wet.some((v) => v > 0)), `${q.x},${q.z}`).toBe(true);
  });
});

describe('weather', () => {
  it('days_differ_and_first_day_is_kind', () => { const days = Array.from({ length: 20 }, (_, d) => [0, 1, 2, 3].map((s) => skyOf(SEED, d * 4 + s)).join()); expect(new Set(days).size).toBeGreaterThan(8); expect(days[0]).not.toMatch(/storm|rain/); expect(days.join()).toMatch(/storm/); });
  it('changes_smoothly', () => { for (let h = 0; h < 200; h += 0.05) expect(Math.abs(weatherAt(SEED, h).rain - weatherAt(SEED, h + 0.05).rain)).toBeLessThan(0.12); });
});

describe('body', () => {
  it('a_player_who_does_nothing_lasts_the_first_day_but_not_the_third', () => { hours(20); expect(p.body.hp).toBeGreaterThan(20); hours(50); expect(p.body.food === 0 || p.cause !== '').toBe(true); });
  it('water_soaks_cools_and_fire_dries', () => { const l = w.land.shore[0]!, r = Math.hypot(l.x, l.z); p.x = l.x * (1 + 14 / r); p.z = l.z * (1 + 14 / r); run(3); expect(p.wet).toBe(1); const cold = p.feels; p.x = w.land.start.x; p.z = w.land.start.z; place('fire', { fuel: 5, lit: true }); run(1); expect(p.feels).toBeGreaterThan(cold + 15); hours(0.6); expect(p.wet).toBeLessThan(0.1); });
  it('the_north_kills_the_unprepared_and_spares_the_dressed', () => { p.x = 0; p.z = -640; hours(1); const bare = p.feels; p.wear.body = make('fur_coat', 1, 0); p.wear.head = make('fur_hat', 1, 0); p.wear.legs = make('hide_trousers', 1, 0); p.wear.feet = make('fur_boots', 1, 0); p.wet = 0; run(1); expect(p.feels - bare).toBeGreaterThan(20); expect(bare).toBeLessThan(0); });
  it('untreated_bleeding_turns_to_infection_and_a_bandage_stops_it', () => { p.wounds.bleed = 0.01; p.body.hp = 100; w.act(p.id, { c: 'use', i: 1 }); run(4); expect(p.wounds.bleed).toBe(0); p.wounds.bleed = 6.9; hours(0.3); expect(p.wounds.infect).toBeGreaterThan(0); });
  it('sleeping_speeds_time_only_when_everyone_sleeps', () => { const q = w.join('b', '둘'); p.body.rest = q.body.rest = 30; place('leanto'); w.act(p.id, { c: 'obj', id: w.nextId - 1, how: 'sleep' }); run(0.3); expect(p.asleep).toBe(true); expect(w.rate).toBe(1); q.x = p.x; q.z = p.z; w.act(q.id, { c: 'obj', id: w.nextId - 1, how: 'sleep' }); run(0.3); expect(w.rate).toBeGreaterThan(10); });
  it('a_heavy_pack_slows_walking', () => { const v = pace(p, false, 0); give('log', 6); give('log', 2); expect(pace(p, false, 0)).toBeLessThan(v); });
});

describe('making', () => {
  it('knife_from_the_ground_up', () => { w.rand = () => 0.5; give('flint'); give('stick'); give('fibre', 2); w.act(p.id, { c: 'craft', i: RECIPES.findIndex((r) => r.out === 'knife') }); run(5); expect(count(p.bag, 'knife')).toBe(1); expect(count(p.bag, 'fibre')).toBe(0); });
  it('a_fire_is_built_lit_fed_and_boils_water', () => {
    w.rand = () => 0.5; p.skill.fire = 999; p.x -= 0; p.z -= 6; give('stone', 5); give('stick', 14); give('fibre', 9); give('lighter'); give('water_d', 2); let spot: [number, number] = [0, 0]; for (let a = 0; a < 6.3; a += 0.3) if (w.canBuild('fire', p.x + Math.sin(a) * 2, p.z + Math.cos(a) * 2)) spot = [p.x + Math.sin(a) * 2, p.z + Math.cos(a) * 2];
    w.act(p.id, { c: 'build', k: 'fire', x: spot[0], z: spot[1], ry: 0 }); run(5); const f = [...w.objs.values()].at(-1)!; expect(f.k).toBe('fire'); w.act(p.id, { c: 'obj', id: f.id, how: 'light' }); run(5); expect(f.lit).toBe(true); w.act(p.id, { c: 'obj', id: f.id, how: 'fuel' }); expect(f.fuel).toBeGreaterThan(1.5); w.act(p.id, { c: 'craft', i: RECIPES.findIndex((r) => r.out === 'water') }); run(20); w.act(p.id, { c: 'obj', id: f.id, how: 'lift' }); run(1); expect(count(p.bag, 'water')).toBe(1);
  });
  it('a_tree_is_picked_once_then_felled_with_an_axe', () => { w.rand = () => 0.5; const t = w.land.propsNear(0, 300, 200).find((q) => q.kind === 'pine')!; p.x = t.x + 1; p.z = t.z; w.act(p.id, { c: 'prop', id: t.id }); run(3); const n = count(p.bag, 'stick'); expect(n).toBeGreaterThan(0); w.act(p.id, { c: 'prop', id: t.id }); run(3); expect(count(p.bag, 'stick')).toBe(n); w.act(p.id, { c: 'prop', id: t.id, tool: true }); run(8); expect(count(p.bag, 'log')).toBe(0); give('axe'); w.act(p.id, { c: 'prop', id: t.id, tool: true }); run(8); expect(count(p.bag, 'log')).toBeGreaterThan(1); expect(w.gone.has(t.id)).toBe(true); });
  it('stacks_merge_split_and_swap', () => { const b: Bag = [make('stick', 10, 0), null, make('stone', 3, 0)]; move(b, 0, b, 1, 4); expect([b[0]!.n, b[1]!.n]).toEqual([6, 4]); move(b, 1, b, 0); expect(b[0]!.n).toBe(10); move(b, 0, b, 2); expect(b[0]!.k).toBe('stone'); });
});

describe('danger', () => {
  it('a_friend_can_help_the_fallen_up', () => { const q = w.join('b', '둘'); q.x = p.x + 1; q.z = p.z; w.harm(p, 500, 'wolf'); expect(p.down).toBeGreaterThan(30); expect(p.pose).toBe('down'); w.act(q.id, { c: 'help', id: p.id }); run(6); expect(p.down).toBe(0); expect(p.pose).toBe('idle'); expect(p.body.hp).toBeGreaterThan(5); });
  it.each(['easy', 'normal', 'hard'])('%s_costs_what_it_says', (diff) => { w = new World(SEED, diff, rng(3)); p = w.join('a', '하나'); for (const k of ['stick', 'stone', 'log', 'flint', 'rope', 'berry', 'cloth']) give(k); const n = p.bag.filter(Boolean).length; w.harm(p, 500, 'cold'); run(8); const left = p.bag.filter(Boolean).length, rule = DIFFICULTY[diff]!; expect(p.over).toBe(rule.ends); expect(left).toBe(n - Math.ceil(n * rule.loses)); expect([...w.objs.values()].some((o) => o.v === 'lost')).toBe(true); });
  it('wolves_bite_and_fear_fire', () => { const m = w.addMob('wolf', p.x + 6, p.z - 2); run(5); expect(p.body.hp).toBeLessThan(78); m.x = p.x + 5; m.z = p.z - 3; place('fire', { fuel: 5, lit: true }); const hp = p.body.hp; p.wounds.bleed = 0; run(4); expect(Math.hypot(m.x - p.x, m.z - p.z)).toBeGreaterThan(7); expect(p.body.hp).toBeGreaterThan(hp - 1); });
});

describe('dog', () => {
  it('shares_food_then_follows_warns_and_digs', () => {
    const g = w.dog; p.x = g.x + 3; p.z = g.z; run(1); expect(g.friend).toBe(''); w.act(p.id, { c: 'dog', how: 'pet' }); w.act(p.id, { c: 'dog', how: 'feed' }); run(2.2); expect(g.friend).toBe(p.id); expect(count(p.bag, 'can')).toBe(0); expect(count(p.bag, 'scrap')).toBe(1);
    p.x -= 60; run(25); expect(Math.hypot(g.x - p.x, g.z - p.z)).toBeLessThan(14); w.drain(); w.addMob('wolf', g.x + 14, g.z); run(0.5); expect(w.drain().some((o) => o.ev.e === 'bark')).toBe(true); w.mobs.clear(); p.body = { warm: 90, food: 90, water: 90, rest: 90, hp: 90 }; let found = false; for (let i = 0; i < 9 && !found; i++) { hours(1); w.mobs.clear(); found = w.drain().some((o) => o.ev.e === 'found'); } expect(found).toBe(true); expect(World.load(w.save()).dog.friend).toBe(p.id);
  });
});

describe('world', () => {
  it('save_and_load_keep_everything', () => { give('axe'); hours(5); const q = World.load(w.save()); expect(q.hour).toBe(w.hour); expect(q.objs.size).toBe(w.objs.size); expect(Array.from(q.seen)).toEqual(Array.from(w.seen)); expect(count(q.join('a', '하나').bag, 'axe')).toBe(1); expect(q.players.size).toBe(1); });
  it('explored_map_packs_and_unpacks', () => { const a = new Uint8Array(CELLS * CELLS); a[0] = 1; a.fill(1, 500, 900); expect(Buffer.compare(unpack(pack(a)), a)).toBe(0); });
  it('a_map_from_before_the_wider_sea_lies_in_its_middle', () => { const old = new Uint8Array(65536); old[128 * 256 + 128] = 1; const b = unpack(pack(old)); expect(b.length).toBe(CELLS * CELLS); expect(b.indexOf(1)).toBe(CELLS / 2 * CELLS + CELLS / 2); expect(b.lastIndexOf(1)).toBe(b.indexOf(1)); });
  it('only_the_surroundings_are_seen', () => { const n = w.seen.reduce((s, v) => s + v, 0); expect(n).toBeGreaterThan(100); expect(n).toBeLessThan(1500); });
  it('each_tide_brings_something', () => { const before = w.nextId; hours(14); expect([...w.objs.values()].filter((o) => o.k === 'wash' && o.id >= before).length).toBeGreaterThan(15); });
  it('nonsense_from_a_client_changes_nothing', () => { const s = JSON.stringify([p.bag, p.x, p.z, p.body]); for (const m of [{ c: 'move', x: NaN, z: 1, ry: 0 }, { c: 'move', x: p.x + 300, z: p.z, ry: 0 }, { c: 'drop', i: -1 }, { c: 'drop', i: 1.5 }, { c: 'swap', i: 0, j: 99 }, { c: 'craft', i: 1e9 }, { c: 'build', k: '__proto__', x: p.x, z: p.z, ry: 0 }, { c: 'prop', id: '../x' }, { c: 'obj', id: 'x', how: 'open' }, { c: 'box', from: 'box', i: 0 }, { c: 'off', slot: 'constructor' }, { c: 'use', i: 'a' }, { c: 'help', id: 'p9' }, {}]) w.act(p.id, m as never); expect(JSON.stringify([p.bag, p.x, p.z, p.body])).toBe(s); });
});

describe('things over time', () => {
  const burnt = (hour: number) => { w.hour = hour; const id = w.nextId; place('fire', { fuel: 3, lit: true }); hours(0.5); return 3 - w.objs.get(id)!.fuel!; };
  it('rain_eats_an_open_fire', () => { const dry = burnt(12); expect(weatherAt(SEED, 62).rain).toBeGreaterThan(0.3); expect(burnt(62)).toBeGreaterThan(dry * 1.8); });
  it('what_was_taken_grows_back', () => { const s = w.land.propsNear(0, 300, 200).find((q) => q.kind === 'sticks')!; p.x = s.x; p.z = s.z; w.act(p.id, { c: 'prop', id: s.id }); run(2); expect(w.gone.has(s.id)).toBe(true); w.hour += PROPS.sticks!.regrow * (1 + SEASON.regrow) + 0.1; /* it is winter */ run(1); hours(0.3); expect(w.gone.has(s.id)).toBe(false); });
  it('clothes_are_mended_on_the_body_with_what_they_are_made_of', () => { w.rand = () => 0.99; p.wear.body = { ...make('raincoat', 1, 0), d: 0.3 }; give('cloth'); w.act(p.id, { c: 'fix', slot: 'body' }); run(4); expect(p.wear.body.d).toBeCloseTo(0.3, 1); give('sail'); w.act(p.id, { c: 'fix', slot: 'body' }); run(4); expect(p.wear.body.d).toBeCloseTo(0.75, 1); expect([count(p.bag, 'sail'), count(p.bag, 'cloth')]).toEqual([0, 1]); });
  it('a_worn_tool_is_mended_with_its_material', () => { give('axe'); give('stone', 2); const i = p.bag.findIndex((s) => s?.k === 'axe'); p.bag[i]!.d = 0.3; w.act(p.id, { c: 'fix', i }); run(4); expect(p.bag[i]!.d).toBeCloseTo(0.75, 1); expect(count(p.bag, 'stone')).toBe(1); });
  it('spoiled_food_feeds_half', () => { p.body.food = 20; give('meat_c'); const i = p.bag.findIndex((s) => s?.k === 'meat_c'); p.bag[i]!.t = w.hour - 1; w.act(p.id, { c: 'use', i }); run(4); expect(p.body.food - 20).toBeLessThan(ITEMS.meat_c!.eat!.food! * 0.55); expect(count(p.bag, 'meat_c')).toBe(0); });
  it('a_dropped_bundle_comes_back_in_one_press_and_opens_when_the_bag_is_full', () => { give('log', 3); const had = count(p.bag, 'log'), drop = () => { const id = w.nextId; w.act(p.id, { c: 'drop', i: p.bag.findIndex((s) => s?.k === 'log') }); return id; }; let id = drop(); w.act(p.id, { c: 'obj', id, how: 'open' }); expect(count(p.bag, 'log')).toBe(had); expect(w.objs.has(id)).toBe(false); id = drop(); p.bag.forEach((s, i) => { p.bag[i] = s ?? { k: 'axe', n: 1, d: 1 }; }); w.act(p.id, { c: 'obj', id, how: 'open' }); expect(w.objs.has(id)).toBe(true); expect(p.open).toBe(id); });
  it('a_box_keeps_what_is_put_in', () => { give('log', 3); const id = w.nextId; place('box', { bag: Array(20).fill(null) }); w.act(p.id, { c: 'obj', id, how: 'open' }); w.act(p.id, { c: 'box', from: 'bag', i: p.bag.findIndex((s) => s?.k === 'log') }); expect(count(w.objs.get(id)!.bag!, 'log')).toBe(3); w.act(p.id, { c: 'box', from: 'box', all: true }); expect(count(p.bag, 'log')).toBe(3); });
});

it('a_burning_fire_tells_every_screen_what_is_left', () => { const o = place('fire', { fuel: 3, lit: true }); w.drain(); hours(1); const told = w.drain().map((q) => q.ev).filter((e) => e.e === 'obj' && (e.o as { id: number }).id === o.id); expect(told.length).toBeGreaterThan(1); });
