import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { SOAKS, BEACON, FARM, ROPES, WAY } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { solids } from '../../src/sim/walk.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';
import { budget, course, ends, run as flow, sluice as hang, sources, trough as lay, tug, unfit } from '../../src/sim/water.ts';

let w: World, p: Player, at: { x: number; z: number };
const run = (secs: number) => { for (let t = 0; t < secs; t += 0.1) { p.body = { warm: 90, food: 90, water: 90, rest: 90, hp: 100 }; w.tick(0.1); } }, sky = (o: object) => { const s = { ...w.sky, wind: 0, rain: 0, fog: 0, cloud: 0, chill: 0, ...o }; Object.defineProperty(w, 'sky', { get: () => s, configurable: true }); };
const put = (k: string, x: number, z: number, more: Partial<Obj> = {}) => w.put({ k, x: at.x + x, z: at.z + z, ry: 0, by: p.id, ...more }), plot = (x: number, z: number, wet = 0) => put('plot', x, z, { v: 'potato', n: 0, wet });
const said = () => w.drain().filter((q) => q.ev.e === 'no').map((q) => String(q.ev.why)), use = (o: Obj, how: string, more = {}, secs = 5) => { p.x = o.x + 0.8; p.z = o.z; w.act(p.id, { c: 'obj', id: o.id, how, ...more }); run(secs); };
/** Lays a trough as the page would, from the last thing towards a spot. */
const trough = (from: Obj, x: number, z: number) => { const q = lay(w, from, { x: at.x + x, z: at.z + z }); expect(q.bar).toBe(null); return w.put({ k: 'trough', ...q.put!, by: p.id }); };
/** The flattest open spot near the camp. */
const flat = () => { let best = 9, out = { x: p.x, z: p.z }; for (let x = -60; x <= 60; x += 4) for (let z = -60; z <= 60; z += 4) { const c = { x: p.x + x, z: p.z + z }; let m = 0, h = w.land.at(c.x, c.z); if (h < 1.5 || w.land.lakeAt(c.x, c.z, 14)) continue; for (let a = 0; a < 6.3; a += 0.5) for (const r of [4, 9]) m = Math.max(m, Math.abs(w.land.at(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r) - h)); if (m < best) { best = m; out = c; } } return out; };
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); w.nextEvent = 1e9; w.mobs.clear(); at = flat(); for (const q of w.land.propsNear(at.x, at.z, 20)) w.gone.set(q.id, 1e9); p.x = at.x; p.z = at.z; w.hour = 12; sky({}); p.bag.fill(null); w.drain(); });

