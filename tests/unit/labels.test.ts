import { describe, expect, it } from 'vitest';
import { settle, type Spot, type Tag } from '../../src/client/labels.ts';

const SIDE = 600, spot = (x: number, y: number): Spot => ({ x, y, r: 15 });
/** True when two boxes share more than a hair. */
const over = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 1;

describe('names on the map', () => {
  it('never lie over each other, over a picture, or past the edge', () => {
    const spots = Array.from({ length: 24 }, (_, i) => spot(60 + (i * 97) % 480, 60 + (i * 61) % 480)), tags: Tag[] = [...[0, 1, 2].map((i) => ({ w: 110, h: 28, at: { x: 200 + i * 40, y: 300 } })), ...spots.map((of) => ({ w: 70, h: 18, of }))];
    const put = settle(tags, spots, SIDE), boxes = put.flatMap((p, i) => (p ? [{ ...p, w: tags[i]!.w, h: tags[i]!.h }] : []));
    expect(boxes.length).toBeGreaterThan(10);
    boxes.forEach((a, i) => { boxes.slice(i + 1).forEach((b) => expect(over(a, b)).toBe(false)); spots.forEach((s) => expect(over(a, { x: s.x, y: s.y, w: 30, h: 30 })).toBe(false)); expect(a.x - a.w / 2).toBeGreaterThanOrEqual(0); expect(a.x + a.w / 2).toBeLessThanOrEqual(SIDE); });
  });
  it('puts a lone name under its picture, and leaves out one with no room', () => {
    const s = spot(300, 300); expect(settle([{ w: 60, h: 18, of: s }], [s], SIDE)[0]).toEqual({ x: 300, y: 324 });
    expect(settle([{ w: 700, h: 18, of: s }], [s], SIDE)[0]).toBeNull();
  });
});
