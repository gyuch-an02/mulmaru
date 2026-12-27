import { expect, it } from 'vitest';
import { make } from '../../src/sim/bag.ts';
import { World } from '../../src/sim/sim.ts';

const run = (w: World, s: number) => { for (let i = 0; i < s * 20; i++) w.tick(0.05); };
it('a_knife_takes_the_beard_off_and_it_grows_again_from_that_day_and_is_saved', () => {
  let w = new World(4, 'story'), p = w.join('a', '하나', { look: { sex: 'm', beard: 'full' } }); const beard = () => w.lookOf(p).beard; p.bag[0] = make('knife', 1, 0); p.bag[1] = make('stick', 1, 0);
  w.act(p.id, { c: 'shave', i: 1 }); run(w, 5); expect(beard()).not.toBe('none');
  w.act(p.id, { c: 'shave', i: 0 }); run(w, 2); expect(beard()).not.toBe('none'); run(w, 3); expect(beard()).toBe('none'); expect(p.bag[0]!.d).toBeLessThan(1);
  w = World.load(w.save()); p = [...w.players.values()][0]!; const at = p.shaved!; expect(beard()).toBe('none'); for (const [d, k] of [[1, 'none'], [2, 'stubble'], [5, 'short'], [12, 'full']] as const) { w.hour = at + d * 24 + 0.1; expect(beard()).toBe(k); }
  p.look = { ...p.look, natural: false }; expect(beard()).toBe('none');
});
