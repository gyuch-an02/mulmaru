// The survivor's body: a sculpted, textured model made in Blender (tools/hero), worn in parts on the game's own skeleton.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PACKS, TROUSERS, TIPS, FABRIC, DYES, IRISES, SEATS, shapesOf, SHIRTS, SKINS, type Look } from '../../sim/look.ts';
import { rig, tinted, type BoneDef, type Rig } from './flesh.ts';
import { G, T, THREE, type V3 } from './shape.ts';

/** Clothes that show, and whose they are. */
export interface Outfit { tint: number; body: string; head: string; back?: string; feet?: string; look?: Look }
const lookOf = (o: Outfit) => o.look ?? SEATS[o.tint] ?? SEATS[0]!;
/** Parts that are cut out by the alpha of their picture. */
const CUT = (part: string) => /^(hair|beard|brows|lashes)/.test(part);
/** The colour each coat gives the one coat model. */
const COATS: Record<string, string> = { raincoat: '#b9a980', coat: '#5a626c', fur_coat: '#84705e', scale_vest: '#66704f', white_cloak: '#d8d4ca' };
const FURRED = new Set(['fur_coat', 'white_cloak']);
/** Which parts are on for these clothes. */
function worn(part: string, o: Outfit): boolean {
  const { body, head } = o, l = lookOf(o); if (part.startsWith('brows')) return part === (l.sex === 'f' ? 'brows_f' : 'brows'); if (part === 'skin_f' || part === 'skin') return false; if (part === 'hair' || part === 'locks') return l.hair === 'crop' && (part === 'hair' || !head); if (part.startsWith('hair_')) return part === `hair_${hairBase[l.hair] ?? l.hair}`; if (part.startsWith('beard_')) return part === `beard_${l.beard}`;
  if (['pack', 'straps', 'straps_c'].includes(part) && !o.back) return false;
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
  const on = p.shapes.filter(([k]) => by[k]); const slope = by.eyeSlope ?? 0;
  const eyePart = slope && (p === parts.get('skin') || p === parts.get('eyes') || p === parts.get('lashes'));
  if (!eyePart && !on.length && hat === Infinity) return p.geo; const g = p.geo, was = g.attributes.position!.array as Float32Array, P = Float32Array.from(was), weld = (p.weld ??= welded(g));
  for (const [k, step, at, n, bytes] of on) { const w = by[k]! * step, I = new Uint16Array(packed, at, n), D = bytes === 2 ? new Int16Array(packed, at + n * 2, n * 3) : new Int8Array(packed, at + n * 2, n * 3); for (let i = 0; i < n; i++) { const q = I[i]! * 3; P[q] = P[q]! + D[i * 3]! * w; P[q + 1] = P[q + 1]! + D[i * 3 + 1]! * w; P[q + 2] = P[q + 2]! + D[i * 3 + 2]! * w; } }
  if (eyePart) for (let i = 0; i < P.length; i += 3) {
    // Rotate both lids, lashes and the eye together, fading into the bridge and temples.
    const x = Math.abs(was[i]!), dx = x - 0.031, dy = was[i + 1]! - 1.598;
    const fade = (v: number) => Math.min(1, Math.max(0, v));
    const w = fade((0.036 - Math.abs(dx)) / 0.016) * fade((0.022 - Math.abs(dy)) / 0.013) * fade((was[i + 2]! - 0.096) / 0.017) * fade(x / 0.012);
    const a = slope * 0.205 * w;
    P[i] = P[i]! + Math.sign(was[i]!) * (dx * (Math.cos(a) - 1) - dy * Math.sin(a));
    P[i + 1] = P[i + 1]! + dx * Math.sin(a) + dy * (Math.cos(a) - 1);
  }
  if (hat < Infinity) for (let i = 0; i < P.length; i += 3) { const k = Math.min(1, Math.max(0, (P[i + 1]! - hat) / 0.03)); if (!k) continue; const s = 1 - k * 0.24; P[i] = P[i]! * s; P[i + 2] = HEAD_Z + (P[i + 2]! - HEAD_Z) * s; P[i + 1] = P[i + 1]! - k * (P[i + 1]! - hat) * 0.22; }
  const I = g.index!.array, a = smooth(was, I, weld), b = smooth(P, I, weld), n0 = g.attributes.normal!.array as Float32Array, N = new Float32Array(P.length); for (let i = 0; i < weld.length; i++) { const w = weld[i]! * 3, q = i * 3, x = n0[q]! + b[w]! - a[w]!, y = n0[q + 1]! + b[w + 1]! - a[w + 1]!, z = n0[q + 2]! + b[w + 2]! - a[w + 2]!, l = Math.hypot(x, y, z) || 1; N[q] = x / l; N[q + 1] = y / l; N[q + 2] = z / l; }
  const out = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(g.attributes)) out.setAttribute(k, v); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setIndex(g.index); for (const q of g.groups) out.addGroup(q.start, q.count, q.materialIndex); out.userData.own = true; return out;
}
/** The middle of the skull from front to back, in metres. */
const HEAD_Z = 0.03;

