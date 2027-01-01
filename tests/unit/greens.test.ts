import { expect, it } from 'vitest';
import { DOG, ITEMS, PROPS, SWAPS, WORTH } from '../../src/sim/data.ts';
import { Land, type PropAt } from '../../src/sim/land.ts';
import { World } from '../../src/sim/sim.ts';
import { rng } from '../../src/sim/rng.ts';
import { inSeason, seasonAt } from '../../src/sim/weather.ts';
import { ABOUT } from '../../src/client/about.ts';
import { drawn } from '../../src/client/icons.ts';
import { BREWS, MIXES } from '../../src/sim/mix.ts';
import { WEIGHED } from '../../src/client/book.ts';

const NEW = ['naeng', 'dallae', 'deodeok', 'deodeok_c', 'namul', 'insam', 'sam', 'sam_old', 'seed_s'];
const hourOf = (k: string) => { for (let h = 12; h < 24 * 60; h += 24) if (seasonAt(h).k === k) return h + 48; throw Error(k); };
const all = (land: Land) => { const out: PropAt[] = []; for (let x = -24; x < 24; x++) for (let z = -24; z < 24; z++) out.push(...land.props(x, z)); return out; };
const world = (season: string) => { const w = new World(7, 'easy', rng(3)), p = w.join('samsamsam1', '삼돌'); w.hour = hourOf(season); w.nextEvent = 1e9; w.mobs.clear(); return { w, p }; };
const sams = all(new Land(7)).filter((q) => q.kind === 'sam');
const dig = (w: World, p: ReturnType<World['join']>, at: PropAt) => { p.x = at.x + 0.6; p.z = at.z; w.act(p.id, { c: 'prop', id: at.id }); for (let i = 0; i < 200; i++) { p.x = at.x + 0.6; p.z = at.z; w.tick(0.1); } };

it('test_wild_ginseng_stands_in_few_steep_high_places_and_the_rest_in_plenty', () => {
  for (const seed of [1, 99, 4242]) { const land = new Land(seed), n = all(land).reduce<Record<string, number>>((s, q) => { s[q.kind] = (s[q.kind] ?? 0) + 1; if (q.kind === 'sam') expect(land.at(q.x, q.z)).toBeGreaterThan(30); return s; }, {}); expect(n.sam, String(seed)).toBeGreaterThan(2); expect(n.sam).toBeLessThan(20); for (const k of ['naeng', 'dallae', 'deodeok']) expect(n[k], k).toBeGreaterThan(60); }
});
it('test_what_takes_the_place_of_another_plant_blocks_nobody', () => { for (const s of SWAPS) expect(PROPS[s.to]!.r).toBeLessThanOrEqual(PROPS[s.of]!.r); });
it('test_greens_show_only_in_their_season', () => { const at = (k: string) => ['spring', 'summer', 'autumn', 'winter'].filter((s) => inSeason(k, hourOf(s))); expect(at('naeng')).toEqual(['spring']); expect(at('dallae')).toEqual(['spring', 'autumn']); expect(at('sam')).toEqual(['spring', 'summer', 'autumn']); expect(at('herb').length).toBe(4); });
it('test_wild_ginseng_is_dug_one_at_a_time_and_everybody_hears', () => {
  const { w, p } = world('summer'), heard: string[] = []; const emit = w.emit.bind(w); w.emit = (to, e) => { if (to === null) heard.push(String(e.e)); emit(to, e); }; dig(w, p, sams[0]!);
  expect(heard).toContain('simbatta'); expect(p.bag.filter((s) => s && /^sam/.test(s.k)).reduce((n, s) => n + s!.n, 0)).toBe(1); expect(w.gone.has(sams[0]!.id)).toBe(true);
});
it('test_nothing_is_dug_out_of_season', () => { const { w, p } = world('winter'); dig(w, p, sams[0]!); expect(p.bag.some((s) => s && /^sam/.test(s.k))).toBe(false); expect(w.gone.has(sams[0]!.id)).toBe(false); });
it('test_the_dog_leads_near_wild_ginseng_but_not_to_it', () => {
  const { w, p } = world('summer'), at = sams[0]!; w.dog.friend = p.id; w.dog.full = DOG.full; p.x = w.dog.x = at.x + 25; p.z = w.dog.z = at.z;
  for (let i = 0; i < 100 && !w.dog.trail; i++) { w.mobs.clear(); w.tick(0.1); } const t = w.dog.trail; expect(t?.k).toBe('sam'); const d = Math.hypot(t!.x - at.x, t!.z - at.z); expect(d).toBeGreaterThan(5); expect(d).toBeLessThan(DOG.root.off + 1);
});
it('test_every_new_thing_has_a_price_a_picture_and_words', () => { for (const k of NEW) { expect(ITEMS[k], k).toBeTruthy(); expect(WORTH[k], k).toBeGreaterThan(0); expect(ABOUT[k], k).toBeTruthy(); expect(drawn(k), k).toBe(true); } });
it('test_the_page_of_every_mixture_has_its_bars', () => { for (const m of Object.keys(MIXES)) expect(WEIGHED[m]?.length, m).toBeGreaterThan(0); });
it('test_greens_make_soup_tea_and_dressed_dishes', () => { const names = Object.keys(BREWS).filter((k) => /^(soup|tea|namul)-/.test(k)).map((k) => ITEMS[k]!.name); for (const n of ['냉이 된장국', '인삼차', '매콤한 달래무침']) expect(names.some((q) => q === n), n).toBe(true); });