describe('waterways', () => {
  it('water_runs_from_the_barrel_down_the_troughs_and_wets_the_plots_beside_them', () => {
    const t = put('tank', 0, 0, { n: 10 }), a = trough(t, 5, 0), b = trough(a, 10, 0), near = plot(3, 0.9), low = plot(8, -0.9), away = plot(4, 4);
    expect(a.y![1]).toBeLessThan(a.y![0]); expect(b.y![0]).toBe(a.y![1]); expect(course(w.objs.values(), t)).toEqual([a, b]); flow(w, 0.25);
    expect([near.wet, low.wet, away.wet]).toEqual([FARM.perWater, FARM.perWater, 0]); expect(t.n).toBeCloseTo(8, 1); expect([a.on, b.on]).toEqual([true, true]); const d = budget(w.objs.values(), t); expect(d.plots).toBe(2); expect(d.days).toBeCloseTo(t.n! / (2 + WAY.drips * 2));
  });
  it('one_end_can_feed_two_troughs_and_an_empty_barrel_none', () => { const t = put('tank', 0, 0, { n: 5 }), a = trough(t, 4, 0), b = trough(a, 7, 3), c = trough(a, 7, -3); flow(w, 0); expect([a.on, b.on, c.on]).toEqual([true, true, true]); t.n = 0; flow(w, 0); expect([a.on, b.on, c.on]).toEqual([false, false, false]); });
  it('a_catcher_beside_the_barrel_runs_into_it_and_one_farther_off_does_not', () => { const t = put('tank', 0, 0, { n: 0 }), c = put('catcher', 1.8, 0, { n: 6.5 }), d = put('catcher', 6, 0, { n: 6 }); flow(w, 0); expect([t.n, c.n, d.n]).toEqual([6, 0.5, 6]); });
  it('stands_still_in_frost', () => { const t = put('tank', 0, 0, { n: 5 }), a = trough(t, 4, 0), q = plot(2, 0.9); sky({ chill: -60 }); flow(w, 1); expect(a.on).toBeFalsy(); expect(q.wet).toBe(0); expect(t.n).toBe(5); });
  it('never_runs_uphill_whatever_the_ground', () => {
    let laid = 0, up = 0; for (let i = 0; i < 400; i++) { const x = Math.sin(i * 2.4) * i * 0.7, z = Math.cos(i * 2.4) * i * 0.7, t = { id: 9e5, k: 'tank', x: at.x + x, z: at.z + z, ry: 0 } as Obj, q = lay(w, t, { x: t.x + Math.sin(i) * 5, z: t.z + Math.cos(i) * 5 }); if (q.bar) { if (q.bar === 'uphill') up++; continue; } laid++; const [a, b] = ends({ ...q.put! }); expect(q.put!.y[0] - q.put!.y[1]).toBeGreaterThan(0); expect(q.put!.y[1] - w.land.at(b.x, b.z)).toBeGreaterThanOrEqual(WAY.low - 1e-6); expect(q.put!.len).toBeLessThanOrEqual(WAY.long); expect(Math.hypot(a.x - t.x, a.z - t.z)).toBeCloseTo(WAY.rim); } expect(laid).toBeGreaterThan(50); expect(up).toBeGreaterThan(5);
  });
  it('is_built_by_hand_from_a_barrel_and_says_why_it_cannot_be', () => {
    const t = put('tank', 0, 0, { n: 5 }); add(p.bag, make('plank', 6, 0)); add(p.bag, make('stick', 8, 0)); p.x = at.x + 2; p.z = at.z + 1; expect(sources(w.objs.values(), p)).toEqual([t]);
    w.act(p.id, { c: 'build', k: 'trough', x: at.x + 5, z: at.z, from: t.id }); run(8); const a = [...w.objs.values()].find((o) => o.k === 'trough')!; expect(a.on).toBe(true); expect(count(p.bag, 'plank')).toBe(4); w.drain();
    w.act(p.id, { c: 'build', k: 'trough', x: at.x + 5, z: at.z + 2, from: 12345 }); expect(said()).toContain('source'); w.act(p.id, { c: 'build', k: 'trough', x: NaN, z: 1, from: t.id }); expect(said()).toEqual([]); use(a, 'break'); expect(w.objs.has(a.id)).toBe(false);
  });
  it('a_trough_taken_out_of_the_middle_can_be_put_back', () => { const t = put('tank', 0, 0, { n: 9 }), a = trough(t, 4, 0), b = trough(a, 8, 0), c = trough(b, 12, 0); w.remove(b.id); flow(w, 0); expect(c.on).toBeFalsy(); trough(a, 8.2, 0.2); flow(w, 0); expect(c.on).toBe(true); });
  it('wears_out_in_time_and_is_mended_with_a_plank', () => { const t = put('tank', 0, 0, { n: 40 }), a = trough(t, 4, 0); a.hp = 0.0001; flow(w, 1); expect(a.hp).toBe(0); flow(w, 1); expect(a.on).toBe(false); add(p.bag, make('plank', 1, 0)); use(a, 'mend'); expect(a.hp).toBeGreaterThan(0.99); use(a, 'mend'); expect(said()).toContain('sound'); });
  it('foul_water_makes_the_barrel_foul_until_it_is_empty', () => { const t = put('tank', 0, 0, { n: 2 }); add(p.bag, make('bottle', 2, 0)); use(t, 'take'); expect(count(p.bag, 'water')).toBe(2); p.bag.fill(null); add(p.bag, make('water_d', 3, 0)); use(t, 'pour'); expect(t).toMatchObject({ n: 3, v: 'raw' }); expect(count(p.bag, 'bottle')).toBe(3); use(t, 'take'); expect(count(p.bag, 'water_d')).toBe(3); expect(t.v).toBeUndefined(); });
  it('is_the_same_after_saving', () => { const t = put('tank', 0, 0, { n: 9 }), a = trough(t, 4, 0); put('gate', 0, 0, { ...hang(w, a).put!, on: true }); const v = World.load(w.save()); expect(course(v.objs.values(), v.objs.get(t.id)!).map((o) => o.id)).toEqual([a.id]); expect(v.objs.get(a.id)!.y).toEqual(a.y); });
});

