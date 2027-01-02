import { describe, expect, it } from 'vitest';
import { armour, FLAPS } from '../../src/client/gfx/armour.ts';
import { THREE } from '../../src/client/gfx/shape.ts';

const HIPS = 0, CHEST = 1, ARM = 2, LEGS: [number, number] = [3, 4], FLAP = 10;
/** A trunk as round as a body of this girth, whose corners below the hip go with the thighs. */
function trunk(girth: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(girth, girth, 0.9, 48, 40, true).translate(0, 1.05, 0.02), p = g.attributes.position!, J: number[] = [], W: number[] = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), leg = y < 0.9; J.push(leg ? LEGS[p.getX(i) > 0 ? 0 : 1] : y > 1.1 ? CHEST : HIPS, 0, 0, 0); W.push(1, 0, 0, 0); }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); return g;
}
const made = (girth: number) => armour([{ geo: trunk(girth) }], new Set([ARM]), LEGS, HIPS, FLAP);

describe('the armour of scales', () => {
  const g = made(0.16), p = g.attributes.position!, n = g.attributes.normal!, J = g.attributes.skinIndex!, W = g.attributes.skinWeight!;
  it('gives every corner a place, a direction and bones that add up to one', () => {
    for (let i = 0; i < p.count; i++) {
      expect(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))).toBe(true); expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 2);
      expect(W.getX(i) + W.getY(i) + W.getZ(i) + W.getW(i)).toBeCloseTo(1, 4);
    }
  });
  it('hangs its flaps on bones of their own and never on a thigh', () => {
    const on = new Set<number>(); for (let i = 0; i < p.count; i++) for (let k = 0; k < 4; k++) if (W.getComponent(i, k) > 0) on.add(J.getComponent(i, k));
    expect(LEGS.some((b) => on.has(b))).toBe(false); expect(FLAPS.every((_, i) => on.has(FLAP + i))).toBe(true);
  });
  it('fits a wider body with more scales', () => { expect(made(0.2).index!.count).toBeGreaterThan(g.index!.count); });
});
