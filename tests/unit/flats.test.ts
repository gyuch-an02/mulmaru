import { beforeEach, expect, it } from 'vitest';
import { count, make } from '../../src/sim/bag.ts';
import { FLATS, TIDE } from '../../src/sim/data.ts';
import { crabs, ebb } from '../../src/sim/flats.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player; const holes = () => [...w.objs.values()].filter((o) => o.k === 'hole');
const run = (secs: number) => { for (let t = 0; t < secs; t += 0.1) { w.tick(0.1); w.mobs.clear(); Object.assign(p.body, { food: 80, water: 80, warm: 80, rest: 80, hp: 100 }); } };
const bed = (v: string, n = 1): Obj[] => Array.from({ length: n }, (_, i) => w.put({ k: 'hole', v, x: p.x + 0.5 + i * 0.3, z: p.z, ry: 0 })), how = (o: Obj, h: string) => w.act(p.id, { c: 'obj', id: o.id, how: h });
beforeEach(() => { w = new World(7, 'easy', rng(7)); p = w.join('a', '가람'); w.nextEvent = 1e9; w.mobs.clear(); p.bag.fill(null); w.hour = 24 * 3 + 11; });

it('holes_open_as_the_sea_draws_back_and_go_when_it_returns', () => {
  const s = w.land.shore[0]!; Object.assign(p, { x: s.x, z: s.z }); w.hour = TIDE.period * 6 + TIDE.period * 0.5; w.objs.clear(); run(100); const l = holes(); expect(l.length).toBeGreaterThan(8);
  for (const o of l) { expect(w.land.at(o.x, o.z)).toBeLessThan(0.3); expect(w.land.slope(o.x, o.z)).toBeLessThan(1); } run(60 * 5); expect(holes().length).toBe(0);
});
it('salt_drives_up_every_clam_of_the_bed_and_they_do_not_wait', () => {
  const l = bed('clam', 4); how(l[0]!, 'salt'); run(2); expect(l.some((o) => o.n)).toBe(false); p.bag[0] = make('salt', 2, w.hour); how(l[0]!, 'salt'); run(FLATS.salt.secs + 0.2); expect(count(p.bag, 'salt')).toBe(1); expect(l.every((o) => o.n)).toBe(true);
  run(FLATS.salt.rises[1]); const up = l.filter((o) => o.on && w.objs.has(o.id)); expect(up.length).toBeGreaterThan(1); how(up[0]!, 'pull'); run(FLATS.grab + 0.2); expect(count(p.bag, 'razor')).toBe(1); expect(w.dex.razor!.n).toBe(1); expect(w.dex.razor!.cm).toBeGreaterThan(6);
  run(FLATS.salt.stays[1] + 0.3); expect(holes().length).toBe(0); expect(count(p.bag, 'razor')).toBe(1);
});
it('a_hole_not_salted_cannot_be_pulled_and_an_octopus_does_not_mind_salt', () => { const [c] = bed('clam'), [o] = bed('octo'); p.bag[0] = make('salt', 2, w.hour); how(c!, 'pull'); how(o!, 'salt'); run(3); expect(count(p.bag, 'razor')).toBe(0); expect(count(p.bag, 'salt')).toBe(2); expect(holes().length).toBe(2); });
it('digging_gets_an_octopus_more_often_with_a_shovel', () => {
  const tries = (tool: boolean) => { let got = 0; for (let i = 0; i < 40; i++) { p.bag.fill(null); if (tool) p.bag[0] = { ...make('shovel', 1, w.hour), d: 1 }; const [o] = bed('octo'); how(o!, 'dig'); run(FLATS.dig.octo!.hand[0] + 0.3); expect(w.objs.has(o!.id)).toBe(false); got += count(p.bag, 'octopus'); } return got; };
  const hand = tries(false), tool = tries(true); expect(tool).toBeGreaterThan(hand); expect(hand).toBeGreaterThan(3);
});
it('crabs_come_out_on_the_bare_flat_away_from_people_and_leave_with_the_flood', () => {
  const s = w.land.shore[0]!; Object.assign(p, { x: s.x, z: s.z }); w.hour = TIDE.period * 6.75; w.mobs.clear(); ebb(w, 3); const l = [...w.mobs.values()].filter((m) => m.k === 'crab'); expect(l.length).toBeGreaterThan(2); for (const m of l) expect(Math.hypot(m.x - p.x, m.z - p.z)).toBeGreaterThan(FLATS.shy - 4);
  w.hour = TIDE.period * 7.25; ebb(w, 0.25); expect([...w.mobs.values()].filter((m) => m.k === 'crab' && w.land.depth(m.x, m.z, w.sea) > 1).length).toBe(0); expect(crabs(-0.5, -0.8)).toBeGreaterThan(crabs(1, -0.8)); expect(crabs(-0.5, 0.8)).toBe(0);
});
