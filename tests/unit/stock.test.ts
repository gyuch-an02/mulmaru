// The shapes the game is packed with must be the shapes the code builds, or the island looks different once it is shipped.
import { describe, expect, it } from 'vitest';
import { MODELS } from '../../src/client/gfx/models.ts';
import { weld } from '../../src/client/gfx/shape.ts';
import { GROWING, missed, model, pack, STANDING, unpack } from '../../src/client/gfx/stock.ts';

const SOME: [string, number, boolean][] = [['grass', 3, false], ['pine', 5, false], ['pine', 5, true], ['farmhouse_roof', 7, false], ['onggi1', 7, false]];
unpack(pack(SOME).buffer);
describe('the packed shapes', () => {
  for (const [k, seed, far] of SOME) it(`gives back ${k}${far ? ' from afar' : ''} as it was built`, () => {
    const got = model(k, seed, far); if (got instanceof Promise) throw new Error('it must be there at once'); const was = far ? weld(MODELS[k]!.far!(seed).geo()) : null; if (was) expect(got.attributes.position!.count).toBe(was.attributes.position!.count);
    expect(missed).toEqual([]); const sure = was ?? weld(MODELS[k] ? MODELS[k]!.make(seed).geo() : got); sure.computeBoundingBox(); const wide = Math.max(...sure.boundingBox!.max.toArray().map((v, i) => v - sure.boundingBox!.min.toArray()[i]!)); const off = (name: string) => { const a = got.attributes[name]!.array, b = sure.attributes[name]!.array; let most = a.length === b.length ? 0 : Infinity; for (let i = 0; i < a.length; i++) most = Math.max(most, Math.abs(a[i]! - b[i]!)); return most; };
    expect(got.index!.array).toEqual(sure.index!.array); expect(off('position')).toBeLessThan(wide / 60000); expect(off('uv')).toBe(0); expect(off('tone')).toBeLessThan(0.003); const a = got.attributes.normal!.array, b = sure.attributes.normal!.array; let worst = 1; for (let i = 0; i < a.length; i += 3) { const l = Math.hypot(b[i]!, b[i + 1]!, b[i + 2]!); if (l > 0.5) worst = Math.min(worst, (a[i]! * b[i]! + a[i + 1]! * b[i + 1]! + a[i + 2]! * b[i + 2]!) / l); } expect(worst).toBeGreaterThan(0.99999);
  });
  it('builds what was not packed', () => { const g = model('birch', 5); expect(g instanceof Promise).toBe(false); expect(missed).toEqual(['birch:5']); expect(model('birch', 5)).toBe(g); });
  it('knows every model it is asked for', () => { for (const k of GROWING) expect(MODELS[k], k).toBeDefined(); expect(new Set(STANDING).size).toBeGreaterThan(200); });
});
