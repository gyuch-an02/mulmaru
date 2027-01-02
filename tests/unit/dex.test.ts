import { beforeEach, describe, expect, it } from 'vitest';
import { World, type Player } from '../../src/sim/sim.ts';
import { count, make, ORDERS, sort, take, weight, type Bag } from '../../src/sim/bag.ts';
import { biting, noted, sighted } from '../../src/sim/dex.ts';
import { FISH, ITEMS, LAY, MOBS, RECIPES, REGIONS, regionsOf } from '../../src/sim/data.ts';
import { nameOf } from '../../src/sim/mix.ts';
import { ABOUT } from '../../src/client/about.ts';
import { gains, haunts, isle } from '../../src/client/book.ts';
import { happen, shoalAt } from '../../src/sim/events.ts';
import { reel } from '../../src/sim/angling.ts';
import { rng } from '../../src/sim/rng.ts';
import { STEEP, walk } from '../../src/sim/walk.ts';

let w: World, p: Player;
beforeEach(() => { w = new World(7, 'normal', () => 0.4); p = w.join('나', 'k'); (w as unknown as { spawn: () => void }).spawn = () => {}; w.nextEvent = 1e9; w.drain(); });

describe('the creatures of the island', () => {
  it('something_bites_everywhere_at_every_hour', () => { for (const r of REGIONS) for (const water of ['sea', 'fresh'] as const) for (let h = 0; h < 24; h++) expect(biting(water, r.id, h).length, `${r.id} ${water} ${h}`).toBeGreaterThan(0); });
  it('each_has_a_text_and_a_home', () => { for (const k of [...Object.keys(FISH), ...Object.keys(MOBS)]) { const text = ABOUT[FISH[k] ? k : `beast_${k}`]; expect(text, k).toBeTruthy(); expect(text, k).not.toMatch(/(니다|이다|해요|시오)(\.|$)/); const homes = [LAY - 1, LAY].map((lay) => { Object.assign(isle, { lay, regions: regionsOf(lay) }); return haunts(k); }); /* some live only on older islands, some only on new ones */ expect(homes.some(Boolean), k).toBe(true); } Object.assign(isle, { lay: LAY, regions: REGIONS }); });
  it('the_book_is_shared_kept_and_remembers_the_longest', () => {
    noted(w, p, 'mackerel', 30); expect(noted(w, p, 'mackerel', 41)).toBe(true); expect(noted(w, p, 'mackerel', 35)).toBe(false); expect(w.dex.mackerel).toEqual({ n: 3, cm: 41, by: p.name }); const told = w.drain().filter((o) => o.ev.e === 'dex'); expect(told.length).toBe(3); expect(told.every((o) => o.to === null)).toBe(true);
    expect(World.load(w.save()).dex.mackerel).toEqual(w.dex.mackerel);
  });
  it('a_beast_is_written_down_when_it_is_seen_from_near', () => { w.mobs.set(9001, { id: 9001, k: 'deer', x: p.x + 60, z: p.z } as never); sighted(w, p); expect(w.dex.deer).toBeUndefined(); w.mobs.get(9001)!.x = p.x + 8; sighted(w, p); expect(w.dex.deer).toEqual({ n: 0 }); });
  it('any_small_fish_counts_as_fish_and_big_ones_are_cut_up', () => { const b: Bag = [make('mackerel', 2, 0), make('fish', 1, 0), null]; expect(count(b, 'fish')).toBe(3); take(b, 'fish', 2); expect(count(b, 'fish')).toBe(1); for (const [k, f] of Object.entries(FISH)) if (f.big && k !== 'snapper') expect(RECIPES.some((r) => r.out === 'fish' && r.in[k]), k).toBe(true); });
});
describe('putting a pack in order', () => {
  it('by_kind_by_weight_or_by_rarity_and_nothing_is_lost', () => {
    for (const by of ORDERS) { const b: Bag = [make('stone', 9, 0), make('pearl', 1, 0), make('axe', 1, 0), null, make('stick', 4, 0), make('stone', 5, 0), make('fish', 2, 0)], kg = weight(b); sort(b, 0, 0, by); const l = b.filter((s) => !!s); expect(weight(b)).toBeCloseTo(kg); expect(b.indexOf(null)).toBe(l.length);
      if (by === 'heavy') for (let i = 1; i < l.length; i++) expect(weight([l[i]!])).toBeLessThanOrEqual(weight([l[i - 1]!]) + 1e-9); if (by === 'rare') expect(l[0]!.k).toBe('pearl'); }
  });
});
describe('better things', () => {
  it('a_plain_thing_tells_no_bonus_a_better_one_does', () => { expect(gains('axe')).toEqual([]); expect(gains(nameOf('axe', ['obsidian', 'bone', 'gut'])).length).toBeGreaterThan(0); expect(gains('axe', 2).length).toBeGreaterThan(0); });
  it('a_star_arrow_never_wears_out', () => { const k = nameOf('arrow', ['stick', 'star', 'feather', '0']); expect(ITEMS[k]!.lasts).toBe(Infinity); expect(ITEMS[nameOf('arrow', ['stick', 'iron', 'feather', '0'])]!.lasts).toBeLessThan(100); expect(Number.isFinite(ITEMS[nameOf('arrow', ['stick', 'star', 'feather', 'sulfur'])]!.lasts)).toBe(true); });
  it('bullets_come_from_ore_through_the_furnace', () => { const by = (k: string) => RECIPES.find((r) => r.out === k)!; expect(by('lead').at).toBe('furnace'); expect(by('lead').in.lead_ore).toBeTruthy(); expect(by('nitre').at).toBe('kiln'); expect(by('powder').in.nitre && by('powder').in.sulfur && by('powder').in.charcoal).toBeTruthy(); for (const k of ['powder', 'round', 'bullet']) expect(RECIPES.filter((r) => r.out === k).map((r) => r.at)).toEqual(['loader']); for (const k of ['round', 'bullet']) expect(by(k).in.lead && by(k).in.powder).toBeTruthy(); });
  it('spiked_soles_climb_what_bare_feet_do_not', () => {
    const hill = (rise: number) => ({ at: (x: number) => 10 + Math.max(0, x) * rise, propsNear: () => [], places: [], lakes: [] }) as never, up = (rise: number, climb: number | boolean) => { let a = { x: 0, z: 0 }; for (let i = 0; i < 40; i++) a = walk(hill(rise), [], new Set<string>() as never, a, 0.08, 0, climb); return a.x; };
    const iron = ITEMS[nameOf('fur_boots', ['leather', '0', 'iron'])]!.wear!.climb!, nails = ITEMS[nameOf('fur_boots', ['leather', '0', 'nails'])]!.wear!.climb!; expect(up(STEEP + 0.3, false)).toBeLessThan(0.5); expect(up(STEEP + 0.3, nails)).toBeGreaterThan(2); expect(up(STEEP + 1, nails)).toBeLessThan(0.5); expect(up(STEEP + 1, iron)).toBeGreaterThan(2);
  });
});
describe('petting the dog', () => {
  it('it_comes_before_the_hand_and_rolls_over_after_a_few', () => {
    w.tick(0.1); Object.assign(w.dog, { friend: true, x: p.x + 1, z: p.z, full: 9 }); const modes = new Set<string>(); for (let n = 0; n < 4; n++) { w.act(p.id, { c: 'dog', how: 'pet' }); expect(p.busy?.what).toBe('pet'); for (let i = 0; i < 120 && p.busy; i++) { w.tick(0.1); modes.add(w.dog.mode); } }
    expect(modes.has('pet')).toBe(true); expect(modes.has('belly')).toBe(true); const s = JSON.parse(w.save()) as { dog: { hand?: unknown; patted: number } }; expect(s.dog.hand).toBeUndefined(); expect(s.dog.patted).toBe(0);
  });
});
describe('a haircut', () => {
  it('lets_the_fringe_be_combed_back_and_down_again_without_cutting', () => { p.look = { ...p.look, sex: 'f', hair: 'f_bob', natural: true }; p.sel = 0; p.bag[0] = make('knife', 1, 0); const comb = (swept: boolean) => { w.act(p.id, { c: 'trim', i: 0, hair: 'f_bob', swept }); for (let i = 0; i < 60; i++) w.tick(0.1); }; comb(true); expect(w.lookOf(p)).toMatchObject({ hair: 'f_bob', swept: true }); expect([...World.load(w.save()).players.values()][0]!.look.swept).toBe(true); comb(false); expect(w.lookOf(p).swept).toBeFalsy(); expect(w.lookOf(p).hair).toBe('f_bob'); });
  it('goes_only_shorter_grows_on_from_there_and_is_kept', () => { p.look = { ...p.look, sex: 'm', hair: 'm_wolf', natural: true }; p.sel = 0; p.bag[0] = make('knife', 1, 0); const cut = (hair: string) => { w.act(p.id, { c: 'trim', i: 0, hair }); for (let i = 0; i < 60; i++) w.tick(0.1); }; cut('m_long'); expect(w.lookOf(p).hair).toBe('m_wolf'); cut('f_pixie'); expect(w.lookOf(p).hair).toBe('m_wolf'); cut('m_buzz'); expect(w.lookOf(p).hair).toBe('m_buzz'); w.hour += 7 * 24; expect(w.lookOf(p).hair).toBe('m_sports'); expect([...World.load(w.save()).players.values()][0]!.trimmed?.hair).toBe('m_buzz'); });
});
describe('a shoal at the beach', () => {
  it('lies_in_deep_water_leaves_fish_on_the_sand_and_only_feeds_rods_near_it', () => {
    const s = w.land.shore[0]!; p.x = s.x; p.z = s.z; w.objs.clear(); w.rand = rng(4); expect(happen(w, 'shoal', p)).toBe(true); const q = w.shoal!; expect(w.land.depth(q.x, q.z, w.sea)).toBeGreaterThan(0.5); expect(shoalAt(w, q.x + 5, q.z)).toBe(q); expect(shoalAt(w, q.x + 80, q.z)).toBeNull();
    const heap = [...w.objs.values()].filter((o) => o.v === 'stranded'); expect(heap.length).toBeGreaterThan(0); const k = heap[0]!.bag![0]!.k; p.x = heap[0]!.x; p.z = heap[0]!.z; w.act(p.id, { c: 'obj', id: heap[0]!.id, how: 'open' }); expect(count(p.bag, k)).toBeGreaterThan(0); expect(w.dex[k]!.n).toBeGreaterThan(0);
    expect(World.load(w.save()).shoal).toEqual(q); w.hour = q.till + 0.1; expect(shoalAt(w, q.x, q.z)).toBeNull();
  });
  it('brings_no_rubbish_and_several_small_fish_at_once', () => {
    w.shoal = { x: p.x, z: p.z, till: w.hour + 5 }; const got: { k: string; n: number }[] = []; w.rand = rng(3); p.bag[0] = make('rod', 1, 0); p.sel = 0; for (let i = 0; i < 300; i++) { p.bag[0]!.d = 1; p.busy = { what: 'fish' } as never; p.nibble = w.clock + 9; reel(w, p); got.push({ k: p.line!.k, n: p.line!.n }); p.busy = null; p.line = undefined; }
    expect(got.every((g) => FISH[g.k] || ['letter', 'pearl'].includes(g.k))).toBe(true); expect(got.some((g) => g.n === 3 && !FISH[g.k]!.big)).toBe(true); expect(got.filter((g) => FISH[g.k]?.big).every((g) => g.n === 1)).toBe(true);
  });
});
