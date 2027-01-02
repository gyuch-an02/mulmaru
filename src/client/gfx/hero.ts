// The survivor's body: a sculpted, textured model made in Blender (tools/hero), worn in parts on the game's own skeleton.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { letDown } from './hem.ts'; import { sneakerMat, sneakers } from './sneakers.ts'; import { mane, PACKS, TROUSERS, TIPS, FABRIC, DYES, IRISES, SEATS, shapesOf, SHIRTS, SKINS, type Look } from '../../sim/look.ts';
import { base, BREWS, sleeve } from '../../sim/mix.ts';
import { PhysicalLightingModel } from 'three/webgpu';
import { rig, tinted, type BoneDef, type Rig } from './flesh.ts';
import { armour, armourMat, FLAPS, type Under } from './armour.ts';
import { dyeOf, GARB, garb, garbMat, only, past, PICTURED, short, SLEEVE } from './garb.ts';
import { Locks, type Joint } from './sway.ts';
import { fractal, noise, bumped, dyed, madeOf as grained, STUFF, G, T, THREE, type V3 } from './shape.ts';

/** Clothes that show, and whose they are. */
export interface Outfit { tint: number; body: string; head: string; back?: string; feet?: string; legs?: string; hands?: string; /** under the coat */ under?: string; look?: Look }
const lookOf = (o: Outfit) => o.look ?? SEATS[o.tint] ?? SEATS[0]!;
/** Parts that are cut out by the alpha of their picture. */
/** The picture of what has none: the lashes. */
const BLANK = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); BLANK.needsUpdate = true;
const CUT = (part: string) => /^(hair|beard|lashes)/.test(part);
/** The colour each coat gives the one coat model. */
const COATS: Record<string, string> = { raincoat: '#b9a980', coat: '#5a626c', fur_coat: '#84705e', white_cloak: '#d8d4ca' };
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
/** Whether the armour of scales is on; `armour.ts` lays it over what is worn under it. */
const mailed = (o: Outfit) => base(o.body) === 'scale_vest';
/** Which parts are on for these clothes. */
function worn(part: string, o: Outfit): boolean {
  const { body, head } = o, l = lookOf(o), own = garb(o); if (GARB.has(part)) return own.has(part); if (part === 'skin_f' || part === 'skin') return false; if (part.startsWith('hair_')) return part.slice(5) === mane(l); if (part.startsWith('beard_')) return part === `beard_${l.beard}`;
  if (['pack', 'straps', 'straps_c'].includes(part) && (!o.back || (part === 'pack' && base(o.back) === 'frame'))) return false;
  const coat = base(body) in COATS && !own.has('durumagi'), over = own.has('durumagi') || own.has('jeogori'), thick = coat || over || own.has('baeja') || mailed(o); if (part.endsWith('_hat')) return part === base(head); if (part === 'collar') return coat && furred(body); if (part === 'coat' || part === 'inner') return coat; if (part === 'top') return !coat && !over; if (part === 'legs') return !own.has('baji'); if (part.startsWith('straps')) return !own.has('dorongi') && (part === 'straps_c') === thick; return true;
}

/** One way a piece can move: its name, metres to a step, where it is in the packed numbers, how many corners, bytes to a number. */
type Shape = [name: string, step: number, at: number, n: number, bytes: number];
interface Part { /** hair of the head, which has sliders of its own */ mane?: boolean; geo: THREE.BufferGeometry; map: THREE.Texture; normal: THREE.Texture | null; rough: number; shapes: Shape[]; /** the numbers its shapes are in, when not those of the body */ packed?: ArrayBuffer; /** corners in the same place share a number, so a seam stays closed */ weld?: Uint32Array; /** the locks of long hair */ locks?: Joint[][] | undefined; /** how many of the last locks are the fringe */ brow?: number | undefined; /** laid in cards by `tools/hero/groom.py`: the picture runs along each hair */ cards?: boolean; /** how much each corner of the hair goes with the chest */ chest?: Float32Array }
const parts = new Map<string, Part>(); let packed: ArrayBuffer, joints: Record<string, Record<string, V3>> = {}, defs: BoneDef[] = [], herSkin: THREE.Texture;
const mats = new Map<string, THREE.Material>();

/** The hair that `tools/hero/comb.py` made: numbers and picture of each style, put together when it is first worn. */
const CUTS = import.meta.glob('../../../assets/models/hair/*.{bin,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>, hairs = new Map<string, { buf: ArrayBuffer; map: THREE.Texture }>();
async function loadHair() {
  await Promise.all(Object.entries(CUTS).filter(([k]) => k.endsWith('.bin')).map(async ([k, url]) => {
    const [buf, pic] = await Promise.all([fetch(url).then((r) => r.arrayBuffer()), fetch(CUTS[k.replace('.bin', '.webp')]!).then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))]);
    const map = new THREE.Texture(pic); map.flipY = false; map.anisotropy = 4; map.needsUpdate = true; hairs.set(/([^/]+)\.bin$/.exec(k)![1]!, { buf, map });
  }));
}
/** Makes a hairstyle a part like the others. */
function comb(hair: string) {
  const h = hairs.get(hair), name = hair.startsWith('beard_') ? hair : `hair_${hair}`; if (!h || parts.has(name)) return; const { buf } = h, head = new DataView(buf).getUint32(0, true), at0 = 4 + head, q = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, head))) as { n: number; tris: number; pos: number; uv: number; chest: number; locks?: Joint[][]; brow?: number; cards?: boolean; bones?: number; weights?: number; index: number; shapes: Shape[] }, floats = (at: number, n: number) => new Float32Array(buf, at0 + at, n);
  const geo = new THREE.BufferGeometry(), chest = floats(q.chest, q.n), bone = (n: string) => defs.findIndex((d) => d.name === n), I = new Uint16Array(q.n * 4), W = new Float32Array(q.n * 4); for (let i = 0; i < q.n; i++) { I[i * 4] = bone('head'); I[i * 4 + 1] = bone('chest'); W[i * 4] = 1 - chest[i]!; W[i * 4 + 1] = chest[i]!; }
  geo.setAttribute('position', new THREE.BufferAttribute(floats(q.pos, q.n * 3), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(floats(q.uv, q.n * 2), 2)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); geo.setIndex(new THREE.BufferAttribute(new (q.n < 65536 ? Uint16Array : Uint32Array)(buf, at0 + q.index, q.tris * 3), 1));
  if (q.locks) { /* long hair goes with the small bones of its locks, which come after those of the body */ const B = new Uint8Array(buf, at0 + q.bones!, q.n * 4), R = new Uint8Array(buf, at0 + q.weights!, q.n * 4), at = bone('head'); for (let i = 0; i < q.n * 4; i++) { I[i] = B[i] ? defs.length + B[i]! - 1 : at; W[i] = R[i]! / 255; } }
  const weld = welded(geo), N = smooth(geo.attributes.position!.array as Float32Array, geo.index!.array, weld), out = new Float32Array(N.length); for (let i = 0; i < weld.length; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = N[weld[i]! * 3 + k]!;
  if (q.cards) { /* which way each hair runs: the way its picture runs down */ const P = geo.attributes.position!.array, U = geo.attributes.uv!.array, I3 = geo.index!.array, Y = new Float32Array(q.n * 4); for (let f = 0; f < I3.length; f += 3) { const [a, b, c] = [I3[f]!, I3[f + 1]!, I3[f + 2]!], u1 = U[b * 2]! - U[a * 2]!, u2 = U[c * 2]! - U[a * 2]!, v1 = U[b * 2 + 1]! - U[a * 2 + 1]!, v2 = U[c * 2 + 1]! - U[a * 2 + 1]!, det = Math.sign(u1 * v2 - u2 * v1); for (const i of [a, b, c]) for (let k = 0; k < 3; k++) Y[i * 4 + k] = Y[i * 4 + k]! + (u1 * (P[c * 3 + k]! - P[a * 3 + k]!) - u2 * (P[b * 3 + k]! - P[a * 3 + k]!)) * det; } for (let i = 0; i < q.n; i++) { const l = Math.hypot(Y[i * 4]!, Y[i * 4 + 1]!, Y[i * 4 + 2]!) || 1; for (let k = 0; k < 3; k++) Y[i * 4 + k] = Y[i * 4 + k]! / l; Y[i * 4 + 3] = 1; } geo.setAttribute('tangent', new THREE.BufferAttribute(Y, 4)); }
  geo.setAttribute('normal', new THREE.BufferAttribute(out, 3)); parts.set(name, { geo, map: h.map, normal: null, rough: 1, weld, packed: buf, locks: q.locks, brow: q.brow, cards: !!q.cards, mane: name.startsWith('hair_'), chest, shapes: q.shapes.map(([k, step, at, n, bytes]) => [k, step, at + at0, n, bytes]) });
}
/** Fetches the model; everything else here needs it. */
export async function loadHero(): Promise<void> {
  const [{ scene, parser }] = await Promise.all([new GLTFLoader().loadAsync(new URL('../../../assets/models/hero.glb', import.meta.url).href), loadHair()]), more = scene.userData as { joints: typeof joints; shapes: number }; scene.updateMatrixWorld(true); const at = new THREE.Vector3(); joints = more.joints; packed = await parser.getDependency('bufferView', more.shapes) as ArrayBuffer;
  scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const s = m.material as THREE.MeshStandardMaterial; if (m.name.startsWith('skin_f')) { herSkin = s.map!; return; } parts.set(m.name, { geo: m.geometry, map: s.map!, normal: s.normalMap, rough: s.roughness, shapes: (m.geometry.userData.shapes as Shape[] | undefined) ?? [] });
    if (!defs.length) defs = m.skeleton.bones.map((b) => ({ name: b.name, at: b.getWorldPosition(at).toArray() as V3, ...((b.parent as THREE.Bone).isBone ? { up: b.parent!.name } : {}) })); });
}

