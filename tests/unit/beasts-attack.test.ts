import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { FIGHT, ITEMS, LOOT, MOBS } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type MobAt, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player;
const front = (k: string, d: number): MobAt => { const m = w.addMob(k, p.x, p.z - d); m.ry = 0; m.next = 1e9; return m; };
/** Runs until `f` holds, and tells whether it ever did. */
const until = (f: () => boolean, secs: number) => { for (let t = 0; t < secs; t += 0.05) { w.tick(0.05); if (f()) return true; } return false; };
const heard = () => w.drain().map((o) => String(o.ev.e));
beforeEach(() => { w = new World(7, 'normal', rng(5)); p = w.join('a', '하나'); w.nextEvent = 1e9; w.hour = 24 * 4 + 12; const s = w.land.start; p.x = s.x; p.z = s.z - 8; p.ry = Math.PI; p.body.hp = 100; w.mobs.clear(); for (const q of w.land.propsNear(p.x, p.z - 10, 22)) w.gone.set(q.id, 1e9); w.drain(); });

describe('beasts that attack', () => {
  it('a_fierce_beast_warns_first_and_then_attacks_by_itself', () => {
    for (const [k, d] of [['boar', 9], ['bear', 12], ['wolf', 13]] as const) {
      w.mobs.clear(); p.body.hp = 100; const m = front(k, d); let warned = false, at = 0;
      expect(until(() => { if (!warned && heard().includes('growl')) { warned = true; at = w.clock; expect(p.body.hp, k).toBeGreaterThan(99); } return p.body.hp < 95; }, 14), k).toBe(true); expect(warned, k).toBe(true); expect(w.clock - at, k).toBeGreaterThan(FIGHT.warn * 0.8); expect(m.mad, k).toBe(p.id);
    }
  });
  it('backing_off_while_it_warns_ends_the_quarrel', () => { const m = front('bear', 12); expect(until(() => m.warn > w.clock, 3)).toBe(true); p.z += 14; w.tick(0.05); until(() => false, FIGHT.warn + 1); expect(m.mad).toBe(''); expect(p.body.hp).toBeGreaterThan(99); });
  it('a_charge_sidestepped_runs_past_and_leaves_it_dazed', () => {
    const m = front('boar', 9); m.mad = p.id; expect(until(() => m.rush > w.clock && Math.hypot(m.x - p.x, m.z - p.z) < 5, 5)).toBe(true); p.x += 4; expect(until(() => m.stun > w.clock, 4)).toBe(true); expect(p.body.hp).toBeGreaterThan(99); expect(m.stun - w.clock).toBeGreaterThan(1);
  });
  it('a_charge_that_lands_hits_hard_and_shoves', () => { const m = front('boar', 9); m.mad = p.id; w.drain(); let shoved = false; expect(until(() => { shoved ||= w.drain().some((o) => o.ev.e === 'bite' && 'push' in o.ev); return p.body.hp < 95; }, 5)).toBe(true); expect(shoved).toBe(true); });
  it('the_first_day_is_gentler', () => { w.hour = 12; front('bear', MOBS.bear!.sees * FIGHT.dares.temper * 0.9); until(() => false, 3); expect(heard()).not.toContain('growl'); });
});

describe('guns', () => {
  it('a_partner_is_told_who_takes_aim', () => { const q = w.join('b', '둘'), told = () => w.view(q.id).pl[0]!.aim; w.act(p.id, { c: 'move', x: p.x, z: p.z, ry: 0, pose: 'idle', aim: true }); expect(told()).toBe(true); w.act(p.id, { c: 'move', x: p.x, z: p.z, ry: 0, pose: 'idle' }); expect(told()).toBe(false); });
  const wield = (k: string) => { add(p.bag, make(k, 1, w.hour)); p.sel = p.bag.findIndex((s) => s?.k === k); };
  it('each_gun_takes_its_own_rounds', () => { w.rand = () => 0.5; wield('pistol'); add(p.bag, make('round', 3, 0)); w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); expect(count(p.bag, 'round')).toBe(3); add(p.bag, make('bullet', 3, 0)); w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); expect(count(p.bag, 'bullet')).toBe(2); });
  it('a_shot_over_its_back_misses_and_one_level_hits', () => { w.rand = () => 0.5; wield('rifle'); add(p.bag, make('round', 5, 0)); const m = front('deer', 12), hp = m.hp; w.act(p.id, { c: 'hit', ry: Math.PI, hold: 1, rise: 0.5 }); until(() => false, 0.3); expect(m.hp).toBe(hp); p.busy = null; p.cocked = 0; m.x = p.x; m.z = p.z - 12; w.act(p.id, { c: 'hit', ry: Math.PI, hold: 1, rise: (w.land.floor(m.x, m.z) + 0.6 - w.land.floor(p.x, p.z) - FIGHT.eye) / 12 }); until(() => false, 0.3); expect(m.hp).toBeLessThan(hp); });
});

describe('things left behind', () => {
  it('every_island_holds_every_book_and_a_variety_of_ready_goods', () => { for (const seed of [101, 202, 303]) { const all = new Set([...new World(seed, 'normal', rng(seed)).objs.values()].flatMap((o) => o.bag ?? []).filter(Boolean).map((s) => s!.k)); expect(LOOT.shelf!.of.map((o) => o[0]).filter((k) => !all.has(k)), String(seed)).toEqual([]); expect(['coffee', 'leaves', 'peach', 'biscuit', 'choco', 'noodles', 'bullet', 'antiseptic'].filter((k) => !all.has(k)), String(seed)).toEqual([]); expect(all.has('pistol'), `a gun for the rounds, ${seed}`).toBe(true); expect(Object.keys(ITEMS).filter((k) => ITEMS[k]!.tool?.kind === 'knife' && all.has(k)).length, String(seed)).toBeGreaterThan(0); } });
});
