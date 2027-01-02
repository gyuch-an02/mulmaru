import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GARB } from '../../src/client/gfx/garb.ts';
import { HAIR } from '../../src/client/mirror.ts';
import { BEARDS, GROOMED, HAIRS } from '../../src/sim/look.ts';

// The body is made outside the game, so check that a new export still fits it.
const file = readFileSync('assets/models/hero.glb'), gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as { nodes: { name: string; rotation?: number[] }[]; skins: { joints: number[] }[] };

it('has the bones the motions turn, unturned at rest', () => {
  const bones = gltf.skins[0]!.joints.map((j) => gltf.nodes[j]!);
  expect(bones.map((b) => b.name).sort()).toEqual(['armL', 'armR', 'chest', 'footL', 'footR', 'foreL', 'foreR', 'handL', 'handR', 'head', 'hips', 'legL', 'legR', 'shinL', 'shinR']);
  for (const b of bones) for (const [i, v] of (b.rotation ?? [0, 0, 0, 1]).entries()) expect(Math.abs(v)).toBeCloseTo(i === 3 ? 1 : 0, 3);
});

it('has every part the outfits put on', () => {
  const names = gltf.nodes.map((n) => n.name);
  for (const part of ['skin', 'eyes', 'lashes', 'top', 'legs', 'boots', 'pack', 'straps', 'straps_c', 'coat', 'inner', 'collar', 'wool_hat', ...GARB]) expect(names).toContain(part);
});

it('has_a_file_a_picture_and_a_name_for_every_haircut_and_beard', () => {
  for (const hair of [...HAIRS, ...GROOMED.map((h) => `${h}_swept`), ...BEARDS.filter((b) => b !== 'none' && b !== 'stubble').map((b) => `beard_${b}`)]) {
    if (!hair.startsWith('beard_') && !hair.endsWith('_swept')) expect(HAIR[hair]).toBeTruthy(); if (hair === 'none') continue;
    const bin = readFileSync(`assets/models/hair/${hair}.bin`), long = bin.readUInt32LE(0), q = JSON.parse(bin.subarray(4, 4 + long).toString()) as { n: number; tris: number; chest: number; index: number; shapes: [string, number, number, number, number][] }, at = 4 + long;
    expect(at % 4).toBe(0); expect(q.tris).toBeLessThan(30000); for (let i = 0; i < q.tris * 3; i++) if (bin.readUInt16LE(at + q.index + i * 2) >= q.n) throw new Error(`${hair}: a corner that is not there`);
    for (const [k, step, a, n, b] of q.shapes) { expect(at + a + n * (2 + 3 * b)).toBeLessThanOrEqual(bin.length); expect(step * (b === 2 ? 32767 : 127), `${hair} ${k}`).toBeLessThan(0.06); }
    expect(readFileSync(`assets/models/hair/${hair}.webp`).length).toBeGreaterThan(5000);
  }
});
