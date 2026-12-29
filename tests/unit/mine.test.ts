import { describe, expect, it } from 'vitest';
import { DEEP, MINE, PROPS } from '../../src/sim/data.ts';
import { deepAt, LEVELS, lodes, rock, through, wayOut } from '../../src/sim/deep.ts';
import { gates, stale, toward, wind } from '../../src/sim/mine.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';
import { crack, outOf, walk } from '../../src/sim/walk.ts';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const world = (seed = 7) => { const w = new World(seed, 'normal', () => 0.4), p = w.join('a', 'A'); w.drain(); return { w, p }; };
const run = (w: World, secs: number) => { for (let t = 0; t < secs; t += 0.1) { for (const p of w.here()) p.body = { warm: 90, food: 90, water: 90, rest: 90, hp: Math.min(100, p.body.hp) }; w.tick(0.1); } };
const all = (w: World, k: string) => [...w.objs.values()].filter((o) => o.k === k), at = (p: Player, o: { x: number; z: number; ry: number }, z = 1.4) => Object.assign(p, outOf(o, 0, z));
const use = (w: World, p: Player, o: Obj, how: string, secs = 13, z = 1.4) => { at(p, o, z); w.act(p.id, { c: 'obj', id: o.id, how }); run(w, secs); }, cross = (w: World, p: Player, from: { x: number; z: number; ry: number }) => { at(p, from); w.act(p.id, { c: 'crawl' }); run(w, 5); return deepAt(p.x, p.z)?.id ?? ''; };
const said = (w: World) => w.drain().map((q) => String(q.ev.why ?? q.ev.k ?? '')), gate = (w: World, kind: string) => gates(w.land).find((g) => g.kind === kind)!;
const drain = (w: World, p: Player) => { for (const n of ['0', '1', '2']) use(w, p, all(w, 'sluice').find((o) => o.v === n)!, 'turn', 5); run(w, MINE.water.secs + 1); };

