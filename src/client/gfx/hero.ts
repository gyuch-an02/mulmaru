// The survivor's body: a sculpted, textured model made in Blender (tools/hero), worn in parts on the game's own skeleton.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DYES, IRISES, PACKS, SEATS, shapesOf, SHIRTS, SKINS, TROUSERS, type Look } from '../../sim/look.ts';
import { rig, tinted, type BoneDef, type Rig } from './flesh.ts';
import { G, T, THREE, type V3 } from './shape.ts';

/** Clothes that show, and whose they are. */
export interface Outfit { tint: number; body: string; head: string; look?: Look }
const lookOf = (o: Outfit) => o.look ?? SEATS[o.tint] ?? SEATS[0]!;
/** Parts that are cut out by the alpha of their picture. */
const CUT = (part: string) => /^(hair|beard|brows|lashes)/.test(part);
/** The colour each coat gives the one coat model. */
const COATS: Record<string, string> = { raincoat: '#b9a980', coat: '#5a626c', fur_coat: '#84705e', scale_vest: '#66704f', white_cloak: '#d8d4ca' };
const FURRED = new Set(['fur_coat', 'white_cloak']);
/** Which parts are on for these clothes. */
function worn(part: string, o: Outfit): boolean {
  const { body, head } = o, l = lookOf(o); if (part.startsWith('brows')) return part === (l.sex === 'f' ? 'brows_f' : 'brows'); if (part === 'skin_f' || part === 'skin') return false; if (part === 'hair' || part === 'locks') return l.hair === 'crop' && (part === 'hair' || !head); if (part.startsWith('hair_')) return part === `hair_${l.hair}`; if (part.startsWith('beard_')) return part === `beard_${l.beard}`;
  const coat = body in COATS; if (part.endsWith('_hat')) return part === head; if (part === 'collar') return FURRED.has(body); if (part === 'coat' || part === 'inner' || part === 'straps_c') return coat; if (part === 'top' || part === 'straps') return !coat; return true;
}

/** One way a piece can move: its name, metres to a step, where it is in the packed numbers, how many corners, bytes to a number. */
type Shape = [name: string, step: number, at: number, n: number, bytes: number];
interface Part { geo: THREE.BufferGeometry; map: THREE.Texture; normal: THREE.Texture | null; rough: number; shapes: Shape[]; /** corners in the same place share a number, so a seam stays closed */ weld?: Uint32Array }
const parts = new Map<string, Part>(); let packed: ArrayBuffer, joints: Record<string, Record<string, V3>> = {}, defs: BoneDef[] = [], herSkin: THREE.Texture;
const mats = new Map<string, THREE.Material>();

/** Fetches the model; everything else here needs it. */
export async function loadHero(): Promise<void> {
  const { scene, parser } = await new GLTFLoader().loadAsync(new URL('../../../assets/models/hero.glb', import.meta.url).href), more = scene.userData as { joints: typeof joints; shapes: number }; scene.updateMatrixWorld(true); const at = new THREE.Vector3(); joints = more.joints; packed = await parser.getDependency('bufferView', more.shapes) as ArrayBuffer;
  scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const s = m.material as THREE.MeshStandardMaterial; if (m.name.startsWith('skin_f')) { herSkin = s.map!; return; } parts.set(m.name, { geo: m.geometry, map: s.map!, normal: s.normalMap, rough: s.roughness, shapes: (m.geometry.userData.shapes as Shape[] | undefined) ?? [] });
    if (!defs.length) defs = m.skeleton.bones.map((b) => ({ name: b.name, at: b.getWorldPosition(at).toArray() as V3, ...((b.parent as THREE.Bone).isBone ? { up: b.parent!.name } : {}) })); });
}

