import { expect, it } from 'vitest';
import { TIDE, TRADER } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World } from '../../src/sim/sim.ts';
import { ferry } from '../../src/sim/trade.ts';
import { greatTide, seaAt, tideTurn } from '../../src/sim/weather.ts';

const G = TIDE.great, world = (hour: number) => { const w = new World(7, 'easy', rng(3)), p = w.join('a', '가람'); w.hour = hour; w.nextEvent = 1e9; w.drain(); return { w, p }; };
const run = (w: World, hours: number) => { const said: string[] = []; for (let i = 0; i < hours * 60; i++) { for (const p of w.players.values()) Object.assign(p.body, { warm: 90, food: 90, water: 90, rest: 90, hp: 90 }); w.mobs.clear(); w.tick(1); for (const { ev } of w.drain()) if (ev.e === 'tide') said.push(String(ev.k)); } return said; };

it('the_sea_keeps_within_its_bounds_and_never_jumps', () => {
  let low = 9, high = -9, most = 0, was = seaAt(0); for (let h = 0; h < 700; h += 1 / 60) { const y = seaAt(h); low = Math.min(low, y); high = Math.max(high, y); most = Math.max(most, Math.abs(y - was)); was = y; }
  expect(low).toBeCloseTo(-G.low, 1); expect(high).toBeCloseTo(G.high, 1); expect(most).toBeLessThan(0.05);
});
it('the_first_days_have_an_ordinary_tide', () => { for (let h = 0; h < G.first - 40; h += 0.2) expect(Math.abs(seaAt(h))).toBeLessThanOrEqual(TIDE.height + 1e-9); });
it('the_lowest_water_of_a_great_tide_comes_in_daylight', () => { for (let n = 0; n < 20; n++) { const noon = G.first + n * G.every, c = noon - greatTide(noon); expect(Math.abs(c - noon)).toBeLessThanOrEqual(TIDE.period / 2 + 1e-9); expect(seaAt(c)).toBeCloseTo(-G.low, 5); } });
it('a_great_tide_is_told_lays_the_bottom_bare_and_leaves_cargo', () => {
  const { w } = world(G.first - 34), said = run(w, 24 + 34 - 24 + 1), lowest = w.hour - greatTide(w.hour); expect(said).toContain('soon');
  w.hour = lowest - G.out - 0.5; expect(run(w, 1)).toContain('out'); const lain = [...w.objs.values()].filter((o) => o.k === 'wash' && o.on && /* what each tide leaves in the cave */ !o.n); expect(lain.length).toBeGreaterThan(8); for (const o of lain) { expect(w.land.at(o.x, o.z)).toBeLessThan(-0.4); expect(o.bag!.some(Boolean)).toBe(true); }
  expect(run(w, 6)).toContain('back'); expect([...w.objs.values()].some((o) => o.k === 'wash' && o.on && !o.n)).toBe(false); const had = w.objs.size; w.objs.clear(); expect(had).toBeGreaterThan(0);
  expect(run(w, 14)).toContain('cargo'); const p = w.here()[0]!, near = [...w.objs.values()].filter((o) => o.k === 'wash' && o.v === 'crate' && Math.hypot(o.x - p.x, o.z - p.z) < TIDE.cargo.near + 10); expect(near.length).toBeGreaterThanOrEqual(TIDE.cargo.great - 1);
});
it('the_sea_puts_out_a_fire_it_covers', () => { const { w } = world(9.3), s = w.land.shore.map((q) => ({ q, y: w.land.at(q.x, q.z) }))[0]!.q, a = Math.atan2(s.x, s.z), o = w.put({ k: 'fire', x: s.x + Math.sin(a) * 60, z: s.z + Math.cos(a) * 60, ry: 0, lit: true, fuel: 5 }), dry = w.put({ k: 'fire', x: w.land.start.x, z: w.land.start.z, ry: 0, lit: true, fuel: 5 }); w.tick(0.1); expect(o.lit).toBe(false); expect(dry.lit).toBe(true); });
it('nobody_sails_here_before_the_lamp_is_lit', () => {
  const { w } = world(24 * 9 + 8); w.trader.next = 0; ferry(w); expect(w.trader.here).toBe(false); const s = w.put({ k: 'signal', x: 0, z: 0, ry: 0 }); w.trader.next = 1e9; w.flare(s); expect(w.trader.next).toBe(1e9);
  w.trader.next = 0; w.tale.lit = w.hour; ferry(w); expect(w.trader.here).toBe(false); w.hour += TRADER.first; ferry(w); expect(w.trader.here).toBe(true);
});
it('the_turn_of_the_tide_is_told_as_the_sea_moves', () => { for (let h = 0.3; h < TIDE.period * 3; h += 0.7) { const { rising, left } = tideTurn(h), up = (t: number) => seaAt(t + 0.01) > seaAt(t - 0.01); expect(left).toBeGreaterThan(0); expect(left).toBeLessThanOrEqual(TIDE.period / 2 + 1e-9); expect(up(h), String(h)).toBe(rising); expect(up(h + left - 0.05)).toBe(rising); expect(up(h + left + 0.05)).toBe(!rising); } });
