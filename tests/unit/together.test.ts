import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { BODY, BUILDS, ITEMS, SECONDS_PER_HOUR, TOGETHER } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { pace, World, type Player } from '../../src/sim/sim.ts';
import { bondOf, canPull, leaveTrunk, refuses } from '../../src/sim/together.ts';

const T = TOGETHER;
let w: World, p: Player, q: Player;
const run = (secs: number, dt = 0.1) => { for (let t = 0; t < secs; t += dt) w.tick(dt); };
const give = (r: Player, k: string, n = 1) => add(r.bag, make(k, n, w.hour));
const slot = (r: Player, k: string) => r.bag.findIndex((s) => s?.k === k);
const step = (r: Player, dx: number, dz: number, pose = 'walk') => w.act(r.id, { c: 'move', x: r.x + dx, z: r.z + dz, ry: Math.atan2(dx, dz), pose });
const fire = () => w.put({ k: 'fire', x: p.x + 1.2, z: p.z + 1.2, ry: 0, lit: true, fuel: 12 });
const heard = (id: string, e: string) => w.drain().some((m: any) => JSON.stringify(m).includes(`"e":"${e}"`) && (!id || JSON.stringify(m).includes(id)));
const beast = (k: string, x: number, z: number) => { w.mobs.clear(); return w.addMob(k, x, z); };
/** Flat open ground, so that nothing but the rule under test is in the way. */
const clearing = () => { for (let r = 20; r < 900; r += 14) for (let a = 0; a < 6.28; a += 0.3) { const x = Math.sin(a) * r, z = Math.cos(a) * r, h = w.land.at(x, z); if (h > 2 && !w.land.propsNear(x, z, 9).length && [...Array(12)].every((_, i) => Math.abs(w.land.at(x + Math.sin(i / 2) * 7, z + Math.cos(i / 2) * 7) - h) < 0.9)) return { x, z }; } throw new Error('no clearing'); };
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); q = w.join('b', '둘'); w.mobs.clear(); const c = clearing(); Object.assign(p, c); Object.assign(q, { x: c.x + 1, z: c.z }); w.drain(); });

describe('saving each other', () => {
  it('a_friend_can_be_bandaged_with_ones_own_bandage', () => {
    q.wounds.bleed = 5; give(p, 'bandage'); const had = count(p.bag, 'bandage'); w.act(p.id, { c: 'care', id: q.id, i: slot(p, 'bandage') }); expect(p.busy?.what).toBe('tend'); run(5);
    expect(q.wounds.bleed).toBe(0); expect(count(p.bag, 'bandage')).toBe(had - 1); expect(bondOf(w, q.id, p.id).care).toBe(1);
  });
  it('a_friend_can_be_fed_and_the_giver_keeps_the_bottle', () => {
    q.body.water = 20; give(p, 'water'); const had = count(p.bag, 'bottle'); w.act(p.id, { c: 'care', id: q.id, i: slot(p, 'water') }); run(3);
    expect(q.body.water).toBeGreaterThan(30); expect(count(p.bag, 'bottle')).toBe(had + 1); expect(p.body.water).toBeLessThan(100);
  });
  it('says_why_a_friend_does_not_take_food', () => {
    const q = { asleep: false, food: 20, water: 100, wounds: [] as string[] }, cure = Object.values(ITEMS).find((i) => i.eat && i.cures)!;
    expect(refuses(ITEMS.berry!, q)).toBe(''); expect(refuses(ITEMS.berry!, { ...q, food: 100 })).toBe('full'); expect(refuses(ITEMS.water!, q)).toBe('quenched'); expect(refuses(ITEMS.berry!, { ...q, asleep: true })).toBe('asleep');
    expect(refuses(cure, { ...q, food: 100, wounds: [cure.cures![0]!] })).toBe('');
  });
  it('a_full_friend_is_not_fed', () => { q.body.food = q.body.water = 100; give(p, 'berry'); w.act(p.id, { c: 'care', id: q.id, i: slot(p, 'berry') }); expect(p.busy).toBeNull(); });
  it('care_ends_when_the_friend_walks_away', () => { q.wounds.bleed = 5; give(p, 'bandage'); const had = count(p.bag, 'bandage'); w.act(p.id, { c: 'care', id: q.id, i: slot(p, 'bandage') }); q.x += 9; run(5); expect(count(p.bag, 'bandage')).toBe(had); });
  it('a_fallen_friend_is_dragged_along_and_holds_out_longer', () => {
    w.harm(q, 500, 'wolf'); const left = q.down, from = { x: q.x, z: q.z }; w.act(p.id, { c: 'grab', id: q.id }); expect(p.holds).toBe(q.id); run(5); expect(left - q.down).toBeLessThan(5 * 0.5);
    for (let i = 0; i < 20; i++) step(p, -0.25, 0); expect(Math.hypot(q.x - from.x, q.z - from.z)).toBeGreaterThan(3); expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(T.rope + 0.3);
    w.act(p.id, { c: 'loose' }); expect(p.holds).toBe('');
  });
  it('someone_raised_by_a_fire_comes_round_better', () => {
    const hp: number[] = []; for (const by of [false, true]) { if (by) fire(); w.harm(q, 500, 'wolf'); w.act(p.id, { c: 'help', id: q.id }); run(6); expect(q.down).toBe(0); hp.push(q.body.hp); q.body.hp = 100; } expect(hp[1]!).toBeGreaterThan(hp[0]! + 10);
  });
  it('two_side_by_side_are_warmer_than_one', () => { run(1); const near = p.feels; q.x += 9; run(1); expect(near - p.feels).toBeCloseTo(T.huddle.warmth, 0); });
});

