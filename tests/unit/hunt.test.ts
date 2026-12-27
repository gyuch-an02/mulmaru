import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make, sort } from '../../src/sim/bag.ts';
import { ITEMS, MOBS, PERKS, SKILL, SKILLS, SLOTS, type Skill } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';
import { levels, practise, scent, scraps } from '../../src/sim/skills.ts';

let w: World, p: Player;
const run = (secs: number) => { for (let t = 0; t < secs; t += 0.1) w.tick(0.1); }, master = () => { for (const k of Object.keys(SKILLS) as Skill[]) p.skill[k] = SKILL.xp.at(-1)!; }, give = (k: string, n = 1) => add(p.bag, make(k, n, w.hour)), events = () => w.drain().map((o) => o.ev.e);
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); p.z -= 8; w.nextEvent = 1e9; w.mobs.clear(); w.drain(); });

describe('hunting', () => {
  it('a_carcass_comes_apart_in_parts_and_is_gone_after_the_last', () => {
    master(); const o = w.put({ k: 'corpse', v: 'deer', x: p.x + 1, z: p.z, ry: 0, n: 1 }); p.bag[0] = make('knife', 1, 0); const took: Record<string, number> = {};
    for (const how of ['hide', 'meat', 'rest']) { expect(w.objs.has(o.id)).toBe(true); w.act(p.id, { c: 'obj', id: o.id, how }); run(40); took[how] = count(p.bag, how === 'hide' ? 'hide' : how === 'meat' ? 'meat' : 'bone'); }
    expect(took.hide).toBeGreaterThan(0); expect(took.meat).toBeGreaterThan(0); expect(w.objs.has(o.id)).toBe(false);
  });
  it('a_thrown_stone_leaves_the_hand_and_hits', () => { const m = w.addMob('deer', p.x, p.z + 5), hp = m.hp; p.bag[0] = make('stone', 3, 0); p.sel = 0; w.rand = () => 0.5; w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); run(1.2); expect(p.bag[0]!.n).toBe(2); expect(m.hp).toBeLessThan(hp); });
  it('raw_meat_smells_and_cooked_meat_does_not', () => { expect(scent([make('meat', 9, 0)])).toBeGreaterThan(0.5); expect(scent([make('meat_c', 9, 0)])).toBe(0); });
});
describe('know-how', () => {
  it('a_trick_comes_by_itself_once_the_skill_is_practised_far_enough', () => {
    const [k, n] = PERKS.tracker!.need as [Skill, number]; practise(w, p, k, SKILL.xp[n - 1]! - 1); expect(p.perks).not.toContain('tracker'); practise(w, p, k, 1); expect(p.perks).toContain('tracker'); expect(p.perks).toContain('soft'); expect(events()).toContain('learned'); const had = [...p.perks]; practise(w, p, k, 1); expect(p.perks).toEqual(had);
  });
  it('a_book_can_bring_a_trick_too', () => { p.bag[0] = make('bk_hunt', 1, 0); w.act(p.id, { c: 'use', i: 0 }); run(20); expect(p.skill.hunt).toBeGreaterThan(0); practise(w, p, 'hunt', SKILL.xp[0]!); expect(p.perks).toContain('soft'); });
  it('nothing_can_be_learned_by_asking', () => { master(); w.act(p.id, { c: 'learn', k: 'soft' }); expect(p.perks).toEqual([]); });
  it('what_a_saved_person_has_practised_is_known_on_opening', () => { p.skill.hunt = SKILL.xp[4]!; const q = [...World.load(w.save()).players.values()][0]!; expect(q.perks).toContain('clean'); });
  it('every_piece_can_be_reached_by_someone_who_has_mastered_all', () => { master(); for (const k of Object.keys(PERKS)) expect(PERKS[k]!.need[0] === 'all' ? levels(p) : 5).toBeGreaterThanOrEqual(PERKS[k]!.need[1]); });
  it('a_last_stand_saves_once_and_not_again_soon', () => { p.perks = ['stand']; w.harm(p, 999, 'cold'); expect(p.down).toBeFalsy(); expect(events()).toContain('stood'); w.harm(p, 999, 'cold'); expect(p.down).toBeTruthy(); });
});
describe('pack', () => {
  it('sorting_keeps_every_thing_and_leaves_the_belt_alone', () => { p.bag.fill(null); p.bag[1] = make('axe', 1, 0); p.bag[9] = make('stick', 4, 0); p.bag[20] = make('stick', 3, 0); p.bag[30] = make('knife', 1, 0); const kinds = () => p.bag.filter(Boolean).reduce((s, q) => s + q!.n, 0), was = kinds(); sort(p.bag, 5); expect(kinds()).toBe(was); expect(p.bag[1]!.k).toBe('axe'); expect(count(p.bag, 'stick')).toBe(7); expect(p.bag).toHaveLength(SLOTS); expect(p.bag.slice(8).every((s) => !s)).toBe(true); });
  it('a_garment_torn_up_gives_back_less_than_it_took', () => { const s = scraps(make('sweater', 1, 0))!; expect(s[1]).toBeGreaterThan(0); expect(ITEMS[s[0]]).toBeTruthy(); p.bag.fill(null); p.bag[0] = make('sweater', 1, 0); w.act(p.id, { c: 'tear', i: 0 }); run(20); expect(count(p.bag, 'sweater')).toBe(0); expect(count(p.bag, s[0])).toBe(s[1]); });
  it('a_save_with_a_smaller_pack_still_opens', () => { give('stick', 2); const d = JSON.parse(w.save()); d.players[0].bag.length = 24; delete d.players[0].perks; delete d.players[0].wear.hands; const q = [...World.load(JSON.stringify(d)).players.values()][0]!; expect(q.bag).toHaveLength(SLOTS); expect(q.perks).toEqual([]); expect(q.wear.hands).toBeNull(); expect(MOBS.deer).toBeTruthy(); });
  it('one_sleeps_as_long_as_asked', () => { const cot = w.put({ k: 'cot', x: p.x + 1, z: p.z, ry: 0 }); p.body.rest = 10; const at = w.hour; w.act(p.id, { c: 'obj', id: cot.id, how: 'sleep', h: 2 }); if (!p.asleep) w.act(p.id, { c: 'sleep', id: cot.id, h: 2 } as never); expect(p.asleep).toBe(true); for (let i = 0; i < 4000 && p.asleep; i++) w.tick(0.1); expect(w.hour - at).toBeGreaterThan(1.8); expect(w.hour - at).toBeLessThan(2.5); });
});
