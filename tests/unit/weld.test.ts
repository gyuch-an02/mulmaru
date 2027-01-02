// Joining alike corners must leave every triangle exactly as it was.
import { describe, expect, it } from 'vitest';
import { Build, weld } from '../../src/client/gfx/shape.ts';
import { MODELS } from '../../src/client/gfx/models.ts';

const corners = (g: ReturnType<typeof weld>) => Object.entries(g.attributes).flatMap(([k, a]) => { const n = g.index?.count ?? a.count, out: number[] = []; for (let i = 0; i < n; i++) { const v = g.index ? g.index.getX(i) : i; for (let c = 0; c < a.itemSize; c++) out.push(a.array[v * a.itemSize + c]!); } return [k, ...out]; });
describe('weld', () => {
  it('keeps every corner of every triangle, in order', () => { for (const g of [new Build(3).ball(1, '#884422').geo(), new Build(3).box(1, 2, 3, '#112233').geo(), MODELS.stump!.make(5).geo()]) { const was = corners(g), now = corners(weld(g)); expect(now.length).toBe(was.length); expect(now.every((v, i) => v === was[i])).toBe(true); } });
  it('stores a round shape with far fewer corners', () => { const g = new Build(3).ball(1, '#884422').geo(); expect(weld(g).attributes.position!.count).toBeLessThan(g.attributes.position!.count / 3); });
  it('leaves a shape alone that is joined already', () => { const g = weld(new Build(3).ball(1, '#884422').geo()); expect(weld(g)).toBe(g); });
});
