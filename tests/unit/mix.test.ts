import { STUFF } from '../../src/client/gfx/shape.ts';
// Things made of materials one picks: numbers, discovery, saving, and everything that reads a thing by its name.
import { beforeEach, expect, it } from 'vitest';
import { add, alike, count, make, nock, quiver, sort } from '../../src/sim/bag.ts';
import { DISHES, ITEMS, MOBS, RECIPES, WORTH } from '../../src/sim/data.ts';
import { price } from '../../src/sim/trade.ts';
import { base, bondsOf, BREWS, common, fitted, kindOf, learned, likes, MIXES, nameOf, sleeve, treats } from '../../src/sim/mix.ts';
import { burden, carry, scraps, spread } from '../../src/sim/skills.ts';
import { SITES } from '../../src/sim/sites.ts';
import { fittingsOn, shapeOf } from '../../src/client/gfx/wares.ts';
import { pace, World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player, news: Record<string, unknown>[];
const run = (s: number) => { for (let t = 0; t < s; t += 0.05) { w.tick(0.05); news.push(...w.drain().map((o) => o.ev)); } };
const fill = (need: Record<string, number>, n = 1) => { p.bag.fill(null); for (const [k, q] of Object.entries(need)) add(p.bag, make(k, q * n, w.hour)); };
beforeEach(() => { news = []; w = new World(7, 'easy', () => 0.5); w.nextEvent = 1e9; p = w.join('a', 'a'); p.dishes = Object.keys(DISHES); });

it('test_every_mixture_is_a_whole_item_of_its_own', () => {
  expect(Object.keys(BREWS).length).toBeGreaterThan(1000);
  for (const [k, b] of Object.entries(BREWS)) { const it = ITEMS[k]!; expect(it, k).toBeTruthy(); expect(b.r.out).toBe(k); expect(k).toMatch(/^[\w-]+$/); expect(it.kg).toBeGreaterThan(0.02); for (const [q, n] of Object.entries(b.r.in)) { expect(ITEMS[q], q).toBeTruthy(); expect(n).toBeGreaterThan(0); }
    if (k.includes('-')) { expect(it.about, k).toMatch(/[.]$/); expect(it.about, k).not.toMatch(/이다|함\.|undefined/); expect(it.name).not.toContain('undefined'); } if (it.tool) { expect(it.tool.uses).toBeGreaterThan(it.tool.kind === 'light' ? 0 : 20); expect(ITEMS[it.tool.fix], k).toBeTruthy(); } if (it.eat) expect(Object.values(it.eat).some(Number.isNaN)).toBe(false); }
});
/** Each material in each seat once; clothes on the body need the model and are looked at in the game. */
const each = Object.entries(MIXES).flatMap(([m, M]) => M.seats.flatMap((s, i) => Object.keys(s.of).map((q) => { const p = M.seats.map((t) => (t.free ? '0' : Object.keys(t.of)[0]!)); p[i] = q; return nameOf(m, p); })));
it('test_every_material_has_a_shape', () => { for (const k of each) { const slot = ITEMS[k]!.wear?.slot; if (slot && (slot !== 'hands' || sleeve(k)) && slot !== 'back') continue; const n = (BREWS[k]!.mix === 'pack' ? fittingsOn(k)?.geo() ?? shapeOf('frame') : shapeOf(k)).attributes.position!.count; expect(n, k).toBeGreaterThan(50); } });
it('test_plain_things_keep_their_names_and_numbers', () => { expect(nameOf('axe', ['stone', 'stick', 'rope'])).toBe('axe'); expect(nameOf('axe', ['iron', 'stick', 'leather'])).toBe('iron_axe'); expect(nameOf('bow', ['stick', '0', 'gut', '0'])).toBe('bow'); expect(ITEMS.axe!.tool).toMatchObject({ hurt: 14, uses: 70 }); expect(Object.keys(ITEMS).some((k) => k.includes('-'))).toBe(false); for (const [m, M] of Object.entries(MIXES)) for (const k of [m, ...Object.keys(M.plain)]) expect(BREWS[k], k).toBeTruthy(); });
it('test_sharp_glass_cuts_better_and_breaks_sooner', () => { const t = (k: string) => ITEMS[k]!.tool!, a = t('axe-obsidian-stick-rope'); expect(a.hurt).toBe(28); expect(a.uses).toBeLessThan(t('axe').uses); expect(t('axe-obsidian-bone-leather').uses).toBeGreaterThan(a.uses); expect(t('iron_axe-iron-bone-leather').uses).toBeGreaterThan(t('iron_axe').uses); });
it('test_making_one_tells_everybody_once_and_is_saved', () => {
  const k = 'axe-flint-stick-leather', r = BREWS[k]!.r, q = w.join('b', 'b'); expect(common(k)).toBe(false); fill(r.in, 2); w.act(p.id, { c: 'craft', k }); run(12); expect(count(p.bag, k)).toBe(1); expect(w.tried).toEqual([k]); expect(w.hello(q.id).tried).toEqual([k]);
  w.act(p.id, { c: 'craft', k }); run(12); expect(count(p.bag, k)).toBe(2); expect(news.filter((e) => e.e === 'tried').length).toBe(1);
  const again = World.load(w.save()); expect(again.tried).toEqual([k]); expect([...again.players.values()][0]!.bag.some((s) => s?.k === k)).toBe(true);
});
it('test_a_command_can_only_name_what_there_is', () => { fill({ stone: 9, stick: 9, rope: 9 }); for (const k of ['axe-gold-stick-rope', 'constructor', '__proto__', 'soup-', 7]) w.act(p.id, { c: 'craft', k } as never); run(8); expect(p.bag.filter(Boolean).length).toBe(3); });
it('test_the_better_axe_fells_faster', () => { p.bag.fill(null); p.sel = 0; p.bag[1] = make('axe', 1, 0); p.bag[2] = make('axe-obsidian-stick-rope', 1, 0); expect(w.tool(p, 'axe')).toBe(p.bag[2]); });
it('test_a_soup_of_its_own_comes_off_the_fire', () => {
  const k = 'soup-water-fish-potato-0', f = w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 9, lit: true, snug: true }); fill(BREWS[k]!.r.in); w.act(p.id, { c: 'craft', k }); run(40); expect(f.pans?.[0]?.k).toBe(k); w.act(p.id, { c: 'obj', id: f.id, how: 'lift' }); run(4); expect(count(p.bag, k)).toBe(1); expect(count(p.bag, 'bottle')).toBe(1); expect(w.tried).toEqual([k]);
  const i = p.bag.findIndex((s) => s?.k === k), food = (p.body.food = 20); w.act(p.id, { c: 'use', i }); run(4); expect(p.body.food).toBeGreaterThan(food + 40);
});
it('test_what_reads_a_thing_by_name_knows_mixtures', () => {
  const s = make('soup-water-fish-potato-0', 1, 0); expect(alike(s, make('soup', 1, 0), 0)).toBe(false); expect(likes(s.k)).toBe(likes('soup')); expect(treats([s, make('fish', 1, 0)])).toEqual(['fish', s.k]); expect(quiver([make('arrow', 5, 0)], 'bow-stick-bone-gut-0')).toBe(5); expect(base('star_axe-star-bone-gut')).toBe('star_axe'); expect(scraps(make('axe-flint-bone-gut', 1, 0))?.[0]).toBe('flint');
  const b = [make('soup-water-fish-potato-0', 1, 0), make('stick', 3, 0), make('axe-flint-bone-gut', 1, 0), null]; sort(b, 0); expect(b[0]!.k).toBe('stick'); expect(b[3]).toBeNull();
});
it('test_every_recipe_that_picks_its_materials_is_in_the_list', () => { for (const r of RECIPES) if (r.mix) expect(BREWS[r.out]?.mix).toBe(r.mix); });
it('test_plain_recipes_ask_for_what_their_seats_say', () => { for (const [m, M] of Object.entries(MIXES)) for (const [k, parts] of Object.entries(M.plain)) { if (k === 'knapsack') continue; /* found, never made */ const r = RECIPES.find((q) => q.out === k)!, want: Record<string, number> = parts.split('-').some((q, i) => M.seats[i]!.of[q]?.bare) ? {} : { ...M.with }; parts.split('-').forEach((q, i) => { const b = M.seats[i]!.of[q]; if (b) want[q] = (want[q] ?? 0) + b.n; }); expect(r.in, k).toEqual(want); expect(r.mix, k).toBe(m); } });
it('test_each_kind_of_tool_has_its_own_rule', () => {
  const t = (k: string) => ITEMS[k]!.tool!; expect(t('pick-stone-plank-rope').more).toBe(0.25); expect(t('spear-flint-plank-rope-nails')).toMatchObject({ reach: 0.7, bleed: 22 }); expect(t('knife-obsidian-stick-fibre').more).toBe(0.3); expect(t('club-log-stone-rope').stun).toBeCloseTo(1.3); expect(t('shovel-iron-stick-rope').cut).toBe(2); expect(t('rod-stick-gut-bone-feather')).toMatchObject({ wait: 0.78, hold: 0.7 }); expect(t('torch-stick-sail-fat').burn).toBeCloseTo(3.6);
  expect(ITEMS['arrow-stick-obsidian-feather-0']).toMatchObject({ tip: 14, lasts: 2 }); expect(nock([make('arrow', 5, 0), make('arrow-stick-obsidian-feather-0', 1, 0), null])).toBe('arrow-stick-obsidian-feather-0');
});
it('test_each_kind_of_food_has_its_own_rule', () => {
  const e = (k: string) => ITEMS[k]!; expect(e('skewer-meat-mushroom-berry-0').eat!.buff).toEqual(['quench', 5]); expect(e('skewer-meat-mushroom-mushroom-0').eat!.buff).toBeUndefined(); expect(e('coffee_c-water-coffee-choco').eat!.buff![1]).toBe(e('coffee_c').eat!.buff![1] + 5); expect(e('porridge-pumpkin-0-herb').cures).toEqual(['poison']); expect(e('bread-barley-meat-0').keeps!).toBeLessThan(e('bread').keeps!); expect(e('jerky-meat-charcoal-0').keeps!).toBeGreaterThan(e('jerky').keeps!); expect(e('ramen-egg-seaweed').eat!.buff).toEqual(['mend', 7]); expect(e('ramen').eat!.buff).toEqual(['hot', 7]); expect(e('soup-water-fish-0-seaweed').eat!.buff).toEqual(['mend', 7]);
});
it('test_each_kind_of_clothes_has_its_own_rule', () => {
  const q = (k: string) => ITEMS[k]!.wear!; expect(q('coat-cloth-bone-gut-0').guard!).toBeGreaterThan(q('coat').guard ?? 0); expect(q('coat-cloth-leather-gut-resin').dry).toBeGreaterThan(q('coat').dry); expect(q('fur_boots-leather-fur-rope').quiet).toBeCloseTo((q('fur_boots').quiet ?? 0) + 0.12); expect(q('frame-plank-leather-cloth')).toMatchObject({ carry: 11, bulk: 0.4 }); expect(q('pack-sail-0-rope-0-0').carry).toBeGreaterThan(q('pack').carry!); expect(q('sweater-cloth-feather-gut').warm).toBeGreaterThan(q('sweater').warm);
  const plain = spread(p, 'bow', 1); p.wear.hands = make('wraps-cloth-leather-0', 1, 0); expect(spread(p, 'bow', 1)).toBeLessThan(plain);
});
it('test_a_barbed_spear_makes_a_beast_bleed_and_a_long_one_reaches', () => {
  const at = (k: string, z: number) => { w.mobs.clear(); const m = w.addMob('boar', p.x, p.z + z); p.bag.fill(null); p.bag[0] = make(k, 1, 0); p.sel = 0; p.breath = 100; p.busy = null; w.act(p.id, { c: 'hit', ry: 0, hold: 0 }); return m; };
  const far = 3.5 + MOBS.boar!.size * 0.5 + 0.4; const near = at('spear', far), long = at('spear-flint-plank-rope-0', far); expect(near.hp).toBe(near.max); expect(long.hp).toBeLessThan(long.max); expect(at('spear-flint-stick-rope-nails', 2).bleed).toBeGreaterThanOrEqual(w.clock + 22);
});
it('test_a_torch_of_bone_leaves_the_bone', () => { const k = 'torch-bone-fibre-resin'; p.bag.fill(null); p.bag[0] = { ...make(k, 1, 0), d: 0.001 }; p.sel = 0; run(3); expect(count(p.bag, k)).toBe(0); expect(count(p.bag, 'bone')).toBe(1); });
it('test_a_friend_sees_what_is_worn_on_the_hands_legs_and_back', () => { const f = w.join('friendkey02', '노을'); p.wear.hands = make('wraps-leather-resin-0', 1, 0); p.wear.legs = make('hide_trousers-sail-bone-gut', 1, 0); p.wear.back = make('frame-plank-leather-fur', 1, 0); p.wear.under = make('sweater', 1, 0); expect(w.view(f.id).pl.find((q) => q.id === p.id)).toMatchObject({ hands: 'wraps-leather-resin-0', legs: 'hide_trousers-sail-bone-gut', back: 'frame-plank-leather-fur', under: 'sweater' }); });
it('test_a_worn_pack_is_bettered_part_by_part', () => {
  const k = 'pack-cloth-bone-leather-0-0', go = (to: string) => { w.act(p.id, { c: 'craft', k: to }); run(8); }; fill({ bone: 5, leather: 2 }); p.wear.back = { ...make('pack', 1, 0), d: 0.6 };
  go(k); expect(p.wear.back).toMatchObject({ k, n: 1 }); expect(p.wear.back!.d).toBeLessThanOrEqual(0.6); expect([count(p.bag, 'bone'), count(p.bag, 'leather'), count(p.bag, 'rope')]).toEqual([0, 0, 2]);
  // Taking a part off gives it back; a pack somebody found takes over all that was fitted, and comes back whole.
  go('pack-cloth-0-leather-0-0'); expect(count(p.bag, 'bone')).toBe(5); add(p.bag, { ...make('knapsack', 1, 0), d: 0.4 }); go(nameOf('pack', ['knapsack', 'bone', 'leather', '0', '0'])); expect(p.wear.back!.k).toBe('knapsack-knapsack-bone-leather-0-0'); expect(p.wear.back!.d).toBeCloseTo(0.4, 1); expect(count(p.bag, 'knapsack')).toBe(0);
  add(p.bag, make('cloth', 4, 0)); go(k); expect(p.bag.find((s) => s?.k === 'knapsack')!.d).toBeCloseTo(0.4, 1); expect(p.wear.back!.d).toBeGreaterThan(0.9);
});
it('test_a_second_pack_is_made_whole_and_a_found_one_cannot_be_made', () => { fill({ cloth: 4, rope: 2 }); p.wear.back = make('pack', 1, 0); w.act(p.id, { c: 'craft', k: 'pack' }); run(12); expect(count(p.bag, 'pack')).toBe(1); p.wear.back = null; p.bag.fill(null); p.bag[0] = { ...make('knapsack', 1, 0), d: 0.2 }; w.act(p.id, { c: 'craft', k: 'knapsack' }); run(12); expect(p.bag[0]!.d).toBe(0.2); });
it('test_a_part_moved_to_another_place_costs_nothing_twice', () => { expect(fitted(BREWS['pack-cloth-0-rope-0-leather']!.r, 'pack-cloth-0-rope-leather-0')).toMatchObject({ in: {}, back: { leather: 1 } }); expect(fitted(BREWS.axe!.r, 'pack')).toBe(BREWS.axe!.r); });
it('test_a_frame_beats_the_best_pack_for_logs_only', () => {
  const logs = (k: string) => { p.wear.back = make(k, 1, 0); p.bag.fill(null); let n = 0; for (p.bag[0] = make('log', 1, 0); burden(p) <= carry(p).free; p.bag[0]!.n++) n++; return n; }, best = Object.keys(BREWS).filter((k) => BREWS[k]!.mix === 'pack').sort((a, b) => ITEMS[b]!.wear!.carry! - ITEMS[a]!.wear!.carry!)[0]!;
  expect(logs('frame')).toBeGreaterThan(logs(best)); expect(ITEMS[best]!.wear!.carry).toBeGreaterThan(ITEMS.frame!.wear!.carry! * 2); p.bag.fill(null); const slow = pace(p, true, 0); p.wear.back = make('frame', 1, 0); expect(pace(p, true, 0)).toBeLessThan(slow);
});
it('test_what_is_built_knows_its_material', () => { const kinds = (k: string) => { const u = shapeOf(k).attributes.uv!, s = new Set<number>(); for (let i = 0; i < u.count; i++) s.add(Math.round((-1 - u.getX(i)) * 10) / 10); return s; };
  expect(kinds('axe-iron-bone-leather'.replace('axe-iron', 'iron_axe-iron'))).toEqual(new Set([STUFF.iron, STUFF.bone, STUFF.leather])); expect(kinds('shovel-scrap-bone-leather')).toContain(STUFF.scrap); expect(kinds('axe')).toContain(STUFF.stone);
  const g = fittingsOn('pack-leather-bone-gut-cloth-sail')!.geo().attributes.uv!, on = new Set<number>(); for (let i = 0; i < g.count; i++) on.add(Math.round(-1 - g.getX(i))); for (const k of ['bone', 'gut', 'cloth', 'sail', 'iron']) expect(on, k).toContain(STUFF[k]); });
