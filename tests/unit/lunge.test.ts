// A bite of the beasts on legs: the host shows it for a tenth of a second, the drawing carries the muzzle to whoever is bitten and back.
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { MOBS } from '../../src/sim/data.ts';

/** The real bones of a beast, read from its file, without its skin. */
const bones = (k: string) => { const f = readFileSync(`assets/models/beasts/${k}.glb`), g = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()) as { nodes: { name: string; translation?: number[]; children?: number[] }[]; accessors: { max?: number[] }[]; meshes: { primitives: { attributes: { POSITION: number } }[] }[] }; return g; };
vi.mock('../../src/client/gfx/beasts.ts', async (real) => ({ ...await real<object>(), creature: (k: string) => {
  const g = bones(k), root = new THREE.Group(), all: Record<string, THREE.Object3D> = {}, rest: Record<string, THREE.Vector3> = {}, made = g.nodes.map((n) => { const o = new THREE.Object3D(); o.name = n.name; o.position.set(...((n.translation ?? [0, 0, 0]) as [number, number, number])); all[n.name] = o; rest[n.name] = o.position.clone(); return o; });
  g.nodes.forEach((n, i) => n.children?.forEach((c) => made[i]!.add(made[c]!))); made.filter((o) => !o.parent).forEach((o) => root.add(o));
  /* The game adds the hinge of the loins when it loads a beast (`beasts.ts`). */ if (all.upBL) { const hinge = all.loin = new THREE.Object3D(), z = (rest.upBL!.z + rest.upFL!.z) / 2, y = rest.upBL!.y + 0.04; hinge.position.set(0, y, z); rest.loin = hinge.position.clone(); all.body!.add(hinge); for (const n of ['upBL', 'upBR', 'tail']) { all[n]!.position.sub(hinge.position); rest[n] = all[n]!.position.clone(); hinge.add(all[n]!); } }
  const nose = g.accessors[g.meshes[0]!.primitives[0]!.attributes.POSITION]!.max!; return { root, bones: all, rest, mesh: new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, ...nose], 3))) };
} }));
const { animal } = await import('../../src/client/gfx/actors.ts');

const STEP = 1 / 60, head = (a: ReturnType<typeof animal>) => a.root.getObjectByName('head')!.getWorldPosition(new THREE.Vector3());
it.each(['wolf', 'bear', 'boar', 'tiger', 'croc'])('%s reaches whoever it bites, stays facing them and comes back', (k) => {
  const a = animal(k); let t = 0; const play = (pose: string, secs: number) => { for (let i = 0; i < Math.round(secs / STEP); i++) { t += STEP; a.update(t, STEP, { speed: 0, pose, busy: '', wade: 0 }); } a.root.updateMatrixWorld(true); return head(a); };
  play('stalk', 1); const waits = play('ready', 1), hit = play('bite', 0.1); expect(hit.z).toBeGreaterThan(waits.z + 0.05); expect(hit.z).toBeLessThan(1.1 + MOBS[k]!.size * 0.8);
  a.root.rotation.y = 2.5; const on = play('run', 0.05); expect(on.z).toBeGreaterThan(waits.z); expect(on.x).toBeLessThan(0.3); play('run', 1.5); expect(head(a).z).toBeLessThan(0);
});
it('a bear at the end of a charge does not rear up first', () => {
  const top = (before: string) => { const a = animal('bear'); let t = 0, y = 0; for (const [pose, n] of [[before, 60], ['bite', 5]] as const) for (let i = 0; i < n; i++) { t += STEP; a.update(t, STEP, { speed: before === 'run' ? 8 : 0, pose, busy: '', wade: 0 }); if (pose === 'bite') { a.root.updateMatrixWorld(true); y = Math.max(y, head(a).y); } } return y; };
  expect(top('run')).toBeLessThan(top('ready') - 0.3);
});
