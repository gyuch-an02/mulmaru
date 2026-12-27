import { beforeEach, describe, expect, it } from 'vitest';
import { ABOUT } from '../../src/client/about.ts';
import { count, make } from '../../src/sim/bag.ts';
import { BUILDS, ITEMS, RECIPES } from '../../src/sim/data.ts';
import { World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player; const run = (secs: number) => { for (let i = 0; i < secs * 20; i++) w.tick(0.05); };
beforeEach(() => { w = new World(4, 'story'); w.nextEvent = 1e9; p = w.join('a', '하나'); w.mobs.clear(); p.bag.fill(null); });

describe('taking things apart', () => {
  it('sailcloth is cut into cloth from the pack, not made as a recipe', () => { expect(RECIPES.some((r) => 'sail' in r.in && r.out === 'cloth')).toBe(false); p.bag[0] = make('sail', 2, 0); p.bag[1] = make('knife', 1, 0); w.act(p.id, { c: 'tear', i: 0 }); run(6); expect(count(p.bag, 'sail')).toBe(1); expect(count(p.bag, 'cloth')).toBe(4); });
  it('it says which tool is missing and takes nothing', () => { p.bag[0] = make('sail', 1, 0); const said: string[] = []; w.emit = ((_: unknown, e: { e: string; k?: string }) => { if (e.e === 'no') said.push(e.k ?? ''); }) as never; w.act(p.id, { c: 'tear', i: 0 }); run(6); expect(count(p.bag, 'sail')).toBe(1); expect(said).toEqual(['knife']); });
  it('a torch gives back its stick and a whole stack of logs can go at once', () => { p.bag[0] = make('torch', 1, 0); w.act(p.id, { c: 'tear', i: 0 }); run(6); expect(count(p.bag, 'stick')).toBe(1); p.bag[4] = make('log', 3, 0); p.bag[5] = make('axe', 1, 0); w.act(p.id, { c: 'tear', i: 4, all: true }); run(20); expect(count(p.bag, 'log')).toBe(0); expect(count(p.bag, 'stick')).toBe(16); });
});
describe('descriptions', () => { it('every thing and building has one, short, and ends in a plain noun or a plain sentence', () => { for (const k of [...Object.keys(ITEMS), ...Object.keys(BUILDS)]) { expect(ABOUT[k], k).toBeTruthy(); expect(ABOUT[k]!.length, k).toBeLessThan(60); expect(ABOUT[k], k).not.toMatch(/(니다|이다|해요|시오|[가-힣]함|있음|없음|막음|남음|필요|사용)(\.|$)/); } }); });
describe('part of a stack', () => {
  const chest = () => { const o = w.put({ k: 'box', x: p.x + 1, z: p.z, ry: 0, by: p.id, bag: Array(12).fill(null) }); w.act(p.id, { c: 'obj', id: o.id, how: 'open' }); return o; };
  it('any number moves into a box, onto a place or wherever there is room, and back', () => { p.bag[0] = make('stick', 10, 0); const o = chest(); w.act(p.id, { c: 'box', from: 'bag', i: 0, j: 3, n: 3 }); expect([p.bag[0]!.n, o.bag![3]!.n]).toEqual([7, 3]); w.act(p.id, { c: 'box', from: 'bag', i: 0, n: 1 }); expect([p.bag[0]!.n, count(o.bag!, 'stick')]).toEqual([6, 4]); w.act(p.id, { c: 'box', from: 'box', i: 3, n: 2 }); expect([count(p.bag, 'stick'), count(o.bag!, 'stick')]).toEqual([8, 2]); w.act(p.id, { c: 'box', from: 'box', to: 'box', i: 3, j: 7, n: 1 }); expect([o.bag![3], o.bag![7]!.n]).toEqual([{ k: 'stick', n: 1 }, 1]); });
  it('a full box gives back what does not fit, and nobody takes more than there is', () => { p.bag[0] = make('stick', 10, 0); const o = chest(); o.bag!.fill(make('stone', 20, 0)); o.bag![0] = make('stick', 28, 0); w.act(p.id, { c: 'box', from: 'bag', i: 0, n: 5 }); expect([p.bag[0]!.n, o.bag![0]!.n]).toEqual([8, 30]); o.bag!.fill(null); w.act(p.id, { c: 'box', from: 'bag', i: 0, n: 500 }); expect(count(o.bag!, 'stick')).toBe(8); expect(p.bag[0]).toBe(null); });
});