export const welded = (g: THREE.BufferGeometry) => { const p = g.attributes.position!, at = new Map<string, number>(), out = new Uint32Array(p.count); for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`; if (!at.has(k)) at.set(k, i); out[i] = at.get(k)!; } return out; };
/** Smooth directions of a surface, one to each welded corner. */
export function smooth(P: Float32Array, I: ArrayLike<number>, weld: Uint32Array): Float32Array {
  const N = new Float32Array(P.length); for (let f = 0; f < I.length; f += 3) { const a = weld[I[f]!]! * 3, b = weld[I[f + 1]!]! * 3, c = weld[I[f + 2]!]! * 3, ux = P[b]! - P[a]!, uy = P[b + 1]! - P[a + 1]!, uz = P[b + 2]! - P[a + 2]!, vx = P[c]! - P[a]!, vy = P[c + 1]! - P[a + 1]!, vz = P[c + 2]! - P[a + 2]!, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] = N[q]! + x; N[q + 1] = N[q + 1]! + y; N[q + 2] = N[q + 2]! + z; } }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i]!, N[i + 1]!, N[i + 2]!) || 1; N[i] = N[i]! / l; N[i + 1] = N[i + 1]! / l; N[i + 2] = N[i + 2]! / l; } return N;
}
/** The piece as this body wears it. The same geometry comes back when nothing moves. `hat` presses the hair flat above that height, `puff` lifts what hangs over the shoulders off thick clothes. */
/** Where one corner of the skin lies under these shapes. */
function spotOf(i: number, by: Record<string, number>): V3 {
  const p = parts.get('skin')!, a = p.geo.attributes.position!, at: V3 = [a.getX(i), a.getY(i), a.getZ(i)];
  for (const [k, step, from, n, bytes] of p.shapes) { if (!by[k]) continue; const I = new Uint16Array(packed, from, n), D = bytes === 2 ? new Int16Array(packed, from + n * 2, n * 3) : new Int8Array(packed, from + n * 2, n * 3), q = I.indexOf(i); if (q >= 0) for (let c = 0; c < 3; c++) at[c] = at[c]! + D[q * 3 + c]! * by[k]! * step; }
  return at;
}
/** The corner of the skin where the lips meet. */
const LIP = 4077;
/** A smile of 1: how far the corners of the mouth go up, out and back, and how far the cheeks rise, in metres. */
const SMILE = { up: 0.0028, out: 0.0014, back: 0.0008, cheek: 0.0011 };
/** What the drawn woman's face has otherwise than the sculpted one, measured point by point on the sheet with the eyes laid on each other (metres): a jaw narrower towards the chin, a shorter chin, the line between the lips lower, wider wings of the nose. */
const HERS = { jaw: [[1.478, 0], [1.494, 0.0005], [1.509, 0.0005], [1.53, 0.0018], [1.556, 0]] as [number, number][], chin: 0.0020, seam: 0.0024, mouth: -0.0009, wing: 0.0011, brow: 0.0040, ear: 0.2 };
function hers(P: Float32Array, [cx, cy]: V3) {
  cx = Math.abs(cx); const S = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, J = HERS.jaw;
  for (let i = 0; i < P.length; i += 3) {
    const y = P[i + 1]!, z = P[i + 2]!, x = Math.abs(P[i]!), side = Math.sign(P[i]!); if (y < 1.47 || y > 1.645 || z < -0.04) continue; let k = 0; while (k < J.length - 2 && y > J[k + 1]![0]) k++; const [y0, a] = J[k]!, [y1, b] = J[k + 1]!, in0 = y > y0 && y < y1 ? a + (b - a) * S(y0, y1, y) : 0;
    const lips = z > 0.09 ? Math.exp(-(((y - cy) / 0.0052) ** 2)) * S(cx + 0.012, cx - 0.004, x) : 0, brow = z > 0.09 ? Math.exp(-(((x - 0.019) / 0.011) ** 2) - ((y - 1.6225) / 0.009) ** 2) * S(0, 0.008, x) : 0, ear = z < 0.06 && y > 1.53 ? Math.max(0, x - 0.071) : 0, wing = z > 0.1 ? Math.exp(-(((x - 0.0165) / 0.006) ** 2) - ((y - 1.553) / 0.008) ** 2) : 0;
    P[i] = P[i]! + side * (-in0 * S(0.012, 0.048, x) * S(-0.015, 0.02, z) - lips * S(0.5 * cx, cx, x) * HERS.mouth + wing * HERS.wing - brow * HERS.brow + ear * HERS.ear); P[i + 1] = y - lips * HERS.seam + HERS.chin * S(1.507, 1.49, y) * S(0.05, 0.085, z);
  }
}
/** Where the parts of the fitted face lie, on a man and on a woman (metres): the line of the brow, the cheekbone, the wing and the tip of the nose, the chin. */
const PLACE = { m: { brow: 1.6225, bone: 1.572, wing: [0.0185, 1.5525], tip: [1.5585, 0.149], chin: 1.486 }, f: { brow: 1.6225, bone: 1.572, wing: [0.0165, 1.553], tip: [1.559, 0.147], chin: 1.489 } } as const;
/** What the sculptor's shapes do not reach, made by moving the skin round one part of the face: for 1, in metres, outwards, up and forward. `x` is counted from the middle. */
type Move = (x: number, y: number, z: number, at: (typeof PLACE)['m' | 'f'] & { eye: readonly [number, number]; lip: V3 }) => V3;
const bump = (v: number, c: number, r: number) => Math.exp(-(((v - c) / r) ** 2)), rise = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const FINE: Record<string, Move> = {
  narrow: (x, y, z, a) => [0.0050 * bump(x, 0.024, 0.014) * bump(y, a.chin + 0.006, 0.014) * rise(0.03, 0.07, z), 0, 0],
  cheek: (x, y, z, a) => [0.0050 * rise(0.03, 0.06, x) * bump(y, a.bone, 0.027) * rise(0, 0.035, z), 0, 0],
  ears: (x, y, z) => { const k = 0.16 * rise(0.071, 0.077, x) * (y > 1.53 && y < 1.635 && z < 0.06 && z > -0.04 ? 1 : 0); return [(x - 0.073) * k * 1.5, (y - 1.582) * k, (z - 0.03) * k]; },
  wide: (x, y, z, a) => [0.0030 * bump(x, a.eye[0], 0.007) * bump(y, a.eye[1], 0.010) * rise(0.07, 0.09, z), 0, 0],
  corner: (x, y, z, a) => [0, 0.0032 * bump(x, a.eye[0] + 0.001, 0.0075) * bump(y, a.eye[1], 0.009) * rise(0.07, 0.09, z), 0],
  slant: (x, y, z, a) => [0, 0.0035 * Math.max(-1, Math.min(1, (x - 0.032) / 0.018)) * bump(y, a.brow, 0.010) * rise(0.05, 0.08, z) * rise(0, 0.01, x), 0],
  between: (x, y, z, a) => [0.0036 * bump(x, 0.016, 0.010) * rise(0, 0.006, x) * bump(y, a.brow, 0.010) * rise(0.07, 0.09, z), 0, 0],
  thick: (x, y, z, a) => [0, (y - a.brow) * 0.45 * bump(y, a.brow, 0.009) * rise(0.05, 0.08, z) * rise(0, 0.008, x), 0],
  wing: (x, y, z, a) => [0.0026 * bump(x, a.wing[0], 0.0065) * bump(y, a.wing[1], 0.008) * rise(0.095, 0.11, z), 0, 0],
  tip: (x, y, z, a) => { const k = bump(x, 0, 0.012) * bump(y, a.tip[0], 0.011) * rise(a.tip[1] - 0.028, a.tip[1] - 0.006, z); return [0, 0.0036 * k, 0.0006 * k]; },
  upper: (x, y, z, a) => { const k = bump(y, a.lip[1] + 0.0075, 0.0055) * rise(a.lip[0], a.lip[0] * 0.55, x) * rise(0.09, 0.105, z); return [0, 0.0022 * k, 0.0012 * k]; },
  lower: (x, y, z, a) => { const k = bump(y, a.lip[1] - 0.0085, 0.0058) * rise(a.lip[0], a.lip[0] * 0.55, x) * rise(0.09, 0.105, z); return [0, -0.0022 * k, 0.0012 * k]; },
  philtrum: (x, y, z, a) => [0, -0.0032 * bump(y, a.lip[1] - 0.001, 0.0125) * rise(a.lip[0] + 0.018, a.lip[0] - 0.002, x) * rise(0.07, 0.09, z), 0],
};
/** Moves the skin for each slider of `FINE` that is not in the middle; the parts are found where the sculpted shapes have put them. */
function refined(P: Float32Array, by: Record<string, number>, lip: V3) {
  const on = Object.entries(FINE).filter(([k]) => by[k]); if (!on.length) return; const her = by.female ? 'f' : 'm', at = { ...PLACE[her], eye: EYE[her].out, lip: [Math.abs(lip[0]), lip[1], lip[2]] as V3 };
  for (let i = 0; i < P.length; i += 3) { const X = P[i]!, y = P[i + 1]!, z = P[i + 2]!; if (y < 1.44 || y > 1.66 || z < -0.05) continue; let a = 0, b = 0, c = 0; for (const [k, f] of on) { const m = f(Math.abs(X), y, z, at), w = by[k]!; a += m[0] * w; b += m[1] * w; c += m[2] * w; } P[i] = X + Math.sign(X) * a; P[i + 1] = y + b; P[i + 2] = z + c; }
}
/** Lifts the corners of the mouth and, a little, the cheeks above them. */
function smiling(P: Float32Array, s: number, [cx, cy]: V3) {
  cx = Math.abs(cx); for (let i = 0; i < P.length; i += 3) {
    if (P[i + 2]! < 0.05 || P[i + 1]! < 1.49 || P[i + 1]! > 1.6) continue; const x = Math.abs(P[i]!), y = P[i + 1]!, side = Math.sign(P[i]!), w = s * Math.exp(-(((x - cx) / 0.0135) ** 2) - ((y - cy) / 0.011) ** 2) * Math.min(1, x / cx) ** 1.3, c = s * Math.exp(-(((x - 0.037) / 0.016) ** 2) - ((y - 1.562) / 0.013) ** 2);
    P[i] = P[i]! + side * w * SMILE.out; P[i + 1] = y + w * SMILE.up + c * SMILE.cheek; P[i + 2] = P[i + 2]! - w * SMILE.back + c * SMILE.cheek;
  }
}
/** The eye of a man and of a woman: middle and half size of the ball, inner and outer corner, how far the lids stand from the line between them. */
const EYE = { m: { ball: [0.02826, 1.60062, 0.12163, 0.0149], in: [0.0178, 1.5983], out: [0.0412, 1.5985], up: 0.0056, low: 0.0034 }, f: { ball: [0.02898, 1.5981, 0.12208, 0.0151], in: [0.0182, 1.5955], out: [0.0424, 1.5955], up: 0.0066, low: 0.0032 } } as const;
/** Lowers the upper lids: 0 as sculpted, 1 shut. */
function lidded(P: Float32Array, k: number, her: boolean) {
  const e = EYE[her ? 'f' : 'm'], [bx, by, bz, r] = e.ball; for (let i = 0; i < P.length; i += 3) {
    const x = Math.abs(P[i]!), y = P[i + 1]!, z = P[i + 2]!; if (z < bz - 0.004 || x < e.in[0] || x > e.out[0] + 0.006 || y < 1.58 || y > 1.626) continue;
    const u = Math.min(1, (x - e.in[0]) / (e.out[0] - e.in[0])), line = e.in[1] + (e.out[1] - e.in[1]) * u, arch = Math.pow(4 * u * (1 - u), 0.7), h = e.up * arch; if (y < line || h < 1e-5) continue;
    const t = (y - line) / e.up, w = k * (1 - Math.min(1, Math.max(0, (t - 1.15) / 1.9)) ** 0.8); const ny = y - (h + e.low * arch * 0.92) * w; P[i + 1] = ny;
    const dx = x - bx, dy = ny - by, dz = z - bz, d = Math.hypot(dx, dy, dz); if (w > 0 && d < r + 0.004) { const want = Math.max(d, Math.min(r + 0.0004, d + 0.003 * w * 2)), q = Math.sqrt(Math.max(1e-9, want * want - dx * dx - dy * dy)); P[i + 2] = z + (bz + q - z) * Math.min(1, w * 1.5) * (bz + q > z ? 1 : 0); }
  }
}
/** What the sliders of the hair do to every style: how far the crown stands off the skull at the low and at the high end (metres), from where down hair counts as hanging, and how much of that is taken off or let grow. */
const MANE = { middle: [0, 1.612, 0.047], low: 0.002, high: 0.012, from: 1.55, cut: 0.32, grow: 0.15 } as const;
/** Gives the hair more or less room at the roots and lets what hangs be shorter or longer. */
/* Styles of `groom.py` bring their own shapes `flat` and `grow` for the two ends that would sink into the skin or the coat. */
function maned(P: Float32Array, lift: number, fall: number) {
  const [, my, mz] = MANE.middle; for (let i = 0; i < P.length; i += 3) {
    const x = P[i]!, y = P[i + 1]!, z = P[i + 2]!; if (lift && y > 1.6) { const dy = y - my, dz = z - mz, l = Math.hypot(x, dy, dz) || 1, k = lift * (lift < 0 ? MANE.low : MANE.high) * rise(1.6, 1.68, y) / l; P[i] = x + x * k; P[i + 1] = y + dy * k; P[i + 2] = z + dz * k; }
    if (fall && y < MANE.from) { const d = (MANE.from - y) * fall * (fall < 0 ? MANE.cut : MANE.grow); P[i + 1] = y - d; if (d > 0 && z < 0) P[i + 2] = P[i + 2]! - d * 0.7; }
  }
}
function shaped(p: Part, by: Record<string, number>, hat = Infinity, puff = 0): THREE.BufferGeometry {
  const on = p.shapes.filter(([k]) => by[k]); const slope = by.eyeSlope ?? 0;
  const face = p === parts.get('skin') || p === parts.get('lashes') || [...parts].some(([k, v]) => v === p && k.startsWith('beard_'));
  const eyePart = slope && (p === parts.get('skin') || p === parts.get('eyes') || p === parts.get('lashes'));
  const own = p.mane && (by.lift || by.fall), made = (k: string) => p.shapes.some(([q]) => q === k); if (!eyePart && !on.length && !own && hat === Infinity && !puff) return p.geo; const g = p.geo, was = g.attributes.position!.array as Float32Array, P = Float32Array.from(was), weld = (p.weld ??= welded(g));
  for (const [k, step, at, n, bytes] of on) { const w = by[k]! * step, I = new Uint16Array(p.packed ?? packed, at, n), D = bytes === 2 ? new Int16Array(p.packed ?? packed, at + n * 2, n * 3) : new Int8Array(p.packed ?? packed, at + n * 2, n * 3); for (let i = 0; i < n; i++) { const q = I[i]! * 3; P[q] = P[q]! + D[i * 3]! * w; P[q + 1] = P[q + 1]! + D[i * 3 + 1]! * w; P[q + 2] = P[q + 2]! + D[i * 3 + 2]! * w; } }
  if (eyePart) for (let i = 0; i < P.length; i += 3) {
    // Rotate both lids and the eye together, fading into the bridge and temples.
    const x = Math.abs(was[i]!), dx = x - 0.031, dy = was[i + 1]! - 1.598;
    const fade = (v: number) => Math.min(1, Math.max(0, v));
    const w = fade((0.036 - Math.abs(dx)) / 0.016) * fade((0.022 - Math.abs(dy)) / 0.013) * fade((was[i + 2]! - 0.096) / 0.017) * fade(x / 0.012);
    const a = slope * 0.205 * w;
    P[i] = P[i]! + Math.sign(was[i]!) * (dx * (Math.cos(a) - 1) - dy * Math.sin(a));
    P[i + 1] = P[i + 1]! + dx * Math.sin(a) + dy * (Math.cos(a) - 1);
  }
  if (own) maned(P, made('flat') ? Math.max(0, by.lift ?? 0) : by.lift ?? 0, made('grow') ? Math.min(0, by.fall ?? 0) : by.fall ?? 0);
  if (face && by.female && by.asian) hers(P, spotOf(LIP, by));
  if (face) refined(P, by, spotOf(LIP, by));
  if (face && by.smile) smiling(P, by.smile, spotOf(LIP, by));
  if (face && by.lid && p !== parts.get('eyes')) lidded(P, by.lid, !!by.female);
  if (by.gaze && p === parts.get('eyes')) { const e = EYE[by.female ? 'f' : 'm'].ball, c = Math.cos(by.gaze), q = Math.sin(by.gaze); for (let i = 0; i < P.length; i += 3) { const m = Math.sign(was[i]!) * e[0], x = P[i]! - m, z = P[i + 2]! - e[2]; P[i] = m + x * c + z * q; P[i + 2] = e[2] + z * c - x * q; } }
  if (puff) for (let i = 0; i < P.length; i += 3) { const k = puff * Math.min(1, (p.chest?.[i / 3] ?? 0) * 1.8); if (!k) continue; const x = P[i]! * 0.5, z = P[i + 2]! - SPINE_Z, l = Math.hypot(x, z) || 1; P[i] = P[i]! + x / l * k; P[i + 2] = P[i + 2]! + z / l * k; }
  if (hat < Infinity) for (let i = 0; i < P.length; i += 3) { const k = Math.min(1, Math.max(0, (P[i + 1]! - hat) / 0.03)); if (!k) continue; const s = 1 - k * (hat === NAMBAWI ? 0.42 : 0.24); P[i] = P[i]! * s; P[i + 2] = HEAD_Z + (P[i + 2]! - HEAD_Z) * s; P[i + 1] = P[i + 1]! - k * (P[i + 1]! - hat) * 0.22; if (P[i + 1]! > CROWN) P[i + 1] = CROWN + (P[i + 1]! - CROWN) * 0.1; }
  const I = g.index!.array, a = smooth(was, I, weld), b = smooth(P, I, weld), n0 = g.attributes.normal!.array as Float32Array, N = new Float32Array(P.length); for (let i = 0; i < weld.length; i++) { const w = weld[i]! * 3, q = i * 3, x = n0[q]! + b[w]! - a[w]!, y = n0[q + 1]! + b[w + 1]! - a[w + 1]!, z = n0[q + 2]! + b[w + 2]! - a[w + 2]!, l = Math.hypot(x, y, z) || 1; N[q] = x / l; N[q + 1] = y / l; N[q + 2] = z / l; }
  const out = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(g.attributes)) out.setAttribute(k, v); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setIndex(g.index); for (const q of g.groups) out.addGroup(q.start, q.count, q.materialIndex); out.userData.own = true; return out;
}
/** The middle of the skull from front to back, in metres. */
const HEAD_Z = 0.03;
/** The middle of the chest from front to back, and how much thicker than a shirt each winter coat is, in metres. */
const SPINE_Z = 0.01, PUFF = { over: 0.026, vest: 0.016, mail: 0.034 };
/** Just above the crown: a topknot or a bun is folded down under a hat. */
const CROWN = 1.722;
/** From here up the winter cap presses the hair down: its own lowest edge hangs at the nape. */
const NAMBAWI = 1.41;

/** The light on hair laid in cards: how far each hair's own tone moves it, how narrow the two streaks are, how strong, and how much of the brown is taken out. */
const CARD = { shift: 0.16, sharp: 90, broad: 14, streak: 0.012, glow: 0.10, cool: 0.45, top: 0.5 };
/** What brings the middle grey of the hair pictures back to one. */
const GREY = 4.6;
const BEARD: Record<string, number> = { stubble: 0.45, short: 0.75, full: 0.5, lip: 0.3, chin: 0.45 };
/** How large the iris is against its picture: 18.8% of the way between the eyes on the man of the reference, 20.2% on the woman. */
const IRIS = { m: 0.99, f: 1.06 };
/** How far the irises stand towards the nose, or the eyes look past the one they face. */
const LOOK_IN = 0.005;
/** How alive the skin looks: how much stronger its colour is, its warmth (out on the island the sun and the colours of the finished picture bleach it, so it is deeper there than it should look; hers was painted paler. `room` is for pictures in the book, which nothing bleaches), what blood does to it, and how much of that shows in the face. */
/** The eyebrows, in metres from the middle of the face and from the height of the eyes: from where to where, how high, how much they arch, half their thickness, and how dark they are drawn. */
const BROW = { m: 0.9, f: 0.5 };
/** The hairline seen from the side: how high it lies at each place from the back of the head to the brow (metres), as in `LINE` of `tools/hero/groom.py`. */
const HAIRLINE: [z: number, y: number][] = [[-0.005, 1.528], [0.011, 1.545], [0.02, 1.589], [0.03, 1.61], [0.044, 1.608], [0.058, 1.586], [0.075, 1.592], [0.096, 1.6235], [0.12, 1.665]];
/** How much of the colour of the hair the scalp takes on: under hair, and where it is shaved. */
const SCALP = { under: 0.8, m: 0.84, f: 0.74 };
const FLUSH = { room: { vivid: 1.25, warm: [1.05, 0.965, 0.92] as V3, blood: 0.6 }, dark: 0.3, vivid: 1.12, warm: { f: [1.12, 1.05, 1.09] as V3, m: [1.0, 0.905, 0.875] as V3 }, red: [1.05, 0.74, 0.76] as V3, f: 0.5, m: 0.4 };
/** The number of what a piece of clothing is made of; 0 leaves the sculpted cloth as it is. */
const kindOf = (part: string, o: Outfit): number => { const of = (k: string | undefined, i = 0) => { const q = k ? BREWS[k]?.parts : undefined; return STUFF[(q && (i ? q[i]! : skin(q))) || ''] ?? 0; }; if (part === 'pack') return of(o.back) || (o.back === 'knapsack' || o.back?.startsWith('knapsack-') ? 2 : 0); if (part.startsWith('straps')) return !o.back ? 0 : base(o.back) === 'frame' ? of(o.back, 1) : sewn(o) ? of(o.back, 2) : 0; if (part === 'collar') return 4; if (part === 'fur_hat') return 4; if (part.endsWith('_hat')) return part === 'palm_hat' && BREWS[o.head]?.parts[0] === 'fibre' ? 0 : of(o.head); return of(part === 'coat' ? o.body : part === 'top' || part === 'inner' ? o.under : part === 'legs' ? o.legs : part === 'boots' ? o.feet : undefined); };
/** How bright a colour looks. */
const lum = (c: { r: number; g: number; b: number }) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
/** What is dyed with the pack. */
const PACK = new Set(['pack', 'straps', 'straps_c']);
const sleeved = (o: Outfit) => { const own = garb(o); return own.has('durumagi') || own.has('jeogori'); };
const l0 = (o: Outfit) => lookOf(o).weathered ?? 0;
/** The light in the picture of the hair, drawn together: the darkest was pure black and the fringe stood out grey. */
const hairLight = (r: any, strip: boolean) => { const v = r.pow(2.2).mul(7.5); return strip ? v.add(0.03).pow(0.85).mul(1.15).add(0.2) : v; };
/** The stuff a piece is made of. Colours are uniforms, so every look shares one shader for each kind. */
function cloth(name: string, o: Outfit, soft = false): THREE.Material {
  if (GARB.has(name)) return garbMat(name, o, l0(o), name === 'baji' ? PATCH[kneeOf(o)] : undefined); const part = name.replace(/_\d+$/, ''), l = lookOf(o), hairy = /^(hair|beard)/.test(part), col = PACK.has(part) ? (o.back && base(o.back) === 'frame' ? STRAP[madeOf(o.back)?.[1] ?? 'rope']! : sewn(o) ? (part === 'pack' ? BODY[sewn(o)![0]!]![0] : STRAP[sewn(o)![2]!]!) : PACKS[l.pack]![1]) : part === 'legs' ? legsOf(o, l) : part === 'boots' ? stuffOf(o.feet ?? '') ?? FABRIC[l.boots]! : part.endsWith('_hat') ? stuffOf(o.head) ?? '#ffffff' : part === 'coat' ? coatOf(o.body) : part === 'top' || part === 'inner' ? ((part === 'inner' || !o.body) && wornCol(o.under)) || SHIRTS[l.shirt]![1] : part === 'skin' ? SKINS[l.skin]![1] : hairy ? DYES[l.dye]! : part === 'eyes' ? IRISES[l.eyes]![1] : part === 'lashes' ? '#0c0807' : '#ffffff', kind = kindOf(part, o), key = `${name}${soft ? '~' : ''}|${kind}|${col}|${part === "boots" ? (o.feet || legsOf(o, l)) : part === "legs" ? kneeOf(o) + (o.feet ? "" : "low") : ""}|${l.weathered ?? 0}|${hairy ? l.tips : 0}${part === 'skin' && sleeved(o) ? '|in' : ''}${part === 'eyes' ? `|${l.sex}` : part === 'skin' ? `|${l.sex}|${l.beard}|${l.dye}|${l.face.age ?? 0}|${l.hair === 'none' ? 'bald' : ''}` : ''}`, had = mats.get(key); if (had) return had;
  const { map, normal, rough } = parts.get(name)!, cut = CUT(part), /* hair planted in strips (`tools/hero/hair.py`) */ strip = hairy, m = new ((strip || part === 'eyes' /* a shine over it all makes the pupil grey */ ? THREE.MeshLambertNodeMaterial : THREE.MeshStandardNodeMaterial) as typeof THREE.MeshStandardNodeMaterial)({ ...(strip || part === 'eyes' ? {} : { roughness: rough }), side: cut || /^(top|coat|inner|collar|palm_hat)$/.test(part) ? THREE.DoubleSide : THREE.FrontSide }), her = part === 'skin' && l.sex === 'f', raw = T.texture(her ? herSkin : map ?? BLANK), /* hair: red is its light, one on the whole, green a red ribbon, blue silver */ light: any = hairLight(raw.r, strip), t: any = strip ? T.vec4(T.vec3(light.div(GREY)), raw.a) : raw, tint = new THREE.Color(col).multiplyScalar(hairy ? GREY : 1), tone = T.uniform(PACK.has(part) && sewn(o) ? tint.setRGB(tint.r / GREEN.r, tint.g / GREEN.g, tint.b / GREEN.b) : tint); let c: any = t.rgb.mul(tone); if (PACK.has(part) && sewn(o)) c = T.mix(c, tone.mul(T.vec3(GREEN.r, GREEN.g, GREEN.b)).mul(T.luminance(t.rgb).div(lum(GREEN))), 0.8); /* else the green of the picture turns pale cloth violet */ m.shadowSide = THREE.BackSide;
  if (part === 'eyes') {
    // The two irises occupy opposite corners of the original eye texture.
    const uv = T.uv(), mid = T.select(uv.x.lessThan(uv.y), T.vec2(0.29, 0.709), T.vec2(0.706, 0.298)), side = T.select(uv.x.lessThan(uv.y), T.vec2(-LOOK_IN, 0), T.vec2(LOOK_IN, 0)), from = uv.sub(mid).sub(side), size = IRIS[l.sex], d = from.length().div(size), near = T.texture(map, mid.add(from.div(size)));
    /* near black round a black pupil, with a dark edge; light that came in from above warms the lower half */ const disc = T.smoothstep(0.099, 0.112, d).oneMinus(), pupil = T.smoothstep(0.029, 0.041, d).oneMinus(), rim = T.smoothstep(0.07, 0.104, d), rays = near.g.mul(0.6).add(0.7).mul(T.smoothstep(-0.06, 0.09, from.y).mul(0.9).add(0.6));
    // The lid throws a soft shadow on the ball: without it the eye looks pasted on.
    const lid = T.smoothstep(0.0, 0.4, T.normalGeometry.y).mul(0.68).oneMinus(), white = T.mix(T.vec3(0.6, 0.555, 0.525), T.vec3(0.5, 0.39, 0.36), T.smoothstep(0.19, 0.33, d)).mul(T.luminance(t.rgb).mul(0.3).add(0.76)), brown = T.mix(T.vec3(T.luminance(tone)), tone, 0.6).mul(rays).mul(T.mix(T.float(0.85), T.float(0.2), rim)).mul(pupil.mul(0.95).oneMinus());
    // White is warm and dull, or the whole ball mirrors the blue sky; the light in the eye is a painted dot instead.
    const at = from.sub(T.vec2(-0.008, -0.030)).abs(), glint = T.smoothstep(0.010, 0.019, at.length()).oneMinus(), low = T.smoothstep(0.006, 0.014, from.sub(T.vec2(0.016, 0.046)).length()).oneMinus().mul(0.22);
    c = T.mix(T.mix(white, brown, disc).mul(lid), T.vec3(1.35), glint.mul(0.85).add(low));
  }
  if (part === 'skin') {
    const pos = T.positionGeometry, x = pos.x.abs(), y = pos.y.sub(her ? 1.59 : 1.598);
    const line = (d: any) => T.smoothstep(0.0002, 0.00105, d.abs()).oneMinus();
    const brow = y.add(x.mul(x).mul(1.9)).add(T.sin(x.mul(240)).mul(0.00065));
    const forehead = line(brow.sub(0.036)).mul(T.smoothstep(0.008, 0.036, x).oneMinus()).add(line(brow.sub(0.043).add(T.sin(pos.x.mul(130)).mul(0.001))).mul(T.smoothstep(0.018, 0.047, x).oneMinus())).add(line(brow.sub(0.05)).mul(T.smoothstep(0.014, 0.038, x).oneMinus()));
    const dx = x.sub(0.046);
    const corners = line(y.sub(dx.mul(0.28))).add(line(y.add(dx.mul(0.24)))).add(line(y.add(dx.mul(0.65)))).mul(T.smoothstep(0, 0.006, dx)).mul(T.smoothstep(0.009, 0.022, dx).oneMinus());
    const lower = line(y.add(0.011).sub(x.sub(0.032).abs().pow(2).mul(15))).mul(T.smoothstep(0.009, 0.019, x.sub(0.032).abs()).oneMinus());
    const strength = Math.max(0, l.face.age ?? 0);
    /* Blood under the skin: the painted skin was even and pale like wax. All of it a little warmer, and red where it is thin: cheeks, tip of the nose, ears, chin. */
    const spot = (px: number, py: number, rx: number, ry: number) => T.exp(x.sub(px).div(rx).pow(2).add(y.sub(py).div(ry).pow(2)).negate()), front = T.smoothstep(0.075, 0.105, pos.z);
    const blood = spot(0.042, -0.031, 0.022, 0.015).add(spot(0, -0.036, 0.012, 0.009).mul(0.7)).add(spot(0, -0.088, 0.016, 0.01).mul(0.4)).mul(front).add(T.smoothstep(0.074, 0.084, x).mul(spot(0.082, -0.02, 0.02, 0.03)).mul(0.8)).min(1);
    /* only pale skin is bleached: the darker it is, the less is done */ const own = T.max(G.room, T.float(Math.min(1, Math.max(0, l.skin - 1) * FLUSH.dark)));
    c = T.mix(T.vec3(T.luminance(c)), c, T.mix(T.float(FLUSH.vivid), T.float(FLUSH.room.vivid), own)).max(0).mul(T.mix(T.vec3(...FLUSH.warm[l.sex]), T.vec3(...FLUSH.room.warm), own)).mul(T.mix(T.vec3(1), T.vec3(...FLUSH.red), blood.mul(FLUSH[l.sex]).mul(T.mix(T.float(1), T.float(FLUSH.room.blood), G.room))));
    { /* Brows: the skin has them painted, only too pale. What is darker there than the skin round it (the same picture, blurred) is made dark as the hair: a second brow drawn beside them showed as two. */
      const around = T.luminance(T.texture(her ? herSkin : map).level(6).rgb), dark = T.luminance(raw.rgb).div(around.max(0.001)).oneMinus(), box = T.smoothstep(0.002, 0.008, x).mul(T.smoothstep(0.058, 0.05, x)).mul(T.smoothstep(0.010, 0.014, y)).mul(T.smoothstep(0.040, 0.034, y)).mul(front);
      c = T.mix(c, T.vec3(1.1, 0.96, 0.88).mul(T.luminance(c)), T.smoothstep(0.05, 0.4, dark).mul(box).mul(0.5));
      c = T.mix(c, T.uniform(new THREE.Color(DYES[l.dye]!)).mul(0.6), T.smoothstep(0.10, 0.62, dark).mul(box).mul(BROW[l.sex]));
    }
    /* lips are rose, not orange */ c = c.mul(T.mix(T.vec3(1), T.vec3(1.0, 1.05, 1.3), spot(0, -0.0625, 0.022, 0.0095).mul(1.5).min(1).mul(front).mul(T.float(1).sub(own))));
    { /* Skin is not one even tone: small patches of red and of yellow, and where the hair was cut the scalp shows through. */
      const p3 = pos.mul(1), patch = fractal(p3.mul(95), 3).sub(0.9), fine = noise(p3.mul(900)).sub(0.5), onFace = T.smoothstep(1.44, 1.5, pos.y);
      c = c.mul(T.vec3(1, 1, 1).add(T.vec3(0.05, -0.05, -0.07).mul(patch).mul(onFace).mul(0.8)).add(fine.mul(0.07).mul(onFace)));
      { /* The scalp is never bare skin: the roots stand in it. A little of their colour lies under the hair, so that no pale skin shines between the locks, and a shaved head is grey with stubble. */
        const bald = l.hair === 'none', edge = HAIRLINE.slice(1).reduce((v: any, [z, h], i) => v.add(pos.z.sub(HAIRLINE[i]![0]).div(z - HAIRLINE[i]![0]).clamp(0, 1).mul(h - HAIRLINE[i]![1])), T.float(HAIRLINE[0]![1]));
        const over = pos.y.sub(edge).add(noise(p3.mul(1100)).sub(0.5).mul(0.004)), ear = T.smoothstep(0.0745, 0.0775, x).mul(T.smoothstep(1.625, 1.615, pos.y)).oneMinus(), roots = T.smoothstep(0.3, 0.7, noise(p3.mul(1700))).mul(0.3).add(0.9);
        c = T.mix(c, T.uniform(new THREE.Color(DYES[l.dye]!)).add(c.mul(bald ? T.vec3(0.20, 0.27, 0.36) : T.vec3(0.15))), T.smoothstep(-0.006, bald ? 0.027 : 0.016, over).mul(roots).mul(bald ? SCALP[l.sex] : SCALP.under).min(0.94).mul(ear));
      }
      const grow = l.hair === 'none' ? 0 : 1; if (grow) {
        /* in front of the ear, down to its middle: hair gets thinner there and does not end at a cut */ const wob = noise(T.vec3(pos.x.mul(300), pos.y.mul(190), pos.z.mul(1500))).sub(0.5).mul(0.016), y0 = pos.y.add(wob), z0 = pos.z.add(wob.mul(0.8)), band = T.smoothstep(0.046, 0.053, z0).mul(T.smoothstep(her ? 0.066 : 0.066, her ? 0.078 : 0.084, z0.sub(T.smoothstep(1.575, 1.6, y0).mul(0.012))).oneMinus()), drop = T.smoothstep(her ? 1.574 : 1.562, her ? 1.604 : 1.586, y0), burn = band.mul(drop).mul(T.smoothstep(0.052, 0.058, x)).mul(T.smoothstep(1.598, 1.614, y0).oneMinus()).pow(0.7);
        /* and at the nape */ const nape = T.smoothstep(0.03, 0.0, z0).mul(T.smoothstep(1.5, 1.54, y0));
        const hairs = T.smoothstep(0.25, 0.75, noise(T.vec3(pos.x.mul(900), pos.y.mul(260), pos.z.mul(2600)))).mul(0.3).add(0.7);
        c = T.mix(c, T.uniform(new THREE.Color(DYES[l.dye]!)).mul(0.7), burn.mul(her ? 0.55 : 1).add(nape.mul(0.55)).min(0.93).mul(hairs));
      }
      /* the seam of the lips at the corner of the mouth showed the dark inside in specks */ c = T.mix(c, her ? T.vec3(0.5, 0.21, 0.13) : T.vec3(0.4, 0.2, 0.11), T.exp(x.sub(0.0204).div(0.0019).pow(2).add(pos.y.sub(her ? 1.5315 : 1.533).div(0.0017).pow(2)).negate()).mul(1.2).min(0.9).mul(front));
      /* Pores and the fine net of lines catch the light; the brow, the nose, the lips and the chin are moister than the cheeks. */
      const pore = noise(p3.mul(1500)).mul(0.6).add(noise(p3.mul(2900)).mul(0.4)), moist = spot(0, 0.045, 0.034, 0.02).add(spot(0, -0.02, 0.011, 0.034)).add(spot(0, -0.066, 0.02, 0.0075).mul(1.3)).add(spot(0.04, -0.012, 0.016, 0.008).mul(0.55)).add(spot(0, -0.09, 0.013, 0.008).mul(0.5)).mul(front).min(1);
      m.roughnessNode = T.mix(T.float(her ? 0.56 : 0.58), T.float(her ? 0.43 : 0.45), moist).add(pore.sub(0.5).mul(0.12)).clamp(0.25, 0.9);
      const near = T.smoothstep(0.9, 2.6, T.positionView.z.negate()).oneMinus(); m.normalNode = bumped(T.positionView, T.normalView, pore.mul(her ? 0.00007 : 0.000095).mul(onFace).mul(near));
      /* light goes into skin and comes out redder beside the shade */ m.setupLightingModel = () => new Flesh();
    }
    c = c.mul(forehead.add(corners).add(lower).min(1).mul(T.smoothstep(0.073, 0.11, pos.z)).mul(T.uniform(0.26 * strength ** 2)).oneMinus());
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
  if (part === 'boots' && !o.feet) { c = T.vec3(0.66, 0.63, 0.56).mul(T.luminance(t.rgb).mul(0.5).add(0.72)); m.maskNode = h.greaterThan(0.1); } /* socks: trousers tied at the ankle end over the shoe */
  if (part === 'boots' && base(o.feet ?? '') === 'jipsin' || part === 'boots' && madeOf(o.feet ?? '')?.[0] === 'fibre') c = T.uniform(new THREE.Color('#bfa77c')).mul(T.luminance(t.rgb).mul(1.2).add(0.62).min(1)).mul(T.smoothstep(0.42, 0.5, h.sub(T.positionGeometry.z.mul(0.35)).mul(34).fract().sub(0.5).abs()).mul(T.smoothstep(0.1, 0.12, h)).mul(0.35).oneMinus()); /* cotton socks and strips wound up the shin */
  const wear = l.weathered ?? 0;
  if (part === 'skin') {
    if (sleeved(o)) { const x = T.positionGeometry.x.abs(); const bare = x.lessThan(0.06).or(h.lessThan(0.96)).or(h.greaterThan(1.512)); m.maskNode = short(o) ? bare.or(past(T.positionGeometry, T.normalGeometry).greaterThan(SLEEVE - 0.03)) : bare; } /* under long sleeves nothing of the shoulders and arms may show through */
    if (wear) c = c.mul(T.vec3(1 - wear * 0.045, 1 - wear * 0.085, 1 - wear * 0.11));
  }
  if (l.tips && part.startsWith('hair_')) {
    const end = /long|wave|gak|gi$|pony|twins|hush/.test(part) ? 1.38 : 1.56;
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
  m.colorNode = c; m.emissiveNode = c.mul(T.mix(T.float(0.14), T.float(0.03), G.night)); if (normal && !kind) { if (bent) m.normalNode = T.normalMap(T.texture(normal), T.vec2(1.3, 1.3).mul(bent)); else { m.normalMap = normal; m.normalScale.setScalar(1.3); } } if (strip) { /* the shine of the picture itself; a ribbon and a pin keep their own colours */ const own = T.mix(T.mix(T.mix(c.add(light.sub(0.6).max(0).mul(T.vec3(0.012, 0.0115, 0.011))), T.vec3(0.36, 0.012, 0.02).mul(light.mul(0.75).add(0.25)), T.smoothstep(0.3, 0.7, raw.g)), T.vec3(0.6, 0.61, 0.62), T.smoothstep(0.4, 0.8, raw.b)), T.vec3(0.25, 0.155, 0.115).mul(light), T.smoothstep(0.08, 0.6, raw.g.min(raw.b))); /* red and steel at once: the scalp in the parting */ /* Single hairs and the band of light that lies round a head: along the hair, from the sky. */
      const hp = T.positionGeometry, hx = hp.x, hz = hp.z.sub(HEAD_Z), round = T.vec3(hx, 0, hz).div(T.vec2(hx, hz).length().max(0.02)), strand = noise(round.mul(95).add(T.vec3(0, hp.y.mul(11), 0))).mul(0.6).add(noise(round.mul(210).add(T.vec3(0, hp.y.mul(17), 0))).mul(0.4)).sub(0.5);
      if (parts.get(name)!.cards) { /* Cards: the picture runs along each hair, so which way the hair lies can be told at every spot, and the light slides along it: a narrow pale streak, and under it a broad one in the colour of the hair (Kajiya and Kay, as Scheuermann used it for cards). */
        const hair = T.normalize(T.tangentView), sky = T.cameraViewMatrix.transformDirection(T.vec3(0.15, 1, 0.35)).normalize(), eye = T.positionViewDirection, face = T.normalize(T.normalViewGeometry), half = eye.add(sky).normalize(), tone1 = light.sub(1);
        const lean = (off: any) => hair.add(face.mul(off)).normalize().dot(half), shine = (d: any, n: number) => d.mul(d).oneMinus().max(0).sqrt().pow(n), lit1 = face.dot(sky).mul(0.5).add(0.6).clamp(), streak = shine(lean(tone1.mul(CARD.shift).add(-0.08)), CARD.sharp), glow = shine(lean(tone1.mul(CARD.shift).add(0.12)), CARD.broad);
        const grey = T.vec3(T.luminance(own)), base0 = T.mix(own, grey.mul(T.vec3(1, 0.99, 1.0)), CARD.cool).mul(T.normalWorld.y.clamp().mul(CARD.top).oneMinus()) /* hairs lie along the head and catch the sky less than a smooth ball would */, plain = raw.g.max(raw.b).lessThan(0.1).toFloat(), by = T.mix(T.float(1), T.float(0.2), G.night).mul(lit1).mul(plain).mul(light.min(2));
        const lit = base0.add(T.vec3(0.9, 0.95, 1).mul(streak).mul(CARD.streak).mul(by)).add(base0.mul(glow).mul(CARD.glow).mul(by));
        m.colorNode = lit; m.emissiveNode = lit.mul(T.mix(T.float(0.30), T.float(0.05), G.night)); if (soft) { m.transparent = true; m.depthWrite = false; m.opacityNode = T.smoothstep(0.05, 0.5, raw.a); } else m.maskNode = raw.a.greaterThan(0.5); m.normalNode = face; mats.set(key, m); return m;
      }
      const N = T.normalize(T.normalViewGeometry), up = T.cameraViewMatrix.transformDirection(T.vec3(0, 1, 0)), V = T.positionViewDirection, along = up.sub(N.mul(N.dot(up))).add(N.cross(V).mul(0.02)).normalize(), H = V.add(up.mul(1.15)).normalize(), th = along.dot(H).add(strand.mul(0.22)).add(light.sub(0.7).mul(0.1)), ring = th.mul(th).oneMinus().max(0).sqrt().pow(24).mul(N.dot(up).add(0.5).clamp());
      const plain = raw.g.max(raw.b).lessThan(0.1).toFloat(), lit = own.mul(strand.mul(0.42).add(1)).add(T.mix(T.vec3(0.05, 0.043, 0.037), own, 0.5).mul(ring).mul(strand.mul(1.4).add(0.9).max(0)).mul(light.mul(0.5).add(0.5).min(1.8)).mul(1.1).mul(plain).mul(T.mix(T.float(1), T.float(0.25), G.night)));
      m.colorNode = lit; m.emissiveNode = lit.mul(T.mix(T.float(0.42), T.float(0.05), G.night)); /* closed inside, then once more with soft ends */ if (soft) { m.transparent = true; m.depthWrite = false; m.opacityNode = T.smoothstep(0.05, 0.5, raw.a); } else m.maskNode = raw.a.greaterThan(0.5); /* no shine from the lights: the picture has it, and three.js turns black hair blue wherever light grazes it, whatever `specularIntensity` says */ m.normalNode = T.normalize(T.normalViewGeometry); } else if (cut) { m.maskNode = t.a.greaterThan(0.32); } mats.set(key, m); return m;
}

/** Light on skin: past the edge where a hard surface would be dark, some of it still comes out, and redder. */
class Flesh extends PhysicalLightingModel {
  direct(q: any, b: any) {
    (super.direct as any)(q, b); const nl = T.normalView.dot(q.lightDirection), soft = nl.add(0.35).div(1.35).clamp().pow(1.3).sub(nl.clamp()).max(0);
    q.reflectedLight.directDiffuse.addAssign(T.diffuseColor.rgb.mul(q.lightColor).mul(1 / Math.PI).mul(soft).mul(T.vec3(1, 0.5, 0.38)).mul(0.75));
  }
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
export function survivor(o: Outfit): Rig {
  const by = shapesOf(lookOf(o)), sets = defs.map((d) => { const at = [...d.at] as V3; for (const [k, j] of Object.entries(joints)) if (by[k] && j[d.name]) for (let i = 0; i < 3; i++) at[i] = at[i]! + j[d.name]![i]! * by[k]!; return { ...d, at }; });
  const r = rig(shaped(parts.get('skin')!, by), sets, cloth('skin', o)); r.root.userData.wrist = sets.find((s) => s.name === 'handR')!.at[1]!; redress(r, o); return r;
}
/** The locks of somebody's long hair with the bones they turn. */
export interface Strung { id: string; locks: Locks; bones: THREE.Bone[]; skeleton: THREE.Skeleton }
/** The bones of the body and those of the locks after them; both layers of the hair share them. */
function strung(r: Rig, id: string, joints: Joint[][], brow = 0): THREE.Skeleton {
  id = id.replace('~', ''); const had = r.root.userData.strung as Strung | undefined; if (had?.id === id) return had.skeleton; unstring(r);
  const puff = +id.split('|')[2]!, out = ([x, y, z, w]: Joint): Joint => { const k = puff * Math.min(1, w * 1.8), l = Math.hypot(x * 0.5, z - SPINE_Z) || 1; return [x + x * 0.5 / l * k, y, z + (z - SPINE_Z) / l * k, w]; }, lies = joints.map((l) => l.map(out)), bones = lies.flatMap((l) => l.slice(1).map(([x, y, z]) => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrix.makeTranslation(x, y, z); r.mesh.add(b); return b; })), old = r.mesh.skeleton;
  const s: Strung = { id, locks: new Locks(lies, puff, brow, /_twins|_daenggi|_chonggak/.test(id)), bones, skeleton: new THREE.Skeleton([...old.bones, ...bones], [...old.boneInverses, ...bones.map((b) => b.matrix.clone().invert())]) }; r.root.userData.strung = s; return s.skeleton;
}
/** Takes the small bones away. */
function unstring(r: Rig) { const s = r.root.userData.strung as Strung | undefined; if (!s) return; for (const b of s.bones) b.removeFromParent(); s.skeleton.dispose(); delete r.root.userData.strung; }
/** Lets the hair hang, swing and fly for `dt` seconds. */
export function swing(r: Rig, wind: THREE.Vector3, dt: number, floor: number) {
  const s = r.root.userData.strung as Strung | undefined; if (!s) return; const { skeleton } = r.mesh, { head, chest } = r.bones as Record<string, THREE.Bone>, seen = head!.scale.x > 0.5, of = (b: THREE.Bone) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, skeleton.boneInverses[skeleton.bones.indexOf(b)]!), H = of(head!), C = of(chest!); if (seen) s.locks.step(H, C, wind, dt, floor); s.locks.turn(s.bones, r.mesh, H, C, seen);
}
/** The ankles of the sculpted boots drawn in to three quarters, to go inside shoe and trouser. */
function sock(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = g.clone(), P = out.attributes.position!, mid = { x: 0, z: 0, n: 0 }; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0.12 && P.getY(i) < 0.2) { mid.x += Math.abs(P.getX(i)); mid.z += P.getZ(i); mid.n++; }
  for (let i = 0; i < P.count; i++) { const s = Math.sign(P.getX(i)), x = mid.x / mid.n, z = mid.z / mid.n; P.setX(i, s * (x + (Math.abs(P.getX(i)) - x) * 0.75)); P.setZ(i, z + (P.getZ(i) - z) * 0.75); } if (g.userData.own) g.dispose(); out.userData = { own: true }; return out;
}
/** The jacket without the ribbon and the band of its front, which would come through the armour over it; what lies under its edge at the neck is pressed in. */
function pressed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = g.clone(), at = g.attributes.position!, uv = g.attributes.uv!, I = g.index!, keep: number[] = []; for (let f = 0; f < I.count; f += 3) { const i = I.getX(f); if (uv.getY(i) > -9 || at.getY(i) > 1.31 || Math.abs(at.getX(i)) > 0.2) keep.push(i, I.getX(f + 1), I.getX(f + 2)); } out.setIndex(keep); for (let i = 0; i < at.count; i++) { const x = Math.abs(at.getX(i)), y = at.getY(i), z = at.getZ(i), k = rise(0.03, 0.07, z) * Math.max(rise(1.38, 1.36, y), rise(-0.006, 0.006, x - 0.076 * Math.min(1, Math.max(0, (y - 1.35) / 0.1)) ** 0.85)) * rise(1.475, 1.45, y) * rise(0.19, 0.15, x); if (k) out.attributes.position!.setZ(i, z - 0.03 * k); } out.userData = { own: true }; if (g.userData.own) g.dispose(); return out;
}
/** The four flaps turn about the hips: those in front only go up with a thigh, those behind only back with it. */
function hinged(r: Rig): THREE.Skeleton {
  const had = r.root.userData.flaps as { skeleton: THREE.Skeleton } | undefined; if (had) return had.skeleton; const old = r.mesh.skeleton, leg = (side: number) => r.bones[side > 0 ? 'legL' : 'legR']!;
  const bones = FLAPS.map(([, side]) => { const b = new THREE.Bone(); b.position.copy(leg(side).position); r.bones.hips!.add(b); return b; }), skeleton = new THREE.Skeleton([...old.bones, ...bones], [...old.boneInverses, ...FLAPS.map(([, side]) => old.boneInverses[old.bones.indexOf(leg(side))]!.clone())]); r.root.userData.flaps = { bones, skeleton }; return skeleton;
}
function unhinge(r: Rig) { const f = r.root.userData.flaps as { bones: THREE.Bone[]; skeleton: THREE.Skeleton } | undefined; if (!f) return; for (const b of f.bones) b.removeFromParent(); f.skeleton.dispose(); delete r.root.userData.flaps; }
/** Lays the flaps of the armour on the thighs as they stand now. */
export function flap(r: Rig) {
  const f = r.root.userData.flaps as { bones: THREE.Bone[] } | undefined; if (!f) return; const L = r.bones.legL!, R = r.bones.legR!;
  f.bones.forEach((b, i) => { const [before, side] = FLAPS[i]!, g = (side > 0 ? L : R).rotation, along = before ? g.x < 0.08 : g.x > -0.12; b.position.copy((side > 0 ? L : R).position); b.rotation.set(before ? (along ? g.x * (g.x < 0 ? 1.04 : 1) : 0.08) : along ? g.x : -0.12 + rise(1.1, 1.7, -g.x) * 1.25 /* sitting, it lies behind */, along ? g.y : 0, along ? g.z : 0); });
}
/** The armour over what this person wears under it. */
function plated(o: Outfit, by: Record<string, number>): { id: string; geo: () => THREE.BufferGeometry } {
  const own = garb(o), coat = own.has('jeogori'), legs = own.has('baji') ? 'baji' : 'legs', bone = (n: string) => defs.findIndex((d) => d.name === n);
  return { id: `mail|${coat}|${legs}`, geo: () => {
    const on = (k: string): Under => { const p = parts.get(k)!, uv = p.geo.attributes.uv!; return { geo: shaped(p, by), ...(k === 'jeogori' || k === 'baji' ? { keep: (i) => uv.getY(i) > -9 } : {}) }; } /* the cloth itself, not its bands and ribbons */, under = [...(coat ? ['jeogori'] : []), 'top', legs].map(on);
    const g = armour(under, new Set(defs.flatMap((d, i) => (/^(arm|fore|hand)/.test(d.name) ? [i] : []))), [bone('legL'), bone('legR')], bone('hips'), defs.length); for (const q of under) if (q.geo.userData.own) q.geo.dispose(); return g;
  } };
}
/** Changes only the clothes that differ on a body of the same look: a whole new body stood the game still for a second. */
export function redress(r: Rig, o: Outfit) {
  const by = shapesOf(lookOf(o)), on = (r.root.userData.on ??= new Map<string, THREE.SkinnedMesh>()) as Map<string, THREE.SkinnedMesh>, left = new Set(on.keys());
  comb(mane(lookOf(o))); comb(`beard_${lookOf(o).beard}`); let hat = Infinity; if (base(o.head).endsWith('_hat')) for (const [k, p] of parts) if (k.replace(/_\d+$/, '') === base(o.head)) { p.geo.computeBoundingBox(); hat = base(o.head) === 'fur_hat' ? NAMBAWI : Math.min(hat, p.geo.boundingBox!.min.y + (base(o.head) === 'palm_hat' ? 0.055 : 0.03)); }
  const put = (id: string, mat: THREE.Material, geo: () => THREE.BufferGeometry, shadow = true) => {
    left.delete(id); const had = on.get(id); if (had) { had.material = mat; return; }
    const m = new THREE.SkinnedMesh(geo(), mat), long = id.startsWith('hair_') && parts.get(id.split('|')[0]!)!.locks; m.bind(long ? strung(r, id, long, parts.get(id.split('|')[0]!)!.brow) : id.startsWith('mail') ? hinged(r) : r.mesh.skeleton, r.mesh.bindMatrix); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; r.root.add(m); on.set(id, m);
  };
  for (const [k, p] of parts) { if (!worn(k.replace(/_\d+$/, ''), o) || /* the bedroll of the old pack */ (k === 'pack_2' && sewn(o))) continue; const hair = /^(hair|beard)_/.test(k), under = k.startsWith('hair_') ? hat : Infinity, own = garb(o), puff = !k.startsWith('hair_') ? 0 : mailed(o) ? PUFF.mail : own.has('durumagi') || own.has('jeogori') || own.has('dorongi') || base(o.body) in COATS ? PUFF.over : own.has('baeja') ? PUFF.vest : 0;
    if (k === 'boots' && !o.feet) { const l = lookOf(o), foot = (n: string) => defs.findIndex((d) => d.name === n); put('sneakers', sneakerMat(FABRIC[l.boots]!, l.weathered ?? 0), () => { const b = shaped(p, by), g = sneakers(b, [foot('footL'), foot('footR')]); if (b.userData.own) b.dispose(); return g; }); if (garb(o).has('baji')) put('socks', cloth(k, o), () => sock(shaped(p, by))); continue; }
    const low = k === 'legs' && !o.feet, flat = k === 'jeogori' && mailed(o); put(hair ? `${k}|${under}|${puff}` : low ? 'legs|low' : flat ? 'jeogori|flat' : k, cloth(k, o), () => { const geo = shaped(p, by, hair ? under : undefined, puff); if (flat) return pressed(geo); if (!low) return geo; const boots = shaped(parts.get('boots')!, by), long = letDown(geo, boots); for (const q of [geo, boots]) if (q.userData.own) q.dispose(); return long; }, k !== 'eyes' && k !== 'lashes');
    if (hair) { const core = `${k}|${under}|${puff}`; put(`${core}~`, cloth(k, o, true), () => on.get(core)!.geometry, false); } }
  if (mailed(o)) { const q = plated(o, by); put(q.id, armourMat(l0(o)), q.geo); }
  if (o.hands && !sleeve(o.hands)) { const [geo, mat] = gloves(o.hands, r.mesh.geometry, r.root.userData.wrist as number); put(`gloves|${o.hands}`, mat, geo); }
  for (const id of left) { const m = on.get(id)!; on.delete(id); (m.userData.wash as THREE.Object3D | undefined)?.removeFromParent(); m.removeFromParent(); if (m.geometry.userData.own) m.geometry.dispose(); }
  if (![...on.keys()].includes((r.root.userData.strung as Strung | undefined)?.id ?? '')) unstring(r); if (!mailed(o)) unhinge(r);
}
/** Frees what was made for one body alone. */
export function shed(r: Rig) { unstring(r); unhinge(r); r.root.traverse((o) => { const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (g?.userData.own) g.dispose(); }); }

/** One piece of clothing by itself, coloured corner by corner, for its picture. */
export function clothing(k: string): THREE.BufferGeometry {
  const alone = only(k), sewn = garb(alone); if (mailed({ ...alone, tint: 0 })) {
    const g = plated({ ...alone, tint: 0 }, {}).geo().toNonIndexed(), c = g.attributes.color!, hard = g.attributes.uv!, n = c.count; g.setAttribute('tone', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 < 3 ? c.getComponent(i >> 2, i % 4) * 1.5 : 0)), 4)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => -1 - (i & 1 ? 1 : hard.getX(i >> 1) > 0.5 ? STUFF.scale! : STUFF.leather!)), 2)); for (const q of ['color', 'skinIndex', 'skinWeight']) g.deleteAttribute(q); return g;
  }
  if (sewn.size) {
    const list = [...sewn].flatMap((n) => { const geo = parts.get(n)!.geo, uv = geo.attributes.uv!, d = dyeOf(n, alone); return [...d.cols, d.cols[0]].map((c, s): Parameters<typeof tinted>[0][number] => [geo, parts.get(n)!.map, c, (i) => Math.floor((1 - uv.getY(i)) / 10) === s]); }), [first] = sewn, g = tinted(first === 'seolpi' ? [...list, [parts.get('boots')!.geo, parts.get('boots')!.map, stuffOf(k) ?? HUES.leather!]] : list), kind = PICTURED[first!] ?? dyeOf(first!, alone).kind;
    if (first === 'tosi') { const p = g.attributes.position!; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * 0.19); } /* the two sleeves lie side by side */
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: g.attributes.position!.count * 2 }, (_, i) => -1 - (i & 1 ? 1 : kind)), 2)); return g;
  }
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