describe('ropes', () => {
  const works = () => { const t = put('tank', 0, 0, { n: 20 }), a = trough(t, 5, 0), g = w.put({ k: 'gate', ...hang(w, a).put!, by: p.id, on: true }), s = put('tilt', 3, 3), q = plot(3, 1); return { t, a, g, s, q }; };
  it('dry_soil_opens_the_gate_and_wet_soil_lets_it_fall_shut', () => {
    const { a, g, s, q } = works(); q.wet = 20; add(p.bag, make('rope', 5, 0)); use(s, 'tie', { when: 'dry', to: g.id, do: 'open' }); expect(s.tie).toEqual({ when: 'dry', to: g.id, do: 'open' }); expect(count(p.bag, 'rope')).toBe(4); expect(g.on).toBe(false); expect(s.on).toBeFalsy(); flow(w, 0); expect(a.on).toBeFalsy();
    q.wet = 5; tug(w); expect([g.on, a.on]).toEqual([true, true]); expect(q.wet).toBe(5 + FARM.perWater); tug(w); expect(g.on).toBe(false); expect(s.hp).toBeLessThan(1); use(g, 'turn'); expect(said()).toContain('tied');
  });
  it('rain_shuts_the_gate_and_shutting_is_the_stronger', () => { const { g, s, q } = works(); q.wet = 5; s.tie = { when: 'dry', to: g.id, do: 'open' }; put('tilt', 5, 3, { tie: { when: 'rain', to: g.id, do: 'shut' } }); sky({ rain: 0.8 }); tug(w); expect(g.on).toBe(false); sky({}); tug(w); expect(g.on).toBe(true); });
  it('a_beast_at_the_fence_rings_the_cans_once_and_wakes_who_sleeps', () => {
    const c = put('cans', 6, 0), f = put('spikes', 0, 0, { hp: 9, tie: { when: 'trip', to: 0, do: 'ring' } }); f.tie!.to = c.id; p.x = at.x + 9; p.z = at.z; p.asleep = true; p.home = { x: p.x, z: p.z }; p.till = w.hour + 9; const m = w.addMob('wolf', f.x - 1, f.z); m.mode = 'walk'; m.tx = f.x + 1; m.tz = f.z; m.next = 1e9; w.drain(); let rings = 0; for (let i = 0; i < 40; i++) { w.tick(0.1); rings += w.drain().filter((q) => q.ev.e === 'cans').length; } expect(rings).toBe(1); expect(p.asleep).toBe(false);
  });
  it('the_sun_shakes_the_scarecrow_and_a_full_barrel_pulls_too', () => { const c = put('scarecrow', 2, 2), s = put('tilt', 0, 2, { tie: { when: 'sun', to: c.id, do: 'shake' } }); tug(w); expect(c.on).toBe(true); w.hour = 24; tug(w); expect(c.on).toBe(false); w.remove(s.id); const t = put('tank', 0, 0, { n: WAY.holds, tie: { when: 'full', to: c.id, do: 'shake' } }); tug(w); expect(c.on).toBe(true); w.remove(t.id); tug(w); expect(c.on).toBe(false); });
  it('refuses_what_cannot_be_tied_and_gives_every_rope_back', () => {
    const { g, s, a } = works(), c = put('cans', 3, 3 + ROPES.reach + 1); for (const bad of [{ when: 'full', to: g.id, do: 'open' }, { when: 'dry', to: g.id, do: 'ring' }, { when: 'dry', to: c.id, do: 'ring' }, { when: 'dry', to: 1e9, do: 'open' }, { when: 'constructor', to: g.id, do: 'open' }]) { use(s, 'tie', bad); expect(s.tie).toBeUndefined(); } w.drain(); use(s, 'tie', { when: 'dry', to: g.id, do: 'open' }); expect(said()).toContain('item');
    add(p.bag, make('rope', 3, 0)); use(s, 'tie', { when: 'dry', to: g.id, do: 'open' }); use(s, 'untie'); expect(count(p.bag, 'rope')).toBe(3); use(s, 'tie', { when: 'dry', to: g.id, do: 'open' }); w.drain(); use(a, 'break'); expect(said()).toContain('gated'); expect(w.objs.has(a.id)).toBe(true); use(g, 'break'); expect(s.tie).toBeUndefined(); expect(count(p.bag, 'rope')).toBe(3); expect([count(p.bag, 'gear'), count(p.bag, 'pulley')]).toEqual([1, 1]);
  });
});
describe('what a trough and the cans do to those around', () => {
  it('nobody_walks_through_a_trough_at_either_end_or_its_middle', () => { const o = trough(put('tank', 0, 0, { n: 5 }), 4, 0), [a, b] = ends(o), hit = (t: number) => { const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; return solids(w.land, w.objs.values(), w.gone, x, z, 0.1).some(([px, pz, qx, qz, r]) => { const lx = qx - px, lz = qz - pz, l = lx * lx + lz * lz, k = l ? Math.max(0, Math.min(1, ((x - px) * lx + (z - pz) * lz) / l)) : 0; return Math.hypot(x - px - lx * k, z - pz - lz * k) < r; }); }; for (const t of [0.05, 0.5, 0.95]) expect(hit(t), String(t)).toBe(true); });
  it('the_cans_say_what_pulled_them', () => { const c = put('cans', 3, 0); put('tank', 0, 0, { n: WAY.holds, tie: { when: 'full', to: c.id, do: 'ring' } }); w.drain(); tug(w); expect(w.drain().filter((q) => q.ev.e === 'cans').map((q) => q.ev.why)).toEqual(['full']); });
});

