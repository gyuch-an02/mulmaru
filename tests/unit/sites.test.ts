// Buildings of picked materials: what goes in, what it does, and how a shelter grows where it stands.
import { beforeEach, describe, expect, it } from 'vitest';
import { BUILDS, ITEMS, SECONDS_PER_HOUR } from '../../src/sim/data.ts';
import { count, make } from '../../src/sim/bag.ts';
import { World, type Obj, type Player } from '../../src/sim/sim.ts';
import { called, fits, grown, HEARTH, looks, needs, partsOf, read, SITES, swap, worth } from '../../src/sim/sites.ts';
import { outOf } from '../../src/sim/walk.ts';
import { usualSite } from '../../src/client/sitepage.ts';

let w: World, p: Player, flat: { x: number; z: number };
const run = (s: number) => { for (let i = 0; i < s * 10; i++) w.tick(0.1); }, give = (o: Record<string, number>) => { for (const [k, n] of Object.entries(o)) { let left = n; while (left > 0) { const i = p.bag.findIndex((s) => !s), q = Math.min(left, ITEMS[k]!.stack); p.bag[i] = make(k, q, w.hour); left -= q; } } };
const calm = (k: Partial<{ rain: number; wind: number; chill: number }>) => { Object.defineProperty(w, 'sky', { configurable: true, get: () => ({ rain: 0, wind: 0, cloud: 0, fog: 0, chill: 0, kind: 'clear', ...k }), set: () => {} }); };
beforeEach(() => {
  w = new World(7, 'normal'); p = w.join('a', '하나'); p.bag.fill(null); const at = [...Array(4000)].map((_, i) => ({ x: p.x + Math.cos(i) * (5 + i / 12), z: p.z + Math.sin(i) * (5 + i / 12) })).find((q) => w.canBuild('hut', q.x, q.z)); flat = at!; p.x = flat.x; p.z = flat.z + 0.3;
});
const stand = (k: string, of?: string[]): Obj => w.put({ k, ...flat, ry: 0, by: p.id, ...(of && { of }) }), ask = (o: Obj, m: object) => { w.act(p.id, { c: 'obj', id: o.id, ...m }); run(25); };

