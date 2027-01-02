// A fault of the graphics card is told with what is missing and in the card's own words.
import { expect, it } from 'vitest';
import { globSync, readFileSync } from 'node:fs';
import { detour, FAULTS, Reasons, refusal } from '../../src/client/trouble.ts';
it('test_a_refusal_names_what_is_missing_and_why', () => { const t = refusal(['ground', 'ground', 'MeshStandardNodeMaterial'], 'too many'); expect(t.told).toContain('땅, 그 밖의 1곳'); expect(t.why).toBe('too many'); });
it('test_another_way_is_told_with_its_reason_or_that_none_is_known', () => { expect(detour(2, '꺼짐', () => {}).why).toBe('꺼짐'); expect(detour(2, '', () => {}).why).not.toBe(''); });
it('test_the_fault_itself_is_told_and_not_what_followed_from_it', () => {
  const r = new Reasons(), label = 'renderPipeline_ground_213';
  expect(r.hear(`THREE.WebGPURenderer: Async render pipeline creation failed (${label}): [Invalid ShaderModule "fragment_ground"] is invalid due to a previous error.`)).toBe(213); expect(r.why([213])).toContain('previous error');
  expect(r.hear(`THREE.WebGPURenderer [${label} / fragment error] at line 1599:2: expected attribute\n  @@`)).toBe(213); expect(r.why([213])).toBe('at line 1599:2: expected attribute\n  @@');
  expect(r.hear('THREE.Something else')).toBeUndefined();
});
it('test_an_error_without_a_number_comes_before_what_followed_from_it', () => {
  const r = new Reasons(); r.hear('THREE.Uncaptured WebGPU GPUValidationError: Error while parsing WGSL: :1599:2 error: expected attribute'); r.hear('THREE.WebGPURenderer: Render pipeline creation failed (renderPipeline_ground_7): [Invalid ShaderModule] is invalid due to a previous error.');
  expect(r.why([7])).toMatch(/^THREE.Uncaptured.*expected attribute/);
});
it('test_every_fault_that_is_told_has_its_words', () => {
  const used = [...globSync('src/**/*.ts'), 'src/net/link.ts'].flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/\bbroke\('(\w+)'|'trouble', k: '(lan)'/g)].map((m) => m[1] ?? m[2]!));
  expect([...new Set(used)].sort()).toEqual(Object.keys(FAULTS).sort());
});
