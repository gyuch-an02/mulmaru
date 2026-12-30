import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { FIGHT, FISHING, HUNT, ITEMS, MOBS } from '../../src/sim/data.ts';
import { DEEPS } from '../../src/sim/deep.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type MobAt, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player;
const run = (secs: number, dt = 0.05) => { for (let t = 0; t < secs; t += dt) w.tick(dt); };
const give = (k: string, n = 1) => add(p.bag, make(k, n, w.hour));
const wield = (k: string) => { give(k); p.sel = p.bag.findIndex((s) => s?.k === k); };
/** An animal in front of the player on flat ground. */
const front = (k: string, d: number): MobAt => { const m = w.addMob(k, p.x, p.z - d); m.ry = 0; return m; };
beforeEach(() => { w = new World(7, 'normal', rng(5)); p = w.join('a', '하나'); w.nextEvent = 1e9; const s = w.land.start; p.x = s.x; p.z = s.z - 8; p.ry = Math.PI; p.body.hp = 100; w.mobs.clear(); for (const q of w.land.propsNear(p.x, p.z - 10, 14)) w.gone.set(q.id, 1e9); w.drain(); });

describe('fight', () => {
  it('a_bite_is_wound_up_and_a_roll_in_time_escapes_it', () => {
    const m = front('wolf', 1.2); m.mad = p.id; let ready = false; for (let i = 0; i < 60 && !ready; i++) { w.tick(0.05); ready = m.mode === 'ready'; } expect(ready).toBe(true); expect(p.body.hp).toBeGreaterThan(99);
    while (m.wind - w.clock > 0.2) w.tick(0.05); w.act(p.id, { c: 'roll' }); expect(p.breath).toBeLessThan(100); run(0.4); expect(p.body.hp).toBeGreaterThan(99); expect(w.drain().some((o) => o.ev.e === 'dodged')).toBe(true); run(8); expect(p.body.hp).toBeLessThan(90);
  });
  it('nobody_rolls_in_water_above_the_knee', () => {
    const at = (min: number, max: number) => { for (const s of w.land.shore) for (let d = 0; d < 24; d++) for (const a of [0, 1.57, 3.14, 4.71]) { const q = { x: s.x + Math.sin(a) * d, z: s.z + Math.cos(a) * d }, y = w.land.depth(q.x, q.z, w.sea); if (y > min && y < max) return Object.assign(p, q); } throw Error('no such water'); };
    const rolls = () => { w.drain(); w.act(p.id, { c: 'roll' }); return w.drain().filter((o) => o.ev.e === 'roll').length; };
    at(FIGHT.rollDepth + 0.05, 1); expect(rolls()).toBe(0); expect(p.breath).toBe(100); at(2, 9); expect(rolls()).toBe(0); at(0.05, FIGHT.rollDepth - 0.05); expect(rolls()).toBe(1);
  });
  it('rolls_cannot_be_strung_together_but_one_is_ready_before_the_next_bite', () => {
    const rolls = () => w.drain().filter((o) => o.ev.e === 'roll').length; w.act(p.id, { c: 'roll' }); expect(rolls()).toBe(1); run(FIGHT.free + 0.3); w.act(p.id, { c: 'roll' }); expect(rolls()).toBe(0);
    run(FIGHT.rollGap - FIGHT.free - 0.3); w.act(p.id, { c: 'roll' }); expect(rolls()).toBe(1); expect(FIGHT.rollGap).toBeLessThan(FIGHT.rest + FIGHT.ready); for (const m of Object.values(MOBS)) if (m.rush) expect(FIGHT.rollGap).toBeLessThan(m.rush.every);
  });
  it('a_heavy_blow_hurts_more_staggers_and_costs_breath', () => { wield('spear'); const light = front('bear', 2); light.mad = p.id; w.rand = () => 0.5; const a = light.hp; w.act(p.id, { c: 'hit', ry: Math.PI, hold: 0 }); const soft = a - light.hp; run(2); light.x = p.x; light.z = p.z - 2; const b = light.hp, br = p.breath; w.act(p.id, { c: 'hit', ry: Math.PI, hold: 1 }); expect(b - light.hp).toBeGreaterThan(soft * 1.6); expect(p.breath).toBeLessThan(br - 20); expect(light.stun).toBeGreaterThan(w.clock); });
  it('surprise_doubles_the_blow', () => { wield('spear'); w.rand = () => 0.5; const m = front('boar', 2), a = m.hp; w.act(p.id, { c: 'hit', ry: Math.PI, hold: 0 }); expect(a - m.hp).toBeGreaterThan(40); });
  it('arrows_fly_hit_and_come_back_with_the_carcass', () => { wield('bow'); give('arrow', 5); w.rand = () => 0.5; const m = front('deer', 9); m.ry = Math.PI; m.hp = 20; w.act(p.id, { c: 'hit', ry: Math.PI, hold: 1 }); expect(m.hp).toBe(20); run(0.8); expect(w.mobs.has(m.id)).toBe(false); const c = [...w.objs.values()].find((o) => o.k === 'corpse')!; expect(c.bag!.some((s) => s?.k === 'arrow')).toBe(true); expect(count(p.bag, 'arrow')).toBe(4); });
  it('a_missed_arrow_can_be_picked_up', () => { wield('bow'); give('arrow', 1); w.rand = () => 0.5; w.act(p.id, { c: 'hit', ry: Math.PI, hold: 0.2 }); run(2); const o = [...w.objs.values()].find((q) => q.k === 'shot')!; expect(o).toBeTruthy(); p.x = o.x; p.z = o.z; w.act(p.id, { c: 'obj', id: o.id }); expect(count(p.bag, 'arrow')).toBe(1); });
  it('an_arrow_wears_with_each_shot_breaks_at_its_last_and_evens_out_in_a_stack', () => {
    const shoot = () => { w.drain(); w.act(p.id, { c: 'hit', ry: Math.PI, hold: 0.2 }); run(3); const o = [...w.objs.values()].find((q) => q.k === 'shot'); if (o) { w.remove(o.id); add(p.bag, { k: o.v!, n: 1, d: o.d }); } return w.drain().some((q) => q.ev.e === 'broke' && q.ev.k === 'arrow'); };
    wield('bow'); give('arrow', 1); w.rand = () => 0.5; const life = ITEMS.arrow!.lasts!; for (let i = 1; i < life; i++) { expect(shoot()).toBe(false); expect(p.bag.find((s) => s?.k === 'arrow')!.d).toBeCloseTo(1 - i / life); } expect(shoot()).toBe(true); expect(count(p.bag, 'arrow')).toBe(0); expect(ITEMS.iron_arrow!.lasts!).toBeGreaterThan(life);
    give('arrow', 3); add(p.bag, { k: 'arrow', n: 1, d: 0.2 }); expect(p.bag.find((s) => s?.k === 'arrow')).toMatchObject({ n: 4, d: 0.8 }); expect(ITEMS.round!.lasts).toBeUndefined();
  });
  it('a_hurt_animal_bleeds_a_trail', () => { const m = front('deer', 20); m.bleed = w.clock + FIGHT.bleedSecs; run(9); expect(w.drain().filter((o) => o.ev.e === 'blood').length).toBeGreaterThan(2); expect(m.hp).toBeLessThan(MOBS.deer!.hp); });
  it('a_bear_that_sees_nothing_coming_still_stands_five_iron_arrows', () => {
    give('iron_arrow', 12); wield('bow'); w.rand = () => 0.5; const m = front('bear', 9); let n = 0;
    while (w.mobs.has(m.id) && m.hp > 0 && n < 12) { p.body.hp = p.breath = 100; w.act(p.id, { c: 'hit', ry: Math.PI, hold: 1 }); n++; for (let t = 0; t < 1.2; t += 0.05) { Object.assign(m, { x: p.x, z: p.z - 9, ry: 0, daze: 0 }); p.body.hp = 100; w.tick(0.05); } }
    expect(n).toBeGreaterThan(5); expect(n).toBeLessThan(10);
  });
  it('surprise_luck_and_the_lungs_add_up_and_never_multiply', () => {
    const m = front('bear', 9), a = m.hp; w.rand = () => 0; (w as unknown as { wound: (...q: unknown[]) => void }).wound(m, 10, p, 0, undefined, HUNT.lungHurt);
    expect(a - m.hp).toBeCloseTo(10 * (HUNT.lungHurt + FIGHT.sneakHurt - 1 + FIGHT.critHurt - 1));
  });
  it('one_plain_arrow_does_not_fell_a_wolf_that_has_seen_its_archer', () => {
    give('iron_arrow', 2); wield('bow'); w.rand = () => 0.5; const m = front('wolf', 9); m.mad = p.id; m.mode = 'run'; w.act(p.id, { c: 'hit', ry: Math.PI, hold: 1 }); for (let t = 0; t < 1; t += 0.05) { Object.assign(m, { x: p.x, z: p.z - 9, ry: 0, daze: 0 }); w.tick(0.05); }
    expect(m.stuck.length).toBe(1); expect(w.mobs.has(m.id)).toBe(true); expect(m.hp).toBeLessThan(m.max * 0.5);
  });
  it('armour_softens_and_spikes_wound', () => { p.wear.body = make('scale_vest', 1, 0); w.rand = () => 0.99; const m = front('bear', 1.5); m.mad = p.id; run(2); const soft = 100 - p.body.hp; expect(soft).toBeGreaterThan(5); expect(soft).toBeLessThan(MOBS.bear!.hurt * 0.85); w.mobs.clear(); const q = front('boar', 8), hp = q.hp; q.mad = p.id; w.put({ k: 'spikes', x: p.x, z: p.z - 4, ry: 0, hp: 5 }); run(4); expect(q.hp).toBeLessThan(hp); });
  it('a_lord_waits_at_its_lair_and_stays_gone_once_slain', () => { const l = DEEPS.find((q) => q.id === 'den')!, door = { x: l.x + l.rooms[0]![0], z: l.z + l.rooms[0]![1] }; Object.assign(p, door); run(4); const m = [...w.mobs.values()].find((q) => q.k === 'old_bear')!; expect(m).toBeTruthy(); wield('star_spear'); m.hp = 1; p.x = m.x; p.z = m.z + 1.5; w.act(p.id, { c: 'hit', ry: Math.PI, hold: 0 }); expect(w.mobs.has(m.id)).toBe(false); w.mobs.clear(); Object.assign(p, door); run(6); expect([...w.mobs.values()].some((q) => q.k === 'old_bear')).toBe(false); });
});

