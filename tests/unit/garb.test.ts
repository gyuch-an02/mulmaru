import { expect, it } from 'vitest';
import { garb, dyeOf, only } from '../../src/client/gfx/garb.ts';
import { make } from '../../src/sim/bag.ts';
import { DRYING, ITEMS, PERSIMMON, RECIPES } from '../../src/sim/data.ts';
import { landOf } from '../../src/sim/land.ts';
import { BREWS } from '../../src/sim/mix.ts';
import { World, pace } from '../../src/sim/sim.ts';

it('snowshoes_quicken_only_on_snow', () => {
  const p = new World(4, 'story').join('a', '하나'); p.bag.fill(null); const bare = { ...p, wear: {} }, shod = { ...p, wear: { feet: make('seolpi', 1, 0) } };
  expect(pace(shod, false, 0)).toBeCloseTo(pace(bare, false, 0)); expect(pace({ ...shod, snow: true }, false, 0)).toBeCloseTo(pace({ ...bare, snow: true }, false, 0) * (1 + ITEMS.seolpi!.wear!.snow!));
});
it('straw_shoes_are_woven_of_grass_alone', () => { expect(RECIPES.find((r) => r.out === 'jipsin')!.in).toEqual({ fibre: 14 }); });
it('cloth_steeped_in_persimmon_juice_browns_on_the_rack', () => { expect(DRYING.gal_r!.to).toBe('gal'); expect(Object.keys(BREWS).some((k) => k.startsWith('sweater-gal'))).toBe(true); });
it('persimmons_stand_where_another_tree_stood', () => {
  const now = landOf(7), old = landOf(7, 2), kinds = new Map<string, string>(); let n = 0; for (let x = -700; x <= 700; x += 100) for (let z = -700; z <= 700; z += 100) { for (const o of now.propsNear(x, z, 75)) if (o.kind === 'persimmon' && !kinds.has(o.id)) { kinds.set(o.id, o.kind); n++; } for (const o of old.propsNear(x, z, 75)) expect(o.kind).not.toBe('persimmon'); }
  expect(n).toBeGreaterThan(10); expect(Object.keys(PERSIMMON)).toEqual(['birch', 'apple']);
});
it('every_garment_that_can_be_made_has_colours_and_a_shape_or_an_old_one', () => {
  for (const k of [...Object.keys(ITEMS), ...Object.keys(BREWS)]) if (ITEMS[k]?.wear) for (const part of garb(only(k))) for (const c of dyeOf(part, only(k)).cols) expect(c, `${k} ${part}`).toMatch(/^#[0-9a-f]{6}$/);
  expect([...garb(only('coat'))]).toEqual(['durumagi']); expect([...garb(only('fur_coat'))]).toEqual(['durumagi', 'durumagi_fur']); expect([...garb(only('jipsin'))]).toEqual(['jipsin']); expect(garb({ body: 'coat', head: '', under: 'sweater' }).has('jeogori')).toBe(false);
});
