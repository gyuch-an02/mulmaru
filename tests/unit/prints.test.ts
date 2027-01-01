import { describe, expect, it } from 'vitest';
import { MOBS } from '../../src/sim/data.ts';
import { outline, pressed, TRACK, Trail, TREADS, type Walker } from '../../src/client/gfx/prints.ts';

const soft = (on: 0 | 1 | 2) => () => on, stroll = (t: Trail, kind: string, on: 0 | 1 | 2, metres = 10) => { for (let i = 0; i <= metres * 20; i++) t.walk([{ id: 'a', kind, x: 0, z: i / 20, ry: 0 }], soft(on)); };

describe('footprints', () => {
  it('every_beast_has_feet_of_its_own_but_a_snake', () => { for (const k of Object.keys(MOBS)) if (k === 'snake' || k === 'imugi') expect(TREADS[k], k).toBeUndefined(); else expect(TREADS[k], k).toBeDefined(); });
  it('a_boot_is_pressed_in_at_heel_and_toe_with_a_raised_edge_and_flat_ground_around', () => {
    expect(pressed('boot', 0, 0.15)[0]).toBeGreaterThan(0.6); expect(pressed('boot', 0, -0.25)[0]).toBeGreaterThan(0.6); expect(pressed('boot', 0.45, 0)).toEqual([0, expect.closeTo(0, 3)]);
    let v = 0; while (outline('boot', 0, v) < 0.03) v += 0.005; expect(pressed('boot', 0, v)[1]).toBeGreaterThan(0.6);
  });
  it('left_and_right_feet_take_turns_on_either_side', () => { const t = new Trail(), step = (n: number, side: number): Walker => ({ id: 'me', kind: 'person', x: 0, z: n * 0.8, ry: 0, foot: { n, side, ahead: 0.3 } }); for (let n = 0; n < 7; n++) for (let i = 0; i < 3; i++) t.walk([step(n, n % 2 ? -1 : 1)], soft(1)); expect(t.prints).toHaveLength(6); t.prints.forEach((p, i) => { expect(Math.sign(p.x)).toBe(i % 2 ? 1 : -1); expect(p.flip).toBe(Math.sign(p.x)); }); });
  it('rock_and_floors_take_none_and_snow_keeps_them_longer_than_earth', () => { const rock = new Trail(), soil = new Trail(), snow = new Trail(); stroll(rock, 'wolf', 0); stroll(soil, 'wolf', 1); stroll(snow, 'wolf', 2); expect(rock.prints).toHaveLength(0); expect(soil.prints.length).toBeGreaterThan(20); expect(snow.prints[0]!.left).toBeCloseTo(soil.prints[0]!.left * TRACK.snow); });
  it('rain_washes_them_away_sooner', () => { const dry = new Trail(), wet = new Trail(); stroll(dry, 'deer', 1); stroll(wet, 'deer', 1); dry.age(40, 0); wet.age(40, 1); expect(dry.prints.length).toBeGreaterThan(0); expect(wet.prints).toHaveLength(0); });
  it('a_leap_across_the_island_leaves_no_print_and_the_oldest_give_way', () => { const t = new Trail(); t.walk([{ id: 'a', kind: 'bear', x: 0, z: 0, ry: 0 }], soft(1)); t.walk([{ id: 'a', kind: 'bear', x: 90, z: 0, ry: 0 }], soft(1)); expect(t.prints).toHaveLength(0); stroll(t, 'rabbit', 2, 400); expect(t.prints.length).toBeLessThanOrEqual(TRACK.most); });
});