describe('the table', () => {
  it('what the book says a building needs is what its plain parts need', () => { for (const k of Object.keys(SITES)) { expect(needs(k), k).toEqual(BUILDS[k]!.in); expect(fits(k, SITES[k]!.plain), k).toBe(true); } });
  it('every material exists, has a character and is worth something no other in its place is', () => { for (const [k, s] of Object.entries(SITES)) s.seats.forEach((q, i) => { const all = Object.entries(q.of).map(([m, b]) => { expect(ITEMS[m], `${k} ${m}`).toBeTruthy(); expect(b.tell).toBeTruthy(); const of = [...s.plain]; of[i] = m; return JSON.stringify([worth(k, of), needs(k, of)]); }); expect(new Set(all).size, `${k} ${q.name}`).toBe(all.length); }); });
  it('refuses parts that do not belong', () => { for (const of of [['fibre'], ['fibre', 'gold', 'plank', '0', '0'], ['0', 'log', 'plank', '0', '0'], ['constructor', 'log', '0', '0', '0'], 'fibre', null]) expect(fits('hut', of)).toBe(false); expect(fits('fire', [])).toBe(false); });
  it('what is rare comes back whole when a building is taken down', () => { const o = stand('leanto', ['fibre', '0', 'white_pelt']); ask(o, { how: 'break' }); expect(w.objs.has(o.id)).toBe(false); expect(count(p.bag, 'white_pelt')).toBe(1); expect(count(p.bag, 'fibre')).toBe(7); });
  it('a look can be read back', () => { const of = ['sail', 'stone', '0', 'plank', 'clay']; expect(read(looks('hut', of))).toEqual(['hut', [...of, '0']]); expect(looks('hut', SITES.hut!.plain)).toBe('hut'); expect(called('hut', of)).toBe('돌집'); });
  it('a change asks only for the difference and gives the rest back', () => { expect(swap('leanto', ['fibre', '0', '0'], ['sail', '0', '0'])).toEqual({ need: { sail: 3 }, back: { fibre: 14 } }); });
});
describe('a shelter where it stands', () => {
  it('swaps its roof and gives the old one back', () => { const o = stand('leanto'); give({ sail: 3 }); ask(o, { how: 'fit', seat: 0, to: 'sail' }); expect(partsOf(o)).toEqual(['sail', '0', '0']); expect(count(p.bag, 'sail')).toBe(0); expect(count(p.bag, 'fibre')).toBe(14); });
  it('two at once change two parts, and one part only once', () => {
    const o = stand('hut', ['fibre', 'log', '0', '0', '0']), q = w.join('b', '두리'); q.bag.fill(null); q.x = p.x; q.z = p.z; give({ stone: 52 }); q.bag[0] = make('clay', 12, 0); q.bag[1] = make('stone', 26, 0); const both = (m: object) => { w.act(p.id, { c: 'obj', id: o.id, how: 'fit', seat: 1, to: 'stone' }); w.act(q.id, { c: 'obj', id: o.id, how: 'fit', ...m }); run(10); };
    both({ seat: 4, to: 'clay' }); expect(partsOf(o)).toEqual(['fibre', 'stone', '0', '0', 'clay', '0']); o.of![1] = 'log'; both({ seat: 1, to: 'stone' }); expect(partsOf(o)[1]).toBe('stone'); expect(count(p.bag, 'stone') + count(q.bag, 'stone')).toBe(26);
  });
  it('changes nothing without the materials', () => { const o = stand('leanto'); give({ sail: 2 }); ask(o, { how: 'fit', seat: 0, to: 'sail' }); expect(partsOf(o)).toEqual(['fibre', '0', '0']); expect(count(p.bag, 'sail')).toBe(2); });
  it('a lean-to with walls grows into a house and keeps its parts', () => { const o = stand('leanto', ['leather', 'stone', '0']), { need } = swap('leanto', o.of!, grown(o.of!)!, 'hut'); give(need); ask(o, { how: 'grow' }); expect(o.k).toBe('hut'); expect(o.of).toEqual(['leather', 'stone', '0', '0', '0', '0']); expect(p.bag.reduce((s, q) => s + (q && need[q.k] ? q.n : 0), 0)).toBe(0); });
  it('one without walls does not, nor one with a box in the way', () => { const bare = stand('leanto'); give({ log: 40 }); ask(bare, { how: 'grow' }); expect(bare.k).toBe('leanto'); w.remove(bare.id); const o = stand('leanto', ['fibre', 'log', '0']); w.put({ k: 'box', x: flat.x + 2.2, z: flat.z, ry: 0, bag: [] }); expect(w.canGrow(o)).toBe(false); });
  it('a hearth burns inside, goes with the house and comes back from a save', () => {
    const o = stand('hut'); give({ clay: 12, stick: 9 }); ask(o, { how: 'fit', seat: HEARTH.seat, to: 'clay' }); const h = w.hearthOf(o)!; expect(h.k).toBe('stove'); const at = outOf(o, HEARTH.x, HEARTH.z); expect(Math.hypot(h.x - at.x, h.z - at.z)).toBeLessThan(0.01); expect(World.load(w.save()).hearthOf(o)?.id).toBe(h.id);
    h.lit = true; h.fuel = 5; ask(o, { how: 'fit', seat: HEARTH.seat, to: '0' }); expect(partsOf(o)[HEARTH.seat]).toBe('clay'); h.lit = false; h.fuel = 0; ask(o, { how: 'break' }); expect(w.objs.has(o.id)).toBe(false); expect(w.objs.has(h.id)).toBe(false); expect(count(p.bag, 'clay')).toBe(6);
  });
});
describe('what the materials do', () => {
  const hour = () => run(SECONDS_PER_HOUR);
  it('walls keep the wind out', () => { calm({ wind: 1 }); const o = stand('hut', ['fibre', 'plank', 'plank', '0', '0']); run(1); const was = p.feels; o.of = ['fibre', 'stone', 'plank', 'plank', '0']; run(1); expect(p.feels).toBeGreaterThan(was); });
  it('a tight roof keeps the rain out and a leaking one does not', () => { calm({ rain: 1 }); const o = stand('leanto', ['fibre', '0', '0']); p.wet = 0; hour(); expect(p.wet).toBeGreaterThan(0.03); o.of = ['sail', '0', '0']; p.wet = 0; hour(); expect(p.wet).toBe(0); });
  it('a clay hearth warms the house while it burns', () => { calm({ chill: -60 }); const o = stand('hut', ['fibre', 'log', 'plank', '0', 'clay']), h = w.put({ k: 'stove', ...outOf(o, HEARTH.x, HEARTH.z), ry: 0, fuel: 9, lit: true, home: o.id }); run(1); const with4 = p.feels; h.home = undefined; run(1); expect(with4 - p.feels).toBeCloseTo(4, 0); });
  it('a leather catcher holds more, and saves from before keep the plain one', () => { calm({ rain: 1 }); const o = stand('catcher', ['stick', 'leather']), q = w.put({ k: 'catcher', x: flat.x + 3, z: flat.z, ry: 0, n: 0 }); o.n = 27.5; q.n = 19.5; run(SECONDS_PER_HOUR * 3); expect(o.n).toBe(worth('catcher', o.of).holds); expect(q.n).toBe(worth('catcher').holds); });
  it('is built of what was picked', () => { const of = ['log', 'nails']; give(needs('box', of)); w.act(p.id, { c: 'build', k: 'box', x: flat.x, z: flat.z + 2, ry: 0, of }); run(20); const o = [...w.objs.values()].find((q) => q.k === 'box' && q.by === p.id)!; expect(o.of).toEqual(of); expect(o.bag!.length).toBe(24); });
});

describe('the plan of a building', () => {
  it('leaves_out_what_may_be_left_out_and_is_not_at_hand', () => { const S = SITES.hut!.seats, empty = usualSite('hut', []); S.forEach((s, i) => expect(empty[i] === '0', s.name).toBe(!!s.free)); });
  it('takes_the_usual_floor_when_there_is_enough_of_it', () => { const i = SITES.hut!.seats.findIndex((s) => s.name === '바닥'); expect(usualSite('hut', [make('plank', 10, 0)])[i]).toBe('plank'); });
});
it('test_every_look_of_a_building_is_read_back_as_parts_that_fit', () => { for (const [k, S] of Object.entries(SITES)) S.seats.forEach((s, i) => { for (const q of [...Object.keys(s.of), ...(s.free ? ['0'] : [])]) { const of = S.plain.map((p, j) => (j === i ? q : p)), name = looks(k, of), [kind, parts] = read(name); expect(kind).toBe(k); expect(fits(k, parts), name).toBe(true); expect(looks(k, parts)).toBe(name); } }); });