describe('joining strength', () => {
  const trunk = () => w.put({ k: 'trunk', x: p.x, z: p.z + 1.4, ry: 0, n: 6, due: w.hour + 50 });
  it('two_carry_a_trunk_much_faster_than_one', () => {
    const o = trunk(), id = `o${o.id}`; w.act(p.id, { c: 'grab', id }); const one = w.view(p.id).me.load; w.act(q.id, { c: 'grab', id }); const two = w.view(p.id).me.load; expect([one, two]).toEqual([T.load.one, T.load.two]);
    expect(pace({ ...p, load: one } as any, false, 0)).toBeLessThan(pace({ ...p, load: two } as any, false, 0)); for (let i = 0; i < 12; i++) { step(p, 0, 0.3); step(q, 0, 0.3); } expect(o.x).toBeCloseTo((p.x + q.x) / 2, 1); expect(bondOf(w, p.id, q.id).haul).toBeGreaterThan(2);
  });
  it('a_trunk_between_two_never_spins', () => {
    const o = trunk(), id = `o${o.id}`; q.x = p.x; q.z = p.z + 2.8; for (const r of [p, q]) w.act(r.id, { c: 'grab', id }); let most = 0;
    for (let i = 0; i < 24; i++) for (const r of [p, q]) { const was = o.ry; step(r, 0.25, 0); most = Math.max(most, Math.abs(Math.atan2(Math.sin(o.ry - was), Math.cos(o.ry - was)))); } expect(p.holds && q.holds).toBeTruthy(); expect(most).toBeLessThan(0.35);
  });
  it('a_trunk_dragged_from_its_side_swings_round_slowly', () => { const o = trunk(); o.ry = Math.PI / 2; const was = o.ry; w.act(p.id, { c: 'grab', id: `o${o.id}` }); step(p, 0, -0.2); expect(Math.abs(Math.asin(Math.sin(o.ry - was)))).toBeLessThan(0.4); });
  it('one_drags_a_trunk_alone', () => { const o = trunk(), z = o.z; w.act(p.id, { c: 'grab', id: `o${o.id}` }); for (let i = 0; i < 16; i++) step(p, 0, -0.25); expect(o.z).toBeLessThan(z - 2); });
  it('a_dropped_hand_leaves_the_trunk_where_it_is', () => { const o = trunk(); w.act(p.id, { c: 'grab', id: `o${o.id}` }); w.act(p.id, { c: 'roll', x: 1, z: 0 }); expect(p.holds).toBe(''); expect(w.objs.has(o.id)).toBe(true); });
  it('a_trunk_is_shouldered_log_by_log', () => { for (const s of p.bag.keys()) p.bag[s] = null; const o = trunk(); expect(w.view(p.id).me.logs).toBe(6); w.act(p.id, { c: 'obj', id: o.id, how: 'take' }); expect(count(p.bag, 'log')).toBe(6); expect(w.objs.has(o.id)).toBe(false); });
  it('logs_on_the_ground_build_a_hut', () => { for (const s of p.bag.keys()) p.bag[s] = null; for (let i = 0; i < 3; i++) trunk(); for (const [k, n] of Object.entries(BUILDS.hut!.in)) if (k !== 'log') give(p, k, n); const at = [...Array(48)].map((_, i) => ({ x: p.x + Math.sin(i) * (4 + i % 4), z: p.z + Math.cos(i) * (4 + i % 4) })).find((c) => w.canBuild('hut', c.x, c.z))!; w.act(p.id, { c: 'build', k: 'hut', ...at, ry: 0 }); run(BUILDS.hut!.secs + 1); expect([...w.objs.values()].some((o) => o.k === 'hut')).toBe(true); expect([...w.objs.values()].filter((o) => o.k === 'trunk').reduce((s, o) => s + o.n!, 0)).toBe(18 - BUILDS.hut!.in.log!); });
  it('a_tree_felled_with_a_full_pack_leaves_its_trunk_on_the_ground', () => { const got = [{ k: 'log', n: 3 }, { k: 'stick', n: 2 }], at = { x: p.x + 1.5, z: p.z }; expect(leaveTrunk(w, p, at, got)).toEqual(got); for (let i = 0; i < 6; i++) give(p, 'log'); expect(leaveTrunk(w, p, at, got)).toEqual([got[1]]); expect([...w.objs.values()].find((o) => o.k === 'trunk')!.n).toBe(3); });
  it('a_friend_above_pulls_one_up_a_slope_too_steep', () => {
    const l = w.land; let hit: number[] | null = null; for (let x = -900; x < 900 && !hit; x += 9) for (let z = -900; z < 900 && !hit; z += 9) if (l.at(x, z) > 2) for (let a = 0; a < 6.28 && !hit; a += 0.8) { const u = { x: x + Math.sin(a) * 3.4, z: z + Math.cos(a) * 3.4 }; if (canPull(l, u, { x, z }, false)) hit = [u.x, u.z, x, z]; }
    expect(hit).not.toBeNull(); [p.x, p.z, q.x, q.z] = hit as [number, number, number, number]; const low = l.at(q.x, q.z); w.act(p.id, { c: 'pull', id: q.id }); run(3); expect(l.at(q.x, q.z)).toBeGreaterThan(low + 1); expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(1.6);
  });
  it('nobody_is_pulled_up_on_flat_ground', () => { q.x = p.x + 3; w.act(p.id, { c: 'pull', id: q.id }); expect(p.busy).toBeNull(); });
  it('a_shout_drives_game_away_from_the_one_who_shouts', () => { const m = beast('deer', p.x - 5, p.z); w.act(p.id, { c: 'shout' }); expect(m.mode).toBe('run'); const d = Math.hypot(m.x - p.x, m.z - p.z); run(1); expect(Math.hypot(m.x - p.x, m.z - p.z)).toBeGreaterThan(d + 4); expect(m.from).toBe(p.id); });
  it('the_driver_shares_in_the_kill', () => { const m = beast('rabbit', p.x + 6, p.z); w.act(p.id, { c: 'shout' }); const had = JSON.stringify(p.skill); (w as any).die(m, q); expect(bondOf(w, p.id, q.id).drive).toBe(1); expect(JSON.stringify(p.skill)).not.toBe(had); });
});

