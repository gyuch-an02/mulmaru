// A snake's bite on the screen: the host settles it at once and moves on, so the drawing must play it to its end, in the right place.
import { expect, it, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { MOBS } from '../../src/sim/data.ts';

const LINK = 0.583, HUB = 6, LINKS = 18, TALL = 0.18;
/** A bare chain of bones laid out as `serpent` in tools/beasts/forms.py does it. */
vi.mock('../../src/client/gfx/beasts.ts', () => ({ creature: () => {
  const bones: Record<string, THREE.Bone> = {}, rest: Record<string, THREE.Vector3> = {}, root = new THREE.Group(), put = (n: string, on: string | null, x: number, y: number, z: number) => { const b = bones[n] = new THREE.Bone(); b.name = n; b.position.set(x, y, z); rest[n] = b.position.clone(); (on ? bones[on]! : root).add(b); };
  put('mid', null, 0, TALL, LINK * (LINKS / 2 - HUB)); for (let i = HUB; i < LINKS; i++) put(`s${i}`, i === HUB ? 'mid' : `s${i - 1}`, 0, 0, i === HUB ? 0 : -LINK);
  for (let i = HUB - 1; i >= 0; i--) put(i ? `s${i}` : 'head', i === HUB - 1 ? 'mid' : `s${i + 1}`, 0, 0, i === HUB - 1 ? 0 : LINK); put('jaw', 'head', 0, 0.05, 0.08); return { root, bones, rest };
} }));
const { Serpent } = await import('../../src/client/gfx/marsh.ts');

const STEP = 1 / 60, paint = () => new THREE.Mesh(), jaw = (s: InstanceType<typeof Serpent>) => s.root.getObjectByName('jaw')!.rotation.x, snout = (s: InstanceType<typeof Serpent>) => { s.root.updateMatrixWorld(true); return s.root.getObjectByName('head')!.localToWorld(new THREE.Vector3(0, 0, LINK)); };
/** Plays poses one after another, each for some seconds, and calls `see` after every frame of the last. */
const play = (s: InstanceType<typeof Serpent>, from: number, poses: [string, number][], see?: (since: number) => void) => { let t = from; poses.forEach(([pose, secs], i) => { for (let k = 0; k < secs / STEP; k++) { t += STEP; s.update(t, STEP, { speed: 0, pose, busy: '', wade: 0 }); if (i === poses.length - 1) see?.(k * STEP); } }); return t; };

it('threatens with open jaws, and finishes a bite the host ended after a tenth of a second', () => {
  const s = new Serpent('imugi', paint); let t = play(s, 0, [['idle', 1]]); expect(jaw(s)).toBeLessThan(0.05);
  t = play(s, t, [['ready', 0.7]]); expect(jaw(s)).toBeGreaterThan(0.5); let widest = 0; play(s, t, [['bite', 0.1], ['stalk', 0.6]], () => { widest = Math.max(widest, jaw(s)); }); expect(widest).toBeGreaterThan(0.85); expect(jaw(s)).toBeLessThan(0.05);
});
it('its head, not its belly, comes to whoever it bites', () => {
  const s = new Serpent('imugi', paint), reach = 1.1 + MOBS.imugi!.size * 0.8; const t = play(s, 0, [['ready', 1.5]]); const waits = snout(s).z; expect(waits).toBeLessThan(reach - 0.6);
  play(s, t, [['bite', 0.12]]); expect(snout(s).z).toBeGreaterThan(waits + 0.4); expect(snout(s).z).toBeLessThan(reach); expect(Math.abs(snout(s).x)).toBeLessThan(0.5);
});
it('falls where it was, with the bends it had', () => {
  const s = new Serpent('imugi', paint), t = play(s, 0, [['ready', 1.5]]), was = snout(s), o = new Serpent('imugi', paint); o.root.rotation.y = 1.5; play(o, t, [['x', 2]]); expect(Math.hypot(snout(o).x - was.x, snout(o).z - was.z)).toBeLessThan(0.9);
});
