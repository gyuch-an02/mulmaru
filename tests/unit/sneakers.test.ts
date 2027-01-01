import { expect, it } from 'vitest';
import { HEM, letDown } from '../../src/client/gfx/hem.ts';
import { THREE } from '../../src/client/gfx/shape.ts';
import { sneakers } from '../../src/client/gfx/sneakers.ts';

/** Two open tubes, one to each side, as the sculpted trousers and boots stand. */
function tubes(low: number, high: number, r: number): THREE.BufferGeometry {
  const P: number[] = [], U: number[] = [], I: number[] = [], N = 16, R = 12; for (const s of [-1, 1]) { const o = P.length / 3; for (let j = 0; j <= R; j++) for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; P.push(s * 0.117 + Math.cos(a) * r, low + ((high - low) * j) / R, -0.03 + Math.sin(a) * r); U.push(i / N, j / R); } for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const a = o + j * N + i, b = o + j * N + ((i + 1) % N); I.push(a, a + N, b + N, a, b + N, b); } }
  const g = new THREE.BufferGeometry(), n = P.length / 3; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); g.setIndex(I); g.computeVertexNormals(); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(3), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).fill(0.25), 4)); return g;
}
const sound = (g: THREE.BufferGeometry) => { const n = g.attributes.position!.count; for (const a of Object.values(g.attributes)) { expect(a.count).toBe(n); expect([...a.array].every(Number.isFinite)).toBe(true); } expect(Math.max(...g.index!.array)).toBeLessThan(n); g.computeBoundingBox(); return g.boundingBox!; };

it('test_trousers_reach_the_shoe_all_the_way_round', () => {
  const g = letDown(tubes(0.34, 1, 0.07), tubes(0, 0.4, 0.045)), box = sound(g), p = g.attributes.position!, above = g.attributes.above!;
  expect(box.min.y).toBeGreaterThan(0.03); expect(box.min.y).toBeLessThan(HEM.heel + 0.005);
  for (const s of [-1, 1]) for (let q = 0; q < 8; q++) { let low = 9; for (let i = 0; i < p.count; i++) if (p.getX(i) * s > 0 && Math.floor(((Math.atan2(p.getZ(i) + 0.03, p.getX(i) - s * 0.117) / Math.PI + 1) / 2) * 7.999) === q) low = Math.min(low, p.getY(i)); expect(low).toBeLessThan(HEM.heel + HEM.instep + 0.005); }
  expect(Math.min(...above.array)).toBeCloseTo(0, 6); expect(Math.max(...above.array)).toBe(1);
});
it('test_sneakers_stand_on_the_ground_where_the_boots_stood', () => {
  const box = sound(sneakers(tubes(0, 0.4, 0.05), [4, 7])); expect(box.min.y).toBeCloseTo(0, 3); expect(box.max.y).toBeLessThan(0.14); expect(box.max.x).toBeLessThan(0.18); expect(box.min.z).toBeGreaterThan(-0.09);
});