describe('resting together', () => {
  it('eating_at_one_fire_makes_a_meal_for_both', () => { fire(); for (const r of [p, q]) { r.body.food = 40; give(r, 'berry'); w.act(r.id, { c: 'use', i: slot(r, 'berry') }); } run(3); expect(p.buffs.shared).toBeGreaterThan(0); expect(q.buffs.shared).toBeGreaterThan(0); expect(heard('', 'buff')).toBe(true); });
  it('eating_apart_is_no_meal', () => { for (const r of [p, q]) { r.body.food = 40; give(r, 'berry'); w.act(r.id, { c: 'use', i: slot(r, 'berry') }); } run(3); expect(p.buffs.shared).toBeUndefined(); });
  it('a_watch_by_the_fire_lets_the_night_pass_until_something_prowls', () => {
    fire(); q.asleep = true; q.body.rest = 10; p.pose = 'sit'; run(0.3); expect(w.rate).toBe(T.watch.rate); const at = w.hour; run(SECONDS_PER_HOUR / 4); expect(w.hour - at).toBeGreaterThan(2); expect(bondOf(w, p.id, q.id).watch).toBeGreaterThan(1);
    q.asleep = true; q.body.rest = 30; beast('wolf', p.x + 20, p.z); w.tick(0.1); w.tick(0.1); expect(w.rate).toBe(1);
  });
  it('all_asleep_still_passes_fastest', () => { p.asleep = q.asleep = true; p.body.rest = q.body.rest = 10; w.tick(0.05); expect(w.rate).toBe(BODY.sleepRate); });
  it('what_two_did_is_kept_in_the_save_and_full_hands_are_not', () => { q.wounds.bleed = 5; give(p, 'bandage'); w.act(p.id, { c: 'care', id: q.id, i: slot(p, 'bandage') }); run(5); p.holds = q.id; const l = World.load(JSON.parse(JSON.stringify(w.save()))); expect(bondOf(l, p.id, q.id).care).toBe(1); expect(l.players.get(p.id)!.holds).toBe(''); });
});

