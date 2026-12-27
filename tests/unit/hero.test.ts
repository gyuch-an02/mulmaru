import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// The body is made outside the game, so check that a new export still fits it.
const file = readFileSync('assets/models/hero.glb'), gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as { nodes: { name: string; rotation?: number[] }[]; skins: { joints: number[] }[] };

it('has the bones the motions turn, unturned at rest', () => {
  const bones = gltf.skins[0]!.joints.map((j) => gltf.nodes[j]!);
  expect(bones.map((b) => b.name).sort()).toEqual(['armL', 'armR', 'chest', 'footL', 'footR', 'foreL', 'foreR', 'handL', 'handR', 'head', 'hips', 'legL', 'legR', 'shinL', 'shinR']);
  for (const b of bones) for (const [i, v] of (b.rotation ?? [0, 0, 0, 1]).entries()) expect(Math.abs(v)).toBeCloseTo(i === 3 ? 1 : 0, 3);
});

it('has every part the outfits put on', () => {
  const names = gltf.nodes.map((n) => n.name);
  for (const part of ['skin', 'eyes', 'hair', 'locks', 'top', 'legs', 'boots', 'pack', 'straps', 'straps_c', 'coat', 'inner', 'collar', 'wool_hat', 'fur_hat', 'palm_hat']) expect(names).toContain(part);
});