/** What brings the middle grey of the hair pictures back to one. */
const GREY = 4.6;
/** How high above the ground the shoulder cut ends, metres on the unscaled body. */
const LOB = 1.44;
const BEARD: Record<string, number> = { stubble: 0.45, short: 1, full: 1, lip: 0.3, chin: 0.45 };
/** How strongly brows and lashes are laid on: their pictures are thin. */
const HAIRS_ON = 1.9;
/** What is dyed with the pack. */
const PACK = new Set(['pack', 'straps', 'straps_c']);
/** The stuff a piece is made of. Colours are uniforms, so every look shares one shader for each kind. */
function cloth(name: string, o: Outfit): THREE.Material {
  const part = name.replace(/_\d+$/, ''), l = lookOf(o), hairy = /^(hair|beard|locks|brows)/.test(part), col = PACK.has(part) ? PACKS[l.pack]![1] : part === 'legs' ? (l.legs ? TROUSERS[l.legs]![1] : FABRIC[l.pants]!) : part === 'boots' ? FABRIC[l.boots]! : part === 'coat' ? COATS[o.body]! : part === 'top' || part === 'inner' ? SHIRTS[l.shirt]![1] : part === 'skin' ? SKINS[l.skin]![1] : hairy ? DYES[l.dye]! : part === 'eyes' ? IRISES[l.eyes]![1] : '#ffffff', key = `${name}|${col}|${part === "boots" ? (o.feet || l.pants + 10 * l.legs) : ""}|${l.weathered ?? 0}|${hairy ? l.tips : 0}${hairy && l.hair === 'lob' ? '|lob' : ''}${part === 'skin' ? `|${l.sex}|${l.beard}|${l.dye}|${l.face.age ?? 0}` : ''}`, had = mats.get(key); if (had) return had;
  const { map, normal, rough } = parts.get(name)!, cut = CUT(part), m = new THREE.MeshStandardNodeMaterial({ roughness: rough, side: cut || /^(top|coat|inner|locks|collar|palm_hat)$/.test(part) ? THREE.DoubleSide : THREE.FrontSide }), her = part === 'skin' && l.sex === 'f', t = T.texture(her ? herSkin : map), tone = T.uniform(new THREE.Color(col).multiplyScalar(hairy ? GREY : 1)); let c: any = t.rgb.mul(tone); m.shadowSide = THREE.BackSide;
  if (part === 'eyes') {
    // The two irises occupy opposite corners of the original eye texture.
    const uv = T.uv(), d = uv.sub(T.vec2(0.29, 0.709)).length().min(uv.sub(T.vec2(0.706, 0.298)).length());
    const iris = T.smoothstep(0.033, 0.044, d).mul(T.smoothstep(0.099, 0.116, d).oneMinus());
    c = T.mix(t.rgb, tone.mul(t.r.mul(3.6).add(0.12).min(1.02)), iris);
  }
  if (part === 'skin') {
    const pos = T.positionGeometry, x = pos.x.abs(), y = pos.y.sub(her ? 1.59 : 1.598);
    const line = (d: any) => T.smoothstep(0.0002, 0.00105, d.abs()).oneMinus();
    const brow = y.add(x.mul(x).mul(1.9)).add(T.sin(x.mul(240)).mul(0.00065));
    const forehead = line(brow.sub(0.036)).mul(T.smoothstep(0.008, 0.036, x).oneMinus()).add(line(brow.sub(0.043).add(T.sin(pos.x.mul(130)).mul(0.001))).mul(T.smoothstep(0.018, 0.047, x).oneMinus())).add(line(brow.sub(0.05)).mul(T.smoothstep(0.014, 0.038, x).oneMinus()));
    const dx = x.sub(0.046);
    const corners = line(y.sub(dx.mul(0.28))).add(line(y.add(dx.mul(0.24)))).add(line(y.add(dx.mul(0.65)))).mul(T.smoothstep(0, 0.006, dx)).mul(T.smoothstep(0.009, 0.022, dx).oneMinus());
    const lower = line(y.add(0.011).sub(x.sub(0.032).abs().pow(2).mul(15))).mul(T.smoothstep(0.009, 0.019, x.sub(0.032).abs()).oneMinus());
    const strength = ((l.face.age ?? 0) + 1) * 0.5;
    c = c.mul(forehead.add(corners).add(lower).min(1).mul(T.smoothstep(0.073, 0.11, pos.z)).mul(T.uniform(0.49 * strength ** 2)).oneMinus());
  } /* The picture of the skin says in its alpha where a beard grows. */ if (part === 'skin' && !her) c = T.mix(c, T.uniform(new THREE.Color(DYES[l.dye]!)), t.a.oneMinus().mul(2).mul(T.uniform(BEARD[l.beard] ?? 0)));
  // Casual cotton shirt, denim cuffs and low canvas shoes until boots are equipped.
  const h = T.positionGeometry.y;
  if (part === 'top') {
    // The folds stay dark: on pale cloth the sky would turn them blue.
    const cloth = T.mix(T.float(0.2), T.float(0.94), T.smoothstep(0.06, 0.48, T.luminance(t.rgb)));
    c = tone.mul(cloth);
  }
  if (part === 'legs') c = tone.mul(T.luminance(t.rgb).mul(0.65).add(0.26));
  if (part === 'boots' && !o.feet) {
    const denim = T.uniform(new THREE.Color(l.legs ? TROUSERS[l.legs]![1] : FABRIC[l.pants]!)).mul(T.luminance(t.rgb).add(0.26));
    const sole = T.vec3(0.69, 0.66, 0.58);
    const shoe = T.mix(sole, tone.mul(T.luminance(t.rgb).add(0.53)), T.smoothstep(0.026, 0.031, h));
    c = T.mix(shoe, denim, T.smoothstep(0.112, 0.119, h));
  }
  const wear = l.weathered ?? 0;
  if (part === 'skin') {
    if (wear) c = c.mul(T.vec3(1 - wear * 0.045, 1 - wear * 0.085, 1 - wear * 0.11));
  }
  if (l.tips && /^(hair|locks)/.test(part)) {
    const end = /long01|braid01|ponytail/.test(part) ? 1.38 : 1.56;
    const dye = T.uniform(new THREE.Color(TIPS[l.tips]!).multiplyScalar(GREY));
    c = T.mix(t.rgb.mul(dye), c, T.smoothstep(end, 1.68, T.positionGeometry.y));
  }
  if (wear && /^(top|legs|boots|coat|inner)$/.test(part)) {
    const mud = T.smoothstep(0.2, 0.84, t.g.mul(0.7).add(T.positionGeometry.y.mul(0.4))).oneMinus();
    c = T.mix(c, c.mul(T.vec3(0.62, 0.47, 0.3)), mud.mul(wear / 3));
  }
  m.colorNode = c; m.emissiveNode = c.mul(T.mix(T.float(0.14), T.float(0.03), G.night)); if (normal) { m.normalMap = normal; m.normalScale.setScalar(1.3); } if (/^(brows|lashes)/.test(part)) { /* fine hairs are laid over the skin, not cut out */ m.transparent = true; m.depthWrite = false; m.opacityNode = t.a.mul(HAIRS_ON).min(1); } else if (cut) { const kept = t.a.greaterThan(part.startsWith('hair') ? 0.52 : 0.32); /* the shoulder cut: long hair ending in uneven strands */ m.maskNode = l.hair === 'lob' ? kept.and(T.positionGeometry.y.greaterThan(T.luminance(t.rgb).mul(0.03).add(LOB))) : kept; } mats.set(key, m); return m;
}

