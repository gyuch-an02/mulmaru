import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { KINDS } from '../../src/client/gfx/beasts.ts';

// The bodies are made outside the game (tools/beasts), so check that a new export still fits the motions.
interface Gltf { nodes: { name: string; mesh?: number; rotation?: number[] }[]; skins: { joints: number[] }[]; accessors: { count: number }[]; meshes: { primitives: { indices: number }[] }[] }
const read = (k: string): Gltf => { const f = readFileSync(`assets/models/beasts/${k}.glb`); return JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()) as Gltf; };
const legs = ['upFL', 'upFR', 'loFL', 'loFR', 'upBL', 'upBR', 'loBL', 'loBR'], four = ['body', 'neck', 'head', 'tail', 'earL', 'earR', ...legs];
const own: Record<string, string[]> = {
  crab: ['body', 'clawL', 'clawR', ...[1, 2, 3, 4].flatMap((i) => [`leg${i}L`, `leg${i}R`])],
  hen: ['mid', 'neck', 'head', 'tail', 'wingL', 'wingR', 'legL', 'legR', 'footL', 'footR'], seal: ['mid', 'head', 'tail', 'finL', 'finR'], croc: ['mid', 'head', 'jaw', 'tail', 'legFL', 'legFR', 'legBL', 'legBR'],
  crane: ['mid', 'neck', 'neck2', 'head', 'tail', 'wingL', 'wingR', 'legL', 'legR', 'footL', 'footR'], ...Object.fromEntries(['snake', 'imugi'].map((k) => [k, ['mid', 'head', 'jaw', ...Array.from({ length: 17 }, (_, i) => `s${i + 1}`)]])),
};

it.each([...KINDS])('%s has a coat, the bones its motions turn, and a fair number of triangles', (k) => {
  const g = read(k), bones = g.skins[0]!.joints.map((j) => g.nodes[j]!), names = bones.map((b) => b.name);
  for (const b of own[k.replace('old_', '')] ?? four) expect(names).toContain(b);
  for (const b of bones) expect(b.rotation).toBeUndefined();
  expect(g.nodes.some((n) => n.name === 'coat' && n.mesh !== undefined)).toBe(true);
  const tris = g.meshes.reduce((n, m) => n + g.accessors[m.primitives[0]!.indices]!.count / 3, 0);
  expect(tris).toBeGreaterThan(3000); expect(tris).toBeLessThan(k === 'tiger' ? 21000 : 17000); /* there is one tiger */
});
