import { beforeEach, describe, expect, it } from 'vitest';
import { ABOUT } from '../../src/client/about.ts';
import { count, make, move, sort } from '../../src/sim/bag.ts';
import { BUILDS, ITEMS, RECIPES, STORE } from '../../src/sim/data.ts';
import { World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player; const run = (secs: number) => { for (let i = 0; i < secs * 20; i++) w.tick(0.05); };
beforeEach(() => { w = new World(4, 'story'); w.nextEvent = 1e9; p = w.join('a', '하나'); w.mobs.clear(); p.bag.fill(null); });

describe('boxes people keep', () => {
  const box = (dx: number, k = 'box') => w.put({ k, x: p.x + dx, z: p.z, ry: 0, bag: Array(12).fill(null) });
  it('carries_a_name_everyone_sees_and_a_blank_one_takes_it_off', () => { const o = box(1); w.act(p.id, { c: 'label', name: '훔친 이름' }); expect(o.name).toBeUndefined(); w.act(p.id, { c: 'obj', id: o.id, how: 'open' }); w.drain(); w.act(p.id, { c: 'label', name: `  먹을   것 ${'가'.repeat(40)}` }); expect(o.name!.startsWith('먹을 것 가')).toBe(true); expect([...o.name!].length).toBe(STORE.name); expect(w.drain().some((q) => q.to === null && q.ev.e === 'obj')).toBe(true); expect(World.load(w.save()).objs.get(o.id)!.name).toBe(o.name); w.act(p.id, { c: 'label', name: ' ' }); expect(o.name).toBeUndefined(); });
  it('loses_nothing_when_a_full_pack_holds_a_stack_over_the_limit', () => { const over = make('axe', 1, 0), b = [{ ...make('log', 1, 0), n: ITEMS.log!.stack * 3 }, make('stone', 1, 0), over]; sort(b, 0, 0); expect(b.every((s) => !!s)).toBe(true); expect([count(b, 'log'), count(b, 'stone'), count(b, 'axe')]).toEqual([ITEMS.log!.stack * 3, 1, 1]); });
  it('is_put_in_order_without_touching_the_pack', () => { const o = box(1); o.bag![3] = make('stone', 2, 0); o.bag![7] = make('stone', 3, 0); p.bag[9] = make('stone', 1, 0); w.act(p.id, { c: 'obj', id: o.id, how: 'open' }); w.act(p.id, { c: 'sort', box: true }); expect(o.bag![0]!.n).toBe(5); expect(o.bag!.filter(Boolean)).toHaveLength(1); expect(p.bag[9]!.n).toBe(1); });
});

describe('taking things apart', () => {
  it('sailcloth is cut into cloth from the pack, not made as a recipe', () => { expect(RECIPES.some((r) => 'sail' in r.in && r.out === 'cloth')).toBe(false); p.bag[0] = make('sail', 2, 0); p.bag[1] = make('knife', 1, 0); w.act(p.id, { c: 'tear', i: 0 }); run(6); expect(count(p.bag, 'sail')).toBe(1); expect(count(p.bag, 'cloth')).toBe(4); });
  it('it says which tool is missing and takes nothing', () => { p.bag[0] = make('sail', 1, 0); const said: string[] = []; w.emit = ((_: unknown, e: { e: string; k?: string }) => { if (e.e === 'no') said.push(e.k ?? ''); }) as never; w.act(p.id, { c: 'tear', i: 0 }); run(6); expect(count(p.bag, 'sail')).toBe(1); expect(said).toEqual(['knife']); });
  it('a torch gives back its stick and a whole stack of logs can go at once', () => { p.bag[0] = make('torch', 1, 0); w.act(p.id, { c: 'tear', i: 0 }); run(6); expect(count(p.bag, 'stick')).toBe(1); p.bag[4] = make('log', 3, 0); p.bag[5] = make('axe', 1, 0); w.act(p.id, { c: 'tear', i: 4, all: true }); run(20); expect(count(p.bag, 'log')).toBe(0); expect(count(p.bag, 'stick')).toBe(16); });
});
describe('descriptions', () => { it('every thing and building has one, short, and ends in a plain noun or a plain sentence', () => { for (const k of [...Object.keys(ITEMS), ...Object.keys(BUILDS)]) { expect(ABOUT[k], k).toBeTruthy(); expect(ABOUT[k]!.length, k).toBeLessThan(60); expect(ABOUT[k], k).not.toMatch(/(니다|이다|해요|시오|[가-힣]함|있음|없음|막음|남음|필요|사용)(\.|$)/); } }); });
describe('how many go into one slot', () => { it('is_one_ten_twenty_or_fifty_and_one_for_what_wears_out', () => { for (const [k, i] of Object.entries(ITEMS)) { expect([1, 10, 20, 50], k).toContain(i.stack); if (i.tool && i.tool.kind !== 'light' || i.wear) expect(i.stack, k).toBe(1); } }); });
describe('part of a stack', () => {
  const chest = () => { const o = w.put({ k: 'box', x: p.x + 1, z: p.z, ry: 0, by: p.id, bag: Array(12).fill(null) }); w.act(p.id, { c: 'obj', id: o.id, how: 'open' }); return o; };
  it('any number moves into a box, onto a place or wherever there is room, and back', () => { p.bag[0] = make('stick', 10, 0); const o = chest(); w.act(p.id, { c: 'box', from: 'bag', i: 0, j: 3, n: 3 }); expect([p.bag[0]!.n, o.bag![3]!.n]).toEqual([7, 3]); w.act(p.id, { c: 'box', from: 'bag', i: 0, n: 1 }); expect([p.bag[0]!.n, count(o.bag!, 'stick')]).toEqual([6, 4]); w.act(p.id, { c: 'box', from: 'box', i: 3, n: 2 }); expect([count(p.bag, 'stick'), count(o.bag!, 'stick')]).toEqual([8, 2]); w.act(p.id, { c: 'box', from: 'box', to: 'box', i: 3, j: 7, n: 1 }); expect([o.bag![3], o.bag![7]!.n]).toEqual([{ k: 'stick', n: 1 }, 1]); });
  it('topping_up_a_box_fills_what_is_there_and_takes_no_new_place', () => {
    p.bag.fill(null); p.bag[0] = make('stick', 9, 0); p.bag[7] = make('stick', 10, 0); p.bag[8] = make('stone', 5, 0); p.bag[9] = make('stick', 4, 0); const o = chest(); o.bag![2] = make('stick', 45, 0); o.bag![5] = make('stick', 48, 0);
    w.act(p.id, { c: 'box', from: 'bag', like: true }); expect([o.bag![2]!.n, o.bag![5]!.n, o.bag!.filter(Boolean).length]).toEqual([50, 50, 2]); expect([p.bag[0]!.n, p.bag[7]!.n, p.bag[8]!.n, p.bag[9]!.n]).toEqual([9, 3, 5, 4]);
    w.act(p.id, { c: 'box', from: 'bag', like: true }); expect(count(p.bag, 'stick')).toBe(16);
  });
  it('an_old_stack_over_the_limit_loses_nothing', () => { const n = ITEMS.nails!.stack + 10; for (const full of [false, true]) { p.bag.fill(full ? make('axe', 1, 0) : null); p.bag[6] = make('nails', n, 0); p.bag[7] = make('nails', 5, 0); move(p.bag, 7, p.bag, 6); expect([p.bag[6]!.n, p.bag[7]!.n]).toEqual([n, 5]); p.bag[7] = make('axe', 1, 0); sort(p.bag, 5); expect(count(p.bag, 'nails')).toBe(n); } });
  it('a full box gives back what does not fit, and nobody takes more than there is', () => { p.bag[0] = make('stick', 10, 0); const o = chest(); o.bag!.fill(make('stone', 50, 0)); o.bag![0] = make('stick', 48, 0); w.act(p.id, { c: 'box', from: 'bag', i: 0, n: 5 }); expect([p.bag[0]!.n, o.bag![0]!.n]).toEqual([8, 50]); o.bag!.fill(null); w.act(p.id, { c: 'box', from: 'bag', i: 0, n: 500 }); expect(count(o.bag!, 'stick')).toBe(8); expect(p.bag[0]).toBe(null); });
});
