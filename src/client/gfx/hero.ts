// The survivor's body: a sculpted, textured model made in Blender (tools/hero), worn in parts on the game's own skeleton.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { rig, tinted, type BoneDef, type Rig } from './flesh.ts';
import { G, T, THREE, type V3 } from './shape.ts';

/** Clothes that show, and whose they are. */
export interface Outfit { tint: number; body: string; head: string }
/** How one co-op player differs from another: shirt, skin and hair, each multiplied into the pictures of the model. */
const LOOKS: { top: string; skin: string; hair: string }[] = [{ top: '#a5655a', skin: '#ffffff', hair: '#9a8a80' }, { top: '#6b7680', skin: '#d2b09a', hair: '#7a6c66' }, { top: '#a3946f', skin: '#fff0e2', hair: '#e0b48c' }, { top: '#78806c', skin: '#a88a78', hair: '#6f6460' }];
/** Parts that are cut out by the alpha of their picture. */
const CUT = new Set(['hair', 'brows', 'lashes']);
/** The colour each coat gives the one coat model. */
const COATS: Record<string, string> = { raincoat: '#b9a980', coat: '#5a626c', fur_coat: '#84705e', scale_vest: '#66704f', white_cloak: '#d8d4ca' };
const FURRED = new Set(['fur_coat', 'white_cloak']);
/** Which parts are on for these clothes. */
function worn(part: string, { body, head }: Outfit): boolean {
  const coat = body in COATS; if (part.endsWith('_hat')) return part === head; if (part === 'collar') return FURRED.has(body); if (part === 'coat' || part === 'inner' || part === 'straps_c') return coat; if (part === 'top' || part === 'straps') return !coat; return part !== 'locks' || !head;
}

const parts = new Map<string, { geo: THREE.BufferGeometry; map: THREE.Texture; normal: THREE.Texture | null; rough: number }>();
let defs: BoneDef[] = [];
const mats = new Map<string, THREE.Material>();

/** Fetches the model; everything else here needs it. */
export async function loadHero(): Promise<void> {
  const { scene } = await new GLTFLoader().loadAsync(new URL('../../../assets/models/hero.glb', import.meta.url).href); scene.updateMatrixWorld(true); const at = new THREE.Vector3();
  scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const s = m.material as THREE.MeshStandardMaterial; parts.set(m.name, { geo: m.geometry, map: s.map!, normal: s.normalMap, rough: s.roughness });
    if (!defs.length) defs = m.skeleton.bones.map((b) => ({ name: b.name, at: b.getWorldPosition(at).toArray() as V3, ...((b.parent as THREE.Bone).isBone ? { up: b.parent!.name } : {}) })); });
}

function cloth(name: string, { tint, body }: Outfit): THREE.Material {
  const part = name.replace(/_\d+$/, ''), look = LOOKS[tint]!, col = part === 'coat' ? COATS[body]! : part === 'top' || part === 'inner' ? look.top : part === 'skin' ? look.skin : part === 'hair' || part === 'locks' || part === 'brows' ? look.hair : '#ffffff', key = `${name}|${col}`, had = mats.get(key); if (had) return had;
  const { map, normal, rough } = parts.get(name)!, m = new THREE.MeshStandardNodeMaterial({ roughness: rough, side: CUT.has(part) || /^(top|coat|inner|locks|collar|palm_hat)$/.test(part) ? THREE.DoubleSide : THREE.FrontSide }), t = T.texture(map), c = t.rgb.mul(T.color(col)); m.shadowSide = THREE.BackSide;
  m.colorNode = c; m.emissiveNode = c.mul(T.mix(T.float(0.14), T.float(0.03), G.night)); if (normal) { m.normalMap = normal; m.normalScale.setScalar(1.3); } if (CUT.has(part)) m.maskNode = t.a.greaterThan(part === 'lashes' ? 0.5 : 0.32); mats.set(key, m); return m;
}

/** A posable survivor in these clothes, in the look of player `o.tint`. */
export function survivor(o: Outfit): Rig {
  const r = rig(parts.get('skin')!.geo, defs, cloth('skin', o));
  for (const [k, p] of parts) { if (k === 'skin' || !worn(k.replace(/_\d+$/, ''), o)) continue; const m = new THREE.SkinnedMesh(p.geo, cloth(k, o)); m.bind(r.mesh.skeleton, r.mesh.bindMatrix); m.castShadow = k !== 'lashes' && k !== 'brows' && k !== 'eyes'; m.receiveShadow = true; m.frustumCulled = false; r.root.add(m); } return r;
}

/** One piece of clothing by itself, coloured corner by corner, for its picture. */
export function clothing(k: string): THREE.BufferGeometry {
  const hide = k === 'hide_trousers' ? '#c79a6c' : k === 'hide_vest' ? '#b98a5e' : k === 'sweater' ? '#8d8a7c' : k === 'fur_boots' ? '#d8a878' : '#ffffff', on = (p: string) => (k.endsWith('_hat') ? p === k : /boots/.test(k) ? p === 'boots' : /trousers/.test(k) ? p === 'legs' : k in COATS ? p === 'coat' || (p === 'collar' && FURRED.has(k)) : p === 'top');
  return tinted([...parts].filter(([n]) => on(n.replace(/_\d+$/, ''))).map(([n, p]) => [p.geo, p.map, n === 'coat' ? COATS[k]! : n === 'top' && hide === '#ffffff' ? LOOKS[0]!.top : hide]));
}
