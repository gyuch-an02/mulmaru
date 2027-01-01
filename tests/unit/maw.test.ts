// The mouths cut into the sculpted bodies: nothing may tear while they are shut, and only the lower part goes with the jaw.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import type { BoneDef } from '../../src/client/gfx/flesh.ts';
import { MOUTHS, openMouth } from '../../src/client/gfx/maw.ts';

interface Gltf { nodes: { name: string; translation?: number[]; children?: number[] }[]; meshes: { name: string; primitives: { indices: number; attributes: Record<string, number> }[] }[]; accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4'; normalized?: boolean }[]; bufferViews: { byteOffset?: number; byteStride?: number }[] }
/** The skin and bones of a beast from its file. */
const body = (k: string) => {
  const f = readFileSync(`assets/models/beasts/${k}.glb`), n = f.readUInt32LE(12), g = JSON.parse(f.subarray(20, 20 + n).toString()) as Gltf, at = 28 + n, W = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, size: Record<number, number> = { 5126: 4, 5125: 4, 5123: 2, 5121: 1, 5122: 2, 5120: 1 };
  const read = (i: number) => { const a = g.accessors[i]!, v = g.bufferViews[a.bufferView]!, w = W[a.type], s = size[a.componentType]!, step = v.byteStride ?? w * s, o: number[] = []; for (let q = 0; q < a.count; q++) for (let j = 0; j < w; j++) { const p = at + (v.byteOffset ?? 0) + (a.byteOffset ?? 0) + q * step + j * s, t = a.componentType; const x = t === 5126 ? f.readFloatLE(p) : t === 5125 ? f.readUInt32LE(p) : t === 5123 ? f.readUInt16LE(p) : t === 5121 ? f.readUInt8(p) : t === 5122 ? f.readInt16LE(p) : f.readInt8(p); o.push(a.normalized ? x / (2 ** (s * 8 - (t === 5121 || t === 5123 ? 0 : 1)) - 1) : x); } return new THREE.Float32BufferAttribute(o, w); };
  const p = g.meshes.find((m) => m.name === 'coat')!.primitives[0]!, geo = new THREE.BufferGeometry(); for (const [a, b] of [['position', 'POSITION'], ['uv', 'TEXCOORD_0'], ['normal', 'NORMAL'], ['skinIndex', 'JOINTS_0'], ['skinWeight', 'WEIGHTS_0']] as const) geo.setAttribute(a, read(p.attributes[b]!)); geo.setIndex([...read(p.indices).array]);
  const up = new Map<number, number>(); g.nodes.forEach((q, i) => q.children?.forEach((c) => up.set(c, i))); const spot = (i: number): number[] => { const t = g.nodes[i]!.translation ?? [0, 0, 0], u = up.get(i); return u === undefined ? t : spot(u).map((v, j) => v + t[j]!); };
  return { geo, defs: g.nodes.map((q, i): BoneDef => ({ name: q.name, at: spot(i) as [number, number, number] })).filter((d) => !/coat|fur/.test(d.name)) };
};
/** Edges of the skin that have only one face, met by place, not by number. */
const open = (g: THREE.BufferGeometry) => { const p = g.attributes.position!, ix = g.index!, at = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join(), seen = new Map<string, number>(); for (let t = 0; t < ix.count; t += 3) { const v = [0, 1, 2].map((j) => at(ix.getX(t + j))); if (new Set(v).size < 3) continue; v.forEach((a, j) => { const e = [a, v[(j + 1) % 3]!].sort().join('|'); seen.set(e, (seen.get(e) ?? 0) + 1); }); } return [...seen.values()].filter((n) => n === 1).length; };

it.each(Object.keys(MOUTHS))('%s: shut lips meet, the jaw takes only what lies below them, and the teeth are inside', (k) => {
  const { geo, defs } = body(k), before = open(geo), maw = openMouth(k, geo, null, defs), jaw = defs.length - 1, p = geo.attributes.position!, I = geo.attributes.skinIndex!, W = geo.attributes.skinWeight!, lip = geo.attributes.lip!;
  expect(defs[jaw]!.name).toBe('jaw'); expect(open(geo) - before).toBeLessThanOrEqual(4);
  const pulled = (i: number) => [0, 1, 2, 3].reduce((s, j) => s + (I.getComponent(i, j) === jaw ? W.getComponent(i, j) : 0), 0), rims: Record<string, number[]> = {};
  for (let i = 0; i < p.count; i++) { expect(W.getX(i) + W.getY(i) + W.getZ(i) + W.getW(i)).toBeCloseTo(1, 1); if (lip.getX(i) === 0) (rims[[p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(5)).join()] ??= []).push(pulled(i)); }
  const pairs = Object.values(rims); expect(pairs.length).toBeGreaterThan(20); expect(pairs.filter((r) => r.includes(1) && r.includes(0)).length).toBeGreaterThan(pairs.length * 0.4); /* the rest is the round corner: the two sides part evenly */ for (const r of pairs) expect(Math.max(...r) + Math.min(...r)).toBeCloseTo(1, 4);
  geo.computeBoundingBox(); maw.computeBoundingBox(); expect(maw.boundingBox!.max.z).toBeLessThanOrEqual(geo.boundingBox!.max.z + 0.005); expect(maw.index!.count / 3).toBeLessThan(9000);
});