describe('one island for two', () => {
  const g = () => w.dog;
  const calm = () => { w.mobs.clear(); (w as any).sinceSpawn = 0; g().find = 1e9; };
  it('the_dog_comes_to_whoever_calls_her', () => {
    g().friend = p.id; Object.assign(g(), { x: p.x + 2, z: p.z, mode: 'sit' }); q.x = p.x + 30; q.z = p.z; w.act(q.id, { c: 'dog', how: 'call' }); for (let i = 0; i < 100; i++) { calm(); w.tick(0.1); }
    expect(Math.hypot(g().x - q.x, g().z - q.z)).toBeLessThan(6);
  });
  it('the_dog_keeps_one_pace_beside_someone_walking', () => {
    g().friend = p.id; Object.assign(g(), { x: p.x - 3, z: p.z, mode: 'sit', play: 0 }); let was = 'sit', turns = 0;
    for (let i = 0; i < 160; i++) { calm(); p.x += 0.34 * Math.sin(i / 90); p.z += 0.34 * Math.cos(i / 90); p.ry = i / 90 + (i % 20 < 10 ? 0.8 : -0.8); w.tick(0.1); if (g().mode !== was) { was = g().mode; turns++; } }
    expect(turns).toBeLessThan(5); expect(Math.hypot(g().x - p.x, g().z - p.z)).toBeLessThan(9);
  });
  it('tells_what_was_done_to_whoever_did_it', () => {
    const o = fire(); w.drain(); give(q, 'stick', 2); q.x = p.x; q.z = p.z; w.act(q.id, { c: 'obj', id: o.id, how: 'fuel', i: slot(q, 'stick') }); expect(w.drain().find((m) => m.ev.e === 'did')).toMatchObject({ to: q.id, ev: { what: 'fuel', k: 'stick' } });
    give(p, 'berry', 2); p.body.food = 20; w.act(p.id, { c: 'use', i: slot(p, 'berry') }); run(2.2); expect(w.drain().find((m) => m.ev.e === 'did')).toMatchObject({ to: p.id, ev: { what: 'eat', k: 'berry' } });
    q.body.food = 20; w.act(p.id, { c: 'care', id: q.id, i: slot(p, 'berry') }); run(2.2); expect(w.drain().find((m) => m.ev.e === 'did')).toMatchObject({ to: p.id, ev: { what: 'feed', k: 'berry', whom: q.id } });
  });
});
