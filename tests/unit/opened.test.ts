// The book opens one page at a time: by what has been seen, and by what there is a use for.
import { describe, expect, it } from 'vitest';
import { World } from '../../src/sim/sim.ts';
import { AFTER, BUILDS, ITEMS, MOBS, NEW_KIT, RECIPES } from '../../src/sim/data.ts';
import { holds, makes, opened, WAYS, type Knows } from '../../src/sim/opened.ts';
import { MIXES } from '../../src/sim/mix.ts';

const KIT = NEW_KIT.map(([k]) => k), FIRST = [...KIT, 'stick', 'stone', 'fibre'], of = (seen: string[], more: Partial<Knows> = {}) => opened({ seen: new Set(seen), ...more });
const names = (l: Set<string>) => new Set([...l].map((w) => (w[0] === 'b' ? w : makes(w))));

describe('opened', () => {
  it('the_first_three_things_open_what_the_first_day_asks_for_and_little_else', () => {
    const l = names(of(FIRST)); for (const k of ['rope', 'axe', 'drill', 'bfire', 'bleanto']) expect(l.has(k), k).toBe(true);
    for (const k of ['lantern', 'bjangdok', 'bpaddy', 'bfurnace', 'bhut', 'bbench', 'btrough', 'saddle', 'arrow']) expect(l.has(k), k).toBe(false);
    expect(l.size).toBeLessThan(20);
  });
  it('a_jar_stand_waits_for_a_jar_or_for_something_that_ferments', () => {
    const earth = [...FIRST, 'clay', 'water', 'charcoal']; expect(of(earth).has('bjangdok')).toBe(false);
    for (const k of ['jar2', 'kimchi_r', 'jang_r']) expect(of([...earth, k]).has('bjangdok'), k).toBe(true);
  });
  it('logs_lead_to_planks_and_planks_to_the_bench', () => {
    const wood = [...FIRST, 'rope', 'axe', 'log']; expect(names(of([...FIRST, 'log'])).has('plank')).toBe(true); expect(of([...FIRST, 'log']).has('bbench')).toBe(false); expect(of(wood).has('bbench')).toBe(true);
  });
  it('a_lean_to_shows_the_house_and_what_a_friend_built_is_known_to_all', () => { expect(of(KIT, { stood: new Set(['leanto']) }).has('bhut')).toBe(true); expect(of(KIT, { stood: new Set(['bench']) }).has('bbench')).toBe(true); });
  it('every_word_of_what_comes_first_is_a_real_thing', () => {
    for (const [k, l] of Object.entries(AFTER)) { expect(k.startsWith('b:') ? BUILDS[k.slice(2)] : ITEMS[k], k).toBeTruthy(); for (const w of l) if (w[0] === '#' || w[0] === '@') expect(() => holds(w, { seen: new Set() }), w).not.toThrow(); else expect(w.startsWith('b:') ? BUILDS[w.slice(2)] : ITEMS[w] ?? MIXES[w], `${k} ${w}`).toBeTruthy(); }
  });
  it('nothing_waits_for_itself', () => {
    // From raw things alone and every creature met, making and building all that is open leads to all there is.
    const made = new Set(RECIPES.map((r) => r.out)), seen = new Set(Object.keys(ITEMS).filter((k) => !made.has(k) && !k.includes('-'))), stood = new Set<string>(), met = Object.fromEntries(Object.keys(MOBS).map((k) => [k, 1])); let n = -1, l = new Set<string>();
    while (l.size > n) { n = l.size; l = opened({ seen, stood, met }); for (const w of l) if (w[0] === 'b') stood.add(makes(w)); else seen.add(makes(w)); }
    expect(WAYS.filter((w) => !l.has(w)).map(makes)).toEqual([]);
  });
  it('knowing_more_never_closes_a_page', () => { let was = new Set<string>(); const seen: string[] = []; for (const k of Object.keys(ITEMS).filter((q) => !q.includes('-'))) { seen.push(k); const now = of(seen); for (const w of was) expect(now.has(w), `${w} ${k}`).toBe(true); was = now; } });
  it('an_older_camp_keeps_what_it_showed_and_a_new_one_remembers_what_stood', () => {
    const w = new World(7, 'normal', () => 0.5), p = w.join('a', '하나'); p.seen = [...FIRST]; const old = JSON.parse(w.save()); delete old.built; const o = World.load(JSON.stringify(old)), h = o.hello(p.id);
    expect(h.before).toEqual(FIRST); const l = opened({ seen: new Set(h.known), before: h.before }); for (const k of ['bjangdok', 'bpaddy', 'bfurnace']) expect(l.has(k), k).toBe(true);
    const again = World.load(o.save()); expect(again.hello(p.id).before).toEqual(FIRST);
    const q = w.put({ k: 'leanto', x: p.x, z: p.z, ry: 0, by: p.id }); w.objs.delete(q.id); const s = World.load(w.save()).hello(p.id); expect(s.built).toContain('leanto'); expect(s.before).toBeUndefined();
  });
});
