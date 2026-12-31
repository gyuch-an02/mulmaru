import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make, weight } from '../../src/sim/bag.ts';
import { helmOf } from '../../src/sim/canoe.ts';
import { FIELDS, SIZE } from '../../src/sim/land.ts';
import { MOVE, PEN, PONY, STOCK } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { flock, kit, ranges, saddleAt, speedOf, steed, trot, type Mount } from '../../src/sim/pony.ts';
import { World, type MobAt, type Obj, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player, q: Player, m: MobAt;
const secs = (n: number, dt = 0.1) => { for (let t = 0; t < n; t += dt) w.tick(dt); }, give = (k: string, n = 1) => add(p.bag, make(k, n, w.hour)), act = (how: string, k?: string, by = p, on = m) => w.act(by.id, { c: 'beast', id: on.id, how, k }), why = () => w.drain().flatMap((e) => { const v = (e as unknown as { ev?: { e: string; why?: string } }).ev ?? (e as unknown as { e: string; why?: string }); return v.e === 'no' ? [v.why] : []; });
/** A flat, open place. */
const open = (r = 9) => { for (let i = 0; i < 6000; i++) { const x = (i * 37) % 900 - 450, z = 380 + (i * 53) % 260; if (w.land.at(x, z) > 2.5 && w.land.slope(x, z) < 0.15 && !w.land.propsNear(x, z, r).length && !w.land.lakeAt(x, z, 8)) return { x, z }; } throw new Error('no field'); };
const tame = (saddle = true, k = 'pony') => { const b = w.addMob(k, p.x + 1.2, p.z); b.tame = { x: b.x, z: b.z, milk: 0, hair: 0, egg: 0, dung: 0, saddle }; return b; };
beforeEach(() => { w = new World(7, 'easy', rng(3)); p = w.join('a', '가람'); q = w.join('b', '노을'); const f = open(); p.x = q.x = f.x; p.z = f.z; q.z = f.z + 1; w.nextEvent = 1e9; w.mobs.clear(); w.lairs = { 'wild:nanny': 1e9, 'wild:hen': 1e9 }; m = tame(); w.drain(); });

describe('the wild ones', () => {
  it('one_of_each_coat_lives_in_the_reeds_and_never_a_second', () => { w.mobs.clear(); p.x = q.x = 900; flock(w); const l = [...w.mobs.values()], kinds = Object.keys(STOCK).filter(steed); expect(l.map((b) => b.k).sort()).toEqual([...kinds].sort()); expect(kinds.length).toBe(4); flock(w); expect(w.mobs.size).toBe(4); });
  const inside = (b: MobAt, f: (typeof FIELDS)[number]) => Math.hypot(b.x - f[0], b.z - f[1]) < f[2];
  /** One test to an island, for making one takes seconds on a slow machine. */
  const isles = Array.from({ length: 12 }, (_, i) => (i + 1) * 977);
  it.each(isles)('each_field_of_reeds_has_one_on_island_%i', (seed) => {
    const v = new World(seed, 'easy', rng(3)); expect(v.seed).toBe(seed); v.mobs.clear(); flock(v); const l = [...v.mobs.values()].filter((b) => steed(b.k)); expect(l.length).toBe(4);
    for (const f of FIELDS) expect(l.filter((b) => inside(b, f)).length).toBe(1); for (const b of l) expect(inside(b, ranges(seed).get(b.k)!)).toBe(true);
  });
  it('islands_differ_in_which_coat_lives_where', () => { expect(new Set(isles.map((s) => [...ranges(s)].map(([k, f]) => k + FIELDS.indexOf(f)).sort().join())).size).toBeGreaterThan(4); });
  it('an_older_herd_parts_but_fed_tame_and_seen_ones_stay', () => {
    w.mobs.clear(); p.x = q.x = 900; const [x, z] = FIELDS[0]!, away = [...ranges(w.seed)].filter(([, f]) => f !== FIELDS[0]).map(([k]) => k), [a, b, c] = away.map((k) => w.addMob(k, x, z)) as [MobAt, MobAt, MobAt]; b.trust = { n: 1, at: 0 }; c.tame = { x, z, milk: 0, hair: 0, egg: 0, dung: 0 };
    p.x = x + 80; p.z = z; flock(w); expect(w.mobs.get(a.id)).toBe(a); p.x = 900; flock(w); expect(w.mobs.has(a.id)).toBe(false); expect(w.mobs.get(b.id)).toBe(b); expect(w.mobs.get(c.id)).toBe(c); expect(w.mobs.size).toBe(4); const now = [...w.mobs.values()].find((m) => m.k === a.k)!; expect(inside(now, ranges(w.seed).get(a.k)!)).toBe(true);
    now.x += 400; flock(w); expect(inside([...w.mobs.values()].find((m) => m.k === a.k)!, ranges(w.seed).get(a.k)!)).toBe(true);
  });
  it('runs_from_whoever_walks_up_and_lets_near_who_creeps', () => { m.tame = undefined; m.x = p.x + 6; q.x += 300; p.pose = 'sneak'; secs(2); expect(m.mode).not.toBe('run'); p.pose = 'walk'; m.x = p.x + 6; m.z = p.z; secs(0.3); expect(m.mode).toBe('run'); });
  it('is_won_over_with_three_feedings_over_two_days', () => {
    m.tame = undefined; p.pose = 'sneak'; give('fibre'); act('feed', 'fibre'); expect(why()).toContain('treat'); give('apple', 5); const near = () => { m.x = p.x + 1; m.z = p.z; };
    near(); act('feed', 'apple'); secs(3); expect(m.trust!.n).toBe(1); near(); act('feed', 'apple'); expect(why()).toContain('nibbled'); expect(count(p.bag, 'apple')).toBe(4);
    w.hour += PONY.gap + 0.1; near(); act('feed', 'apple'); secs(3); expect(m.trust!.n).toBe(2); expect(m.tame).toBeUndefined(); w.hour += PONY.gap + 0.1; near(); act('feed', 'apple'); secs(3); expect(m.tame).toBeTruthy(); expect(count(p.bag, 'apple')).toBe(2); expect(PONY.gap * (PONY.feeds - 1)).toBeGreaterThanOrEqual(24);
  });
  it('no_blow_or_arrow_harms_one', () => { m.tame = undefined; p.pose = 'sneak'; m.next = 1e9; const hp = m.hp; m.x = p.x; m.z = p.z + 1.5; w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); secs(1); give('bow'); give('arrow', 3); p.sel = p.bag.findIndex((s) => s?.k === 'bow'); w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); secs(2); expect(m.hp).toBe(hp); expect(m.bleed).toBe(0); });
});
describe('riding', () => {
  it('needs_a_saddle', () => { m.tame!.saddle = undefined; act('ride'); expect(p.ride ?? null).toBeNull(); expect(why()).toContain('bare'); give('saddle'); act('saddle'); secs(3); expect(m.tame!.saddle).toBe(true); expect(count(p.bag, 'saddle')).toBe(0); act('ride'); expect(p.ride).toEqual({ id: m.id, seat: 0 }); });
  it('carries_one_rider', () => { act('ride'); act('ride', '', q); expect(p.ride).toEqual({ id: m.id, seat: 0 }); expect(q.ride ?? null).toBeNull(); expect(why()).toContain('ridden'); w.act(p.id, { c: 'alight' }); act('ride', '', q); expect(q.ride?.id).toBe(m.id); });
  it('two_ride_side_by_side_on_one_each', () => { const n = tame(); act('ride'); n.x = q.x; n.z = q.z + 1; w.act(q.id, { c: 'beast', id: n.id, how: 'ride' }); for (const [r, b] of [[p, m], [q, n]] as const) w.act(r.id, { c: 'move', x: b.x + 1, z: b.z, ry: 0, pose: 'gallop', way: 1 }); expect([m.mode, n.mode]).toEqual(['run', 'run']); expect([p.ride!.id, q.ride!.id]).toEqual([m.id, n.id]); });
  it('its_rider_falls_off_when_struck_down', () => { act('ride'); p.down = 50; secs(0.1); expect(p.ride).toBeNull(); act('ride', '', q); expect(q.ride?.id).toBe(m.id); });
  it('one_shoots_from_its_back_but_swings_nothing', () => { act('ride'); p.bag.fill(null); p.bag[0] = make('bow', 1, 0); p.bag[1] = make('arrow', 5, 0); p.bag[2] = make('axe', 1, 0); p.sel = 0; w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); expect(count(p.bag, 'arrow')).toBe(4); secs(2); p.sel = 2; w.drain(); w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); expect(why()).toContain('mounted'); });
  it('nobody_gathers_or_builds_from_its_back', () => { act('ride'); w.drain(); w.act(p.id, { c: 'build', k: 'fire', x: p.x + 1, z: p.z, ry: 0 }); expect(why()).toContain('mounted'); });
  it('gets_off_at_its_side_and_it_stays_there', () => { act('ride'); w.act(p.id, { c: 'alight' }); expect(p.ride).toBeNull(); expect(Math.hypot(p.x - m.x, p.z - m.z)).toBeGreaterThan(0.7); secs(20); expect(Math.hypot(p.x - m.x, p.z - m.z)).toBeLessThan(12); });
  it('the_dog_keeps_at_its_heels', () => {
    const g = w.dog; g.friend = p.id; g.full = 30; g.find = 1e9; g.x = p.x - 2; g.z = p.z; act('ride'); let x = m.x; const z = m.z; w.land.at = () => 5; w.land.propsNear = () => []; w.land.fieldAt = () => 0;
    const run = (v: number, n: number) => { const l: number[] = []; for (let t = 0; t < n; t += 0.05) { x += v * 0.05; w.act(p.id, { c: 'move', x, z, ry: Math.PI / 2, pose: 'gallop', way: 1 }); w.tick(0.05); l.push(Math.hypot(g.x - m.x, g.z - m.z)); } return l; };
    const fast = run(PONY.gallop, 8).slice(80); expect(m.x).toBeCloseTo(x, 3); expect(Math.max(...fast)).toBeLessThan(4.2); expect(Math.min(...fast)).toBeGreaterThan(2.6);
    for (let i = 0; i < 6; i++) { run(PONY.trot, 0.5); expect(g.mode).not.toBe('sit'); }
    /* the rider's word comes in bursts over the wire */ for (let i = 0; i < 20; i++) { w.tick(0.05); w.tick(0.05); expect(g.mode).not.toBe('sit'); x += PONY.trot * 0.1; w.act(p.id, { c: 'move', x, z, ry: Math.PI / 2, pose: 'trot', way: 1 }); } g.x -= 15; expect(run(PONY.gallop, 8).at(-1)).toBeLessThan(4.2);
    run(PONY.trot, 1); w.act(p.id, { c: 'move', x, z, ry: Math.PI / 2, pose: 'mount', way: 1 }); secs(2); expect(g.mode).toBe('sit'); expect(Math.hypot(g.x - m.x, g.z - m.z)).toBeGreaterThan(1.8);
  });
  it('refuses_a_leap', () => { act('ride'); const x = m.x; w.act(p.id, { c: 'move', x: x + 50, z: m.z, ry: 0, pose: 'gallop', way: 0 }); expect(m.x).toBe(x); });
  it('comes_out_of_its_pen_with_a_rider', () => { const o = w.put({ k: 'pen', x: p.x, z: p.z + 6, ry: 0, n: 0, feed: 0 }); m.tame!.pen = o.id; m.x = o.x; m.z = o.z; p.z += 4; act('ride'); expect(p.ride).toBeTruthy(); expect(m.tame!.pen).toBeUndefined(); expect(Math.hypot(m.x - o.x, m.z - o.z)).toBeGreaterThan(PEN.r); });
  it('does_not_go_aboard_a_canoe', () => { w.act(p.id, { c: 'beast', id: m.id, how: 'lead' }); give('rope'); act('lead'); expect(m.tame!.by).toBe(p.id); const s = w.land.shore[0]!, a = Math.atan2(s.x, s.z); let d = 0; while (w.land.depth(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d, w.sea) < 1) d++; const o = w.put({ k: 'canoe', x: s.x + Math.sin(a) * d, z: s.z + Math.cos(a) * d, ry: a, bag: Array(8).fill(null) }); p.x = o.x + 1; p.z = o.z; w.drain(); w.act(p.id, { c: 'obj', id: o.id, how: 'ride' }); expect(p.ride ?? null).toBeNull(); expect(why()).toContain('toobig'); });
});
describe('its way', () => {
  const go = (h: Mount, to: { x: number; z: number } | null, n: number, top: number) => { let why: string | null = null; for (let i = 0; i < n * 30; i++) why = trot(w.land, [], w.gone, h, to, top, w.sea, 1 / 30) ?? why; return why; };
  it('is_faster_than_a_runner_even_with_a_full_load', () => { expect(speedOf(true, 0)).toBe(PONY.gallop); expect(speedOf(true, PONY.load)).toBeLessThan(PONY.gallop); expect(speedOf(true, PONY.load)).toBeGreaterThan(MOVE.run); });
  it('gathers_speed_and_stops', () => { let best = 0; for (let a = 0; a < 6; a += 0.5) { const h = { x: p.x, z: p.z, ry: a, v: 0 }; go(h, { x: Math.sin(a), z: Math.cos(a) }, 2, PONY.gallop); best = Math.max(best, h.v); if (h.v > 8) { go(h, null, 4, PONY.gallop); expect(h.v).toBe(0); } } expect(best).toBeGreaterThan(8); });
  it('stops_before_deep_water', () => { const s = w.land.shore[0]!, a = Math.atan2(s.x, s.z), h = { x: s.x, z: s.z, ry: a, v: 0 }; expect(go(h, { x: Math.sin(a), z: Math.cos(a) }, 20, PONY.gallop)).toBe('deep'); expect(w.land.depth(h.x, h.z, w.sea)).toBeLessThan(PONY.wades + 0.05); const x = h.x, z = h.z; go(h, { x: -Math.sin(a), z: -Math.cos(a) }, 4, PONY.trot); expect(Math.hypot(h.x - x, h.z - z)).toBeGreaterThan(4); });
  it('never_goes_into_a_house', () => { const c = w.land.places.find((o) => o.kind === 'cabin')!, h = { x: c.x + Math.sin(c.ry) * 6, z: c.z + Math.cos(c.ry) * 6, ry: c.ry + Math.PI, v: 0 }; go(h, { x: -Math.sin(c.ry), z: -Math.cos(c.ry) }, 6, PONY.trot); expect((h.x - c.x) * Math.sin(c.ry) + (h.z - c.z) * Math.cos(c.ry)).toBeGreaterThan(2); expect(Math.abs(h.x)).toBeLessThan(SIZE / 2); });
  it('runs_itself_out_and_grazes_its_wind_back', () => { act('ride'); const t = m.tame!, run = () => w.act(p.id, { c: 'move', x: m.x, z: m.z, ry: 0, pose: 'gallop', way: 0 }); for (let i = 0; i < PONY.wind * 2 + 4; i++) { run(); w.tick(0.5); } expect(t.spent).toBe(true); run(); expect(m.mode).toBe('walk'); w.act(p.id, { c: 'move', x: m.x, z: m.z, ry: 0, pose: 'mount', way: 0 }); for (let i = 0; i < PONY.rests.stand * 2; i++) w.tick(0.5); expect(t.spent).toBeUndefined(); run(); expect(m.mode).toBe('run'); });
});
describe('baskets', () => {
  const load = () => { give('panniers'); act('baskets'); secs(2.5); return w.objs.get(m.tame!.load!) as Obj; };
  it('hold_forty_kilos_and_go_along', () => { p.bag.fill(null); const o = load(); expect(o.bag!.length).toBe(PONY.slots); p.bag[3] = make('log', 20, 0); w.act(p.id, { c: 'obj', id: o.id, how: 'open' }); w.act(p.id, { c: 'box', from: 'bag', i: 3 }); expect(count(o.bag!, 'log')).toBe(10); expect(count(p.bag, 'log')).toBe(10); expect(weight(o.bag!)).toBeLessThanOrEqual(PONY.load); w.drain(); w.act(p.id, { c: 'box', from: 'bag', i: 3 }); expect(why()).toContain('laden');
    act('ride'); w.act(p.id, { c: 'move', x: m.x + 2, z: m.z, ry: 0, pose: 'trot', way: 0 }); w.tick(0.1); expect(o.x).toBe(m.x); w.act(p.id, { c: 'obj', id: o.id, how: 'open' }); expect(p.open).toBe(o.id); expect((kit(w, m) as { kg: number }).kg).toBe(40); });
  it('come_off_only_when_empty_and_before_the_saddle', () => { const o = load(); o.bag![0] = make('log', 1, 0); w.drain(); act('strip'); expect(why()).toContain('inside'); o.bag![0] = null; act('strip'); secs(2.5); expect(w.objs.has(o.id)).toBe(false); expect(count(p.bag, 'panniers')).toBe(1); expect(m.tame!.saddle).toBe(true); act('strip'); secs(2.5); expect(m.tame!.saddle).toBeUndefined(); expect(count(p.bag, 'saddle')).toBe(1); });
  it('a_save_keeps_the_pony_its_tack_and_its_load', () => { const o = load(); o.bag![0] = make('log', 3, 0); act('ride'); const wild = w.addMob('pony_black', p.x + 40, p.z); wild.trust = { n: 2, at: 5 }; const v = World.load(w.save(), rng(1)), l = [...v.mobs.values()], a = l.find((b) => b.k === 'pony')!; expect(a.tame!.saddle).toBe(true); expect(count(v.objs.get(a.tame!.load!)!.bag!, 'log')).toBe(3); expect(l.find((b) => b.k === 'pony_black')!.trust).toEqual({ n: 2, at: 5 }); const r = v.join('a', '가람'); v.tick(0.1); expect(r.ride ?? null).toBeNull(); flock(v); expect([...v.mobs.values()].filter((b) => b.k === 'pony').length).toBe(1); });
});
describe('danger', () => {
  it('runs_into_the_pen_from_a_wolf_and_is_safe_there', () => { const o = w.put({ k: 'pen', x: p.x, z: p.z, ry: 0, n: 0, feed: 0 }); m.x = m.tame!.x = p.x; m.z = m.tame!.z = p.z + 8; const f = w.addMob('wolf', p.x, p.z + 22); f.stun = 1e9; const hp = m.hp; secs(8); expect(m.tame!.pen).toBe(o.id); expect(m.hp).toBe(hp); });
  it('has_no_young', () => { const o = w.put({ k: 'pen', x: p.x, z: p.z + 6, ry: 0, n: PEN.water, feed: PEN.feed }), two = tame(); for (const b of [m, two]) { b.tame!.pen = o.id; } for (let i = 0; i < 60; i++) { o.feed = PEN.feed; o.n = PEN.water; w.hour += 4; w.tick(0.1); } expect([...w.mobs.values()].filter((b) => steed(b.k)).length).toBe(2); });
});