it('test_every_bond_joins_two_seats_and_leaves_plain_things_alone', () => {
  for (const [m, M] of Object.entries(MIXES)) { for (const q of Object.keys(M.bonds ?? {})) expect(Object.values(BREWS).some((b) => b.mix === m && bondsOf(m, b.parts).some((x) => x.b === M.bonds![q])), `${m} ${q}`).toBe(true); for (const p of [...Object.values(M.plain), ...Object.values(M.like ?? {}), ...(M.known ?? []).map((k) => BREWS[k]!.parts.join('-'))]) expect(bondsOf(m, p.split('-')), `${m} ${p}`).toEqual([]); }
});
it('test_two_materials_change_each_other', () => {
  const t = (k: string) => ITEMS[k]!.tool!, q = (k: string) => ITEMS[k]!.wear!; expect(t('axe-obsidian-bone-rope').uses).toBe(Math.round(70 * 0.57 * 1.3 * 0.7)); expect(t('axe-obsidian-bone-rope').uses).toBeLessThan(t('axe-obsidian-stick-rope').uses); expect(t('pick-bone-bone-rope').uses).toBeGreaterThan(t('pick-bone-stick-rope').uses * 1.5); expect(t('spear-bone-stick-rope-shell').bleed).toBe(18);
  expect(q('coat-fur-0-gut-resin'.replace('coat', 'fur_coat')).warm).toBeLessThan(q('fur_coat').warm); expect(q('hide_trousers-leather-leather-gut').guard).toBeCloseTo(q('hide_trousers').guard! + 0.08);
});
it('test_a_bond_learned_on_one_tool_is_known_on_the_others', () => { const known = learned(['axe-obsidian-bone-rope']); expect(known.has(bondsOf('spear', ['obsidian', 'bone', 'rope', '0'])[0]!.b.tell)).toBe(true); expect(known.has(bondsOf('axe', ['flint', 'stick', 'gut'])[0]!.b.tell)).toBe(false); });
it('test_no_tie_is_best_at_everything', () => {
  for (const [m, h] of [['axe', 'stone-stick'], ['spear', 'bone-stick'], ['club', 'stick-stone'], ['shovel', 'stone-stick'], ['pick', 'stone-stick']] as const) { const [r, g, l] = ['rope', 'gut', 'leather'].map((x) => ITEMS[nameOf(m, [...h.split('-'), x, ...(m === 'spear' ? ['0'] : [])])]!.tool!) as [NonNullable<(typeof ITEMS)[string]['tool']>, NonNullable<(typeof ITEMS)[string]['tool']>, NonNullable<(typeof ITEMS)[string]['tool']>]; expect(l.uses, m).toBeGreaterThan(g.uses); expect(g.uses).toBeGreaterThan(r.uses); expect(l.puff!).toBeGreaterThan(r.puff ?? 1); expect(l.cut!).toBeLessThan(r.cut ?? 1); expect(g.uses / g.damp!).toBeLessThan(r.uses); }
});
it('test_sinew_goes_slack_in_the_wet_and_leather_tires', () => {
  const worn = (k: string, wet: number) => { const s = make(k, 1, 0); p.bag[0] = s; p.wet = wet; w.wearDown(p, s, 1); return 1 - s.d!; }, G = 'axe-stone-stick-gut'; expect(worn(G, 0.8)).toBeCloseTo(worn(G, 0) * 1.8); expect(worn('axe', 0.8)).toBeCloseTo(worn('axe', 0)); expect(ITEMS.star_spear!.tool!.damp).toBe(1.8); expect(ITEMS.bow!.tool!.damp).toBeUndefined();
  const breath = (k: string) => { p.bag.fill(null); p.bag[0] = make(k, 1, 0); p.sel = 0; p.breath = 100; p.busy = null; w.act(p.id, { c: 'hit', ry: 0, hold: 0 }); return 100 - p.breath; }; expect(breath('club-stick-stone-leather')).toBeGreaterThan(breath('club')); expect(breath('club-stick-stone-gut')).toBeLessThan(breath('club'));
});
it('test_the_ferryman_knows_what_a_thing_is_made_of', () => {
  expect(price('axe')).toBe(WORTH.axe); expect(price('axe-obsidian-stick-rope')).toBeCloseTo(WORTH.axe! + 10 - 0.8); expect(price('rod-stick-rope-bone-pearl')).toBeCloseTo(WORTH.rod! + 18);
  for (const k of Object.keys(BREWS)) { expect(price(k), k).toBeGreaterThan(0); expect(price(k), k).toBeGreaterThanOrEqual((WORTH[base(k)] ?? 1) / 2); }
});
it('test_rare_materials_have_many_uses_and_a_thing_of_them_is_rare', () => {
  for (const q of ['star', 'white_pelt', 'scale', 'claw', 'boltwood', 'sulfur', 'baleen']) { const uses = Object.values(MIXES).flatMap((m) => m.seats).filter((s) => Object.hasOwn(s.of, q)).length + Object.values(SITES).flatMap((s) => s.seats).filter((s) => Object.hasOwn(s.of, q)).length + RECIPES.filter((r) => Object.hasOwn(r.in, q)).length; expect(uses, q).toBeGreaterThanOrEqual(3); }
  const knife = nameOf('knife', ['star', 'bone', 'leather']), claw = ITEMS[nameOf('knife', ['claw', 'stick', 'leather'])]!; expect(ITEMS[knife]!.tool!.hurt).toBeGreaterThan(ITEMS.iron_knife!.tool!.hurt); expect(ITEMS[knife]!.tool!.uses).toBe(700); expect(ITEMS[knife]!.rare).toBe(true); expect(scraps(make(knife, 1, 0))).toBeNull();
  expect(claw.tool!.fix).toBe('bone'); expect(claw.tool!.bleed).toBe(18); expect(ITEMS['knife-obsidian-bone-leather']!.rare).toBeUndefined();
});
it('test_any_tool_of_star_iron_earns_the_deed', () => { const k = nameOf('knife', ['star', 'stick', 'leather']); w.put({ k: 'bench', x: p.x, z: p.z + 1.5, ry: 0, by: p.id }); fill(BREWS[k]!.r.in); w.act(p.id, { c: 'craft', k }); run(30); expect(count(p.bag, k)).toBe(1); expect(p.deeds.star).toBe(1); });
it('test_what_covers_the_hands_is_called_by_what_it_is', () => {
  for (const k of Object.keys(BREWS).filter((q) => BREWS[q]!.mix === 'wraps')) { const word = sleeve(k) ? '토시' : '장갑'; expect(ITEMS[k]!.name, k).toContain(word); expect(kindOf('wraps', BREWS[k]!.parts), k).toBe(word); }
});
