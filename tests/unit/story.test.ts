import { beforeEach, describe, expect, it } from 'vitest';
import { FILM, STORY, STRAYS, TALE } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';
import { anchorage, landing, next, placeOf } from '../../src/sim/story.ts';

let w: World, p: Player;
const run = (secs: number) => { for (let t = 0; t < secs; t += 0.1) { p.body = { warm: 90, food: 90, water: 90, rest: 90, hp: 100 }; w.mobs.clear(); w.tick(0.1); } };
const thing = (id: string) => [...w.objs.values()].find((o) => o.k === 'tale' && o.v === id);
const visit = (id: string, how = 'take') => { const o = thing(id)!; p.x = o.x + 0.5; p.z = o.z + 0.5; w.act(p.id, { c: 'obj', id: o.id, how }); run(TALE.light + 1); };
const events = () => w.drain().map((q) => q.ev.e);
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); w.drain(); });

describe('story', () => {
  it('leads_from_the_dog_to_the_ship_one_beat_at_a_time', () => {
    expect(next(w.tale)!.id).toBe('dog'); w.dog.friend = p.id; w.tale.done.push('dog');
    for (const id of ['fisher', 'hunter', 'mine', 'hut', 'bones', 'north']) { expect(next(w.tale)!.id).toBe(id); visit(id); }
    expect(events()).toEqual(expect.arrayContaining(['page', 'lamp', 'deed'])); expect(w.tale.lit).toBeGreaterThan(0); expect(next(w.tale)).toBeNull();
    w.hour = w.tale.ship; run(0.3); expect(thing('ship')).toBeTruthy(); expect(events()).toContain('ship'); expect(next(w.tale, true)!.id).toBe('ship');
  });
  it('lamp_stays_dark_until_every_piece_is_found', () => { visit('mine'); visit('north'); expect(w.tale.lit).toBe(0); expect(w.drain().find((q) => q.ev.e === 'no')!.ev.k).toBe('wick'); });
  it('pieces_can_be_found_in_any_order_and_leave_the_ground', () => { for (const id of ['bones', 'hut', 'mine', 'north']) visit(id); expect(w.tale.lit).toBeGreaterThan(0); expect(thing('mine')).toBeUndefined(); expect(thing('fisher')).toBeTruthy(); });
  it('ship_leaves_when_someone_stays_and_comes_again', () => { for (const id of ['bones', 'hut', 'mine', 'north']) visit(id); w.hour = w.tale.ship; run(0.3); visit('ship', 'stay'); expect(thing('ship')).toBeUndefined(); w.hour += TALE.again; run(0.3); visit('ship', 'leave'); expect(events()).toContain('leave'); });
  it('survives_a_save_and_is_laid_out_in_a_save_from_before_it', () => {
    visit('mine'); const back = World.load(w.save()); expect(back.tale).toEqual(w.tale); expect([...back.objs.values()].filter((o) => o.k === 'tale').length).toBe(STORY.length + STRAYS.length - 3);
    const old = JSON.parse(w.save()); delete old.tale; old.objs = old.objs.filter((o: { k: string }) => o.k !== 'tale'); old.dog.friend = p.id; const w2 = World.load(JSON.stringify(old)); expect(w2.tale.done).toEqual(['dog']); expect([...w2.objs.values()].filter((o) => o.k === 'tale').length).toBe(STORY.length + STRAYS.length - 2);
  });
  it('every_place_can_be_reached_on_other_islands', () => { for (const seed of [7, 11, 99, 1234]) { const { land } = new World(seed, 'normal', rng(1)); for (const b of [...STORY, ...STRAYS]) if (b.id !== 'dog') { const q = placeOf(land, b); expect(land.at(q.x, q.z), `${seed} ${b.id}`).toBeGreaterThan(b.id === 'ship' ? -0.5 : 0.3); } expect(landing(land)).toBeTruthy(); } });
  it('what_need_not_be_read_opens_a_page_and_leaves_the_story_alone', () => { const was = next(w.tale)!.id; for (const b of STRAYS) { w.drain(); visit(b.id); expect(w.drain().some((q) => q.ev.e === 'page' && q.ev.id === b.id), b.id).toBe(true); expect(thing(b.id)).toBeTruthy(); } expect(w.tale.done).toEqual([]); expect(next(w.tale)!.id).toBe(was); });
  it('ship_lies_and_sails_in_deep_water', () => { for (const seed of [7, 11, 99, 1234]) { const { land } = new World(seed, 'normal', rng(1)), q = anchorage(land), out = [...Array(19)].map((_, i) => land.at(q.x + Math.sin(q.out) * i * 4, q.z + Math.cos(q.out) * i * 4)); expect(Math.max(...out), `${seed}`).toBeLessThan(-FILM.draught); } });
  it('dog_lies_down_beside_her_fallen_friend', () => { w.dog.friend = p.id; w.dog.x = p.x + 12; w.dog.z = p.z; w.harm(p, 999, 'cold'); for (let i = 0; i < 50; i++) w.tick(0.1); expect(w.dog.mode).toBe('lie'); expect(Math.hypot(w.dog.x - p.x, w.dog.z - p.z)).toBeLessThan(1.4); });
});