const welded = (g: THREE.BufferGeometry) => { const p = g.attributes.position!, at = new Map<string, number>(), out = new Uint32Array(p.count); for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`; if (!at.has(k)) at.set(k, i); out[i] = at.get(k)!; } return out; };
/** Smooth directions of a surface, one to each welded corner. */
function smooth(P: Float32Array, I: ArrayLike<number>, weld: Uint32Array): Float32Array {
  const N = new Float32Array(P.length); for (let f = 0; f < I.length; f += 3) { const a = weld[I[f]!]! * 3, b = weld[I[f + 1]!]! * 3, c = weld[I[f + 2]!]! * 3, ux = P[b]! - P[a]!, uy = P[b + 1]! - P[a + 1]!, uz = P[b + 2]! - P[a + 2]!, vx = P[c]! - P[a]!, vy = P[c + 1]! - P[a + 1]!, vz = P[c + 2]! - P[a + 2]!, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] = N[q]! + x; N[q + 1] = N[q + 1]! + y; N[q + 2] = N[q + 2]! + z; } }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i]!, N[i + 1]!, N[i + 2]!) || 1; N[i] = N[i]! / l; N[i + 1] = N[i + 1]! / l; N[i + 2] = N[i + 2]! / l; } return N;
}
/** The piece as this body wears it. The same geometry comes back when nothing moves. `hat` presses the hair flat above that height. */
function shaped(p: Part, by: Record<string, number>, hat = Infinity): THREE.BufferGeometry {
  const on = p.shapes.filter(([k]) => by[k]); if (!on.length && hat === Infinity) return p.geo; const g = p.geo, was = g.attributes.position!.array as Float32Array, P = Float32Array.from(was), weld = (p.weld ??= welded(g));
  for (const [k, step, at, n, bytes] of on) { const w = by[k]! * step, I = new Uint16Array(packed, at, n), D = bytes === 2 ? new Int16Array(packed, at + n * 2, n * 3) : new Int8Array(packed, at + n * 2, n * 3); for (let i = 0; i < n; i++) { const q = I[i]! * 3; P[q] = P[q]! + D[i * 3]! * w; P[q + 1] = P[q + 1]! + D[i * 3 + 1]! * w; P[q + 2] = P[q + 2]! + D[i * 3 + 2]! * w; } }
  if (hat < Infinity) for (let i = 0; i < P.length; i += 3) { const k = Math.min(1, Math.max(0, (P[i + 1]! - hat) / 0.03)); if (!k) continue; const s = 1 - k * 0.24; P[i] = P[i]! * s; P[i + 2] = HEAD_Z + (P[i + 2]! - HEAD_Z) * s; P[i + 1] = P[i + 1]! - k * (P[i + 1]! - hat) * 0.22; }
  const I = g.index!.array, a = smooth(was, I, weld), b = smooth(P, I, weld), n0 = g.attributes.normal!.array as Float32Array, N = new Float32Array(P.length); for (let i = 0; i < weld.length; i++) { const w = weld[i]! * 3, q = i * 3, x = n0[q]! + b[w]! - a[w]!, y = n0[q + 1]! + b[w + 1]! - a[w + 1]!, z = n0[q + 2]! + b[w + 2]! - a[w + 2]!, l = Math.hypot(x, y, z) || 1; N[q] = x / l; N[q + 1] = y / l; N[q + 2] = z / l; }
  const out = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(g.attributes)) out.setAttribute(k, v); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setIndex(g.index); for (const q of g.groups) out.addGroup(q.start, q.count, q.materialIndex); out.userData.own = true; return out;
}
/** The middle of the skull from front to back, in metres. */
const HEAD_Z = 0.03;

/** What brings the middle grey of the hair pictures back to one. */
const GREY = 4.6;
const BEARD: Record<string, number> = { stubble: 0.45, short: 1, full: 1, lip: 0.3, chin: 0.45 };
/** How strongly brows and lashes are laid on: their pictures are thin. */
const HAIRS_ON = 1.9;
/** What is dyed with the pack. */
const PACK = new Set(['pack', 'straps', 'straps_c']);
/** The stuff a piece is made of. Colours are uniforms, so every look shares one shader for each kind. */
function cloth(name: string, o: Outfit): THREE.Material {
  const part = name.replace(/_\d+$/, ''), l = lookOf(o), hairy = /^(hair|beard|locks|brows)/.test(part), col = part === 'coat' ? COATS[o.body]! : part === 'top' || part === 'inner' ? SHIRTS[l.shirt]![1] : part === 'legs' ? TROUSERS[l.legs]![1] : PACK.has(part) ? PACKS[l.pack]![1] : part === 'skin' ? SKINS[l.skin]![1] : hairy ? DYES[l.dye]! : part === 'eyes' ? IRISES[l.eyes]![1] : '#ffffff', key = `${name}|${col}${part === 'skin' ? `|${l.sex}|${l.beard}|${l.dye}` : ''}`, had = mats.get(key); if (had) return had;
  const { map, normal, rough } = parts.get(name)!, cut = CUT(part), m = new THREE.MeshStandardNodeMaterial({ roughness: rough, side: cut || /^(top|coat|inner|locks|collar|palm_hat)$/.test(part) ? THREE.DoubleSide : THREE.FrontSide }), her = part === 'skin' && l.sex === 'f', t = T.texture(her ? herSkin : map), tone = T.uniform(new THREE.Color(col).multiplyScalar(hairy ? GREY : 1)); let c: any = t.rgb.mul(tone); m.shadowSide = THREE.BackSide;
  if (part === 'eyes') c = T.mix(c, t.rgb, T.smoothstep(0.1, 0.32, T.luminance(t.rgb))); /* The picture of the skin says in its alpha where a beard grows. */ if (part === 'skin' && !her) c = T.mix(c, T.uniform(new THREE.Color(DYES[l.dye]!)), t.a.oneMinus().mul(2).mul(T.uniform(BEARD[l.beard] ?? 0)));
  m.colorNode = c; m.emissiveNode = c.mul(T.mix(T.float(0.14), T.float(0.03), G.night)); if (normal) { m.normalMap = normal; m.normalScale.setScalar(1.3); } if (/^(brows|lashes)/.test(part)) { /* fine hairs are laid over the skin, not cut out */ m.transparent = true; m.depthWrite = false; m.opacityNode = t.a.mul(HAIRS_ON).min(1); } else if (cut) m.maskNode = t.a.greaterThan(0.32); mats.set(key, m); return m;
}

/** A posable survivor in these clothes and this look. Throw it away with `shed`. */
export function survivor(o: Outfit): Rig {
  const by = shapesOf(lookOf(o)), sets = defs.map((d) => { const at = [...d.at] as V3; for (const [k, j] of Object.entries(joints)) if (by[k] && j[d.name]) for (let i = 0; i < 3; i++) at[i] = at[i]! + j[d.name]![i]! * by[k]!; return { ...d, at }; });
  const r = rig(shaped(parts.get('skin')!, by), sets, cloth('skin', o)); let hat = Infinity; if (o.head.endsWith('_hat')) for (const [k, p] of parts) if (k.replace(/_\d+$/, '') === o.head) { p.geo.computeBoundingBox(); hat = Math.min(hat, p.geo.boundingBox!.min.y + 0.03); }
  for (const [k, p] of parts) { if (!worn(k.replace(/_\d+$/, ''), o)) continue; const m = new THREE.SkinnedMesh(shaped(p, by, k.startsWith('hair_') ? hat : undefined), cloth(k, o)); m.bind(r.mesh.skeleton, r.mesh.bindMatrix); m.castShadow = !/^(lashes|brows|eyes)/.test(k); m.receiveShadow = true; m.frustumCulled = false; r.root.add(m); } return r;
}
/** Frees what was made for one body alone. */
export function shed(r: Rig) { r.root.traverse((o) => { const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (g?.userData.own) g.dispose(); }); }

/** One piece of clothing by itself, coloured corner by corner, for its picture. */
export function clothing(k: string): THREE.BufferGeometry {
  const hide = k === 'hide_trousers' ? '#c79a6c' : k === 'hide_vest' ? '#b98a5e' : k === 'sweater' ? '#8d8a7c' : k === 'fur_boots' ? '#d8a878' : '#ffffff', on = (p: string) => (k.endsWith('_hat') ? p === k : /boots/.test(k) ? p === 'boots' : /trousers/.test(k) ? p === 'legs' : k in COATS ? p === 'coat' || (p === 'collar' && FURRED.has(k)) : p === 'top');
  return tinted([...parts].filter(([n]) => on(n.replace(/_\d+$/, ''))).map(([n, p]) => [p.geo, p.map, n === 'coat' ? COATS[k]! : n === 'top' && hide === '#ffffff' ? SHIRTS[0]![1] : hide]));
}
