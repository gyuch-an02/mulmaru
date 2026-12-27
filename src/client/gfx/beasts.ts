// The animals' bodies: sculpted, painted and furred in Blender (tools/beasts), posed here on the game's own skeleton.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { rig, tinted, type BoneDef, type Rig } from './flesh.ts';
import { G, T, THREE, type V3 } from './shape.ts';

/** Every animal there is a model of; variants are bodies of their own. */
export const KINDS = ['dog', 'wolf', 'deer', 'bear', 'boar', 'goat', 'rabbit', 'seal', 'croc', 'crab', 'white_wolf', 'old_bear', 'old_croc', 'fox'] as const;
interface Body { skin: THREE.BufferGeometry; fur: THREE.BufferGeometry | null; defs: BoneDef[]; mat: THREE.Material; pelt: THREE.Material | null; map: THREE.Texture }
const bodies = new Map<string, Body>();

/** The coat as painted; the alpha of the picture says how dull it is, so eyes and noses shine. */
function coat(map: THREE.Texture): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.FrontSide }), t = T.texture(map); m.shadowSide = THREE.BackSide; m.colorNode = t.rgb; m.roughnessNode = T.mix(T.float(0.12), T.float(0.86), T.smoothstep(0.15, 0.95, t.a)); m.emissiveNode = t.rgb.mul(T.mix(T.float(0.14), T.float(0.03), G.night)); return m;
}
/** Tufts cut out by their picture (only its outline: its grey would make them darker than the skin), in the colour of the skin they grow from. */
function pelt(map: THREE.Texture): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), c = T.attribute('color', 'vec4').rgb.toVarying('vPelt'); m.colorNode = c; m.emissiveNode = c.mul(T.mix(T.float(0.14), T.float(0.03), G.night)); m.maskNode = T.texture(map).bias(-1.2).a.greaterThan(0.5);
  // Both faces of a tuft are lit like the skin beneath it, turned with the bones.
  m.normalNode = T.transformNormalToView(T.normalLocal).toVarying('vLie').normalize(); return m;
}

/** Gives a four-legged body a joint in the small of its back, so it can bend and stretch when it runs. */
function limber(defs: BoneDef[], coats: THREE.BufferGeometry[]) {
  const by = (n: string) => defs.find((d) => d.name === n)!, fore = by('upFL').at, hind = by('upBL').at, body = defs.indexOf(by('body')), z = (fore[2] + hind[2]) / 2 - (fore[2] - hind[2]) * 0.06, half = (fore[2] - hind[2]) * 0.36, loin = defs.length;
  for (const g of coats) { const at = g.attributes.position!, I = g.attributes.skinIndex!, W = g.attributes.skinWeight!; for (let i = 0; i < at.count; i++) { const k = THREE.MathUtils.smoothstep(z + half - at.getZ(i), 0, half * 2); if (!k) continue; let b = -1, free = 0; for (let j = 0; j < 4; j++) { if (I.getComponent(i, j) === body && W.getComponent(i, j) > 0) b = j; if (W.getComponent(i, j) < W.getComponent(i, free)) free = j; } if (b < 0) continue; const w = W.getComponent(i, b); if (k > 0.999) { I.setComponent(i, b, loin); continue; } if (free === b) continue; /* A fourth bone, if any, pulls least and gives up its place. */ W.setComponent(i, b, w * (1 - k)); I.setComponent(i, free, loin); W.setComponent(i, free, w * k); } }
  defs.push({ name: 'loin', at: [0, hind[1] + 0.04, z], up: 'body' }); for (const n of ['upBL', 'upBR', 'tail']) by(n).up = 'loin';
}

/** Fetches the bodies of these animals; everything else here needs them. */
export async function loadBeasts(kinds: readonly string[], step: () => void = () => {}): Promise<void> {
  const from = new GLTFLoader(), at = new THREE.Vector3();
  await Promise.all(kinds.map(async (k) => {
    const { scene } = await from.loadAsync(new URL(`../../../assets/models/beasts/${k}.glb`, import.meta.url).href), found: Record<string, THREE.SkinnedMesh> = {}; scene.updateMatrixWorld(true); scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) found[o.name] = o as THREE.SkinnedMesh; });
    const s = found.coat!, map = (m: THREE.SkinnedMesh) => { const t = (m.material as THREE.MeshStandardMaterial).map!; t.anisotropy = 4; return t; }, defs = s.skeleton.bones.map((b): BoneDef => ({ name: b.name, at: b.getWorldPosition(at).toArray() as V3, ...((b.parent as THREE.Bone).isBone ? { up: b.parent!.name } : {}) }));
    if (!/seal|croc|crab/.test(k)) limber(defs, [s.geometry, ...(found.fur ? [found.fur.geometry] : [])]);
    bodies.set(k, { skin: s.geometry, fur: found.fur?.geometry ?? null, defs, mat: coat(map(s)), pelt: found.fur ? pelt(map(found.fur)) : null, map: map(s) }); step();
  }));
}
/** A posable animal of this kind. */
export function creature(kind: string): Rig {
  const b = bodies.get(kind)!, r = rig(b.skin, b.defs, b.mat);
  if (b.fur) { const m = new THREE.SkinnedMesh(b.fur, b.pelt!); m.bind(r.mesh.skeleton, r.mesh.bindMatrix); m.receiveShadow = true; m.frustumCulled = false; r.root.add(m); } return r;
}
/** Part of an animal for its picture: the triangles on the bones whose names match, tinted, cut off smoothly a little (`cut[2]`) behind the collar at height and depth `cut`. */
export function portrait(kind: string, bones: RegExp, [r, g, b] = [1, 1, 1], cut?: V3): THREE.BufferGeometry {
  const q = bodies.get(kind)!, si = q.skin.attributes.skinIndex!, at = q.skin.attributes.position!, NY = -0.534, NZ = -0.846, past = (y: number, z: number) => (cut ? (y - cut[0]) * NY + (z - cut[1]) * NZ - cut[2] : -1);
  const geo = tinted([[q.skin, q.map, '#ffffff', (i) => bones.test(q.defs[si.getX(i)]!.name) && past(at.getY(i), at.getZ(i)) < 0.12]]), t = geo.attributes.tone!, p = geo.attributes.position!;
  for (let i = 0; i < t.count; i++) { t.setXYZ(i, t.getX(i) * r!, t.getY(i) * g!, t.getZ(i) * b!); const d = past(p.getY(i), p.getZ(i)); if (d > 0) p.setXYZ(i, p.getX(i), p.getY(i) - d * NY, p.getZ(i) - d * NZ); } return geo;
}