describe('fishing', () => {
  const atSea = () => { const s = w.land.shore.find((q) => { const r = Math.hypot(q.x, q.z); return w.land.depth(q.x * (1 + 5 / r), q.z * (1 + 5 / r), 0) > 0.8; })!; p.x = s.x; p.z = s.z; p.ry = Math.atan2(s.x, s.z); wield('rod'); };
  const bite = () => { w.act(p.id, { c: 'fish' }); for (let i = 0; i < 400; i++) { w.tick(0.05); if (w.drain().some((o) => o.ev.e === 'nibble')) return; } throw new Error('no bite'); };
  it('a_bite_begins_a_struggle_that_skill_wins_and_brute_force_loses', () => {
    atSea(); w.rand = () => 0.3; bite(); w.act(p.id, { c: 'reel' }); expect(p.busy?.what).toBe('reeling'); expect(count(p.bag, 'fish')).toBe(0); w.act(p.id, { c: 'line', on: true, lean: 0 }); run(12); expect(p.busy).toBeNull(); expect(count(p.bag, 'fish')).toBe(0);
    bite(); w.act(p.id, { c: 'reel' }); for (let i = 0; i < 900 && p.line; i++) { const l = p.line; w.act(p.id, { c: 'line', on: l.on ? l.pull < 0.6 : l.pull < 0.3, lean: -l.side }); w.tick(0.05); } expect(count(p.bag, 'fish')).toBe(1); expect(Object.keys(w.dex).some((k) => w.dex[k]!.n === 1 && w.dex[k]!.cm)).toBe(true);
  });
  it('rubbish_hangs_on_the_hook_too_and_walking_off_ends_the_struggle', () => { atSea(); w.rand = () => 0.3; bite(); w.rand = () => 0.7; w.act(p.id, { c: 'reel' }); expect(p.line!.k).toBe('seaweed'); expect(p.line!.cm).toBeUndefined(); w.act(p.id, { c: 'stop' }); w.tick(0.05); expect(p.line).toBeUndefined(); });
  it('too_early_or_too_late_loses_it', () => { atSea(); w.rand = () => 0.3; w.act(p.id, { c: 'fish' }); run(0.5); w.act(p.id, { c: 'reel' }); expect(p.busy).toBeNull(); w.act(p.id, { c: 'fish' }); run(FISHING.wait[1] + 3); expect(count(p.bag, 'fish')).toBe(0); expect(p.busy).toBeNull(); });
});
