import { describe, expect, it } from 'vitest';
import { DEEP, PROPS } from '../../src/sim/data.ts';
import { apart, deepAt, DEEPS, lodes, rock, through, wayOut } from '../../src/sim/deep.ts';
import { World, type Player } from '../../src/sim/sim.ts';
import { crack, outOf, walk } from '../../src/sim/walk.ts';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const world = () => { const w = new World(7, 'normal', () => 0.4), p = w.join('a', 'A'); w.drain(); return { w, p }; };
const run = (w: World, secs: number) => { for (let t = 0; t < secs; t += 0.1) w.tick(0.1); };
const enter = (w: World, p: Player, id: string) => { Object.assign(p, outOf(crack(w.land, id)!, 0, 1)); w.act(p.id, { c: 'crawl' }); run(w, DEEP.crawl + 0.3); };

describe('deep caves', () => {
  it('every_room_can_be_walked_to_past_all_that_stands_there', () => {
    const { w } = world(); for (const d of DEEPS) { const door = outOf(wayOut(d), 0, 1.1); d.rooms.forEach(([x, z], n) => {
      const to = { x: d.x + x, z: d.z + z }; let at = door; for (let i = 0; i < 900 && dist(at, to) > 1.2; i++) { const by = through(d, at, to), l = dist(at, by) || 1; at = walk(w.land, w.objs.values(), w.gone, at, (by.x - at.x) / l * 0.12, (by.z - at.z) / l * 0.12, true); } expect(dist(at, to), `${d.id} room ${n}`).toBeLessThan(1.3); }); }
  });
  it('rock_holds_a_runner_from_every_side', () => {
    const { w } = world(); for (const d of DEEPS) for (const [x, z] of d.rooms) for (let a = 0; a < 6.28; a += 0.4) { let at = { x: d.x + x, z: d.z + z }; for (let i = 0; i < 40; i++) { at = walk(w.land, [], w.gone, at, Math.sin(a) * 1.2, Math.cos(a) * 1.2, true); expect(rock(d, at.x, at.z)).toBeLessThan(0); } }
  });
  it('the_crack_leads_in_and_out_again', () => {
    const { w, p } = world(); for (const d of DEEPS) { enter(w, p, d.id); expect(deepAt(p.x, p.z)?.id).toBe(d.id); expect(w.roofAt(p.x, p.z)?.warm).toBe(DEEP.warm); expect(p.region).toBe(w.land.regionAt(crack(w.land, d.id)!.x, crack(w.land, d.id)!.z).id); w.act(p.id, { c: 'crawl' }); run(w, DEEP.crawl + 0.3); expect(dist(p, crack(w.land, d.id)!)).toBeLessThan(1.5); }
    p.x += 30; const x = p.x; w.act(p.id, { c: 'crawl' }); run(w, 2); expect(p.x).toBe(x);
  });
  it('each_deep_holds_lodes_caches_and_water', () => {
    const { w } = world(); for (const d of DEEPS) { const l = lodes(7, d), here = [...w.objs.values()].filter((o) => deepAt(o.x, o.z) === d); expect(l.length, d.id).toBeGreaterThan(18); for (const q of l) expect(PROPS[q.kind], q.kind).toBeTruthy(); expect(here.filter((o) => o.k === 'cache').length).toBe(DEEP.holds.length); expect(here.filter((o) => o.k === 'pool').length).toBe(1); const n = w.land.propsNear(d.x, d.z, DEEP.half); expect(n.length).toBe(l.length); expect(w.land.prop(n[0]!.id)).toBe(n[0]); }
  });
  it('an_island_begun_earlier_gets_the_deep_once', () => {
    const { w } = world(), old = JSON.parse(w.save()); delete old.deep; old.objs = old.objs.filter((o: { x: number; z: number }) => !deepAt(o.x, o.z)); const count = (q: World) => [...q.objs.values()].filter((o) => deepAt(o.x, o.z)).length, again = World.load(JSON.stringify(old)); expect(count(again)).toBe(24); for (const o of [...again.objs.values()]) if (deepAt(o.x, o.z)) again.remove(o.id); expect(count(World.load(again.save()))).toBe(0);
  });
  it('the_dog_follows_inside_and_the_map_shows_the_mouth', () => {
    const { w, p } = world(); w.dog.friend = p.id; enter(w, p, 'cove'); run(w, 1); expect(deepAt(w.dog.x, w.dog.z)?.id).toBe('cove'); expect(w.land.outside(p).x).toBe(w.land.places.find((q) => q.id === 'cove')!.x); expect(w.seen[Math.floor((p.z + 1024) / 8) * 256 + Math.floor((p.x + 1024) / 8)]).toBe(0);
  });
  it('the_lord_waits_in_the_last_room_and_finds_its_way_round_corners', () => {
    const { w, p } = world(); enter(w, p, 'den'); run(w, 4); const m = [...w.mobs.values()].find((q) => q.k === 'old_bear')!, d = deepAt(p.x, p.z)!; expect(deepAt(m.x, m.z)).toBe(d); p.body.hp = 1e9; m.hunt = w.hour + 9; m.mad = p.id; const far = dist(m, p); expect(apart(d, m, p)).toBe(true); run(w, 14); expect(dist(m, p)).toBeLessThan(far / 2);
  });
});
