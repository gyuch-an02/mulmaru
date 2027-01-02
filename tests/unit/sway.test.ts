// Long hair hangs as it was combed, flies behind a runner, leans with the wind and never goes into the back or stretches.
import { expect, test } from 'vitest';
import * as THREE from 'three';
import { BODY, Locks, type Joint } from '../../src/client/gfx/sway.ts';

const BACK: Joint[] = [[0, 1.5, -0.09, 0.4], [0, 1.43, -0.11, 1], [0, 1.36, -0.12, 1], [0, 1.29, -0.13, 1], [0, 1.22, -0.135, 1]], CALM = new THREE.Vector3();
/** Runs the lock for some seconds: speed along z, wind, and bounces as high as a runner's. */
function play(l: Locks, secs: number, speed: number, wind = CALM, from = 0, bob = 0, fps = 60) { let z = from; const m = new THREE.Matrix4(); for (let i = 0; i < secs * fps; i++) { z += speed / fps; m.makeTranslation(0, bob * Math.cos(i / fps * 31), z); l.step(m, m, wind, 1 / fps); } return z; }
const tip = (l: Locks, z = 0) => { const p = l.at[0]![4]!; return [p.x, p.y, p.z - z] as const; };

test('sway_still_air_keeps_the_hair_as_it_was_combed', () => { const l = new Locks([BACK]); play(l, 2, 0); const [x, y, z] = tip(l); expect(Math.hypot(x, y - 1.22, z + 0.135)).toBeLessThan(0.002); });
test('sway_hair_down_the_back_slides_over_it_and_never_hangs_off_it', () => {
  for (const [speed, wind, bob] of [[6, 0, 0], [6, 0, 0.03], [0, 8, 0], [0, -8, 0]] as const) { const l = new Locks([BACK]); let z = 0; const m = new THREE.Matrix4(), air = new THREE.Vector3(wind, 0, -Math.abs(wind) / 2);
    for (let i = 0; i < 240; i++) { z += speed / 60; m.makeTranslation(0, bob * Math.cos(i / 60 * 31), z); l.step(m, m, air, 1 / 60); for (let k = 1; k < 5; k++) { const p = l.at[0]![k]!; expect(p.z - z).toBeGreaterThan(BACK[k]![2] - 0.035); } } }
});
test('sway_wind_from_the_side_carries_the_end_along', () => { const l = new Locks([BACK]); play(l, 3, 0, new THREE.Vector3(7, 0, 0)); expect(tip(l)[0]).toBeGreaterThan(0.05); });
test('sway_a_storm_from_any_side_never_blows_it_into_the_body', () => {
  const deep = (x: number, y: number, z: number, [c, h]: (typeof BODY)[number]) => Math.hypot((x - c[0]) / h[0], (y - c[1]) / h[1], (z - c[2]) / h[2]), m = new THREE.Matrix4(); let worst = 1;
  for (let d = 0; d < 8; d++) { const l = new Locks([BACK]), wind = new THREE.Vector3(Math.sin(d * Math.PI / 4) * 8, 0, Math.cos(d * Math.PI / 4) * 8);
    for (let i = 0; i < 240; i++) { l.step(m, m, wind, 1 / 60); l.at[0]!.forEach((p, k) => { const [x, y, z] = BACK[k]!; for (const b of BODY) worst = Math.min(worst, deep(p.x, p.y, p.z, b) / Math.min(1, deep(x, y, z, b))); }); } }
  expect(worst).toBeGreaterThan(0.9);
});
test('sway_hair_keeps_its_length_and_settles_after_a_stop', () => { const l = new Locks([BACK]), at = play(l, 2, 6); play(l, 0.2, 0, CALM, at); for (let k = 1; k < 5; k++) expect(l.at[0]![k]!.distanceTo(l.at[0]![k - 1]!)).toBeCloseTo(Math.hypot(BACK[k]![1] - BACK[k - 1]![1], BACK[k]![2] - BACK[k - 1]![2]), 4); play(l, 3, 0, CALM, at); expect(Math.abs(tip(l, at)[2] + 0.135)).toBeLessThan(0.01); });
test('sway_a_sudden_stop_never_folds_a_tail_up', () => {
  const TAIL: Joint[] = [[0, 1.7, -0.14, 0], [0, 1.62, -0.145, 0], [0, 1.54, -0.15, 0], [0, 1.46, -0.15, 0.3], [0, 1.38, -0.15, 1]], l = new Locks([TAIL]), m = new THREE.Matrix4(); let z = play(l, 2, 6), y = 0;
  for (let i = 0; i < 60; i++) { const v = Math.max(0, 6 - i * 0.5); z += v / 60; y = Math.min(0.12, y + 0.02); m.makeTranslation(0, y, z); l.step(m, m, CALM, 1 / 60); for (let k = 1; k < 5; k++) expect(l.at[0]![k]!.y).toBeLessThan(l.at[0]![k - 1]!.y); }
});
test('sway_a_slow_picture_rate_gives_the_same_hair', () => { const a = new Locks([BACK]), b = new Locks([BACK]), za = play(a, 3, 5, CALM, 0, 0, 120), zb = play(b, 3, 5, CALM, 0, 0, 24); expect(Math.abs(tip(a, za)[2] - tip(b, zb)[2])).toBeLessThan(0.05); });
test('sway_a_leap_to_another_place_starts_anew', () => { const l = new Locks([BACK]); play(l, 1, 6); play(l, 1 / 60, 0, CALM, 400); expect(Math.abs(tip(l, 400)[2] + 0.135)).toBeLessThan(0.01); });
test('sway_a_tail_bends_in_one_bow_and_never_in_a_zigzag', () => {
  const TAIL: Joint[] = [[0, 1.7, -0.14, 0], [0, 1.62, -0.145, 0], [0, 1.54, -0.15, 0], [0, 1.46, -0.15, 0], [0, 1.38, -0.15, 0]], l = new Locks([TAIL]), m = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(); let z = 0, worst = 0;
  for (let i = 0; i < 180; i++) { z += (i > 30 && i < 110 ? 6 : 0) / 60; m.makeTranslation(0, 0.03 * Math.cos(i / 60 * 31), z); l.step(m, m, CALM, 1 / 60); const P = l.at[0]!; for (let k = 2; k < 5; k++) worst = Math.max(worst, a.subVectors(P[k]!, P[k - 1]!).angleTo(b.subVectors(P[k - 1]!, P[k - 2]!))); }
  expect(worst).toBeLessThan(0.4);
});