/** A posable survivor in these clothes and this look. Throw it away with `shed`. */
const hairBase: Record<string, string> = { twins: 'bob02', sidepony: 'bob02', halfup: 'long01', lob: 'long01' };
/** Refit the ponytail to the sides or the crown. Keep the original weights, UVs and highlights. */
function tiedHair(by: Record<string, number>, side: number, long: boolean) {
  const part = parts.get('hair_ponytail01')!, original = shaped(part, by);
  const g = original === part.geo ? original.clone() : original;
  const p = g.attributes.position!, index = g.index!, triangles: number[] = [];
  const tail = (i: number) => p.getZ(i) < -0.045 && p.getY(i) < 1.645;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    if (tail(a) && tail(b) && tail(c)) triangles.push(a, b, c);
  }
  g.setIndex(triangles);
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, Math.min(1, (1.64 - p.getY(i)) / 0.29));
    const sweep = Math.sin(t * Math.PI * 0.88);
    const taper = Math.min(1, 0.2 + t * 2.7);
    const x = p.getX(i) * taper * (side ? 0.88 : 0.78) + side * (0.048 + 0.071 * sweep + 0.026 * t);
    const y = p.getY(i) + (side ? -0.028 : 0.032) - (long ? 0.124 : 0) * t;
    const z = p.getZ(i) + (side ? 0.076 + t * 0.131 : 0.012 * (1 - t) - 0.022 * sweep);
    p.setXYZ(i, x, y, z);
  }
  g.userData.own = true;
  return g;
}
export function survivor(o: Outfit): Rig {
  const by = shapesOf(lookOf(o)), sets = defs.map((d) => { const at = [...d.at] as V3; for (const [k, j] of Object.entries(joints)) if (by[k] && j[d.name]) for (let i = 0; i < 3; i++) at[i] = at[i]! + j[d.name]![i]! * by[k]!; return { ...d, at }; });
  const r = rig(shaped(parts.get('skin')!, by), sets, cloth('skin', o)); let hat = Infinity; if (o.head.endsWith('_hat')) for (const [k, p] of parts) if (k.replace(/_\d+$/, '') === o.head) { p.geo.computeBoundingBox(); hat = Math.min(hat, p.geo.boundingBox!.min.y + 0.03); }
  for (const [k, p] of parts) { if (!worn(k.replace(/_\d+$/, ''), o)) continue; let geo = shaped(p, by, k.startsWith('hair_') ? hat : undefined);
    if (k.startsWith('hair_long01')) { /* without a pack the back of the shirt came through the hair */
      if (geo === p.geo) { geo = geo.clone(); geo.userData.own = true; }
      const at = geo.attributes.position!; for (let j = 0; j < at.count; j++) if (at.getZ(j) < 0) at.setZ(j, at.getZ(j) - 0.035 * Math.min(1, Math.max(0, (1.47 - at.getY(j)) / 0.12)));
    }
    const m = new THREE.SkinnedMesh(geo, cloth(k, o)); m.bind(r.mesh.skeleton, r.mesh.bindMatrix); m.castShadow = !/^(lashes|brows|eyes)/.test(k); m.receiveShadow = true; m.frustumCulled = false; r.root.add(m); }
  const style = lookOf(o).hair;
  for (const side of style === 'twins' ? [-1, 1] : style === 'sidepony' ? [1] : style === 'halfup' ? [0] : []) {
    const tail = new THREE.SkinnedMesh(tiedHair(by, side, style === 'sidepony'), cloth('hair_ponytail01', o));
    tail.bind(r.mesh.skeleton, r.mesh.bindMatrix);
    tail.castShadow = tail.receiveShadow = true;
    tail.frustumCulled = false;
    r.root.add(tail);
  }
  return r;
}
/** Frees what was made for one body alone. */
export function shed(r: Rig) { r.root.traverse((o) => { const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (g?.userData.own) g.dispose(); }); }

/** One piece of clothing by itself, coloured corner by corner, for its picture. */
export function clothing(k: string): THREE.BufferGeometry {
  const hide = k === 'hide_trousers' ? '#c79a6c' : k === 'hide_vest' ? '#b98a5e' : k === 'sweater' ? '#8d8a7c' : k === 'fur_boots' ? '#d8a878' : '#ffffff', on = (p: string) => (k.endsWith('_hat') ? p === k : /boots/.test(k) ? p === 'boots' : /trousers/.test(k) ? p === 'legs' : k in COATS ? p === 'coat' || (p === 'collar' && FURRED.has(k)) : p === 'top');
  return tinted([...parts].filter(([n]) => on(n.replace(/_\d+$/, ''))).map(([n, p]) => [p.geo, p.map, n === 'coat' ? COATS[k]! : n === 'top' && hide === '#ffffff' ? SHIRTS[0]![1] : hide]));
}
