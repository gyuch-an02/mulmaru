import { describe, expect, it } from 'vitest';
import { charcoal, outlines, type Frame } from '../../src/client/gfx/charcoal.ts';
import { filling } from '../../src/client/words.ts';
import { Journal, SKETCH, stand } from '../../src/client/journal.ts';

/** A dark figure on pale sand, with a fire beside it if asked. */
const scene = (fire = false): Frame => { const w = 240, h = 135, n = w * h, f: Frame = { w, h, rgb: new Uint8Array(n * 4).fill(150), far: new Float32Array(n).fill(9), who: new Float32Array(n), soil: new Float32Array(n).fill(9), tan: 0.25, tall: 0, seed: 5 }; const paint = (x0: number, x1: number, y0: number, y1: number, c: number[], who: boolean) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w + x; f.rgb.set(c, i * 4); if (who) { f.who[i] = 7; f.far[i] = 7; f.soil[i] = 9; } } }; paint(100, 120, 40, 80, [225, 220, 210], true); paint(100, 120, 80, 110, [40, 40, 50], true); if (fire) paint(150, 170, 70, 100, [255, 220, 120], false); return f; };
const mean = (o: Uint8ClampedArray, x0: number, x1: number, y0: number, y1: number) => { let s = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += o[(y * 240 + x) * 4 + 1]!; return s / (x1 - x0) / (y1 - y0); };

describe('the charcoal drawing', () => {
  it('leaves_light_clothes_as_paper_and_presses_dark_ones_black', () => { const o = charcoal(scene()); expect(mean(o, 104, 116, 46, 74)).toBeGreaterThan(mean(o, 104, 116, 84, 106) + 70); });
  it('leaves_the_paper_bare_where_a_fire_burns', () => { expect(mean(charcoal(scene(true)), 154, 166, 76, 94)).toBeGreaterThan(mean(charcoal(scene()), 154, 166, 76, 94)); });
  it('draws_the_same_picture_twice', () => { expect(charcoal(scene())).toEqual(charcoal(scene())); });
  it('draws_a_view_with_nobody_in_it', () => { const f = scene(); f.who.fill(0); const o = charcoal(f); expect(o.every((v) => Number.isFinite(v))).toBe(true); expect(mean(o, 0, 240, 0, 135)).toBeGreaterThan(120); });
  it('walks_round_a_shape_and_its_hole', () => { const m = new Uint8Array(49); for (let y = 1; y < 6; y++) for (let x = 1; x < 6; x++) m[y * 7 + x] = 1; expect(outlines(m, 7, 7).map((l) => l.length)).toEqual([20]); m[3 * 7 + 3] = 0; expect(outlines(m, 7, 7).map((l) => l.length).sort((a, b) => a - b)).toEqual([4, 20]); });
});
describe('the dials while one eats', () => { it('fill_with_the_bites_and_never_fall_or_run_over', () => { expect(filling(40, 40, 38, 0.5)).toBe(59); expect(filling(78, 40, 38, 1)).toBe(78); expect(filling(40, 40, -10, 1)).toBe(40); expect(filling(90, 90, 38, 1)).toBe(100); }); });
describe('a page of the journal', () => {
  it('keeps_the_better_moment_even_while_it_is_being_drawn', async () => { const j = new Journal('x', () => {}), n = 700, shot = { w: 35, h: 20, rgb: new Uint8Array(n * 4), far: new Float32Array(n).fill(5), who: new Float32Array(n).fill(5), soil: new Float32Array(n), tan: 0.25, tall: 0 }; let dry = (_: Blob) => {}; (j as unknown as { draw: () => Promise<Blob> }).draw = () => new Promise((ok) => { dry = ok; }); const take = () => Promise.resolve(shot), t1 = (j.moment(0, 3, 5, '좋은 순간', 0), j.tick(1, take)); await new Promise((r) => setTimeout(r)); j.moment(2, 3, 1, '덜한 순간', 0); dry(new Blob()); await t1; await j.tick(5, take); expect(j.of(3)).toMatchObject({ line: '좋은 순간', rank: 5 }); });
  it('waits_for_a_free_view_and_gives_up_in_the_end', async () => { const j = new Journal('x', () => {}); let asked = 0; j.moment(0, 1, 5, '가려진 순간', 0); for (let t = 0; t < 30; t++) await j.tick(t, () => { asked++; return null; }); expect(j.of(1)).toBeUndefined(); expect(asked).toBeGreaterThan(3); expect(asked).toBeLessThan(12); });
});
describe('where a picture is taken from', () => {
  const me = { x: 0, y: 5, z: 0, ry: 0 }, flat = { at: () => 5, propsNear: () => [] }, free = { has: () => false };
  it('stands_in_front_and_takes_a_friend_in', () => { const [one] = stand(flat, me, [me], free), [two] = stand(flat, me, [me, { ...me, x: 5 }], free); expect(one!.eye[2]).toBeGreaterThan(3); expect(Math.hypot(two!.eye[0] - 2.5, two!.eye[2])).toBeGreaterThan(Math.hypot(one!.eye[0], one!.eye[2])); });
  it('never_looks_through_a_hill_or_a_tree', () => { const hill = { at: (_: number, z: number) => (z > 2 ? 12 : 5), propsNear: () => [] }, views = stand(hill, me, [me], free); expect(views.length).toBeLessThan(SKETCH.from.length); expect(views.every((v) => v.eye[2] <= 2.5)).toBe(true); const open = stand(flat, me, [me], free), wall = stand(flat, me, [me], free, [{ x: open[0]!.eye[0] / 2, z: open[0]!.eye[2] / 2, r: 0.6 }]); expect(wall[0]!.eye).not.toEqual(open[0]!.eye); });
});
