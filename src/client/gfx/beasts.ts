// The animals' bodies: sculpted, painted and furred in Blender (tools/beasts), posed here on the game's own skeleton.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { coatOf, dressed, EYES, gaze, groom, plump, thin } from './fluff.ts';
import { rig, tinted, type BoneDef, type Rig } from './flesh.ts';
import { MOUTHS, openMouth, wet } from './maw.ts';
import { G, T, THREE, type V3 } from './shape.ts';

/** Every animal there is a model of; variants are bodies of their own. */
export const KINDS = ['dog', 'wolf', 'deer', 'bear', 'boar', 'goat', 'rabbit', 'seal', 'croc', 'crab', 'white_wolf', 'old_bear', 'old_croc', 'fox', 'nanny', 'hen', 'pony', 'pony_chestnut', 'pony_black', 'pony_pied', 'tiger', 'cat_cheese', 'cat_mackerel', 'cat_calico', 'cat_tuxedo', 'otter', 'crane', 'snake', 'imugi'] as const;
interface Body { skin: THREE.BufferGeometry; fur: THREE.BufferGeometry | null; defs: BoneDef[]; mat: THREE.Material; pelt: THREE.Material | null; map: THREE.Texture; /** what lies behind the lips of one that bites */ maw?: THREE.BufferGeometry }
const bodies = new Map<string, Body>();

/** How far the dog's mouth is open, 0 to 1: what lies between her lips is dark then. */
export const GAPE = T.uniform(0);
/** Where a cat's eyes are as it was sculpted, in metres: how far from the middle, how high, half their width and height. */

/** How far over its eyes, in the picture of its coat, lies the fur that its lids are made of: left and right. */
function brow(g: THREE.BufferGeometry): [THREE.Vector2, THREE.Vector2] {
  const p = g.attributes.position!, uv = g.attributes.uv!, near = (x: number, y: number) => { let best = 1e9, k = 0; for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i) - x, p.getY(i) - y) + (p.getZ(i) < EYES.z ? 1 : 0); if (d < best) { best = d; k = i; } } return [new THREE.Vector2(uv.getX(k), uv.getY(k)), p.getY(k)] as const; };
  return [1, -1].map((s) => { const [a, y] = near(EYES.x * s, EYES.y), [b, z] = near(EYES.x * s, EYES.y + EYES.h * 2.5); return b.clone().sub(a).multiplyScalar(EYES.h * 2.5 / Math.max(1e-4, z - y)); }) as [THREE.Vector2, THREE.Vector2];
}
/** The eyes of a cat are painted on, so its lids are too: fur comes down over them, to a dark line when they are shut. Each cat shuts its own (`lid` of the mesh, 0 to 1). */
function lids(kind: string, m: THREE.MeshStandardNodeMaterial, map: THREE.Texture, [l, r]: [THREE.Vector2, THREE.Vector2]) {
  const p = T.positionGeometry.toVarying('vEye'), shut = (T.uniform(0) as any).onObjectUpdate(({ object }: { object: THREE.Object3D }) => object.userData.lid ?? 0), u = p.x.abs().sub(EYES.x).div(EYES.w), v = p.y.sub(EYES.y).div(EYES.h), eye = T.smoothstep(1.06, 0.97, u.mul(u).add(v.mul(v)).sqrt()).mul(T.step(EYES.z, p.z)), low = T.mix(T.float(1.15), u.mul(u).mul(0.35).sub(0.5), shut), over = T.max(T.smoothstep(low.sub(0.06), low.add(0.06), v), T.smoothstep(0.75, 0.93, shut)).mul(eye), line = T.smoothstep(0.24, 0.08, v.sub(low).abs()).mul(eye).mul(T.smoothstep(0, 0.1, shut)), to = T.mix(T.vec2(r.x, r.y), T.vec2(l.x, l.y), T.step(0, p.x));
  const ball = gaze(kind, u, v, p.x.sub(T.sign(p.x).mul(EYES.x)).div(EYES.w)), fur = T.texture(map, T.uv().add(to)).rgb.mul(0.94), on = (c: any) => T.mix(T.mix(T.mix(c, ball, eye), fur, over), T.vec3(0.012, 0.01, 0.009), line), most = T.max(over, line); m.roughnessNode = T.mix(m.roughnessNode as any, T.float(0.14), eye); m.emissiveNode = T.mix(m.emissiveNode as any, ball.mul(T.mix(T.float(0.12), T.float(0.03), G.night)), eye); m.colorNode = on(m.colorNode); m.roughnessNode = T.mix(m.roughnessNode as any, T.float(0.9), most); m.emissiveNode = (m.emissiveNode as any).mul(most.oneMinus()); return m;
}
/** The coat as painted; the alpha of the picture says how dull it is, so eyes and noses shine. */
function coat(map: THREE.Texture, mouth = false, relief = 0, lips = '' as '' | 'furred' | 'bare'): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.FrontSide }), t = T.texture(map); m.shadowSide = THREE.BackSide; m.colorNode = t.rgb; m.roughnessNode = T.mix(T.float(0.12), T.float(0.86), T.smoothstep(0.15, 0.95, t.a)); m.emissiveNode = t.rgb.mul(T.mix(T.float(0.14), T.float(0.03), G.night));
  /* On a snake the duller a spot the deeper it lies: seams between scales and shields. */ if (relief) m.normalNode = T.bumpMap(t.a.oneMinus(), T.float(relief));
  if (mouth) { const k = T.attribute('maw', 'float').toVarying('vMaw'), in_ = T.smoothstep(0.06, 0.2, k).mul(T.smoothstep(0.94, 0.8, k)).mul(GAPE); m.colorNode = T.mix(t.rgb, T.vec3(0.045, 0.012, 0.012), in_); m.emissiveNode = (m.emissiveNode as any).mul(in_.oneMinus()); }
  /* The edge of the lips is bare and black. A wolf's are hidden by its fur all but the corner. */ if (lips) { const k = T.smoothstep(0.0055, 0.0008, T.attribute('lip', 'float').toVarying('vLip')).mul(lips === 'furred' ? T.attribute('front', 'float').toVarying('vFront').mul(-0.25).add(0.9) : 0.9); m.colorNode = T.mix(t.rgb, T.vec3(0.012, 0.009, 0.009), k); m.emissiveNode = (m.emissiveNode as any).mul(k.oneMinus()); } return m;
}
/** Tufts cut out by their picture (only its outline: its grey would make them darker than the skin), in the colour of the skin they grow from. */
function pelt(map: THREE.Texture): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), c = T.attribute('color', 'vec4').rgb.toVarying('vPelt'); m.colorNode = c; m.emissiveNode = c.mul(T.mix(T.float(0.14), T.float(0.03), G.night)); m.maskNode = T.texture(map).bias(-1.2).a.greaterThan(0.5);
  // Both faces of a tuft are lit like the skin beneath it, turned with the bones.
  m.normalNode = T.transformNormalToView(T.normalLocal).toVarying('vLie').normalize(); return m;
}

