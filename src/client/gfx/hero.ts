// The survivor's body: a sculpted, textured model made in Blender (tools/hero), worn in parts on the game's own skeleton.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { letDown } from './hem.ts'; import { sneakerMat, sneakers } from './sneakers.ts'; import { PACKS, TROUSERS, TIPS, FABRIC, DYES, IRISES, SEATS, shapesOf, SHIRTS, SKINS, type Look } from '../../sim/look.ts';
import { base, BREWS } from '../../sim/mix.ts';
import { rig, tinted, type BoneDef, type Rig } from './flesh.ts';
import { bumped, dyed, madeOf as grained, STUFF, G, T, THREE, type V3 } from './shape.ts';

/** Clothes that show, and whose they are. */
export interface Outfit { tint: number; body: string; head: string; back?: string; feet?: string; legs?: string; hands?: string; /** under the coat */ under?: string; look?: Look }
const lookOf = (o: Outfit) => o.look ?? SEATS[o.tint] ?? SEATS[0]!;
/** Parts that are cut out by the alpha of their picture. */
const CUT = (part: string) => /^(hair|beard|brows|lashes)/.test(part);
/** The colour each coat gives the one coat model. */
const COATS: Record<string, string> = { raincoat: '#b9a980', coat: '#5a626c', fur_coat: '#84705e', scale_vest: '#66704f', white_cloak: '#d8d4ca' };
const FURRED = new Set(['fur_coat', 'white_cloak']);
/** What a material makes of the colour of a coat, and of hats, trousers, vests and boots. */
const DYED: Record<string, string> = { cloth: '#5a626c', leather: '#7d5638', sail: '#b9a980', fur: '#84705e', white_pelt: '#d8d4ca', scale: '#66704f' }, HUES: Record<string, string> = { cloth: '#a5a294', leather: '#b98a5e', sail: '#d8cba6', fur: '#927a64', fibre: '#ffffff', scale: '#878a72', white_pelt: '#e2ddd2' };
const madeOf = (k: string) => (k.includes('-') ? BREWS[k]?.parts : undefined), wax = (col: string, parts: string[]) => (parts.at(-1) === 'resin' || parts.at(-1) === 'fat' ? `#${new THREE.Color(col).multiplyScalar(0.72).getHexString()}` : col);
/** The colour of a coat, and whether fur shows at its neck. */
const coatOf = (k: string) => { const q = madeOf(k); return q ? wax(DYED[q[0]!]!, q) : COATS[k]!; }, furred = (k: string) => { const q = madeOf(k); return q ? q[0] === 'fur' || q[0] === 'white_pelt' || q[1] === 'fur' : FURRED.has(k); };
/** The colour of any other garment of picked materials. */
const stuffOf = (k: string) => { const q = madeOf(k); return q && wax(HUES[skin(q)]!, q); }, /** what shows on the outside: white fur is turned out over a hat or a boot */ skin = (q: string[]) => (q[1] === 'white_pelt' ? q[1] : q[0]!);
/** The colour of what is worn on the legs or under a coat, or none for the clothes one came in. */
const wornCol = (k?: string) => (k ? stuffOf(k) ?? PLAINS[k] : undefined), PLAINS: Record<string, string> = { hide_trousers: '#b98a5e', hide_vest: '#b98a5e', sweater: '#8d8a7c' };
const legsOf = (o: Outfit, l: Look) => wornCol(o.legs) ?? (l.legs ? TROUSERS[l.legs]![1] : FABRIC[l.pants]!);
/** What a glove is of, by its material: colour, thickness in metres, cuff. And what is sewn on its palm or on a knee. */
const GLOVE: Record<string, [string, number, string]> = { cloth: ['#b7a68a', 0.003, '#9c8c70'], leather: ['#8f6440', 0.0045, '#6b4d33'], fur: ['#8b6a48', 0.009, '#d8c7a8'], scale: ['#5f6350', 0.0055, '#6b4d33'], gloves: ['#8a7a58', 0.004, '#5b5f52'] }, PATCH: Record<string, string> = { leather: '#5a3822', resin: '#8a4f1c', cloth: '#d2c6a8', bone: '#e6dcc4' };
/** The colour of each kind of strap of a frame. */
export const STRAP: Record<string, string> = dyed({ rope: '#8a7a5a', gut: '#cbb298', leather: '#6b4226' });
/** Colours of the body of a pack and its upper part. */
export const BODY: Record<string, [string, string]> = { knapsack: ['#5a6440', '#4a5335'], fibre: ['#a89a5c', '#8a7d46'], cloth: ['#a08c6a', '#8a7657'], leather: ['#6e452a', '#593621'], sail: ['#bdb49a', '#a59c82'] };
for (const [k, l] of Object.entries(BODY)) for (const c of l) dyed({ [k === 'knapsack' ? 'sail' : k]: c });
/** What a pack made by hand is made of; one that was found has the colour its owner chose. */
const sewn = (o: Outfit) => { const q = o.back ? BREWS[o.back] : undefined; return q?.mix === 'pack' && q.parts[0] !== 'knapsack' ? q.parts : undefined; };
/** The green of the sculpted pack, taken out before another colour is laid on. */
const GREEN = new THREE.Color('#5c5c3c');
const PLAIN_GLOVE: Record<string, string> = { wraps: 'cloth', mitts: 'fur', gloves: 'gloves' };
/** Which parts are on for these clothes. */
function worn(part: string, o: Outfit): boolean {
  const { body, head } = o, l = lookOf(o); if (part.startsWith('brows')) return part === (l.sex === 'f' ? 'brows_f' : 'brows'); if (part === 'skin_f' || part === 'skin') return false; if (part === 'hair' || part === 'locks') return l.hair === 'crop' && (part === 'hair' || !head); if (part.startsWith('hair_')) return part === `hair_${hairBase[l.hair] ?? l.hair}`; if (part.startsWith('beard_')) return part === `beard_${l.beard}`;
  if (['pack', 'straps', 'straps_c'].includes(part) && (!o.back || (part === 'pack' && base(o.back) === 'frame'))) return false;
  const coat = base(body) in COATS; if (part.endsWith('_hat')) return part === base(head); if (part === 'collar') return furred(body); if (part === 'coat' || part === 'inner' || part === 'straps_c') return coat; if (part === 'top' || part === 'straps') return !coat; return true;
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

export const welded = (g: THREE.BufferGeometry) => { const p = g.attributes.position!, at = new Map<string, number>(), out = new Uint32Array(p.count); for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`; if (!at.has(k)) at.set(k, i); out[i] = at.get(k)!; } return out; };
/** Smooth directions of a surface, one to each welded corner. */
export function smooth(P: Float32Array, I: ArrayLike<number>, weld: Uint32Array): Float32Array {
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
/** The number of what a piece of clothing is made of; 0 leaves the sculpted cloth as it is. */
const kindOf = (part: string, o: Outfit): number => { const of = (k: string | undefined, i = 0) => { const q = k ? BREWS[k]?.parts : undefined; return STUFF[(q && (i ? q[i]! : skin(q))) || ''] ?? 0; }; if (part === 'pack') return of(o.back) || (o.back === 'knapsack' || o.back?.startsWith('knapsack-') ? 2 : 0); if (part.startsWith('straps')) return !o.back ? 0 : base(o.back) === 'frame' ? of(o.back, 1) : sewn(o) ? of(o.back, 2) : 0; if (part === 'collar') return 4; if (part === 'fur_hat') return 4; if (part.endsWith('_hat')) return part === 'palm_hat' && BREWS[o.head]?.parts[0] === 'fibre' ? 0 : of(o.head); return of(part === 'coat' ? o.body : part === 'top' || part === 'inner' ? o.under : part === 'legs' ? o.legs : part === 'boots' ? o.feet : undefined); };
/** How bright a colour looks. */
const lum = (c: { r: number; g: number; b: number }) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
/** What is dyed with the pack. */
const PACK = new Set(['pack', 'straps', 'straps_c']);
/** The stuff a piece is made of. Colours are uniforms, so every look shares one shader for each kind. */
function cloth(name: string, o: Outfit): THREE.Material {
  const part = name.replace(/_\d+$/, ''), l = lookOf(o), hairy = /^(hair|beard|locks|brows)/.test(part), col = PACK.has(part) ? (o.back && base(o.back) === 'frame' ? STRAP[madeOf(o.back)?.[1] ?? 'rope']! : sewn(o) ? (part === 'pack' ? BODY[sewn(o)![0]!]![0] : STRAP[sewn(o)![2]!]!) : PACKS[l.pack]![1]) : part === 'legs' ? legsOf(o, l) : part === 'boots' ? stuffOf(o.feet ?? '') ?? FABRIC[l.boots]! : part.endsWith('_hat') ? stuffOf(o.head) ?? '#ffffff' : part === 'coat' ? coatOf(o.body) : part === 'top' || part === 'inner' ? ((part === 'inner' || !o.body) && wornCol(o.under)) || SHIRTS[l.shirt]![1] : part === 'skin' ? SKINS[l.skin]![1] : hairy ? DYES[l.dye]! : part === 'eyes' ? IRISES[l.eyes]![1] : '#ffffff', kind = kindOf(part, o), key = `${name}|${kind}|${col}|${part === "boots" ? (o.feet || legsOf(o, l)) : part === "legs" ? kneeOf(o) + (o.feet ? "" : "low") : ""}|${l.weathered ?? 0}|${hairy ? l.tips : 0}${hairy && l.hair === 'lob' ? '|lob' : ''}${part === 'skin' ? `|${l.sex}|${l.beard}|${l.dye}|${l.face.age ?? 0}` : ''}`, had = mats.get(key); if (had) return had;
  const { map, normal, rough } = parts.get(name)!, cut = CUT(part), m = new THREE.MeshStandardNodeMaterial({ roughness: rough, side: cut || /^(top|coat|inner|locks|collar|palm_hat)$/.test(part) ? THREE.DoubleSide : THREE.FrontSide }), her = part === 'skin' && l.sex === 'f', t = T.texture(her ? herSkin : map), tint = new THREE.Color(col).multiplyScalar(hairy ? GREY : 1), tone = T.uniform(PACK.has(part) && sewn(o) ? tint.setRGB(tint.r / GREEN.r, tint.g / GREEN.g, tint.b / GREEN.b) : tint); let c: any = t.rgb.mul(tone); if (PACK.has(part) && sewn(o)) c = T.mix(c, tone.mul(T.vec3(GREEN.r, GREEN.g, GREEN.b)).mul(T.luminance(t.rgb).div(lum(GREEN))), 0.8); /* else the green of the picture turns pale cloth violet */ m.shadowSide = THREE.BackSide;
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
  // Casual cotton shirt and sneakers until boots are equipped.
  const h = T.positionGeometry.y;
  if (part === 'top') {
    // The folds stay dark: on pale cloth the sky would turn them blue.
    const cloth = T.mix(T.float(0.2), T.float(0.94), T.smoothstep(0.06, 0.48, T.luminance(t.rgb)));
    c = tone.mul(cloth);
  }
  let bent: any = null; if (part === 'legs') {
    /* let down over shoes, the sculpted folds fade into plain cloth with a stitched hem */ const low = !o.feet, kept = low ? T.smoothstep(0.35, 0.45, h) : T.float(1), up = low ? T.attribute('above', 'float') : T.float(1), line = T.smoothstep(0.0008, 0.0022, up.sub(0.02).abs()).oneMinus(); if (low && normal) bent = kept; const lit = T.mix(T.luminance(T.texture(map).level(5).rgb), T.luminance(t.rgb), kept).mul(0.65).add(0.26).mul(line.mul(0.3).oneMinus()).mul(T.smoothstep(0, 0.004, up).mul(0.25).add(0.75)), knee = PATCH[kneeOf(o)]; c = tone.mul(lit);
    if (knee) { /* a patch over the front of each knee, bone in slats, with a dark seam round it */
      const p = T.positionGeometry, x = p.x.abs().sub(0.115).div(0.062), y = h.sub(0.51).div(0.085), d = x.mul(x).mul(x).mul(x).add(y.mul(y).mul(y).mul(y)), on = T.smoothstep(0.85, 1, d).oneMinus().mul(T.smoothstep(0.1, 0.3, T.normalGeometry.z)), seam = T.smoothstep(0.5, 0.85, d);
      const slat = kneeOf(o) === 'bone' ? T.smoothstep(0.25, 0.4, h.mul(26).fract().sub(0.5).abs()).mul(0.6).oneMinus() : T.float(1);
      c = T.mix(c, T.uniform(new THREE.Color(knee)).mul(lit.mul(0.7).add(0.35)).mul(slat).mul(seam.mul(0.55).oneMinus()), on);
    }
  }
  if (part === 'boots' && furTop(o.feet) || part.endsWith('_hat') && furTop(o.head)) c = tone.mul(T.luminance(t.rgb).mul(2.6).add(0.3).min(1)); /* white fur, whatever the picture under it */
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
  if (kind) { /* the sculpted folds stay, the surface of the material lies on them */
    const s = grained(T.positionGeometry.toVarying('vCut'), T.normalGeometry.toVarying('vCutN'), kind, T.vec3(0, 1, 0)); c = c.mul(s.c); m.roughnessNode = s.r; m.normalNode = bumped(T.positionView, normal ? T.normalMap(T.texture(normal), bent ? T.vec2(1.3, 1.3).mul(bent) : T.vec2(1.3, 1.3)) : T.normalView, s.h);
  }
  m.colorNode = c; m.emissiveNode = c.mul(T.mix(T.float(0.14), T.float(0.03), G.night)); if (normal && !kind) { if (bent) m.normalNode = T.normalMap(T.texture(normal), T.vec2(1.3, 1.3).mul(bent)); else { m.normalMap = normal; m.normalScale.setScalar(1.3); } } if (/^(brows|lashes)/.test(part)) { /* fine hairs are laid over the skin, not cut out */ m.transparent = true; m.depthWrite = false; m.opacityNode = t.a.mul(HAIRS_ON).min(1); } else if (cut) { const kept = t.a.greaterThan(part.startsWith('hair') ? 0.52 : 0.32); /* the shoulder cut: long hair ending in uneven strands */ m.maskNode = l.hair === 'lob' ? kept.and(T.positionGeometry.y.greaterThan(T.luminance(t.rgb).mul(0.03).add(LOB))) : kept; } mats.set(key, m); return m;
}

/** Whether the white wolf's fur is what shows. */
const furTop = (k?: string) => !!k && madeOf(k)?.[1] === 'white_pelt';
const kneeOf = (o: Outfit) => (o.legs && madeOf(o.legs)?.[1]) || '0';
/** Gloves grown out of the skin of the hands: thicker for fur, with a cuff and what is sewn on the palm. */
function gloves(k: string, skin: THREE.BufferGeometry, wrist: number): [geo: () => THREE.BufferGeometry, mat: THREE.Material] {
  const q = madeOf(k), kind = q?.[0] ?? PLAIN_GLOVE[k] ?? 'cloth', [col, thick, cuff] = GLOVE[kind]!, palm = PATCH[q?.[1] ?? '0']; const geo = () => { const p = skin.attributes.position!, I = skin.index!, weld = welded(skin), N = smooth(p.array as Float32Array, I.array, weld), top = wrist + (kind === 'cloth' ? 0.03 : 0.012), g = skin.clone(), at = g.attributes.position!, keep: number[] = [];
  const on = (i: number) => Math.abs(p.getX(i)) > 0.15 && p.getY(i) < top && p.getY(i) > wrist - 0.24;
  for (let f = 0; f < I.count; f += 3) { const t = [I.getX(f), I.getX(f + 1), I.getX(f + 2)]; if (t.some(on)) keep.push(...t); }
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) > 0.15) { const w = weld[i]! * 3, d = thick * (p.getY(i) > wrist - 0.012 ? 1.35 : 1); at.setXYZ(i, p.getX(i) + N[w]! * d, p.getY(i) + N[w + 1]! * d, p.getZ(i) + N[w + 2]! * d); }
  g.setIndex(keep); g.userData.own = true; return g; };
  const key = `gloves|${k}|${wrist.toFixed(3)}`; let m = mats.get(key) as THREE.MeshStandardNodeMaterial | undefined; if (!m) {
    m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, side: THREE.DoubleSide }); const pos = T.positionGeometry, u = (c: string) => T.uniform(new THREE.Color(c)), low = T.uniform(wrist), down = low.sub(pos.y);
    const made = grained(pos.toVarying('vCut'), T.normalGeometry.toVarying('vCutN'), STUFF[kind] ?? 1, T.vec3(0, 1, 0)); let c: any = u(col).mul(made.c); m.roughnessNode = made.r; m.normalNode = bumped(T.positionView, T.normalView, made.h);
    if (kind === 'cloth') c = c.mul(T.smoothstep(0.32, 0.48, pos.y.add(pos.z.mul(0.25)).mul(62).fract().sub(0.5).abs()).mul(0.45).oneMinus()); /* strips wound round the hand */
    else c = T.mix(u(cuff), c, T.smoothstep(0.008, 0.013, down));
    if (palm) c = T.mix(c, u(palm), T.smoothstep(0.2, 0.4, T.normalGeometry.x.mul(pos.x.sign()).negate()).mul(T.smoothstep(0.016, 0.024, down)));
    m.maskNode = down.greaterThan(kind === 'cloth' ? -0.03 : -0.012); /* a straight hem */ m.colorNode = c; m.emissiveNode = c.mul(T.mix(T.float(0.14), T.float(0.03), G.night)); mats.set(key, m);
  }
  return [geo, m];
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
  const r = rig(shaped(parts.get('skin')!, by), sets, cloth('skin', o)); r.root.userData.wrist = sets.find((s) => s.name === 'handR')!.at[1]!; redress(r, o); return r;
}
/** Changes only the clothes that differ on a body of the same look: a whole new body stood the game still for a second. */
export function redress(r: Rig, o: Outfit) {
  const by = shapesOf(lookOf(o)), on = (r.root.userData.on ??= new Map<string, THREE.SkinnedMesh>()) as Map<string, THREE.SkinnedMesh>, left = new Set(on.keys());
  let hat = Infinity; if (base(o.head).endsWith('_hat')) for (const [k, p] of parts) if (k.replace(/_\d+$/, '') === base(o.head)) { p.geo.computeBoundingBox(); hat = Math.min(hat, p.geo.boundingBox!.min.y + 0.03); }
  const put = (id: string, mat: THREE.Material, geo: () => THREE.BufferGeometry, shadow = true) => {
    left.delete(id); const had = on.get(id); if (had) { had.material = mat; return; }
    const m = new THREE.SkinnedMesh(geo(), mat); m.bind(r.mesh.skeleton, r.mesh.bindMatrix); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; r.root.add(m); on.set(id, m);
  };
  for (const [k, p] of parts) { if (!worn(k.replace(/_\d+$/, ''), o) || /* the bedroll of the old pack */ (k === 'pack_2' && sewn(o))) continue; const hair = k.startsWith('hair_');
    if (k === 'boots' && !o.feet) { const l = lookOf(o), foot = (n: string) => defs.findIndex((d) => d.name === n); put('sneakers', sneakerMat(FABRIC[l.boots]!, l.weathered ?? 0), () => { const b = shaped(p, by), g = sneakers(b, [foot('footL'), foot('footR')]); if (b.userData.own) b.dispose(); return g; }); continue; }
    const low = k === 'legs' && !o.feet; put(hair ? `${k}|${hat}` : low ? 'legs|low' : k, cloth(k, o), () => { let geo = shaped(p, by, hair ? hat : undefined); if (low) { const boots = shaped(parts.get('boots')!, by), long = letDown(geo, boots); for (const q of [geo, boots]) if (q.userData.own) q.dispose(); geo = long; }
      if (k.startsWith('hair_long01')) { /* without a pack the back of the shirt came through the hair */
        if (geo === p.geo) { geo = geo.clone(); geo.userData.own = true; }
        const at = geo.attributes.position!; for (let j = 0; j < at.count; j++) if (at.getZ(j) < 0) at.setZ(j, at.getZ(j) - 0.035 * Math.min(1, Math.max(0, (1.47 - at.getY(j)) / 0.12)));
      } return geo; }, !/^(lashes|brows|eyes)/.test(k)); }
  if (o.hands) { const [geo, mat] = gloves(o.hands, r.mesh.geometry, r.root.userData.wrist as number); put(`gloves|${o.hands}`, mat, geo); }
  const style = lookOf(o).hair;
  for (const side of style === 'twins' ? [-1, 1] : style === 'sidepony' ? [1] : style === 'halfup' ? [0] : []) put(`tail${side}`, cloth('hair_ponytail01', o), () => tiedHair(by, side, style === 'sidepony'));
  for (const id of left) { const m = on.get(id)!; on.delete(id); (m.userData.wash as THREE.Object3D | undefined)?.removeFromParent(); m.removeFromParent(); if (m.geometry.userData.own) m.geometry.dispose(); }
}
/** Frees what was made for one body alone. */
export function shed(r: Rig) { r.root.traverse((o) => { const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (g?.userData.own) g.dispose(); }); }

/** One piece of clothing by itself, coloured corner by corner, for its picture. */
export function clothing(k: string): THREE.BufferGeometry {
  const own = stuffOf(k), full = k; k = base(k); const hide = own ?? (k === 'hide_trousers' ? '#c79a6c' : k === 'hide_vest' ? '#b98a5e' : k === 'sweater' ? '#8d8a7c' : k === 'fur_boots' ? '#d8a878' : '#ffffff'), on = (p: string) => (k.endsWith('_hat') ? p === k : /boots/.test(k) ? p === 'boots' : /trousers/.test(k) ? p === 'legs' : k in COATS ? p === 'coat' || (p === 'collar' && furred(full)) : p === 'top');
  const g = tinted([...parts].filter(([n]) => on(n.replace(/_\d+$/, ''))).map(([n, p]) => [p.geo, p.map, n === 'coat' ? coatOf(full) : n === 'collar' ? '#ffffff' : n === 'top' && hide === '#ffffff' ? SHIRTS[0]![1] : hide]));
  if (furTop(full)) { const t = g.attributes.tone!, w = new THREE.Color(HUES.white_pelt); for (let i = 0; i < t.count; i++) { const l = Math.min(1, lum({ r: t.getX(i), g: t.getY(i), b: t.getZ(i) }) * 2.6 + 0.3); t.setXYZ(i, w.r * l, w.g * l, w.b * l); } }
  const of = k === 'fur_hat' ? 4 : k === 'palm_hat' && (!full.includes('-') || full.startsWith('palm_hat-fibre')) ? 0 : STUFF[BREWS[full] ? skin(BREWS[full]!.parts) : ''] ?? 0; g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: g.attributes.position!.count * 2 }, (_, i) => -1 - (i & 1 ? 1 : of)), 2)); return g;
}
/** The sculpted pack by itself, as the pictures show it, dyed in what its body is made of. */
export function packBody(of: string): THREE.BufferGeometry {
  const tint = new THREE.Color(BODY[of]![0]), old = of === 'knapsack', g = tinted([...parts].filter(([n]) => /^pack_/.test(n) && (old || n !== 'pack_2')).map(([, p]) => [p.geo, p.map, '#ffffff'])), t = g.attributes.tone!;
  if (!old) for (let i = 0; i < t.count; i++) { const x = t.getX(i), y = t.getY(i), z = t.getZ(i), l = lum({ r: x, g: y, b: z }) / lum(GREEN) * 0.8; t.setXYZ(i, tint.r * (x / GREEN.r * 0.2 + l), tint.g * (y / GREEN.g * 0.2 + l), tint.b * (z / GREEN.b * 0.2 + l)); }
  g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: t.count * 2 }, (_, i) => -1 - (i & 1 ? 1 : STUFF[of] ?? 2)), 2)); return g.translate(0, -0.995, 0.225).rotateY(Math.PI).scale(1 / 0.37, 1 / 0.37, 1 / 0.37);
}
