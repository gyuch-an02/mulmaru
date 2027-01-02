import { beforeEach, expect, it, vi } from 'vitest';
import { beenIn, forget, isles, keepAlone, keepRoom, newKey } from '../../src/net/isles.ts';
import { sunAt } from '../../src/sim/weather.ts';
import { World } from '../../src/sim/sim.ts';

let kept: Map<string, string>;
beforeEach(() => { kept = new Map(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k), key: (n: number) => [...kept.keys()][n] ?? null, get length() { return kept.size; } }); });
const world = (seed: number, day: number) => { const w = new World(seed, 'easy'); w.hour = (day - 1) * 24 + 8; return w.save(); };

it('the_one_island_of_older_versions_is_still_there_beside_new_ones', () => {
  kept.set('mulmaru.save', world(5, 12)); const key = newKey(1000); keepAlone(key, world(6, 3), 1000); expect(newKey(1000)).not.toBe(key);
  expect(isles().map((i) => [i.key, i.day, i.seed])).toEqual([[key, 3, 6], ['mulmaru.save', 12, 5]]); expect(World.load(kept.get(key)!).seed).toBe(6);
});
it('a_room_known_only_by_its_code_from_older_versions_is_listed', () => { kept.set('mulmaru.rooms', '["GHJK"]'); expect(isles()).toMatchObject([{ code: 'GHJK', day: 0, mine: true, here: false }]); });
it('what_the_host_says_wins_over_what_was_remembered', () => {
  keepRoom('GHJK', { day: 2, diff: 'easy', at: 5, with: ['하늘'], host: 'far.example:1' }); keepRoom('GHJK'); const [i] = isles([{ code: 'GHJK', day: 4, diff: 'easy', at: 9, with: ['하늘', '노을'], mine: false }]);
  expect(i).toMatchObject({ day: 4, here: true, mine: false, with: ['하늘', '노을'], host: 'far.example:1' }); expect(isles()).toHaveLength(1);
});
it('forgetting_one_island_leaves_the_others', () => { keepAlone('mulmaru.save.a', world(1, 1), 1); keepAlone('mulmaru.save.b', world(2, 1), 2); keepRoom('GHJK', { at: 3 }); keepRoom('BCDF', { at: 4 }); forget({ key: 'mulmaru.save.a' } as never); forget({ code: 'GHJK' } as never); expect(isles().map((i) => i.key ?? i.code)).toEqual(['BCDF', 'mulmaru.save.b']); expect(kept.has('mulmaru.room.GHJK')).toBe(false); });
it('only_the_last_twenty_rooms_are_remembered', () => { for (let n = 0; n < 25; n++) keepRoom(`R${n}`, { at: n }); expect(beenIn()).toHaveLength(20); expect(kept.has('mulmaru.room.R0')).toBe(false); expect(beenIn().at(-1)).toBe('R24'); });
it('a_broken_island_does_not_hide_the_others', () => { kept.set('mulmaru.save', '{oops'); keepRoom('GHJK', { at: 1 }); const log = vi.spyOn(console, 'error').mockImplementation(() => {}); /* and is not hidden itself: its reason stands in the list */ expect(isles().map((i) => [i.code, !!i.broken])).toEqual([['GHJK', false], [undefined, true]]); log.mockRestore(); });
it.each([[5.6, true, 0], [12.8, true, 0.5], [20, false, 0], [0.8, false, 0.5], [77, false, 0.9375]])('the_sun_or_moon_at_%s', (hour, day, at) => { const s = sunAt(hour); expect(s.day).toBe(day); expect(s.at).toBeCloseTo(at, 5); });
