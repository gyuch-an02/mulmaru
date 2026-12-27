import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { make } from '../../src/sim/bag.ts';
import { BUILDS, ITEMS, MOVE } from '../../src/sim/data.ts';
import { World, pace } from '../../src/sim/sim.ts';

it('shoes_quicken_the_step_on_land_but_not_in_deep_water', () => {
  const p = new World(4, 'story').join('a', '하나'); p.bag.fill(null); const bare = { ...p, wear: {} };
  for (const k of ['boots', 'fur_boots']) { const shod = { ...p, wear: { feet: make(k, 1, 0) } }, more = 1 + ITEMS[k]!.wear!.speed!; for (const run of [false, true]) expect(pace(shod, run, 0)).toBeCloseTo(pace(bare, run, 0) * more); expect(pace(shod, false, 2)).toBeCloseTo(MOVE.swim); }
});
it('no_mark_drawn_for_the_screen_takes_the_name_of_a_thing_with_a_drawing_of_its_own', () => {
  const s = readFileSync('src/client/icons.ts', 'utf8'), at = s.indexOf('const CHART'), marks = [...s.slice(at, s.indexOf('ALARM = new Set')).matchAll(/^ {2}(\w+): \[/gm)].map((m) => m[1]!);
  expect(marks.length).toBeGreaterThan(15); expect(marks.filter((k) => ITEMS[k] || BUILDS[k])).toEqual([]);
});