/** Gives a body one more joint, `name` at `at`, that takes over from bone `from` as much of every corner as `share` says. */
function joint(defs: BoneDef[], coats: THREE.BufferGeometry[], from: string, name: string, at: V3, share: (x: number, y: number, z: number) => number) {
  const old = defs.findIndex((d) => d.name === from), now = defs.length; defs.push({ name, at, up: from });
  for (const g of coats) { const p = g.attributes.position!, I = g.attributes.skinIndex!, W = g.attributes.skinWeight!; for (let i = 0; i < p.count; i++) { const k = share(p.getX(i), p.getY(i), p.getZ(i)); if (!k) continue; let b = -1, free = 0; for (let j = 0; j < 4; j++) { if (I.getComponent(i, j) === old && W.getComponent(i, j) > 0) b = j; if (W.getComponent(i, j) < W.getComponent(i, free)) free = j; } if (b < 0) continue; const w = W.getComponent(i, b); if (k > 0.999) { I.setComponent(i, b, now); continue; } if (free === b) continue; /* A fourth bone, if any, pulls least and gives up its place. */ W.setComponent(i, b, w * (1 - k)); I.setComponent(i, free, now); W.setComponent(i, free, w * k); } }
}
const step = THREE.MathUtils.smoothstep;
/** Where the tail of a cat bends besides its root, and over how many metres each joint is spread. */
const TAIL = { at: [[0, 0.194, -0.183], [0, 0.113, -0.209], [0, 0.0645, -0.239]] as V3[], soft: 0.022 };
/** The dog's own joints, in metres of her body: the line of her lips and where her jaw hangs, and the middle of her tail. */
const DOG = { lips: 0.636, soft: 0.006, jaw: [0, 0.645, 0.468] as V3, back: [0.455, 0.49] as const, tip: [0, 0.4, -0.47] as V3, bend: 0.07 };
/** How much of a corner of her head goes with the jaw. */
const jawed = (y: number, z: number) => step(DOG.lips + DOG.soft - y, 0, DOG.soft * 2) * step(z, ...DOG.back);
/** Gives a four-legged body a joint in the small of its back, so it can bend and stretch when it runs. */
function limber(defs: BoneDef[], coats: THREE.BufferGeometry[]) {
  const by = (n: string) => defs.find((d) => d.name === n)!, fore = by('upFL').at, hind = by('upBL').at, z = (fore[2] + hind[2]) / 2 - (fore[2] - hind[2]) * 0.06, half = (fore[2] - hind[2]) * 0.36;
  joint(defs, coats, 'body', 'loin', [0, hind[1] + 0.04, z], (_x, _y, at) => step(z + half - at, 0, half * 2)); for (const n of ['upBL', 'upBR', 'tail']) by(n).up = 'loin';
}

