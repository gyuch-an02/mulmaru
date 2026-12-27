import { describe, expect, it } from 'vitest';
import { count } from '../../src/sim/bag.ts';
import { DIFFICULTY, ITEMS } from '../../src/sim/data.ts';
import { World } from '../../src/sim/sim.ts';

describe('what one starts with', () => {
  it('a traveller has a worn knife and matches, the others do not', () => { for (const d of Object.keys(DIFFICULTY)) { const p = new World(4, d).join('a', '하나'); expect(count(p.bag, 'hunting_knife')).toBe(d === 'easy' ? 1 : 0); expect(count(p.bag, 'matches')).toBe(d === 'easy' ? 1 : 0); expect(count(p.bag, 'bottle')).toBe(1); } });
  it('the knife wears out in a few days of work and the matches cannot be mended', () => { const p = new World(4, 'easy').join('a', '하나'), k = p.bag.find((s) => s?.k === 'hunting_knife')!; const left = k.d! * ITEMS.hunting_knife!.tool!.uses; expect(left).toBeGreaterThan(30); expect(left).toBeLessThan(70); expect(ITEMS.matches!.tool!.fix).toBe(''); });
  it('coming back does not hand out a second kit', () => { const w = new World(4, 'easy'), p = w.join('a', '하나'); p.bag.fill(null); w.leave(p.id); expect(count(w.join('a', '하나').bag, 'matches')).toBe(0); });
});