describe('the mine', () => {
  it('lies_out_at_sea_and_every_room_can_be_reached_once_the_works_stand_open', () => {
    const { w } = world(); for (const o of w.objs.values()) if (o.k === 'fall') o.v = 'open'; else if (o.k === 'airdoor') o.on = true;
    for (const d of LEVELS) { for (const seed of [1, 7, 42, 12345]) { const l = new World(seed, 'normal', () => 0.4).land; for (let a = 0; a < 6.3; a += 0.4) expect(l.at(d.x + Math.sin(a) * 90, d.z + Math.cos(a) * 60), `${seed} ${d.id}`).toBeLessThan(0); } const door = outOf(wayOut(d), 0, 1.45);
      d.rooms.forEach(([x, z], n) => { const to = { x: d.x + x, z: d.z + z }; let p = door; for (let i = 0; i < 1100 && dist(p, to) > 1.2; i++) { const by = through(d, p, to), l = dist(p, by) || 1; p = walk(w.land, w.objs.values(), w.gone, p, (by.x - p.x) / l * 0.12, (by.z - p.z) / l * 0.12, false); } expect(dist(p, to), `${d.id} room ${n}`).toBeLessThan(1.3); });
      const own = lodes(7, d); expect(own.length, d.id).toBeGreaterThan(15); for (const q of own) { expect(PROPS[q.kind], q.kind).toBeTruthy(); expect(q.y).toBeCloseTo(w.land.at(q.x, q.z)); expect(w.land.prop(w.land.propsNear(q.x, q.z, 0.1)[0]!.id)).toBeTruthy(); } }
    expect(lodes(7, LEVELS[2]!).some((q) => q.kind === 'quartz')).toBe(true); expect(all(w, 'cache').filter((o) => deepAt(o.x, o.z)?.of).length).toBe(MINE.holds.length);
  });
  it('rocks_fall_again_unless_they_are_propped_up', () => {
    const { w, p } = world(), o = all(w, 'fall')[0]!; for (let i = 0; i < MINE.fall.loads; i++) use(w, p, o, 'clear'); expect(o).toMatchObject({ v: 'shut', n: MINE.fall.loads }); expect(p.body.hp).toBeLessThan(100);
    use(w, p, o, 'prop'); expect(o.v).toBe('shut'); w.give(p, [{ k: 'log', n: 2 }]); use(w, p, o, 'prop'); expect(o.v).toBe('held'); const d = deepAt(o.x, o.z)!, over = () => { const from = outOf(o, 0, -3); let q = from; for (let i = 0; i < 60; i++) q = walk(w.land, w.objs.values(), w.gone, q, Math.sin(o.ry) * 0.1, Math.cos(o.ry) * 0.1, false); return dist(q, from) > 5; };
    expect(over()).toBe(false); for (let i = 0; i < MINE.fall.loads; i++) use(w, p, o, 'clear'); expect(o.v).toBe('open'); expect(over()).toBe(true); expect(rock(d, o.x, o.z)).toBeLessThan(0);
  });
  it('the_lift_wants_a_counterweight_or_a_friend_and_the_ladder_opens_from_below', () => {
    const { w, p } = world(), lift = gate(w, 'lift'), hatch = gate(w, 'hatch'); expect(cross(w, p, crack(w.land, 'mine')!)).toBe('mine1'); expect(cross(w, p, wayOut(LEVELS[0]!))).toBe(''); w.drain(); expect(cross(w, p, hatch.a)).toBe('mine1'); expect(said(w)).toContain('hatch'); expect(cross(w, p, lift.a)).toBe('mine1'); expect(said(w)).toContain('lift');
    const q = w.join('b', 'B'), top = all(w, 'lift').find((o) => o.v === 'top')!; at(q, top, 1.6); w.act(q.id, { c: 'obj', id: top.id, how: 'wind' });  expect(cross(w, p, lift.a)).toBe('mine2'); expect(cross(w, p, hatch.b)).toBe('mine1'); w.act(q.id, { c: 'stop' }); expect(cross(w, q, hatch.a)).toBe('mine2');
    expect(cross(w, p, lift.a)).toBe('mine1'); w.give(p, [{ k: 'stone', n: MINE.lift.stones }]); use(w, p, top, 'load', 4); expect(top.n).toBe(MINE.lift.stones); expect(cross(w, p, lift.a)).toBe('mine2'); expect(cross(w, p, lift.b)).toBe('mine1');
  });
  it('the_water_runs_off_when_the_sluices_are_opened_from_the_highest_down', () => {
    const { w, p } = world(), wheel = all(w, 'wheel')[0]!, [a, b, c] = ['0', '1', '2'].map((n) => all(w, 'sluice').find((o) => o.v === n)!) as [Obj, Obj, Obj], g = gate(w, 'steps'), deep = () => w.land.depth(g.a.x, g.a.z, w.sea);
    expect(deep()).toBeGreaterThan(1.5); expect(w.land.depth(a.x, a.z, w.sea)).toBe(0); w.drain(); expect(cross(w, p, g.a)).toBe('mine2'); expect(said(w)).toContain('sunk'); const ore = lodes(7, LEVELS[1]!).find((q) => w.land.depth(q.x, q.z, 0) > 1)!; Object.assign(p, { x: ore.x + 1, z: ore.z }); w.act(p.id, { c: 'prop', id: w.land.propsNear(ore.x, ore.z, 0.1)[0]!.id, tool: true }); expect(said(w)).toContain('under');
    use(w, p, a, 'turn', 5); use(w, p, c, 'turn', 5); expect(wheel.n).toBe(0); expect(a.on).toBe(false); for (const o of [a, b, c]) use(w, p, o, 'turn', 5); expect(wheel.n).toBe(3); const half = deep(); run(w, MINE.water.secs); expect(deep()).toBeLessThan(half); expect(deep()).toBe(0); expect(cross(w, p, g.a)).toBe('mine3'); expect(cross(w, p, g.b)).toBe('mine2');
    wheel.d = MINE.water.seep; run(w, 0.2); expect(deep()).toBeLessThan(MINE.water.wades); expect(cross(w, p, g.a)).toBe('mine3');
  });
  it('the_wind_takes_the_short_way_until_the_doors_send_it_round', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) { const { w, p } = world(seed), doors = all(w, 'airdoor').sort((q, r) => q.n! - r.n!), d = LEVELS[2]!, mid = (i: number) => ({ x: d.x + d.rooms[i]![0], z: d.z + d.rooms[i]![1] }), objs = () => w.objs.values(); expect(stale(objs(), mid(4))).toBe(true); expect(stale(objs(), mid(1))).toBe(false); expect(stale(objs(), { x: 0, z: 0 })).toBe(false);
      const free = doors.filter((o) => o.v !== 'jam'); expect(free.length).toBe(3); let ways = 0; for (let m = 0; m < 8; m++) { free.forEach((o, i) => { o.on = !!(m & (1 << i)); }); if (!stale(objs(), mid(4))) { ways++; expect(wind(objs()).length).toBe(6); } } expect(ways, `seed ${seed}`).toBe(1); use(w, p, doors.find((o) => o.v === 'jam')!, 'turn', 2, 1); expect(doors.find((o) => o.v === 'jam')!.on).toBe(false); }
  });
  it('bad_air_hurts_after_a_while_puts_fires_out_and_never_harms_the_dog', () => {
    const { w, p } = world(), d = LEVELS[2]!; w.dog.friend = p.id; Object.assign(p, { x: d.x + d.rooms[4]![0], z: d.z + d.rooms[4]![1] }); const fire = w.put({ k: 'fire', x: p.x + 1, z: p.z, ry: 0, fuel: 5, lit: true }); run(w, 1); expect(fire.lit).toBe(false); expect(p.body.hp).toBeGreaterThan(75); run(w, MINE.bad.hold + 4); expect(p.body.hp).toBeLessThan(75); expect(p.cause).toBe('air');
    for (const o of all(w, 'airdoor')) o.on = false; const jam = all(w, 'airdoor').find((o) => o.v === 'jam')!.n!, right = jam === 0 || jam === 3 ? [1, 2] : [0, 3]; for (const o of all(w, 'airdoor')) if (right.includes(o.n!)) o.on = true; const hp = p.body.hp; run(w, 5); expect(p.body.hp).toBeGreaterThanOrEqual(hp); expect(p.gasp).toBe(0);
  });
  it('an_older_island_gets_the_mine_once_and_keeps_what_was_done', () => {
    const { w, p } = world(); drain(w, p); const back = World.load(w.save()); expect(all(back, 'wheel')).toHaveLength(1); expect(all(back, 'wheel')[0]!.n).toBe(3); expect(back.land.flood).toBeGreaterThan(MINE.dip); const old = JSON.parse(w.save()); delete old.mine; old.objs = old.objs.filter((o: Obj) => !deepAt(o.x, o.z)?.of); expect(all(World.load(JSON.stringify(old)), 'fall')).toHaveLength(MINE.falls.length);
  });
  it('one_piece_of_the_map_leads_to_the_next', () => {
    const { w } = world(), [a, , c] = LEVELS, mid = (d: typeof a) => ({ x: d!.x + d!.rooms[1]![0], z: d!.z + d!.rooms[1]![1] }); expect(toward(w.land, mid(a), mid(c))).toBe(gate(w, 'hatch').a); expect(toward(w.land, mid(c), { x: 0, z: 0 })).toBe(gate(w, 'steps').b); expect(toward(w.land, mid(a), mid(a))).toBeNull(); expect(DEEP.reach).toBeGreaterThan(1);
  });
});