/** Fetches the bodies of these animals; everything else here needs them. */
export async function loadBeasts(kinds: readonly string[]): Promise<void> {
  const from = new GLTFLoader(), at = new THREE.Vector3();
  await Promise.all(kinds.map(async (k) => {
    const { scene } = await from.loadAsync(new URL(`../../../assets/models/beasts/${k}.glb`, import.meta.url).href), found: Record<string, THREE.SkinnedMesh> = {}; scene.updateMatrixWorld(true); scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) found[o.name] = o as THREE.SkinnedMesh; });
    const s = found.coat!, map = (m: THREE.SkinnedMesh) => { const t = (m.material as THREE.MeshStandardMaterial).map!; t.anisotropy = 4; return t; }, defs = s.skeleton.bones.map((b): BoneDef => ({ name: b.name, at: b.getWorldPosition(at).toArray() as V3, ...((b.parent as THREE.Bone).isBone ? { up: b.parent!.name } : {}) }));
    if (!/seal|croc|crab|hen|crane|snake|imugi/.test(k)) limber(defs, [s.geometry, ...(found.fur ? [found.fur.geometry] : [])]);
    if (k === 'dog') { const all = [s.geometry, ...(found.fur ? [found.fur.geometry] : [])], from = defs.find((d) => d.name === 'tail')!.at, [, dy, dz] = DOG.tip.map((v, i) => v - from[i]!) as V3, l = Math.hypot(dy, dz); joint(defs, all, 'tail', 'tip', DOG.tip, (_x, y, z) => step(((y - from[1]) * dy + (z - from[2]) * dz) / l, l - DOG.bend, l + DOG.bend)); joint(defs, all, 'head', 'jaw', DOG.jaw, (_x, y, z) => jawed(y, z)); const p = s.geometry.attributes.position!; s.geometry.setAttribute('maw', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => jawed(p.getY(i), p.getZ(i))), 1)); }
    if (k.startsWith('cat_')) { found.fur = undefined!; const all = [s.geometry]; let up = 'tail', from = defs.find((d) => d.name === 'tail')!.at; TAIL.at.forEach((to, i) => { const a = from, dy = to[1] - a[1], dz = to[2] - a[2], l = Math.hypot(dy, dz), name = `tail${i + 2}`; joint(defs, all, up, name, to, (_x, y, z) => step(((y - a[1]) * dy + (z - a[2]) * dz) / l, l - TAIL.soft, l + TAIL.soft)); up = name; from = to; }); }
    let fluff: THREE.BufferGeometry | null = null; if (k.startsWith('cat_')) { fluff = groom(s.geometry, defs); for (const d of defs) d.at = plump(d.at); }
    const maw = MOUTHS[k] ? openMouth(k, s.geometry, found.fur?.geometry ?? null, defs) : undefined;
    bodies.set(k, { ...(maw && { maw }), skin: s.geometry, fur: fluff ?? found.fur?.geometry ?? null, defs, mat: k.startsWith('cat_') ? lids(k, coat(map(s)), map(s), brow(s.geometry)) : coat(map(s), k === 'dog', k === 'snake' ? 0.006 : k === 'imugi' ? 0.022 : 0, !maw ? '' : /wolf/.test(k) ? 'furred' : 'bare'), pelt: fluff ? coatOf(map(s)) : found.fur ? pelt(map(found.fur)) : null, map: map(s) });
  }));
}
/** The dog's tongue, out over the front teeth and hanging: it lies along the jaw and is drawn in by making it shorter. */
function tongue(): THREE.Mesh {
  const rows = 14, across = 7, at: number[] = [], ix: number[] = []; for (let i = 0; i < rows; i++) { const k = i / (rows - 1), z = 0.03 + 0.125 * Math.min(1, k * 1.35) + 0.012 * Math.max(0, k - 0.74), y = -0.004 - 0.3 * Math.max(0, k - 0.62) ** 1.5, w = 0.0205 * Math.sqrt(1 - 0.93 * Math.max(0, (k - 0.72) / 0.28) ** 2.4); for (const s of [1, -1]) for (let j = 0; j < across; j++) { const u = j / (across - 1) * 2 - 1; at.push(u * w, y + s * 0.003 * (1 - u * u) - (s > 0 ? 0.0035 * (1 - Math.abs(u)) : 0), z); } }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < across - 1; j++) for (const f of [0, across]) { const a = i * across * 2 + f + j, b = a + 1, c = a + across * 2, d = c + 1; if (f) ix.push(a, b, c, b, d, c); else ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ color: '#c4606a', roughness: 0.35, side: THREE.DoubleSide })); m.name = 'tongue'; m.visible = false; return m;
}
/** One that wears the body of another. */
const BODY: Record<string, string> = { cat_kitten: 'cat_cheese' };
/** A kitten: how big beside a grown cat, and how much bigger its head is for that. */
export const KITTEN = { size: 0.62, head: 1.3 };
/** The skin of a kind, as it stands. */
export const skinOf = (kind: string) => bodies.get(kind)!.skin;
let flesh: THREE.Material | undefined;
/** A posable animal of this kind. */
export function creature(kind: string): Rig {
  const b = bodies.get(BODY[kind] ?? kind)!, r = rig(b.skin, b.defs, b.mat);
  if (b.fur) { const m = new THREE.SkinnedMesh(b.fur, b.pelt!); m.bind(r.mesh.skeleton, r.mesh.bindMatrix); m.receiveShadow = true; m.frustumCulled = false; if (b.fur.userData.layer) thin(m); r.root.add(m); }
  if (b.maw) { const m = new THREE.SkinnedMesh(b.maw, (flesh ??= wet())); m.bind(r.mesh.skeleton, r.mesh.bindMatrix); m.name = 'maw'; m.receiveShadow = true; m.frustumCulled = false; m.visible = false; r.root.add(m); }
  else if (r.bones.jaw) r.bones.jaw.add(tongue()); return r;
}
/** Part of an animal for its picture: the triangles on the bones whose names match, tinted, cut off smoothly a little (`cut[2]`) behind the collar at height and depth `cut`. */
export function portrait(kind: string, bones: RegExp, [r, g, b] = [1, 1, 1], cut?: V3): THREE.BufferGeometry {
  const q = bodies.get(BODY[kind] ?? kind)!, si = q.skin.attributes.skinIndex!, at = q.skin.attributes.position!, NY = -0.534, NZ = -0.846, past = (y: number, z: number) => (cut ? (y - cut[0]) * NY + (z - cut[1]) * NZ - cut[2] : -1);
  /* a kitten's head is bigger for its body, as its bones make it in the game */ const o = new THREE.Vector3(...(q.defs.find((d) => d.name === 'head')?.at ?? [0, 0, 0])), sw = q.skin.attributes.skinWeight!, head = (v: THREE.Vector3, i: number) => { if (kind !== 'cat_kitten') return v; let k = 0; for (let j = 0; j < 4; j++) if (sw.getComponent(i, j) > 0 && /head|ear/.test(q.defs[si.getComponent(i, j)]!.name)) k += sw.getComponent(i, j); return v.sub(o).multiplyScalar(1 + (KITTEN.head - 1) * k).add(o); }, cat = kind.startsWith('cat_');
  const geo = cat ? dressed(BODY[kind] ?? kind, q.map, q.skin, head) : tinted([[q.skin, q.map, '#ffffff', (i) => bones.test(q.defs[si.getX(i)]!.name) && past(at.getY(i), at.getZ(i)) < 0.12]]); const t = geo.attributes.tone!, p = geo.attributes.position!;
  for (let i = 0; i < t.count; i++) { t.setXYZ(i, t.getX(i) * r!, t.getY(i) * g!, t.getZ(i) * b!); const d = past(p.getY(i), p.getZ(i)); if (d > 0) p.setXYZ(i, p.getX(i), p.getY(i) - d * NY, p.getZ(i) - d * NZ); } return geo;
}