describe('more to tie', () => {
  const tied = (o: Obj, to: Obj, when: string, does: string, more = {}) => { o.tie = { when, to: to.id, do: does, ...more }; return o; }, rings = () => w.drain().filter((q) => q.ev.e === 'cans').map((q) => q.ev.why), slow = (h: number) => { for (let i = 0; i < h * 4; i++) { w.hour += 0.25; (w as unknown as { slow(s: object): void }).slow(w.sky); } };
  it('a_catch_and_a_dry_rack_ring_the_cans_with_their_own_names', () => { const c = put('cans', 3, 0), s = tied(put('snare', 0, 0, { due: 1e9 }), c, 'caught', 'ring'), r = tied(put('rack', 0, 3, { hold: 'hide', n: 1, due: w.hour + 1 }), c, 'done', 'ring'); w.drain(); tug(w); expect(rings()).toEqual([]); s.hold = 'rabbit'; tug(w); expect(rings()).toEqual(['snare']); r.due = w.hour; tug(w); tug(w); expect(rings()).toEqual(['done']); });
  it('what_is_caught_at_night_can_wait_for_the_morning', () => { const c = put('cans', 3, 0), s = tied(put('snare', 0, 0, { due: 1e9, hold: 'rabbit' }), c, 'caught', 'ring', { only: 'day' }); w.hour = 24; w.drain(); tug(w); expect(rings()).toEqual([]); expect(s.on).toBeFalsy(); w.hour = 36; tug(w); expect(rings()).toEqual(['snare']); });
  it('dry_soil_opens_the_gate_only_while_no_rain_falls', () => { const t = put('tank', 0, 0, { n: 20 }), a = trough(t, 5, 0), g = w.put({ k: 'gate', ...hang(w, a).put!, by: p.id, on: false }); plot(3, 1); tied(put('tilt', 3, 3), g, 'dry', 'open', { only: 'clear' }); sky({ rain: 0.8 }); tug(w); expect(g.on).toBe(false); sky({}); tug(w); expect(g.on).toBe(true); });
  it('rain_stops_an_open_rack_and_its_cover_lets_it_go_on_at_half_speed', () => { const open = put('rack', 0, 0, { hold: 'hide', n: 1, due: w.hour + 20 }), shut = put('rack', 3, 0, { hold: 'hide', n: 1, due: w.hour + 20 }), h = w.hour; tied(put('tilt', 3, 3), shut, 'rain', 'cover'); sky({ rain: 0.8 }); slow(4); expect(shut.down).toBe(true); expect(open.due! - h).toBeCloseTo(24.25 - SOAKS); expect(shut.due! - h).toBeCloseTo(22); sky({}); slow(4); expect(shut.down).toBe(false); expect(open.due! - h).toBeCloseTo(24.25 - SOAKS); });
  it('the_cover_goes_by_hand_until_a_line_holds_it', () => { const r = put('rack', 0, 0); use(r, 'cover'); expect(r.down).toBe(true); use(r, 'cover'); expect(r.down).toBe(false); tied(put('tilt', 3, 3), r, 'rain', 'cover'); w.drain(); use(r, 'cover'); expect(said()).toContain('tied'); });
  it('a_beacon_made_ready_burns_when_the_fence_is_touched_and_beasts_keep_off', () => {
    const b = put('signal', 6, 0), f = tied(put('spikes', 0, 0, { hp: 9, due: w.hour + 1 }), b, 'trip', 'light'); tug(w); expect(b.lit).toBeFalsy(); f.due = 0; tug(w); for (const [k, n] of Object.entries(BEACON.load)) add(p.bag, make(k, n, 0)); use(b, 'load'); expect(b.v).toBe('set'); expect(count(p.bag, 'resin')).toBe(0); f.due = w.hour + 1; tug(w); expect(b.lit).toBe(true); expect(b.v).toBeUndefined(); expect(b.due).toBeGreaterThan(w.hour + 30);
    p.x = b.x + 60; const m = w.addMob('wolf', b.x + 8, b.z); run(4); expect(Math.hypot(m.x - b.x, m.z - b.z)).toBeGreaterThan(BEACON.keeps - 1);
  });
  it('gut_reaches_farther_costs_double_wears_less_and_hangs_slack_in_rain', () => {
    const s = put('tilt', 0, 0, { hp: 1 }), c = put('scarecrow', 0, 17), line = { when: 'sun', to: c.id, do: 'shake' }; add(p.bag, make('rope', 9, 0)); add(p.bag, make('gut', 20, 0)); use(s, 'tie', line); expect(s.tie).toBeUndefined(); use(s, 'tie', { ...line, of: 'gut' }); expect(count(p.bag, 'gut')).toBe(12); expect(c.on).toBe(true); expect(1 - s.hp!).toBeCloseTo(0.5 / ROPES.pulls);
    sky({ rain: 0.8 }); tug(w); expect(c.on).toBe(false); expect(unfit(17, { when: 'rain', of: 'gut' })).toBe('slack'); use(s, 'tie', { ...line, when: 'rain', of: 'gut' }); expect(s.tie!.when).toBe('sun'); use(s, 'untie'); expect(count(p.bag, 'gut')).toBe(20);
  });
  it('a_line_changes_its_stuff_and_every_piece_comes_back', () => { const s = put('tilt', 0, 0), c = put('scarecrow', 0, 8), line = { when: 'sun', to: c.id, do: 'shake' }; add(p.bag, make('rope', 3, 0)); add(p.bag, make('gut', 4, 0)); use(s, 'tie', { ...line, only: 'clear' }); expect(count(p.bag, 'rope')).toBe(0); use(s, 'tie', { ...line, of: 'gut' }); expect([count(p.bag, 'rope'), count(p.bag, 'gut')]).toEqual([3, 0]); use(c, 'break', {}, 5); expect(count(p.bag, 'gut')).toBe(4); });
  it('refuses_conditions_and_stuffs_there_are_none_of', () => { const s = put('tilt', 0, 0), c = put('scarecrow', 0, 4), line = { when: 'sun', to: c.id, do: 'shake' }; add(p.bag, make('rope', 9, 0)); for (const bad of [{ only: 'night' }, { only: 'constructor' }, { of: 'constructor' }, { of: 'stick' }]) { use(s, 'tie', { ...line, ...bad }); expect(s.tie, JSON.stringify(bad)).toBeUndefined(); } });
});
