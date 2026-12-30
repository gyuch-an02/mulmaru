import { deepAt } from '../../src/sim/deep.ts';
import { beforeEach, describe, expect, it } from 'vitest';
import { make } from '../../src/sim/bag.ts';
import { BOOK, ITEMS, SKILL, type Skill } from '../../src/sim/data.ts';
import { bookOf, lore, readOf, readOut, tinderOf } from '../../src/sim/reading.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';
import { level, practise } from '../../src/sim/skills.ts';

let w: World, p: Player, q: Player;
const NOON = 24 * 3 + 11, NIGHT = 24 * 3 + 23;
const run = (secs: number, dt = 0.1) => { for (let t = 0; t < secs; t += dt) { w.tick(dt); w.mobs.clear(); for (const o of [p, q]) Object.assign(o.body, { food: 80, water: 80, warm: 80, rest: 80, hp: 100 }); } };
const whys = () => w.drain().map((e) => (e as unknown as { m?: Record<string, unknown> }).m ?? (e as unknown as Record<string, unknown>));
const read = (k = 'bk_fire', h?: number) => { p.bag[0] = make(k, 1, 0); w.act(p.id, { c: 'use', i: 0, h }); };

beforeEach(() => { w = new World(7, 'easy', rng(7)); p = w.join('a', '가'); q = w.join('b', '나'); w.nextEvent = 1e9; w.hour = NOON; q.x = p.x + 60; w.mobs.clear(); w.drain(); });

describe('books', () => {
  it('a_book_gives_no_practice_but_makes_it_go_further_by_what_was_read', () => {
    read('bk_fire', 0.5); run(31); expect(readOf(p, 'bk_fire')).toBeCloseTo(0.5, 2); expect(p.busy).toBeNull(); expect(p.skill.fire ?? 0).toBe(0);
    practise(w, p, 'fire', 4); expect(p.skill.fire).toBeCloseTo(4 * (1 + (BOOK.times[0]! - 1) * 0.5), 1);
  });
  it('each_volume_works_for_its_own_levels_only', () => {
    p.pages = { bk_fish: 1, bk_fish3: 1 }; const at = [0, 1, 2, 3, 4, 5].map((l) => lore(p, 'fish', l)); expect(at).toEqual([2, 2, 1, 1, 3, 1]);
    p.skill.fish = SKILL.xp[1]; expect(level(p, 'fish')).toBe(2); p.pages = {}; read('bk_fish'); expect(p.busy).toBeNull(); read('bk_fish2'); expect(p.busy?.book).toBeGreaterThan(w.hour);
  });
  it('is_read_on_from_where_it_was_left', () => {
    read('bk_cook2', 1); run(20); w.act(p.id, { c: 'stop' }); const n = readOf(p, 'bk_cook2'); expect(n).toBeGreaterThan(0.1); expect(n).toBeLessThan(0.25); expect(p.busy).toBeNull();
    w.act(p.id, { c: 'use', i: 0, h: 5 }); run(125); expect(readOf(p, 'bk_cook2')).toBe(1); expect(p.tally.read).toBe(1); w.act(p.id, { c: 'use', i: 0 }); expect(p.busy).toBeNull();
  });
  it('needs_light_and_no_beast_near', () => {
    w.hour = NIGHT; read(); expect(p.busy).toBeNull(); expect(JSON.stringify(whys())).toContain('dark'); p.bag[1] = make('lantern', 1, 0); p.sel = 1; read(); expect(p.busy?.what).toBe('read'); w.act(p.id, { c: 'stop' });
    w.hour = NOON; read(); w.addMob('wolf', p.x + 5, p.z); w.tick(0.1); expect(p.busy).toBeNull(); expect(JSON.stringify(whys())).toContain('prowl');
  });
  it('a_friend_who_sits_near_learns_too_and_the_hours_fly_for_both', () => {
    q.x = p.x + 2; q.z = p.z; q.pose = 'idle'; read(); run(1); expect(w.rate).toBe(1); expect(readOf(q, 'bk_fire')).toBe(0);
    q.pose = 'sit'; run(8); expect(w.rate).toBeGreaterThanOrEqual(1); expect(readOf(p, 'bk_fire')).toBe(1); expect(readOf(q, 'bk_fire')).toBe(1); expect(p.busy).toBeNull();
  });
  it('one_who_reads_alone_beside_a_busy_friend_does_not_hurry_the_day', () => { read(); run(2); expect(w.rate).toBe(1); q.asleep = true; q.bed = -1; w.tick(0.1); expect(w.rate).toBeGreaterThan(1); });
  it('an_older_camp_keeps_its_read_books', () => { const d = JSON.parse(w.save()) as { players: Record<string, unknown>[] }; for (const o of d.players) { delete o.pages; o.read = ['bk_hunt']; } const again = World.load(JSON.stringify(d), rng(1)) as World; expect([...again.players.values()][0]!.pages).toEqual({ bk_hunt: 1 }); });
  it('every_island_hides_better_books_and_all_volumes_exist', () => {
    for (const k of ['fire', 'forage', 'hunt', 'fish', 'cook', 'craft', 'farm', 'gun'] as Skill[]) for (const v of [1, 2, 3]) expect(ITEMS[bookOf(k, v)]?.book).toBe(k);
    for (const seed of [11, 22, 33]) { const far = [...new World(seed, 'normal', rng(seed)).objs.values()].filter((o) => o.v === 'crate' && !deepAt(o.x, o.z)).flatMap((o) => o.bag ?? []).filter((s) => s && ITEMS[s.k]!.book), n = (v: number) => far.filter((s) => ITEMS[s!.k]!.vol === v).length; expect(n(2)).toBeGreaterThanOrEqual(3); expect(n(3)).toBeGreaterThanOrEqual(1); expect(n(3)).toBeLessThanOrEqual(2); }
  });
});

it('a_book_burns_and_lights_a_fire_only_once_it_was_read_out', () => {
  p.bag.fill(null); p.bag[0] = make('bk_fire', 1, 0); p.bag[1] = { ...make('lighter', 1, 0), d: 1 }; expect(readOut(p)).toEqual([]); expect(tinderOf(p)).toBeUndefined();
  p.pages.bk_fire = 1; expect(readOut(p)).toEqual(['bk_fire']); expect(tinderOf(p)).toEqual(['bk_fire', 1]); expect(tinderOf(p, { bk_fire: 1 })).toBeUndefined();
  const o = w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 2 }); w.act(p.id, { c: 'obj', id: o.id, how: 'light' }); run(5); expect(p.bag.some((s) => s?.k === 'bk_fire')).toBe(false);
  p.bag[0] = make('bk_fire', 1, 0); p.bag[2] = make('fibre', 5, 0); expect(tinderOf(p)![0]).toBe('fibre');
});
