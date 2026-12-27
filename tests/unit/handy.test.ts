import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { FIRE, LOG } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player;
const give = (k: string, n = 1) => { add(p.bag, make(k, n, w.hour)); return p.bag.findIndex((s) => s?.k === k); };
const run = (secs: number) => { for (let t = 0; t < secs; t += 0.05) w.tick(0.05); };
beforeEach(() => { w = new World(7, 'normal', rng(5)); w.rand = () => 0.5; p = w.join('a', '하나'); w.nextEvent = 1e9; w.hour = 34; p.bag.fill(null); w.mobs.clear(); w.drain(); });

describe('a fire laid with care', () => {
  let f: Obj; beforeEach(() => { w.put({ k: 'fire', x: p.x, z: p.z + 1.5, ry: 0, lit: false, fuel: FIRE.start }); f = [...w.objs.values()].at(-1)!; });
  it('the_chosen_tool_is_worn_and_the_resin_kept_when_told_so', () => { give('fibre', 4); give('resin', 2); const drill = give('drill'), lighter = give('lighter'); w.act(p.id, { c: 'obj', id: f.id, how: 'light', tool: drill, resin: false }); run(5); expect(count(p.bag, 'resin')).toBe(2); expect(p.bag[drill]!.d).toBeLessThan(1); expect(p.bag[lighter]!.d).toBe(1); });
  it('resin_raises_the_odds_and_what_hinders_is_named', () => { p.skill.fire = 300; p.wet = 0; const drill = p.bag[give('drill')]!; give('resin'); const on = w.spark(p, f, drill), off = w.spark(p, f, drill, false); expect(on.chance - off.chance).toBeCloseTo(FIRE.spark.resin); p.wet = 1; expect(w.spark(p, f, drill).wet).toBeCloseTo(FIRE.spark.wet); });
  it('a_slot_that_holds_no_fire_tool_falls_back_to_the_best_one', () => { give('fibre', 4); const stone = give('stone'), lighter = give('lighter'); w.act(p.id, { c: 'obj', id: f.id, how: 'light', tool: stone }); run(5); expect(p.bag[lighter]!.d).toBeLessThan(1); });
});

describe('tending one part', () => {
  it('the_bandage_goes_where_it_is_put', () => { p.hurts = { head: 0.8, armL: 0.3 }; w.act(p.id, { c: 'use', i: give('bandage', 2), part: 'armL' }); run(4); expect(p.bound).toEqual(['armL']); });
  it('a_part_that_is_whole_gives_way_to_the_sorest', () => { p.hurts = { head: 0.8, armL: 0.3 }; w.act(p.id, { c: 'use', i: give('bandage', 2), part: 'legR' }); run(4); expect(p.bound).toEqual(['head']); });
  it('a_friend_is_tended_where_it_is_asked', () => { const q = w.join('b', '둘'); q.x = p.x + 1; q.z = p.z; q.hurts = { head: 0.8, legL: 0.2 }; w.act(p.id, { c: 'care', id: q.id, i: give('bandage'), part: 'legL' }); run(4); expect(q.bound).toEqual(['legL']); });
});

describe('the days written down', () => {
  const page = () => { w.drain(); w.act(p.id, { c: 'diary' }); return w.drain().find((o) => o.ev.e === 'diary')!.ev.days as { day: number; n: Record<string, number> }[]; };
  it('each_day_keeps_its_own_count', () => { w.tally(p, 'fish', 2); w.hour += 24; w.tally(p, 'fish'); expect(page().map((d) => [d.day, d.n.fish])).toEqual([[2, 2], [3, 1]]); });
  it('a_box_counts_once_for_whoever_opens_it_first', () => { w.put({ k: 'cache', v: 'crate', x: p.x + 1, z: p.z, ry: 0, bag: Array(4).fill(null) }); const id = [...w.objs.values()].at(-1)!.id; for (let i = 0; i < 2; i++) { w.act(p.id, { c: 'obj', id, how: 'open' }); w.act(p.id, { c: 'close' }); } expect(page()[0]!.n.box).toBe(1); });
  it('it_outlives_a_save_and_old_saves_open_blank', () => { w.tally(p, 'km', 3); const text = w.save(); w = World.load(text); expect(w.players.get(p.id)!.diary[0]!.n.km).toBe(3); const old = JSON.parse(text); delete old.players[0].diary; expect(World.load(JSON.stringify(old)).players.get(p.id)!.diary).toEqual([]); });
  it('only_the_latest_days_are_kept', () => { for (let i = 0; i < LOG.days + 5; i++) { w.hour += 24; w.tally(p, 'fish'); } expect(p.diary.length).toBe(LOG.days); });
});
